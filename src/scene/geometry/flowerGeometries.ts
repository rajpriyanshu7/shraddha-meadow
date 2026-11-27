import * as THREE from 'three';

interface GeometryPart {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  petalMasks: number[];
  indices: number[];
}

function createAccumulator(): GeometryPart {
  return {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    petalMasks: [],
    indices: [],
  };
}

function finalizeGeometry(acc: GeometryPart): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(acc.colors, 3));
  geom.setAttribute('aPetalMask', new THREE.Float32BufferAttribute(acc.petalMasks, 1));
  geom.setIndex(acc.indices);
  geom.computeVertexNormals();
  return geom;
}

function pushVertex(
  acc: GeometryPart,
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  r: number,
  g: number,
  b: number,
  petalMask: number
): number {
  const idx = acc.positions.length / 3;
  // Ambient occlusion darkening right where stem meets soil (y in [0..0.12])
  const groundAo = 0.52 + 0.48 * Math.min(1, Math.max(0, y / 0.12));
  acc.positions.push(x, y, z);
  acc.normals.push(0, 1, 0);
  acc.uvs.push(u, v);
  acc.colors.push(r * groundAo, g * groundAo, b * groundAo);
  acc.petalMasks.push(petalMask);
  return idx;
}

function addTaperedStem(
  acc: GeometryPart,
  height: number,
  baseRadius: number,
  topRadius: number,
  curveX: number,
  curveZ: number,
  segments = 6,
  radialSegs = 6,
  baseColor: [number, number, number] = [0.10, 0.24, 0.08],
  tipColor: [number, number, number] = [0.22, 0.43, 0.14]
): void {
  const startIdx = acc.positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t * height;
    const cx = curveX * t * t;
    const cz = curveZ * t * t;
    const rad = baseRadius + (topRadius - baseRadius) * t;
    const cr = baseColor[0] + (tipColor[0] - baseColor[0]) * t;
    const cg = baseColor[1] + (tipColor[1] - baseColor[1]) * t;
    const cb = baseColor[2] + (tipColor[2] - baseColor[2]) * t;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      pushVertex(
        acc,
        cx + Math.cos(a) * rad,
        y,
        cz + Math.sin(a) * rad,
        s / radialSegs,
        t,
        cr,
        cg,
        cb,
        0
      );
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      const a = startIdx + i * radialSegs + s;
      const b = startIdx + i * radialSegs + nextS;
      const c = startIdx + (i + 1) * radialSegs + s;
      const d = startIdx + (i + 1) * radialSegs + nextS;
      acc.indices.push(a, c, b, b, c, d);
    }
  }
}

