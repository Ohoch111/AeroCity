import { Building, Point } from '../types';

export interface CVExtractionResult {
  buildings: Building[];
  confidence: number;
  maskCanvasUrl: string;
  detectedCount: number;
}

/**
 * Extracts 2D building polygons from 2GIS / Yandex / Google Maps screenshots
 */
export async function extractBuildingsFromImage(
  imageSource: HTMLImageElement | File | Blob
): Promise<CVExtractionResult> {
  let img: HTMLImageElement;

  if (imageSource instanceof HTMLImageElement) {
    img = imageSource;
  } else {
    img = await loadImageFromFile(imageSource);
  }

  // Work on downscaled canvas for fast CV processing (e.g. 512x512)
  const procW = 400;
  const procH = Math.round((img.height / img.width) * procW);

  const canvas = document.createElement('canvas');
  canvas.width = procW;
  canvas.height = procH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d context for image extraction');

  ctx.drawImage(img, 0, 0, procW, procH);
  const imgData = ctx.getImageData(0, 0, procW, procH);
  const pixels = imgData.data;

  // 1. Color Segmentation & Thresholding
  const binary = new Uint8Array(procW * procH);

  for (let y = 0; y < procH; y++) {
    for (let x = 0; x < procW; x++) {
      const idx = (y * procW + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const isBuilding = isMapBuildingPixel(r, g, b);
      binary[y * procW + x] = isBuilding ? 1 : 0;
    }
  }

  // 2. Morphological Operations: Close (bridge text holes) then Open (remove small icon noise)
  const closed = morphologicalClose(binary, procW, procH, 2);
  const cleaned = morphologicalOpen(closed, procW, procH, 2);

  // 3. Connected-Component Labeling (CCL)
  const { labels, count } = labelComponents(cleaned, procW, procH);

  // 4. Extract polygons for each building component
  const minArea = 120; // Filter out tiny icons
  const buildings: Building[] = [];

  for (let c = 1; c <= count; c++) {
    const componentPixels: Point[] = [];
    for (let y = 0; y < procH; y++) {
      for (let x = 0; x < procW; x++) {
        if (labels[y * procW + x] === c) {
          componentPixels.push({ x, y });
        }
      }
    }

    if (componentPixels.length < minArea) continue;

    // Extract boundary contour
    const contour = extractContour(componentPixels, procW, procH, labels, c);
    if (contour.length < 3) continue;

    // Simplify contour using Ramer-Douglas-Peucker
    const simplified = ramerDouglasPeucker(contour, 3.5);
    if (simplified.length < 3) continue;

    // Normalize coordinates to [0, 1]
    const normalizedPoints: Point[] = simplified.map(pt => ({
      x: Math.round((pt.x / procW) * 1000) / 1000,
      y: Math.round((pt.y / procH) * 1000) / 1000,
    }));

    // Determine building type by average color
    const avgColor = getAverageColor(componentPixels, pixels, procW);
    const isSpecial = avgColor.r > 200 && avgColor.b > 210 && avgColor.g < 215; // School/Kindergarten lilac

    buildings.push({
      id: `detected-${Date.now()}-${buildings.length + 1}`,
      name: isSpecial ? `Объект ${buildings.length + 1} (Соцкультбыт)` : `Корпус ${buildings.length + 1}`,
      type: isSpecial ? 'school' : 'residential',
      height: isSpecial ? 12 : 36,
      color: isSpecial ? '#e9d5ff' : '#cbd5e1',
      points: normalizedPoints,
    });
  }

  // 5. Create debug preview mask for user verification
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = procW;
  maskCanvas.height = procH;
  const maskCtx = maskCanvas.getContext('2d');
  if (maskCtx) {
    const maskImgData = maskCtx.createImageData(procW, procH);
    for (let i = 0; i < procW * procH; i++) {
      const p = i * 4;
      if (cleaned[i] === 1) {
        maskImgData.data[p] = 56;
        maskImgData.data[p + 1] = 189;
        maskImgData.data[p + 2] = 248;
        maskImgData.data[p + 3] = 220;
      } else {
        maskImgData.data[p] = 15;
        maskImgData.data[p + 1] = 23;
        maskImgData.data[p + 2] = 42;
        maskImgData.data[p + 3] = 255;
      }
    }
    maskCtx.putImageData(maskImgData, 0, 0);
  }

  return {
    buildings,
    confidence: buildings.length > 0 ? 0.92 : 0.4,
    maskCanvasUrl: maskCanvas.toDataURL(),
    detectedCount: buildings.length,
  };
}

/**
 * Detects whether a pixel matches building rooftops or walls in 2GIS / Yandex Maps
 */
function isMapBuildingPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const brightness = (r + g + b) / 3;

  // 1. 2GIS Residential rooftop: Cream / Off-white (R: 240-255, G: 238-255, B: 228-250)
  // Low saturation, high brightness
  const isCreamRoof = brightness >= 232 && delta <= 22 && r >= b && g >= b;

  // 2. 2GIS 3D wall shadow / bevel: Tan / Light grey (R: 195-235, G: 190-230, B: 180-220)
  const isWallShadow = brightness >= 180 && brightness < 232 && delta <= 25 && r >= b - 5;

  // 3. Kindergarten / School (Lilac / Lavender roof: R: 210-245, G: 195-225, B: 230-255)
  const isLilacSchool = r > 195 && b > 215 && g < 225 && b >= g;

  // 4. Reject Greenery (Courtyards / Parks have strong green component)
  const isGreenGrass = g > r + 12 && g > b + 12;

  // 5. Reject High-contrast text / road icons
  const isDarkText = brightness < 90;
  const isVibrantIcon = (g > 160 && r < 90 && b < 90) || (b > 180 && r < 100);

  if (isGreenGrass || isDarkText || isVibrantIcon) return false;

  return isCreamRoof || isWallShadow || isLilacSchool;
}

