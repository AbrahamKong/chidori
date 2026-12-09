// 瞳術 (Dōjutsu): eye techniques drawn over the signer's own eyes.
//
// Each one opens with a close-up of a single huge eye as the pattern awakens,
// then the pattern sits on the signer's eyes (found by the face detector),
// glowing and leaving streaks of light as the head moves. Variants:
//   sharingan  寫輪眼: red iris, three tomoe spinning in one by one
//   rinnegan   輪迴眼: lavender iris with concentric rings, ripples spreading
//   byakugan   白眼: pale pupilless eyes with a soft white glow
// and every Mangekyō Sharingan (see MANGEKYO): the tomoe spin into the
// owner's own pattern, then the owner's technique plays out.

const DURATION_MS = 8000;
const CLOSEUP_MS = 1700;
const RIGHT_EYE = 0;
const LEFT_EYE = 1;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ease = (k) => 1 - (1 - k) ** 3;
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const INK = "#0a0000";

// Mangekyō patterns, which eyes have one, and the technique each shows.
// `eyes`: both, or only the signer's right or left eye (Obito and Kakashi
// each carried one of the same pair).
const MANGEKYO = {
  itachi: { eyes: "both", ability: "tsukuyomi" },
  sasuke: { eyes: "both", ability: "amaterasu" },
  sasukeEternal: { eyes: "both", ability: "kagutsuchi" },
  madara: { eyes: "both", ability: "pressure" },
  madaraEternal: { eyes: "both", ability: "meteor" },
  obito: { eyes: "right", ability: "kamuiSelf" },
  kakashi: { eyes: "left", ability: "kamui" },
  shisui: { eyes: "both", ability: "crows" },
  izuna: { eyes: "both", ability: "pressure" },
};

const glowOf = (variant) => (variant === "rinnegan" ? [190, 150, 255] : variant === "byakugan" ? [225, 225, 255] : [255, 35, 45]);

// A tomoe: a round head with a tail curling back along the ring.
function tomoe(c, x, y, r, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.moveTo(r, 0);
  c.quadraticCurveTo(r * 1.2, r * 2.2, -r * 0.4, r * 3);
  c.quadraticCurveTo(r * 0.6, r * 1.8, -r * 0.2, r * 0.95);
  c.fill();
  c.restore();
}

// A curved blade from radius r0 at angle a out to a point at radius r1,
// sweeping `bend` radians; `baseW` and `bulge` are its half-widths (in
// radians) at the base and the middle.
function blade(c, a, r0, r1, bend, baseW, bulge) {
  const mid = (r0 + r1) / 2, am = a + bend * 0.45;
  c.beginPath();
  c.moveTo(...polar(r0, a - baseW));
  c.quadraticCurveTo(...polar(mid, am - bulge), ...polar(r1, a + bend));
  c.quadraticCurveTo(...polar(mid, am + bulge), ...polar(r0, a + baseW));
  c.closePath();
  c.fill();
}

const disk = (c, r, color) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
};
const ring = (c, r, width, color) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();
};
const thirds = (fn) => [0, 1, 2].forEach((i) => fn((i * Math.PI * 2) / 3));

function itachiBlades(c, r) {
  for (let i = 0; i < 3; i++) {
    c.rotate((Math.PI * 2) / 3);
    c.beginPath();
    c.moveTo(-r * 0.22, -r * 0.1);
    c.quadraticCurveTo(r * 0.2, -r * 0.75, r * 0.92, -r * 0.3);
    c.quadraticCurveTo(r * 0.45, -r * 0.3, r * 0.22, r * 0.12);
    c.closePath();
    c.fill();
  }
}

