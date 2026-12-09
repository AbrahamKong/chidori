// 影分身之術 (Shadow Clone): cut the signer out of the camera image with person
// segmentation and draw copies of them on both sides, each arriving and
// leaving in a puff of smoke. The copies move live because they are cut from
// every new frame.

const DURATION_MS = 10000;
const FADE_MS = 220;
const EXIT_MS = 900;
// Back row first so the front row draws over it.
const CLONES = [
  { dx: -0.36, scale: 0.74, delay: 260 },
  { dx: 0.36, scale: 0.74, delay: 380 },
  { dx: -0.2, scale: 0.88, delay: 0 },
  { dx: 0.2, scale: 0.88, delay: 120 },
];

const clamp01 = (n) => Math.max(0, Math.min(1, n));

export function createShadowClone({ canvas, ctx, video, getSegmenter, onPoof, onEnd }) {
  const person = document.createElement("canvas");
  const pctx = person.getContext("2d");
  const tinted = document.createElement("canvas");
  const tctx = tinted.getContext("2d");
  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  let maskImage = null;
  let hasMask = false;
  const state = { active: false, startedAt: 0, until: 0, puffs: [], entered: new Set(), exited: new Set(), transforms: [] };

  // tint: an "r, g, b" color washed over the clones (water, rock, lightning
  // clones), or none for ordinary shadow clones.
  function activate({ tint = null } = {}) {
    const now = performance.now();
    Object.assign(state, {
      tint,
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      puffs: [],
      entered: new Set(),
      exited: new Set(),
    });
  }

  // Each clone is the whole frame scaled down around a point on the bottom
  // edge, so the signer's copy keeps standing on the floor.
  function placement(c) {
    const W = canvas.width, H = canvas.height;
    const w = W * c.scale, h = H * c.scale;
    return { x: W / 2 + c.dx * W - w / 2, y: H - h, w, h };
  }

  function updateMask(now) {
    const segmenter = getSegmenter();
    if (!segmenter) return;
    segmenter.segmentForVideo(video, now, (result) => {
      const m = result.confidenceMasks?.[0];
      if (!m) return;
      if (mask.width !== m.width || mask.height !== m.height) {
        mask.width = m.width;
        mask.height = m.height;
        maskImage = mctx.createImageData(m.width, m.height);
      }
      const conf = m.getAsFloat32Array();
      const px = maskImage.data;
      // Sharpen the soft confidence edge a little so the cutout looks solid.
      for (let i = 0; i < conf.length; i++) px[i * 4 + 3] = clamp01((conf[i] - 0.35) * 2.5) * 255;
      mctx.putImageData(maskImage, 0, 0);
      hasMask = true;
    });
  }

  function buildPerson() {
    const W = canvas.width, H = canvas.height;
    if (person.width !== W || person.height !== H) {
      person.width = W;
      person.height = H;
    }
    pctx.save();
    pctx.clearRect(0, 0, W, H);
    pctx.translate(W, 0);
    pctx.scale(-1, 1);
    pctx.drawImage(video, 0, 0, W, H);
    if (hasMask) {
      pctx.globalCompositeOperation = "destination-in";
      pctx.drawImage(mask, 0, 0, W, H);
    }
    pctx.restore();
    if (state.tint) {
      // Tinting a copy keeps the real signer, drawn from \`person\` too, as is.
      if (tinted.width !== W || tinted.height !== H) {
        tinted.width = W;
        tinted.height = H;
      }
      tctx.globalCompositeOperation = "copy";
      tctx.drawImage(person, 0, 0);
      tctx.globalCompositeOperation = "source-atop";
      tctx.fillStyle = `rgba(${state.tint}, 0.55)`;
      tctx.fillRect(0, 0, W, H);
    }
  }

  function spawnPuff(cx, cy, size) {
    for (let i = 0; i < 26; i++) {
      state.puffs.push({
        x: cx + (Math.random() - 0.5) * size * 0.35,
        y: cy + (Math.random() - 0.5) * size * 0.6,
        vx: (Math.random() - 0.5) * size * 0.012,
        vy: (Math.random() - 0.5) * size * 0.01,
        r: size * (0.08 + Math.random() * 0.08),
        grow: size * 0.0025,
        life: 1,
      });
    }
  }

  function drawPuffs() {
    ctx.save();
    for (const p of state.puffs) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.r += p.grow;
      p.life -= 0.022;
      if (p.life <= 0) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(245, 245, 248, ${0.85 * p.life})`);
      g.addColorStop(0.6, `rgba(220, 222, 230, ${0.5 * p.life})`);
      g.addColorStop(1, "rgba(200, 200, 210, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    state.puffs = state.puffs.filter((p) => p.life > 0);
  }

  // Draw right after the camera frame: clones behind, the real signer back on
  // top of them, then the smoke.
  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.puffs = [];
      state.transforms = [];
      onEnd();
      return;
    }
    const t = now - state.startedAt;
    const exitStart = DURATION_MS - EXIT_MS;
    updateMask(now);
    buildPerson();

    state.transforms = [];
    CLONES.forEach((c, i) => {
      const p = placement(c);
      const cx = p.x + p.w / 2, cy = p.y + p.h * 0.5;
      const leaveAt = exitStart + i * 70;
      if (t >= c.delay && !state.entered.has(i)) {
        state.entered.add(i);
        spawnPuff(cx, cy, p.h);
        onPoof();
      }
      if (t >= leaveAt && !state.exited.has(i)) {
        state.exited.add(i);
        spawnPuff(cx, cy, p.h);
        if (i === 0) onPoof();
      }
      const alpha = Math.min(clamp01((t - c.delay - 60) / FADE_MS), clamp01(1 - (t - leaveAt - 60) / FADE_MS));
      // Where a point of the real frame lands in this clone, for effects that
      // follow the clones' hands: (ox + x * s, oy + y * s).
      state.transforms.push({ ox: p.x, oy: p.y, s: c.scale, alpha });
      if (alpha <= 0) return;
      ctx.save();
      // Without a segmentation mask the whole frame is copied, so keep it faint.
      ctx.globalAlpha = alpha * (hasMask ? 1 : 0.4);
      ctx.drawImage(state.tint ? tinted : person, p.x, p.y, p.w, p.h);
      ctx.restore();
    });

    if (hasMask) ctx.drawImage(person, 0, 0);
    drawPuffs();
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
    get transforms() {
      return state.transforms;
    },
  };
}
