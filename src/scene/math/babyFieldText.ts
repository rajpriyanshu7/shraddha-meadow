import { createRng, getMeadowHeight } from './terrain';

export interface FlowerSample {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  leanX: number;
  leanZ: number;
  hueShift: number;
}

/**
 * Generates an accurate high-contrast offscreen bitmap of the word "BABY" in bold editorial serif
 * geometry and converts it into a dense 3D floral point cloud + border mask in the heart of the meadow.
 * Returns positions for the dense White Rose letters, a contrasting Red Tulip border outline,
 * and a spatial containment check so wild grass doesn't choke the lettering.
 */
export interface BabyFieldLayout {
  letterRoses: FlowerSample[];
  borderTulips: FlowerSample[];
  isInsideLetterHalo: (x: number, z: number) => boolean;
  isInsideLetterCore: (x: number, z: number) => boolean;
}

const GRID_W = 360;
const GRID_H = 140;
// World dimensions of the "BABY" centerpiece in meters (centered at x=0, z=0)
const WORLD_W = 24;
const WORLD_H = 9.4;

/**
 * Fallback mathematical stroke SDF for "BABY" in case offscreen canvas isn't available (e.g. SSR/tests).
 * Always produces crisp rounded block-serif glyph strokes in normalized coordinates u in [-1, 1], v in [-1, 1].
 */
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = wx * vx + wy * vy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), py - (ay + b * vy));
}

function distToArc(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sideRight: boolean
): number {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  if (sideRight && dx < 0) {
    return Math.min(Math.hypot(px - cx, py - (cy - ry)), Math.hypot(px - cx, py - (cy + ry)));
  }
  const len = Math.hypot(dx, dy) || 1e-4;
  const nx = cx + (dx / len) * rx;
  const ny = cy + (dy / len) * ry;
  return Math.hypot(px - nx, py - ny);
}

function sampleFallbackGlyphMask(u: number, v: number): number {
  // Four letters centered at x = -0.72, -0.24, +0.24, +0.72; height in [-0.72, +0.72]
  const h = 0.72;
  const w = 0.17;
  let minD = 999;

  const evalB = (cx: number) => {
    const lx = cx - w * 0.72;
    minD = Math.min(minD, distToSegment(u, v, lx, -h, lx, h));
    minD = Math.min(minD, distToSegment(u, v, lx, -h, cx + 0.02, -h));
    minD = Math.min(minD, distToSegment(u, v, lx, 0, cx + 0.03, 0));
    minD = Math.min(minD, distToSegment(u, v, lx, h, cx + 0.04, h));
    minD = Math.min(minD, distToArc(u, v, cx + 0.02, -h * 0.5, w * 0.85, h * 0.5, true));
    minD = Math.min(minD, distToArc(u, v, cx + 0.03, h * 0.5, w * 0.92, h * 0.5, true));
  };

  const evalA = (cx: number) => {
    minD = Math.min(minD, distToSegment(u, v, cx, -h, cx - w, h));
    minD = Math.min(minD, distToSegment(u, v, cx, -h, cx + w, h));
    minD = Math.min(minD, distToSegment(u, v, cx - w * 0.56, 0.16, cx + w * 0.56, 0.16));
  };

  const evalY = (cx: number) => {
    minD = Math.min(minD, distToSegment(u, v, cx - w * 0.95, -h, cx, 0.05));
    minD = Math.min(minD, distToSegment(u, v, cx + w * 0.95, -h, cx, 0.05));
    minD = Math.min(minD, distToSegment(u, v, cx, 0.05, cx, h));
  };

  evalB(-0.73);
  evalA(-0.24);
  evalB(0.25);
  evalY(0.73);

  return minD;
}

