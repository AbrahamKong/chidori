// 雷遁・麒麟 (Kirin): storm clouds gather over the scene and flicker with
// lightning inside them. Then a qilin made of lightning bursts out of the
// clouds and dives onto the signer, landing as a giant bolt, followed by a
// few smaller strikes. Bolts get the same bloom treatment as Chidori: a
// blurred blue layer under white-hot cores.

import { boltPath } from "./chidori.js";

const DURATION_MS = 5600;
// The qilin forms in the clouds, then dives from DIVE_FROM until it lands.
const FORM_FROM = 900;
const DIVE_FROM = 1700;
const LAND_AT = 2300;
const CLOUDS = 28;
// When each strike lands (ms after activation) and how big it is.
const STRIKES = [
  { at: LAND_AT, width: 1, life: 560 },
  { at: 3000, width: 0.55, life: 260 },
  { at: 3500, width: 0.7, life: 320 },
  { at: 4200, width: 0.5, life: 240 },
];

// The qilin's outline, facing left, in units of its length. A spine curve
// with a width profile gives the body; the head, antlers, mane, legs and tail
// are added as separate strokes. Every stroke is redrawn as jagged lightning.
function qilinStrokes() {
  const strokes = [];
  const spine = (s) => ({ x: -0.55 + s * 1.1, y: 0.07 * Math.sin(s * Math.PI * 2.2) });
  const width = (s) => (s < 0.08 ? 0.07 + s : s < 0.45 ? 0.13 : 0.13 * (1 - (s - 0.45) / 0.55) + 0.004);
  const normal = (s) => {
    const a = spine(Math.max(0, s - 0.01)), b = spine(Math.min(1, s + 0.01));
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  };
  const side = (s, k) => {
    const p = spine(s), n = normal(s), w = width(s) * k;
    return { x: p.x + n.x * w, y: p.y + n.y * w };
  };
  const top = [], bottom = [];
  for (let i = 0; i <= 24; i++) {
    const s = 0.05 + (i / 24) * 0.95;
    top.push(side(s, -1));
    bottom.push(side(s, 1));
  }
  strokes.push(top, bottom);

  // Head with an open jaw, an eye ridge, and a pair of branching antlers.
  const h = spine(0.05);
  strokes.push([
    { x: h.x, y: h.y - 0.09 }, { x: h.x - 0.06, y: h.y - 0.1 }, { x: h.x - 0.13, y: h.y - 0.07 },
    { x: h.x - 0.2, y: h.y - 0.04 }, { x: h.x - 0.21, y: h.y - 0.01 }, { x: h.x - 0.12, y: h.y + 0.0 },
  ]);
  strokes.push([
    { x: h.x - 0.12, y: h.y + 0.03 }, { x: h.x - 0.19, y: h.y + 0.07 }, { x: h.x - 0.1, y: h.y + 0.07 },
    { x: h.x, y: h.y + 0.09 },
  ]);
  strokes.push([{ x: h.x - 0.08, y: h.y - 0.06 }, { x: h.x - 0.05, y: h.y - 0.04 }]);
  for (const [dx, lean] of [[-0.02, 1], [0.03, 1.2]]) {
    const base = { x: h.x + dx, y: h.y - 0.09 };
    const tip = { x: base.x + 0.12 * lean, y: base.y - 0.16 };
    strokes.push([base, { x: base.x + 0.05 * lean, y: base.y - 0.08 }, tip]);
    strokes.push([{ x: base.x + 0.05 * lean, y: base.y - 0.08 }, { x: base.x + 0.1 * lean, y: base.y - 0.06 }]);
    strokes.push([{ x: base.x + 0.09 * lean, y: base.y - 0.13 }, { x: base.x + 0.15 * lean, y: base.y - 0.12 }]);
  }

  // A crackling mane along the back of the neck.
  for (let i = 0; i < 6; i++) {
    const s = 0.08 + i * 0.05;
    const p = side(s, -1), n = normal(s);
    strokes.push([p, { x: p.x - n.x * 0.1 + 0.04, y: p.y - n.y * 0.1 - 0.02 }]);
  }

  // Four legs: thigh, shin and three claws, front pair reaching forward.
  for (const [s, reach] of [[0.22, -0.08], [0.3, -0.04], [0.68, 0.02], [0.76, 0.06]]) {
    const hip = side(s, 1);
    const knee = { x: hip.x + reach, y: hip.y + 0.12 };
    const foot = { x: knee.x + reach * 0.6 - 0.02, y: knee.y + 0.1 };
    strokes.push([hip, knee, foot]);
    for (const c of [-0.03, 0, 0.03]) strokes.push([foot, { x: foot.x + c - 0.02, y: foot.y + 0.04 }]);
  }

  // A tail ending in a tuft of flame.
  const tail = spine(1);
  for (const a of [-0.6, -0.2, 0.2, 0.6]) {
    strokes.push([tail, { x: tail.x + 0.1 * Math.cos(a), y: tail.y + 0.1 * Math.sin(a) - 0.03 }]);
  }
  return strokes;
}
const QILIN = qilinStrokes();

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
  const state = { active: false, startedAt: 0, until: 0, clouds: [], bolts: [], struck: new Set(), target: null, qilin: null, qilinAt: 0 };

  // Options: qilin (false for plain lightning strikes), strikes (how many).
  function activate({ qilin = true, strikes = STRIKES.length } = {}) {
    const now = performance.now();
    Object.assign(state, {
      withQilin: qilin,
      strikes: STRIKES.slice(0, strikes).map((s, i) => (qilin || i ? s : { ...s, at: 1300 })),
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
      qilin: null,
      qilinAt: 0,
    });
  }

  // Where the qilin is: forming in the clouds, then diving down to the
  // target with its head leading.
  function qilinPose(t, W, H) {
    const target = state.target || getTarget();
    // It hangs in the sky (bobbing a little) before the dive.
    const start = { x: Math.min(W * 0.75, target.x + W * 0.22), y: H * 0.24 + Math.sin(t / 160) * H * 0.012 };
    const k = Math.max(0, Math.min(1, (t - DIVE_FROM) / (LAND_AT - DIVE_FROM)));
    const ease = k * k;
    const x = start.x + (target.x - start.x) * ease;
    const y = start.y + (target.y - start.y) * ease;
    // The outline faces left (-x), so turn it half a circle past the heading.
    const angle = Math.atan2(target.y - start.y, target.x - start.x) + Math.PI;
    return { x, y, size: H * (0.42 + 0.2 * ease), angle, alpha: clamp01((t - FORM_FROM) / 300) };
  }

  // Re-jag the outline every few frames so the creature crackles.
  function qilinBolts(pose, now) {
    if (!state.qilin || now - state.qilinAt > 70) {
      state.qilinAt = now;
      state.qilin = QILIN.map((stroke) => {
        const pts = [stroke[0]];
        for (let i = 1; i < stroke.length; i++) {
          const a = stroke[i - 1], b = stroke[i];
          pts.push(...boltPath(a, b, Math.hypot(b.x - a.x, b.y - a.y) * 0.22, 3).slice(1));
        }
        return pts;
      });
    }
    const cos = Math.cos(pose.angle), sin = Math.sin(pose.angle);
    return state.qilin.map((pts) => pts.map((p) => ({
      x: pose.x + (p.x * cos - p.y * sin) * pose.size,
      y: pose.y + (p.x * sin + p.y * cos) * pose.size,
    })));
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
    for (const [i, s] of state.strikes.entries()) {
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
    if (t < state.strikes[0].at && Math.random() < 0.08) {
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
    const showQilin = state.withQilin && t >= FORM_FROM && t < LAND_AT;
    const pose = showQilin ? qilinPose(t, W, H) : null;
    const qilin = pose ? qilinBolts(pose, now) : null;
    const qilinAlpha = pose ? pose.alpha * (Math.random() < 0.9 ? 1 : 0.5) : 0;
    if (showQilin) {
      state.target = getTarget();
      for (const c of state.clouds) if (Math.random() < 0.05) c.lit = 0.6;
    }
    if (!state.bolts.length && !qilin) return;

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
    if (qilin) {
      gctx.globalAlpha = qilinAlpha * 0.8;
      gctx.lineWidth = 12 * scale;
      for (const pts of qilin) strokePts(gctx, pts);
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
    if (qilin) {
      for (const [color, width, alpha] of [["rgb(175, 210, 255)", 6, 0.75], ["rgb(255, 255, 255)", 2.4, 1]]) {
        ctx.globalAlpha = qilinAlpha * alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = width * scale;
        for (const pts of qilin) strokePts(ctx, pts);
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