// Each Mangekyō, drawn in black on the red iris.
const PATTERNS = {
  // Itachi: three curved blades around a black core, inside a ring.
  itachi(c, r) {
    c.fillStyle = INK;
    itachiBlades(c, r);
    disk(c, r * 0.3, INK);
    ring(c, r * 0.62, r * 0.05, "rgba(10, 0, 0, 0.8)");
  },
  // Sasuke: a red-centered core with three long blades hooking outward.
  sasuke(c, r) {
    c.fillStyle = INK;
    thirds((a) => blade(c, a, r * 0.26, r * 0.96, 0.75, 0.75, 0.42));
    disk(c, r * 0.32, INK);
    disk(c, r * 0.2, "#d0101c");
  },
  // Sasuke's Eternal: his blades laid over Itachi's, outlined in red.
  sasukeEternal(c, r) {
    c.fillStyle = INK;
    itachiBlades(c, r);
    c.save();
    c.rotate(Math.PI / 3);
    thirds((a) => blade(c, a, r * 0.26, r * 0.96, 0.75, 0.75, 0.42));
    c.strokeStyle = "#e0202a";
    c.lineWidth = r * 0.03;
    thirds((a) => {
      const mid = r * 0.61, am = a + 0.34;
      c.beginPath();
      c.moveTo(...polar(r * 0.26, a - 0.75));
      c.quadraticCurveTo(...polar(mid, am - 0.42), ...polar(r * 0.96, a + 0.75));
      c.quadraticCurveTo(...polar(mid, am + 0.42), ...polar(r * 0.26, a + 0.75));
      c.stroke();
    });
    c.restore();
    disk(c, r * 0.32, INK);
    ring(c, r * 0.26, r * 0.03, "#e0202a");
  },
  // Madara: three leaves joined by a black ring around a red band.
  madara(c, r) {
    c.fillStyle = INK;
    thirds((a) => blade(c, a, r * 0.28, r * 0.93, 0.35, 0.06, 0.34));
    ring(c, r * 0.3, r * 0.08, INK);
  },
  // Madara's Eternal: his leaves with Izuna's spikes between them.
  madaraEternal(c, r) {
    PATTERNS.madara(c, r);
    c.fillStyle = INK;
    thirds((a) => blade(c, a + Math.PI / 3, r * 0.3, r * 0.98, 0.25, 0.09, 0.07));
  },
  // Obito and Kakashi: three sickles off a ring, red inside.
  obito(c, r) {
    c.fillStyle = INK;
    thirds((a) => blade(c, a, r * 0.3, r * 0.95, 1.4, 0.5, 0.24));
    disk(c, r * 0.34, INK);
    disk(c, r * 0.21, "#d0101c");
  },
  kakashi(c, r) {
    PATTERNS.obito(c, r);
  },
  // Shisui: a four-bladed pinwheel around a red core.
  shisui(c, r) {
    c.fillStyle = INK;
    for (let i = 0; i < 4; i++) blade(c, (i * Math.PI) / 2, r * 0.14, r * 0.95, 0.9, 0.7, 0.32);
    disk(c, r * 0.17, "#d0101c");
  },
  // Izuna: three thin, sharp crescents.
  izuna(c, r) {
    c.fillStyle = INK;
    thirds((a) => blade(c, a, r * 0.16, r * 0.97, 1.0, 0.3, 0.13));
    disk(c, r * 0.2, INK);
  },
};

// The iris, centered at the origin with radius r. `k` is how far it has
// awakened (0 to 1) and `spin` its rotation.
function iris(c, variant, r, k, spin) {
  const red = variant === "sharingan" || variant in MANGEKYO;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  if (red) {
    g.addColorStop(0, "#ff3a3a");
    g.addColorStop(0.7, "#d0101c");
    g.addColorStop(1, "#6a0008");
  } else if (variant === "rinnegan") {
    g.addColorStop(0, "#e6dcff");
    g.addColorStop(0.7, "#b8a2ee");
    g.addColorStop(1, "#7a62c0");
  } else {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.7, "#ece8f8");
    g.addColorStop(1, "#c8c2e0");
  }
  disk(c, r, g);
  ring(c, r, r * 0.06, red ? "rgba(30, 0, 0, 0.9)" : "rgba(60, 40, 110, 0.5)");

  if (red) {
    // The tomoe first; a Mangekyō then turns into its own pattern.
    const pin = variant in MANGEKYO ? clamp01((k - 0.55) / 0.3) : 0;
    if (pin < 1) {
      c.save();
      c.globalAlpha = 1 - pin;
      ring(c, r * 0.55, r * 0.035, "rgba(40, 0, 0, 0.55)");
      c.fillStyle = INK;
      for (let i = 0; i < 3; i++) {
        if (k * 3.2 < i + 0.4 && variant === "sharingan") continue;
        const a = spin + (i * Math.PI * 2) / 3;
        tomoe(c, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.12, a);
      }
      disk(c, r * 0.18, INK);
      c.restore();
    }
    if (pin > 0) {
      c.save();
      c.globalAlpha = pin;
      c.rotate(spin);
      PATTERNS[variant](c, r);
      c.restore();
      disk(c, r * 0.1, INK);
    }
  } else if (variant === "rinnegan") {
    for (let i = 1; i <= 4; i++) {
      if (k * 4.5 < i) break;
      ring(c, r * (0.12 + i * 0.2), r * 0.04, "rgba(40, 20, 80, 0.75)");
    }
    disk(c, r * 0.1, "rgba(30, 10, 60, 0.9)");
  }
  // Wet highlight.
  c.fillStyle = "rgba(255, 255, 255, 0.75)";
  c.beginPath();
  c.ellipse(-r * 0.35, -r * 0.38, r * 0.13, r * 0.09, -0.6, 0, Math.PI * 2);
  c.fill();
}

