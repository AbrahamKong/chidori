// 千鳥 (Chidori): a ball of lightning held in the signer's right hand.
//
// What makes it read as real lightning rather than lines:
// - Bolts live for a few frames instead of being redrawn every frame, so each
//   one flashes, crawls a little, and dies.
// - Everything is drawn twice: crisp white cores, plus a blurred blue bloom
//   from an offscreen layer, the way a bright light glows in a camera.
// - Brightness flickers, the scene is lit blue around the hand, and longer
//   arcs jump to the fingertips.

const DURATION_MS = 10000;
const CRACKLE_BOLTS = 14;
const FINGERTIPS = [4, 8, 12, 16, 20];

// Bolt, sheath and glow colors: classic blue, 黑斑差's black lightning, and
// 紫電's purple.
const COLORS = {
  blue: { glow: [90, 160, 255], sheath: [170, 210, 255], core: [255, 255, 255], ambient: [80, 140, 255], heart: [225, 240, 255] },
  black: { glow: [60, 50, 110], sheath: [40, 35, 60], core: [215, 215, 235], ambient: [40, 30, 80], heart: [120, 110, 150] },
  purple: { glow: [170, 90, 255], sheath: [215, 170, 255], core: [255, 245, 255], ambient: [150, 80, 255], heart: [240, 220, 255] },
};
const rgb = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;

// Midpoint displacement: split each segment and push its midpoint sideways,
// halving the push each pass.
export function boltPath(a, b, roughness, passes = 5) {
  let pts = [a, b];
  let offset = roughness;
  for (let pass = 0; pass < passes; pass++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const n = (Math.random() * 2 - 1) * offset;
      next.push({ x: (p.x + q.x) / 2 - (dy / len) * n, y: (p.y + q.y) / 2 + (dx / len) * n }, q);
    }
    pts = next;
    offset /= 2;
  }
  return pts;
}

// A bolt with a few thinner branches. Points are relative to the hand so the
// bolt moves with it.
function makeBolt(a, b, { width, life, branches = true }) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const main = boltPath(a, b, dist * 0.28);
  const segs = [{ pts: main, w: width }];
  if (branches) {
    const count = Math.floor(Math.random() * 3);
    const dir = Math.atan2(b.y - a.y, b.x - a.x);
    for (let i = 0; i < count; i++) {
      const from = main[Math.floor(main.length * (0.2 + Math.random() * 0.6))];
      const ang = dir + (Math.random() - 0.5) * 1.8;
      const len = dist * (0.25 + Math.random() * 0.3);
      const to = { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len };
      segs.push({ pts: boltPath(from, to, len * 0.3, 4), w: width * 0.5 });
    }
  }
  return { segs, born: performance.now(), life };
}

function strokeSegs(c, segs, widthScale, style) {
  c.strokeStyle = style;
  for (const seg of segs) {
    c.lineWidth = seg.w * widthScale;
    c.beginPath();
    c.moveTo(seg.pts[0].x, seg.pts[0].y);
    for (let i = 1; i < seg.pts.length; i++) c.lineTo(seg.pts[i].x, seg.pts[i].y);
    c.stroke();
  }
}

