// 通靈之術 (Summoning Jutsu): the palm hits the ground, a summoning circle of
// ink script spreads across the floor, a huge cloud of smoke bursts up, and
// out pops the summoned animal: a big, fluffy Pomeranian in a ninja headband.
// It bounces as it lands, tilts its head, wags its tail, blinks, and barks.

const DURATION_MS = 6200;
const BURST_AT = 450;
const POP_AT = 800;
const BLINK_AT = 2500;
const BARKS = [1700, 2000, 3800];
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

// A fluffy shape: an ellipse ringed with soft tufts, so its edge looks like
// fur rather than a line.
function fluff(c, x, y, rx, ry, color, tufts, seed) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < tufts; i++) {
    const a = (i / tufts) * Math.PI * 2 + seed;
    const wobble = 0.85 + 0.25 * Math.abs(Math.sin(i * 12.9898 + seed * 7));
    const r = Math.min(rx, ry) * 0.24 * wobble;
    c.beginPath();
    c.arc(x + Math.cos(a) * rx * 0.93, y + Math.sin(a) * ry * 0.93, r, 0, Math.PI * 2);
    c.fill();
  }
}

export function createSummoning({ canvas, ctx, onBurst, onBark, onEnd }) {
  const smoke = smokeSprite();
  const state = { active: false, startedAt: 0, until: 0, lastAt: 0, puffs: [], lines: [], burst: false, barked: new Set() };

  function activate() {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      lastAt: now,
      puffs: [],
      burst: false,
      barked: new Set(),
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

  // The Pomeranian, sitting on the summoning circle facing the camera.
  function drawPom(W, H, t) {
    if (t < POP_AT) return;
    const age = (t - POP_AT) / 1000;
    const leave = clamp01((DURATION_MS - 600 - t) / 500);
    if (leave <= 0) return;
    // Springy landing: overshoot, then settle.
    const pop = 1 + Math.exp(-age * 7) * Math.sin(age * 18) * 0.25 - Math.exp(-age * 12) * 0.6;
    const barking = BARKS.some((b) => t > b && t < b + 220);
    const R = H * 0.26 * Math.max(0.2, pop) * leave;
    const cx = W / 2, base = H * 0.9;
    const cy = base - R * 1.25 - (barking ? R * 0.08 : 0);
    const tilt = Math.sin(age * 2.2) * 0.12;
    const wag = Math.sin(age * 22) * 0.35;

    const ORANGE = "#f29a3a", DEEP = "#d9772a", CREAM = "#fde3bd";
    ctx.save();

    // Tail: a big plume curling up over the back, wagging.
    ctx.save();
    ctx.translate(cx + R * 0.7, cy + R * 0.45);
    ctx.rotate(-0.35 + wag);
    fluff(ctx, R * 0.25, -R * 0.6, R * 0.45, R * 0.55, DEEP, 14, 1.3);
    fluff(ctx, R * 0.25, -R * 0.6, R * 0.33, R * 0.4, ORANGE, 10, 2.1);
    ctx.restore();

    // Body and a cream chest ruff, then little front paws.
    fluff(ctx, cx, cy + R * 0.55, R * 0.82, R * 0.72, DEEP, 22, 0.4);
    fluff(ctx, cx, cy + R * 0.5, R * 0.7, R * 0.6, ORANGE, 18, 0.9);
    fluff(ctx, cx, cy + R * 0.45, R * 0.42, R * 0.42, CREAM, 14, 1.7);
    for (const side of [-1, 1]) {
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.ellipse(cx + side * R * 0.28, cy + R * 1.18, R * 0.16, R * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head, tilted.
    ctx.translate(cx, cy - R * 0.25);
    ctx.rotate(tilt);
    for (const side of [-1, 1]) {
      // Small pointed ears with pink insides.
      ctx.fillStyle = DEEP;
      ctx.beginPath();
      ctx.moveTo(side * R * 0.5, -R * 0.35);
      ctx.lineTo(side * R * 0.34, -R * 0.82);
      ctx.lineTo(side * R * 0.12, -R * 0.48);
      ctx.fill();
      ctx.fillStyle = "#f7b7a8";
      ctx.beginPath();
      ctx.moveTo(side * R * 0.42, -R * 0.42);
      ctx.lineTo(side * R * 0.33, -R * 0.68);
      ctx.lineTo(side * R * 0.2, -R * 0.48);
      ctx.fill();
    }
    fluff(ctx, 0, 0, R * 0.7, R * 0.62, ORANGE, 22, 0.2);
    fluff(ctx, 0, R * 0.18, R * 0.34, R * 0.26, CREAM, 12, 2.4);

    // Ninja headband with a metal plate.
    ctx.fillStyle = "#1f3a68";
    ctx.fillRect(-R * 0.6, -R * 0.36, R * 1.2, R * 0.16);
    ctx.fillStyle = "#c9d1da";
    ctx.strokeStyle = "#5c6570";
    ctx.lineWidth = Math.max(1, R * 0.015);
    ctx.fillRect(-R * 0.22, -R * 0.4, R * 0.44, R * 0.24);
    ctx.strokeRect(-R * 0.22, -R * 0.4, R * 0.44, R * 0.24);
    ctx.fillStyle = "#2a2f36";
    ctx.font = `800 ${R * 0.18}px "Shippori Mincho", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("忍", 0, -R * 0.28);

    // Big shiny eyes that blink once.
    const blink = Math.max(0.1, Math.min(1, Math.abs(t - BLINK_AT) / 120));
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#1a120c";
      ctx.beginPath();
      ctx.ellipse(side * R * 0.24, -R * 0.04, R * 0.1, R * 0.12 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      if (blink > 0.5) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(side * R * 0.24 - R * 0.03, -R * 0.08, R * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      // Blush.
      ctx.fillStyle = "rgba(255, 120, 120, 0.35)";
      ctx.beginPath();
      ctx.ellipse(side * R * 0.4, R * 0.12, R * 0.09, R * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose, mouth, and a tongue that shows when it barks.
    ctx.fillStyle = "#1a120c";
    ctx.beginPath();
    ctx.ellipse(0, R * 0.1, R * 0.07, R * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1a120c";
    ctx.lineWidth = Math.max(1.5, R * 0.025);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-R * 0.06, R * 0.17, R * 0.06, 0.2, Math.PI - 0.2);
    ctx.arc(R * 0.06, R * 0.17, R * 0.06, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = "#f07c8a";
    ctx.beginPath();
    ctx.ellipse(0, R * (barking ? 0.32 : 0.27), R * 0.06, R * (barking ? 0.1 : 0.06), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // "汪！" in a speech bubble while it barks.
    if (barking) {
      const bx = cx + R * 0.95, by = cy - R * 0.9;
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.strokeStyle = "#1a120c";
      ctx.lineWidth = Math.max(2, R * 0.025);
      ctx.beginPath();
      ctx.ellipse(bx, by, R * 0.42, R * 0.26, 0, 0, Math.PI * 2);
      ctx.moveTo(bx - R * 0.25, by + R * 0.18);
      ctx.lineTo(bx - R * 0.45, by + R * 0.4);
      ctx.lineTo(bx - R * 0.08, by + R * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#c8372d";
      ctx.font = `800 ${R * 0.26}px "Shippori Mincho", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("汪！", bx, by);
      ctx.restore();
    }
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
    for (const b of BARKS) {
      if (t >= b && !state.barked.has(b)) {
        state.barked.add(b);
        onBark();
      }
    }
    // Smoke billows up briefly, then thins out to reveal the dog.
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
    drawPom(W, H, t);
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