function morphologicalClose(src: Uint8Array, w: number, h: number, radius = 2): Uint8Array {
  const dilated = dilate(src, w, h, radius);
  return erode(dilated, w, h, radius);
}

function morphologicalOpen(src: Uint8Array, w: number, h: number, radius = 2): Uint8Array {
  const eroded = erode(src, w, h, radius);
  return dilate(eroded, w, h, radius);
}

function dilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const dst = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hit = false;
      for (let dy = -r; dy <= r && !hit; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (src[ny * w + nx] === 1) {
            hit = true;
            break;
          }
        }
      }
      dst[y * w + x] = hit ? 1 : 0;
    }
  }
  return dst;
}

function erode(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const dst = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let allOn = true;
      for (let dy = -r; dy <= r && allOn; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (src[ny * w + nx] === 0) {
            allOn = false;
            break;
          }
        }
      }
      dst[y * w + x] = allOn ? 1 : 0;
    }
  }
  return dst;
}

function labelComponents(src: Uint8Array, w: number, h: number): { labels: Int32Array; count: number } {
  const labels = new Int32Array(w * h);
  let currentLabel = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (src[idx] === 1 && labels[idx] === 0) {
        currentLabel++;
        // BFS Flood fill
        const queue: number[] = [idx];
        labels[idx] = currentLabel;

        while (queue.length > 0) {
          const curr = queue.pop()!;
          const cx = curr % w;
          const cy = Math.floor(curr / w);

          const neighbors = [
            cy > 0 ? (cy - 1) * w + cx : -1,
            cy < h - 1 ? (cy + 1) * w + cx : -1,
            cx > 0 ? cy * w + (cx - 1) : -1,
            cx < w - 1 ? cy * w + (cx + 1) : -1,
          ];

          for (const n of neighbors) {
            if (n >= 0 && src[n] === 1 && labels[n] === 0) {
              labels[n] = currentLabel;
              queue.push(n);
            }
          }
        }
      }
    }
  }

  return { labels, count: currentLabel };
}

function extractContour(
  pixels: Point[],
  w: number,
  h: number,
  labels: Int32Array,
  label: number
): Point[] {
  // Find boundary pixels (pixels with at least one neighbor not having this label)
  const boundaryPoints: Point[] = [];
  const pixelSet = new Set(pixels.map(p => `${p.x},${p.y}`));

  for (const p of pixels) {
    const isBoundary =
      !pixelSet.has(`${p.x + 1},${p.y}`) ||
      !pixelSet.has(`${p.x - 1},${p.y}`) ||
      !pixelSet.has(`${p.x},${p.y + 1}`) ||
      !pixelSet.has(`${p.x},${p.y - 1}`);

    if (isBoundary) {
      boundaryPoints.push(p);
    }
  }

  // Sort boundary points in counter-clockwise angular order around center of mass
  let cx = 0, cy = 0;
  for (const p of boundaryPoints) {
    cx += p.x;
    cy += p.y;
  }
  cx /= boundaryPoints.length;
  cy /= boundaryPoints.length;

  boundaryPoints.sort((a, b) => {
    const angleA = Math.atan2(a.y - cy, a.x - cx);
    const angleB = Math.atan2(b.y - cy, b.x - cx);
    return angleA - angleB;
  });

  return boundaryPoints;
}

function ramerDouglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points;

  let dmax = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > dmax) {
      index = i;
      dmax = d;
    }
  }

  if (dmax > epsilon) {
    const recResults1 = ramerDouglasPeucker(points.slice(0, index + 1), epsilon);
    const recResults2 = ramerDouglasPeucker(points.slice(index), epsilon);
    return recResults1.slice(0, -1).concat(recResults2);
  } else {
    return [points[0], points[end]];
  }
}

function perpendicularDistance(pt: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag === 0) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);

  const u = ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / (mag * mag);
  const clampedU = Math.max(0, Math.min(1, u));
  const projX = lineStart.x + clampedU * dx;
  const projY = lineStart.y + clampedU * dy;

  return Math.hypot(pt.x - projX, pt.y - projY);
}

function getAverageColor(
  points: Point[],
  pixels: Uint8ClampedArray,
  w: number
): { r: number; g: number; b: number } {
  let sr = 0, sg = 0, sb = 0;
  for (const p of points) {
    const idx = (p.y * w + p.x) * 4;
    sr += pixels[idx];
    sg += pixels[idx + 1];
    sb += pixels[idx + 2];
  }
  const n = Math.max(1, points.length);
  return { r: sr / n, g: sg / n, b: sb / n };
}

function loadImageFromFile(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
