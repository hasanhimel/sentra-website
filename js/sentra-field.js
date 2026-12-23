/**
 * Sentra ambient engraved background — "The Threshold & The Ring".
 *
 * A bespoke soft engraved-paper composition designed specifically for Sentra:
 *
 *  - Left margin (The Threshold): tapered intaglio protective arcs with subtle
 *    60-minute cooling-off dial ticks. Curved payment trajectories approach
 *    from the edge and pause cleanly at ringed checkpoint nodes on the boundary
 *    ("before they leave").
 *  - Right margin (The Mule Ring): an asymmetric fan-in payment graph
 *    (stranger nodes -> mule-ring cluster -> collector hub, echoing sentra/graph.py),
 *    drawn with soft engraved rings and sweeping quadratic payment arcs.
 *  - Depth layer (--back): softly blurred shadow-cast echoes of both
 *    compositions for atmospheric warm-paper depth, with an elliptical
 *    clearance zone behind .light-clear elements.
 *
 * Respects prefers-reduced-motion and light/dark color schemes.
 */

/**
 * Draws a tapered crescent ribbon along a circular arc (thickest at the center,
 * feathering gracefully to fine tips at startAngle and endAngle).
 */
function drawTaperedRibbon(ctx, cx, cy, radius, maxThickness, startAngle, endAngle, steps = 48) {
  const outer = [];
  const inner = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = startAngle + (endAngle - startAngle) * u;
    const taper = Math.sin(u * Math.PI);
    const half = maxThickness * 0.5 * Math.pow(taper, 0.85);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    outer.push([cx + cos * (radius + half), cy + sin * (radius + half)]);
    inner.push([cx + cos * (radius - half), cy + sin * (radius - half)]);
  }

  ctx.beginPath();
  ctx.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) {
    ctx.lineTo(outer[i][0], outer[i][1]);
  }
  for (let i = inner.length - 1; i >= 0; i--) {
    ctx.lineTo(inner[i][0], inner[i][1]);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCurvedEdge(ctx, x1, y1, cx, cy, x2, y2, width, dash = []) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dash.length) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

function quadPoint(x1, y1, cx, cy, x2, y2, t) {
  const inv = 1 - t;
  return {
    x: inv * inv * x1 + 2 * inv * t * cx + t * t * x2,
    y: inv * inv * y1 + 2 * inv * t * cy + t * t * y2,
  };
}

