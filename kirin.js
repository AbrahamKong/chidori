// 雷遁・麒麟 (Kirin): storm clouds gather over the scene, flicker with
// lightning inside them, and then a giant bolt crashes down onto the signer,
// followed by a few smaller strikes. Bolts get the same bloom treatment as
// Chidori: a blurred blue layer under white-hot cores.

import { boltPath } from "./chidori.js";

const DURATION_MS = 5200;
const CLOUDS = 28;
// When each strike lands (ms after activation) and how big it is.
const STRIKES = [
  { at: 1400, width: 1, life: 520 },
  { at: 2150, width: 0.55, life: 260 },
  { at: 2700, width: 0.7, life: 320 },
  { at: 3500, width: 0.5, life: 240 },
];

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));

function strokePts(c, pts) {
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.stroke();
}

export function createKirin({ canvas, ctx, getTarget, onStrike, onEnd }) {
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const state = { active: false, startedAt: 0, until: 0, clouds: [], bolts: [], struck: new Set(), target: null };

  function activate() {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      clouds: Array.from({ length: CLOUDS }, (_, i) => ({
        x: (i / CLOUDS) * 1.2 - 0.1 + (Math.random() - 0.5) * 0.05,
        y: -0.05 + Math.random() * 0.25,
        r: 0.12 + Math.random() * 0.14,
        drift: (Math.random() - 0.5) * 0.02,
        lit: 0,
      })),
      bolts: [],
      struck: new Set(),
      target: null,
    });
  }

  // A main channel from above the frame to the target, with forks.
  function makeStrike(target, width, W, H) {
    const start = { x: target.x + (Math.random() - 0.5) * W * 0.3, y: -H * 0.05 };
    const segs = [{ pts: boltPath(start, target, H * 0.12, 7), w: width }];
    for (let i = 0; i < 5; i++) {
      const from = segs[0].pts[Math.floor(segs[0].pts.length * (0.15 + Math.random() * 0.6))];
      const ang = Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const len = H * (0.12 + Math.random() * 0.22);
      const to = { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len };
      segs.push({ pts: boltPath(from, to, len * 0.3, 5), w: width * 0.4 });
    }
    // Arcs crawling over the ground where it lands.
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI + Math.random() * Math.PI;
      const len = H * (0.06 + Math.random() * 0.1);
      const to = { x: target.x + Math.cos(ang) * len * 1.6, y: target.y - Math.sin(ang) * len * 0.3 };
      segs.push({ pts: boltPath(target, to, len * 0.4, 4), w: width * 0.3 });
    }
    return segs;
  }

  function drawClouds(W, H, cover, flash) {
    ctx.save();
    for (const c of state.clouds) {
      c.x += c.drift / 60;
      const x = c.x * W, y = c.y * H, r = c.r * H * (0.6 + 0.4 * cover);
      const g = ctx.createRadialGradient(x, y + r * 0.2, r * 0.1, x, y, r);
      const lit = Math.max(c.lit, flash);
      g.addColorStop(0, `rgba(${30 + 120 * lit}, ${34 + 130 * lit}, ${48 + 160 * lit}, ${0.95 * cover})`);
      g.addColorStop(1, "rgba(15, 18, 28, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      c.lit *= 0.8;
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
    const cover = clamp01(t / 1100) * clamp01((DURATION_MS - t) / 900);
    const scale = H / 720;

    // Strikes land on the target as it is at that moment.
    for (const [i, s] of STRIKES.entries()) {
      if (t >= s.at && !state.struck.has(i)) {
        state.struck.add(i);
        const target = getTarget();
        state.bolts.push({ segs: makeStrike(target, s.width, W, H), born: now, life: s.life, width: s.width });
        for (const c of state.clouds) if (Math.abs(c.x * W - target.x) < W * 0.25) c.lit = 1;
        onStrike(i === 0);
      }
    }
    state.bolts = state.bolts.filter((b) => now - b.born < b.life);
    // Lightning flickering inside the clouds while the storm builds.
    if (t < STRIKES[0].at && Math.random() < 0.08) {
      state.clouds[Math.floor(Math.random() * state.clouds.length)].lit = 0.8 + Math.random() * 0.2;
    }

    const flash = state.bolts.reduce((m, b) => Math.max(m, b.width * (1 - (now - b.born) / b.life) ** 2), 0);

    // The storm darkens the scene, then the clouds roll over the top.
    ctx.save();
    ctx.fillStyle = `rgba(4, 7, 18, ${0.55 * cover})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    drawClouds(W, H, cover, flash * 0.6);

    if (flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(200, 220, 255, ${0.7 * flash})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (!state.bolts.length) return;

    // Bloom layer at half resolution.
    const gw = Math.ceil(W / 2), gh = Math.ceil(H / 2);
    if (glow.width !== gw || glow.height !== gh) {
      glow.width = gw;
      glow.height = gh;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, gw, gh);
    gctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    gctx.globalCompositeOperation = "lighter";
    gctx.lineCap = gctx.lineJoin = "round";
    gctx.strokeStyle = "rgb(110, 160, 255)";
    for (const b of state.bolts) {
      const k = (now - b.born) / b.life;
      // Flicker on and off as it dies, like a real return stroke.
      gctx.globalAlpha = (1 - k) * (Math.random() < 0.85 ? 1 : 0.3);
      for (const seg of b.segs) {
        gctx.lineWidth = seg.w * 70 * scale;
        strokePts(gctx, seg.pts);
      }
    }
    gctx.globalAlpha = 1;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (supportsFilter) {
      ctx.filter = `blur(${Math.round(10 * scale)}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = `blur(${Math.round(48 * scale)}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = "none";
    } else {
      ctx.globalAlpha = 0.7;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = ctx.lineJoin = "round";
    for (const b of state.bolts) {
      const a = 1 - (now - b.born) / b.life;
      for (const seg of b.segs) {
        ctx.globalAlpha = a * 0.7;
        ctx.strokeStyle = "rgb(175, 210, 255)";
        ctx.lineWidth = seg.w * 26 * scale;
        strokePts(ctx, seg.pts);
        ctx.globalAlpha = a;
        ctx.strokeStyle = "rgb(255, 255, 255)";
        ctx.lineWidth = seg.w * 10 * scale;
        strokePts(ctx, seg.pts);
      }
    }
    ctx.restore();
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
