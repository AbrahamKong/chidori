// 時空間忍術・飛雷神之術 (Flying Thunder God): a marked kunai is thrown across
// the room, the signer vanishes in a yellow flash and reappears beside it,
// a streak of light marking the path, then flashes back.
//
// The signer is cut out with the selfie segmenter. Where they stood is
// filled in with a smear of the surrounding background (the frame without
// them, blurred and stacked until the hole closes), and the live cutout is
// drawn again at the kunai, so they keep moving while they're over there.

const DURATION_MS = 4200;
const LAND_AT = 420;
const JUMP_AT = 950;
const BACK_AT = 2900;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ease = (k) => 1 - (1 - k) ** 3;
const YELLOW = [255, 220, 70];
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;

// The three-pronged Flying Thunder God kunai, pointing along +x, `L` long,
// with the sealing tag wrapped around its grip.
function kunai(c, L, glow) {
  const steel = c.createLinearGradient(0, -L * 0.06, 0, L * 0.06);
  steel.addColorStop(0, "#e8ecf2");
  steel.addColorStop(0.5, "#8a93a0");
  steel.addColorStop(1, "#3e444d");
  c.fillStyle = steel;
  c.strokeStyle = "#20242a";
  c.lineWidth = L * 0.008;
  // Center blade.
  c.beginPath();
  c.moveTo(L * 0.5, 0);
  c.lineTo(L * 0.12, -L * 0.07);
  c.lineTo(L * 0.02, 0);
  c.lineTo(L * 0.12, L * 0.07);
  c.closePath();
  c.fill();
  c.stroke();
  // Side prongs curving forward.
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(L * 0.06, s * L * 0.03);
    c.quadraticCurveTo(L * 0.1, s * L * 0.16, L * 0.3, s * L * 0.15);
    c.quadraticCurveTo(L * 0.14, s * L * 0.1, L * 0.1, s * L * 0.02);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // Grip, wrapped, and the ring at the end.
  c.fillStyle = "#2a2622";
  c.fillRect(-L * 0.34, -L * 0.025, L * 0.36, L * 0.05);
  c.strokeStyle = "#5a5048";
  c.lineWidth = L * 0.006;
  for (let x = -L * 0.32; x < 0; x += L * 0.035) {
    c.beginPath();
    c.moveTo(x, -L * 0.025);
    c.lineTo(x + L * 0.02, L * 0.025);
    c.stroke();
  }
  c.strokeStyle = "#8a93a0";
  c.lineWidth = L * 0.014;
  c.beginPath();
  c.arc(-L * 0.4, 0, L * 0.055, 0, Math.PI * 2);
  c.stroke();
  // The sealing formula written down the grip, glowing when it's live.
  if (glow > 0) {
    c.save();
    c.shadowColor = rgba(YELLOW, 1);
    c.shadowBlur = L * 0.12 * glow;
    c.strokeStyle = rgba([255, 240, 160], 0.4 + 0.6 * glow);
    c.lineWidth = L * 0.008;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const x = -L * 0.3 + i * L * 0.05;
      c.moveTo(x, -L * 0.015);
      c.lineTo(x + L * 0.02, L * 0.004);
      c.lineTo(x + L * 0.005, L * 0.016);
    }
    c.stroke();
    c.restore();
  }
}