// An almond eye opening, centered at the origin, `w` wide and `h` tall.
function almond(c, w, h) {
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.bezierCurveTo(-w * 0.25, -h * 0.95, w * 0.25, -h * 0.95, w / 2, -h * 0.1);
  c.bezierCurveTo(w * 0.25, h * 0.75, -w * 0.25, h * 0.75, -w / 2, 0);
  c.closePath();
}

function crow(c, x, y, s, flap, dir) {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  c.fillStyle = "#050305";
  c.beginPath();
  c.ellipse(0, 0, s * 0.5, s * 0.18, -0.1, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(s * 0.45, -s * 0.08, s * 0.14, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(s * 0.55, -s * 0.1);
  c.lineTo(s * 0.78, -s * 0.03);
  c.lineTo(s * 0.55, 0);
  c.fill();
  c.beginPath();
  c.moveTo(-s * 0.45, 0);
  c.lineTo(-s * 0.8, -s * 0.12);
  c.lineTo(-s * 0.78, s * 0.12);
  c.fill();
  const wy = Math.sin(flap) * s * 0.7;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(-s * 0.15, 0);
    c.quadraticCurveTo(-s * 0.1, side * wy * 0.5 - s * 0.2, -s * 0.5, side * wy - s * 0.1);
    c.quadraticCurveTo(s * 0.05, side * wy * 0.4, s * 0.2, 0);
    c.fill();
  }
  c.restore();
}

export function createDojutsu({ canvas, ctx, video, getFaceDetector, onAwaken, onAbility, onEnd }) {
  const state = { active: false, variant: "sharingan", startedAt: 0, until: 0, eyes: null, trails: [[], []], awakened: false, abilityStarted: false, flames: [], crows: [] };
  const snap = document.createElement("canvas");
  const sctx = snap.getContext("2d");
  // A fixed rocky outline for the meteor.
  const ROCK = Array.from({ length: 64 }, (_, i) => 0.93 + 0.04 * Math.sin(i * 0.7) + 0.03 * Math.cos(i * 1.9));

  function activate({ variant = "sharingan" } = {}) {
    const now = performance.now();
    Object.assign(state, {
      active: true, variant, startedAt: now, until: now + DURATION_MS, eyes: null, trails: [[], []],
      awakened: false, abilityStarted: false, flames: [], crows: [], crowClock: 0,
    });
  }

  function updateEyes(now) {
    const detector = getFaceDetector();
    if (!detector || !video.videoWidth) return;
    const kps = detector.detectForVideo(video, now).detections?.[0]?.keypoints;
    if (!kps) return;
    const W = canvas.width, H = canvas.height;
    // The video is mirrored, so flip x.
    const next = [kps[RIGHT_EYE], kps[LEFT_EYE]].map((p) => ({ x: (1 - p.x) * W, y: p.y * H }));
    state.eyes = state.eyes ? state.eyes.map((e, i) => ({ x: e.x + (next[i].x - e.x) * 0.5, y: e.y + (next[i].y - e.y) * 0.5 })) : next;
  }

  // Where the face is, and how big, for techniques centered on it.
  function focus(W, H) {
    if (!state.eyes) return { x: W / 2, y: H * 0.4, d: H * 0.1 };
    const [a, b] = state.eyes;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)) };
  }

  // The opening close-up: one huge eye opens, its pattern awakens.
  function closeup(t, W, H) {
    const k = t / CLOSEUP_MS;
    const fadeIn = clamp01(k / 0.1), fadeOut = clamp01((1 - k) / 0.18);
    ctx.save();
    ctx.globalAlpha = fadeIn * fadeOut;
    ctx.fillStyle = "#050008";
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2);
    const w = Math.min(W * 0.5, H * 0.95), open = ease(clamp01((k - 0.05) / 0.2));
    const h = w * 0.36 * open;
    // Skin shading around the eye.
    const skin = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.7);
    skin.addColorStop(0, "rgba(120, 85, 70, 0.9)");
    skin.addColorStop(1, "rgba(20, 10, 10, 0)");
    ctx.fillStyle = skin;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    if (h > 1) {
      ctx.save();
      almond(ctx, w, h);
      ctx.clip();
      const sclera = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      sclera.addColorStop(0, "#f4eeea");
      sclera.addColorStop(1, "#b89c98");
      ctx.fillStyle = sclera;
      ctx.fillRect(-w, -w, w * 2, w * 2);
      // The tomoe spin fast as it awakens, then settle.
      const awake = clamp01((k - 0.2) / 0.55);
      iris(ctx, state.variant, w * 0.2, awake, ease(awake) * Math.PI * 6);
      // Shadow under the upper lid.
      const lid = ctx.createLinearGradient(0, -h, 0, h * 0.2);
      lid.addColorStop(0, "rgba(40, 15, 15, 0.75)");
      lid.addColorStop(1, "rgba(40, 15, 15, 0)");
      ctx.fillStyle = lid;
      ctx.fillRect(-w, -w, w * 2, w + h * 0.2);
      ctx.restore();
      // Lid line and lashes.
      ctx.strokeStyle = "rgba(20, 6, 6, 0.95)";
      ctx.lineWidth = w * 0.014;
      ctx.lineCap = "round";
      almond(ctx, w, h);
      ctx.stroke();
      ctx.lineWidth = w * 0.006;
      // Lashes along the upper lid, longer and sweeping out toward the corner.
      const bez = (u, a, b, c, d) => (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d;
      for (let i = 0; i < 11; i++) {
        const u = 0.35 + i * 0.06;
        const x = bez(u, -w / 2, -w * 0.25, w * 0.25, w / 2), y = bez(u, 0, -h * 0.95, -h * 0.95, -h * 0.1);
        const len = w * (0.03 + u * 0.03);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.2, y - len, x + len * (0.3 + u), y - len * 1.1);
        ctx.stroke();
      }
    }
    // The awakening flash.
    const flash = clamp01(1 - Math.abs(k - 0.45) / 0.08);
    if (flash > 0) {
      const [r, g, b] = glowOf(state.variant);
      ctx.globalCompositeOperation = "lighter";
      const f = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
      f.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.6 * flash})`);
      f.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = f;
      ctx.fillRect(-w, -w, w * 2, w * 2);
    }
    ctx.restore();
  }

  // ---------- Mangekyō techniques ----------

  // 月讀: the world goes red and black under a black moon.
  function tsukuyomi(k, W, H) {
    ctx.save();
    ctx.globalAlpha = k;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#ff1a1a";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(60, 0, 0, 0.35)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(W * 0.8, H * 0.2, H * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 90, 90, 0.8)";
    ctx.lineWidth = H * 0.004;
    ctx.stroke();
    ctx.restore();
  }

  // Black flames: tongues of black fire with a dark crimson rim.
  function blackFlames(dt, t, k) {
    ctx.save();
    for (const f of state.flames) {
      f.life -= dt * f.decay;
      f.y += f.vy * dt;
      f.x += f.vx * dt;
      if (f.life <= 0) continue;
      const s = f.size * (0.5 + f.life * 0.6), flick = Math.sin(t / 70 + f.seed) * s * 0.25;
      const g = ctx.createRadialGradient(f.x, f.y - s * 0.5, 0, f.x, f.y - s * 0.5, s * 1.6);
      g.addColorStop(0, "rgba(0, 0, 0, 0.95)");
      g.addColorStop(0.65, "rgba(15, 0, 12, 0.85)");
      g.addColorStop(1, "rgba(110, 0, 30, 0)");
      ctx.globalAlpha = clamp01(f.life * 1.5) * k;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(f.x - s * 0.6, f.y);
      ctx.quadraticCurveTo(f.x - s * 0.55, f.y - s * 1.2, f.x + flick, f.y - s * 2.3);
      ctx.quadraticCurveTo(f.x + s * 0.55, f.y - s * 1.2, f.x + s * 0.6, f.y);
      ctx.arc(f.x, f.y, s * 0.6, 0, Math.PI);
      ctx.fill();
    }
    ctx.restore();
    state.flames = state.flames.filter((f) => f.life > 0);
  }

  // 天照: black flames catch where the gaze falls and spread across it.
  function amaterasu(k, p, dt, t, W, H) {
    const spread = W * (0.1 + 0.45 * ease(clamp01(p * 2)));
    if (p < 0.85) {
      for (let i = 0; i < 6; i++) {
        state.flames.push({ x: W / 2 + (Math.random() - 0.5) * spread, y: H * 0.95 - Math.random() * H * 0.08, vx: 0, vy: -H * 0.08, size: H * (0.04 + Math.random() * 0.05), life: 1, decay: 0.9 + Math.random() * 0.6, seed: Math.random() * 9 });
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, spread * 0.8);
    g.addColorStop(0, `rgba(140, 0, 40, ${0.35 * k})`);
    g.addColorStop(1, "rgba(140, 0, 40, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    blackFlames(dt, t, k);
  }

  // 炎遁·加具土命: black flames shaped into a ring turning around the head.
  function kagutsuchi(k, p, dt, t, W, H) {
    const f = focus(W, H), R = f.d * 2.6;
    if (p < 0.85) {
      for (let i = 0; i < 6; i++) {
        const a = t / 380 + (i * Math.PI * 2) / 6 + Math.random() * 0.3;
        state.flames.push({ x: f.x + Math.cos(a) * R, y: f.y + Math.sin(a) * R * 0.9, vx: -Math.sin(a) * R * 0.8, vy: Math.cos(a) * R * 0.7 - H * 0.03, size: f.d * (0.35 + Math.random() * 0.3), life: 1, decay: 1.6, seed: Math.random() * 9 });
      }
    }
    blackFlames(dt, t, k);
  }

  // 神威: space twists into a spiral and is sucked into its center.
  function kamui(k, p, W, H, cx, cy) {
    if (snap.width !== W || snap.height !== H) {
      snap.width = W;
      snap.height = H;
    }
    sctx.clearRect(0, 0, W, H);
    sctx.drawImage(canvas, 0, 0);
    const s = Math.sin(Math.PI * p) * k;
    const R = H * 0.38, N = 14;
    ctx.save();
    for (let i = N; i >= 1; i--) {
      const u = i / N, inner = 1 - u;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R * u, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, cy);
      ctx.rotate(s * 5 * inner ** 1.6);
      const z = 1 + s * 1.2 * inner;
      ctx.scale(z, z);
      ctx.translate(-cx, -cy);
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
    }
    // Spiral streaks and the dark core.
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.35 * s})`;
    ctx.lineWidth = H * 0.006;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let j = 0; j <= 40; j++) {
        const u = j / 40, a = arm * ((Math.PI * 2) / 3) + u * 7 + p * 12;
        const [x, y] = polar(R * u, a);
        j ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y);
      }
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.35);
    g.addColorStop(0, `rgba(0, 0, 0, ${0.9 * s})`);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
  }

  // Madara and Izuna: waves of crimson chakra pressure.
  function pressure(k, t, W, H) {
    const f = focus(W, H);
    ctx.save();
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, "rgba(120, 0, 0, 0)");
    v.addColorStop(1, `rgba(120, 0, 0, ${0.55 * k})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const q = (t / 1100 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255, 40, 40, ${0.55 * (1 - q) * k})`;
      ctx.lineWidth = H * 0.012 * (1 - q);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.d * 0.5 + q * H * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 天碍震星: a vast meteor descends out of the sky.
  function meteor(k, p, W, H) {
    const R = H * 0.5, x = W * 0.55, y = -R * 1.3 + ease(p) * R * 1.55;
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.45 * ease(p) * k})`;
    ctx.fillRect(0, 0, W, H);
    // Burning trail above it.
    ctx.globalCompositeOperation = "lighter";
    const trail = ctx.createLinearGradient(0, y - R * 2, 0, y);
    trail.addColorStop(0, "rgba(255, 120, 30, 0)");
    trail.addColorStop(1, `rgba(255, 120, 30, ${0.45 * k})`);
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(x - R * 0.9, y);
    ctx.lineTo(x - R * 0.4, y - R * 2.2);
    ctx.lineTo(x + R * 0.4, y - R * 2.2);
    ctx.lineTo(x + R * 0.9, y);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = k;
    const rock = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
    rock.addColorStop(0, "#7a6d64");
    rock.addColorStop(0.7, "#3c332e");
    rock.addColorStop(1, "#1c1512");
    ctx.fillStyle = rock;
    ctx.beginPath();
    ROCK.forEach((m, i) => {
      const [px, py] = polar(R * m, (i / ROCK.length) * Math.PI * 2);
      i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(20, 14, 12, 0.6)";
    for (const [cx, cy, cr] of [[-0.3, -0.2, 0.16], [0.25, 0.1, 0.22], [-0.05, 0.45, 0.12], [0.4, -0.4, 0.1]]) {
      ctx.beginPath();
      ctx.ellipse(x + cx * R, y + cy * R, cr * R, cr * R * 0.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing underside where it tears through the air.
    ctx.globalCompositeOperation = "lighter";
    const rim = ctx.createRadialGradient(x, y + R * 0.4, R * 0.5, x, y + R * 0.4, R * 1.1);
    rim.addColorStop(0, "rgba(255, 140, 40, 0)");
    rim.addColorStop(0.7, `rgba(255, 120, 30, ${0.5 * k})`);
    rim.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(x, y + R * 0.4, R * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 別天神: a murder of crows bursts out and scatters.
  function crows(k, dt, t, W, H) {
    const f = focus(W, H);
    // Crows burst out in waves, then wheel off across the room.
    state.crowClock = (state.crowClock ?? 0) - dt;
    if (state.crowClock <= 0 && t < DURATION_MS - 2500) {
      state.crowClock = 0.45;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
        const speed = H * (0.2 + Math.random() * 0.25);
        state.crows.push({ x: f.x, y: f.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, turn: (Math.random() - 0.5) * 1.2, size: H * (0.025 + Math.random() * 0.03), seed: Math.random() * 9, delay: Math.random() * 0.3 });
      }
    }
    state.crows = state.crows.filter((c) => c.x > -W * 0.2 && c.x < W * 1.2 && c.y > -H * 0.3 && c.y < H * 1.2);
    ctx.save();
    ctx.globalAlpha = k;
    for (const c of state.crows) {
      if ((c.delay -= dt) > 0) continue;
      const a = c.turn * dt, vx = c.vx;
      c.vx = vx * Math.cos(a) - c.vy * Math.sin(a);
      c.vy = vx * Math.sin(a) + c.vy * Math.cos(a);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.size *= 1 + dt * 0.5;
      crow(ctx, c.x, c.y, c.size, t / 60 + c.seed, Math.sign(c.vx) || 1);
    }
    ctx.restore();
  }

  function ability(t, dt, W, H, fade) {
    const spec = MANGEKYO[state.variant];
    if (!spec || t < CLOSEUP_MS) return;
    if (!state.abilityStarted) {
      state.abilityStarted = true;
      onAbility?.(spec.ability);
    }
    const p = clamp01((t - CLOSEUP_MS) / (DURATION_MS - CLOSEUP_MS));
    const k = clamp01((t - CLOSEUP_MS) / 400) * fade;
    switch (spec.ability) {
      case "tsukuyomi":
        tsukuyomi(k * clamp01((CLOSEUP_MS + 3200 - t) / 500), W, H);
        break;
      case "amaterasu":
        amaterasu(k, p, dt, t, W, H);
        break;
      case "kagutsuchi":
        kagutsuchi(k, p, dt, t, W, H);
        break;
      case "kamuiSelf": {
        const f = focus(W, H);
        kamui(k, p, W, H, f.x, f.y);
        break;
      }
      case "kamui": {
        // Kakashi's reaches out to a point across the room.
        const f = focus(W, H);
        kamui(k, p, W, H, f.x > W / 2 ? W * 0.27 : W * 0.73, H * 0.45);
        break;
      }
      case "pressure":
        pressure(k, t, W, H);
        break;
      case "meteor":
        meteor(k, p, W, H);
        break;
      case "crows":
        crows(k, dt, t, W, H);
        break;
    }
  }

  function onFace(t, W, H, fade) {
    if (!state.eyes) return;
    const [e0, e1] = state.eyes;
    const d = Math.hypot(e1.x - e0.x, e1.y - e0.y);
    if (d < 10) return;
    const roll = Math.atan2(e1.y - e0.y, e1.x - e0.x);
    const appear = clamp01((t - CLOSEUP_MS * 0.8) / 400) * fade;
    if (appear <= 0) return;
    const [r, g, b] = glowOf(state.variant);
    const ir = d * 0.1;
    const spin = state.variant === "rinnegan" || state.variant === "byakugan" ? 0 : t / 900;
    const which = MANGEKYO[state.variant]?.eyes ?? "both";
    const lit = state.eyes.map((e, i) => which === "both" || (which === "right" ? i === RIGHT_EYE : i === LEFT_EYE));

    // Light streaks trailing the eyes as the head moves.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    state.eyes.forEach((e, i) => {
      if (!lit[i]) return;
      const trail = state.trails[i];
      trail.push({ x: e.x, y: e.y });
      if (trail.length > 14) trail.shift();
      for (let j = 1; j < trail.length; j++) {
        const u = j / trail.length;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.5 * u * appear})`;
        ctx.lineWidth = ir * 0.9 * u;
        ctx.beginPath();
        ctx.moveTo(trail[j - 1].x, trail[j - 1].y);
        ctx.lineTo(trail[j].x, trail[j].y);
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, ir * 4);
      glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.55 * appear})`);
      glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(e.x - ir * 4, e.y - ir * 4, ir * 8, ir * 8);
    });
    ctx.restore();

    // Rinnegan ripples spreading from the eyes.
    if (state.variant === "rinnegan") {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const e of state.eyes) {
        for (let i = 0; i < 3; i++) {
          const p = (t / 1400 + i / 3) % 1;
          ctx.strokeStyle = `rgba(190, 150, 255, ${0.5 * (1 - p) * appear})`;
          ctx.lineWidth = ir * 0.25;
          ctx.beginPath();
          ctx.arc(e.x, e.y, ir * (1.2 + p * 8), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // The irises, clipped to an eye opening so the lids cover them a little.
    state.eyes.forEach((e, i) => {
      if (!lit[i]) return;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(roll);
      almond(ctx, d * 0.46, d * 0.2);
      ctx.clip();
      ctx.globalAlpha = appear;
      iris(ctx, state.variant, ir, 1, spin);
      ctx.restore();
    });
  }

  let lastAt = 0;
  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.flames = [];
      state.crows = [];
      onEnd();
      return;
    }
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - (lastAt || now)) / 1000);
    lastAt = now;
    const fade = clamp01((state.until - now) / 700);
    updateEyes(now);
    if (!state.awakened && t > CLOSEUP_MS * 0.45) {
      state.awakened = true;
      onAwaken(state.variant);
    }
    // Kamui warps the picture itself, so it runs after the eyes are drawn.
    const warps = MANGEKYO[state.variant]?.ability.startsWith("kamui");
    if (!warps) ability(t, dt, W, H, fade);
    onFace(t, W, H, fade);
    if (warps) ability(t, dt, W, H, fade);
    if (t < CLOSEUP_MS) closeup(t, W, H);
  }

  return {
    activate,
    draw,
    get active() {
      return state.active;
    },
  };
}
