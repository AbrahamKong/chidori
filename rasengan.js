// 螺旋丸 (Rasengan) and its variants: spinning spheres of chakra held in the
// hands.
//
// A ball is a translucent sphere with a bright rim. Inside it, swirl strokes
// race around on orbits tilted at different angles, which reads as a 3D ball
// spinning in every direction; a few wind rings orbit just outside. Each ball
// is drawn twice: crisp, and onto an offscreen layer that is blurred back on
// as bloom. Variants change the size, the colors, add orbiting moons or
// shuriken blades, or put a ball in each shadow clone's hand.

const DURATION_MS = 10000;
const SWIRLS = 34;
const RINGS = 3;
const MOONS = 3;
const BLADES = 4;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;
// Stroke widths grow with the ball, but only up to a point, so a huge ball
// still has fine swirls.
const strokeScale = (R) => Math.min(R, 70) / 50;

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

// Body gradient stops (inside to rim), then swirl, bloom, haze, scene light
// and shuriken blade colors.
const BLUE = {
  body: [[240, 250, 255, 0.95], [150, 205, 255, 0.75], [60, 130, 240, 0.55], [170, 220, 255, 0.8]],
  swirl: [225, 242, 255],
  glow: [110, 180, 255],
  haze: [170, 215, 255],
  ambient: [70, 150, 255],
  blade: [225, 245, 255],
};

// Tailed Beast Ball: a black-purple core with a burning orange rim.
const DARK = {
  body: [[8, 4, 16, 0.98], [40, 12, 60, 0.96], [90, 25, 55, 0.92], [255, 140, 50, 0.9]],
  swirl: [255, 165, 85],
  glow: [255, 120, 40],
  haze: [255, 140, 60],
  ambient: [255, 100, 30],
  blade: [255, 150, 70],
};

function rainbowPalette(t) {
  const h = t * 80;
  return {
    body: [[255, 255, 255, 0.8], [...hslToRgb(h, 1, 0.6), 0.7], [...hslToRgb(h + 120, 1, 0.5), 0.6], [...hslToRgb(h + 240, 1, 0.6), 0.85]],
    swirl: null,
    glow: hslToRgb(h + 60, 1, 0.65),
    haze: hslToRgb(h, 1, 0.8),
    ambient: hslToRgb(h, 1, 0.6),
    blade: [255, 255, 255],
  };
}

// size: ball radius in palm sizes. twoHands: sit between both hands when both
// are visible. clones: also put a ball in every shadow clone's hand.
export const VARIANTS = {
  rasengan: { size: 0.85, palette: BLUE },
  big: { size: 2.6, palette: BLUE, twoHands: true },
  barrage: { size: 0.85, palette: BLUE, clones: true },
  planetary: { size: 1.3, palette: BLUE, twoHands: true, moons: true },
  shuriken: { size: 0.8, palette: BLUE, shuriken: true },
  tailed: { size: 0.9, palette: DARK, shuriken: true },
  rainbow: { size: 0.95, palette: BLUE, rainbow: true },
};

function randomOrbits(count, minR, maxR) {
  return Array.from({ length: count }, () => ({
    r: minR + Math.random() * (maxR - minR),
    tilt: Math.random() * Math.PI,
    squash: 0.25 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    speed: (8 + Math.random() * 10) * (Math.random() < 0.5 ? -1 : 1),
    span: 0.7 + Math.random() * 1.3,
    width: 0.6 + Math.random() * 1.2,
  }));
}

// Stroke part of an orbit: an ellipse of radius r squashed vertically and
// rotated by its tilt, from angle a0 over span radians.
function strokeOrbit(c, o, R, a0, span) {
  c.save();
  c.rotate(o.tilt);
  c.scale(1, o.squash);
  c.beginPath();
  c.arc(0, 0, o.r * R, a0, a0 + span);
  c.restore();
  c.stroke();
}

