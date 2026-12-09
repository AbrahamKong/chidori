// 須佐能乎 (Susanoo): a giant warrior of purple chakra grows around the
// signer. Purple flames flare up first, then a skeleton forms (spine,
// ribcage, skull and arms), then armor covers it (shoulder plates, breastplate
// and a horned helmet with burning eyes), its edges licked by chakra flame.
//
// The signer is cut out with person segmentation and drawn back on top, so
// they stand inside the giant instead of behind it.

const DURATION_MS = 9000;
const SKELETON_AT = 700;
const ARMOR_AT = 2600;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ease = (k) => 1 - (1 - k) ** 3;
const MOUTH_KEYPOINT = 3;

function flameSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(225, 180, 255, 0.75)");
  grad.addColorStop(0.4, "rgba(160, 80, 250, 0.45)");
  grad.addColorStop(1, "rgba(90, 30, 190, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function createSusanoo({ canvas, ctx, video, getSegmenter, getFaceDetector, onEnd }) {
  const flame = flameSprite();
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  const person = document.createElement("canvas");
  const pctx = person.getContext("2d");
  let maskImage = null;
  let hasMask = false;
  const state = { active: false, startedAt: 0, until: 0, lastAt: 0, flames: [], head: null };

  function activate() {
    const now = performance.now();
    Object.assign(state, { active: true, startedAt: now, until: now + DURATION_MS, lastAt: now, flames: [] });
  }

  function updateHead(now) {
    const detector = getFaceDetector();
    if (!detector || !video.videoWidth) return;
    const face = detector.detectForVideo(video, now).detections?.[0];
    const kp = face?.keypoints?.[MOUTH_KEYPOINT];
    if (!kp) return;
    const x = (1 - kp.x) * canvas.width;
    state.head = state.head ? state.head + (x - state.head) * 0.2 : x;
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
      for (let i = 0; i < conf.length; i++) maskImage.data[i * 4 + 3] = clamp01((conf[i] - 0.35) * 2.5) * 255;
      mctx.putImageData(maskImage, 0, 0);
      hasMask = true;
    });
  }

  // The signer cut out of the current frame, mirrored like the view.
  function cutout(W, H) {
    if (person.width !== W || person.height !== H) {
      person.width = W;
      person.height = H;
    }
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

  // ---------- the giant's parts, drawn around (cx, H) at scale S ----------

  function bone(c, pts, width) {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  }

  function skeleton(c, cx, S, k, alpha) {
    const top = S * 0.95;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = "rgba(200, 150, 255, 0.85)";
    c.lineCap = c.lineJoin = "round";
    // Spine.
    bone(c, [[cx, top * 1.02], [cx, top * (1.02 - 0.75 * k)]], S * 0.025);
    // Ribs, curving out from the spine, appearing from the bottom up.
    const ribs = 6;
    for (let i = 0; i < ribs; i++) {
      const show = clamp01(k * (ribs + 2) - (ribs - 1 - i));
      if (show <= 0) continue;
      const y = top * (0.42 + i * 0.075);
      const w = S * (0.42 - i * 0.03) * show;
      for (const side of [-1, 1]) {
        c.lineWidth = S * 0.018;
        c.beginPath();
        c.moveTo(cx, y);
        c.bezierCurveTo(cx + side * w * 0.8, y - S * 0.06, cx + side * w, y + S * 0.05, cx + side * w * 0.75, y + S * 0.11);
        c.stroke();
      }
    }
    // Collarbones and skeletal arms reaching down.
    if (k > 0.5) {
      const a = clamp01((k - 0.5) * 2);
      for (const side of [-1, 1]) {
        const sh = [cx + side * S * 0.42, top * 0.36];
        bone(c, [[cx, top * 0.33], sh], S * 0.022);
        const el = [sh[0] + side * S * 0.12 * a, sh[1] + S * 0.3 * a];
        const wr = [el[0] - side * S * 0.05 * a, el[1] + S * 0.26 * a];
        bone(c, [sh, el, wr], S * 0.026);
        for (const f of [-1, 0, 1]) bone(c, [wr, [wr[0] + f * S * 0.03, wr[1] + S * 0.07 * a]], S * 0.012);
      }
    }
    // Skull with glowing sockets.
    if (k > 0.7) {
      const a = clamp01((k - 0.7) / 0.3);
      const hy = top * 0.17, r = S * 0.13;
      c.fillStyle = `rgba(170, 110, 255, ${0.35 * a})`;
      c.beginPath();
      c.ellipse(cx, hy, r * 0.85, r, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = `rgba(40, 0, 60, ${0.8 * a})`;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(cx + side * r * 0.35, hy - r * 0.05, r * 0.2, r * 0.16, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.beginPath();
      c.moveTo(cx - r * 0.45, hy + r * 0.55);
      c.lineTo(cx + r * 0.45, hy + r * 0.55);
      c.stroke();
    }
    c.restore();
  }

  // Armor over the skeleton: pauldrons, breastplate and a horned helmet.
  function armor(c, cx, S, k, alpha) {
    const top = S * 0.95;
    c.save();
    c.globalAlpha = alpha * ease(k);
    const fill = (y0, y1) => {
      const g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, "rgba(205, 160, 255, 0.55)");
      g.addColorStop(1, "rgba(110, 40, 210, 0.45)");
      return g;
    };
    c.strokeStyle = "rgba(235, 210, 255, 0.9)";
    c.lineWidth = Math.max(2, S * 0.008);
    c.lineJoin = "round";
    // Breastplate.
    c.fillStyle = fill(top * 0.32, top);
    c.beginPath();
    c.moveTo(cx - S * 0.34, top * 0.34);
    c.lineTo(cx + S * 0.34, top * 0.34);
    c.lineTo(cx + S * 0.28, top * 0.85);
    c.lineTo(cx, top * 0.98);
    c.lineTo(cx - S * 0.28, top * 0.85);
    c.closePath();
    c.fill();
    c.stroke();
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(cx - S * (0.32 - i * 0.02), top * (0.34 + i * 0.13));
      c.quadraticCurveTo(cx, top * (0.4 + i * 0.13), cx + S * (0.32 - i * 0.02), top * (0.34 + i * 0.13));
      c.stroke();
    }
    // Shoulder plates, layered.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.fillStyle = fill(top * 0.25, top * 0.6);
        c.beginPath();
        const x = cx + side * S * (0.36 + i * 0.05), y = top * (0.3 + i * 0.07);
        c.ellipse(x, y, S * 0.17, S * 0.07, side * 0.35, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
    // Helmet: a domed crown with two swept horns and a jaw guard.
    const hy = top * 0.16, r = S * 0.15;
    c.fillStyle = fill(hy - r, hy + r);
    c.beginPath();
    c.moveTo(cx - r, hy + r * 0.2);
    c.quadraticCurveTo(cx - r * 1.05, hy - r * 1.1, cx, hy - r * 1.15);
    c.quadraticCurveTo(cx + r * 1.05, hy - r * 1.1, cx + r, hy + r * 0.2);
    c.lineTo(cx + r * 0.7, hy + r * 0.95);
    c.lineTo(cx - r * 0.7, hy + r * 0.95);
    c.closePath();
    c.fill();
    c.stroke();
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + side * r * 0.5, hy - r * 0.8);
      c.quadraticCurveTo(cx + side * r * 1.6, hy - r * 1.6, cx + side * r * 1.9, hy - r * 2.5);
      c.quadraticCurveTo(cx + side * r * 1.2, hy - r * 1.4, cx + side * r * 0.85, hy - r * 0.55);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.moveTo(cx - r * 0.75, hy + r * 0.45);
    c.lineTo(cx + r * 0.75, hy + r * 0.45);
    c.stroke();
    c.restore();
  }

  // Eyes burning in the skull or helmet, added as light.
  function eyes(c, cx, S, alpha, t) {
    const hy = S * 0.95 * 0.16, r = S * 0.14;
    const flick = 0.85 + Math.sin(t / 60) * 0.15;
    for (const side of [-1, 1]) {
      const x = cx + side * r * 0.35, y = hy - r * 0.05;
      const g = c.createRadialGradient(x, y, 0, x, y, r * 0.45);
      g.addColorStop(0, `rgba(255, 240, 255, ${alpha * flick})`);
      g.addColorStop(0.4, `rgba(220, 120, 255, ${0.7 * alpha * flick})`);
      g.addColorStop(1, "rgba(150, 40, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r * 0.45, 0, Math.PI * 2);
      c.fill();
    }
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.flames = [];
      onEnd();
      return;
    }
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    updateHead(now);
    updateMask(now);
    const fade = clamp01((state.until - now) / 900);
    const cx = state.head ?? W / 2;
    const S = H;
    const skel = clamp01((t - SKELETON_AT) / 1600);
    const arm = clamp01((t - ARMOR_AT) / 1200);

    // Purple chakra flames licking up along the giant's outline: helmet,
    // shoulders and flanks (just around the signer before it forms).
    const grow = Math.max(0.35, skel);
    const outline = [
      [0, 0.04], [-0.17, 0.08], [0.17, 0.08], [-0.52, 0.3], [0.52, 0.3],
      [-0.45, 0.5], [0.45, 0.5], [-0.36, 0.75], [0.36, 0.75], [-0.3, 1], [0.3, 1],
    ];
    for (let i = 0; i < 7; i++) {
      const a = outline[Math.floor(Math.random() * outline.length)];
      const b = outline[Math.floor(Math.random() * outline.length)];
      const k = Math.random();
      const ox = (a[0] + (b[0] - a[0]) * k * 0.3) * S * grow, oy = a[1] + (b[1] - a[1]) * k * 0.3;
      state.flames.push({
        x: cx + ox + (Math.random() - 0.5) * S * 0.03,
        y: H * 0.07 + (H * 0.93) * (1 - (1 - oy) * grow),
        vy: -H * (0.25 + Math.random() * 0.3), size: H * (0.025 + Math.random() * 0.03), life: 1,
      });
    }

    // Darken the room a little so the purple stands out.
    ctx.save();
    ctx.fillStyle = `rgba(15, 0, 30, ${0.35 * clamp01(t / 500) * fade})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // The giant on a glow layer (for bloom), then crisp on the scene.
    const gw = Math.ceil(W / 2), gh = Math.ceil(H / 2);
    if (glow.width !== gw || glow.height !== gh) {
      glow.width = gw;
      glow.height = gh;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, gw, gh);
    // The giant hangs a little below the top edge so its horns fit.
    const drop = H * 0.07;
    gctx.setTransform(0.5, 0, 0, 0.5, 0, drop * 0.5);
    if (skel > 0) skeleton(gctx, cx, S, skel, fade * (1 - arm * 0.6));
    if (arm > 0) armor(gctx, cx, S, arm, fade);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (supportsFilter) ctx.filter = `blur(${Math.round(H / 40)}px)`;
    ctx.drawImage(glow, 0, 0, W, H);
    ctx.restore();
    ctx.save();
    ctx.translate(0, drop);
    if (skel > 0) skeleton(ctx, cx, S, skel, fade * (1 - arm * 0.6));
    if (arm > 0) armor(ctx, cx, S, arm, fade);
    ctx.restore();

    // Flames, added as light.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const f of state.flames) {
      f.y += f.vy * dt;
      f.life -= dt * 1.6;
      if (f.life <= 0) continue;
      ctx.globalAlpha = f.life * 0.4 * fade;
      const s = f.size * (0.6 + f.life);
      ctx.drawImage(flame, f.x - s, f.y - s * 1.4, s * 2, s * 2.8);
    }
    if (skel > 0.7) {
      ctx.translate(0, drop);
      eyes(ctx, cx, S, fade * clamp01((skel - 0.7) / 0.3), t);
    }
    ctx.restore();
    state.flames = state.flames.filter((f) => f.life > 0);

    // The signer stays in front of the giant, edged in purple light.
    if (hasMask) {
      const me = cutout(W, H);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.drawImage(me, 0, 0);
      ctx.restore();
    }
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
