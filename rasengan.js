// 螺旋丸 (Rasengan): a spinning sphere of chakra held above the open palm.
//
// The sphere is a soft blue ball with a bright rim. Inside it, swirl strokes
// race around on orbits tilted at different angles, which reads as a 3D ball
// spinning in every direction; a few wind rings orbit just outside. Like
// Chidori it gets a blurred bloom layer and lights the scene around the hand.

const DURATION_MS = 10000;
const SWIRLS = 34;
const RINGS = 3;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));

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

export function createRasengan({ canvas, ctx, getHands, onEnd }) {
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
    swirls: [],
    rings: [],
  };

  function activate() {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      swirls: randomOrbits(SWIRLS, 0.25, 0.98),
      rings: randomOrbits(RINGS, 1.12, 1.3),
    });
  }

  const toPx = (p) => ({ x: p.x * canvas.width, y: p.y * canvas.height });

  // Hold the ball just above the palm, toward the fingers, on the signer's
  // right hand when both are visible (the right side of the mirrored view).
  function updateAnchor() {
    const hands = getHands();
    if (!hands.length) return;
    const hand = hands.reduce((best, h) => (h[0].x > best[0].x ? h : best));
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
    const x = cx + ((knuckle.x - wrist.x) / len) * size * 0.35;
    const y = cy + ((knuckle.y - wrist.y) / len) * size * 0.35;
    if (state.hasAnchor) {
      state.x += (x - state.x) * 0.45;
      state.y += (y - state.y) * 0.45;
      state.size += (size - state.size) * 0.25;
    } else {
      Object.assign(state, { x, y, size, hasAnchor: true });
    }
  }

  function drawSwirls(c, R, t, alpha, widthScale, color) {
    c.strokeStyle = color;
    c.lineCap = "round";
    for (const o of state.swirls) {
      c.globalAlpha = alpha * (0.45 + 0.55 * (1 - o.r));
      c.lineWidth = o.width * widthScale;
      strokeOrbit(c, o, R, o.phase + t * o.speed, o.span);
    }
    for (const o of state.rings) {
      c.globalAlpha = alpha * 0.7;
      c.lineWidth = 1.2 * widthScale;
      strokeOrbit(c, o, R, o.phase + t * o.speed * 0.6, Math.PI * 1.4);
    }
    c.globalAlpha = 1;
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
    const t = (now - state.startedAt) / 1000;
    // The ball spins up from a point over the first half second.
    const grow = clamp01(t / 0.5);
    const fade = clamp01((state.until - now) / 500);
    const R = Math.max(state.size, 20) * 0.85 * (0.15 + 0.85 * grow) * (0.97 + Math.random() * 0.06);
    const scale = R / 50;
    const { x, y } = state;

    // Blue light on the scene around the ball.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const ambient = ctx.createRadialGradient(x, y, 0, x, y, R * 5);
    ambient.addColorStop(0, `rgba(70, 150, 255, ${0.3 * fade})`);
    ambient.addColorStop(1, "rgba(30, 80, 220, 0)");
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
    gctx.setTransform(0.5, 0, 0, 0.5, x * 0.5, y * 0.5);
    gctx.globalCompositeOperation = "lighter";
    const haze = gctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.3);
    haze.addColorStop(0, `rgba(170, 215, 255, ${fade})`);
    haze.addColorStop(1, "rgba(50, 110, 255, 0)");
    gctx.fillStyle = haze;
    gctx.beginPath();
    gctx.arc(0, 0, R * 1.3, 0, Math.PI * 2);
    gctx.fill();
    drawSwirls(gctx, R, t, fade, 4 * scale, "rgb(110, 180, 255)");

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (supportsFilter) {
      ctx.filter = `blur(${8 * scale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = `blur(${24 * scale}px)`;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.filter = "none";
    } else {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // The ball itself: translucent blue body, bright core, brighter rim.
    ctx.save();
    ctx.translate(x, y);
    const body = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    body.addColorStop(0, `rgba(240, 250, 255, ${0.95 * fade})`);
    body.addColorStop(0.35, `rgba(150, 205, 255, ${0.75 * fade})`);
    body.addColorStop(0.85, `rgba(60, 130, 240, ${0.55 * fade})`);
    body.addColorStop(0.97, `rgba(170, 220, 255, ${0.8 * fade})`);
    body.addColorStop(1, "rgba(120, 190, 255, 0)");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    drawSwirls(ctx, R, t, 0.9 * fade, 1.6 * scale, "rgb(225, 242, 255)");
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
