// 通靈之術 (Summoning Jutsu): the palm hits the ground, a summoning circle of
// ink script spreads across the floor, a huge cloud of smoke bursts up, and a
// giant toad's eyes open in the smoke, blink, and fade away.

const DURATION_MS = 6200;
const BURST_AT = 450;
const EYES_FROM = 1100;
const BLINK_AT = 3100;
const SCRIPT_LINES = 30;

const clamp01 = (n) => Math.max(0, Math.min(1, n));

function smokeSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  let r = 1234567;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) {
    const x = 32 + (rand() - 0.5) * 20, y = 32 + (rand() - 0.5) * 20, rad = 14 + rand() * 16;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(245, 245, 248, 0.7)");
    grad.addColorStop(0.6, "rgba(215, 218, 226, 0.35)");
    grad.addColorStop(1, "rgba(200, 200, 210, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return c;
}

export function createSummoning({ canvas, ctx, onBurst, onEnd }) {
  const smoke = smokeSprite();
  const state = { active: false, startedAt: 0, until: 0, lastAt: 0, puffs: [], lines: [], burst: false };

  function activate() {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      lastAt: now,
      puffs: [],
      burst: false,
      lines: Array.from({ length: SCRIPT_LINES }, (_, i) => ({
        angle: (i / SCRIPT_LINES) * Math.PI * 2 + (Math.random() - 0.5) * 0.08,
        len: 0.55 + Math.random() * 0.45,
        ticks: 3 + Math.floor(Math.random() * 4),
      })),
    });
  }

  function spawnSmoke(W, H, count, spread) {
    for (let i = 0; i < count; i++) {
      state.puffs.push({
        x: W / 2 + (Math.random() - 0.5) * W * spread,
        y: H * (0.92 - Math.random() * 0.25),
        vx: (Math.random() - 0.5) * W * 0.25,
        vy: -H * (0.25 + Math.random() * 0.55),
        r: H * (0.08 + Math.random() * 0.1),
        life: 1,
        decay: 0.38 + Math.random() * 0.2,
      });
    }
  }

  // The summoning circle: ink rings on the floor in perspective, with lines
  // of script radiating out from the center.
  function drawCircle(W, H, t) {
    const grow = clamp01(t / 500);
    const fade = clamp01((2600 - t) / 600);
    if (fade <= 0) return;
    const cx = W / 2, cy = H * 0.9, rx = W * 0.34 * grow, ry = H * 0.07 * grow;
    ctx.save();
    ctx.globalAlpha = 0.85 * fade;
    ctx.strokeStyle = "#120d0a";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, H * 0.006);
    for (const k of [1, 0.72]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const l of state.lines) {
      const ex = Math.cos(l.angle), ey = Math.sin(l.angle);
      const r0 = 0.15, r1 = r0 + (l.len - r0) * grow * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + ex * rx * r0, cy + ey * ry * r0);
      ctx.lineTo(cx + ex * rx * Math.max(r0, r1), cy + ey * ry * Math.max(r0, r1));
      ctx.stroke();
      // Short strokes across the line, like characters in a scroll.
      for (let i = 1; i <= l.ticks; i++) {
        const r = r0 + ((Math.max(r0, r1) - r0) * i) / (l.ticks + 1);
        const px = cx + ex * rx * r, py = cy + ey * ry * r;
        ctx.beginPath();
        ctx.moveTo(px - ey * W * 0.006, py + ex * H * 0.004);
        ctx.lineTo(px + ey * W * 0.006, py - ex * H * 0.004);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // The toad looms in the smoke: a dark head and two golden eyes with
  // horizontal pupils, which blink once.
  function drawToad(W, H, t) {
    const show = clamp01((t - EYES_FROM) / 600) * clamp01((DURATION_MS - 700 - t) / 700);
    if (show <= 0) return;
    const cx = W / 2, cy = H * 0.38;
    ctx.save();
    // The head: a soft elliptical shadow (a radial gradient squashed into an
    // ellipse, so it has no hard edge), with heavy brow ridges over the eyes.
    ctx.save();
    ctx.translate(cx, cy + H * 0.08);
    ctx.scale(1, (H * 0.3) / (W * 0.4));
    const head = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.4);
    head.addColorStop(0, `rgba(70, 55, 35, ${0.75 * show})`);
    head.addColorStop(0.6, `rgba(50, 40, 25, ${0.55 * show})`);
    head.addColorStop(1, "rgba(40, 32, 20, 0)");
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 0.8 * show;
    ctx.fillStyle = "rgba(35, 27, 16, 1)";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * W * 0.13, cy - H * 0.035, W * 0.1, H * 0.06, side * 0.12, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    const blink = 1 - Math.max(0, 1 - Math.abs(t - BLINK_AT) / 140);
    const ew = W * 0.075, eh = H * 0.07 * Math.max(0.08, blink);
    ctx.globalAlpha = show;
    ctx.shadowColor = "rgba(255, 200, 60, 0.8)";
    ctx.shadowBlur = H * 0.04;
    for (const side of [-1, 1]) {
      const ex = cx + side * W * 0.13, ey = cy;
      const eye = ctx.createRadialGradient(ex - ew * 0.3, ey - eh * 0.3, ew * 0.1, ex, ey, ew);
      eye.addColorStop(0, "#fff3a8");
      eye.addColorStop(0.6, "#f0b92a");
      eye.addColorStop(1, "#a86d0c");
      ctx.fillStyle = eye;
      ctx.beginPath();
      ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(2, H * 0.006);
      ctx.strokeStyle = "#2a1c0c";
      ctx.stroke();
      ctx.fillStyle = "#120c06";
      ctx.beginPath();
      ctx.ellipse(ex, ey, ew * 0.62, eh * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.puffs = [];
      onEnd();
      return;
    }
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;

    if (t >= BURST_AT && !state.burst) {
      state.burst = true;
      spawnSmoke(W, H, 70, 0.6);
      onBurst();
    }
    // Smoke billows up briefly, then thins out to reveal the toad.
    if (state.burst && t < 1600) spawnSmoke(W, H, Math.round(30 * dt), 0.7);

    drawCircle(W, H, t);

    ctx.save();
    for (const p of state.puffs) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.2 * dt;
      p.vy *= 1 - 0.9 * dt;
      p.r *= 1 + 0.45 * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) continue;
      ctx.globalAlpha = Math.min(1, p.life * 1.2) * 0.7;
      ctx.drawImage(smoke, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.restore();
    state.puffs = state.puffs.filter((p) => p.life > 0);
    // The toad looms out of the smoke, its eyes glowing through it.
    drawToad(W, H, t);
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
