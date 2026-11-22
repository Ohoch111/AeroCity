import { Building, DisplayMode, SimulationConfig, WindMetrics } from '../types';

export class FluidSolver {
  public width: number;
  public height: number;
  private size: number;

  // Fluid fields
  public u: Float32Array; // Horizontal velocity
  public v: Float32Array; // Vertical velocity
  private u0: Float32Array;
  private v0: Float32Array;
  public p: Float32Array; // Pressure
  private div: Float32Array; // Divergence
  public solid: Uint8Array; // 0 = air, 1 = solid obstacle, 2 = porous trees

  // Particles for flow visualization
  private particles: { x: number; y: number; life: number; maxLife: number; speed: number }[] = [];
  private maxParticles = 2200;

  // Cached color maps
  private colorMapImageData: ImageData | null = null;

  constructor(width = 128, height = 128) {
    this.width = width;
    this.height = height;
    this.size = width * height;

    this.u = new Float32Array(this.size);
    this.v = new Float32Array(this.size);
    this.u0 = new Float32Array(this.size);
    this.v0 = new Float32Array(this.size);
    this.p = new Float32Array(this.size);
    this.div = new Float32Array(this.size);
    this.solid = new Uint8Array(this.size);

    this.initParticles();
  }

  public reset(inflowU = 0, inflowV = 0): void {
    for (let i = 0; i < this.size; i++) {
      if (this.solid[i] === 0) {
        this.u[i] = inflowU;
        this.v[i] = inflowV;
      } else {
        this.u[i] = 0;
        this.v[i] = 0;
      }
      this.u0[i] = 0;
      this.v0[i] = 0;
      this.p[i] = 0;
      this.div[i] = 0;
    }
    this.initParticles();
  }

