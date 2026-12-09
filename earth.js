// 土遁·土流壁 (Earth Flow Wall): a wall of rock bursts up out of the ground in
// front of the signer with a rumble and a cloud of dust, stands for a while,
// then crumbles back down.
//
// The wall's face is painted once per cast onto an offscreen canvas: rows of
// irregular stones in earthy greys and browns, each lit from above, with
// cracks and grit, under a jagged top edge.

const DURATION_MS = 5200;
const RISE_MS = 650;
const CRUMBLE_FROM = 4000;

const clamp01 = (n) => Math.max(0, Math.min(1, n));

// Base gradient and stone tint per material.
const MATERIALS = {
  earth: { top: "#8a7d6b", bottom: "#4d4337", tone: [20, 8, -10] },
  sand: { top: "#d6bf8e", bottom: "#9c7f4c", tone: [60, 40, 0] },
  mud: { top: "#6e5a42", bottom: "#3a2c1d", tone: [0, -10, -25] },
};

function paintWall(w, h, material = MATERIALS.earth) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");

  // Jagged top edge, then everything is painted inside it.
  const top = [];
  for (let x = 0; x <= w; x += w / 24) top.push([x, h * (0.02 + Math.random() * 0.1)]);
  g.beginPath();
  g.moveTo(0, h);
  for (const [x, y] of top) g.lineTo(x, y);
  g.lineTo(w, h);
  g.closePath();
  g.save();
  g.clip();

  const base = g.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, material.top);
  base.addColorStop(1, material.bottom);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);

  // Rows of stones of uneven width and height.
  let y = 0;
  while (y < h) {
    const rowH = h * (0.09 + Math.random() * 0.06);
    let x = -Math.random() * w * 0.08;
    while (x < w) {
      const sw = w * (0.08 + Math.random() * 0.1);
      const shade = 90 + Math.random() * 50;
      const [tr, tg, tb] = material.tone;
      const tone = `rgb(${shade + tr}, ${shade + tg}, ${shade + tb})`;
      g.fillStyle = tone;
      g.beginPath();
      g.roundRect(x + 2, y + 2, sw - 4, rowH - 4, Math.min(sw, rowH) * 0.25);
      g.fill();
      // Light from above, shadow below.
      const lit = g.createLinearGradient(0, y, 0, y + rowH);
      lit.addColorStop(0, "rgba(255, 245, 225, 0.25)");
      lit.addColorStop(0.4, "rgba(255, 245, 225, 0)");
      lit.addColorStop(1, "rgba(20, 14, 8, 0.35)");
      g.fillStyle = lit;
      g.fill();
      g.strokeStyle = "rgba(25, 18, 12, 0.7)";
      g.lineWidth = Math.max(1.5, w * 0.003);
      g.stroke();
      x += sw;
    }
    y += rowH;
  }

  // Cracks running down the face.
  g.strokeStyle = "rgba(20, 14, 9, 0.8)";
  for (let i = 0; i < 9; i++) {
    let cx = Math.random() * w, cy = h * Math.random() * 0.4;
    g.lineWidth = Math.max(1, w * (0.002 + Math.random() * 0.002));
    g.beginPath();
    g.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      cx += (Math.random() - 0.5) * w * 0.05;
      cy += h * (0.05 + Math.random() * 0.08);
      g.lineTo(cx, cy);
    }
    g.stroke();
  }

  // Grit.
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(255, 240, 210, 0.12)" : "rgba(10, 6, 2, 0.18)";
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.restore();
  return c;
}

export function createEarthWall({ canvas, ctx, onRise, onCrumble, onEnd }) {
  const state = { active: false, startedAt: 0, until: 0, lastAt: 0, wall: null, dust: [], debris: [], crumbled: false };

  // Options: material (earth, sand, mud) and size: "wall", "low" (a waist
  // high barrier) or "huge" (a great wall filling the frame).
  function activate({ material = "earth", size = "wall" } = {}) {
    const now = performance.now();
    const W = canvas.width, H = canvas.height;
    const dims = { wall: [0.8, 0.6], low: [0.7, 0.32], huge: [1.05, 0.9] }[size] || [0.8, 0.6];
    Object.assign(state, {
      dims,
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      lastAt: now,
      wall: paintWall(Math.round(W * dims[0]), Math.round(H * dims[1]), MATERIALS[material] || MATERIALS.earth),
      dust: [],
      debris: [],
      crumbled: false,
    });
    onRise();
  }

  function puffDust(W, H, n) {
    for (let i = 0; i < n; i++) {
      state.dust.push({
        x: W * (0.1 + Math.random() * 0.8), y: H * (0.92 + Math.random() * 0.06),
        vx: (Math.random() - 0.5) * W * 0.25, vy: -H * (0.05 + Math.random() * 0.2),
        r: H * (0.04 + Math.random() * 0.06), life: 1,
      });
    }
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
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    const wall = state.wall;
    const ww = W * state.dims[0], wh = H * state.dims[1];

    // Rise fast with a little overshoot; sink and fade when it crumbles.
    const rise = clamp01(t / RISE_MS);
    const riseEase = 1 - (1 - rise) ** 3 + Math.sin(rise * Math.PI) * 0.04;
    const crumble = clamp01((t - CRUMBLE_FROM) / (DURATION_MS - CRUMBLE_FROM));
    const shown = riseEase * (1 - crumble * 0.7);
    if (t < RISE_MS) puffDust(W, H, Math.round(220 * dt));
    if (crumble > 0 && !state.crumbled) {
      state.crumbled = true;
      onCrumble();
      puffDust(W, H, 60);
    }
    // Chunks breaking off the top while it crumbles.
    if (crumble > 0 && crumble < 0.8) {
      for (let i = 0; i < Math.round(40 * dt); i++) {
        state.debris.push({
          x: W * 0.1 + Math.random() * ww, y: H - wh * shown,
          vx: (Math.random() - 0.5) * W * 0.1, vy: -H * Math.random() * 0.2,
          s: H * (0.015 + Math.random() * 0.03), rot: Math.random() * Math.PI, life: 1,
        });
      }
    }

    const x = (W - ww) / 2;
    const top = H - wh * shown;
    const shake = t < RISE_MS + 150 ? (Math.random() - 0.5) * H * 0.01 : 0;
    ctx.save();
    ctx.globalAlpha = 1 - crumble;
    // Shadow at the foot of the wall.
    ctx.fillStyle = "rgba(10, 8, 5, 0.35)";
    ctx.fillRect(x - W * 0.02, H - H * 0.03, ww + W * 0.04, H * 0.03);
    // Only the part above the ground shows, so it seems to come up through it.
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.drawImage(wall, x + shake, top, ww, wh);
    ctx.restore();

    ctx.save();
    for (const d of state.debris) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += H * 1.5 * dt;
      d.rot += dt * 4;
      d.life -= dt * 0.8;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = `rgba(110, 98, 82, ${Math.max(0, d.life)})`;
      ctx.fillRect(-d.s / 2, -d.s / 2, d.s, d.s * 0.8);
      ctx.restore();
    }
    state.debris = state.debris.filter((d) => d.life > 0 && d.y < H * 1.1);

    for (const d of state.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - 1.5 * dt;
      d.vy *= 1 - 1.5 * dt;
      d.r *= 1 + 0.6 * dt;
      d.life -= dt * 0.5;
      const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
      g.addColorStop(0, `rgba(170, 150, 120, ${0.45 * Math.max(0, d.life)})`);
      g.addColorStop(1, "rgba(150, 130, 100, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    state.dust = state.dust.filter((d) => d.life > 0);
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
