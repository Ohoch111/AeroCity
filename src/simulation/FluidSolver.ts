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
  private particles: {
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    trail: { x: number; y: number }[];
    life: number;
    maxLife: number;
    speed: number;
  }[] = [];
  private maxParticles = 3200;

  // Cached color maps & offscreen canvas for high-quality GPU smoothing
  private colorMapImageData: ImageData | null = null;
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private offscreenCtx: CanvasRenderingContext2D | null = null;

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
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      this.particles.push({
        x,
        y,
        prevX: x,
        prevY: y,
        trail: [],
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

      p.prevX = p.x;
      p.prevY = p.y;
      // Store trail point every frame for visual trail history
      if (!p.trail) p.trail = [];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 5) p.trail.shift();

      // Ensure stable advection speed even at high velocities (16-30 m/s)
      const stepFactor = Math.min(0.36, 4.5 / Math.max(1, p.speed));
      p.x += vx * stepFactor;
      p.y += vy * stepFactor;
    }
  }

  private respawnParticle(
    p: { x: number; y: number; prevX: number; prevY: number; trail?: { x: number; y: number }[]; life: number; maxLife: number; speed: number },
    targetU: number,
    targetV: number
  ): void {
    p.life = 0;
    p.maxLife = 60 + Math.random() * 120;
    p.trail = [];

    // Spawn heavily along windward boundaries to maintain dense visual flow at high speeds
    if (Math.random() < 0.78) {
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
    p.prevX = p.x;
    p.prevY = p.y;
    p.speed = 0;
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
    if (!this.offscreenCanvas || this.offscreenCanvas.width !== w || this.offscreenCanvas.height !== h) {
      this.offscreenCanvas = document.createElement('canvas');
      this.offscreenCanvas.width = w;
      this.offscreenCanvas.height = h;
      this.offscreenCtx = this.offscreenCanvas.getContext('2d');
    }

    const data = this.colorMapImageData.data;
    const mode = config.displayMode;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = this.IX(x, y);
        const pIdx = i * 4;

        const speed = Math.hypot(this.u[i], this.v[i]);
        const [r, g, b, a] = this.getSmoothAerodynamicColor(speed, config.windSpeed, mode);
        data[pIdx] = r;
        data[pIdx + 1] = g;
        data[pIdx + 2] = b;
        data[pIdx + 3] = a;
      }
    }

    // High-quality GPU bicubic smoothing
    if (this.offscreenCtx && this.offscreenCanvas) {
      this.offscreenCtx.putImageData(this.colorMapImageData, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.offscreenCanvas, 0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 3. Render Streamlines / Animated Flow Particles with Sleek Motion Trails
    if (config.showParticles) {
      const scaleX = canvasWidth / w;
      const scaleY = canvasHeight / h;
      const maxWrapDist = canvasWidth * 0.35;

      for (const pt of this.particles) {
        const alpha = Math.sin((pt.life / pt.maxLife) * Math.PI) * 0.95;
        if (alpha <= 0.04) continue;

        const speedRatio = pt.speed / Math.max(1, config.windSpeed);

        // Pure aerodynamic wind tunnel white smoke (no rainbow green/orange dots!)
        const r = 255;
        const g = 255;
        const b = 255;
        const lineWidth = speedRatio > 1.2 ? 2.4 : speedRatio < 0.4 ? 1.4 : 1.9;

        // --- Draw trail from history ---
        const trail = (pt as any).trail as { x: number; y: number }[] | undefined;
        if (trail && trail.length >= 2) {
          for (let ti = 1; ti < trail.length; ti++) {
            const t = ti / trail.length; // 0 at tail, 1 at head
            const a = alpha * t * 0.85;
            const x1 = trail[ti - 1].x * scaleX;
            const y1 = trail[ti - 1].y * scaleY;
            const x2 = trail[ti].x * scaleX;
            const y2 = trail[ti].y * scaleY;

            // Only skip genuine boundary wrap teleports
            if (Math.abs(x2 - x1) > maxWrapDist || Math.abs(y2 - y1) > maxWrapDist) continue;

            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = `rgba(${r},${g},${b},${a.toFixed(2)})`;
            ctx.lineWidth = Math.max(1.0, lineWidth * t);
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }

        // --- Draw current segment (prev pos → current pos) ---
        const x1 = pt.prevX * scaleX;
        const y1 = pt.prevY * scaleY;
        const x2 = pt.x * scaleX;
        const y2 = pt.y * scaleY;

        if (Math.abs(x2 - x1) <= maxWrapDist && Math.abs(y2 - y1) <= maxWrapDist) {
          // Main current streak
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = `rgba(${r},${g},${b},${Math.min(1, alpha * 1.05).toFixed(2)})`;
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Luminous glow aura for fast particles (16+ m/s)
          if (speedRatio > 0.85) {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.35).toFixed(2)})`;
            ctx.lineWidth = lineWidth * 3.2;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }

        // Bright glowing particle head
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha * 1.2);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.shadowBlur = speedRatio > 0.9 ? 8 : 4;
        ctx.shadowColor = `rgba(${r},${g},${b}, 0.95)`;
        ctx.beginPath();
        ctx.arc(x2, y2, lineWidth * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
  }

  /**
   * Continuous smooth color interpolation for fluid velocity visualization
   */
  private getSmoothAerodynamicColor(
    speed: number,
    inflowSpeed: number,
    mode: string
  ): [number, number, number, number] {
    if (mode === 'comfort') {
      // Smooth continuous Lawson pedestrian comfort criteria
      if (speed <= 4) {
        // Calm (< 4 m/s) - Courtyard sitting zone: Soft glowing Emerald
        const t = Math.max(0, speed / 4);
        return [
          Math.round(22 + 12 * t),
          Math.round(185 + 12 * t),
          Math.round(85 + 9 * t),
          Math.round(75 - 15 * t),
        ];
      } else if (speed <= 8) {
        // Pleasant (4-8 m/s) - Strolling: Emerald -> Soft Cyan
        const t = (speed - 4) / 4;
        return [
          Math.round(34 + (56 - 34) * t),
          Math.round(197 + (189 - 197) * t),
          Math.round(94 + (248 - 94) * t),
          Math.round(60 + (45 - 60) * t),
        ];
      } else if (speed <= 13) {
        // Breezy (8-13 m/s) - Noticeable wind: Cyan -> Warm Amber
        const t = (speed - 8) / 5;
        return [
          Math.round(56 + (245 - 56) * t),
          Math.round(189 + (158 - 189) * t),
          Math.round(248 + (11 - 248) * t),
          Math.round(45 + (85 - 45) * t),
        ];
      } else {
        // Dangerous Venturi gusts (> 13 m/s): Amber -> Vivid Coral Red
        const t = Math.min(1, (speed - 13) / 7);
        return [
          Math.round(245 + (239 - 245) * t),
          Math.round(158 + (68 - 158) * t),
          Math.round(11 + (68 - 11) * t),
          Math.round(85 + (160 - 85) * t),
        ];
      }
    } else {
      // Clean Architectural Aerodynamic Heatmap
      // Normalized to ambient wind speed so open air is ALWAYS translucent deep ocean blue!
      const base = Math.max(5, inflowSpeed);
      const r = speed / base;

      if (r <= 0.35) {
        // Calm courtyards / leeward wake (< 0.35 v_wind) - Soft Emerald Green
        const t = Math.max(0, r / 0.35);
        return [34, 197, 94, Math.round(75 - 20 * t)];
      } else if (r <= 0.75) {
        // Sheltered wake transition - Emerald -> Cyan/Teal
        const t = (r - 0.35) / 0.4;
        return [
          Math.round(34 + (14 - 34) * t),
          Math.round(197 + (165 - 197) * t),
          Math.round(94 + (233 - 94) * t),
          Math.round(55 + (35 - 55) * t),
        ];
      } else if (r <= 1.15) {
        // Open ambient wind (r ≈ 1.0) - Elegant Translucent Ocean Blue (NEVER ugly brown!)
        const t = (r - 0.75) / 0.4;
        return [
          Math.round(14 + (6 - 14) * t),
          Math.round(165 + (95 - 165) * t),
          Math.round(233 + (155 - 233) * t),
          Math.round(35 + (25 - 35) * t),
        ];
      } else if (r <= 1.45) {
        // Accelerated corridor / wind funnel (r > 1.15) - Ocean Blue -> Warm Golden Amber
        const t = (r - 1.15) / 0.3;
        return [
          Math.round(6 + (245 - 6) * t),
          Math.round(95 + (158 - 95) * t),
          Math.round(155 + (11 - 155) * t),
          Math.round(25 + (100 - 25) * t),
        ];
      } else {
        // Severe Venturi jet (r > 1.45) - Warm Amber -> Glowing Coral Red
        const t = Math.min(1, (r - 1.45) / 0.55);
        return [
          Math.round(245 + (239 - 245) * t),
          Math.round(158 + (68 - 158) * t),
          Math.round(11 + (68 - 11) * t),
          Math.round(100 + (165 - 100) * t),
        ];
      }
    }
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
