// 須佐能乎・完全體 (Perfect Susanoo): a detailed version of Susanoo.
//
// Built up in stages around the signer: purple flames, a skeleton, a body of
// chakra, then armor assembling from the ground up (lamellar breastplate,
// tassets, layered pauldrons, bracers, and a horned helmet with a magatama
// crest, burning eyes and a fanged jaw guard), wrapped in a mantle of purple
// flame. A flaming bow forms in its left hand, the right draws an arrow, and
// the arrow is loosed at the camera.
//
// The giant is drawn in "units": 1000 units is the frame height, x runs from
// the giant's center, y runs up from the bottom edge (negative is up). It is
// painted once per frame on its own layer, then laid on the scene twice, as
// soft bloom and crisp, and the signer is cut out and drawn back in front.

const DURATION_MS = 10500;
const SKELETON_AT = 500;
const BODY_AT = 1500;
const ARMOR_AT = 2500;
const ARMOR_MS = 1800;
const BOW_AT = 4500;
const LOOSE_AT = 7200;
const MOUTH_KEYPOINT = 3;

const supportsFilter = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const ease = (k) => 1 - (1 - k) ** 3;

const LIGHT = [232, 205, 255];
const MID = [160, 92, 240];
const DARK = [62, 18, 128];
const EDGE = [250, 238, 255];
const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;

function emberSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(240, 215, 255, 0.85)");
  grad.addColorStop(0.35, "rgba(170, 90, 255, 0.5)");
  grad.addColorStop(1, "rgba(80, 20, 180, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

// The silhouette the flame mantle follows, left half (mirrored for the right).
const MANTLE = [
  [0, -1015], [-70, -1000], [-150, -950], [-235, -1110], [-190, -930], [-165, -840], [-300, -790],
  [-470, -770], [-590, -680], [-600, -560], [-540, -470], [-560, -300], [-470, -150], [-360, -40], [-300, 0],
];

export function createPerfectSusanoo({ canvas, ctx, video, getSegmenter, getFaceDetector, onLoose, onEnd }) {
  const ember = emberSprite();
  const giant = document.createElement("canvas");
  const gctx = giant.getContext("2d");
  const mask = document.createElement("canvas");
  const mctx = mask.getContext("2d");
  const person = document.createElement("canvas");
  const pctx = person.getContext("2d");
  let maskImage = null;
  let hasMask = false;
  const state = { active: false, startedAt: 0, until: 0, lastAt: 0, embers: [], head: null, loosed: false };

  function activate() {
    const now = performance.now();
    Object.assign(state, { active: true, startedAt: now, until: now + DURATION_MS, lastAt: now, embers: [], loosed: false });
  }

  function updateHead(now) {
    const detector = getFaceDetector();
    if (!detector || !video.videoWidth) return;
    const kp = detector.detectForVideo(video, now).detections?.[0]?.keypoints?.[MOUTH_KEYPOINT];
    if (!kp) return;
    const x = (1 - kp.x) * canvas.width;
    state.head = state.head ? state.head + (x - state.head) * 0.2 : x;
  }

  function updateMask(now) {
    const segmenter = getSegmenter();
    if (!segmenter || !video.videoWidth) return;
    segmenter.segmentForVideo(video, now, (result) => {
      const m = result.confidenceMasks?.[0];
      if (!m) return;
      if (mask.width !== m.width || mask.height !== m.height) {
        mask.width = m.width;
        mask.height = m.height;
        maskImage = mctx.createImageData(m.width, m.height);
      }
      const conf = m.getAsFloat32Array();
      for (let i = 0; i < conf.length; i++) maskImage.data[i * 4 + 3] = clamp01((conf[i] - 0.35) * 2.5) * 255;
      mctx.putImageData(maskImage, 0, 0);
      hasMask = true;
    });
  }

  function cutout(W, H) {
    if (person.width !== W || person.height !== H) {
      person.width = W;
      person.height = H;
    }
    pctx.save();
    pctx.clearRect(0, 0, W, H);
    pctx.translate(W, 0);
    pctx.scale(-1, 1);
    pctx.drawImage(video, 0, 0, W, H);
    pctx.globalCompositeOperation = "destination-in";
    pctx.drawImage(mask, 0, 0, W, H);
    pctx.restore();
    return person;
  }

  // ---------- drawing helpers (in units) ----------

  function path(c, pts, close = true) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    if (close) c.closePath();
  }

  // A plate: filled light at the top to dark at the bottom, with a bright
  // rim and a highlight along its upper edge.
  function plate(c, pts, alpha, { top = null, bottom = null } = {}) {
    const ys = pts.map((p) => p[1]);
    const y0 = top ?? Math.min(...ys), y1 = bottom ?? Math.max(...ys);
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(LIGHT, 0.78 * alpha));
    g.addColorStop(0.45, rgba(MID, 0.7 * alpha));
    g.addColorStop(1, rgba(DARK, 0.75 * alpha));
    c.fillStyle = g;
    path(c, pts);
    c.fill();
    c.strokeStyle = rgba(EDGE, 0.85 * alpha);
    c.lineWidth = 3;
    c.stroke();
  }

  function rivet(c, x, y, alpha) {
    c.fillStyle = rgba(EDGE, alpha);
    c.beginPath();
    c.arc(x, y, 5, 0, Math.PI * 2);
    c.fill();
  }

  const mirror = (pts) => pts.map(([x, y]) => [-x, y]);

  // ---------- the parts ----------

  function skeleton(c, k, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = rgba(LIGHT, 0.8);
    c.lineCap = c.lineJoin = "round";
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -880 * k);
    c.stroke();
    for (let i = 0; i < 7; i++) {
      const show = clamp01(k * 9 - (6 - i));
      if (show <= 0) continue;
      const y = -420 - i * 52, w = (330 - i * 18) * show;
      c.lineWidth = 13;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(s * w * 0.8, y - 60, s * w, y + 30, s * w * 0.72, y + 95);
        c.stroke();
      }
    }
    if (k > 0.6) {
      const a = clamp01((k - 0.6) / 0.4);
      c.globalAlpha = alpha * a;
      c.fillStyle = rgba(MID, 0.4);
      c.beginPath();
      c.ellipse(0, -910, 110, 125, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = rgba(DARK, 0.9);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * 44, -915, 30, 24, s * 0.25, 0, Math.PI * 2);
        c.fill();
      }
      path(c, [[0, -890], [-14, -858], [14, -858]]);
      c.fill();
      // Jaw and teeth.
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(-95, -870);
      c.quadraticCurveTo(-80, -780, 0, -770);
      c.quadraticCurveTo(80, -780, 95, -870);
      c.stroke();
      c.lineWidth = 5;
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.moveTo(i * 16, -842);
        c.lineTo(i * 16, -808);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-60, -842);
      c.lineTo(60, -842);
      c.stroke();
    }
    // Vertebrae.
    c.fillStyle = rgba(EDGE, 0.7);
    for (let y = -40; y > -760 * k; y -= 46) {
      c.beginPath();
      c.ellipse(0, y, 20, 11, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // The chakra body under the armor: torso, shoulders and arms.
  function body(c, k, alpha) {
    c.save();
    c.globalAlpha = alpha * ease(k);
    const g = c.createLinearGradient(0, -900, 0, 0);
    g.addColorStop(0, rgba(MID, 0.45));
    g.addColorStop(1, rgba(DARK, 0.35));
    c.fillStyle = g;
    path(c, [[-180, -860], [180, -860], [440, -740], [520, -560], [360, -420], [300, 0], [-300, 0], [-360, -420], [-520, -560], [-440, -740]]);
    c.fill();
    c.restore();
  }

  // Lamellar breastplate: rows of small scales laced together, clipped to
  // the plate's outline, with a raised center ridge.
  function breastplate(c, alpha) {
    const outline = [[-310, -730], [310, -730], [275, -300], [140, -230], [0, -205], [-140, -230], [-275, -300]];
    plate(c, outline, alpha);
    c.save();
    path(c, outline);
    c.clip();
    // Bottom rows first, so each row overlaps the one below like scales.
    for (let row = 15; row >= 0; row--) {
      const y = -725 + row * 34;
      const off = row % 2 ? 22 : 0;
      for (let x = -330 + off; x < 330; x += 44) {
        const g = c.createLinearGradient(0, y, 0, y + 48);
        g.addColorStop(0, rgba(LIGHT, 0.55 * alpha));
        g.addColorStop(0.6, rgba(MID, 0.5 * alpha));
        g.addColorStop(1, rgba(DARK, 0.7 * alpha));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 44, y);
        c.lineTo(x + 44, y + 26);
        c.arc(x + 22, y + 26, 22, 0, Math.PI);
        c.closePath();
        c.fill();
        c.strokeStyle = rgba(EDGE, 0.5 * alpha);
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = rgba(EDGE, 0.55 * alpha);
        c.beginPath();
        c.arc(x + 22, y + 12, 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
    // Raised ridge and the collar.
    plate(c, [[-26, -730], [26, -730], [18, -215], [-18, -215]], alpha);
    plate(c, [[-200, -790], [200, -790], [310, -730], [-310, -730]], alpha);
  }

  // Tassets: a skirt of plates hanging from the waist, splayed a little.
  function tassets(c, alpha) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 115, tilt = i * 18;
      plate(c, [[x - 55, -300], [x + 55, -300], [x + 62 + tilt, -40], [x - 48 + tilt, -30]], alpha);
      c.strokeStyle = rgba(DARK, 0.55 * alpha);
      c.lineWidth = 2;
      for (let r = 1; r < 4; r++) {
        const y = -300 + r * 65;
        c.beginPath();
        c.moveTo(x - 52 + tilt * (r / 4), y);
        c.lineTo(x + 58 + tilt * (r / 4), y);
        c.stroke();
      }
      rivet(c, x, -280, alpha);
    }
  }

  // Pauldrons: four curved plates layered down each shoulder.
  function pauldrons(c, alpha) {
    for (const s of [-1, 1]) {
      for (let i = 3; i >= 0; i--) {
        const y = -780 + i * 62, w = 250 - i * 10;
        const x0 = s * 230, x1 = s * (230 + w);
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12;
          pts.push([x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI) * 55 + u * 40]);
        }
        for (let k = 12; k >= 0; k--) {
          const u = k / 12;
          pts.push([x0 + (x1 - x0) * u, y + 52 - Math.sin(u * Math.PI) * 40 + u * 50]);
        }
        plate(c, pts, alpha);
        for (let k = 1; k < 4; k++) rivet(c, x0 + (x1 - x0) * (k / 4), y - Math.sin((k / 4) * Math.PI) * 55 + (k / 4) * 40 + 14, alpha);
      }
    }
  }

  // Arms: the left reaches out to hold the bow, the right draws back toward
  // the chest. Each segment is a plate with a bracer band.
  function arms(c, alpha, draw) {
    const limb = (pts, band) => {
      plate(c, pts, alpha);
      if (band) plate(c, band, alpha);
    };
    // Left arm (viewer's left), extended to the bow grip at (-660, -470).
    limb([[-470, -640], [-400, -590], [-560, -470], [-630, -520]]);
    limb([[-600, -540], [-560, -470], [-655, -440], [-690, -505]], [[-640, -525], [-615, -460], [-650, -448], [-678, -508]]);
    // Right arm drawn back: elbow out, hand near the string at drawX.
    const hand = [draw, -470];
    limb([[470, -640], [400, -590], [330, -470], [420, -440]]);
    limb([[380, -470], [420, -440], [hand[0] + 30, hand[1] + 15], [hand[0] - 10, hand[1] - 25]],
      [[hand[0] + 60, hand[1] - 20], [hand[0] + 80, hand[1] + 15], [hand[0] + 40, hand[1] + 25], [hand[0] + 25, hand[1] - 12]]);
  }

  // Helmet: dome, swept horns, brow ridge, magatama crest, burning eyes and a
  // fanged jaw guard.
  function helmet(c, alpha, t) {
    // Horns, sweeping up and back from the temples.
    for (const s of [-1, 1]) {
      const pts = [];
      // A crescent: thick at the temple, tapering to a point up and out.
      for (let k = 0; k <= 14; k++) {
        const u = k / 14;
        pts.push([s * (110 + u * 230), -930 - Math.sin(u * 1.9) * 260 + u * 40]);
      }
      for (let k = 14; k >= 0; k--) {
        const u = k / 14, w = (1 - u) * 55;
        pts.push([s * (110 + u * 230 + w * 0.4), -930 - Math.sin(u * 1.9) * 260 + u * 40 + w]);
      }
      plate(c, pts, alpha);
    }
    // Dome.
    const dome = [];
    for (let k = 0; k <= 20; k++) {
      const a = Math.PI + (k / 20) * Math.PI;
      dome.push([Math.cos(a) * 150, -900 + Math.sin(a) * 120]);
    }
    dome.push([150, -860], [-150, -860]);
    plate(c, dome, alpha);
    // Face mask and jaw guard.
    plate(c, [[-140, -880], [140, -880], [118, -800], [70, -760], [-70, -760], [-118, -800]], alpha);
    c.fillStyle = rgba(DARK, 0.9 * alpha);
    path(c, [[-80, -800], [80, -800], [58, -772], [-58, -772]]);
    c.fill();
    c.fillStyle = rgba(EDGE, 0.95 * alpha);
    for (let i = 0; i < 6; i++) {
      const x = -60 + i * 24;
      path(c, [[x, -800], [x + 16, -800], [x + 8, -780]]);
      c.fill();
    }
    // Brow ridge.
    plate(c, [[-150, -885], [0, -905], [150, -885], [150, -868], [0, -884], [-150, -868]], alpha);
    // Magatama crest on the forehead.
    c.save();
    c.translate(0, -930);
    c.fillStyle = rgba(EDGE, 0.95 * alpha);
    c.beginPath();
    c.arc(0, 0, 18, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(14, 8);
    c.quadraticCurveTo(28, 40, -4, 46);
    c.quadraticCurveTo(14, 30, 4, 16);
    c.fill();
    c.restore();
    // Eyes: almond shapes burning white-hot to purple.
    const flick = 0.85 + Math.sin(t / 55) * 0.15;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 62, -850);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 60);
      g.addColorStop(0, `rgba(255, 250, 255, ${flick * alpha})`);
      g.addColorStop(0.35, `rgba(230, 150, 255, ${0.8 * flick * alpha})`);
      g.addColorStop(1, "rgba(140, 40, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, 60, 40, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      c.beginPath();
      c.moveTo(-34, 0);
      c.quadraticCurveTo(0, -18 * s * -1 - 14, 34, -4);
      c.quadraticCurveTo(0, 14, -34, 0);
      c.fill();
      c.restore();
    }
  }

  // The bow: a long arc of flame on the left with a taut string, and an arrow
  // nocked at the drawing hand.
  function bow(c, k, alpha, draw, t, arrow) {
    const x = -680, top = -1000, bot = -60;
    const reach = ease(k);
    c.save();
    c.lineCap = "round";
    c.strokeStyle = rgba(EDGE, 0.95 * alpha);
    c.lineWidth = 22;
    c.beginPath();
    const ym = (top + bot) / 2;
    c.moveTo(x + 40, ym - (ym - top) * reach);
    c.quadraticCurveTo(x - 140, ym, x + 40, ym + (bot - ym) * reach);
    c.stroke();
    c.strokeStyle = rgba(MID, 0.9 * alpha);
    c.lineWidth = 10;
    c.stroke();
    if (k >= 1) {
      // String drawn back to the hand.
      c.strokeStyle = rgba(EDGE, 0.8 * alpha);
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x + 40, top);
      c.lineTo(draw, -470);
      c.lineTo(x + 40, bot);
      c.stroke();
      if (arrow) {
        // The arrow: a shaft of white flame with a flickering head.
        const len = 520;
        c.strokeStyle = rgba(EDGE, alpha);
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(draw, -470);
        c.lineTo(draw - len - 200, -470);
        c.stroke();
        c.fillStyle = rgba(EDGE, alpha);
        const hx = draw - len - 200, flick = Math.sin(t / 40) * 6;
        path(c, [[hx - 60 - flick, -470], [hx + 10, -505], [hx - 5, -470], [hx + 10, -435]]);
        c.fill();
      }
    }
    c.restore();
  }

  // The flame mantle: the silhouette pushed outward and rippled by layered
  // waves so its edge licks like fire.
  function mantle(c, alpha, t, grow) {
    const raw = [...MANTLE, ...MANTLE.slice().reverse().map(([x, y]) => [-x, y])];
    // Densify the outline so the ripple reads as fire, not a polygon.
    const pts = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const [x0, y0] = raw[i], [x1, y1] = raw[i + 1];
      for (let k = 0; k < 5; k++) pts.push([x0 + (x1 - x0) * (k / 5), y0 + (y1 - y0) * (k / 5)]);
    }
    const out = pts.map(([x, y], i) => {
      const n = Math.sin(i * 0.9 + t / 120) * 26 + Math.sin(i * 2.3 - t / 75) * 14;
      const len = Math.hypot(x, y + 500) || 1;
      return [x * grow + (x / len) * (40 + n), (y + 500) * grow - 500 + ((y + 500) / len) * (40 + n)];
    });
    c.save();
    const g = c.createLinearGradient(0, -1200, 0, 0);
    g.addColorStop(0, rgba(MID, 0.4 * alpha));
    g.addColorStop(1, rgba(DARK, 0.3 * alpha));
    c.fillStyle = g;
    path(c, out);
    c.fill();
    // Tongues of flame licking upward off the edge.
    for (let i = 0; i < out.length; i += 3) {
      const [x, y] = out[i];
      if (y > -60) continue;
      const h = 70 + 50 * Math.sin(i * 1.3 + t / 90) + 30 * Math.sin(i * 0.7 - t / 160);
      const lean = Math.sin(i + t / 200) * 25 + Math.sign(x) * 15;
      const fg = c.createLinearGradient(0, y, 0, y - h);
      fg.addColorStop(0, rgba(MID, 0.55 * alpha));
      fg.addColorStop(1, rgba(LIGHT, 0));
      c.fillStyle = fg;
      c.beginPath();
      c.moveTo(x - 26, y + 10);
      c.quadraticCurveTo(x - 20, y - h * 0.5, x + lean, y - h);
      c.quadraticCurveTo(x + 22, y - h * 0.45, x + 26, y + 10);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = rgba(LIGHT, 0.45 * alpha);
    c.lineWidth = 5;
    path(c, out);
    c.stroke();
    c.restore();
  }

  function draw(now) {
    if (!state.active) return;
    if (now > state.until) {
      state.active = false;
      state.embers = [];
      onEnd();
      return;
    }
    const W = canvas.width, H = canvas.height;
    const t = now - state.startedAt;
    const dt = Math.min(0.05, (now - state.lastAt) / 1000);
    state.lastAt = now;
    updateHead(now);
    updateMask(now);
    const fade = clamp01((state.until - now) / 900);
    const cx = state.head ?? W / 2;
    const u = (H / 1000) * 0.8;

    const skel = clamp01((t - SKELETON_AT) / 1100);
    const bod = clamp01((t - BODY_AT) / 900);
    const arm = clamp01((t - ARMOR_AT) / ARMOR_MS);
    const bowK = clamp01((t - BOW_AT) / 900);
    // The drawing hand pulls back while the bow forms, then snaps forward.
    const pull = clamp01((t - BOW_AT - 600) / 1500);
    const drawX = -120 + 260 * ease(pull) * (t < LOOSE_AT ? 1 : 0);
    if (t >= LOOSE_AT && !state.loosed) {
      state.loosed = true;
      onLoose();
    }

    // Dim the room so the purple stands out.
    ctx.save();
    ctx.fillStyle = `rgba(14, 0, 28, ${0.42 * clamp01(t / 500) * fade})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // Paint the giant on its own layer.
    if (giant.width !== W || giant.height !== H) {
      giant.width = W;
      giant.height = H;
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.clearRect(0, 0, W, H);
    gctx.setTransform(u, 0, 0, u, cx, H + H * 0.01);
    gctx.lineJoin = "round";
    mantle(gctx, fade * clamp01(t / 600), t, 0.55 + 0.45 * Math.max(skel, 0.2));
    if (skel > 0) skeleton(gctx, skel, fade * (1 - arm * 0.85));
    if (bod > 0) body(gctx, bod, fade);
    if (arm > 0) {
      // Armor assembles from the ground up.
      gctx.save();
      gctx.beginPath();
      gctx.rect(-900, -1250 * ease(arm), 1800, 1300);
      gctx.clip();
      tassets(gctx, fade);
      breastplate(gctx, fade);
      arms(gctx, fade, drawX);
      pauldrons(gctx, fade);
      helmet(gctx, fade, t);
      gctx.restore();
    }
    if (bowK > 0) bow(gctx, bowK, fade, drawX, t, t < LOOSE_AT);

    // Bloom, then the crisp giant.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.7;
    if (supportsFilter) ctx.filter = `blur(${Math.round(H / 45)}px)`;
    ctx.drawImage(giant, 0, 0);
    ctx.restore();
    ctx.drawImage(giant, 0, 0);

    // Embers rising off the mantle, added as light.
    for (let i = 0; i < 3; i++) {
      const [mx, my] = MANTLE[Math.floor(Math.random() * MANTLE.length)];
      const s = Math.random() < 0.5 ? -1 : 1;
      state.embers.push({ x: cx + s * mx * u, y: H + my * u, vy: -H * (0.2 + Math.random() * 0.3), vx: (Math.random() - 0.5) * H * 0.05, size: H * (0.006 + Math.random() * 0.012), life: 1 });
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const e of state.embers) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt * 1.1;
      if (e.life <= 0) continue;
      ctx.globalAlpha = e.life * 0.8 * fade;
      ctx.drawImage(ember, e.x - e.size, e.y - e.size, e.size * 2, e.size * 2);
    }
    ctx.restore();
    state.embers = state.embers.filter((e) => e.life > 0);

    // The loosed arrow streaks at the camera, swelling, then flashes.
    if (t >= LOOSE_AT) {
      const k = clamp01((t - LOOSE_AT) / 450);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const x0 = cx + (-600) * u, y0 = H - 470 * u;
      const x = x0 + (W / 2 - x0) * k, y = y0 + (H / 2 - y0) * k, r = H * (0.03 + k * 0.5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255, 245, 255, ${1 - k * 0.5})`);
      g.addColorStop(0.4, `rgba(200, 120, 255, ${0.7 * (1 - k * 0.5)})`);
      g.addColorStop(1, "rgba(120, 40, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (k >= 1) {
        const f = clamp01(1 - (t - LOOSE_AT - 450) / 600);
        ctx.fillStyle = `rgba(235, 215, 255, ${0.7 * f})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }

    // The signer stays in front of the giant.
    if (hasMask) {
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.drawImage(cutout(W, H), 0, 0);
      ctx.restore();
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