function addLeafBlade(
  acc: GeometryPart,
  origin: [number, number, number],
  yaw: number,
  length: number,
  width: number,
  pitchUp: number,
  archDrop: number,
  baseColor: [number, number, number] = [0.12, 0.29, 0.09],
  tipColor: [number, number, number] = [0.25, 0.49, 0.16]
): void {
  const segs = 6;
  const startIdx = acc.positions.length / 3;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const profile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const halfW = width * 0.5 * profile;
    const forward = length * t;
    const rise = pitchUp * length * t - archDrop * length * t * t;
    const cup = halfW * 0.22;

    const cr = baseColor[0] + (tipColor[0] - baseColor[0]) * t;
    const cg = baseColor[1] + (tipColor[1] - baseColor[1]) * t;
    const cb = baseColor[2] + (tipColor[2] - baseColor[2]) * t;

    const offsets = [-halfW, 0, halfW];
    const cupY = [cup, -cup * 0.35, cup];
    for (let k = 0; k < 3; k++) {
      const lx = offsets[k];
      const lz = forward;
      const wx = origin[0] + lx * cosY + lz * sinY;
      const wy = origin[1] + rise + cupY[k];
      const wz = origin[2] - lx * sinY + lz * cosY;
      pushVertex(acc, wx, wy, wz, k * 0.5, t, cr, cg, cb, 0);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = startIdx + i * 3;
    const r1 = startIdx + (i + 1) * 3;
    acc.indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    acc.indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
}

/**
 * Adds a double-sided sculpted curved flower petal with proper UVs for vein/bump texturing,
 * edge ruffle modulation, and organic spoon cupping.
 */
function addSculptedPetal(
  acc: GeometryPart,
  origin: [number, number, number],
  yaw: number,
  tiltOut: number,
  length: number,
  maxWidth: number,
  cupDepth: number,
  recurve: number,
  baseRGB: [number, number, number],
  tipRGB: [number, number, number],
  petalMask = 1.0,
  segs = 7,
  edgeRipple = 0
): void {
  const startIdx = acc.positions.length / 3;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosT = Math.cos(tiltOut);
  const sinT = Math.sin(tiltOut);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const widthCurve =
      Math.sin(Math.pow(t, 0.58) * Math.PI) * (0.32 + 0.68 * Math.sin(t * Math.PI * 0.86));
    const halfW = maxWidth * 0.5 * Math.max(0.06, widthCurve);

    const v = length * t;
    const bendOut = recurve * length * Math.pow(t, 2.15);

    const cr = baseRGB[0] + (tipRGB[0] - baseRGB[0]) * t;
    const cg = baseRGB[1] + (tipRGB[1] - baseRGB[1]) * t;
    const cb = baseRGB[2] + (tipRGB[2] - baseRGB[2]) * t;

    const uOffsets = [-halfW, -halfW * 0.35, 0, halfW * 0.35, halfW];
    const edgeWave = edgeRipple * Math.sin(t * 16.0) * t;
    const cupZ = [
      cupDepth * Math.sin(t * Math.PI) + edgeWave,
      cupDepth * 0.32 * Math.sin(t * Math.PI),
      0,
      cupDepth * 0.32 * Math.sin(t * Math.PI),
      cupDepth * Math.sin(t * Math.PI) - edgeWave,
    ];

    for (let k = 0; k < 5; k++) {
      const lx = uOffsets[k];
      const localZ = bendOut - cupZ[k];
      const localY = v;
      const ty = localY * cosT - localZ * sinT;
      const tz = localY * sinT + localZ * cosT;
      const wx = origin[0] + lx * cosY + tz * sinY;
      const wy = origin[1] + ty;
      const wz = origin[2] - lx * sinY + tz * cosY;
      pushVertex(acc, wx, wy, wz, k / 4, t, cr, cg, cb, petalMask);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = startIdx + i * 5;
    const r1 = startIdx + (i + 1) * 5;
    for (let k = 0; k < 4; k++) {
      const a = r0 + k;
      const b = r0 + k + 1;
      const c = r1 + k;
      const d = r1 + k + 1;
      acc.indices.push(a, c, b, b, c, d);
      acc.indices.push(a, b, c, b, d, c);
    }
  }
}

/**
 * 1. TULIP: Arching stem, two broad clasping lance leaves, dark inner anthers, and 6-petal cupped blossom.
 */
export function createTulipGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const stemH = 0.58;
  const cx = 0.025;
  const cz = 0.015;

  addTaperedStem(acc, stemH, 0.013, 0.009, cx, cz, 6, 6);
  addLeafBlade(acc, [0, 0.03, 0], 0.4, 0.37, 0.098, 0.88, 0.25);
  addLeafBlade(acc, [0, 0.06, 0], 3.45, 0.34, 0.090, 0.94, 0.28);

  const head: [number, number, number] = [cx, stemH - 0.01, cz];

  // Inner dark velvet stamens & golden pistil visible when looking inside the tulip cup
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const sx = head[0] + Math.cos(a) * 0.014;
    const sz = head[2] + Math.sin(a) * 0.014;
    addTaperedStem(
      acc,
      0.072,
      0.004,
      0.006,
      Math.cos(a) * 0.008,
      Math.sin(a) * 0.008,
      2,
      4,
      [0.18, 0.14, 0.08],
      [0.24, 0.16, 0.08]
    );
    const tipIdx = pushVertex(acc, sx, head[1] + 0.075, sz, 0.5, 1, 0.22, 0.14, 0.09, 0);
    const baseA = pushVertex(acc, sx - 0.005, head[1] + 0.05, sz, 0.2, 0.6, 0.16, 0.10, 0.06, 0);
    const baseB = pushVertex(acc, sx + 0.005, head[1] + 0.05, sz, 0.8, 0.6, 0.16, 0.10, 0.06, 0);
    acc.indices.push(tipIdx, baseA, baseB, tipIdx, baseB, baseA);
  }

  // 3 inner cupped petals
  for (let i = 0; i < 3; i++) {
    const yaw = (i / 3) * Math.PI * 2;
    addSculptedPetal(
      acc,
      head,
      yaw,
      0.23,
      0.17,
      0.105,
      0.036,
      -0.08,
      [0.84, 0.74, 0.62],
      [1.0, 0.99, 0.98],
      1.0,
      7
    );
  }
  // 3 outer staggered broader petals
  for (let i = 0; i < 3; i++) {
    const yaw = ((i + 0.5) / 3) * Math.PI * 2;
    addSculptedPetal(
      acc,
      [cx + Math.sin(yaw) * 0.013, stemH - 0.015, cz + Math.cos(yaw) * 0.013],
      yaw,
      0.34,
      0.176,
      0.114,
      0.04,
      0.05,
      [0.86, 0.78, 0.66],
      [1.0, 1.0, 1.0],
      1.0,
      7
    );
  }

  return finalizeGeometry(acc);
}

