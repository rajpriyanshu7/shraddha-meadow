import * as THREE from 'three';

export interface CameraWaypoint {
  t: number;
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface ChapterInfo {
  id: string;
  label: string;
  subtitle: string;
  progress: number;
}

export const CHAPTERS: ChapterInfo[] = [
  {
    id: 'flowers',
    label: 'The Meadow',
    subtitle: 'Tulips, white roses & spider lilies swaying at dusk',
    progress: 0.0,
  },
  {
    id: 'baby',
    label: 'Written in Roses',
    subtitle: 'Drone ascent over the floral heart of the valley',
    progress: 0.46,
  },
  {
    id: 'mountains',
    label: 'Alpine Horizon',
    subtitle: 'Climbing past twilight ridges & valley mist',
    progress: 0.72,
  },
  {
    id: 'moon',
    label: 'Under the Moon',
    subtitle: 'MY DEAR BABY SHRADDHA',
    progress: 0.96,
  },
];

// Synchronized keyframes parameterized explicitly by progress `t` in [0, 1]
// so camera position and gimbal lookAt stay tightly locked through every act.
const KEYFRAMES: CameraWaypoint[] = [
  { t: 0.0, position: [-4.2, 0.85, 22.8], lookAt: [-1.2, 0.58, 18.0] },   // Macro inside petals
  { t: 0.14, position: [1.4, 1.12, 17.8], lookAt: [0.2, 0.7, 11.4] },     // Skimming tulip & lily crowns
  { t: 0.26, position: [4.8, 5.2, 15.6], lookAt: [0.0, 0.4, 2.2] },       // Drone lift-off
  { t: 0.38, position: [1.4, 21.5, 14.8], lookAt: [0.0, 0.2, 0.0] },      // Climbing into "BABY" view
  { t: 0.5, position: [0.0, 27.5, 13.6], lookAt: [0.0, 0.2, -0.3] },      // Drone hero frame over "BABY"
  { t: 0.62, position: [-2.4, 28.8, 3.0], lookAt: [0.0, 14.0, -95.0] },   // Gimbal tilting up toward valley
  { t: 0.74, position: [-1.2, 31.5, -14.0], lookAt: [0.0, 34.0, -185.0] },// Snow-capped mountain peaks
  { t: 0.86, position: [0.0, 36.2, -29.0], lookAt: [0.0, 74.0, -255.0] }, // Sweeping from ridge to sky
  { t: 1.0, position: [0.0, 40.5, -42.0], lookAt: [0.0, 92.0, -265.0] },  // Full Moon & "MY DEAR BABY SHRADDHA"
];

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function sampleKeyframes(t: number, outPos: THREE.Vector3, outTarget: THREE.Vector3): void {
  const clamped = Math.max(0, Math.min(1, t));
  let idx = 0;
  while (idx < KEYFRAMES.length - 2 && clamped > KEYFRAMES[idx + 1].t) {
    idx++;
  }

  const k1 = KEYFRAMES[idx];
  const k2 = KEYFRAMES[idx + 1];
  const k0 = KEYFRAMES[Math.max(0, idx - 1)];
  const k3 = KEYFRAMES[Math.min(KEYFRAMES.length - 1, idx + 2)];

  const span = Math.max(1e-5, k2.t - k1.t);
  const localU = Math.max(0, Math.min(1, (clamped - k1.t) / span));

  outPos.set(
    catmullRomValue(k0.position[0], k1.position[0], k2.position[0], k3.position[0], localU),
    catmullRomValue(k0.position[1], k1.position[1], k2.position[1], k3.position[1], localU),
    catmullRomValue(k0.position[2], k1.position[2], k2.position[2], k3.position[2], localU)
  );

  outTarget.set(
    catmullRomValue(k0.lookAt[0], k1.lookAt[0], k2.lookAt[0], k3.lookAt[0], localU),
    catmullRomValue(k0.lookAt[1], k1.lookAt[1], k2.lookAt[1], k3.lookAt[1], localU),
    catmullRomValue(k0.lookAt[2], k1.lookAt[2], k2.lookAt[2], k3.lookAt[2], localU)
  );
}

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();

/**
 * Evaluates responsive drone camera position, lookAt target, and FOV based on
 * progress t in [0, 1] and viewport aspect ratio (mobile portrait vs desktop widescreen).
 */
export function evaluateDroneCamera(
  t: number,
  aspect: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3
): number {
  const clamped = Math.max(0, Math.min(1, t));
  sampleKeyframes(clamped, _pos, _target);

  // Portrait mobile adjustment (aspect < 1): pull drone higher/back during "BABY"
  // and Moon acts, and widen vertical FOV so nothing crops horizontally.
  const portraitFactor = Math.max(0, Math.min(1, (1.0 - aspect) / 0.55));
  const babyWindow = Math.exp(-Math.pow((clamped - 0.48) / 0.16, 2));
  const moonWindow = Math.max(0, (clamped - 0.76) / 0.24);

  _pos.y += portraitFactor * (babyWindow * 16.5 + moonWindow * 3.0);
  _pos.z += portraitFactor * (babyWindow * 8.0);

  // During the finale on mobile portrait, angle target slightly lower so the Moon sits high
  // in the upper third while "MY DEAR BABY SHRADDHA" breathes cleanly below it
  _target.y -= portraitFactor * moonWindow * 12.0;

  outPos.copy(_pos);
  outTarget.copy(_target);

  // Responsive FOV: 48deg on wide desktop, expanding smoothly up to ~62deg on narrow mobile portrait
  const baseFov = 48 + portraitFactor * 14;
  const teleAdjust = moonWindow * (portraitFactor > 0.3 ? -2 : -5);
  return baseFov + teleAdjust;
}
