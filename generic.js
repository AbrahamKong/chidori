// Effect archetypes for the long tail of jutsu from the Wikipedia jutsu list.
//
// The headline jutsu each have a hand-built effect in their own module. The
// other couple of hundred are described in jutsu-data.js as an archetype plus
// a few parameters, and drawn here: orbs circling the signer, power around a
// hand, tornadoes, chains of explosions, things thrown at the camera, spikes
// out of the ground, walls of water, fog, rain, beams, effects on the
// signer's body, quakes, domes and cages, floods, gusts of wind, and coffins.
//
// Every archetype takes a palette (three colors: hot core, body, edge) so the
// same motion reads as fire, water, mud or lightning.

import { boltPath } from "./chidori.js";

const DURATION_MS = 5000;
const MOUTH_KEYPOINT = 3;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const rand = (a, b) => a + Math.random() * (b - a);
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;

// Core, body and edge colors, and whether the palette glows (drawn as added
// light) or is solid (drawn normally, like mud or oil).
export const PALETTES = {
  fire: { core: [255, 235, 160], body: [255, 120, 30], edge: [170, 35, 5], glow: true },
  blueFire: { core: [225, 240, 255], body: [80, 150, 255], edge: [30, 50, 190], glow: true },
  lava: { core: [255, 240, 170], body: [255, 110, 20], edge: [140, 20, 0], glow: true },
  water: { core: [240, 250, 255], body: [90, 170, 240], edge: [25, 85, 190], glow: false },
  steam: { core: [255, 255, 255], body: [222, 226, 232], edge: [160, 166, 178], glow: false },
  acid: { core: [235, 255, 205], body: [150, 220, 60], edge: [70, 130, 20], glow: false },
  oil: { core: [95, 85, 70], body: [35, 30, 24], edge: [8, 7, 6], glow: false },
  wind: { core: [250, 255, 252], body: [195, 240, 225], edge: [120, 200, 180], glow: true },
  sand: { core: [248, 230, 190], body: [212, 176, 112], edge: [150, 115, 60], glow: false },
  earth: { core: [205, 185, 155], body: [132, 112, 86], edge: [70, 58, 45], glow: false },
  mud: { core: [155, 125, 90], body: [100, 78, 52], edge: [55, 40, 25], glow: false },
  ash: { core: [150, 145, 140], body: [95, 92, 90], edge: [45, 44, 44], glow: false },
  lightning: { core: [255, 255, 255], body: [160, 200, 255], edge: [60, 110, 255], glow: true },
  blackLightning: { core: [210, 210, 230], body: [45, 45, 70], edge: [12, 12, 22], glow: false },
  purple: { core: [250, 232, 255], body: [190, 120, 255], edge: [110, 40, 200], glow: true },
  heal: { core: [232, 255, 232], body: [120, 230, 150], edge: [40, 160, 80], glow: true },
  petal: { core: [255, 225, 235], body: [245, 160, 190], edge: [200, 90, 130], glow: false },
  bubble: { core: [255, 255, 255], body: [190, 225, 255], edge: [150, 120, 255], glow: false },
};

