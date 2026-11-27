/**
 * Deterministic terrain & noise math shared across the ground mesh, flower placement,
 * grass distribution, and camera height clamping so every stem rests cleanly on the earth.
 */

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let maxAmp = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * (smoothNoise2D(x * frequency, z * frequency) * 2 - 1);
    maxAmp += amplitude;
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return value / maxAmp;
}

export function ridgedNoise2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.55;
  let frequency = 1;
  let weight = 1;
  let sum = 0;

  for (let i = 0; i < octaves; i++) {
    const n = smoothNoise2D(x * frequency, z * frequency) * 2 - 1;
    let signal = 1 - Math.abs(n);
    signal = signal * signal * weight;
    weight = Math.max(0, Math.min(1, signal * 1.8));
    value += signal * amplitude;
    sum += amplitude;
    frequency *= 2.12;
    amplitude *= 0.5;
  }
  return value / sum;
}

/**
 * Meadow ground height at world coordinates (x, z).
 * Keeps the central "BABY" floral emblem plateau gentle and readable while surrounding
 * meadow slopes rise naturally into soft hillside ridges.
 */
export function getMeadowHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x * 0.85, z * 1.15);
  // Smooth bowl attenuation: flat-ish inside the 22m center clearing, gentle hills beyond
  const plateauFactor = Math.min(1, Math.max(0, (distFromCenter - 14) / 26));
  const smoothPlateau = plateauFactor * plateauFactor * (3 - 2 * plateauFactor);

  const microRoll = fbm2D(x * 0.045 + 3.1, z * 0.045 - 1.7, 3) * 0.35;
  const macroHills = fbm2D(x * 0.015 - 7.4, z * 0.015 + 4.2, 4) * 4.8;

  // Rise subtly at the outer valley flanks so the meadow sits in a natural amphitheater
  const rimDist = Math.max(0, Math.hypot(x * 0.72, (z - 10) * 0.9) - 52);
  const rimRise = Math.min(14, Math.pow(rimDist * 0.032, 1.55) * 6.5);

  return microRoll * (0.35 + 0.65 * smoothPlateau) + macroHills * smoothPlateau + rimRise;
}

/**
 * Distant alpine mountain range height at world (x, z), designed for z in [-340, -75].
 * Carves a majestic central valley saddle around x = 0 so twin snow-capped peaks
 * naturally frame the glowing Full Moon above the horizon.
 */
export function getMountainHeight(x: number, z: number): number {
  if (z > -72) return -2;

  const northProgress = Math.min(1, Math.max(0, (-z - 72) / 170));
  const ridgeBase = ridgedNoise2D(x * 0.011 + 2.4, z * 0.011 - 5.1, 5);
  const detailRidge = ridgedNoise2D(x * 0.028 - 4.2, z * 0.028 + 1.9, 3);

  // Twin alpine hero massifs flanking x = -68 and x = +72, leaving a dramatic saddle near x = 0
  const leftPeakMask = Math.exp(-Math.pow((x + 68) / 56, 2) - Math.pow((z + 185) / 88, 2));
  const rightPeakMask = Math.exp(-Math.pow((x - 72) / 58, 2) - Math.pow((z + 195) / 92, 2));
  const backRangeMask = Math.exp(-Math.pow((z + 275) / 72, 2)) * (0.65 + 0.35 * Math.sin(x * 0.018));
  const saddleDip = 1 - 0.56 * Math.exp(-Math.pow(x / 34, 2) - Math.pow((z + 175) / 85, 2));

  const envelope = Math.pow(northProgress, 1.15) * (36 + 38 * (leftPeakMask + rightPeakMask) + 46 * backRangeMask);
  const sculpted = envelope * (0.42 + 0.78 * ridgeBase + 0.22 * detailRidge) * saddleDip;

  // Smoothly blend southern foothills down to meadow floor
  const foothillFade = Math.min(1, Math.max(0, (-z - 72) / 34));
  return getMeadowHeight(x, -72) * (1 - foothillFade) + sculpted * foothillFade;
}

/**
 * Seeded deterministic PRNG (Mulberry32) so floral composition is consistent across renders.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