/**
 * 2. WHITE ROSE: 22-petal Fibonacci spiral rosette with delicate recurved outer margins,
 * 5-pointed calyx sepals, and compound foliage leaves.
 */
export function createWhiteRoseGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const stemH = 0.43;
  const cx = 0.015;
  const cz = -0.01;

  addTaperedStem(acc, stemH, 0.011, 0.008, cx, cz, 5, 5, [0.10, 0.22, 0.09], [0.18, 0.35, 0.13]);
  addLeafBlade(acc, [0.004, 0.13, 0], 1.1, 0.19, 0.078, 0.35, 0.22);
  addLeafBlade(acc, [0.004, 0.14, 0], 1.75, 0.13, 0.058, 0.32, 0.18);
  addLeafBlade(acc, [0.008, 0.22, -0.004], 4.2, 0.17, 0.072, 0.32, 0.20);

  const head: [number, number, number] = [cx, stemH, cz];

  for (let i = 0; i < 5; i++) {
    const yaw = (i / 5) * Math.PI * 2;
    addSculptedPetal(
      acc,
      [head[0], head[1] - 0.006, head[2]],
      yaw,
      1.3,
      0.072,
      0.025,
      0.004,
      0.24,
      [0.14, 0.30, 0.11],
      [0.24, 0.44, 0.16],
      0.0,
      3
    );
  }

  const totalPetals = 21;
  const goldenAngle = 2.39996323;
  for (let i = 0; i < totalPetals; i++) {
    const t = i / (totalPetals - 1);
    const yaw = i * goldenAngle;
    const radius = 0.005 + t * 0.031;
    const tilt = 0.16 + t * 0.96;
    const len = 0.076 + t * 0.062;
    const width = 0.064 + t * 0.06;
    const recurve = -0.16 + t * 0.44;

    const baseCol: [number, number, number] = [
      0.97 - t * 0.02,
      0.91 + t * 0.06,
      0.80 + t * 0.16,
    ];
    const tipCol: [number, number, number] = [1.0, 0.996, 0.99];

    addSculptedPetal(
      acc,
      [
        head[0] + Math.sin(yaw) * radius,
        head[1] + (1 - t) * 0.016,
        head[2] + Math.cos(yaw) * radius,
      ],
      yaw,
      tilt,
      len,
      width,
      0.028,
      recurve,
      baseCol,
      tipCol,
      1.0,
      5,
      t * 0.005
    );
  }

  return finalizeGeometry(acc);
}

/**
 * 3. SPIDER LILY (Lycoris): Tall slender stem with 6 radially fanned florets,
 * ruffled reflexed ribbon petals, and 6 sweeping golden-tipped curved stamens.
 */
