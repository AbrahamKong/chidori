// 火遁・豪火球之術 (Great Fireball): a stream of fire pours out of the signer's
// mouth and swells into a huge fireball. The mouth comes from MediaPipe face
// detection; without it the fire starts a little above the middle of the frame.

const DURATION_MS = 6000;
const MAX_FLAMES = 450;
const MOUTH_KEYPOINT = 3;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const easeOut = (t) => 1 - (1 - t) ** 3;

// Soft round sprites in each flame color, drawn once and stamped many times,
// which is much cheaper than a gradient per particle.
function sprite(inner, outer) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, outer);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

const SPRITES = {
  white: sprite("rgba(255, 255, 235, 1)", "rgba(255, 230, 150, 0.6)"),
  yellow: sprite("rgba(255, 230, 120, 1)", "rgba(255, 170, 40, 0.55)"),
  orange: sprite("rgba(255, 150, 40, 1)", "rgba(240, 80, 10, 0.5)"),
  red: sprite("rgba(220, 60, 10, 0.9)", "rgba(140, 20, 0, 0.4)"),
  smoke: sprite("rgba(60, 50, 45, 0.55)", "rgba(40, 35, 30, 0.25)"),
};

function flameSprite(life) {
  if (life > 0.8) return SPRITES.white;
  if (life > 0.6) return SPRITES.yellow;
  if (life > 0.35) return SPRITES.orange;
  return SPRITES.red;
}

export function createFireball({ canvas, ctx, video, getFaceDetector, onEnd }) {
  const state = {
    active: false,
    startedAt: 0,
    until: 0,
    mouth: null,
    faceSize: 0,
    flames: [],
    smoke: [],
  };

  function activate() {
    const now = performance.now();
    Object.assign(state, { active: true, startedAt: now, until: now + DURATION_MS, flames: [], smoke: [] });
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
      state.faceSize += (size - state.faceSize) * 0.2;
    } else {
      state.mouth = { x, y };
      state.faceSize = size;
    }
  }

  function spawn(list, x, y, vx, vy, size, decay) {
    if (list.length < MAX_FLAMES) list.push({ x, y, vx, vy, size, life: 1, decay });
  }

  function drawParticles(list, pickSprite, opacity) {
    for (const p of list) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy -= p.size * 0.004; // heat rises
      p.size *= 1.006;
      p.life -= p.decay;
      if (p.life <= 0) continue;
      ctx.globalAlpha = Math.min(1, p.life * 1.4) * opacity;
      const d = p.size * 2;
      ctx.drawImage(pickSprite(p.life), p.x - p.size, p.y - p.size, d, d);
    }
    ctx.globalAlpha = 1;
    return list.filter((p) => p.life > 0);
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
    const mouth = state.mouth || { x: W / 2, y: H * 0.42 };
    const face = state.faceSize || H * 0.25;

    // The ball swells out of the mouth, drifts toward the middle of the frame
    // while it grows, holds, then burns out.
    const grow = easeOut(clamp01((t - 250) / 1800));
    const burning = t < DURATION_MS - 1200;
    const fade = clamp01((DURATION_MS - t) / 1200);
    const cx = mouth.x + (W / 2 - mouth.x) * grow * 0.4;
    const cy = mouth.y + (H * 0.58 - mouth.y) * grow * 0.5;
    const R = face * 0.3 + grow * H * 0.22;

    ctx.save();
    ctx.fillStyle = `rgba(255, 80, 0, ${0.22 * grow * fade})`;
    ctx.fillRect(0, 0, W, H);

    if (burning) {
      // Stream from the mouth toward the ball.
      for (let i = 0; i < 8; i++) {
        const dx = cx - mouth.x, dy = cy - mouth.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = face * (0.04 + Math.random() * 0.05);
        spawn(state.flames, mouth.x, mouth.y,
          (dx / len) * speed + (Math.random() - 0.5) * face * 0.05,
          (dy / len) * speed + (Math.random() - 0.5) * face * 0.05,
          face * (0.12 + Math.random() * 0.15), 0.035);
      }
      // Churning surface of the ball.
      if (grow > 0.05) {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = R * Math.sqrt(Math.random()) * 0.7;
          spawn(state.flames, cx + Math.cos(a) * r, cy + Math.sin(a) * r,
            Math.cos(a) * R * 0.002, Math.sin(a) * R * 0.002,
            R * (0.12 + Math.random() * 0.12), 0.05);
        }
      }
    } else if (Math.random() < 0.6) {
      spawn(state.smoke, cx + (Math.random() - 0.5) * R, cy + (Math.random() - 0.5) * R,
        (Math.random() - 0.5) * R * 0.01, -R * 0.006, R * (0.25 + Math.random() * 0.2), 0.012);
    }

    state.smoke = drawParticles(state.smoke, () => SPRITES.smoke, 1);

    // The ball body and flames blend normally so their reds and oranges stay
    // visible; only a small hot core is added on top as light.
    if (grow > 0) {
      const body = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      body.addColorStop(0, `rgba(255, 210, 90, ${0.9 * fade})`);
      body.addColorStop(0.7, `rgba(245, 110, 20, ${0.85 * fade})`);
      body.addColorStop(0.9, `rgba(200, 50, 0, ${0.6 * fade})`);
      body.addColorStop(1, "rgba(160, 30, 0, 0)");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
    }
    state.flames = drawParticles(state.flames, flameSprite, 0.75);
    if (grow > 0) {
      ctx.globalCompositeOperation = "lighter";
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
      core.addColorStop(0, `rgba(255, 245, 200, ${0.5 * fade})`);
      core.addColorStop(1, "rgba(255, 160, 40, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.45, 0, Math.PI * 2);
      ctx.fill();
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