function rasterizeBabyMask(): { core: Uint8Array; halo: Uint8Array } {
  const core = new Uint8Array(GRID_W * GRID_H);
  const halo = new Uint8Array(GRID_W * GRID_H);

  let usedCanvas = false;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = GRID_W;
    canvas.height = GRID_H;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, GRID_W, GRID_H);

      // Core thick serif lettering
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 104px Georgia, "Times New Roman", serif';
      ctx.fillText('BABY', GRID_W / 2, GRID_H / 2 + 2);
      ctx.strokeText('BABY', GRID_W / 2, GRID_H / 2 + 2);

      const coreImg = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
      for (let i = 0; i < GRID_W * GRID_H; i++) {
        core[i] = coreImg[i * 4] > 115 ? 1 : 0;
      }

      // Expanded halo ring for contrasting border flowers & short-grass clearing
      ctx.lineWidth = 14;
      ctx.strokeText('BABY', GRID_W / 2, GRID_H / 2 + 2);
      const haloImg = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
      for (let i = 0; i < GRID_W * GRID_H; i++) {
        halo[i] = haloImg[i * 4] > 95 ? 1 : 0;
      }
      usedCanvas = true;
    }
  }

  if (!usedCanvas) {
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const u = (gx / (GRID_W - 1)) * 2 - 1;
        const v = (gy / (GRID_H - 1)) * 2 - 1;
        const d = sampleFallbackGlyphMask(u, v);
        const idx = gy * GRID_W + gx;
        core[idx] = d < 0.056 ? 1 : 0;
        halo[idx] = d < 0.11 ? 1 : 0;
      }
    }
  }

  return { core, halo };
}

export function buildBabyFieldLayout(seed = 20261127, densityFactor = 1): BabyFieldLayout {
  const rng = createRng(seed);
  const { core, halo } = rasterizeBabyMask();

  const sampleGrid = (arr: Uint8Array, x: number, z: number): boolean => {
    const gx = Math.round(((x + WORLD_W / 2) / WORLD_W) * (GRID_W - 1));
    const gz = Math.round(((z + WORLD_H / 2) / WORLD_H) * (GRID_H - 1));
    if (gx < 0 || gx >= GRID_W || gz < 0 || gz >= GRID_H) return false;
    return arr[gz * GRID_W + gx] === 1;
  };

  const isInsideLetterCore = (x: number, z: number) => sampleGrid(core, x, z);
  const isInsideLetterHalo = (x: number, z: number) => sampleGrid(halo, x, z);

  const letterRoses: FlowerSample[] = [];
  const borderTulips: FlowerSample[] = [];

  // Dense stratified jittered grid across the "BABY" bounding box so every stroke is lush & continuous
  const cols = Math.round(138 * Math.sqrt(densityFactor));
  const rows = Math.round(56 * Math.sqrt(densityFactor));
  const stepX = WORLD_W / cols;
  const stepZ = WORLD_H / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -WORLD_W / 2 + (c + 0.15 + rng() * 0.7) * stepX;
      const z = -WORLD_H / 2 + (r + 0.15 + rng() * 0.7) * stepZ;
      const gx = Math.round(((x + WORLD_W / 2) / WORLD_W) * (GRID_W - 1));
      const gz = Math.round(((z + WORLD_H / 2) / WORLD_H) * (GRID_H - 1));
      if (gx < 1 || gx >= GRID_W - 1 || gz < 1 || gz >= GRID_H - 1) continue;

      const idx = gz * GRID_W + gx;
      const y = getMeadowHeight(x, z);

      if (core[idx] === 1) {
        // Pure glowing White Roses forming the sculpted "BABY" letters, slightly elevated cushion
        letterRoses.push({
          x,
          y: y + 0.06,
          z,
          scale: 0.92 + rng() * 0.48,
          rotY: rng() * Math.PI * 2,
          leanX: (rng() - 0.5) * 0.18,
          leanZ: (rng() - 0.5) * 0.18,
          hueShift: (rng() - 0.5) * 0.08,
        });
      } else if (halo[idx] === 1) {
        // Rich crimson/ruby tulips tightly outlining the white-rose "BABY" strokes
        const nearCore =
          core[idx - 1] === 1 ||
          core[idx + 1] === 1 ||
          core[idx - GRID_W] === 1 ||
          core[idx + GRID_W] === 1 ||
          core[idx - 2] === 1 ||
          core[idx + 2] === 1;
        if (nearCore || rng() < 0.55) {
          borderTulips.push({
            x,
            y: y + 0.01,
            z,
            scale: 0.78 + rng() * 0.34,
            rotY: rng() * Math.PI * 2,
            leanX: (rng() - 0.5) * 0.14,
            leanZ: (rng() - 0.5) * 0.14,
            hueShift: rng() * 0.12,
          });
        }
      }
    }
  }

  return {
    letterRoses,
    borderTulips,
    isInsideLetterCore,
    isInsideLetterHalo,
  };
}