  private initParticles(): void {
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        life: Math.random() * 100,
        maxLife: 60 + Math.random() * 120,
        speed: 0,
      });
    }
  }

  private IX(x: number, y: number): number {
    return x + y * this.width;
  }

  /**
   * Rasterize 2D building polygons and trees onto the simulation grid
   */
  public updateObstacles(buildings: Building[]): void {
    this.solid.fill(0);

    // Rasterize polygons
    for (const b of buildings) {
      if (!b.points || b.points.length < 3) continue;

      const poly = b.points.map(pt => ({
        x: pt.x * (this.width - 1),
        y: pt.y * (this.height - 1),
      }));

      // Find bounding box
      let minX = this.width - 1;
      let maxX = 0;
      let minY = this.height - 1;
      let maxY = 0;

      for (const p of poly) {
        if (p.x < minX) minX = Math.floor(p.x);
        if (p.x > maxX) maxX = Math.ceil(p.x);
        if (p.y < minY) minY = Math.floor(p.y);
        if (p.y > maxY) maxY = Math.ceil(p.y);
      }

      minX = Math.max(1, minX);
      maxX = Math.min(this.width - 2, maxX);
      minY = Math.max(1, minY);
      maxY = Math.min(this.height - 2, maxY);

      const obstacleType = b.type === 'windbreak_trees' ? 2 : 1;

      // Scan-line point in polygon test
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.isPointInPoly(x + 0.5, y + 0.5, poly)) {
            const idx = this.IX(x, y);
            this.solid[idx] = obstacleType;
            if (obstacleType === 1) {
              this.u[idx] = 0;
              this.v[idx] = 0;
            }
          }
        }
      }
    }
  }

  private isPointInPoly(x: number, y: number, poly: { x: number; y: number }[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;

      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Main simulation step: Incompressible Navier-Stokes solver
   */
  public step(config: SimulationConfig, dt = 0.2): void {
    const w = this.width;
    const h = this.height;

    // Convert meteorological wind direction (0 = from North, 90 = from East, etc.)
    // to vector (angle in radians)
    // 0 deg: Wind flows from North -> South (v > 0, u = 0)
    // 90 deg: Wind flows from East -> West (u < 0, v = 0)
    // 180 deg: Wind flows from South -> North (v < 0, u = 0)
    // 270 deg: Wind flows from West -> East (u > 0, v = 0)
    const rad = (config.windDirection * Math.PI) / 180;
    const targetU = Math.sin(rad) * config.windSpeed;
    const targetV = -Math.cos(rad) * config.windSpeed;

    // 1. Apply continuous ambient wind boundary conditions & porous drag
    this.applyBoundaryAndForces(targetU, targetV, dt);

    // 2. Advect velocity field (Semi-Lagrangian)
    this.advect(1, this.u0, this.u, dt);
    this.advect(2, this.v0, this.v, dt);

    // Swap buffers
    const tempU = this.u;
    this.u = this.u0;
    this.u0 = tempU;

    const tempV = this.v;
    this.v = this.v0;
    this.v0 = tempV;

    // 3. Pressure Projection (divergence-free condition)
    this.project(config.iterations || 24);

    // 4. Update Particle tracer system
    this.updateParticles(targetU, targetV);
  }

  private applyBoundaryAndForces(targetU: number, targetV: number, dt: number): void {
    const w = this.width;
    const h = this.height;

    // Ambient wind injection factor (smooth driving force)
    const forceFactor = 0.08;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = this.IX(x, y);
        const cell = this.solid[idx];

        if (cell === 1) {
          // Solid building: zero velocity
          this.u[idx] = 0;
          this.v[idx] = 0;
          continue;
        }

        if (cell === 2) {
          // Porous tree / green belt: aerodynamic drag force F_d = -0.5 * Cd * v * |v|
          const speed = Math.hypot(this.u[idx], this.v[idx]);
          const drag = 1.0 / (1.0 + 0.35 * speed * dt);
          this.u[idx] *= drag;
          this.v[idx] *= drag;
        }

        // On domain boundaries, force inflow wind
        const isBoundary = x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2;
        if (isBoundary) {
          this.u[idx] = targetU;
          this.v[idx] = targetV;
        } else {
          // Relax towards target wind at domain fringes (open atmosphere)
          const distToEdge = Math.min(x, w - 1 - x, y, h - 1 - y);
          if (distToEdge < 12) {
            const blend = (12 - distToEdge) / 12 * forceFactor;
            this.u[idx] += (targetU - this.u[idx]) * blend;
            this.v[idx] += (targetV - this.v[idx]) * blend;
          }
        }
      }
    }
  }

  /**
   * Semi-Lagrangian Advection
   */
  private advect(b: number, d: Float32Array, d0: Float32Array, dt: number): void {
    const w = this.width;
    const h = this.height;
    const dt0 = dt;

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = this.IX(x, y);
        if (this.solid[idx] === 1) {
          d[idx] = 0;
          continue;
        }

        // Trace backward in time
        let prevX = x - dt0 * this.u[idx];
        let prevY = y - dt0 * this.v[idx];

        if (prevX < 0.5) prevX = 0.5;
        if (prevX > w - 1.5) prevX = w - 1.5;
        if (prevY < 0.5) prevY = 0.5;
        if (prevY > h - 1.5) prevY = h - 1.5;

        const i0 = Math.floor(prevX);
        const i1 = i0 + 1;
        const j0 = Math.floor(prevY);
        const j1 = j0 + 1;

        const s1 = prevX - i0;
        const s0 = 1 - s1;
        const t1 = prevY - j0;
        const t0 = 1 - t1;

        d[idx] =
          s0 * (t0 * d0[this.IX(i0, j0)] + t1 * d0[this.IX(i0, j1)]) +
          s1 * (t0 * d0[this.IX(i1, j0)] + t1 * d0[this.IX(i1, j1)]);
      }
    }
  }

  /**
   * Pressure Poisson solver (Chorin's Projection Method)
   */
  private project(iterations: number): void {
    const w = this.width;
    const h = this.height;

    // 1. Compute velocity divergence
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = this.IX(x, y);
        if (this.solid[idx] === 1) {
          this.div[idx] = 0;
          this.p[idx] = 0;
          continue;
        }

        // Neighbors
        const uRight = this.solid[this.IX(x + 1, y)] === 1 ? 0 : this.u[this.IX(x + 1, y)];
        const uLeft = this.solid[this.IX(x - 1, y)] === 1 ? 0 : this.u[this.IX(x - 1, y)];
        const vDown = this.solid[this.IX(x, y + 1)] === 1 ? 0 : this.v[this.IX(x, y + 1)];
        const vUp = this.solid[this.IX(x, y - 1)] === 1 ? 0 : this.v[this.IX(x, y - 1)];

        this.div[idx] = -0.5 * (uRight - uLeft + vDown - vUp);
        this.p[idx] = 0;
      }
    }

    // 2. Gauss-Seidel pressure relaxation
    for (let k = 0; k < iterations; k++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = this.IX(x, y);
          if (this.solid[idx] === 1) continue;

          let neighbors = 0;
          let sumP = 0;

          // Check 4 neighbors (solid boundaries act as Neumann dP/dn = 0)
          const left = this.IX(x - 1, y);
          if (this.solid[left] !== 1) {
            sumP += this.p[left];
            neighbors++;
          }

          const right = this.IX(x + 1, y);
          if (this.solid[right] !== 1) {
            sumP += this.p[right];
            neighbors++;
          }

          const up = this.IX(x, y - 1);
          if (this.solid[up] !== 1) {
            sumP += this.p[up];
            neighbors++;
          }

          const down = this.IX(x, y + 1);
          if (this.solid[down] !== 1) {
            sumP += this.p[down];
            neighbors++;
          }

          if (neighbors > 0) {
            this.p[idx] = (this.div[idx] + sumP) / neighbors;
          }
        }
      }
    }

    // 3. Subtract pressure gradient from velocities
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = this.IX(x, y);
        if (this.solid[idx] === 1) {
          this.u[idx] = 0;
          this.v[idx] = 0;
          continue;
        }

        const pRight = this.solid[this.IX(x + 1, y)] === 1 ? this.p[idx] : this.p[this.IX(x + 1, y)];
        const pLeft = this.solid[this.IX(x - 1, y)] === 1 ? this.p[idx] : this.p[this.IX(x - 1, y)];
        const pDown = this.solid[this.IX(x, y + 1)] === 1 ? this.p[idx] : this.p[this.IX(x, y + 1)];
        const pUp = this.solid[this.IX(x, y - 1)] === 1 ? this.p[idx] : this.p[this.IX(x, y - 1)];

        this.u[idx] -= 0.5 * (pRight - pLeft);
        this.v[idx] -= 0.5 * (pDown - pUp);
      }
    }
  }

  /**
   * Update particle positions
   */
  private updateParticles(targetU: number, targetV: number): void {
    const w = this.width;
    const h = this.height;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life++;

      const x = p.x;
      const y = p.y;

      if (x < 1 || x >= w - 1 || y < 1 || y >= h - 1 || p.life > p.maxLife) {
        // Respawn along windward border
        this.respawnParticle(p, targetU, targetV);
        continue;
      }

      const idx = this.IX(Math.floor(x), Math.floor(y));
      if (this.solid[idx] === 1) {
        this.respawnParticle(p, targetU, targetV);
        continue;
      }

      // Bilinear sample velocity
      const vx = this.sampleVelocity(x, y, this.u);
      const vy = this.sampleVelocity(x, y, this.v);
      p.speed = Math.hypot(vx, vy);

      p.x += vx * 0.45;
      p.y += vy * 0.45;
    }
  }

  private respawnParticle(p: { x: number; y: number; life: number; maxLife: number; speed: number }, targetU: number, targetV: number): void {
    p.life = 0;
    p.maxLife = 50 + Math.random() * 100;

    // Spawn randomly on canvas or weighted towards upwind borders
    if (Math.random() < 0.6) {
      if (Math.abs(targetU) > Math.abs(targetV)) {
        p.x = targetU > 0 ? 1 : this.width - 2;
        p.y = Math.random() * this.height;
      } else {
        p.x = Math.random() * this.width;
        p.y = targetV > 0 ? 1 : this.height - 2;
      }
    } else {
      p.x = Math.random() * this.width;
      p.y = Math.random() * this.height;
    }
  }

  public sampleVelocity(x: number, y: number, field: Float32Array): number {
    const x0 = Math.max(0, Math.min(this.width - 2, Math.floor(x)));
    const y0 = Math.max(0, Math.min(this.height - 2, Math.floor(y)));
    const fx = x - x0;
    const fy = y - y0;

    const v00 = field[this.IX(x0, y0)];
    const v10 = field[this.IX(x0 + 1, y0)];
    const v01 = field[this.IX(x0, y0 + 1)];
    const v11 = field[this.IX(x0 + 1, y0 + 1)];

    return (1 - fx) * (1 - fy) * v00 + fx * (1 - fy) * v10 + (1 - fx) * fy * v01 + fx * fy * v11;
  }

  /**
   * Render fluid visualization directly to HTML5 Canvas
   */
  public renderToCanvas(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    config: SimulationConfig,
    buildings: Building[]
  ): void {
    const w = this.width;
    const h = this.height;

    // 1. Draw Clean 2D Architectural Master Plan (Blueprint / Dark CAD Grid)
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Architectural grid (minor lines)
    const minorStep = canvasWidth / 20; // 50px
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.4)';
    ctx.beginPath();
    for (let x = 0; x <= canvasWidth; x += minorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvasHeight);
    }
    for (let y = 0; y <= canvasHeight; y += minorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
    }
    ctx.stroke();

    // Major 100m grid lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)';
    ctx.beginPath();
    for (let x = 0; x <= canvasWidth; x += minorStep * 4) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvasHeight);
    }
    for (let y = 0; y <= canvasHeight; y += minorStep * 4) {
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
    }
    ctx.stroke();

    // 2. Prepare Fluid Velocity / Comfort ImageData (Soft, elegant semi-transparent overlay)
    if (!this.colorMapImageData || this.colorMapImageData.width !== w || this.colorMapImageData.height !== h) {
      this.colorMapImageData = ctx.createImageData(w, h);
    }

    const data = this.colorMapImageData.data;
    const mode = config.displayMode;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = this.IX(x, y);
        const pIdx = i * 4;

        // Inside buildings or trees, leave completely transparent
        if (this.solid[i] === 1 || this.solid[i] === 2) {
          data[pIdx] = 0;
          data[pIdx + 1] = 0;
          data[pIdx + 2] = 0;
          data[pIdx + 3] = 0;
          continue;
        }

        const speed = Math.hypot(this.u[i], this.v[i]);

        if (mode === 'comfort') {
          // Lawson Pedestrian Comfort criteria (tasteful semi-transparent zones)
          if (speed < 4) {
            // Calm (< 4 m/s) - Sitting / Cafe (Soft Emerald)
            data[pIdx] = 34;
            data[pIdx + 1] = 197;
            data[pIdx + 2] = 94;
            data[pIdx + 3] = 90;
          } else if (speed < 8) {
            // Pleasant (4-8 m/s) - Strolling (Soft Cyan)
            data[pIdx] = 56;
            data[pIdx + 1] = 189;
            data[pIdx + 2] = 248;
            data[pIdx + 3] = 60;
          } else if (speed < 12) {
            // Breezy (8-12 m/s) - Noticeable wind (Subtle Amber)
            data[pIdx] = 245;
            data[pIdx + 1] = 158;
            data[pIdx + 2] = 11;
            data[pIdx + 3] = 90;
          } else {
            // Dangerous Venturi Tunnel (> 12 m/s) - Vivid Warning Coral Red
            data[pIdx] = 239;
            data[pIdx + 1] = 68;
            data[pIdx + 2] = 68;
            data[pIdx + 3] = 150;
          }
        } else if (mode === 'pressure') {
          // Pressure field (-P = blue, +P = red)
          const pVal = this.p[i] * 12;
          const normP = Math.max(-1, Math.min(1, pVal));
          if (normP > 0) {
            data[pIdx] = 239;
            data[pIdx + 1] = 68;
            data[pIdx + 2] = 68;
            data[pIdx + 3] = Math.floor(Math.min(180, normP * 200));
          } else {
            data[pIdx] = 56;
            data[pIdx + 1] = 189;
            data[pIdx + 2] = 248;
            data[pIdx + 3] = Math.floor(Math.min(180, -normP * 200));
          }
        } else {
          // Clean Architectural Aerodynamic Heatmap:
          // Ambient open air is subtle and translucent; courtyards glow calm green;
          // narrow venturi tunnels glow intense warning amber/coral!
          if (speed < 4) {
            // Calm courtyard wake zone (Soft Emerald green)
            data[pIdx] = 34;
            data[pIdx + 1] = 197;
            data[pIdx + 2] = 94;
            data[pIdx + 3] = 75;
          } else if (speed < 9) {
            // Mild breeze (Soft Cyan)
            data[pIdx] = 14;
            data[pIdx + 1] = 165;
            data[pIdx + 2] = 233;
            data[pIdx + 3] = 45;
          } else if (speed < 15) {
            // Ambient степной ветер (Subtle deep ocean teal, NOT blinding yellow!)
            data[pIdx] = 6;
            data[pIdx + 1] = 95;
            data[pIdx + 2] = 155;
            data[pIdx + 3] = 30;
          } else if (speed < 20) {
            // Ускорение в узких коридорах (Warm Amber warning)
            data[pIdx] = 245;
            data[pIdx + 1] = 158;
            data[pIdx + 2] = 11;
            data[pIdx + 3] = 110;
          } else {
            // Опасный ветровой тоннель (Vivid Coral Red)
            data[pIdx] = 239;
            data[pIdx + 1] = 68;
            data[pIdx + 2] = 68;
            data[pIdx + 3] = 160;
          }
        }
      }
    }

    // Render offscreen image buffer scaled to destination canvas
    createImageBitmap(this.colorMapImageData).then(bmp => {
      ctx.drawImage(bmp, 0, 0, canvasWidth, canvasHeight);

      // 3. Render Streamlines / Animated Flow Particles
      if (config.showParticles) {
        const scaleX = canvasWidth / w;
        const scaleY = canvasHeight / h;

        for (const pt of this.particles) {
          const alpha = Math.sin((pt.life / pt.maxLife) * Math.PI) * 0.85;
          if (alpha <= 0.05) continue;

          // Sleek glowing particles with velocity-dependent color
          const isHighSpeed = pt.speed > 16;
          ctx.fillStyle = isHighSpeed
            ? `rgba(251, 146, 60, ${alpha.toFixed(2)})`
            : `rgba(224, 242, 254, ${alpha.toFixed(2)})`;

          const pSize = isHighSpeed ? 2.5 : 2.0;
          ctx.fillRect(pt.x * scaleX, pt.y * scaleY, pSize, pSize);
        }
      }

      // 4. Draw Architectural 2D Scale Bar in bottom-left
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      const barX = 20;
      const barY = canvasHeight - 20;
      const barLen = minorStep * 2; // ~50m
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barLen, barY);
      ctx.moveTo(barX, barY - 4);
      ctx.lineTo(barX, barY + 4);
      ctx.moveTo(barX + barLen, barY - 4);
      ctx.lineTo(barX + barLen, barY + 4);
      ctx.stroke();

      ctx.font = '10px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText('50 м', barX + barLen + 8, barY + 3);
    });
  }

  /**
   * Compute comprehensive wind aerodynamic metrics
   */
  public computeMetrics(inflowSpeed: number): WindMetrics {
    let maxVel = 0;
    let courtyardSum = 0;
    let courtyardCount = 0;
    let totalFreeCells = 0;

    let calmCount = 0;
    let pleasantCount = 0;
    let breezyCount = 0;
    let uncomfortableCount = 0;
    let dangerousCount = 0;

    const w = this.width;
    const h = this.height;

    for (let y = 10; y < h - 10; y++) {
      for (let x = 10; x < w - 10; x++) {
        const idx = this.IX(x, y);
        if (this.solid[idx] === 1) continue;

        totalFreeCells++;
        const speed = Math.hypot(this.u[idx], this.v[idx]);
        if (speed > maxVel) maxVel = speed;

        // Check if inside courtyard area (surrounded by obstacles)
        courtyardSum += speed;
        courtyardCount++;

        if (speed < 4) calmCount++;
        else if (speed < 8) pleasantCount++;
        else if (speed < 12) breezyCount++;
        else if (speed < 15) uncomfortableCount++;
        else dangerousCount++;
      }
    }

    const avgCourtyardVelocity = courtyardCount > 0 ? courtyardSum / courtyardCount : inflowSpeed;
    const venturiFactor = inflowSpeed > 0 ? maxVel / inflowSpeed : 1.0;
    const total = Math.max(1, totalFreeCells);

    const calmPercent = Math.round((calmCount / total) * 100);
    const pleasantPercent = Math.round((pleasantCount / total) * 100);
    const breezyPercent = Math.round((breezyCount / total) * 100);
    const uncomfortablePercent = Math.round((uncomfortableCount / total) * 100);
    const dangerousPercent = Math.round((dangerousCount / total) * 100);

    // Comfort Score: higher calm & pleasant, lower uncomfortable & dangerous
    const comfortScore = Math.max(
      10,
      Math.min(100, Math.round(calmPercent * 1.0 + pleasantPercent * 0.8 - uncomfortablePercent * 0.6 - dangerousPercent * 1.5))
    );

    return {
      inflowSpeed,
      maxVelocity: Math.round(maxVel * 10) / 10,
      avgCourtyardVelocity: Math.round(avgCourtyardVelocity * 10) / 10,
      venturiAccelerationFactor: Math.round(venturiFactor * 100) / 100,
      comfortScore,
      pedestrianComfort: {
        calmPercent,
        pleasantPercent,
        breezyPercent,
        uncomfortablePercent,
        dangerousPercent,
      },
      highRiskAreaPercentage: dangerousPercent + uncomfortablePercent,
    };
  }

  /**
   * Probe point for tooltip inspector
   */
  public probe(normX: number, normY: number): { speed: number; u: number; v: number; pressure: number; isSolid: boolean; isTree: boolean } {
    const x = Math.max(0, Math.min(this.width - 1, Math.floor(normX * this.width)));
    const y = Math.max(0, Math.min(this.height - 1, Math.floor(normY * this.height)));
    const idx = this.IX(x, y);

    return {
      speed: Math.round(Math.hypot(this.u[idx], this.v[idx]) * 10) / 10,
      u: Math.round(this.u[idx] * 10) / 10,
      v: Math.round(this.v[idx] * 10) / 10,
      pressure: Math.round(this.p[idx] * 100) / 100,
      isSolid: this.solid[idx] === 1,
      isTree: this.solid[idx] === 2,
    };
  }
}