export function createSpiderLilyGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const stemH = 0.70;
  const cx = -0.015;
  const cz = 0.02;

  addTaperedStem(acc, stemH, 0.010, 0.007, cx, cz, 6, 5, [0.14, 0.29, 0.11], [0.24, 0.44, 0.16]);

  const head: [number, number, number] = [cx, stemH, cz];
  const florets = 6;

  for (let f = 0; f < florets; f++) {
    const fYaw = (f / florets) * Math.PI * 2 + 0.25;
    const fx = head[0] + Math.sin(fYaw) * 0.024;
    const fy = head[1] + 0.01;
    const fz = head[2] + Math.cos(fYaw) * 0.024;

    // 4 ruffled reflexed narrow ribbon petals
    for (let p = 0; p < 4; p++) {
      const pYaw = fYaw + (p - 1.5) * 0.68;
      addSculptedPetal(
        acc,
        [fx, fy, fz],
        pYaw,
        0.96 + (p % 2) * 0.15,
        0.14,
        0.025,
        0.007,
        0.62,
        [0.85, 0.78, 0.76],
        [1.0, 0.98, 0.98],
        1.0,
        5,
        0.007
      );
    }

    // 6 long graceful sweeping curved stamens with golden pollen tips
    for (let s = 0; s < 6; s++) {
      const sYaw = fYaw + (s - 2.5) * 0.24;
      const cosS = Math.cos(sYaw);
      const sinS = Math.sin(sYaw);
      const stamenLen = 0.22 + (s % 2) * 0.036;
      const segs = 6;
      const startIdx = acc.positions.length / 3;

      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        const out = stamenLen * t;
        const archY = 0.026 * Math.sin(t * Math.PI * 0.7) + 0.062 * Math.pow(t, 2.35);
        const halfW = k === segs ? 0.0062 : 0.0021;
        const isTip = k >= segs - 1;
        const cr = isTip ? 1.0 : 0.96;
        const cg = isTip ? 0.84 : 0.89;
        const cb = isTip ? 0.36 : 0.86;

        const wx = fx + out * sinS;
        const wy = fy + archY;
        const wz = fz + out * cosS;
        pushVertex(acc, wx - cosS * halfW, wy, wz + sinS * halfW, 0.2, t, cr, cg, cb, isTip ? 0.0 : 1.0);
        pushVertex(acc, wx + cosS * halfW, wy, wz - sinS * halfW, 0.8, t, cr, cg, cb, isTip ? 0.0 : 1.0);
      }

      for (let k = 0; k < segs; k++) {
        const a = startIdx + k * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        acc.indices.push(a, c, b, b, c, d, a, b, c, b, d, c);
      }
    }
  }

  return finalizeGeometry(acc);
}

/**
 * 4. CHAMOMILE / WILD DAISY.
 */
export function createDaisyGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const stemH = 0.36;
  addTaperedStem(acc, stemH, 0.007, 0.005, 0.01, 0.01, 4, 4);
  addLeafBlade(acc, [0, 0.05, 0], 0.8, 0.13, 0.042, 0.55, 0.16);

  const centerIdx = pushVertex(acc, 0.01, stemH + 0.024, 0.01, 0.5, 0.5, 0.98, 0.78, 0.16, 0.0);
  const ringStart = acc.positions.length / 3;
  const ringSegs = 10;
  for (let i = 0; i < ringSegs; i++) {
    const a = (i / ringSegs) * Math.PI * 2;
    pushVertex(
      acc,
      0.01 + Math.cos(a) * 0.026,
      stemH + 0.005,
      0.01 + Math.sin(a) * 0.026,
      0.5 + Math.cos(a) * 0.5,
      0.5 + Math.sin(a) * 0.5,
      0.86,
      0.60,
      0.12,
      0.0
    );
  }
  for (let i = 0; i < ringSegs; i++) {
    acc.indices.push(centerIdx, ringStart + i, ringStart + ((i + 1) % ringSegs));
  }

  for (let i = 0; i < 14; i++) {
    const yaw = (i / 14) * Math.PI * 2;
    addSculptedPetal(
      acc,
      [0.01 + Math.sin(yaw) * 0.019, stemH + 0.005, 0.01 + Math.cos(yaw) * 0.019],
      yaw,
      1.36,
      0.075,
      0.022,
      0.002,
      0.15,
      [0.95, 0.94, 0.88],
      [1.0, 1.0, 1.0],
      1.0,
      3
    );
  }

  return finalizeGeometry(acc);
}

/**
 * 5. LAVENDER SPIKE.
 */