export function createChidori({ canvas, ctx, getHands, onEnd }) {
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const state = {
    active: false,
    startedAt: 0,
    until: 0,
    hasAnchor: false,
    x: 0,
    y: 0,
    size: 60,
    tips: [],
    bolts: [],
    sparks: [],
    last: null,
  };

  // Options: color (blue, black, purple) and spear (long bolts thrusting
  // out from the hand, for 千鳥銳槍 and the like).
  function activate({ color = "blue", spear = false } = {}) {
    const now = performance.now();
    Object.assign(state, {
      active: true, startedAt: now, until: now + DURATION_MS, hasAnchor: false, bolts: [], sparks: [], last: null,
      colors: COLORS[color] || COLORS.blue, spear,
    });
  }

  const toPx = (p) => ({ x: p.x * canvas.width, y: p.y * canvas.height });

  // The signer's right hand shows up on the right side of the mirrored view.
  function updateAnchor() {
    const hands = getHands();
    if (!hands.length) {
      // No hand in view (say, a demo button): after a moment, hold the effect
      // at the lower right of the frame so it still shows.
      if (!state.hasAnchor && performance.now() - state.startedAt > 300) {
        Object.assign(state, { x: canvas.width * 0.62, y: canvas.height * 0.62, size: canvas.height * 0.13, hasAnchor: true });
      }
      return;
    }
    const hand = hands.reduce((best, h) => (h[0].x > best[0].x ? h : best));
    const palm = [0, 5, 9, 13, 17].map((i) => toPx(hand[i]));
    const x = palm.reduce((s, p) => s + p.x, 0) / palm.length;
    const y = palm.reduce((s, p) => s + p.y, 0) / palm.length;
    // Palm size: the larger of wrist-to-middle-knuckle and across the
    // knuckles, so it holds up when the hand turns sideways.
    const size = Math.max(
      Math.hypot(palm[0].x - palm[2].x, palm[0].y - palm[2].y),
      Math.hypot(palm[1].x - palm[4].x, palm[1].y - palm[4].y),
    );
    if (state.hasAnchor) {
      state.x += (x - state.x) * 0.5;
      state.y += (y - state.y) * 0.5;
      state.size += (size - state.size) * 0.3;
    } else {
      Object.assign(state, { x, y, size, hasAnchor: true });
    }
    state.tips = FINGERTIPS.map((i) => toPx(hand[i]));
  }

  function spawnBolts(now, s) {
    state.bolts = state.bolts.filter((b) => now - b.born < b.life);
    const crackles = state.bolts.filter((b) => b.kind === "crackle").length;
    for (let i = crackles; i < CRACKLE_BOLTS; i++) {
      const ang = Math.random() * Math.PI * 2;
      const len = s * (0.75 + Math.random() * 1.1);
      const bolt = makeBolt({ x: 0, y: 0 }, { x: Math.cos(ang) * len, y: Math.sin(ang) * len },
        { width: 1, life: 40 + Math.random() * 90 });
      bolt.kind = "crackle";
      state.bolts.push(bolt);
    }
    // Arcs that jump out to the fingertips, now and then.
    if (state.tips.length && Math.random() < 0.25) {
      const tip = state.tips[Math.floor(Math.random() * state.tips.length)];
      const bolt = makeBolt({ x: 0, y: 0 }, { x: tip.x - state.x, y: tip.y - state.y },
        { width: 1.2, life: 60 + Math.random() * 80 });
      bolt.kind = "reach";
      state.bolts.push(bolt);
    }
    // A spear: long bolts thrust up and out from the hand.
    if (state.spear && Math.random() < 0.5) {
      const ang = -Math.PI / 2 + 0.5 + (Math.random() - 0.5) * 0.2;
      const len = s * (5 + Math.random() * 2);
      const bolt = makeBolt({ x: 0, y: 0 }, { x: Math.cos(ang) * len, y: Math.sin(ang) * len }, { width: 1.8, life: 90, branches: false });
      bolt.kind = "reach";
      state.bolts.push(bolt);
    }
    // An occasional long discharge into the air.
    if (Math.random() < 0.06) {
      const ang = Math.random() * Math.PI * 2;
      const len = s * (2.4 + Math.random() * 1.4);
      const bolt = makeBolt({ x: 0, y: 0 }, { x: Math.cos(ang) * len, y: Math.sin(ang) * len },
        { width: 1.5, life: 70 + Math.random() * 60 });
      bolt.kind = "reach";
      state.bolts.push(bolt);
    }
    // Lightning dragged behind a fast-moving hand.
    if (state.last) {
      const dx = state.x - state.last.x, dy = state.y - state.last.y;
      if (Math.hypot(dx, dy) > s * 0.3) {
        const bolt = makeBolt({ x: -dx * 1.5, y: -dy * 1.5 }, { x: 0, y: 0 }, { width: 1.1, life: 120, branches: false });
        bolt.kind = "trail";
        state.bolts.push(bolt);
      }
    }
    state.last = { x: state.x, y: state.y };
  }

  // Interior points wander a little every frame so live bolts crawl.
  function crawl(scale) {
    for (const b of state.bolts) {
      for (const seg of b.segs) {
        for (let i = 1; i < seg.pts.length - 1; i++) {
          seg.pts[i].x += (Math.random() - 0.5) * 1.6 * scale;
          seg.pts[i].y += (Math.random() - 0.5) * 1.6 * scale;
        }
      }
    }
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      onEnd();
      return;
    }
    updateAnchor();
    if (!state.hasAnchor) return;

    const W = canvas.width, H = canvas.height;
    const s = Math.max(state.size, 20);
    const scale = s / 60;
    const fade = Math.max(0, Math.min(1, (state.until - now) / 600, (now - state.startedAt) / 150));
    const flicker = (0.75 + Math.random() * 0.4) * fade;
    const { x, y } = state;

    spawnBolts(now, s);
    crawl(scale);

    // Dim the room and light it blue around the hand.
    ctx.save();
    ctx.fillStyle = `rgba(0, 6, 20, ${0.32 * fade})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const ambient = ctx.createRadialGradient(x, y, 0, x, y, s * 5);
    ambient.addColorStop(0, rgb(state.colors.ambient, 0.35 * flicker));
    ambient.addColorStop(1, rgb(state.colors.ambient, 0));
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, W, H);
    if (Math.random() < 0.03) {
      ctx.fillStyle = `rgba(170, 205, 255, ${0.1 * fade})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    // Bloom layer at half resolution.
    const gw = Math.ceil(W / 2), gh = Math.ceil(H / 2);
    if (glow.width !== gw || glow.height !== gh) {
      glow.width = gw;
      glow.height = gh;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, gw, gh);
    gctx.setTransform(0.5, 0, 0, 0.5, x * 0.5, y * 0.5);
    gctx.globalCompositeOperation = "lighter";
    gctx.lineCap = gctx.lineJoin = "round";
    for (const b of state.bolts) {
      const age = (now - b.born) / b.life;
      gctx.globalAlpha = Math.max(0, 1 - age * age) * flicker;
      strokeSegs(gctx, b.segs, 5 * scale, rgb(state.colors.glow));
    }
    gctx.globalAlpha = flicker;
    const coreGlow = gctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.2);
    coreGlow.addColorStop(0, rgb(state.colors.heart));
    coreGlow.addColorStop(1, rgb(state.colors.glow, 0));
    gctx.fillStyle = coreGlow;
    gctx.beginPath();
    gctx.arc(0, 0, s * 1.2, 0, Math.PI * 2);
    gctx.fill();
    gctx.globalAlpha = 1;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (supportsFilter) {
      ctx.filter = `blur(${6 * scale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = `blur(${22 * scale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = "none";
    } else {
      ctx.globalAlpha = 0.7;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // Crisp bolts on top: a pale sheath around a white-hot core. A dark
    // sheath (black lightning) is painted on rather than added as light.
    ctx.translate(x, y);
    ctx.lineCap = ctx.lineJoin = "round";
    const darkSheath = state.colors === COLORS.black;
    for (const b of state.bolts) {
      const age = (now - b.born) / b.life;
      const a = Math.max(0, 1 - age * age) * flicker;
      ctx.globalAlpha = a * (darkSheath ? 0.9 : 0.6);
      ctx.globalCompositeOperation = darkSheath ? "source-over" : "lighter";
      strokeSegs(ctx, b.segs, (darkSheath ? 3 : 2) * scale, rgb(state.colors.sheath));
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a;
      strokeSegs(ctx, b.segs, 0.9 * scale, rgb(state.colors.core));
    }

    // White-hot core about as wide as the palm.
    ctx.globalAlpha = 1;
    const r = s * 0.5 * (0.95 + Math.random() * 0.1);
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    core.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
    core.addColorStop(0.6, rgb(state.colors.heart, 0.9 * fade));
    core.addColorStop(1, rgb(state.colors.glow, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Sparks thrown off the core.
    for (let i = 0; i < 3; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = s * (0.06 + Math.random() * 0.12);
      state.sparks.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 1 });
    }
    ctx.lineWidth = 0.9 * scale;
    for (const p of state.sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += s * 0.004;
      p.life -= 0.07;
      ctx.strokeStyle = `rgba(210, 235, 255, ${Math.max(0, p.life) * fade})`;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 1.5, p.y - p.vy * 1.5);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    state.sparks = state.sparks.filter((p) => p.life > 0);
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
