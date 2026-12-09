// Breath jutsu: something blown out of the signer's mouth toward the camera.
// - fireball: 火遁・豪火球之術, fire that rolls up into a huge fireball.
// - phoenix: 火遁‧鳳仙花火, a fan of small fireballs spat out one after another.
// - dragons: 火遁‧火龍炎彈, three fire dragons writhing out ahead, left and right.
// - water: 水遁‧水亂波, a gushing torrent of water that spreads and falls.
// - jet: a long stream with no fireball, for the many "breathe out fire /
//   water / ash" jutsu.
// Options: palette (fire, blueFire, lava, water, steam, ash, mud, oil, acid,
// sand), scale (size of everything), and count (fireballs or dragons).
//
// Each flame particle has a depth: 0 at the mouth, 1 at the camera. Projected
// with perspective, particles grow and spread as they come closer, so the fire
// looks like it is blown out at the viewer. Flames cool from white-yellow to
// orange and red as they age, turn into smoke, and are bloomed like a bright
// light. The mouth comes from MediaPipe face detection; without it the fire
// starts a little above the middle of the frame.

const DURATION_MS = { fireball: 6500, phoenix: 4600, dragons: 5200, water: 5000, jet: 4600 };
const DRAGONS_UNTIL_MS = 3800;
const WATER_UNTIL_MS = 3600;
const PHOENIX_BALLS = 7;
const PHOENIX_EVERY_MS = 110;
const JET_UNTIL_MS = 4300;
const BALL_FROM_MS = 900;
const MAX_FLAMES = 1400;
const MAX_SMOKE = 220;
const MOUTH_KEYPOINT = 3;
// Flames die before they reach the camera so they never cover the whole view.
const MAX_DEPTH = 0.72;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const easeInOut = (t) => t * t * (3 - 2 * t);

