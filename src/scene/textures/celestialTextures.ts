import * as THREE from 'three';

export interface BotanicalMaps {
  petalMap: THREE.CanvasTexture;
  petalBumpMap: THREE.CanvasTexture;
}

/**
 * Generates high-detail 512x512 procedural botanical petal color-vein & micro-bump textures
 * on an offscreen canvas so flowers exhibit realistic striations, velvety sheen, and dew.
 */
export function createBotanicalMaps(): BotanicalMaps {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    // Base soft luminous petal surface
    const grad = cCtx.createLinearGradient(0, size, 0, 0);
    grad.addColorStop(0.0, '#e5dcd5');
    grad.addColorStop(0.25, '#f7f3ef');
    grad.addColorStop(0.8, '#ffffff');
    grad.addColorStop(1.0, '#fdfbfa');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Delicate fan-like longitudinal petal veins
    for (let i = 0; i < 64; i++) {
      const frac = i / 63;
      const startX = size * 0.5 + (frac - 0.5) * size * 0.28;
      const endX = frac * size;
      const midX = (startX + endX) * 0.5 + (frac - 0.5) * 18;

      cCtx.strokeStyle = i % 3 === 0 ? 'rgba(218, 206, 200, 0.34)' : 'rgba(235, 228, 224, 0.22)';
      cCtx.lineWidth = i % 4 === 0 ? 1.8 : 1.0;
      cCtx.beginPath();
      cCtx.moveTo(startX, size);
      cCtx.quadraticCurveTo(midX, size * 0.48, endX, 0);
      cCtx.stroke();

      bCtx.strokeStyle = i % 3 === 0 ? 'rgba(205, 205, 205, 0.38)' : 'rgba(170, 170, 170, 0.22)';
      bCtx.lineWidth = i % 4 === 0 ? 2.0 : 1.1;
      bCtx.beginPath();
      bCtx.moveTo(startX, size);
      bCtx.quadraticCurveTo(midX, size * 0.48, endX, 0);
      bCtx.stroke();
    }

    // Subtle organic velvety cell micro-grain & morning dew flecks
    for (let i = 0; i < 1800; i++) {
      const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * size;
      const y = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * size;
      const r = 0.6 + (i % 4) * 0.45;
      const isHighlight = i % 9 === 0;
      bCtx.fillStyle = isHighlight ? 'rgba(245,245,245,0.22)' : 'rgba(110,110,110,0.12)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const petalMap = new THREE.CanvasTexture(colorCanvas);
  petalMap.colorSpace = THREE.SRGBColorSpace;
  petalMap.needsUpdate = true;

  const petalBumpMap = new THREE.CanvasTexture(bumpCanvas);
  petalBumpMap.needsUpdate = true;

  return { petalMap, petalBumpMap };
}

/**
 * Paints an ethereal, fine-art double-exposure feminine portrait silhouette
 * (graceful side profile, flowing hair dissolving into stardust, delicate flower behind ear)
 * into a 1024x1024 texture meant to be blended inside the glowing cratered Full Moon.
 *
 * Output channels:
 * - Red (R): luminous pearl silhouette & flowing hair highlight intensity [0..1]
 * - Green (G): soft background lunar mare shadow mask around silhouette [0..1]
 * - Blue (B): stardust & sparkle accent intensity [0..1]
 */
export function createMoonPortraitTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    // 1. Soft lunar maria darkening aura behind the portrait (Green channel) so pearl profile pops
    const mariaAura = ctx.createRadialGradient(485, 495, 60, 505, 512, 410);
    mariaAura.addColorStop(0, 'rgba(0, 225, 0, 0.95)');
    mariaAura.addColorStop(0.55, 'rgba(0, 175, 0, 0.72)');
    mariaAura.addColorStop(0.88, 'rgba(0, 60, 0, 0.22)');
    mariaAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mariaAura;
    ctx.fillRect(0, 0, size, size);

    // 2. Sculpted luminous side-profile silhouette (Red channel = glow intensity)
    ctx.save();
    ctx.shadowColor = 'rgba(255, 40, 0, 0.55)';
    ctx.shadowBlur = 18;

    const faceGrad = ctx.createLinearGradient(355, 240, 610, 740);
    faceGrad.addColorStop(0, 'rgba(255, 0, 0, 0.96)');
    faceGrad.addColorStop(0.45, 'rgba(232, 0, 0, 0.88)');
    faceGrad.addColorStop(0.8, 'rgba(170, 0, 0, 0.52)');
    faceGrad.addColorStop(1, 'rgba(80, 0, 0, 0.0)');

    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    // Crown & Forehead
    ctx.moveTo(520, 232);
    ctx.bezierCurveTo(455, 228, 412, 266, 402, 316);
    // Brow & gentle eye socket indent
    ctx.bezierCurveTo(397, 340, 396, 355, 404, 370);
    // Graceful nose bridge -> delicate nose tip
    ctx.bezierCurveTo(396, 384, 376, 408, 368, 424);
    ctx.bezierCurveTo(364, 432, 374, 438, 388, 440);
    // Philtrum & parted lips (upper + lower lip curve)
    ctx.bezierCurveTo(386, 448, 382, 454, 375, 461);
    ctx.bezierCurveTo(382, 465, 384, 468, 379, 472);
    ctx.bezierCurveTo(386, 476, 385, 483, 382, 488);
    // Chin & soft jawline
    ctx.bezierCurveTo(385, 501, 393, 514, 407, 519);
    // Slender neck & collarbone fading down into mist
    ctx.bezierCurveTo(426, 525, 432, 560, 428, 608);
    ctx.bezierCurveTo(424, 650, 392, 695, 368, 745);
    ctx.bezierCurveTo(450, 778, 568, 772, 646, 734);
    // Back of shoulder -> back of neck -> hair mass
    ctx.bezierCurveTo(605, 678, 558, 616, 545, 540);
    ctx.bezierCurveTo(598, 485, 634, 378, 592, 286);
    ctx.bezierCurveTo(574, 248, 548, 234, 520, 232);
    ctx.closePath();
    ctx.fill();

    // Soft bright moonlight rim highlighting her brow, nose ridge, lips, and chin
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.98)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(418, 284);
    ctx.bezierCurveTo(400, 314, 398, 344, 404, 370);
    ctx.bezierCurveTo(395, 386, 375, 410, 368, 424);
    ctx.bezierCurveTo(365, 432, 375, 437, 387, 440);
    ctx.bezierCurveTo(384, 452, 379, 458, 375, 461);
    ctx.stroke();

    // Delicate curled eyelashes
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(412 + i * 2.5, 368 + i * 0.8);
      ctx.quadraticCurveTo(400 + i * 2, 363 + i, 391 + i * 2, 358 + i * 1.4);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Flowing Celestial Hair Ribbons sweeping right into moonlit mist
    ctx.save();
    for (let i = 0; i < 38; i++) {
      const f = i / 37;
      const startX = 468 + f * 72;
      const startY = 236 + f * 96;
      const cp1x = 610 + Math.sin(f * 5.2) * 58;
      const cp1y = 225 + f * 170;
      const cp2x = 695 + Math.cos(f * 4.1) * 72;
      const cp2y = 385 + f * 210;
      const endX = 760 + Math.sin(f * 7.3) * 84;
      const endY = 520 + f * 245;

      const alpha = (0.28 + 0.55 * Math.sin(f * Math.PI)) * (1 - f * 0.25);
      const hairGrad = ctx.createLinearGradient(startX, startY, endX, endY);
      hairGrad.addColorStop(0, `rgba(255, 0, 0, ${alpha})`);
      hairGrad.addColorStop(0.65, `rgba(220, 0, 120, ${alpha * 0.72})`);
      hairGrad.addColorStop(1, 'rgba(0, 0, 255, 0.0)');

      ctx.strokeStyle = hairGrad;
      ctx.lineWidth = 2.4 + Math.sin(f * 9.0) * 1.4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
      ctx.stroke();
    }

    // 4. Delicate 6-petal lunar blossom tucked behind her ear
    const flowerCx = 532;
    const flowerCy = 415;
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2 + 0.2;
      ctx.save();
      ctx.translate(flowerCx + Math.cos(a) * 13, flowerCy + Math.sin(a) * 13);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(255, 0, 180, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255, 0, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(flowerCx, flowerCy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 5. Fine stardust sparkles trailing along her flowing hair (Blue + Red channels)
    for (let s = 0; s < 130; s++) {
      const rx = ((Math.sin(s * 91.7) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(s * 37.3) * 43758.5453) % 1 + 1) % 1;
      const sx = 460 + rx * 380;
      const sy = 215 + ry * 550;
      const distFromCenter = Math.hypot(sx - 512, sy - 512);
      if (distFromCenter > 410) continue;
      const rad = 1.1 + (s % 5) * 0.75;
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad * 3.5);
      glow.addColorStop(0, 'rgba(255, 0, 255, 0.92)');
      glow.addColorStop(0.5, 'rgba(180, 0, 220, 0.35)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, rad * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft circular edge vignette so everything melts seamlessly inside the Moon disc
    ctx.globalCompositeOperation = 'destination-in';
    const discMask = ctx.createRadialGradient(512, 512, 260, 512, 512, 445);
    discMask.addColorStop(0, 'rgba(255,255,255,1)');
    discMask.addColorStop(0.75, 'rgba(255,255,255,0.88)');
    discMask.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = discMask;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