function drawAccountNode(ctx, x, y, r, haloScale = 1.95) {
  // Soft engraved halo disc
  ctx.save();
  ctx.globalAlpha *= 0.48;
  ctx.beginPath();
  ctx.arc(x, y, r * haloScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer crisp ring
  ctx.beginPath();
  ctx.arc(x, y, r * 1.32, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.1, r * 0.14);
  ctx.stroke();

  // Solid engraved center
  ctx.beginPath();
  ctx.arc(x, y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Left composition: protective threshold & 60-minute cooling-off dial.
 * Replaces generic shapes with Sentra's pre-confirmation pause boundary.
 */
function drawThresholdSide(backCtx, frontCtx, w, h, narrow, t) {
  const dim = Math.min(w, h);
  const breath = Math.sin(t * 0.65) * dim * 0.006;

  // Large gentle radius so the threshold reads as a serene protective horizon, not a tight bullseye
  const cx = narrow ? -w * 0.56 : -w * 0.17;
  const cy = narrow ? h * 0.22 : h * 0.42;
  const mainR = narrow ? dim * 0.80 : dim * 0.56;

  // Back layer: softly blurred shadow echo shifted slightly down-right
  backCtx.save();
  const shadowDx = dim * 0.018;
  const shadowDy = dim * 0.024;
  drawTaperedRibbon(
    backCtx,
    cx + shadowDx,
    cy + shadowDy,
    mainR * 0.96 + breath * 0.5,
    dim * (narrow ? 0.070 : 0.068),
    narrow ? -0.34 : -0.74,
    narrow ? 0.40 : 0.58
  );
  drawTaperedRibbon(
    backCtx,
    cx + shadowDx * 1.4,
    cy + shadowDy * 1.2,
    mainR * 0.68,
    dim * (narrow ? 0.048 : 0.048),
    narrow ? -0.28 : -0.68,
    narrow ? 0.34 : 0.46
  );
  backCtx.restore();

  // Front layer: crisp engraved protective arcs, 60-min dial ticks, and paused trajectories
  frontCtx.save();

  // 1. Primary tapered protective crescent (the hold threshold)
  frontCtx.globalAlpha = 0.82;
  drawTaperedRibbon(
    frontCtx,
    cx,
    cy,
    mainR * 0.94 + breath,
    dim * (narrow ? 0.048 : 0.044),
    narrow ? -0.34 : -0.72,
    narrow ? 0.38 : 0.56
  );

  // 2. Inner quiet ribbon (the warn tier)
  frontCtx.globalAlpha = 0.52;
  drawTaperedRibbon(
    frontCtx,
    cx,
    cy,
    mainR * 0.72 + breath * 0.5,
    dim * (narrow ? 0.028 : 0.026),
    narrow ? -0.28 : -0.66,
    narrow ? 0.30 : 0.48
  );

  // 3. Outer fine engraved meridian line (the confirmation boundary)
  const boundaryR = mainR * 1.06 + breath;
  frontCtx.globalAlpha = 0.78;
  frontCtx.beginPath();
  frontCtx.arc(cx, cy, boundaryR, narrow ? -0.36 : -0.78, narrow ? 0.44 : 0.62);
  frontCtx.lineWidth = Math.max(1.2, dim * 0.0020);
  frontCtx.stroke();

  // 4. Subtle cooling-off timepiece ticks along the inner edge of the boundary (60-min hold motif)
  const tickStart = narrow ? -0.28 : -0.64;
  const tickEnd = narrow ? 0.30 : 0.48;
  const tickCount = narrow ? 15 : 27;
  for (let i = 0; i <= tickCount; i++) {
    const u = i / tickCount;
    const ang = tickStart + (tickEnd - tickStart) * u;
    const major = i % 5 === 0;
    const tickLen = dim * (major ? 0.020 : 0.010);
    const r0 = boundaryR - dim * 0.012;
    const r1 = r0 - tickLen;
    const edgeFade = Math.sin(u * Math.PI);
    frontCtx.globalAlpha = (major ? 0.72 : 0.42) * (0.35 + 0.65 * edgeFade);
    frontCtx.beginPath();
    frontCtx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    frontCtx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    frontCtx.lineWidth = major ? Math.max(1.2, dim * 0.0019) : Math.max(0.9, dim * 0.0013);
    frontCtx.lineCap = 'round';
    frontCtx.stroke();
  }

  // 5. Delicate checkpoint nodes resting on the boundary where incoming payments are checked
  const checkpoints = narrow
    ? [
        { ang: -0.16, r: dim * 0.013, sx: -w * 0.05, sy: h * 0.11 },
        { ang: 0.16, r: dim * 0.011, sx: -w * 0.05, sy: h * 0.28 },
      ]
    : [
        { ang: -0.46, r: dim * 0.013, sx: -w * 0.02, sy: h * 0.14 },
        { ang: -0.08, r: dim * 0.017, sx: -w * 0.02, sy: h * 0.37 },
        { ang: 0.30, r: dim * 0.012, sx: -w * 0.02, sy: h * 0.62 },
      ];

  checkpoints.forEach((cp, idx) => {
    const drift = Math.sin(t * 0.55 + idx * 1.9) * 0.014;
    const ang = cp.ang + drift;
    const tx = cx + Math.cos(ang) * boundaryR;
    const ty = cy + Math.sin(ang) * boundaryR;
    const midX = (cp.sx + tx) * 0.52;
    const midY = (cp.sy + ty) * 0.5 + (idx === 0 ? -dim * 0.035 : dim * 0.025);

    // Incoming payment arc that terminates cleanly at the checkpoint node
    frontCtx.globalAlpha = 0.62;
    drawCurvedEdge(frontCtx, cp.sx, cp.sy, midX, midY, tx, ty, Math.max(1.1, dim * 0.0018));

    // Soft pulse decelerating into a calm halt at the checkpoint
    const phase = (t * 0.16 + idx * 0.33) % 1;
    const eased = 1 - Math.pow(1 - phase, 3);
    const pt = quadPoint(cp.sx, cp.sy, midX, midY, tx, ty, eased * 0.94);
    const fade = phase < 0.12 ? phase / 0.12 : phase > 0.78 ? (1 - phase) / 0.22 : 1;
    frontCtx.globalAlpha = 0.78 * fade;
    frontCtx.beginPath();
    frontCtx.arc(pt.x, pt.y, dim * 0.0075, 0, Math.PI * 2);
    frontCtx.fill();

    // Ringed checkpoint node sitting right on the threshold
    frontCtx.globalAlpha = 0.92;
    drawAccountNode(frontCtx, tx, ty, cp.r, 1.9);
  });

  frontCtx.restore();
}

/**
 * Right composition: fan-in mule-ring graph topology (sentra/graph.py).
 * Strangers feed into a layer-1 mule cluster which funnels into a collector hub.
 */
function drawNetworkSide(backCtx, frontCtx, w, h, narrow, t) {
  const dim = Math.min(w, h);
  const driftX = Math.cos(t * 0.5) * dim * 0.005;
  const driftY = Math.sin(t * 0.6) * dim * 0.006;

  const collector = narrow
    ? { x: w * 0.96, y: h * 0.22, r: dim * 0.044 }
    : { x: w * 0.94, y: h * 0.37, r: dim * 0.056 };

  const mules = narrow
    ? [
        { x: w * 0.79, y: h * 0.17, r: dim * 0.020, p: 0.3 },
        { x: w * 0.85, y: h * 0.29, r: dim * 0.018, p: 1.8 },
      ]
    : [
        { x: w * 0.825, y: h * 0.20, r: dim * 0.022, p: 0.4 },
        { x: w * 0.79, y: h * 0.38, r: dim * 0.026, p: 1.6 },
        { x: w * 0.855, y: h * 0.55, r: dim * 0.020, p: 2.8 },
      ];

  const outerSenders = narrow
    ? [
        { x: w * 0.68, y: h * 0.11, target: 0 },
        { x: w * 1.03, y: h * 0.11, target: 0 },
        { x: w * 1.04, y: h * 0.37, target: 1 },
      ]
    : [
        { x: w * 0.76, y: h * 0.09, target: 0 },
        { x: w * 0.96, y: h * 0.14, target: 0 },
        { x: w * 0.72, y: h * 0.28, target: 1 },
        { x: w * 0.73, y: h * 0.49, target: 1 },
        { x: w * 0.79, y: h * 0.66, target: 2 },
        { x: w * 0.97, y: h * 0.65, target: 2 },
      ];

  // Back depth layer: soft shadow-cast echo of the collector crescent & ring orbit
  backCtx.save();
  drawTaperedRibbon(
    backCtx,
    collector.x - dim * 0.012 + driftX * 0.5,
    collector.y + dim * 0.018 + driftY * 0.5,
    collector.r * 2.15,
    dim * (narrow ? 0.065 : 0.075),
    Math.PI * 0.54,
    Math.PI * 1.46
  );
  // Soft shadow halos behind the mule-ring nodes
  for (const m of mules) {
    backCtx.beginPath();
    backCtx.arc(m.x - dim * 0.008, m.y + dim * 0.012, m.r * 2.4, 0, Math.PI * 2);
    backCtx.fill();
  }
  backCtx.restore();

  // Front crisp diagonal-hatched graph composition
  frontCtx.save();

  // Tapered engraved collector crescent hugging the right margin
  frontCtx.globalAlpha = 0.78;
  drawTaperedRibbon(
    frontCtx,
    collector.x,
    collector.y,
    collector.r * 1.05,
    dim * (narrow ? 0.036 : 0.042),
    Math.PI * 0.56,
    Math.PI * 1.46
  );

  // Subtle dashed orbital ring grouping the mule cluster around the collector
  frontCtx.globalAlpha = 0.58;
  frontCtx.beginPath();
  frontCtx.arc(collector.x, collector.y, collector.r * 2.45, Math.PI * 0.62, Math.PI * 1.40);
  frontCtx.lineWidth = Math.max(1.1, dim * 0.0017);
  frontCtx.setLineDash([dim * 0.008, dim * 0.010]);
  frontCtx.stroke();
  frontCtx.setLineDash([]);

  const resolvedMules = mules.map((m) => ({
    x: m.x + Math.sin(t * 0.65 + m.p) * dim * 0.004,
    y: m.y + Math.cos(t * 0.55 + m.p) * dim * 0.005,
    r: m.r,
    p: m.p,
  }));

  // 1. Fan-in payment paths from strangers into mule nodes
  outerSenders.forEach((s, idx) => {
    const target = resolvedMules[s.target];
    const midX = (s.x + target.x) / 2 + (idx % 2 === 0 ? -dim * 0.022 : dim * 0.022);
    const midY = (s.y + target.y) / 2 - dim * 0.018;

    frontCtx.globalAlpha = 0.60;
    drawCurvedEdge(frontCtx, s.x, s.y, midX, midY, target.x, target.y, Math.max(1.0, dim * 0.0016));

    if (s.x > 0 && s.x < w && s.y > 0 && s.y < h) {
      frontCtx.globalAlpha = 0.76;
      drawAccountNode(frontCtx, s.x, s.y, dim * 0.0082, 1.8);
    }
  });

  // 2. Pass-through edges from mule cluster into the collector hub
  resolvedMules.forEach((m, idx) => {
    const midX = (m.x + collector.x) / 2;
    const midY = (m.y + collector.y) / 2 + (idx === 0 ? -dim * 0.038 : dim * 0.032);

    frontCtx.globalAlpha = 0.78;
    drawCurvedEdge(frontCtx, m.x, m.y, midX, midY, collector.x, collector.y, Math.max(1.25, dim * 0.0022));

    // Gentle bead drifting from mule node toward collector
    const phase = (t * 0.20 + idx * 0.34) % 1;
    const pt = quadPoint(m.x, m.y, midX, midY, collector.x, collector.y, phase);
    const fade = phase < 0.14 ? phase / 0.14 : phase > 0.80 ? (1 - phase) / 0.20 : 1;
    frontCtx.globalAlpha = 0.80 * fade;
    frontCtx.beginPath();
    frontCtx.arc(pt.x, pt.y, dim * 0.0068, 0, Math.PI * 2);
    frontCtx.fill();
  });

  // 3. Soft connecting edges between mule nodes (ring topology)
  if (resolvedMules.length >= 2) {
    frontCtx.globalAlpha = 0.45;
    for (let i = 0; i < resolvedMules.length - 1; i++) {
      const a = resolvedMules[i];
      const b = resolvedMules[i + 1];
      drawCurvedEdge(
        frontCtx,
        a.x,
        a.y,
        (a.x + b.x) / 2 - dim * 0.018,
        (a.y + b.y) / 2,
        b.x,
        b.y,
        Math.max(0.95, dim * 0.0014),
        [dim * 0.005, dim * 0.007]
      );
    }
  }

  // 4. Mule-ring account nodes
  frontCtx.globalAlpha = 0.92;
  for (const m of resolvedMules) {
    drawAccountNode(frontCtx, m.x, m.y, m.r, 1.9);
  }

  // 5. Collector hub core
  frontCtx.globalAlpha = 0.90;
  drawAccountNode(frontCtx, collector.x, collector.y, collector.r * 0.42, 1.55);

  frontCtx.restore();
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
    const rx = (r.width * 0.66 + 76) * scale;
    const ry = (r.height * 0.96 + 78) * scale;
    const rad = Math.max(rx, ry);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / rad, ry / rad);
    const grad = ctx.createRadialGradient(0, 0, rad * 0.30, 0, 0, rad);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.99)');
    grad.addColorStop(0.66, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function initSentraField() {
  const host = document.querySelector('.field');
  if (!host) return;

  const backCanvas = host.querySelector('.field__layer--back');
  const frontCanvas = host.querySelector('.field__layer--front');
  if (!backCanvas || !frontCanvas) return;

  const backCtx = backCanvas.getContext('2d');
  const frontCtx = frontCanvas.getContext('2d');
  if (!backCtx || !frontCtx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SCALE = 0.85;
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
    const frontInk = styles.getPropertyValue('--field-ink').trim() || 'rgba(38,34,28,0.34)';
    const backInk = styles.getPropertyValue('--field-ink-soft').trim() || 'rgba(38,34,28,0.14)';
    const t = reduceMotion.matches ? 0 : now * 0.0005;
    const narrow = hostRect.width < 640;

    backCtx.clearRect(0, 0, width, height);
    frontCtx.clearRect(0, 0, width, height);

    backCtx.fillStyle = backInk;
    backCtx.strokeStyle = backInk;
    frontCtx.fillStyle = frontInk;
    frontCtx.strokeStyle = frontInk;

    drawThresholdSide(backCtx, frontCtx, width, height, narrow, t);
    drawNetworkSide(backCtx, frontCtx, width, height, narrow, t);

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

document.addEventListener('DOMContentLoaded', initSentraField);
