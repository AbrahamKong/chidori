// 螺旋丸 (Rasengan) and its variants: spinning spheres of chakra held in the
// hands, which can be thrown.
//
// A ball is a translucent sphere with a bright rim. Inside it, swirl strokes
// race around on orbits tilted at different angles, which reads as a 3D ball
// spinning in every direction; a few wind rings orbit just outside. Each ball
// is drawn twice: crisp, and onto an offscreen layer that is blurred back on
// as bloom. Variants change the size and colors, add orbiting moons, shuriken
// blades, Shukaku's markings and black orbs, a black vortex burning in black
// fire, put a ball in each shadow clone's hand, or hold nine shuriken at once.
//
// Swinging the hand fast or pushing it toward the camera throws the ball: it
// leaves the hand, flies on, and bursts.

const DURATION_MS = 10000;
const SWIRLS = 34;
const SMALL_SWIRLS = 14;
const RINGS = 3;
const MOONS = 3;
const BLADES = 4;
const MARKINGS = 36;
const ORBS = 5;
// Scorch Release fire turns steadily around the vortex, clockwise, and every
// flame lives briefly; this many are born per second.
const FLAME_SPIN = 2.4;
const FIRE_RATE = 520;
const MAX_FIRE = 1200;

// Throwing: needs the ball fully formed, then a hand moving faster than this
// many palm sizes per second, or growing this much (moving toward the camera)
// within the look-back window.
const THROW_READY_S = 0.8;
const THROW_SPEED = 7;
const THROW_PUSH = 1.35;
const THROW_WINDOW_MS = 160;
const FLIGHT_S = 0.75;
const BURST_S = 0.9;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;
// Stroke widths grow with the ball, but only up to a point, so a huge ball
// still has fine swirls.
const strokeScale = (R) => Math.min(R, 70) / 50;
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

// A palette built around one color: body gradient stops (inside to rim), then
// swirl, bloom, haze, scene light and shuriken blade colors.
function paletteFrom(base) {
  const light = mix(base, [255, 255, 255], 0.6);
  return {
    body: [[...mix(base, [255, 255, 255], 0.85), 0.95], [...light, 0.75], [...mix(base, [0, 0, 0], 0.2), 0.55], [...light, 0.8]],
    swirl: mix(base, [255, 255, 255], 0.75),
    glow: base,
    haze: light,
    ambient: base,
    blade: mix(base, [255, 255, 255], 0.8),
  };
}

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

// Magnet Release (Shukaku's chakra): a solid white ball carrying Shukaku's
// black markings, with a soft warm glow.
const MAGNET = {
  body: [[255, 252, 245, 1], [245, 238, 225, 1], [215, 205, 185, 1], [150, 140, 125, 1]],
  swirl: [255, 250, 235],
  glow: [255, 235, 200],
  haze: [255, 245, 225],
  ambient: [255, 225, 170],
  blade: [255, 250, 240],
};

// Scorch Release: a dark purple Rasengan inside a ring of Kagutsuchi's black
// fire.
const SCORCH = {
  body: [[20, 8, 30, 0.97], [60, 20, 90, 0.95], [120, 60, 200, 0.85], [200, 170, 255, 0.9]],
  swirl: [200, 175, 255],
  glow: [140, 80, 255],
  haze: [170, 130, 255],
  ambient: [120, 70, 230],
  blade: [215, 235, 255],
};

