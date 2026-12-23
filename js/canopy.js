/**
 * Ambient engraved dappled-light canopy canvas.
 * Renders airy, widely spaced botanical branches entering from the upper
 * margins through fine diagonal hatch masks, clearing an elliptical zone
 * behind .light-clear elements. Respects prefers-reduced-motion.
 */

const WIDE_BOUGHS = [
  // Crisp foreground boughs framing upper-left and right margins
  { layer: 1, ox: -0.04, oy: 0.04, angle: 0.56, len: 0.34, curve: 0.14, leaves: 5, scale: 0.92, phase: 0.0 },
  { layer: 1, ox: -0.03, oy: 0.28, angle: 0.24, len: 0.26, curve: -0.12, leaves: 4, scale: 0.78, phase: 1.3 },
  { layer: 1, ox: 1.04, oy: 0.14, angle: 2.58, len: 0.34, curve: -0.15, leaves: 5, scale: 0.90, phase: 2.2 },
  { layer: 1, ox: 1.03, oy: 0.38, angle: 2.90, len: 0.24, curve: 0.12, leaves: 4, scale: 0.74, phase: 3.4 },
  // Soft blurred background boughs descending gently from top edge
  { layer: 0, ox: 0.27, oy: -0.05, angle: 1.08, len: 0.30, curve: 0.16, leaves: 5, scale: 0.76, phase: 0.9 },
  { layer: 0, ox: 0.76, oy: -0.05, angle: 2.12, len: 0.28, curve: -0.15, leaves: 5, scale: 0.72, phase: 2.7 },
];

const NARROW_BOUGHS = [
  { layer: 1, ox: -0.06, oy: 0.02, angle: 0.68, len: 0.44, curve: 0.13, leaves: 4, scale: 0.72, phase: 0.2 },
  { layer: 1, ox: 1.06, oy: 0.08, angle: 2.48, len: 0.42, curve: -0.14, leaves: 4, scale: 0.70, phase: 1.8 },
  { layer: 0, ox: 0.62, oy: -0.04, angle: 1.72, len: 0.28, curve: -0.12, leaves: 4, scale: 0.64, phase: 3.0 },
];