export function createRasengan({ canvas, ctx, getHands, getCloneTransforms, onEnd }) {
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const state = {
    active: false,
    variant: VARIANTS.rasengan,
    startedAt: 0,
    until: 0,
    hasAnchor: false,
    x: 0,
    y: 0,
    size: 60,
    swirls: [],
    rings: [],
  };

  function activate(name = "rasengan") {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      variant: VARIANTS[name] || VARIANTS.rasengan,
      startedAt: now,
      until: now + DURATION_MS,
      swirls: randomOrbits(SWIRLS, 0.25, 0.98),
      rings: randomOrbits(RINGS, 1.12, 1.3),
    });
  }

  const toPx = (p) => ({ x: p.x * canvas.width, y: p.y * canvas.height });

  function palmOf(hand) {
    const wrist = toPx(hand[0]), knuckle = toPx(hand[9]);
    const palm = [0, 5, 9, 13, 17].map((i) => toPx(hand[i]));
    const cx = palm.reduce((s, p) => s + p.x, 0) / palm.length;
    const cy = palm.reduce((s, p) => s + p.y, 0) / palm.length;
    const size = Math.max(
      Math.hypot(wrist.x - knuckle.x, wrist.y - knuckle.y),
      Math.hypot(palm[1].x - palm[4].x, palm[1].y - palm[4].y),
    );
    // Lift the ball off the palm along the wrist-to-knuckle direction.
    const len = Math.hypot(knuckle.x - wrist.x, knuckle.y - wrist.y) || 1;
    return {
      x: cx + ((knuckle.x - wrist.x) / len) * size * 0.35,
      y: cy + ((knuckle.y - wrist.y) / len) * size * 0.35,
      size,
    };
  }

  // One-handed balls sit on the signer's right hand (the right side of the
  // mirrored view); two-handed ones sit between the hands.
  function updateAnchor() {
    const hands = getHands();
    if (!hands.length) return;
    let target;
    if (state.variant.twoHands && hands.length >= 2) {
      const [a, b] = hands.slice(0, 2).map(palmOf);
      target = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: (a.size + b.size) / 2 };
    } else {
      target = palmOf(hands.reduce((best, h) => (h[0].x > best[0].x ? h : best)));
    }
    if (state.hasAnchor) {
      state.x += (target.x - state.x) * 0.45;
      state.y += (target.y - state.y) * 0.45;
      state.size += (target.size - state.size) * 0.25;
    } else {
      Object.assign(state, { ...target, hasAnchor: true });
    }
  }

  function swirlColor(pal, i, t) {
    return pal.swirl || hslToRgb(i * (360 / SWIRLS) + t * 200, 1, 0.58);
  }

  function drawSwirls(c, R, t, alpha, widthScale, pal, useGlow) {
    c.lineCap = "round";
    state.swirls.forEach((o, i) => {
      c.strokeStyle = rgba(useGlow ? pal.glow : swirlColor(pal, i, t), 1);
      c.globalAlpha = alpha * (0.45 + 0.55 * (1 - o.r));
      c.lineWidth = o.width * widthScale;
      strokeOrbit(c, o, R, o.phase + t * o.speed, o.span);
    });
    c.strokeStyle = rgba(useGlow ? pal.glow : pal.blade, 1);
    for (const o of state.rings) {
      c.globalAlpha = alpha * 0.7;
      c.lineWidth = 1.2 * widthScale;
      strokeOrbit(c, o, R, o.phase + t * o.speed * 0.6, Math.PI * 1.4);
    }
    c.globalAlpha = 1;
  }

  // Rasenshuriken blades: curved wedges spinning fast in a slightly tilted
  // plane, with a faint ring where their tips blur together.
  function drawBlades(c, R, t, alpha, color) {
    c.save();
    c.rotate(-0.25);
    c.scale(1, 0.55);
    const spin = t * 14;
    for (let i = 0; i < BLADES; i++) {
      const a = spin + (i * Math.PI * 2) / BLADES;
      const p = (ang, r) => [Math.cos(ang) * r, Math.sin(ang) * r];
      c.beginPath();
      c.moveTo(...p(a - 0.25, R * 0.9));
      c.quadraticCurveTo(...p(a + 0.1, R * 2.2), ...p(a + 0.45, R * 3.3));
      c.quadraticCurveTo(...p(a + 0.05, R * 1.9), ...p(a + 0.3, R * 0.9));
      c.closePath();
      c.fillStyle = rgba(color, 0.55 * alpha);
      c.fill();
    }
    c.lineWidth = R * 0.08;
    c.strokeStyle = rgba(color, 0.25 * alpha);
    c.beginPath();
    c.arc(0, 0, R * 3.2, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  function drawBody(c, R, alpha, pal) {
    const body = c.createRadialGradient(0, 0, 0, 0, 0, R);
    const [s0, s1, s2, s3] = pal.body;
    body.addColorStop(0, rgba(s0, s0[3] * alpha));
    body.addColorStop(0.35, rgba(s1, s1[3] * alpha));
    body.addColorStop(0.85, rgba(s2, s2[3] * alpha));
    body.addColorStop(0.97, rgba(s3, s3[3] * alpha));
    body.addColorStop(1, rgba(s3, 0));
    c.fillStyle = body;
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.fill();
  }

  // Every ball to draw this frame, back to front: { x, y, R, alpha }.
  function ballsFor(t, R, fade) {
    const { x, y } = state;
    const balls = [{ x, y, R, alpha: fade, z: 0 }];
    if (state.variant.moons) {
      for (let i = 0; i < MOONS; i++) {
        const a = t * 2.6 + (i * Math.PI * 2) / MOONS;
        // Orbit on a tilted ellipse; z tells whether a moon is behind the ball.
        const ox = Math.cos(a) * R * 2.1, oy = Math.sin(a) * R * 0.7;
        balls.push({ x: x + ox * 0.97 - oy * 0.26, y: y + ox * 0.26 + oy * 0.97, R: R * 0.38, alpha: fade, z: Math.sin(a) });
      }
    }
    if (state.variant.clones && getCloneTransforms) {
      for (const tr of getCloneTransforms()) {
        if (tr.alpha > 0) balls.push({ x: tr.ox + x * tr.s, y: tr.oy + y * tr.s, R: R * tr.s, alpha: fade * tr.alpha, z: -1 });
      }
    }
    return balls.sort((a, b) => a.z - b.z);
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

    const v = state.variant;
    const pal = v.rainbow ? rainbowPalette((now - state.startedAt) / 1000) : v.palette;
    const W = canvas.width, H = canvas.height;
    const t = (now - state.startedAt) / 1000;
    // The ball spins up from a point over the first half second.
    const grow = clamp01(t / (v.size > 2 ? 0.9 : 0.5));
    const fade = clamp01((state.until - now) / 500);
    const R = Math.max(state.size, 20) * v.size * (0.15 + 0.85 * grow) * (0.97 + Math.random() * 0.06);
    const balls = ballsFor(t, R, fade);

    // Light on the scene around the main ball.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const reach = R * (v.shuriken ? 9 : 5);
    const ambient = ctx.createRadialGradient(state.x, state.y, 0, state.x, state.y, reach);
    ambient.addColorStop(0, rgba(pal.ambient, 0.3 * fade));
    ambient.addColorStop(1, rgba(pal.ambient, 0));
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // Bloom layer at half resolution.
    const gw = Math.ceil(W / 2), gh = Math.ceil(H / 2);
    if (glow.width !== gw || glow.height !== gh) {
      glow.width = gw;
      glow.height = gh;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, gw, gh);
    gctx.globalCompositeOperation = "lighter";
    for (const b of balls) {
      const scale = strokeScale(b.R);
      gctx.setTransform(0.5, 0, 0, 0.5, b.x * 0.5, b.y * 0.5);
      const haze = gctx.createRadialGradient(0, 0, 0, 0, 0, b.R * 1.3);
      haze.addColorStop(0, rgba(pal.haze, b.alpha));
      haze.addColorStop(1, rgba(pal.glow, 0));
      gctx.fillStyle = haze;
      gctx.beginPath();
      gctx.arc(0, 0, b.R * 1.3, 0, Math.PI * 2);
      gctx.fill();
      drawSwirls(gctx, b.R, t, b.alpha, 4 * scale, pal, true);
      if (v.shuriken && b.z === 0) drawBlades(gctx, b.R, t, b.alpha, pal.glow);
    }

    const mainScale = strokeScale(R);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (supportsFilter) {
      ctx.filter = `blur(${8 * mainScale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = `blur(${24 * mainScale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = "none";
    } else {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // The balls themselves, back to front.
    for (const b of balls) {
      ctx.save();
      ctx.translate(b.x, b.y);
      drawBody(ctx, b.R, b.alpha, pal);
      ctx.globalCompositeOperation = "lighter";
      drawSwirls(ctx, b.R, t, 0.9 * b.alpha, 1.6 * strokeScale(b.R), pal, false);
      if (v.shuriken && b.z === 0) drawBlades(ctx, b.R, t, b.alpha, pal.blade);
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