export function createHiraishin({ canvas, ctx, video, getSegmenter, getHands, onThrow, onJump, onEnd }) {
  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  const layer = (n = 1) => Array.from({ length: n }, () => {
    const c = document.createElement("canvas");
    return [c, c.getContext("2d")];
  });
  const [[person, pctx], [plate, plctx], [fill, fctx], [dot, dctx]] = layer(4);
  dot.width = dot.height = 1;
  let maskImage = null;
  let hasMask = false;
  // The signer's horizontal center and height range in the view, 0 to 1.
  let body = { x: 0.5, top: 0.2, bottom: 1 };
  const state = { active: false, startedAt: 0, until: 0, from: null, to: null, jumped: false, back: false };

  function activate() {
    const now = performance.now();
    Object.assign(state, { active: true, startedAt: now, until: now + DURATION_MS, from: null, to: null, jumped: false, back: false });
  }

  function updateMask(now) {
    const segmenter = getSegmenter();
    if (!segmenter || !video.videoWidth) return;
    segmenter.segmentForVideo(video, now, (result) => {
      const m = result.confidenceMasks?.[0];
      if (!m) return;
      if (mask.width !== m.width || mask.height !== m.height) {
        mask.width = m.width;
        mask.height = m.height;
        maskImage = mctx.createImageData(m.width, m.height);
      }
      const conf = m.getAsFloat32Array();
      let sx = 0, n = 0, top = 1, bottom = 0;
      for (let i = 0; i < conf.length; i++) {
        const a = clamp01((conf[i] - 0.35) * 2.5);
        maskImage.data[i * 4 + 3] = a * 255;
        if (a > 0.5 && i % 7 === 0) {
          const u = (i % m.width) / m.width, v = Math.floor(i / m.width) / m.height;
          sx += 1 - u;
          n++;
          top = Math.min(top, v);
          bottom = Math.max(bottom, v);
        }
      }
      mctx.putImageData(maskImage, 0, 0);
      hasMask = n > 50;
      if (hasMask) body = { x: sx / n, top, bottom };
    });
  }

  const size = (c, W, H) => {
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
  };

  // The signer cut out of the current frame, mirrored like the view.
  function cutout(W, H) {
    size(person, W, H);
    pctx.save();
    pctx.clearRect(0, 0, W, H);
    pctx.translate(W, 0);
    pctx.scale(-1, 1);
    pctx.drawImage(video, 0, 0, W, H);
    pctx.globalCompositeOperation = "destination-in";
    pctx.drawImage(mask, 0, 0, W, H);
    pctx.restore();
    return person;
  }

  // The frame with the signer removed and the hole smeared shut.
  function emptyRoom(W, H) {
    size(plate, W, H);
    size(fill, W, H);
    plctx.save();
    plctx.clearRect(0, 0, W, H);
    plctx.translate(W, 0);
    plctx.scale(-1, 1);
    plctx.drawImage(video, 0, 0, W, H);
    // Cut wider than the mask (the mask stamped in a ring around itself),
    // so no outline of the signer is left behind.
    plctx.globalCompositeOperation = "destination-out";
    const grow = H / 30;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      plctx.drawImage(mask, Math.cos(a) * grow, Math.sin(a) * grow, W, H);
    }
    plctx.restore();
    // Start from the room's average color so the hole is fully covered, then
    // smear the room into it, coarse to fine.
    dctx.clearRect(0, 0, 1, 1);
    dctx.drawImage(plate, 0, 0, 1, 1);
    const [r, g, b, a] = dctx.getImageData(0, 0, 1, 1).data;
    const k = a ? 255 / a : 1;
    fctx.filter = "none";
    fctx.fillStyle = `rgb(${r * k}, ${g * k}, ${b * k})`;
    fctx.fillRect(0, 0, W, H);
    for (const b of [H / 3, H / 6, H / 10, H / 18, H / 30]) {
      fctx.filter = `blur(${Math.round(b)}px)`;
      fctx.drawImage(plate, 0, 0);
      fctx.drawImage(plate, 0, 0);
    }
    fctx.filter = "none";
    fctx.drawImage(plate, 0, 0);
    return fill;
  }

  function flash(x, y, r, k) {
    if (k <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 230, ${k})`);
    g.addColorStop(0.3, rgba(YELLOW, 0.7 * k));
    g.addColorStop(1, rgba(YELLOW, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // A ring shooting outward.
    ctx.strokeStyle = rgba(YELLOW, 0.8 * k);
    ctx.lineWidth = r * 0.04;
    ctx.beginPath();
    ctx.arc(x, y, r * (1.3 - k * 0.6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // The yellow flash: a thin, fierce line of light between the two spots.
  function streak(a, b, k, H) {
    if (k <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const [w, color] of [[H * 0.05, rgba(YELLOW, 0.25 * k)], [H * 0.018, rgba(YELLOW, 0.7 * k)], [H * 0.006, `rgba(255, 255, 240, ${k})`]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      onEnd();
      return;
    }
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    updateMask(now);

    if (!state.from) {
      // Throw from the right hand, or from the signer's chest.
      const hand = getHands().reduce((best, h) => (!best || h[9].x > best[9].x ? h : best), null);
      const cx = body.x * W;
      state.from = hand ? { x: hand[9].x * W, y: hand[9].y * H } : { x: cx, y: H * 0.6 };
      state.origin = cx;
      // The kunai lands across the room, away from where the signer stands.
      state.to = { x: cx < W / 2 ? W * 0.72 : W * 0.28, y: H * 0.62 };
      onThrow();
    }
    const { from, to } = state;
    const away = t >= JUMP_AT && t < BACK_AT;
    const shift = to.x - state.origin;
    if (t >= JUMP_AT && !state.jumped) {
      state.jumped = true;
      onJump();
    }
    if (t >= BACK_AT && !state.back) {
      state.back = true;
      onJump();
    }

    // While away, the spot they left is empty and they stand by the kunai.
    if (away && hasMask) {
      ctx.drawImage(emptyRoom(W, H), 0, 0);
      const cut = cutout(W, H);
      const pop = ease(clamp01((t - JUMP_AT) / 140));
      ctx.save();
      ctx.globalAlpha = pop;
      ctx.drawImage(cut, shift, 0);
      ctx.restore();
    }
    // An afterimage left behind, burning off in yellow.
    for (const [at, dx] of [[JUMP_AT, 0], [BACK_AT, shift]]) {
      const k = clamp01(1 - (t - at) / 380);
      if (t < at || k <= 0 || !hasMask) continue;
      const cut = cutout(W, H);
      ctx.save();
      ctx.globalAlpha = k * 0.8;
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = `blur(${Math.round((1 - k) * 10)}px) sepia(1) saturate(4) hue-rotate(-10deg)`;
      ctx.drawImage(cut, dx + (1 - k) * (dx ? -1 : 1) * H * 0.02, 0);
      ctx.restore();
    }

    // The kunai: flying and spinning, then stuck fast with its seal lit.
    const fly = clamp01(t / LAND_AT);
    const fade = clamp01((DURATION_MS - t) / 500);
    const L = H * 0.16;
    const kx = from.x + (to.x - from.x) * ease(fly);
    const ky = from.y + (to.y - from.y) * ease(fly) - Math.sin(fly * Math.PI) * H * 0.08;
    const dir = Math.sign(to.x - from.x) || 1;
    const stuck = dir > 0 ? 0.35 : Math.PI - 0.35;
    const angle = fly < 1 ? stuck + (1 - fly) * Math.PI * 6 * dir : stuck;
    if (fly < 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = H * 0.004;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(kx, ky);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(kx, ky);
    ctx.rotate(angle);
    const lit = fly < 1 ? 0 : 0.5 + 0.5 * Math.sin(t / 90);
    kunai(ctx, L, lit);
    ctx.restore();

    // The flashes and the streaks between the two spots.
    const body0 = { x: state.origin, y: (body.top + body.bottom) / 2 * H };
    const body1 = { x: state.origin + shift, y: body0.y };
    for (const [at, a, b] of [[JUMP_AT, body0, body1], [BACK_AT, body1, body0]]) {
      const k = clamp01(1 - (t - at) / 420);
      if (t < at || k <= 0) continue;
      streak(a, b, k, H);
      flash(a.x, a.y, H * 0.35, k * 0.9);
      flash(b.x, b.y, H * 0.45, k);
    }
    // A glint at the kunai when it lands.
    flash(to.x, to.y, H * 0.12, clamp01(1 - Math.abs(t - LAND_AT) / 160));
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