export function createLavenderGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const stemH = 0.55;
  addTaperedStem(acc, stemH, 0.008, 0.004, -0.01, 0.01, 4, 4, [0.16, 0.28, 0.16], [0.24, 0.36, 0.24]);
  addLeafBlade(acc, [0, 0.04, 0], 1.9, 0.16, 0.028, 0.78, 0.15, [0.18, 0.32, 0.18], [0.28, 0.42, 0.26]);

  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const y = 0.31 + frac * 0.23;
    const rad = 0.019 * (1 - frac * 0.45);
    for (let k = 0; k < 4; k++) {
      const yaw = (k / 4) * Math.PI * 2 + t * 0.7;
      addSculptedPetal(
        acc,
        [-0.01 + Math.sin(yaw) * rad * 0.4, y, 0.01 + Math.cos(yaw) * rad * 0.4],
        yaw,
        0.55,
        0.038,
        0.023,
        0.008,
        0.05,
        [0.52, 0.38, 0.76],
        [0.74, 0.58, 0.96],
        1.0,
        2
      );
    }
  }
  return finalizeGeometry(acc);
}

/**
 * 6. TAPERED GRASS BLADE.
 */
export function createGrassBladeGeometry(): THREE.BufferGeometry {
  const acc = createAccumulator();
  const height = 0.56;
  const baseW = 0.035;
  const segs = 4;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * height;
    const halfW = baseW * 0.5 * (1 - Math.pow(t, 1.35));
    const lean = t * t * 0.10;
    const r = 0.11 + 0.19 * t;
    const g = 0.26 + 0.34 * t;
    const b = 0.08 + 0.09 * t;
    pushVertex(acc, -halfW, y, lean, 0, t, r, g, b, 0);
    pushVertex(acc, halfW, y, lean, 1, t, r, g, b, 0);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    acc.indices.push(a, c, b, b, c, d, a, b, c, b, d, c);
  }

  return finalizeGeometry(acc);
}

/**
 * 7. ARTICULATED SOARING BIRD: Streamlined head/beak/torso, notched swallow tail,
 * and multi-segment cambered wings (`abs(x)` enables realistic two-phase whip flapping).
 */
export function createBirdGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const addTri = (a: number, b: number, c: number, doubleSided = true) => {
    indices.push(a, b, c);
    if (doubleSided) indices.push(a, c, b);
  };
  const v = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };

  // Streamlined body & forked tail
  const beak = v(0, 0.015, 0.46);
  const headTop = v(0, 0.062, 0.24);
  const chestBot = v(0, -0.048, 0.14);
  const shoulderCenter = v(0, 0.045, 0.04);
  const bellyRear = v(0, -0.025, -0.18);
  const tailRoot = v(0, 0.025, -0.32);
  const tailL = v(-0.17, 0.025, -0.62);
  const tailNotch = v(0, 0.02, -0.48);
  const tailR = v(0.17, 0.025, -0.62);

  addTri(beak, headTop, chestBot);
  addTri(headTop, shoulderCenter, chestBot);
  addTri(shoulderCenter, bellyRear, chestBot);
  addTri(shoulderCenter, tailRoot, bellyRear);
  addTri(tailRoot, tailL, tailNotch);
  addTri(tailRoot, tailNotch, tailR);

  // Articulated cambered wings (shoulder -> inner -> wrist -> primary tip)
  const buildWing = (sign: number) => {
    const sLead = v(sign * 0.08, 0.035, 0.10);
    const sTrail = v(sign * 0.08, 0.018, -0.16);
    const mLead = v(sign * 0.42, 0.068, 0.08);
    const mTrail = v(sign * 0.42, 0.028, -0.22);
    const oLead = v(sign * 0.78, 0.055, -0.02);
    const oTrail = v(sign * 0.74, 0.022, -0.20);
    const tip = v(sign * 1.14, 0.032, -0.24);

    addTri(sLead, mLead, mTrail);
    addTri(sLead, mTrail, sTrail);
    addTri(mLead, oLead, oTrail);
    addTri(mLead, oTrail, mTrail);
    addTri(oLead, tip, oTrail);
  };

  buildWing(-1);
  buildWing(1);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