// Irregular, wispy blobs (a few offset soft circles) so the fire has texture
// instead of looking like round dots. Several variants per color.
function flameSprite(inner, outer, seed) {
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

const variants = (inner, outer) => [1, 2, 3, 4].map((seed) => flameSprite(inner, outer, seed * 7919));
const SPRITES = {
  white: variants("rgba(255, 250, 225, 0.9)", "rgba(255, 220, 140, 0.35)"),
  yellow: variants("rgba(255, 215, 100, 0.85)", "rgba(255, 150, 30, 0.3)"),
  orange: variants("rgba(255, 130, 30, 0.8)", "rgba(220, 60, 5, 0.28)"),
  red: variants("rgba(200, 45, 5, 0.7)", "rgba(110, 15, 0, 0.22)"),
  smoke: variants("rgba(45, 38, 34, 0.5)", "rgba(30, 26, 24, 0.2)"),
};

// Water: white foam where it is fresh and turbulent, clear blues further on.
const WATER = {
  foam: variants("rgba(245, 252, 255, 0.85)", "rgba(170, 215, 245, 0.35)"),
  blue: variants("rgba(130, 190, 245, 0.8)", "rgba(50, 120, 210, 0.3)"),
  deep: variants("rgba(60, 130, 225, 0.75)", "rgba(20, 70, 170, 0.28)"),
};

// Three-tone sprite sets for the other palettes: fresh, middle, spent.
const TONES = {
  blueFire: [[230, 242, 255], [90, 150, 255], [30, 50, 190]],
  lava: [[255, 240, 170], [255, 110, 20], [140, 20, 0]],
  steam: [[255, 255, 255], [225, 228, 235], [170, 175, 185]],
  ash: [[160, 155, 150], [100, 96, 92], [50, 48, 46]],
  mud: [[160, 130, 95], [105, 82, 55], [60, 44, 28]],
  oil: [[90, 80, 68], [40, 34, 28], [10, 8, 6]],
  acid: [[230, 255, 200], [150, 220, 60], [70, 130, 20]],
  sand: [[245, 228, 188], [210, 175, 112], [150, 115, 60]],
};
const toneSprites = new Map();
function tonesFor(name) {
  if (!toneSprites.has(name)) {
    const rgb = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
    toneSprites.set(name, TONES[name].map((c, i) => variants(rgb(c, 0.85 - i * 0.05), rgb(TONES[name][Math.min(2, i + 1)], 0.3))));
  }
  return toneSprites.get(name);
}

function spriteFor(heat, variant, mode, palette) {
  if (palette && palette !== "fire" && palette !== "water" && TONES[palette]) {
    const [fresh, middle, spent] = tonesFor(palette);
    return (heat > 0.66 ? fresh : heat > 0.33 ? middle : spent)[variant];
  }
  if (mode === "water" || palette === "water") {
    const list = heat > 0.7 ? WATER.foam : variant % 2 ? WATER.blue : WATER.deep;
    return list[variant];
  }
  const list = heat > 0.78 ? SPRITES.white : heat > 0.55 ? SPRITES.yellow : heat > 0.3 ? SPRITES.orange : SPRITES.red;
  return list[variant];
}

export function createFireball({ canvas, ctx, video, getFaceDetector, onEnd }) {
  const layer = document.createElement("canvas");
  const lctx = layer.getContext("2d");
  const state = {
    active: false,
    startedAt: 0,
    until: 0,
    lastAt: 0,
    mouth: null,
    face: 0,
    flames: [],
    smoke: [],
  };

  function activate(mode = "fireball", opts = {}) {
    const now = performance.now();
    const duration = DURATION_MS[mode] || DURATION_MS.fireball;
    const balls = opts.count || PHOENIX_BALLS;
    const dragons = opts.count || 3;
    Object.assign(state, {
      active: true, mode, duration, startedAt: now, until: now + duration, lastAt: now, flames: [], smoke: [],
      palette: opts.palette || (mode === "water" ? "water" : "fire"),
      scale: opts.scale || 1,
      // Phoenix Flower: fireballs fanned out left to right, each flying out
      // toward the camera on its own arc.
      balls: Array.from({ length: balls }, (_, i) => {
        const a = (i / Math.max(1, balls - 1) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.2;
        return {
          lx: 0, ly: 0, z: 0,
          vx: Math.sin(a) * 1.5, vy: -0.25 + Math.random() * 0.3, vz: 0.22 + Math.random() * 0.1,
          launchAt: i * PHOENIX_EVERY_MS + Math.random() * 40,
        };
      }),
      // Fire Dragon Flame Bullet: three dragon heads, ahead, left and right,
      // each snaking along a wave as it flies out.
      dragons: Array.from({ length: dragons }, (_, i) => {
        const vx = dragons === 1 ? 0 : (i / (dragons - 1) - 0.5) * 2.6;
        return { lx: 0, ly: 0, z: 0, vx, vz: vx ? 0.16 : 0.24, phase: i * 2.1 };
      }),
    });
  }

  function updateMouth(now) {
    const detector = getFaceDetector();
    if (!detector) return;
    const face = detector.detectForVideo(video, now).detections?.[0];
    const kp = face?.keypoints?.[MOUTH_KEYPOINT];
    if (!kp) return;
    const x = (1 - kp.x) * canvas.width;
    const y = kp.y * canvas.height;
    const size = face.boundingBox?.width || canvas.height * 0.25;
    if (state.mouth) {
      state.mouth.x += (x - state.mouth.x) * 0.4;
      state.mouth.y += (y - state.mouth.y) * 0.4;
      state.face += (size - state.face) * 0.2;
    } else {
      state.mouth = { x, y };
      state.face = size;
    }
  }

  // Lateral positions are in face widths around the line from the mouth to
  // the camera. As fire nears the camera it also drifts toward the middle of
  // the frame, where the fireball fills the view.
  function project(p, mouth, face, W, H) {
    const persp = 1 / (1.06 - p.z);
    const pull = p.z * p.z * 0.6;
    const ox = mouth.x + (W / 2 - mouth.x) * pull;
    const oy = mouth.y + (H * 0.55 - mouth.y) * pull;
    return { x: ox + p.lx * face * persp, y: oy + p.ly * face * persp, r: p.size * face * persp };
  }

  function emit(lx, ly, z, vz, spread, size, life) {
    if (state.flames.length >= MAX_FLAMES) return;
    size *= state.scale;
    state.flames.push({
      lx, ly, z, vz,
      vx: (Math.random() - 0.5) * spread,
      vy: (Math.random() - 0.5) * spread,
      size, life, age: 0,
      seed: Math.random() * 1000,
      variant: Math.floor(Math.random() * 4),
    });
  }

  // Each launched Phoenix Flower ball flies on, dropping a little, and trails
  // short-lived flames of its own.
  function spawnPhoenix(t, dt) {
    for (const b of state.balls) {
      if (t < b.launchAt || b.z >= MAX_DEPTH * 0.9) continue;
      b.lx += b.vx * dt;
      b.ly += b.vy * dt;
      b.vy += 0.35 * dt;
      b.z += b.vz * dt;
      const n = Math.round(260 * dt);
      for (let i = 0; i < n; i++) {
        emit(b.lx + (Math.random() - 0.5) * 0.12, b.ly + (Math.random() - 0.5) * 0.12, b.z, 0.02,
          0.2, 0.09 + Math.random() * 0.08, 0.3 + Math.random() * 0.3);
      }
    }
  }

  // Each dragon head pours out flame along its body as it snakes away; the
  // head itself is a bigger, hotter knot of fire.
  function spawnDragons(t, dt) {
    if (t > DRAGONS_UNTIL_MS) return;
    for (const d of state.dragons) {
      // Side dragons swing out, then curve round toward the camera.
      d.lx += d.vx * dt;
      d.vx *= 1 - 0.45 * dt;
      d.ly = Math.sin(t * 0.006 + d.phase) * 0.28 - 0.1;
      d.z = Math.min(MAX_DEPTH * 0.65, d.z + d.vz * dt);
      for (let i = 0; i < Math.round(220 * dt); i++) {
        emit(d.lx + (Math.random() - 0.5) * 0.08, d.ly + (Math.random() - 0.5) * 0.08, d.z, 0.02,
          0.12, 0.07 + Math.random() * 0.06, 0.6 + Math.random() * 0.4);
      }
      for (let i = 0; i < Math.round(50 * dt); i++) {
        emit(d.lx, d.ly, d.z, 0.02, 0.08, 0.16 + Math.random() * 0.08, 0.2 + Math.random() * 0.1);
      }
    }
    // A stream of fire feeding the dragons from the mouth.
    for (let i = 0; i < Math.round(120 * dt); i++) {
      emit((Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08, 0, 0.3, 0.3, 0.06, 0.4 + Math.random() * 0.2);
    }
  }

  // Water: a torrent from the mouth, spreading wider as it comes on.
  function spawnWater(t, dt) {
    if (t > WATER_UNTIL_MS) return;
    for (let i = 0; i < Math.round(650 * dt); i++) {
      // Rushing forward at the camera and fanning out sideways like a wave.
      emit((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, 0, 0.45 + Math.random() * 0.25,
        0.5, 0.06 + Math.random() * 0.05, 0.8 + Math.random() * 0.4);
      const p = state.flames[state.flames.length - 1];
      if (p) p.vx *= 2.6;
    }
  }

  // A long stream with no ball: breathing out fire, water, ash or mud.
  function spawnJet(t, dt) {
    if (t > JET_UNTIL_MS - 400) return;
    const wide = state.scale > 1.4;
    for (let i = 0; i < Math.round(900 * dt * Math.min(2, state.scale)); i++) {
      emit((Math.random() - 0.5) * (wide ? 0.4 : 0.12), (Math.random() - 0.5) * (wide ? 0.3 : 0.1), 0,
        0.45 + Math.random() * 0.25, wide ? 1.2 : 0.4, 0.06 + Math.random() * 0.06, 0.8 + Math.random() * 0.5);
    }
  }

  function spawn(t, dt) {
    if (state.mode === "jet") {
      spawnJet(t, dt);
      return;
    }
    if (state.mode === "phoenix") {
      spawnPhoenix(t, dt);
      return;
    }
    if (state.mode === "dragons") {
      spawnDragons(t, dt);
      return;
    }
    if (state.mode === "water") {
      spawnWater(t, dt);
      return;
    }
    if (t < JET_UNTIL_MS) {
      // The breath: a tight, fast jet leaving the mouth.
      const n = Math.round(900 * dt);
      for (let i = 0; i < n; i++) {
        emit((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 0, 0.45 + Math.random() * 0.25,
          0.35, 0.07 + Math.random() * 0.07, 0.8 + Math.random() * 0.6);
      }
    }
    if (t > BALL_FROM_MS && t < JET_UNTIL_MS + 300) {
      // The fireball: a churning mass that rolls toward the camera.
      const k = easeInOut(clamp01((t - BALL_FROM_MS) / (JET_UNTIL_MS - BALL_FROM_MS)));
      const zBall = 0.2 + 0.4 * k;
      const radius = (0.45 + 0.5 * k) * Math.sqrt(state.scale);
      const n = Math.round(700 * dt);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = radius * Math.sqrt(Math.random());
        emit(Math.cos(a) * r, Math.sin(a) * r * 0.85, zBall + (Math.random() - 0.5) * 0.08, 0.06,
          0.25, 0.16 + Math.random() * 0.16, 0.45 + Math.random() * 0.4);
      }
    }
  }

  function step(dt, t) {
    const alive = [];
    const water = state.mode === "water" || state.palette === "water";
    const heavy = ["mud", "oil", "acid", "sand"].includes(state.palette);
    for (const p of state.flames) {
      p.age += dt;
      if (p.age >= p.life || p.z >= MAX_DEPTH) {
        // Cooling flames leave smoke behind.
        const smokeChance = state.mode === "dragons" ? 0.025 : 0.08;
        if (!water && !heavy && p.age >= p.life && Math.random() < smokeChance && state.smoke.length < MAX_SMOKE) {
          state.smoke.push({ ...p, age: 0, life: 1.6 + Math.random(), size: p.size * 1.6 });
        }
        continue;
      }
      // Turbulence: a cheap swirl field from sines of position and time.
      const swirl = Math.sin(p.seed + t * 0.004 + p.ly * 6) * 0.9;
      const lift = Math.cos(p.seed * 1.3 + t * 0.005 + p.lx * 6) * 0.6;
      p.vx += swirl * dt * (water ? 0.3 : 1);
      // Hot air rises; water falls.
      p.vy += water || heavy ? (lift * 0.2 + 0.45) * dt : (lift - 0.9) * dt;
      p.lx += p.vx * dt;
      p.ly += p.vy * dt;
      p.z += p.vz * dt;
      p.size *= 1 + 0.5 * dt;
      alive.push(p);
    }
    state.flames = alive;

    state.smoke = state.smoke.filter((p) => {
      p.age += dt;
      p.ly -= 0.25 * dt;
      p.lx += Math.sin(p.seed + t * 0.002) * 0.1 * dt;
      p.size *= 1 + 0.35 * dt;
      return p.age < p.life;
    });
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.flames = [];
      state.smoke = [];
      onEnd();
      return;
    }
    updateMouth(now);
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    const mouth = state.mouth || { x: W / 2, y: H * 0.42 };
    const face = state.face || H * 0.25;
    const fade = clamp01((state.duration - t) / 1500);

    spawn(t, dt);
    step(dt, t);

    // Warm light on the whole scene (cool for water).
    const heat = clamp01(t / 600) * fade;
    const water = state.mode === "water" || state.palette === "water";
    const glows = ["fire", "blueFire", "lava"].includes(state.palette);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = water ? `rgba(40, 110, 220, ${0.1 * heat})`
      : state.palette === "blueFire" ? `rgba(40, 90, 255, ${0.14 * heat})`
      : glows ? `rgba(255, 110, 20, ${0.16 * heat})` : `rgba(0, 0, 0, 0)`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // Smoke blends normally, behind the fire.
    ctx.save();
    for (const p of state.smoke) {
      const q = project(p, mouth, face, W, H);
      ctx.globalAlpha = Math.sin(Math.PI * (p.age / p.life)) * 0.8;
      ctx.drawImage(SPRITES.smoke[p.variant], q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }
    ctx.restore();

    // Flames go on their own half-resolution layer, far ones first.
    const lw = Math.ceil(W / 2), lh = Math.ceil(H / 2);
    if (layer.width !== lw || layer.height !== lh) {
      layer.width = lw;
      layer.height = lh;
    }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, lw, lh);
    lctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    // Normal blending, far flames first, so nearer flames cover farther ones
    // like real fire instead of adding up to white. Flames thin out as they
    // approach the camera.
    lctx.globalCompositeOperation = "source-over";
    state.flames.sort((a, b) => a.z - b.z);
    for (const p of state.flames) {
      const q = project(p, mouth, face, W, H);
      const life = p.age / p.life;
      const near = 1 - clamp01((p.z - MAX_DEPTH * 0.6) / (MAX_DEPTH * 0.4));
      lctx.globalAlpha = Math.min(1, (1 - life) * 1.8) * Math.min(1, p.age * 12) * (0.35 + 0.65 * near);
      lctx.drawImage(spriteFor(1 - life, p.variant, state.mode, state.palette), q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }

    // Composite: the flames as they are, then a soft blurred copy added as glow.
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(layer, 0, 0, W, H);
    if (supportsFilter) {
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = `blur(${Math.round(H / 24)}px)`;
      ctx.globalAlpha = (water ? 0.18 : glows ? 0.35 : 0.08) * fade;
      ctx.drawImage(layer, 0, 0, W, H);
      ctx.filter = "none";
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