// A soft round sprite in a palette, cached: drawing a sprite is far cheaper
// than a gradient per particle.
const spriteCache = new Map();
function sprite(pal, key = "soft") {
  const id = `${pal.core}|${pal.body}|${key}`;
  if (spriteCache.has(id)) return spriteCache.get(id);
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, rgba(pal.core, 0.95));
  grad.addColorStop(0.45, rgba(pal.body, 0.6));
  grad.addColorStop(1, rgba(pal.edge, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  spriteCache.set(id, c);
  return c;
}

function strokePts(c, pts) {
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.stroke();
}

// Outlines for creature-shaped projectiles, facing right, about 1 unit long.
const SHAPES = {
  shark: [[-0.5, 0], [-0.35, -0.1], [-0.05, -0.14], [0.05, -0.34], [0.15, -0.13], [0.38, -0.08], [0.5, 0], [0.38, 0.07],
    [0.15, 0.1], [0, 0.18], [-0.1, 0.1], [-0.35, 0.08], [-0.45, 0.22], [-0.42, 0], [-0.45, -0.22], [-0.35, -0.08]],
  fish: [[-0.5, 0], [-0.3, -0.15], [0.1, -0.2], [0.45, -0.05], [0.5, 0], [0.45, 0.05], [0.1, 0.2], [-0.3, 0.15],
    [-0.5, 0], [-0.62, -0.18], [-0.62, 0.18], [-0.5, 0]],
  beast: [[0.5, -0.05], [0.4, -0.15], [0.28, -0.12], [0.2, -0.2], [-0.2, -0.18], [-0.38, -0.25], [-0.5, -0.32],
    [-0.4, -0.15], [-0.35, 0], [-0.45, 0.3], [-0.3, 0.3], [-0.2, 0.05], [0.1, 0.05], [0.2, 0.3], [0.32, 0.3],
    [0.28, 0.02], [0.45, 0.02], [0.5, -0.05]],
  fist: [[-0.5, -0.2], [0.2, -0.28], [0.45, -0.2], [0.5, 0], [0.45, 0.2], [0.2, 0.28], [-0.5, 0.2]],
};

export function createGeneric({ canvas, ctx, video, getHands, getSegmenter, getFaceDetector, onEnd }) {
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  const person = document.createElement("canvas");
  const pctx = person.getContext("2d");
  let maskImage = null;
  let maskData = null;

  const state = { active: false, kind: null, p: {}, pal: PALETTES.fire, startedAt: 0, until: 0, lastAt: 0, parts: [], items: [], mouth: null, face: 0 };

  function activate(kind, params = {}) {
    const now = performance.now();
    const duration = params.duration || DURATION_MS;
    Object.assign(state, {
      active: true, kind, p: params, pal: PALETTES[params.palette] || PALETTES.fire,
      startedAt: now, until: now + duration, duration, lastAt: now, parts: [], items: [], fired: 0,
      seed: Math.random() * 1000,
    });
    const init = INIT[kind];
    if (init) init(params);
  }

  // ---------- where things come from ----------

  const W = () => canvas.width, H = () => canvas.height;
  const toPx = (pt) => ({ x: pt.x * W(), y: pt.y * H() });

  function updateMouth(now) {
    const detector = getFaceDetector();
    if (!detector || !video.videoWidth) return;
    const face = detector.detectForVideo(video, now).detections?.[0];
    const kp = face?.keypoints?.[MOUTH_KEYPOINT];
    if (!kp) return;
    const x = (1 - kp.x) * W(), y = kp.y * H();
    const size = face.boundingBox?.width || H() * 0.25;
    if (state.mouth) {
      state.mouth.x += (x - state.mouth.x) * 0.4;
      state.mouth.y += (y - state.mouth.y) * 0.4;
      state.face += (size - state.face) * 0.2;
    } else {
      state.mouth = { x, y };
      state.face = size;
    }
  }

  const mouth = () => state.mouth || { x: W() / 2, y: H() * 0.42 };
  const faceSize = () => state.face || H() * 0.25;

  // The signer's right hand (right side of the mirrored view), or its left.
  function hand(which = "right") {
    const hands = getHands();
    if (!hands.length) return { x: W() * (which === "left" ? 0.38 : 0.62), y: H() * 0.6, size: H() * 0.13 };
    const sorted = [...hands].sort((a, b) => a[0].x - b[0].x);
    const h = which === "left" ? sorted[0] : sorted[sorted.length - 1];
    const palm = [0, 5, 9, 13, 17].map((i) => toPx(h[i]));
    return {
      x: palm.reduce((s, q) => s + q.x, 0) / 5,
      y: palm.reduce((s, q) => s + q.y, 0) / 5,
      size: Math.hypot(palm[0].x - palm[2].x, palm[0].y - palm[2].y),
    };
  }

  function source(name) {
    if (name === "hand") return hand();
    if (name === "sky") return { x: W() / 2, y: -H() * 0.1 };
    if (name === "ground") return { x: W() / 2, y: H() * 0.95 };
    return mouth();
  }

  // ---------- the signer's silhouette (for body effects) ----------

  function updateMask(now) {
    const segmenter = getSegmenter();
    if (!segmenter || !video.videoWidth) return false;
    let ok = false;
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
      maskData = { w: m.width, h: m.height, conf };
      ok = true;
    });
    return ok;
  }

  // The silhouette filled with a color (mirrored to match the view).
  function personFill(color) {
    if (!maskData) return null;
    if (person.width !== W() || person.height !== H()) {
      person.width = W();
      person.height = H();
    }
    pctx.save();
    pctx.globalCompositeOperation = "source-over";
    pctx.clearRect(0, 0, W(), H());
    pctx.translate(W(), 0);
    pctx.scale(-1, 1);
    pctx.drawImage(mask, 0, 0, W(), H());
    pctx.restore();
    pctx.save();
    pctx.globalCompositeOperation = "source-in";
    pctx.fillStyle = color;
    pctx.fillRect(0, 0, W(), H());
    pctx.restore();
    return person;
  }

  // Random points on the silhouette's edge, in view coordinates.
  function edgePoints(n) {
    if (!maskData) return [];
    const { w, h, conf } = maskData;
    const pts = [];
    for (let tries = 0; tries < n * 40 && pts.length < n; tries++) {
      const x = Math.floor(Math.random() * (w - 2)) + 1, y = Math.floor(Math.random() * (h - 2)) + 1;
      const c = conf[y * w + x];
      if (c > 0.5 && (conf[y * w + x - 1] < 0.5 || conf[y * w + x + 1] < 0.5 || conf[(y - 1) * w + x] < 0.5)) {
        pts.push({ x: (1 - x / w) * W(), y: (y / h) * H() });
      }
    }
    return pts;
  }

  // ---------- particles ----------

  // A burst of droplets flung out from a point.
  function splash(x, y, speed, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = speed * rand(0.2, 1);
      emit(x, y, Math.cos(a) * v, Math.sin(a) * v - speed * 0.3, H() * rand(0.01, 0.03), rand(0.4, 0.9));
    }
  }

  function emit(x, y, vx, vy, size, life, extra = {}) {
    if (state.parts.length < 1600) state.parts.push({ x, y, vx, vy, size, life, age: 0, ...extra });
  }

  // Advance and draw the particle list. gravity is in px/s², grow per second.
  function drawParticles(dt, { gravity = 0, grow = 0.4, drag = 0, glowy = state.pal.glow, img = sprite(state.pal) } = {}) {
    ctx.save();
    if (glowy) ctx.globalCompositeOperation = "lighter";
    for (const q of state.parts) {
      q.age += dt;
      if (!q.rising) q.vy += gravity * dt;
      q.vx *= 1 - drag * dt;
      q.vy *= 1 - drag * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.size *= 1 + grow * dt;
      const k = q.age / q.life;
      if (k >= 1) continue;
      ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.05)) * (q.alpha ?? 1);
      ctx.drawImage(q.img || img, q.x - q.size, q.y - q.size, q.size * 2, q.size * 2);
    }
    ctx.restore();
    state.parts = state.parts.filter((q) => q.age < q.life);
  }

  // Bloom for glowing palettes: draw onto the half-size layer with `paint`,
  // then add it back blurred.
  function bloom(paint, strength = 1) {
    const gw = Math.ceil(W() / 2), gh = Math.ceil(H() / 2);
    if (glow.width !== gw || glow.height !== gh) {
      glow.width = gw;
      glow.height = gh;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, gw, gh);
    gctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    gctx.globalCompositeOperation = "lighter";
    paint(gctx);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = strength;
    if (supportsFilter) ctx.filter = `blur(${Math.round(H() / 50)}px)`;
    ctx.drawImage(glow, 0, 0, W(), H());
    ctx.restore();
  }

  function tint(alpha) {
    ctx.save();
    ctx.globalCompositeOperation = state.pal.glow ? "lighter" : "source-over";
    ctx.fillStyle = rgba(state.pal.edge, alpha);
    ctx.fillRect(0, 0, W(), H());
    ctx.restore();
  }

  // ---------- archetypes ----------
  // INIT sets up a cast; DRAW runs each frame with t (ms), dt (s), fade (0-1).

  const INIT = {
    orbs(p) {
      const n = p.count || 8;
      state.items = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2, launch: 1800 + i * 90, r: rand(0.9, 1.1) }));
    },
    explosions(p) {
      const n = p.count || 7;
      state.items = Array.from({ length: n }, (_, i) => ({
        at: 300 + i * (p.gap || 230), x: rand(0.15, 0.85), y: rand(p.high ? 0.3 : 0.55, 0.9), done: false,
      }));
    },
    projectiles(p) {
      const n = p.count || 5;
      state.items = Array.from({ length: n }, (_, i) => ({
        at: 200 + i * (p.gap || 260), dx: rand(-1, 1), dy: rand(-0.6, 0.6), spin: rand(0, Math.PI * 2), done: false,
      }));
    },
    spikes(p) {
      const n = p.count || 9;
      state.items = Array.from({ length: n }, (_, i) => ({
        x: p.count === 1 ? 0.5 : (i + 0.5) / n + rand(-0.03, 0.03), h: p.count === 1 ? 0.75 : rand(0.25, 0.55),
        w: p.count === 1 ? 0.14 : rand(0.05, 0.08), at: 150 + (p.count === 1 ? 0 : Math.abs(i - n / 2) * 70),
      }));
    },
    quake() {
      state.items = Array.from({ length: 7 }, () => {
        const pts = [{ x: 0.5, y: 0.93 }];
        let a = rand(-Math.PI, 0);
        for (let k = 0; k < 9; k++) {
          a += rand(-0.5, 0.5);
          const last = pts[pts.length - 1];
          pts.push({ x: last.x + Math.cos(a) * 0.06, y: Math.min(0.99, last.y + Math.abs(Math.sin(a)) * 0.02 + 0.004) });
        }
        return pts;
      });
    },
    // 霧隱之術: banks of mist in three depth layers that roll in from the
    // ground and edges and drift at their own speeds.
    fog(p) {
      if (!p.mist) return;
      state.items = Array.from({ length: 30 }, (_, i) => {
        const layer = i % 3;
        return {
          layer, x: rand(-0.3, 1.3), y: rand(0.15, 1.05) + layer * 0.05,
          r: rand(0.25, 0.45) * (1 + layer * 0.3), speed: (0.015 + layer * 0.02) * (Math.random() < 0.5 ? -1 : 1),
          delay: rand(0, 900) + (1 - layer / 2) * 300,
        };
      });
    },
    rain() {},
    beam() {},
    coffin(p) {
      const n = p.count || 1;
      state.items = Array.from({ length: n }, (_, i) => ({ x: (i + 1) / (n + 1), at: i * 250 }));
    },
  };

  const DRAW = {
    // Balls of the element circling the signer, then thrown at the camera.
    orbs(t, dt, fade) {
      const c = mouth(), R = H() * 0.32;
      const img = sprite(state.pal);
      const balls = [];
      for (const o of state.items) {
        const spin = t / 1000 * 1.6 + o.a;
        const fly = clamp01((t - o.launch) / 700);
        const x0 = c.x + Math.cos(spin) * R * o.r, y0 = c.y + H() * 0.08 + Math.sin(spin) * R * 0.45 * o.r;
        const x = x0 + (W() / 2 - x0) * fly, y = y0 + (H() / 2 - y0) * fly;
        const r = H() * 0.05 * (1 + fly * 4) * Math.min(1, t / 300);
        if (fly < 1) balls.push({ x, y, r });
        if (fly < 1) emit(x, y, rand(-20, 20), rand(-40, 0), r * 0.6, 0.35);
      }
      drawParticles(dt, { grow: 0.6 });
      ctx.save();
      if (state.pal.glow) ctx.globalCompositeOperation = "lighter";
      for (const b of balls) {
        ctx.globalAlpha = fade;
        ctx.drawImage(img, b.x - b.r * 1.6, b.y - b.r * 1.6, b.r * 3.2, b.r * 3.2);
      }
      ctx.restore();
    },

    // Power gathered around the right hand, optionally shaped into a blade,
    // spear or drill.
    hand(t, dt, fade) {
      const h = hand(state.p.which || "right");
      const s = Math.max(h.size, 30);
      const shape = state.p.shape;
      for (let i = 0; i < 14; i++) {
        const a = rand(0, Math.PI * 2), r = s * rand(0.3, 0.9);
        emit(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, -Math.sin(a) * s * 3, Math.cos(a) * s * 3 - s, s * rand(0.15, 0.3), rand(0.25, 0.5));
      }
      if (shape === "blade" || shape === "spear") {
        // A long tapering edge reaching up from the hand.
        const len = s * (shape === "spear" ? 6 : 3.6), wid = s * (shape === "spear" ? 0.18 : 0.32);
        const flick = 0.9 + Math.random() * 0.2;
        ctx.save();
        ctx.globalCompositeOperation = state.pal.glow ? "lighter" : "source-over";
        ctx.translate(h.x, h.y);
        ctx.rotate(-0.35);
        const g = ctx.createLinearGradient(0, 0, 0, -len);
        g.addColorStop(0, rgba(state.pal.core, 0.95 * fade));
        g.addColorStop(1, rgba(state.pal.body, 0.2 * fade));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-wid, 0);
        ctx.lineTo(0, -len * flick);
        ctx.lineTo(wid, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (shape === "drill") {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.strokeStyle = rgba(state.pal.core, 0.8 * fade);
        ctx.lineWidth = Math.max(2, s * 0.06);
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(0, -s * 0.8, s * (0.25 + i * 0.12), s * (0.1 + i * 0.05), 0, t / 60 + i, t / 60 + i + 3.6);
          ctx.stroke();
        }
        ctx.restore();
      }
      drawParticles(dt, { grow: 0.2 });
      bloom((g) => {
        g.drawImage(sprite(state.pal), h.x - s * 1.6, h.y - s * 1.6, s * 3.2, s * 3.2);
      }, state.pal.glow ? 0.8 * fade : 0.3 * fade);
    },

    // A funnel spinning up from the floor, widening as it rises.
    tornado(t, dt, fade) {
      const cx = W() / 2 + Math.sin(t / 500) * W() * 0.04, base = H() * 0.98, top = H() * 0.05;
      const grow = clamp01(t / 700);
      const img = sprite(state.pal);
      const petal = state.p.petals ? sprite(PALETTES.petal) : null;
      for (let i = 0; i < 26; i++) {
        const k = Math.random();
        emit(cx, base - (base - top) * k * grow, 0, 0, H() * rand(0.03, 0.06), rand(0.4, 0.8), {
          k, a: rand(0, Math.PI * 2), img: petal && Math.random() < 0.3 ? petal : img,
        });
      }
      ctx.save();
      if (state.pal.glow) ctx.globalCompositeOperation = "lighter";
      for (const q of state.parts) {
        q.age += dt;
        q.a += dt * 7;
        const r = W() * (0.04 + q.k * 0.22);
        const x = cx + Math.cos(q.a) * r;
        const y = base - (base - top) * q.k * grow + Math.sin(q.a) * r * 0.15;
        const life = q.age / q.life;
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, life)) * fade * 0.8;
        ctx.drawImage(q.img, x - q.size, y - q.size, q.size * 2, q.size * 2);
      }
      ctx.restore();
      state.parts = state.parts.filter((q) => q.age < q.life);
      if (state.p.bolts && Math.random() < 0.3) {
        bloom((g) => {
          g.strokeStyle = rgba(PALETTES.lightning.body, 1);
          g.lineWidth = 6;
          const y = rand(top, base);
          strokePts(g, boltPath({ x: cx - W() * 0.2, y }, { x: cx + W() * 0.2, y: y + rand(-60, 60) }, 40, 4));
        }, 1);
      }
    },

    // A chain of explosions across the scene.
    explosions(t, dt, fade) {
      const pal = state.pal;
      for (const e of state.items) {
        if (t >= e.at && !e.done) {
          e.done = true;
          e.born = t;
          const x = e.x * W(), y = e.y * H();
          for (let i = 0; i < 40; i++) {
            const a = rand(0, Math.PI * 2), v = rand(0.2, 1) * H() * 0.6;
            emit(x, y, Math.cos(a) * v, Math.sin(a) * v, H() * rand(0.03, 0.08), rand(0.4, 0.9));
          }
        }
      }
      // Bright flash at each fresh blast and its shock ring.
      ctx.save();
      for (const e of state.items) {
        if (!e.done) continue;
        const k = (t - e.born) / 450;
        if (k > 1) continue;
        const x = e.x * W(), y = e.y * H();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (1 - k) * fade;
        const r = H() * (0.08 + k * 0.25);
        ctx.drawImage(sprite(pal), x - r, y - r, r * 2, r * 2);
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = rgba(pal.core, 0.7 * (1 - k));
        ctx.lineWidth = Math.max(1, H() * 0.01 * (1 - k));
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.6, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      drawParticles(dt, { drag: 2.5, grow: 0.8, gravity: -H() * 0.1 });
    },

    // Things thrown at the camera: sharks, needles, blades, bubbles, rocks,
    // fists, lightning beasts, fish or plain bullets.
    projectiles(t, dt, fade) {
      const shape = state.p.shape || "bullet";
      const flight = state.p.flight || 900;
      for (const it of state.items) {
        const k = (t - it.at) / flight;
        if (k < 0 || k > 1.3) continue;
        if (!it.done) {
          it.done = true;
          it.from = state.p.from === "around"
            ? { x: rand(0.1, 0.9) * W(), y: rand(0.15, 0.85) * H() }
            : { ...source(state.p.from) };
          if (state.p.splash) splash(it.from.x, it.from.y, H() * 0.6, 50);
        }
        const fly = Math.min(1, k);
        const grow = 1 / (1.06 - fly * 0.88);
        const x = it.from.x + it.dx * H() * 0.35 * fly, y = it.from.y + it.dy * H() * 0.3 * fly + (state.p.from === "sky" ? H() * 0.9 * fly : 0);
        const size = H() * (state.p.size || 0.08) * grow;
        if (k > 1) {
          // Burst when it reaches the camera.
          const b = (k - 1) / 0.3;
          if (state.p.splash && !it.burst) {
            it.burst = true;
            splash(x, y, H() * 1.6, 120);
          }
          ctx.save();
          ctx.strokeStyle = rgba(state.pal.core, 0.8 * (1 - b));
          ctx.lineWidth = Math.max(1, size * 0.08 * (1 - b));
          ctx.beginPath();
          ctx.arc(x, y, size * (1 + b), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        const facing = it.dx < 0 ? -1 : 1;
        const angle = state.p.splash ? it.dy * 0.3 * facing
          : Math.atan2(it.dy + (state.p.from === "sky" ? 2.5 : 0), it.dx) * 0.4 + it.spin * (shape === "blade" || shape === "rock" ? t / 300 : 0);
        drawProjectile(shape, x, y, size, angle, fade, t, facing);
        if (state.p.splash) {
          // Spray thrown off the tail as it swims.
          const tx = x - facing * size * 1.1;
          for (let i = 0; i < 3; i++) emit(tx + rand(-0.2, 0.2) * size, y + rand(-0.2, 0.2) * size, -facing * rand(40, 140), rand(-60, 60), size * rand(0.05, 0.1), 0.45);
        } else if (Math.random() < 0.6) emit(x, y, rand(-30, 30), rand(-30, 30), size * 0.4, 0.3);
      }
      // Bubbles rising from below, as if the scene were underwater.
      if (state.p.bubbles) {
        for (let i = 0; i < 3; i++) {
          emit(rand(0, W()), H() * 1.02, rand(-15, 15), -H() * rand(0.25, 0.5), H() * rand(0.006, 0.014), rand(1.5, 2.5), { img: sprite(PALETTES.bubble), rising: true });
        }
      }
      drawParticles(dt, state.p.splash ? { grow: 0.3, gravity: H() * 1.2 } : { grow: 0.8 });
    },

    // Spikes of the element bursting up out of the ground.
    spikes(t, dt, fade) {
      const pal = state.pal;
      ctx.save();
      for (const s of state.items) {
        const k = clamp01((t - s.at) / 220);
        const retract = clamp01((t - (state.duration - 900)) / 600);
        const h = s.h * H() * (1 - (1 - k) ** 3) * (1 - retract);
        if (h <= 0) continue;
        const x = s.x * W(), w = s.w * W(), base = H() * 0.98;
        const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
        g.addColorStop(0, rgba(pal.core, fade));
        g.addColorStop(0.5, rgba(pal.body, fade));
        g.addColorStop(1, rgba(pal.edge, fade));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, base);
        ctx.lineTo(x + w * 0.08, base - h);
        ctx.lineTo(x + w / 2, base);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(pal.edge, 0.8 * fade);
        ctx.lineWidth = Math.max(1, W() * 0.002);
        ctx.stroke();
        if (k < 1) for (let i = 0; i < 3; i++) emit(x + rand(-w, w), base, rand(-80, 80), rand(-200, -60), H() * 0.03, 0.6, { img: sprite(PALETTES.earth) });
      }
      ctx.restore();
      drawParticles(dt, { gravity: H() * 1.2, grow: 0.3, glowy: false });
    },

    // A translucent wall of rushing water (or the element) rising in front,
    // or a ring of it around the signer.
    curtain(t, dt, fade) {
      const pal = state.pal;
      const rise = clamp01(t / 500);
      const fall = clamp01((t - (state.duration - 800)) / 800);
      const h = H() * 0.75 * (1 - (1 - rise) ** 2) * (1 - fall);
      const ring = state.p.layout === "ring";
      const x0 = ring ? W() * 0.2 : 0, x1 = ring ? W() * 0.8 : W();
      ctx.save();
      const g = ctx.createLinearGradient(0, H() - h, 0, H());
      g.addColorStop(0, rgba(pal.core, 0.55 * fade));
      g.addColorStop(0.2, rgba(pal.body, 0.45 * fade));
      g.addColorStop(1, rgba(pal.edge, 0.55 * fade));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, H());
      for (let x = x0; x <= x1; x += W() / 40) ctx.lineTo(x, H() - h + Math.sin(x * 0.03 + t / 120) * H() * 0.015);
      ctx.lineTo(x1, H());
      ctx.closePath();
      ctx.fill();
      // Streaks of water racing upward.
      ctx.strokeStyle = rgba(pal.core, 0.5 * fade);
      ctx.lineWidth = Math.max(1, W() * 0.002);
      for (let i = 0; i < 40; i++) {
        const x = x0 + ((i * 97.3 + t * 0.05) % (x1 - x0));
        const y = H() - ((i * 53.7 + t * 0.9) % Math.max(1, h));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - H() * 0.06);
        ctx.stroke();
      }
      ctx.restore();
      if (rise < 1 || fall > 0) for (let i = 0; i < 6; i++) emit(rand(x0, x1), H() - h, rand(-60, 60), rand(-260, -80), H() * 0.025, 0.7);
      drawParticles(dt, { gravity: H() * 1.4, grow: 0.1 });
    },

    // Fog, ash or a sandstorm filling the scene.
    fog(t, dt, fade) {
      const pal = state.pal;
      if (state.p.mist) {
        // Mist thickens over two seconds but stays thin enough that the
        // signer is a shadow inside it.
        const dense = clamp01(t / 2000) * fade;
        const img = sprite(PALETTES.steam);
        ctx.save();
        ctx.fillStyle = `rgba(215, 222, 230, ${0.32 * dense})`;
        ctx.fillRect(0, 0, W(), H());
        for (const b of [...state.items].sort((a, c) => a.layer - c.layer)) {
          const show = clamp01((t - b.delay) / 900) * fade;
          if (show <= 0) continue;
          b.x += b.speed * dt;
          if (b.x > 1.4) b.x = -0.4;
          if (b.x < -0.4) b.x = 1.4;
          // Banks rise up out of the ground as they appear.
          const y = (b.y + (1 - show) * 0.25) * H();
          const r = b.r * H();
          ctx.globalAlpha = (0.22 + b.layer * 0.08) * show;
          ctx.drawImage(img, b.x * W() - r * 1.6, y - r, r * 3.2, r * 2);
        }
        ctx.restore();
        return;
      }
      const thick = clamp01(t / 1500) * fade;
      for (let i = 0; i < 6; i++) {
        emit(rand(-0.1, 1.1) * W(), rand(0.1, 1) * H(), (state.p.storm ? W() * 0.6 : rand(-20, 20)), rand(-15, 5), H() * rand(0.12, 0.25), rand(2, 3.5), { alpha: 0.5 });
      }
      ctx.save();
      ctx.fillStyle = rgba(pal.body, 0.35 * thick);
      ctx.fillRect(0, 0, W(), H());
      ctx.restore();
      drawParticles(dt, { grow: 0.15, glowy: false });
      if (state.p.storm) {
        ctx.save();
        ctx.strokeStyle = rgba(pal.core, 0.5 * thick);
        ctx.lineWidth = 2;
        for (let i = 0; i < 30; i++) {
          const y = rand(0, H()), x = rand(0, W());
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + W() * 0.06, y + 3);
          ctx.stroke();
        }
        ctx.restore();
      }
    },

    // Rain of the element: drops, needles, bubbles or little sharks.
    rain(t, dt, fade) {
      const pal = state.pal;
      const shape = state.p.shape || "drop";
      const heavy = clamp01(t / 600) * fade;
      for (let i = 0; i < (shape === "shark" ? 1 : 14); i++) {
        state.items.push({ x: rand(-0.1, 1.1) * W(), y: -H() * 0.05, v: H() * rand(1.4, 2.4), len: H() * rand(0.03, 0.08), born: t });
      }
      ctx.save();
      ctx.strokeStyle = rgba(pal.body, 0.8 * heavy);
      ctx.lineWidth = shape === "needle" ? 1.5 : 2.5;
      ctx.lineCap = "round";
      for (const d of state.items) {
        d.y += d.v * dt;
        d.x -= d.v * dt * 0.12;
        if (shape === "bubble") drawProjectile("bubble", d.x, d.y, d.len * 0.5, 0, heavy, t);
        else if (shape === "shark") drawProjectile("shark", d.x, d.y, H() * 0.07, Math.PI / 2, heavy, t);
        else {
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.len * 0.12, d.y - d.len);
          ctx.stroke();
        }
        if (d.y > H() * 0.96 && !d.splashed) {
          d.splashed = true;
          emit(d.x, H() * 0.96, rand(-40, 40), rand(-80, -20), H() * 0.012, 0.3);
        }
      }
      ctx.restore();
      state.items = state.items.filter((d) => d.y < H() * 1.05);
      drawParticles(dt, { gravity: H() * 1.5, grow: 0 });
      ctx.save();
      ctx.fillStyle = rgba(pal.edge, 0.12 * heavy);
      ctx.fillRect(0, 0, W(), H());
      ctx.restore();
    },

    // A thin, brilliant beam: a high-pressure water cutter sweeping across,
    // lightning straight up into the sky, or a line between the hands.
    beam(t, dt, fade) {
      const pal = state.pal;
      const mode = state.p.mode || "sweep";
      let a, b;
      if (mode === "up") {
        a = hand();
        b = { x: a.x + Math.sin(t / 200) * 10, y: -H() * 0.1 };
      } else if (mode === "between") {
        a = hand("left");
        b = hand("right");
        if (Math.hypot(a.x - b.x, a.y - b.y) < 40) b = { x: a.x + W() * 0.3, y: a.y };
      } else {
        a = mouth();
        const sweep = Math.sin(clamp01(t / (state.duration - 500)) * Math.PI - Math.PI / 2);
        b = { x: W() / 2 + sweep * W() * 0.7, y: H() * 1.05 };
      }
      const lightning = state.p.palette === "lightning" || state.p.palette === "purple";
      const pts = lightning ? boltPath(a, b, Math.hypot(b.x - a.x, b.y - a.y) * 0.12, 5) : [a, b];
      bloom((g) => {
        g.strokeStyle = rgba(pal.body, 1);
        g.lineWidth = H() * 0.03;
        g.lineCap = "round";
        strokePts(g, pts);
      }, fade);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba(pal.core, fade);
      ctx.lineWidth = Math.max(2, H() * 0.006);
      strokePts(ctx, pts);
      ctx.restore();
      for (let i = 0; i < 5; i++) emit(b.x, Math.min(b.y, H() * 0.97), rand(-200, 200), rand(-300, -50), H() * 0.02, 0.5);
      drawParticles(dt, { gravity: H() * 1.4, grow: 0 });
    },

    // On the signer's body, using the person mask: a glowing aura, lightning
    // armor crackling at the edges, a liquid sheen, or stone.
    body(t, dt, fade, now) {
      const pal = state.pal;
      updateMask(now);
      const mode = state.p.mode || "glow";
      const on = clamp01(t / 400) * fade;
      const fill = personFill(rgba(mode === "stone" ? PALETTES.earth.body : pal.body, 1));
      if (fill) {
        ctx.save();
        if (mode === "stone" || mode === "liquid") {
          ctx.globalAlpha = (mode === "stone" ? 0.6 : 0.35 + Math.sin(t / 150) * 0.1) * on;
          ctx.drawImage(fill, 0, 0);
        }
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (pal.glow ? 0.7 : 0.35) * on;
        if (supportsFilter) ctx.filter = `blur(${Math.round(H() / 40)}px)`;
        ctx.drawImage(fill, 0, 0);
        ctx.restore();
      } else {
        // No segmentation yet: a soft aura around the face instead.
        const c = mouth();
        ctx.save();
        ctx.globalCompositeOperation = pal.glow ? "lighter" : "source-over";
        ctx.globalAlpha = 0.5 * on;
        const r = H() * 0.5;
        ctx.drawImage(sprite(pal), c.x - r, c.y - r * 0.6, r * 2, r * 2.4);
        ctx.restore();
      }
      if (mode === "armor" || state.p.bolts) {
        const pts = edgePoints(10);
        bloom((g) => {
          g.strokeStyle = rgba(pal.body, 1);
          g.lineWidth = 5;
          for (const q of pts) strokePts(g, boltPath(q, { x: q.x + rand(-60, 60), y: q.y + rand(-60, 60) }, 25, 4));
        }, on);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(pal.core, on);
        ctx.lineWidth = 1.5;
        for (const q of pts) strokePts(ctx, boltPath(q, { x: q.x + rand(-50, 50), y: q.y + rand(-50, 50) }, 20, 4));
        ctx.restore();
      }
      if (mode === "rise") for (let i = 0; i < 3; i++) emit(rand(0.3, 0.7) * W(), H() * 0.9, 0, -H() * 0.3, H() * 0.03, 1.2);
      drawParticles(dt, { grow: 0.2 });
    },

    // The ground cracking open, or turning to swamp or a sinkhole.
    quake(t, dt, fade) {
      const pal = state.pal;
      const k = clamp01(t / 600);
      const mode = state.p.mode || "crack";
      ctx.save();
      if (mode === "swamp" || mode === "sinkhole") {
        const rx = W() * 0.45 * k, ry = H() * 0.09 * k;
        const g = ctx.createRadialGradient(W() / 2, H() * 0.93, 0, W() / 2, H() * 0.93, rx);
        g.addColorStop(0, rgba(pal.edge, 0.95 * fade));
        g.addColorStop(0.8, rgba(pal.body, 0.85 * fade));
        g.addColorStop(1, rgba(pal.body, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(W() / 2, H() * 0.93, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (mode === "sinkhole") {
          ctx.strokeStyle = rgba(pal.core, 0.6 * fade);
          ctx.lineWidth = 2;
          for (let i = 1; i < 6; i++) {
            ctx.beginPath();
            ctx.ellipse(W() / 2, H() * 0.93, rx * i / 6, ry * i / 6, 0, t / 200 + i, t / 200 + i + 4);
            ctx.stroke();
          }
        } else if (Math.random() < 0.3) {
          emit(W() / 2 + rand(-rx, rx) * 0.8, H() * 0.93, 0, -20, H() * 0.015, 0.6, { img: sprite(pal) });
        }
      } else {
        ctx.strokeStyle = rgba(pal.edge, fade);
        ctx.lineWidth = Math.max(2, H() * 0.008);
        for (const pts of state.items) {
          const n = Math.max(2, Math.round(pts.length * k));
          strokePts(ctx, pts.slice(0, n).map((q) => ({ x: q.x * W(), y: q.y * H() })));
        }
        if (k < 1) for (let i = 0; i < 6; i++) emit(rand(0.1, 0.9) * W(), H() * 0.95, rand(-60, 60), rand(-220, -60), H() * 0.04, 0.9, { img: sprite(PALETTES.earth) });
      }
      ctx.restore();
      drawParticles(dt, { gravity: H() * 0.8, grow: 0.5, glowy: false });
    },

    // A shell around the signer: a wobbling sphere of water or bubble, a dome
    // of rock closing over, or pillars joined by crackling lightning.
    dome(t, dt, fade) {
      const pal = state.pal;
      const c = { x: W() / 2, y: H() * 0.55 };
      const k = clamp01(t / 600);
      const layout = state.p.layout || "sphere";
      ctx.save();
      if (layout === "sphere") {
        const r = H() * 0.45 * (0.6 + 0.4 * k);
        const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, r * 0.1, c.x, c.y, r);
        g.addColorStop(0, rgba(pal.core, 0.15 * fade));
        g.addColorStop(0.85, rgba(pal.body, 0.3 * fade));
        g.addColorStop(1, rgba(pal.edge, 0.7 * fade));
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const rr = r * (1 + Math.sin(a * 5 + t / 200) * 0.015);
          ctx.lineTo(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr);
        }
        ctx.fill();
        ctx.strokeStyle = rgba(pal.core, 0.5 * fade);
        ctx.lineWidth = Math.max(2, r * 0.02);
        ctx.beginPath();
        ctx.arc(c.x - r * 0.25, c.y - r * 0.3, r * 0.55, Math.PI * 1.1, Math.PI * 1.5);
        ctx.stroke();
      } else if (layout === "press" || layout === "rock") {
        // Two slabs of rock pushing in from the sides (or closing over).
        const gap = W() * (0.5 - 0.32 * k);
        for (const side of [-1, 1]) {
          const x = W() / 2 + side * gap;
          const g = ctx.createLinearGradient(x, 0, x + side * W() * 0.3, 0);
          g.addColorStop(0, rgba(pal.core, fade));
          g.addColorStop(1, rgba(pal.edge, fade));
          ctx.fillStyle = g;
          ctx.fillRect(Math.min(x, x + side * W() * 0.5), H() * 0.1, W() * 0.5, H() * 0.9);
        }
      } else if (layout === "pillars") {
        const pts = [0.2, 0.4, 0.6, 0.8].map((x) => ({ x: x * W(), top: H() * (0.35 + (1 - k) * 0.6) }));
        for (const q of pts) {
          const g = ctx.createLinearGradient(q.x - 15, 0, q.x + 15, 0);
          g.addColorStop(0, rgba(PALETTES.earth.core, fade));
          g.addColorStop(1, rgba(PALETTES.earth.edge, fade));
          ctx.fillStyle = g;
          ctx.fillRect(q.x - W() * 0.02, q.top, W() * 0.04, H() - q.top);
        }
        if (state.p.palette === "lightning" && k >= 1) {
          bloom((g) => {
            g.strokeStyle = rgba(pal.body, 1);
            g.lineWidth = 6;
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i], b = pts[(i + 1) % pts.length];
              strokePts(g, boltPath({ x: a.x, y: a.top + 20 }, { x: b.x, y: b.top + 20 }, 30, 4));
            }
          }, fade);
        }
      }
      ctx.restore();
    },

    // A flood of the element: pouring from the top, rising from the bottom,
    // or sweeping across from the side.
    flood(t, dt, fade) {
      const pal = state.pal;
      const from = state.p.from || "top";
      const k = clamp01(t / 1200);
      const n = from === "top" ? 30 : 24;
      for (let i = 0; i < n; i++) {
        if (from === "top") emit(rand(0.1, 0.9) * W(), -H() * 0.05, rand(-30, 30), H() * rand(0.8, 1.4), H() * rand(0.04, 0.09), rand(0.8, 1.2));
        else if (from === "side") emit(-W() * 0.05, H() * rand(0.55, 1), W() * rand(0.8, 1.3), rand(-40, 40), H() * rand(0.05, 0.1), rand(1, 1.6));
      }
      if (from === "bottom" || from === "side") {
        const level = H() * (1 - (from === "bottom" ? 0.65 : 0.35) * k * fade);
        ctx.save();
        const g = ctx.createLinearGradient(0, level, 0, H());
        g.addColorStop(0, rgba(pal.core, 0.6));
        g.addColorStop(0.15, rgba(pal.body, 0.6));
        g.addColorStop(1, rgba(pal.edge, 0.75));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, H());
        for (let x = 0; x <= W(); x += W() / 40) ctx.lineTo(x, level + Math.sin(x * 0.02 + t / 150) * H() * 0.02);
        ctx.lineTo(W(), H());
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawParticles(dt, { gravity: from === "top" ? H() * 1.2 : 0, grow: 0.3 });
    },

    // Wind blasting across the scene: streaks, swept dust and leaves, and a
    // ripple that bends the view.
    gust(t, dt, fade) {
      const pal = state.pal;
      const strength = state.p.strength || 1;
      ctx.save();
      ctx.strokeStyle = rgba(pal.core, 0.6 * fade);
      ctx.lineCap = "round";
      for (let i = 0; i < 28 * strength; i++) {
        const y = rand(0, H()), x = rand(-0.2, 1) * W(), len = W() * rand(0.08, 0.25) * strength;
        ctx.lineWidth = rand(1, 3);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len / 2, y - 6, x + len, y + rand(-4, 4));
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 4; i++) emit(-20, rand(0, H()), W() * rand(1, 1.8) * strength, rand(-60, 60), H() * 0.015, 1.2, { img: sprite(state.p.leaves ? PALETTES.petal : PALETTES.sand) });
      drawParticles(dt, { grow: 0, glowy: false });
      // Shove the whole picture sideways a touch, like a pressure wave.
      const push = Math.sin(t / 90) * W() * 0.006 * strength * fade;
      ctx.drawImage(canvas, push, 0);
    },

    // 穢土轉生: coffins rise out of ink seal circles in a dimmed scene, paper
    // talismans spiralling round them. Released, light leaks from cracks in
    // the coffins, then they burst into talismans and beams and fade.
    coffin(t, dt, fade) {
      const release = state.p.release;
      const burstAt = 2300;
      ctx.save();
      ctx.fillStyle = `rgba(20, 8, 30, ${0.4 * clamp01(t / 600) * fade})`;
      ctx.fillRect(0, 0, W(), H());
      ctx.restore();

      for (const c of state.items) {
        const k = clamp01((t - c.at) / 1100);
        const rise = 1 - (1 - k) ** 3;
        const w = W() * 0.16, h = H() * 0.62;
        const cx = c.x * W(), x = cx - w / 2;
        const gone = release ? clamp01((t - burstAt) / 900) : 0;
        const y = H() * 0.97 - h * rise;

        // Seal circle on the ground.
        ctx.save();
        ctx.globalAlpha = 0.85 * fade * (1 - gone);
        ctx.strokeStyle = "rgba(15, 8, 20, 1)";
        ctx.lineWidth = Math.max(2, H() * 0.005);
        const rx = w * 1.3 * Math.min(1, k * 2), ry = H() * 0.035 * Math.min(1, k * 2);
        for (const s of [1, 0.7]) {
          ctx.beginPath();
          ctx.ellipse(cx, H() * 0.97, rx * s, ry * s, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rx * 0.7, H() * 0.97 + Math.sin(a) * ry * 0.7);
          ctx.lineTo(cx + Math.cos(a) * rx * 1.15, H() * 0.97 + Math.sin(a) * ry * 1.15);
          ctx.stroke();
        }
        ctx.restore();

        if (gone >= 1) continue;
        // The coffin: tapered wooden box with a lid line and grain.
        ctx.save();
        ctx.globalAlpha = fade * (1 - gone);
        ctx.beginPath();
        ctx.rect(0, 0, W(), H() * 0.97);
        ctx.clip();
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, "rgb(70, 50, 34)");
        g.addColorStop(0.45, "rgb(122, 90, 58)");
        g.addColorStop(1, "rgb(55, 38, 25)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.15, y);
        ctx.lineTo(x + w * 0.85, y);
        ctx.lineTo(x + w, y + h * 0.25);
        ctx.lineTo(x + w * 0.9, y + h);
        ctx.lineTo(x + w * 0.1, y + h);
        ctx.lineTo(x, y + h * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgb(28, 18, 10)";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(40, 26, 14, 0.6)";
        for (let i = 1; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(x + w * (0.1 + i * 0.13), y + h * 0.06);
          ctx.bezierCurveTo(x + w * (0.12 + i * 0.13), y + h * 0.4, x + w * (0.08 + i * 0.13), y + h * 0.7, x + w * (0.11 + i * 0.13), y + h * 0.97);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgb(28, 18, 10)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + w * 0.12, y + h * 0.06, w * 0.76, h * 0.88);
        // Paper talisman on the lid.
        ctx.fillStyle = "rgb(240, 230, 200)";
        ctx.fillRect(x + w * 0.4, y + h * 0.14, w * 0.2, h * 0.32);
        ctx.fillStyle = "rgb(165, 28, 24)";
        ctx.font = `800 ${w * 0.16}px "Shippori Mincho", serif`;
        ctx.textAlign = "center";
        ctx.fillText("封", cx, y + h * 0.26);
        ctx.fillRect(x + w * 0.47, y + h * 0.3, w * 0.06, h * 0.12);
        // Released: light leaking from cracks, brightening until it bursts.
        if (release && t > burstAt - 900) {
          const glowK = clamp01((t - (burstAt - 900)) / 900);
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = `rgba(255, 245, 210, ${glowK})`;
          ctx.lineWidth = Math.max(2, w * 0.03);
          ctx.beginPath();
          ctx.moveTo(cx, y + h * 0.05);
          ctx.lineTo(cx - w * 0.15, y + h * 0.35);
          ctx.lineTo(cx + w * 0.1, y + h * 0.55);
          ctx.lineTo(cx - w * 0.05, y + h * 0.95);
          ctx.stroke();
        }
        ctx.restore();

        // Talismans spiralling around the coffin as it rises.
        if (k < 1 || (release && t > burstAt && t < burstAt + 300)) {
          const burst = release && t > burstAt;
          for (let i = 0; i < (burst ? 4 : Math.random() < 0.35 ? 1 : 0); i++) {
            state.parts.push({
              paper: true, cx, base: y + h * rand(0.1, 0.9), a: rand(0, Math.PI * 2), r: w * rand(0.7, 1.3),
              vy: -H() * (burst ? rand(0.5, 1) : rand(0.08, 0.2)), spin: rand(-6, 6), age: 0, life: burst ? 1.6 : 2.2,
            });
          }
        }
        if (release && t > burstAt && t < burstAt + 700) {
          // Beams of light up into the sky.
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const b = 1 - (t - burstAt) / 700;
          const beam = ctx.createLinearGradient(cx, 0, cx, H());
          beam.addColorStop(0, "rgba(255, 245, 220, 0)");
          beam.addColorStop(1, `rgba(255, 245, 220, ${0.6 * b})`);
          ctx.fillStyle = beam;
          ctx.fillRect(cx - w * 0.4, 0, w * 0.8, H() * 0.97);
          ctx.restore();
        }
      }

      // Draw talismans (paper strips that turn as they rise) and dust.
      ctx.save();
      for (const q of state.parts) {
        if (!q.paper) continue;
        q.age += dt;
        q.a += dt * 2.2;
        q.base += q.vy * dt;
        const x = q.cx + Math.cos(q.a) * q.r, y = q.base + Math.sin(q.a) * q.r * 0.2;
        const life = q.age / q.life;
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, life)) * fade;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(q.a * 0.5 + q.spin * q.age);
        ctx.scale(Math.cos(q.a), 1);
        const pw = W() * 0.018, ph = H() * 0.06;
        ctx.fillStyle = "rgb(242, 234, 205)";
        ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
        ctx.fillStyle = "rgb(165, 28, 24)";
        ctx.fillRect(-pw * 0.12, -ph * 0.35, pw * 0.24, ph * 0.7);
        ctx.restore();
      }
      ctx.restore();
      state.parts = state.parts.filter((q) => !q.paper || q.age < q.life);
      if (k0(t) < 1) for (let i = 0; i < 3; i++) emit(rand(0.2, 0.8) * W(), H() * 0.97, rand(-80, 80), -rand(40, 160), H() * 0.04, 0.9, { img: sprite(PALETTES.earth) });
      const dust = state.parts.filter((q) => !q.paper);
      state.parts = state.parts.filter((q) => q.paper);
      const papers = state.parts;
      state.parts = dust;
      drawParticles(dt, { grow: 0.4, glowy: false });
      state.parts = state.parts.concat(papers);
    },
  };

  const k0 = (t) => clamp01(t / 900);

  // 水鮫彈's shark: a body of water that swims (the tail and body sway), jaws
  // open on rows of teeth, with an eye, gill slits and streaks of light
  // running along it.
  function drawWaterShark(x, y, size, angle, alpha, t, facing = 1) {
    const L = size * 2;
    const sway = (u) => Math.sin(t / 110 - u * 4) * L * 0.06 * (u + 0.5);
    const body = (u, side) => {
      // u: 0 at the nose to 1 at the tail; half-thickness tapers both ways.
      // Rounded snout, thickest a quarter of the way back, then a sturdy
      // taper down to the tail stalk.
      const half = L * 0.17 * (u < 0.25 ? Math.sqrt(u / 0.25) * 0.9 + 0.1 : 1 - ((u - 0.25) / 0.75) ** 1.3 * 0.82);
      return { x: L * (0.5 - u), y: side * half + sway(u) };
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(facing, 1);
    const g = ctx.createLinearGradient(0, -L * 0.2, 0, L * 0.2);
    g.addColorStop(0, `rgba(200, 235, 255, ${0.9 * alpha})`);
    g.addColorStop(0.5, `rgba(70, 150, 235, ${0.85 * alpha})`);
    g.addColorStop(1, `rgba(20, 70, 170, ${0.9 * alpha})`);
    ctx.fillStyle = g;
    ctx.strokeStyle = `rgba(235, 250, 255, ${0.8 * alpha})`;
    ctx.lineWidth = Math.max(1, L * 0.012);
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const q = body(i / 20, -1);
      i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
    }
    // Tail fin.
    const tail = body(1, 0);
    ctx.lineTo(tail.x - L * 0.16, tail.y - L * 0.24);
    ctx.lineTo(tail.x - L * 0.07, tail.y);
    ctx.lineTo(tail.x - L * 0.15, tail.y + L * 0.2);
    for (let i = 20; i >= 0; i--) {
      const q = body(i / 20, 1);
      ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dorsal and pectoral fins.
    const fin = body(0.38, -1);
    ctx.beginPath();
    ctx.moveTo(fin.x + L * 0.06, fin.y);
    ctx.lineTo(fin.x - L * 0.05, fin.y - L * 0.17);
    ctx.lineTo(fin.x - L * 0.1, fin.y);
    ctx.fill();
    ctx.stroke();
    const pec = body(0.32, 1);
    ctx.beginPath();
    ctx.moveTo(pec.x + L * 0.04, pec.y);
    ctx.lineTo(pec.x - L * 0.08, pec.y + L * 0.12);
    ctx.lineTo(pec.x - L * 0.06, pec.y);
    ctx.fill();
    // Open jaws with teeth.
    const nose = body(0, 0);
    ctx.fillStyle = `rgba(10, 30, 70, ${0.85 * alpha})`;
    ctx.beginPath();
    ctx.moveTo(nose.x - L * 0.02, nose.y);
    ctx.lineTo(nose.x - L * 0.16, nose.y + L * 0.02);
    ctx.lineTo(nose.x - L * 0.04, nose.y + L * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    for (let i = 0; i < 5; i++) {
      const tx = nose.x - L * (0.04 + i * 0.024);
      ctx.beginPath();
      ctx.moveTo(tx, nose.y + L * 0.012);
      ctx.lineTo(tx - L * 0.008, nose.y + L * 0.035);
      ctx.lineTo(tx - L * 0.016, nose.y + L * 0.012);
      ctx.fill();
    }
    // Eye and gills.
    ctx.fillStyle = `rgba(5, 15, 35, ${alpha})`;
    ctx.beginPath();
    ctx.arc(nose.x - L * 0.12, nose.y - L * 0.045, L * 0.016, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(20, 60, 140, ${0.8 * alpha})`;
    for (let i = 0; i < 3; i++) {
      const q = body(0.24 + i * 0.03, 0);
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - L * 0.06);
      ctx.lineTo(q.x - L * 0.01, q.y + L * 0.04);
      ctx.stroke();
    }
    // Light rippling along the water body.
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = `rgba(220, 245, 255, ${0.5 * alpha})`;
    ctx.lineWidth = Math.max(1, L * 0.01);
    for (let i = 0; i < 3; i++) {
      const u0 = ((t / 600 + i / 3) % 1) * 0.7 + 0.1;
      const a = body(u0, -0.4), b = body(u0 + 0.12, -0.3);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectile(shape, x, y, size, angle, alpha, t, facing = 1) {
    const pal = state.pal;
    if (shape === "shark" && state.p.splash) {
      drawWaterShark(x, y, size, angle, alpha, t, facing);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (shape === "needle" || shape === "spear") {
      const len = size * (shape === "spear" ? 2.6 : 2), wid = size * (shape === "spear" ? 0.12 : 0.05);
      ctx.fillStyle = rgba(pal.core, alpha);
      ctx.beginPath();
      ctx.moveTo(len / 2, 0);
      ctx.lineTo(-len / 2, -wid);
      ctx.lineTo(-len / 2, wid);
      ctx.closePath();
      ctx.fill();
    } else if (shape === "blade") {
      ctx.fillStyle = rgba(pal.core, 0.7 * alpha);
      ctx.beginPath();
      ctx.arc(0, 0, size, -1.3, 1.3);
      ctx.arc(-size * 0.35, 0, size * 0.8, 1.1, -1.1, true);
      ctx.closePath();
      ctx.fill();
    } else if (shape === "bubble") {
      ctx.strokeStyle = rgba(pal.body, 0.9 * alpha);
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.fillStyle = rgba(pal.core, 0.12 * alpha);
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba([255, 255, 255], 0.8 * alpha);
      ctx.beginPath();
      ctx.ellipse(-size * 0.35, -size * 0.4, size * 0.22, size * 0.12, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === "rock") {
      ctx.fillStyle = rgba(pal.body, alpha);
      ctx.strokeStyle = rgba(pal.edge, alpha);
      ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = size * (0.75 + ((i * 37) % 10) / 30);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (SHAPES[shape]) {
      const outline = SHAPES[shape].map(([px, py]) => ({ x: px * size * 2, y: py * size * 2 }));
      const electric = state.p.palette === "lightning" || state.p.palette === "blackLightning" || state.p.palette === "purple";
      if (electric) {
        // A creature drawn in crackling lightning.
        ctx.strokeStyle = rgba(pal.core, alpha);
        ctx.lineWidth = Math.max(1.5, size * 0.03);
        const jag = [];
        for (let i = 1; i < outline.length; i++) jag.push(...boltPath(outline[i - 1], outline[i], size * 0.06, 2));
        strokePts(ctx, jag);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = rgba(pal.body, 0.25 * alpha);
        ctx.beginPath();
        outline.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.fill();
      } else {
        const g = ctx.createLinearGradient(0, -size, 0, size);
        g.addColorStop(0, rgba(pal.core, 0.9 * alpha));
        g.addColorStop(1, rgba(pal.edge, 0.9 * alpha));
        ctx.fillStyle = g;
        ctx.beginPath();
        outline.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba(pal.core, 0.7 * alpha);
        ctx.lineWidth = Math.max(1, size * 0.03);
        ctx.stroke();
      }
    } else {
      const r = size;
      ctx.globalCompositeOperation = pal.glow ? "lighter" : "source-over";
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite(pal), -r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
    }
    ctx.restore();
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.parts = [];
      state.items = [];
      onEnd();
      return;
    }
    updateMouth(now);
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    const fade = clamp01((state.until - now) / 600);
    if (state.p.tint) tint(state.p.tint * fade);
    DRAW[state.kind]?.(t, dt, fade, now);
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
