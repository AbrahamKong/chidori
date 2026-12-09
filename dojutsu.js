// 瞳術 (Dōjutsu): eye techniques drawn over the signer's own eyes.
//
// Each one opens with a close-up of a single huge eye as the pattern awakens,
// then the pattern sits on the signer's eyes (found by the face detector),
// glowing and leaving streaks of light as the head moves. Variants:
//   sharingan  寫輪眼: red iris, three tomoe spinning in one by one
//   mangekyo   萬花筒寫輪眼: the tomoe spin into a black pinwheel, then the
//              world turns red under a black moon (月讀)
//   rinnegan   輪迴眼: lavender iris with concentric rings, ripples spreading
//   byakugan   白眼: pale pupilless eyes with veins bulging at the temples

const DURATION_MS = 7500;
const CLOSEUP_MS = 1700;
const RIGHT_EYE = 0;
const LEFT_EYE = 1;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ease = (k) => 1 - (1 - k) ** 3;

const GLOW = {
  sharingan: [255, 40, 50],
  mangekyo: [255, 30, 40],
  rinnegan: [190, 150, 255],
  byakugan: [225, 225, 255],
};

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

// The iris pattern, centered at the origin with radius r. `k` is how far it
// has awakened (0 to 1) and `spin` its rotation.
function iris(c, variant, r, k, spin) {
  const red = variant === "sharingan" || variant === "mangekyo";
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
    g.addColorStop(1, "#bdb6d8");
  }
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = red ? "rgba(30, 0, 0, 0.9)" : "rgba(60, 40, 110, 0.7)";
  c.lineWidth = r * 0.06;
  c.stroke();

  if (red) {
    // The tomoe ring, then the pinwheel for the Mangekyō.
    c.strokeStyle = "rgba(40, 0, 0, 0.55)";
    c.lineWidth = r * 0.035;
    c.beginPath();
    c.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    c.stroke();
    const pin = variant === "mangekyo" ? clamp01((k - 0.55) / 0.3) : 0;
    c.fillStyle = "#0a0000";
    c.save();
    c.globalAlpha = 1 - pin;
    for (let i = 0; i < 3; i++) {
      if (k * 3.2 < i + 0.4 && variant === "sharingan") continue;
      const a = spin + (i * Math.PI * 2) / 3;
      tomoe(c, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.12, a);
    }
    c.restore();
    if (pin > 0) {
      // Itachi's pinwheel: three curved blades around a black core.
      c.save();
      c.globalAlpha = pin;
      c.rotate(spin);
      for (let i = 0; i < 3; i++) {
        c.rotate((Math.PI * 2) / 3);
        c.beginPath();
        c.moveTo(-r * 0.22, -r * 0.1);
        c.quadraticCurveTo(r * 0.2, -r * 0.75, r * 0.92, -r * 0.3);
        c.quadraticCurveTo(r * 0.45, -r * 0.3, r * 0.22, r * 0.12);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(10, 0, 0, 0.8)";
      c.lineWidth = r * 0.05;
      c.beginPath();
      c.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    c.fill();
  } else if (variant === "rinnegan") {
    c.strokeStyle = "rgba(40, 20, 80, 0.75)";
    c.lineWidth = r * 0.04;
    for (let i = 1; i <= 4; i++) {
      if (k * 4.5 < i) break;
      c.beginPath();
      c.arc(0, 0, r * (0.12 + i * 0.2), 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "rgba(30, 10, 60, 0.9)";
    c.beginPath();
    c.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    c.fill();
  } else {
    // Byakugan: no pupil, only faint lines toward the center.
    c.strokeStyle = "rgba(150, 140, 190, 0.35)";
    c.lineWidth = r * 0.03;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      c.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      c.stroke();
    }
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

export function createDojutsu({ canvas, ctx, video, getFaceDetector, onAwaken, onEnd }) {
  const state = { active: false, variant: "sharingan", startedAt: 0, until: 0, eyes: null, trails: [[], []], awakened: false };

  function activate({ variant = "sharingan" } = {}) {
    const now = performance.now();
    Object.assign(state, { active: true, variant, startedAt: now, until: now + DURATION_MS, eyes: null, trails: [[], []], awakened: false });
  }

  function updateEyes(now) {
    const detector = getFaceDetector();
    if (!detector || !video.videoWidth) return;
    const kps = detector.detectForVideo(video, now).detections?.[0]?.keypoints;
    if (!kps) return;
    const W = canvas.width, H = canvas.height;
    // The video is mirrored, so the signer's right eye is on the left.
    const next = [kps[RIGHT_EYE], kps[LEFT_EYE]].map((p) => ({ x: (1 - p.x) * W, y: p.y * H }));
    state.eyes = state.eyes ? state.eyes.map((e, i) => ({ x: e.x + (next[i].x - e.x) * 0.5, y: e.y + (next[i].y - e.y) * 0.5 })) : next;
  }

  // The opening close-up: one huge eye opens, its pattern awakens.
  function closeup(t, W, H) {
    const k = t / CLOSEUP_MS;
    const fadeIn = clamp01(k / 0.1), fadeOut = clamp01((1 - k) / 0.18);
    const a = fadeIn * fadeOut;
    ctx.save();
    ctx.globalAlpha = a;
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
      const spin = ease(awake) * Math.PI * 6;
      iris(ctx, state.variant, w * 0.2, awake, spin);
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
      const [r, g, b] = GLOW[state.variant];
      ctx.globalCompositeOperation = "lighter";
      const f = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
      f.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.6 * flash})`);
      f.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = f;
      ctx.fillRect(-w, -w, w * 2, w * 2);
    }
    ctx.restore();
  }

  // 月讀: the world goes red and black under a black moon.
  function tsukuyomi(t, W, H, fade) {
    const k = clamp01((t - CLOSEUP_MS) / 400) * clamp01((CLOSEUP_MS + 2600 - t) / 500) * fade;
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#ff1a1a";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(60, 0, 0, 0.35)";
    ctx.fillRect(0, 0, W, H);
    const mx = W * 0.8, my = H * 0.2, mr = H * 0.11;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 90, 90, 0.8)";
    ctx.lineWidth = H * 0.004;
    ctx.stroke();
    ctx.restore();
  }

  function onFace(t, W, H, fade) {
    if (!state.eyes) return;
    const [e0, e1] = state.eyes;
    const d = Math.hypot(e1.x - e0.x, e1.y - e0.y);
    if (d < 10) return;
    const roll = Math.atan2(e1.y - e0.y, e1.x - e0.x);
    const appear = clamp01((t - CLOSEUP_MS * 0.8) / 400) * fade;
    if (appear <= 0) return;
    const [r, g, b] = GLOW[state.variant];
    const ir = d * 0.1;
    const spin = state.variant === "rinnegan" || state.variant === "byakugan" ? 0 : t / 900;

    // Light streaks trailing the eyes as the head moves.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    state.eyes.forEach((e, i) => {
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
          const p = ((t / 1400 + i / 3) % 1);
          ctx.strokeStyle = `rgba(190, 150, 255, ${0.5 * (1 - p) * appear})`;
          ctx.lineWidth = ir * 0.25;
          ctx.beginPath();
          ctx.arc(e.x, e.y, ir * (1.2 + p * 8), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Byakugan veins bulging from the outer corners toward the temples.
    if (state.variant === "byakugan") {
      const grow = ease(clamp01((t - CLOSEUP_MS * 0.8) / 700)) * fade;
      ctx.save();
      ctx.strokeStyle = `rgba(90, 70, 110, ${0.75 * grow})`;
      ctx.lineCap = "round";
      state.eyes.forEach((e, i) => {
        const out = i === 0 ? -1 : 1;
        for (let v = 0; v < 6; v++) {
          let x = e.x + out * d * 0.18, y = e.y + (v - 2.5) * d * 0.05;
          let a = (out < 0 ? Math.PI : 0) + roll + (v - 2.5) * 0.35;
          ctx.lineWidth = d * 0.018;
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let s = 0; s < 6 * grow; s++) {
            a += Math.sin(v * 7 + s * 3) * 0.22;
            x += Math.cos(a) * d * 0.06;
            y += Math.sin(a) * d * 0.06;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // The irises, clipped to an eye opening so the lids cover them a little.
    for (const e of state.eyes) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(roll);
      almond(ctx, d * 0.46, d * 0.2);
      ctx.clip();
      ctx.globalAlpha = appear;
      iris(ctx, state.variant, ir, 1, spin);
      ctx.restore();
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
    const fade = clamp01((state.until - now) / 700);
    updateEyes(now);
    if (!state.awakened && t > CLOSEUP_MS * 0.45) {
      state.awakened = true;
      onAwaken(state.variant);
    }
    if (state.variant === "mangekyo") tsukuyomi(t, W, H, fade);
    onFace(t, W, H, fade);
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