function drawLeaf(ctx, x, y, angle, length, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Delicate short petiole before the blade begins
  const stem = length * 0.16;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(stem, 0);
  ctx.lineWidth = Math.max(1, width * 0.11);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(stem, 0);
  ctx.bezierCurveTo(stem + length * 0.24, -width, stem + length * 0.72, -width * 0.78, stem + length, 0);
  ctx.bezierCurveTo(stem + length * 0.72, width * 0.78, stem + length * 0.24, width, stem, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBough(ctx, bough, w, h, sway) {
  const dim = Math.min(w, h);
  const startX = bough.ox * w;
  const startY = bough.oy * h;
  const totalLen = bough.len * Math.max(w, h * 0.92);
  const baseAngle = bough.angle + sway * 0.018;

  const endX = startX + Math.cos(baseAngle) * totalLen;
  const endY = startY + Math.sin(baseAngle) * totalLen;
  const perp = baseAngle + Math.PI / 2;
  const ctrlX = (startX + endX) / 2 + Math.cos(perp) * totalLen * bough.curve;
  const ctrlY = (startY + endY) / 2 + Math.sin(perp) * totalLen * bough.curve;

  // Slender curving stem
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.lineWidth = Math.max(1.1, dim * 0.0028 * bough.scale);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Spaced, gently staggered pairs of leaves with breathing room between blades
  for (let i = 1; i <= bough.leaves; i++) {
    const baseT = i / (bough.leaves + 0.65);
    const flutter = Math.sin(sway * 1.3 + i * 0.95 + bough.phase) * 0.03;

    for (const side of [-1, 1]) {
      const t = Math.min(0.95, Math.max(0.14, baseT + side * 0.035));
      const inv = 1 - t;
      const px = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
      const py = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;

      const tx = 2 * inv * (ctrlX - startX) + 2 * t * (endX - ctrlX);
      const ty = 2 * inv * (ctrlY - startY) + 2 * t * (endY - ctrlY);
      const tangent = Math.atan2(ty, tx);

      const taper = Math.sin(t * Math.PI * 0.85 + 0.25);
      const leafLen = dim * 0.115 * bough.scale * (0.58 + 0.48 * taper);
      const leafW = leafLen * 0.27;
      const spread = side * (0.64 + 0.12 * (1 - t)) + flutter;

      drawLeaf(ctx, px, py, tangent + spread, leafLen, leafW);
    }
  }

  // Graceful terminal leaf
  const tipAngle = Math.atan2(endY - ctrlY, endX - ctrlX);
  const tipLen = dim * 0.095 * bough.scale;
  drawLeaf(ctx, endX, endY, tipAngle, tipLen, tipLen * 0.26);
}

function clearLegibilityZone(ctx, hostRect, scale) {
  const clearEls = document.querySelectorAll('.light-clear');
  if (!clearEls.length) return;

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const el of clearEls) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cx = (r.left - hostRect.left + r.width / 2) * scale;
    const cy = (r.top - hostRect.top + r.height / 2) * scale;
    const rx = (r.width * 0.65 + 70) * scale;
    const ry = (r.height * 0.92 + 70) * scale;
    const rad = Math.max(rx, ry);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / rad, ry / rad);
    const grad = ctx.createRadialGradient(0, 0, rad * 0.28, 0, 0, rad);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.58)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function initCanopy() {
  const host = document.querySelector('.canopy');
  if (!host) return;

  const backCanvas = host.querySelector('.canopy__layer--back');
  const frontCanvas = host.querySelector('.canopy__layer--front');
  if (!backCanvas || !frontCanvas) return;

  const backCtx = backCanvas.getContext('2d');
  const frontCtx = frontCanvas.getContext('2d');
  if (!backCtx || !frontCtx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SCALE = 0.75;
  let width = 0;
  let height = 0;
  let hostRect = host.getBoundingClientRect();
  let rafId = 0;
  let lastFrame = 0;

  function resize() {
    hostRect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(hostRect.width * SCALE));
    height = Math.max(1, Math.round(hostRect.height * SCALE));
    backCanvas.width = width;
    backCanvas.height = height;
    frontCanvas.width = width;
    frontCanvas.height = height;
    render(performance.now());
  }

  function render(now) {
    const styles = getComputedStyle(document.documentElement);
    const frontInk = styles.getPropertyValue('--leaf-ink').trim() || 'rgba(38,34,28,0.34)';
    const backInk = styles.getPropertyValue('--leaf-ink-soft').trim() || 'rgba(38,34,28,0.16)';
    const t = reduceMotion.matches ? 0 : now * 0.0005;
    const boughs = hostRect.width < 600 ? NARROW_BOUGHS : WIDE_BOUGHS;

    backCtx.clearRect(0, 0, width, height);
    frontCtx.clearRect(0, 0, width, height);

    backCtx.fillStyle = backInk;
    backCtx.strokeStyle = backInk;
    frontCtx.fillStyle = frontInk;
    frontCtx.strokeStyle = frontInk;

    for (const b of boughs) {
      const sway = Math.sin(t + b.phase) + 0.4 * Math.sin(t * 1.6 + b.phase * 1.2);
      drawBough(b.layer === 0 ? backCtx : frontCtx, b, width, height, sway);
    }

    clearLegibilityZone(backCtx, hostRect, SCALE);
    clearLegibilityZone(frontCtx, hostRect, SCALE);
  }

  function loop(now) {
    if (reduceMotion.matches) return;
    if (now - lastFrame >= 33) {
      lastFrame = now;
      render(now);
    }
    rafId = requestAnimationFrame(loop);
  }

  resize();
  if (!reduceMotion.matches) {
    rafId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize, { passive: true });
  reduceMotion.addEventListener('change', () => {
    cancelAnimationFrame(rafId);
    render(performance.now());
    if (!reduceMotion.matches) {
      rafId = requestAnimationFrame(loop);
    }
  });
}

document.addEventListener('DOMContentLoaded', initCanopy);
