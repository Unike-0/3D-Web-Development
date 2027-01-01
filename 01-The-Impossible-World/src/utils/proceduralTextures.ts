import * as THREE from 'three';

/**
 * Generates an antique gallery clock dial texture (ivory #F4EFE6 with crisp dusk-navy indices).
 * Zero external image dependencies.
 */
export function createClockDialTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = size / 2;
  const cy = size / 2;

  // Soft ivory radial dial background
  const grad = ctx.createRadialGradient(cx, cy - 28, 20, cx, cy, 250);
  grad.addColorStop(0, '#FFFDF8');
  grad.addColorStop(0.76, '#F4EFE6');
  grad.addColorStop(1, '#CFC6B6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Outer brass chapter ring
  ctx.strokeStyle = '#151A36';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(21, 26, 54, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute ticks & 12 bold hour markers
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const isCardinal = i % 15 === 0;
    const outerR = 216;
    const innerR = isCardinal ? 176 : isHour ? 186 : 204;

    ctx.strokeStyle = isCardinal ? '#FF8A1F' : '#151A36';
    ctx.lineWidth = isCardinal ? 6 : isHour ? 4.2 : 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.stroke();
  }

  // Subtle inner ornamental ring
  ctx.strokeStyle = 'rgba(61, 30, 109, 0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a parchment map texture with delicate hidden coastline contours
 * and a minimalist compass rose. Used for both albedo (subtle) and emissive reveal.
 */
export function createBlankMapTextures(): {
  map: THREE.CanvasTexture;
  coastlineMask: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 640;

  // Base parchment albedo
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bCtx = baseCanvas.getContext('2d');
  if (bCtx) {
    const bg = bCtx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#F6F0E4');
    bg.addColorStop(0.5, '#EDE4D2');
    bg.addColorStop(1, '#DDD0B8');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, w, h);

    // Subtle paper grain fibers
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      bCtx.fillStyle =
        Math.random() > 0.5
          ? 'rgba(61, 30, 109, 0.035)'
          : 'rgba(255, 138, 31, 0.03)';
      bCtx.fillRect(x, y, Math.random() * 14 + 2, 1);
    }

    // Fine border cartographic frame
    bCtx.strokeStyle = 'rgba(21, 26, 54, 0.34)';
    bCtx.lineWidth = 3;
    bCtx.strokeRect(24, 24, w - 48, h - 48);
    bCtx.lineWidth = 1;
    bCtx.strokeRect(32, 32, w - 64, h - 64);

    // Subtle latitude/longitude grid
    bCtx.strokeStyle = 'rgba(21, 26, 54, 0.1)';
    bCtx.lineWidth = 1;
    for (let x = 96; x < w; x += 80) {
      bCtx.beginPath();
      bCtx.moveTo(x, 32);
      bCtx.lineTo(x, h - 32);
      bCtx.stroke();
    }
    for (let y = 104; y < h; y += 84) {
      bCtx.beginPath();
      bCtx.moveTo(32, y);
      bCtx.lineTo(w - 32, y);
      bCtx.stroke();
    }
  }

  // Hidden coastline & compass rose mask (glows softly on hover / inspection)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext('2d');
  if (mCtx) {
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, w, h);

    mCtx.strokeStyle = '#FF8A1F';
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';

    // Topographic island coastline
    mCtx.lineWidth = 3.2;
    mCtx.beginPath();
    mCtx.moveTo(118, 224);
    mCtx.bezierCurveTo(148, 152, 242, 128, 304, 178);
    mCtx.bezierCurveTo(356, 218, 392, 198, 408, 258);
    mCtx.bezierCurveTo(426, 326, 360, 392, 294, 412);
    mCtx.bezierCurveTo(222, 434, 194, 372, 150, 362);
    mCtx.bezierCurveTo(96, 350, 88, 290, 118, 224);
    mCtx.closePath();
    mCtx.stroke();

    // Inner contour lines
    mCtx.lineWidth = 1.6;
    mCtx.strokeStyle = '#FFD09C';
    mCtx.beginPath();
    mCtx.moveTo(156, 244);
    mCtx.bezierCurveTo(176, 192, 248, 176, 290, 212);
    mCtx.bezierCurveTo(324, 242, 344, 242, 348, 286);
    mCtx.bezierCurveTo(352, 336, 308, 364, 256, 366);
    mCtx.bezierCurveTo(206, 368, 138, 296, 156, 244);
    mCtx.closePath();
    mCtx.stroke();

    // Dotted voyage path
    mCtx.setLineDash([7, 9]);
    mCtx.lineWidth = 2.2;
    mCtx.strokeStyle = '#FF8A1F';
    mCtx.beginPath();
    mCtx.moveTo(82, 492);
    mCtx.quadraticCurveTo(192, 456, 266, 316);
    mCtx.stroke();
    mCtx.setLineDash([]);

    // Compass rose lower-right
    const rx = 382;
    const ry = 496;
    mCtx.strokeStyle = '#FF8A1F';
    mCtx.lineWidth = 2;
    mCtx.beginPath();
    mCtx.arc(rx, ry, 42, 0, Math.PI * 2);
    mCtx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 52 : 30;
      mCtx.beginPath();
      mCtx.moveTo(rx, ry);
      mCtx.lineTo(rx + Math.cos(a) * len, ry + Math.sin(a) * len);
      mCtx.stroke();
    }

    // Subtle copy of coastlines painted faintly onto base albedo too
    if (bCtx) {
      bCtx.save();
      bCtx.globalAlpha = 0.22;
      bCtx.drawImage(maskCanvas, 0, 0);
      bCtx.restore();
    }
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const coastlineMask = new THREE.CanvasTexture(maskCanvas);
  coastlineMask.colorSpace = THREE.SRGBColorSpace;
  coastlineMask.anisotropy = 4;

  return { map, coastlineMask };
}
