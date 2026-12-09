// 風遁·真空玉 (Vacuum Sphere): balls of compressed air spat from the mouth,
// one after another, flying out at the camera.
//
// Air is invisible, so each ball is drawn as a lens: the part of the frame
// behind it is copied back magnified, which bends the scene like a bubble of
// dense air. A pale rim and racing swirl strokes show its spin, and each one
// bursts in a ring of wind as it reaches the camera.

const DURATION_MS = 4200;
const BULLETS = 6;
const EVERY_MS = 330;
const FLIGHT_S = 1;
const MOUTH_KEYPOINT = 3;

export function createVacuumSphere({ canvas, ctx, video, getFaceDetector, onShot, onEnd }) {
  const snap = document.createElement("canvas");
  const sctx = snap.getContext("2d");
  const state = { active: false, startedAt: 0, until: 0, mouth: null, face: 0, bullets: [], fired: new Set() };

  function activate() {
    const now = performance.now();
    Object.assign(state, {
      active: true,
      startedAt: now,
      until: now + DURATION_MS,
      fired: new Set(),
      bullets: Array.from({ length: BULLETS }, (_, i) => ({
        at: i * EVERY_MS,
        dx: (Math.random() - 0.5) * 0.9,
        dy: (Math.random() - 0.5) * 0.5,
        spin: Math.random() * Math.PI * 2,
      })),
    });
  }

  function updateMouth(now) {
    const detector = getFaceDetector();
    if (!detector) return;
    const face = detector.detectForVideo(video, now).detections?.[0];
    const kp = face?.keypoints?.[MOUTH_KEYPOINT];
    if (!kp) return;
    const x = (1 - kp.x) * canvas.width, y = kp.y * canvas.height;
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

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      onEnd();
      return;
    }
    updateMouth(now);
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const mouth = state.mouth || { x: W / 2, y: H * 0.42 };
    const face = state.face || H * 0.25;

    // Copy the frame as it is now; every lens samples from this copy, so the
    // balls don't magnify each other.
    if (snap.width !== W || snap.height !== H) {
      snap.width = W;
      snap.height = H;
    }
    sctx.drawImage(canvas, 0, 0);

    // Nearer (later in flight) balls are drawn last, over farther ones.
    const live = state.bullets
      .map((b) => ({ b, k: (t - b.at) / (FLIGHT_S * 1000) }))
      .filter(({ k }) => k >= 0 && k <= 1.25)
      .sort((a, b) => a.k - b.k);

    for (const { b, k } of live) {
      if (!state.fired.has(b)) {
        state.fired.add(b);
        onShot();
      }
      const fly = Math.min(1, k);
      // Out from the mouth toward the camera: it grows and drifts aside.
      const grow = 1 / (1.05 - fly * 0.85);
      const x = mouth.x + b.dx * face * fly * 3;
      const y = mouth.y + b.dy * face * fly * 3;
      const r = face * 0.16 * grow;

      if (k <= 1) {
        // The lens: magnify what is behind the ball.
        const zoom = 1.35;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        const sr = r / zoom;
        ctx.drawImage(snap, x - sr, y - sr, sr * 2, sr * 2, x - r, y - r, r * 2, r * 2);
        // A faint pale haze and a brighter rim, like a bubble of dense air.
        const rim = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
        rim.addColorStop(0, "rgba(230, 245, 255, 0.05)");
        rim.addColorStop(0.85, "rgba(220, 240, 255, 0.25)");
        rim.addColorStop(1, "rgba(255, 255, 255, 0.6)");
        ctx.fillStyle = rim;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.restore();

        // Wind racing around the ball.
        ctx.save();
        ctx.strokeStyle = "rgba(245, 252, 255, 0.75)";
        ctx.lineCap = "round";
        for (let i = 0; i < 4; i++) {
          const a = b.spin + t * 0.018 + (i * Math.PI) / 2;
          ctx.lineWidth = Math.max(1, r * 0.05);
          ctx.beginPath();
          ctx.ellipse(x, y, r * 1.08, r * (0.35 + 0.15 * i), b.spin + i * 0.8, a, a + 1.2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Burst: a ring of wind spreading out as the air is released.
        const q = (k - 1) / 0.25;
        ctx.save();
        ctx.strokeStyle = `rgba(240, 250, 255, ${0.8 * (1 - q)})`;
        ctx.lineWidth = Math.max(1, r * 0.1 * (1 - q));
        ctx.beginPath();
        ctx.arc(x, y, r * (1 + q * 1.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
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