// One color per tailed beast, one to nine.
const TAILED_BEASTS = [
  [230, 190, 110], // 守鶴 sand
  [80, 140, 255], // 又旅 blue flame
  [90, 220, 210], // 磯撫 water
  [255, 80, 30], // 孫悟空 lava
  [255, 215, 230], // 穆王 steam
  [190, 255, 120], // 犀犬 bubbles
  [60, 220, 90], // 重明 scales
  [150, 90, 220], // 牛鬼 ink
  [255, 150, 40], // 九喇嘛 fox
].map(paletteFrom);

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
// bladeSize: shuriken blade reach in ball radii. autoThrow: seconds before
// the jutsu throws itself.
export const VARIANTS = {
  rasengan: { size: 0.85, palette: BLUE },
  big: { size: 2.6, palette: BLUE, twoHands: true },
  barrage: { size: 0.85, palette: BLUE, clones: true },
  planetary: { size: 1.3, palette: BLUE, twoHands: true, moons: true },
  shuriken: { size: 0.8, palette: BLUE, shuriken: true, bladeSize: 5.3 },
  tailed: { size: 0.9, palette: DARK, shuriken: true, bladeSize: 4.6 },
  rainbow: { size: 0.95, palette: BLUE, rainbow: true },
  magnet: { size: 1, palette: MAGNET, markings: true, orbs: true, swirlCount: 6 },
  scorch: { size: 1.1, palette: SCORCH, twoHands: true, blackFire: true, autoThrow: 2.6 },
  nineTails: { size: 0.55, palette: BLUE, twoHands: true, nine: true, shuriken: true, bladeSize: 3.4, autoThrow: 3 },
  // From the Wikipedia list. rings: [count, min radius, max radius] of the
  // orbiting wind rings; moonCount/moonPal/moonSize/moonDist shape the moons.
  wind: { size: 0.9, palette: paletteFrom([140, 225, 255]), shuriken: true, bladeSize: 2.2 },
  tornado: { size: 1, palette: BLUE, rings: [9, 1.3, 2.5] },
  taiji: { size: 1.1, palette: paletteFrom([235, 245, 255]), twoHands: true, moons: true, moonCount: 1, moonPal: DARK, moonSize: 0.75, moonDist: 1.25 },
  miniShuriken: { size: 0.42, palette: BLUE, shuriken: true, bladeSize: 4.4, onFingertip: true },
  lava: { size: 0.85, palette: paletteFrom([255, 120, 30]), shuriken: true, bladeSize: 5 },
  sageBig: { size: 2.6, palette: paletteFrom([120, 200, 255]), twoHands: true, rings: [5, 1.1, 1.5] },
  ranmaru: { size: 0.8, palette: BLUE, moons: true, moonCount: 6, moonSize: 0.32, moonDist: 1.9 },
  suction: { size: 1.2, palette: BLUE, rings: [12, 1.4, 2.8] },
  fireRasengan: { size: 0.95, palette: paletteFrom([255, 130, 40]) },
  invisible: { size: 0.45, palette: BLUE, invisible: true, onFingertip: true },
  oodama: { size: 1.7, palette: BLUE },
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

// Soft, irregular blobs (a few offset soft circles) for particle fire, so
// flames have ragged edges instead of looking like dots or cut-out shapes.
function wispSprite(inner, outer, seed) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  let r = seed;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) {
    const x = 32 + (rand() - 0.5) * 22, y = 32 + (rand() - 0.5) * 22, rad = 12 + rand() * 18;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.5, outer);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return c;
}

// Kagutsuchi's black fire: near-black bodies, plus a purple-red glow version
// that goes into the bloom so the flames' edges smoulder.
const BLACK_FIRE = [1, 2, 3, 4].map((n) => wispSprite("rgba(0, 0, 0, 0.9)", "rgba(22, 6, 30, 0.5)", n * 7919));
const BLACK_FIRE_GLOW = [1, 2, 3, 4].map((n) => wispSprite("rgba(120, 45, 190, 0.5)", "rgba(140, 30, 60, 0.18)", n * 104729));

export function createRasengan({ canvas, ctx, getHands, getCloneTransforms, onEnd }) {
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const fireLayer = document.createElement("canvas");
  const fctx = fireLayer.getContext("2d");
  const state = {
    active: false,
    variant: VARIANTS.rasengan,
    startedAt: 0,
    until: 0,
    hasAnchor: false,
    x: 0,
    y: 0,
    size: 60,
    history: [],
    swirls: [],
    rings: [],
    markings: [],
    orbs: [],
    lastAt: 0,
    flames: [],
    thrown: null,
  };

  function activate(name = "rasengan") {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      variant: VARIANTS[name] || VARIANTS.rasengan,
      startedAt: now,
      until: now + DURATION_MS,
      hasAnchor: false,
      history: [],
      swirls: randomOrbits(SWIRLS, 0.25, 0.98),
      rings: randomOrbits(...((VARIANTS[name] || VARIANTS.rasengan).rings || [RINGS, 1.12, 1.3])),
      // Spread evenly over the sphere (a Fibonacci lattice) so the pattern
      // covers the whole ball instead of clumping.
      markings: Array.from({ length: MARKINGS }, (_, i) => ({
        lat: Math.asin(1 - (2 * (i + 0.5)) / MARKINGS),
        lon: i * 2.39996 + Math.random() * 0.3,
        size: 0.17 + Math.random() * 0.1,
        turn: Math.random() * Math.PI * 2,
      })),
      orbs: Array.from({ length: ORBS }, (_, i) => ({
        r: 1.7 + Math.random() * 0.9,
        phase: (i / ORBS) * Math.PI * 2 + Math.random() * 0.5,
        speed: 0.4 + Math.random() * 0.4,
        size: 0.26 + Math.random() * 0.14,
      })),
      flames: [],
      lastAt: now,
      thrown: null,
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
  function updateAnchor(now) {
    const hands = getHands();
    if (!hands.length) {
      // No hand in view (say, a demo button): after a moment, hold the effect
      // at the lower right of the frame so it still shows.
      if (!state.hasAnchor && performance.now() - state.startedAt > 300) {
        Object.assign(state, { x: canvas.width * 0.62, y: canvas.height * 0.62, size: canvas.height * 0.13, hasAnchor: true });
      }
      return;
    }
    let target;
    if (state.variant.twoHands && hands.length >= 2) {
      const [a, b] = hands.slice(0, 2).map(palmOf);
      target = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: (a.size + b.size) / 2 };
    } else {
      const hand = hands.reduce((best, h) => (h[0].x > best[0].x ? h : best));
      target = palmOf(hand);
      if (state.variant.onFingertip) {
        // Floating about 1.5 cm past the index fingertip, along the finger.
        // A palm (wrist to middle knuckle) is about 9 cm, so 1.5 cm is a sixth
        // of it; the ball's own radius is added so the gap is to its edge.
        const tip = toPx(hand[8]), joint = toPx(hand[6]);
        const len = Math.hypot(tip.x - joint.x, tip.y - joint.y) || 1;
        const lift = target.size * (1 / 6 + state.variant.size);
        target = { x: tip.x + ((tip.x - joint.x) / len) * lift, y: tip.y + ((tip.y - joint.y) / len) * lift, size: target.size };
      }
    }
    if (state.hasAnchor) {
      state.x += (target.x - state.x) * 0.45;
      state.y += (target.y - state.y) * 0.45;
      state.size += (target.size - state.size) * 0.25;
    } else {
      Object.assign(state, { ...target, hasAnchor: true });
    }
    state.history.push({ x: target.x, y: target.y, size: target.size, at: now });
    state.history = state.history.filter((h) => now - h.at <= THROW_WINDOW_MS);
  }

  // A fast swing throws the ball that way; a push toward the camera throws it
  // at the viewer, so it grows as it flies.
  function detectThrow(now, t) {
    if (state.thrown || t < THROW_READY_S || state.history.length < 3) return;
    const first = state.history[0], last = state.history[state.history.length - 1];
    const dt = (last.at - first.at) / 1000;
    if (dt <= 0) return;
    const vx = (last.x - first.x) / dt, vy = (last.y - first.y) / dt;
    const speed = Math.hypot(vx, vy) / state.size;
    const push = last.size / first.size;
    if (speed > THROW_SPEED) throwBall(now, vx * 1.4, vy * 1.4, 0.4);
    else if (push > THROW_PUSH) throwBall(now, vx, vy, 2.2);
  }

  // grow: how fast the ball swells per second (toward the camera).
  function throwBall(now, vx, vy, grow) {
    if (!state.active || state.thrown || !state.hasAnchor) return;
    state.thrown = { at: now, x: state.x, y: state.y, vx, vy, grow, burstAt: now + FLIGHT_S * 1000 };
    state.until = Math.min(state.until, state.thrown.burstAt + BURST_S * 1000);
  }

  // Throw toward the middle of the frame and the camera (keyboard, autoThrow).
  function throwNow() {
    if (!state.active || !state.hasAnchor) return;
    const W = canvas.width, H = canvas.height;
    throwBall(performance.now(), (W / 2 - state.x) / FLIGHT_S, (H / 2 - state.y) / FLIGHT_S, 1.6);
  }

  function swirlColor(pal, i, t) {
    return pal.swirl || hslToRgb(i * (360 / SWIRLS) + t * 200, 1, 0.58);
  }

  function drawSwirls(c, R, t, alpha, widthScale, pal, useGlow, count = SWIRLS) {
    if (!count) return;
    c.lineCap = "round";
    for (let i = 0; i < count; i++) {
      const o = state.swirls[i];
      c.strokeStyle = rgba(useGlow ? pal.glow : swirlColor(pal, i, t), 1);
      c.globalAlpha = alpha * (0.45 + 0.55 * (1 - o.r));
      c.lineWidth = o.width * widthScale;
      strokeOrbit(c, o, R, o.phase + t * o.speed, o.span);
    }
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
  function drawBlades(c, R, t, alpha, color, reach) {
    c.save();
    c.rotate(-0.25);
    c.scale(1, 0.55);
    const spin = t * 14;
    for (let i = 0; i < BLADES; i++) {
      const a = spin + (i * Math.PI * 2) / BLADES;
      const p = (ang, r) => [Math.cos(ang) * r, Math.sin(ang) * r];
      // A broad root hugging the ball, sweeping out to a sharp tip.
      c.beginPath();
      c.moveTo(...p(a - 0.6, R * 0.85));
      c.quadraticCurveTo(...p(a - 0.05, R * reach * 0.55), ...p(a + 0.45, R * reach));
      c.quadraticCurveTo(...p(a + 0.35, R * reach * 0.42), ...p(a + 0.75, R * 0.85));
      c.arc(0, 0, R * 0.85, a + 0.75, a - 0.6, true);
      c.closePath();
      c.fillStyle = rgba(color, 0.6 * alpha);
      c.fill();
    }
    c.lineWidth = R * 0.08;
    c.strokeStyle = rgba(color, 0.25 * alpha);
    c.beginPath();
    c.arc(0, 0, R * reach * 0.97, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // Magnet Release: Shukaku's black markings (rings with a hooked tail) on the
  // ball's surface. They ride around as the sphere turns and flatten toward
  // its edge, so the ball reads as solid and rotating.
  function drawMarkings(c, R, t, alpha) {
    c.save();
    c.beginPath();
    c.arc(0, 0, R * 0.99, 0, Math.PI * 2);
    c.clip();
    for (const m of state.markings) {
      const lon = m.lon + t * 1.1;
      const depth = Math.cos(m.lat) * Math.cos(lon);
      if (depth <= 0.02) continue;
      const x = R * Math.cos(m.lat) * Math.sin(lon), y = R * Math.sin(m.lat) * 0.97;
      const s = m.size * R;
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(y, x));
      c.scale(Math.max(0.15, depth), 1);
      c.rotate(m.turn);
      c.strokeStyle = c.fillStyle = `rgba(12, 8, 4, ${alpha * Math.min(1, depth * 3)})`;
      c.lineWidth = s * 0.3;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, 0, s * 0.62, 0.4, Math.PI * 2 - 0.4);
      c.quadraticCurveTo(s * 1.4, -s * 0.2, s * 1.5, s * 0.6);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, s * 0.22, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // Black orbs drifting around the Magnet Release ball.
  function drawOrbs(c, R, t, alpha) {
    for (const o of state.orbs) {
      const a = o.phase + t * o.speed;
      const x = Math.cos(a) * o.r * R;
      const y = Math.sin(a) * o.r * R * 0.6 + Math.sin(t * 1.5 + o.phase) * R * 0.15;
      const r = o.size * R;
      const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
      g.addColorStop(0, `rgba(90, 90, 95, ${alpha})`);
      g.addColorStop(0.4, `rgba(15, 15, 18, ${alpha})`);
      g.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Scorch Release core: a spiral winding into the middle of the black ball.
  function drawVortex(c, R, t, alpha, color) {
    c.save();
    c.lineCap = "round";
    for (const [offset, a] of [[0, 0.85], [Math.PI, 0.45]]) {
      c.strokeStyle = rgba(color, a * alpha);
      c.lineWidth = Math.max(1, R * 0.045);
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const f = i / 160;
        const ang = offset + f * Math.PI * 2 * 4.5 - t * 9;
        const r = R * 0.95 * f;
        if (i === 0) c.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      c.stroke();
    }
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

  // Where the main ball is now: on the hand, or flying after a throw.
  function mainBall(now, R) {
    const th = state.thrown;
    if (!th) return { x: state.x, y: state.y, R };
    const s = Math.min(FLIGHT_S, (now - th.at) / 1000);
    return { x: th.x + th.vx * s, y: th.y + th.vy * s, R: R * (1 + th.grow * s) };
  }

  // Every ball to draw this frame, back to front:
  // { x, y, R, alpha, z, pal, main, swirls }.
  function ballsFor(now, t, R, fade, pal) {
    const v = state.variant;
    const m = mainBall(now, R);
    const th = state.thrown;
    const flying = th ? clamp01((now - th.at) / 1000 / FLIGHT_S) : 0;
    const balls = [];

    if (v.nine) {
      // Nine shuriken on an arc over the hands, converging when thrown.
      const W = canvas.width;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.1 + (i / 8) * 0.8);
        const spread = W * 0.33 * (1 - flying);
        balls.push({
          x: m.x + Math.cos(a) * spread, y: m.y + Math.sin(a) * spread * 0.75 + W * 0.1 * (1 - flying),
          R: m.R, alpha: fade, z: 0, pal: TAILED_BEASTS[i], main: true, swirls: SMALL_SWIRLS,
        });
      }
      return balls;
    }

    // 迷你隱形螺旋丸 vanishes in flight, flickering back into view now and then.
    const seen = v.invisible ? (t % 1.1 < 0.75 ? 0.12 : 1) : 1;
    balls.push({ ...m, alpha: fade * seen, z: 0, pal, main: true, swirls: v.swirlCount ?? SWIRLS });
    if (v.moons) {
      const count = v.moonCount || MOONS, dist = v.moonDist || 2.1;
      for (let i = 0; i < count; i++) {
        const a = t * 2.6 + (i * Math.PI * 2) / count;
        // Orbit on a tilted ellipse; z tells whether a moon is behind the ball.
        const ox = Math.cos(a) * m.R * dist, oy = Math.sin(a) * m.R * dist / 3;
        balls.push({
          x: m.x + ox * 0.97 - oy * 0.26, y: m.y + ox * 0.26 + oy * 0.97,
          R: m.R * (v.moonSize || 0.38), alpha: fade, z: Math.sin(a), pal: v.moonPal || pal, swirls: SMALL_SWIRLS,
        });
      }
    }
    if (v.clones && getCloneTransforms) {
      for (const tr of getCloneTransforms()) {
        const a = fade * tr.alpha * (1 - flying);
        if (a > 0) balls.push({ x: tr.ox + state.x * tr.s, y: tr.oy + state.y * tr.s, R: R * tr.s, alpha: a, z: -1, pal, swirls: SWIRLS });
      }
    }
    return balls.sort((a, b) => a.z - b.z);
  }

  // Scorch Release fire. Each flame is born at the ball's surface and, while
  // the ball is held, rides the spin around it as it drifts outward and
  // rises, growing and fading; together they make a whirl of black fire. Once
  // thrown, new flames are left where the ball passed and old ones are let
  // go, so the fire streams out behind it.
  function updateFire(dt, main) {
    const th = state.thrown;
    if (main) {
      const n = Math.round(FIRE_RATE * dt);
      for (let i = 0; i < n && state.flames.length < MAX_FIRE; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = main.R * (0.8 + Math.random() * 0.3);
        state.flames.push({
          ang, rad,
          x: main.x + Math.cos(ang) * rad, y: main.y + Math.sin(ang) * rad,
          omega: FLAME_SPIN * (0.8 + Math.random() * 0.5),
          out: main.R * (1.1 + Math.random() * 1.1),
          rise: 0,
          free: !!th,
          vx: th ? -th.vx * 0.12 + (Math.random() - 0.5) * main.R : 0,
          vy: th ? -th.vy * 0.12 + (Math.random() - 0.5) * main.R : 0,
          size: main.R * (0.11 + Math.random() * 0.12),
          age: 0,
          life: 0.35 + Math.random() * 0.4,
          dir: ang + Math.PI / 2,
          sprite: Math.floor(Math.random() * 4),
        });
      }
    }
    state.flames = state.flames.filter((f) => {
      f.age += dt;
      if (!f.free && th) {
        // The throw lets go of flames that were riding the held ball.
        f.free = true;
        f.vx = -Math.sin(f.ang) * f.omega * f.rad;
        f.vy = Math.cos(f.ang) * f.omega * f.rad;
      }
      if (f.free) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      } else if (main) {
        f.ang += f.omega * dt;
        f.rad += f.out * dt;
        f.rise += main.R * 0.9 * dt;
        const x = main.x + Math.cos(f.ang) * f.rad;
        const y = main.y + Math.sin(f.ang) * f.rad - f.rise;
        // Point the flame the way it actually travels: round with the spin,
        // out from the ball, and up as the heat rises.
        if (f.x !== x || f.y !== y) f.dir = Math.atan2(y - f.y, x - f.x);
        f.x = x;
        f.y = y;
      }
      f.size *= 1 + 0.9 * dt;
      return f.age < f.life;
    });
  }

  // Stamp the flames, each stretched along the way it is moving so it reads
  // as a licking tongue.
  function stampFire(c, sprites, alpha, grow) {
    for (const f of state.flames) {
      const k = f.age / f.life;
      c.globalAlpha = alpha * Math.sin(Math.PI * k) * 0.85;
      const dir = f.free ? Math.atan2(f.vy, f.vx) : f.dir;
      const r = f.size * grow;
      c.save();
      c.translate(f.x, f.y);
      c.rotate(dir);
      c.scale(2.6, 1);
      c.drawImage(sprites[f.sprite], -r, -r, r * 2, r * 2);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  function drawBurst(now, balls, W, H) {
    const th = state.thrown;
    if (!th || now < th.burstAt) return;
    const k = clamp01((now - th.burstAt) / (BURST_S * 1000));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = rgba(balls[0].pal.haze, 0.5 * (1 - k) ** 2);
    ctx.fillRect(0, 0, W, H);
    for (const b of balls) {
      // A bright core that fades, two shockwave rings, and rays of wind.
      const core = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.R * (2 + k * 3));
      core.addColorStop(0, rgba(b.pal.haze, 0.9 * (1 - k)));
      core.addColorStop(1, rgba(b.pal.glow, 0));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.R * (2 + k * 3), 0, Math.PI * 2);
      ctx.fill();
      for (const [delay, grow] of [[0, 5], [0.15, 7]]) {
        const kk = clamp01((k - delay) / (1 - delay));
        const r = b.R * (1.5 + kk * grow);
        ctx.lineWidth = b.R * 0.18 * (1 - kk);
        ctx.strokeStyle = rgba(b.pal.glow, 0.9 * (1 - kk));
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, r, r * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(1, b.R * 0.025);
      ctx.strokeStyle = rgba(b.pal.blade, 0.7 * (1 - k));
      for (let i = 0; i < 28; i++) {
        // Golden-angle spacing with uneven lengths, so the rays look scattered.
        const a = i * 2.39996;
        const r0 = b.R * (1 + k * (2.5 + (i % 5) * 0.6)), r1 = r0 + b.R * (0.6 + ((i * 7) % 5) * 0.45);
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0 * 0.7);
        ctx.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1 * 0.7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.flames = [];
      onEnd();
      return;
    }
    const v = state.variant;
    const t = (now - state.startedAt) / 1000;
    if (!state.thrown) updateAnchor(now);
    if (!state.hasAnchor) return;
    if (v.autoThrow && t > v.autoThrow) throwNow();
    detectThrow(now, t);

    const pal = v.rainbow ? rainbowPalette(t) : v.palette;
    const W = canvas.width, H = canvas.height;
    const th = state.thrown;
    // The ball spins up from a point, and vanishes into the burst.
    const grow = clamp01(t / (v.size > 2 ? 0.9 : 0.5));
    const bursting = th && now >= th.burstAt;
    const fade = bursting ? 0 : clamp01((state.until - now) / 500);
    const R = Math.max(state.size, 20) * v.size * (0.15 + 0.85 * grow) * (0.97 + Math.random() * 0.06);
    const balls = ballsFor(now, t, R, fade, pal);
    const main = balls.find((b) => b.main) || balls[0];

    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    if (v.blackFire) updateFire(dt, bursting ? null : main);

    // Light on the scene around the main ball.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const reach = main.R * (v.shuriken ? (v.bladeSize || 4) * 2 : 5);
    const ambient = ctx.createRadialGradient(main.x, main.y, 0, main.x, main.y, reach);
    ambient.addColorStop(0, rgba(pal.ambient, 0.3 * fade));
    ambient.addColorStop(1, rgba(pal.ambient, 0));
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (!bursting) {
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
        haze.addColorStop(0, rgba(b.pal.haze, b.alpha));
        haze.addColorStop(1, rgba(b.pal.glow, 0));
        gctx.fillStyle = haze;
        gctx.beginPath();
        gctx.arc(0, 0, b.R * 1.3, 0, Math.PI * 2);
        gctx.fill();
        drawSwirls(gctx, b.R, t, b.alpha, 4 * scale, b.pal, true, b.swirls);
        if (v.shuriken && b.main) drawBlades(gctx, b.R, t, b.alpha, b.pal.glow, v.bladeSize);
      }
      if (state.flames.length) {
        gctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
        stampFire(gctx, BLACK_FIRE_GLOW, 0.45, 1.25);
      }

      const mainScale = strokeScale(main.R);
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
    }

    // The black fire goes on its own half-resolution layer, which is softened
    // once as a whole and laid over the scene behind the ball.
    if (state.flames.length) {
      const fw = Math.ceil(W / 2), fh = Math.ceil(H / 2);
      if (fireLayer.width !== fw || fireLayer.height !== fh) {
        fireLayer.width = fw;
        fireLayer.height = fh;
      }
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.clearRect(0, 0, fw, fh);
      fctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
      stampFire(fctx, BLACK_FIRE, 1, 1);
      ctx.save();
      if (supportsFilter) ctx.filter = `blur(${Math.max(1, Math.round(main.R * 0.015))}px)`;
      ctx.drawImage(fireLayer, 0, 0, W, H);
      ctx.restore();
    }

    if (!bursting) {
      // The balls themselves, back to front.
      for (const b of balls) {
        ctx.save();
        ctx.translate(b.x, b.y);
        drawBody(ctx, b.R, b.alpha, b.pal);
        if (v.vortex && b.main) drawVortex(ctx, b.R, t, b.alpha, b.pal.swirl);
        if (v.markings && b.main) drawMarkings(ctx, b.R, t, b.alpha);
        ctx.globalCompositeOperation = "lighter";
        drawSwirls(ctx, b.R, t, 0.9 * b.alpha, 1.6 * strokeScale(b.R), b.pal, false, b.swirls);
        if (v.shuriken && b.main) drawBlades(ctx, b.R, t, b.alpha, b.pal.blade, v.bladeSize);
        ctx.globalCompositeOperation = "source-over";
        if (v.orbs && b.main) drawOrbs(ctx, b.R, t, b.alpha);
        ctx.restore();
      }
    }

    drawBurst(now, balls, W, H);
  }

  return {
    activate,
    draw,
    throwNow,
    get active() {
      return state.active;
    },
  };
}
