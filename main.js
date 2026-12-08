import { FaceDetector, FilesetResolver, HandLandmarker, ImageSegmenter } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { SEAL_ART } from "./seals.js";
import { createShadowClone } from "./clone.js";
import { createFireball } from "./fire.js";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const SEGMENTER_URL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const FACE_URL = "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite";

const SEALS = [
  {
    id: "ox", label: "丑 Ox", key: "1", kanji: "丑", name: "Ox 牛"
  },
  {
    id: "hare", label: "卯 Hare", key: "2", kanji: "卯", name: "Hare 兔"
  },
  {
    id: "monkey", label: "申 Monkey", key: "3", kanji: "申", name: "Monkey 猴"
  },
  {
    id: "cross", label: "十字印 Cross", key: "4", kanji: "十", name: "十字印"
  },
  { id: "snake", label: "巳 Snake", key: "5", kanji: "巳", name: "Snake 蛇" },
  { id: "ram", label: "未 Ram", key: "6", kanji: "未", name: "Ram 羊" },
  { id: "boar", label: "亥 Boar", key: "7", kanji: "亥", name: "Boar 豬" },
  { id: "horse", label: "午 Horse", key: "8", kanji: "午", name: "Horse 馬" },
  { id: "tiger", label: "寅 Tiger", key: "9", kanji: "寅", name: "Tiger 虎" },
  { id: "none", label: "無（沒結印）", key: "0" },
];
const SEAL_NAMES = Object.fromEntries(SEALS.map((s) => [s.id, s.label]));

const JUTSUS = [
  { id: "chidori", name: "千鳥", banner: "千鳥！", sequence: ["ox", "hare", "monkey"], testKey: "c" },
  { id: "clone", name: "影分身之術", banner: "影分身之術！", sequence: ["cross"], testKey: "v" },
  {
    id: "fireball", name: "豪火球之術", banner: "火遁・豪火球之術！",
    sequence: ["snake", "ram", "monkey", "boar", "horse", "tiger"], testKey: "f",
  },
];

// Optional reference pictures numbered in zodiac order (子 = 1 ... 亥 = 12).
// The folder is gitignored, so they only show up when running locally; the
// public site falls back to the drawings in seals.js.
const LOCAL_SEAL_IMAGES = { ox: 2, tiger: 3, hare: 4, snake: 6, horse: 7, ram: 8, monkey: 9, boar: 12 };

const STORAGE_KEY = "chidori-samples-v2";
const PHOTO_KEY = "chidori-photos-v2";
const COUNTDOWN_MS = 3000;
const RECORD_MS = 3000;
const PHOTO_AFTER_SAMPLES = 10;
const MAX_SAMPLES_PER_SEAL = 300;
const RECORD_INTERVAL_MS = 80;
const K = 7;
const MIN_CONFIDENCE = 0.6;
const STABLE_FRAMES = 6;
const SEQUENCE_TIMEOUT_MS = 4000;
const CHIDORI_DURATION_MS = 10000;

const $ = (id) => document.getElementById(id);
const video = $("video");
const canvas = $("canvas");
const ctx = canvas.getContext("2d");

let landmarker = null;
let segmenter = null;
let faceDetector = null;
let hands = [];
let prediction = null;
let samples = loadJSON(STORAGE_KEY, []);
let photos = loadJSON(PHOTO_KEY, {});
let recordingSeal = null;
let recordedThisSession = 0;
// A recording session counts down first so both hands are free to make the
// seal, then records for a fixed time: { seal, phase, startedAt }.
let session = null;
let lastRecordAt = 0;

// ---------- samples ----------

function loadJSON(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return parsed && typeof parsed === typeof fallback ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    setStatus(`無法儲存：${err.message}`);
  }
}

function saveSamples() {
  saveJSON(STORAGE_KEY, samples);
}

// Normalize both hands together so the feature captures how the hands relate
// to each other, independent of where they are in the frame or how big.
function featuresFrom(detected) {
  if (!detected.length) return null;
  const sorted = [...detected].sort((a, b) => a[0].x - b[0].x).slice(0, 2);
  const pts = sorted.flat();
  let cx = 0, cy = 0, cz = 0;
  for (const p of pts) { cx += p.x; cy += p.y; cz += p.z; }
  cx /= pts.length; cy /= pts.length; cz /= pts.length;
  let scale = 0;
  for (const p of pts) scale = Math.max(scale, Math.hypot(p.x - cx, p.y - cy));
  scale ||= 1;
  const v = [];
  for (const p of pts) v.push((p.x - cx) / scale, (p.y - cy) / scale, ((p.z - cz) / scale) * 0.5);
  return { count: sorted.length, v };
}

function maybeRecord(features, now) {
  if (!recordingSeal || !features || now - lastRecordAt < RECORD_INTERVAL_MS) return;
  lastRecordAt = now;
  if (samples.filter((s) => s.seal === recordingSeal).length >= MAX_SAMPLES_PER_SEAL) {
    samples.splice(samples.findIndex((s) => s.seal === recordingSeal), 1);
  }
  samples.push({
    seal: recordingSeal,
    count: features.count,
    v: features.v.map((n) => Math.round(n * 1000) / 1000),
  });
  // Grab a demo photo once the pose has had a moment to settle.
  if (++recordedThisSession === PHOTO_AFTER_SAMPLES && recordingSeal !== "none") capturePhoto(recordingSeal);
  renderCounts();
}

// Crop a square around the hands from the camera, mirrored to match the view.
function capturePhoto(seal) {
  const pts = hands.flat().map(toPx);
  if (!pts.length) return;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const side = Math.max(maxX - minX, maxY - minY) * 1.4;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const out = document.createElement("canvas");
  out.width = out.height = 200;
  const o = out.getContext("2d");
  o.translate(200, 0);
  o.scale(-1, 1);
  o.drawImage(video, canvas.width - cx - side / 2, cy - side / 2, side, side, 0, 0, 200, 200);
  photos[seal] = out.toDataURL("image/jpeg", 0.8);
  saveJSON(PHOTO_KEY, photos);
  renderGuide();
}

function classify(features) {
  if (!features) return null;
  const candidates = samples.filter((s) => s.count === features.count);
  if (candidates.length < 3) return null;
  const nearest = candidates
    .map((s) => {
      let d = 0;
      for (let i = 0; i < s.v.length; i++) d += (s.v[i] - features.v[i]) ** 2;
      return { seal: s.seal, d };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, K);
  const votes = {};
  let total = 0;
  for (const n of nearest) {
    const w = 1 / (Math.sqrt(n.d) + 0.05);
    votes[n.seal] = (votes[n.seal] || 0) + w;
    total += w;
  }
  const [seal, weight] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return { seal, confidence: weight / total };
}

// ---------- seal sequence ----------

let candidateSeal = null;
let candidateFrames = 0;
let stableSeal = "none";
const progress = Object.fromEntries(JUTSUS.map((j) => [j.id, 0]));
const lastSealAt = Object.fromEntries(JUTSUS.map((j) => [j.id, 0]));

function updateStableSeal(seal) {
  if (seal === candidateSeal) {
    candidateFrames++;
  } else {
    candidateSeal = seal;
    candidateFrames = 1;
  }
  if (candidateFrames >= STABLE_FRAMES && stableSeal !== candidateSeal) {
    stableSeal = candidateSeal;
    onSeal(stableSeal);
  }
}

// Every jutsu tracks its own progress through its seal sequence; the first one
// to complete fires.
function onSeal(seal) {
  if (seal === "none" || activeJutsuId()) return;
  const now = performance.now();
  for (const j of JUTSUS) {
    const p = progress[j.id], seq = j.sequence;
    if (seal === seq[p]) {
      progress[j.id] = p + 1;
      lastSealAt[j.id] = now;
    } else if (seal === seq[0]) {
      progress[j.id] = 1;
      lastSealAt[j.id] = now;
    } else if (seal !== seq[p - 1]) {
      progress[j.id] = 0;
    }
  }
  const done = JUTSUS.find((j) => progress[j.id] === j.sequence.length);
  if (done) activateJutsu(done);
  renderSequence();
}

function checkSequenceTimeout(now) {
  for (const j of JUTSUS) {
    if (progress[j.id] > 0 && now - lastSealAt[j.id] > SEQUENCE_TIMEOUT_MS) {
      progress[j.id] = 0;
      renderSequence();
    }
  }
}

function activeJutsuId() {
  if (chidori.active) return "chidori";
  if (shadowClone.active) return "clone";
  if (fireball.active) return "fireball";
  return null;
}

function activateJutsu(jutsu) {
  if (activeJutsuId()) return;
  for (const j of JUTSUS) progress[j.id] = 0;
  $("banner").textContent = jutsu.banner;
  replayAnimation($("banner"), "show");
  if (jutsu.id === "chidori") activateChidori();
  else if (jutsu.id === "clone") shadowClone.activate();
  else {
    fireball.activate();
    sound.roar();
  }
  renderSequence();
}

const shadowClone = createShadowClone({
  canvas,
  ctx,
  video,
  getSegmenter: () => segmenter,
  onPoof: () => sound.poof(),
  onEnd: () => renderSequence(),
});

const fireball = createFireball({
  canvas,
  ctx,
  video,
  getFaceDetector: () => faceDetector,
  onEnd: () => renderSequence(),
});

// ---------- chidori ----------

const chidori = {
  active: false,
  startedAt: 0,
  until: 0,
  hasAnchor: false,
  x: 0,
  y: 0,
  size: 60,
  trail: [],
  sparks: [],
};

function activateChidori() {
  const now = performance.now();
  Object.assign(chidori, { active: true, startedAt: now, until: now + CHIDORI_DURATION_MS, trail: [], sparks: [] });
  replayAnimation($("flash"), "go");
  canvas.classList.add("shake");
  sound.start();
}

function endChidori() {
  chidori.active = false;
  canvas.classList.remove("shake");
  sound.stop();
  renderSequence();
}

function toPx(p) {
  return { x: p.x * canvas.width, y: p.y * canvas.height };
}

// The user's right hand shows up on the right side of the mirrored view.
function pickChidoriHand() {
  if (!hands.length) return null;
  return hands.reduce((best, h) => (h[0].x > best[0].x ? h : best));
}

function updateChidori(now) {
  if (!chidori.active) return;
  if (now > chidori.until) {
    endChidori();
    return;
  }
  const hand = pickChidoriHand();
  if (hand) {
    const palm = [0, 5, 9, 13, 17].map((i) => toPx(hand[i]));
    const x = palm.reduce((s, p) => s + p.x, 0) / palm.length;
    const y = palm.reduce((s, p) => s + p.y, 0) / palm.length;
    // Palm size: the larger of wrist-to-middle-knuckle and across the knuckles,
    // so it holds up when the hand turns sideways.
    const size = Math.max(
      Math.hypot(palm[0].x - palm[2].x, palm[0].y - palm[2].y),
      Math.hypot(palm[1].x - palm[4].x, palm[1].y - palm[4].y),
    );
    if (chidori.hasAnchor) {
      chidori.x += (x - chidori.x) * 0.5;
      chidori.y += (y - chidori.y) * 0.5;
      chidori.size += (size - chidori.size) * 0.3;
    } else {
      Object.assign(chidori, { x, y, size, hasAnchor: true });
    }
  }
  chidori.trail.push({ x: chidori.x, y: chidori.y, t: now });
  chidori.trail = chidori.trail.filter((p) => now - p.t < 250);
}

// Midpoint displacement: repeatedly split each segment and nudge the midpoint
// sideways, halving the nudge each pass, to get a jagged bolt.
function lightningPoints(a, b, roughness) {
  let pts = [a, b];
  let offset = roughness;
  for (let pass = 0; pass < 5; pass++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const n = (Math.random() * 2 - 1) * offset;
      next.push({ x: (p.x + q.x) / 2 - (dy / len) * n, y: (p.y + q.y) / 2 + (dx / len) * n }, q);
    }
    pts = next;
    offset /= 2;
  }
  return pts;
}

function strokePath(pts, width, color, blur) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawLightning(a, b, roughness, alpha, scale, branch = true) {
  const pts = lightningPoints(a, b, roughness);
  strokePath(pts, 2.5 * scale, `rgba(70, 150, 255, ${0.3 * alpha})`, 6 * scale);
  strokePath(pts, 0.7 * scale, `rgba(240, 250, 255, ${alpha})`, 2 * scale);
  if (branch && Math.random() < 0.5) {
    const from = pts[Math.floor(pts.length * (0.3 + Math.random() * 0.4))];
    const dir = Math.atan2(b.y - a.y, b.x - a.x) + (Math.random() - 0.5) * 1.6;
    const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.45;
    const to = { x: from.x + Math.cos(dir) * len, y: from.y + Math.sin(dir) * len };
    drawLightning(from, to, len * 0.3, alpha * 0.7, scale * 0.6, false);
  }
}

function drawChidori(now) {
  if (!chidori.active || !chidori.hasAnchor) return;
  const fade = Math.max(0, Math.min(1, (chidori.until - now) / 600, (now - chidori.startedAt) / 150));
  const { x, y } = chidori;
  const s = Math.max(chidori.size, 20);
  const scale = s / 60;

  ctx.save();
  ctx.fillStyle = `rgba(0, 8, 25, ${0.3 * fade})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "lighter";

  const r = s * (2 + Math.random() * 0.2);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(220, 240, 255, ${0.75 * fade})`);
  glow.addColorStop(0.35, `rgba(110, 180, 255, ${0.3 * fade})`);
  glow.addColorStop(1, "rgba(30, 80, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Lightning dragged behind the hand when it moves fast.
  for (let i = 1; i < chidori.trail.length; i++) {
    const a = chidori.trail[i - 1], b = chidori.trail[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) > s * 0.3) drawLightning(a, b, s * 0.3, fade * 0.5, scale, false);
  }

  // Spread the bolts evenly around the circle (with jitter) so they stay dense
  // on every side instead of clumping.
  const bolts = 16 + Math.floor(Math.random() * 6);
  const turn = Math.random() * Math.PI * 2;
  for (let i = 0; i < bolts; i++) {
    const angle = turn + (i + Math.random() * 0.8) * (Math.PI * 2 / bolts);
    const len = s * (0.9 + Math.random() * 1.1);
    drawLightning({ x, y }, { x: x + Math.cos(angle) * len, y: y + Math.sin(angle) * len }, len * 0.3, fade, scale);
  }

  for (let i = 0; i < 3; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = s * (0.06 + Math.random() * 0.12);
    chidori.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 });
  }
  ctx.shadowBlur = 0;
  ctx.lineWidth = 0.8 * scale;
  for (const p of chidori.sparks) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += s * 0.004;
    p.life -= 0.06;
    ctx.strokeStyle = `rgba(200, 230, 255, ${Math.max(0, p.life) * fade})`;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 2, p.y - p.vy * 2);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  chidori.sparks = chidori.sparks.filter((p) => p.life > 0);

  ctx.fillStyle = `rgba(255, 255, 255, ${(0.8 + Math.random() * 0.2) * fade})`;
  ctx.beginPath();
  // The core is about as wide as the palm.
  ctx.arc(x, y, s * 0.5 * (0.95 + Math.random() * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- sound ----------

const sound = (() => {
  let ac = null;
  let nodes = null;

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ac && AC) ac = new AC();
    if (ac?.state === "suspended") ac.resume();
    return ac;
  }

  function noise(seconds) {
    const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function start() {
    if (!$("soundOn").checked || !ensure()) return;
    stop();
    const now = ac.currentTime;

    // Opening thunder crack.
    const burst = ac.createBufferSource();
    burst.buffer = noise(1);
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 900;
    const burstGain = ac.createGain();
    burstGain.gain.setValueAtTime(0.9, now);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    burst.connect(lowpass).connect(burstGain).connect(ac.destination);
    burst.start(now);
    burst.stop(now + 1);

    // The "thousand birds" chirp: band-passed noise with a wobbling center
    // frequency and randomly flickering volume.
    const src = ac.createBufferSource();
    src.buffer = noise(2);
    src.loop = true;
    const bandpass = ac.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 3200;
    bandpass.Q.value = 2.5;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 14;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 1400;
    lfo.connect(lfoGain).connect(bandpass.frequency);
    const crackle = ac.createGain();
    crackle.gain.value = 0;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.5, now + 0.15);
    src.connect(bandpass).connect(crackle).connect(master).connect(ac.destination);
    src.start();
    lfo.start();
    const timer = setInterval(() => {
      crackle.gain.setTargetAtTime(0.4 + Math.random() * 0.9, ac.currentTime, 0.01);
    }, 35);
    nodes = { src, lfo, master, timer };
  }

  function stop() {
    if (!nodes) return;
    const { src, lfo, master, timer } = nodes;
    nodes = null;
    clearInterval(timer);
    const t = ac.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.3);
    src.stop(t + 0.35);
    lfo.stop(t + 0.35);
  }

  // Smoke "poof" for the shadow clones: a short noise burst with a falling filter.
  function poof() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(0.6);
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.4);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.7, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 0.6);
  }

  // Fireball roar: low rumbling noise that swells, holds and dies away, with a
  // crackle on top.
  function roar() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(6);
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(300, now);
    lowpass.frequency.linearRampToValueAtTime(900, now + 1.5);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.9, now + 0.4);
    gain.gain.setValueAtTime(0.9, now + 4.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 5.9);
    src.connect(lowpass).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 6);

    const crackle = ac.createBufferSource();
    crackle.buffer = noise(6);
    const highpass = ac.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 2500;
    const crackleGain = ac.createGain();
    crackleGain.gain.value = 0;
    crackle.connect(highpass).connect(crackleGain).connect(ac.destination);
    crackle.start(now);
    crackle.stop(now + 6);
    for (let t = 0.2; t < 5.4; t += 0.04) {
      crackleGain.gain.setValueAtTime(Math.random() < 0.3 ? 0.25 * Math.random() : 0, now + t);
    }
  }

  return { ensure, start, stop, poof, roar };
})();

// ---------- rendering ----------

function drawVideo() {
  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function drawSkeleton() {
  if (!$("showSkeleton").checked) return;
  const scale = canvas.width / 640;
  ctx.save();
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "rgba(108, 196, 255, 0.8)";
  ctx.fillStyle = "#fff";
  for (const hand of hands) {
    const pts = hand.map(toPx);
    for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(pts[start].x, pts[start].y);
      ctx.lineTo(pts[end].x, pts[end].y);
      ctx.stroke();
    }
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function renderSequence() {
  const active = activeJutsuId();
  for (const j of JUTSUS) {
    for (const container of [$("sequence"), $("guide")]) {
      container.querySelectorAll(`[data-jutsu="${j.id}"] .seal, [data-jutsu="${j.id}"] .card`).forEach((el, i) => {
        el.classList.toggle("done", active === j.id || (!active && i < progress[j.id]));
        el.classList.toggle("next", !active && i === progress[j.id]);
      });
    }
  }
}

function renderHud() {
  $("sequence").innerHTML = JUTSUS.map((j) => `
    <div class="hud-row" data-jutsu="${j.id}">
      <span class="jutsu-name">${j.name}</span>
      ${j.sequence.map((id) => {
        const seal = SEALS.find((s) => s.id === id);
        return `<span class="seal">${seal.kanji}<small>${seal.label.split(" ").pop()}</small></span>`;
      }).join(`<span class="arrow">›</span>`)}
    </div>`).join("");
}

function renderDemoButtons() {
  const container = $("demoButtons");
  container.innerHTML = "";
  for (const j of JUTSUS) {
    const btn = document.createElement("button");
    btn.innerHTML = `<b>${j.name}</b><kbd>${j.testKey.toUpperCase()}</kbd>`;
    btn.addEventListener("click", () => {
      if (!loopStarted) {
        setStatus("請先開啟鏡頭。");
        return;
      }
      activateJutsu(j);
    });
    container.append(btn);
  }
}

function renderGuide() {
  const container = $("guide");
  container.innerHTML = "";
  for (const j of JUTSUS) {
    const section = document.createElement("section");
    section.className = "jutsu";
    section.dataset.jutsu = j.id;
    section.innerHTML = `<h3>${j.name}</h3>`;
    container.append(section);
    j.sequence.forEach((id, i) => section.append(renderCard(id, i)));
  }
  renderSequence();
}

function renderCard(id, i) {
  const seal = SEALS.find((s) => s.id === id);
  const card = document.createElement("div");
  card.className = "card";
  const photo = photos[id]
    ? `<figure class="mine"><img src="${photos[id]}" alt="你的${seal.name}"><figcaption>你的</figcaption></figure>`
    : "";
  card.innerHTML = `
    <div class="art">${SEAL_ART[id]}</div>
    <div class="text">
      <span class="step">${i + 1}</span>
      <span class="kanji">${seal.kanji}</span>
      <span class="name">${seal.name}</span>
      <kbd>${seal.key}</kbd>
      ${photo}
    </div>`;
  if (LOCAL_SEAL_IMAGES[id]) {
    const img = new Image();
    img.alt = `${seal.name} 手印`;
    img.onload = () => card.querySelector(".art").replaceChildren(img);
    img.src = `Hand%20Seals/${LOCAL_SEAL_IMAGES[id]}.png`;
  }
  return card;
}

function renderCurrent() {
  const el = $("current");
  if (!hands.length) el.textContent = "沒偵測到手";
  else if (!prediction) el.textContent = "請先在右邊錄手印樣本";
  else el.textContent = `${SEAL_NAMES[prediction.seal]}  ${Math.round(prediction.confidence * 100)}%`;
}

function renderTrainButtons() {
  const container = $("trainButtons");
  container.innerHTML = "";
  for (const seal of SEALS) {
    const btn = document.createElement("button");
    btn.dataset.seal = seal.id;
    btn.innerHTML = `<b>${seal.label}</b><span class="count"></span><kbd>${seal.key}</kbd>`;
    btn.addEventListener("click", () => startSession(seal.id));
    container.append(btn);
  }
  renderCounts();
}

function renderCounts() {
  for (const btn of $("trainButtons").children) {
    const n = samples.filter((s) => s.seal === btn.dataset.seal).length;
    btn.querySelector(".count").textContent = n;
    btn.classList.toggle("recording", btn.dataset.seal === session?.seal);
  }
}

function startRecording(seal) {
  recordingSeal = seal;
  recordedThisSession = 0;
  renderCounts();
}

function stopRecording() {
  if (!recordingSeal) return;
  recordingSeal = null;
  saveSamples();
  renderCounts();
}

function startSession(seal) {
  if (!loopStarted) {
    setStatus("請先開啟鏡頭再錄樣本。");
    return;
  }
  stopRecording();
  session = { seal, phase: "countdown", startedAt: performance.now() };
  renderCounts();
}

function updateSession(now) {
  const el = $("countdown");
  if (!session) {
    el.classList.remove("show");
    return;
  }
  const name = SEAL_NAMES[session.seal];
  const elapsed = now - session.startedAt;
  if (session.phase === "countdown") {
    if (elapsed < COUNTDOWN_MS) {
      el.innerHTML = `<small>準備比「${name}」</small>${Math.ceil((COUNTDOWN_MS - elapsed) / 1000)}`;
    } else {
      session = { ...session, phase: "recording", startedAt: now };
      startRecording(session.seal);
    }
  }
  if (session.phase === "recording") {
    const left = RECORD_MS - (now - session.startedAt);
    if (left <= 0) {
      session = null;
      stopRecording();
      el.classList.remove("show");
      setStatus(`「${name}」錄好了。`);
      return;
    }
    el.innerHTML = `<small>錄製中「${name}」，保持姿勢</small>${(left / 1000).toFixed(1)}`;
  }
  el.classList.add("show");
}

function replayAnimation(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function setStatus(text) {
  $("status").textContent = text;
}

// ---------- main loop ----------

let lastVideoTime = -1;
let loopStarted = false;

function loop() {
  requestAnimationFrame(loop);
  if (video.readyState < 2) return;
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
  const now = performance.now();

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const result = landmarker.detectForVideo(video, now);
    hands = result.landmarks.map((hand) => hand.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z })));
    const features = featuresFrom(hands);
    maybeRecord(features, now);
    prediction = classify(features);
    const seal = prediction && prediction.confidence >= MIN_CONFIDENCE ? prediction.seal : "none";
    if (!session) updateStableSeal(seal);
    renderCurrent();
  }

  updateSession(now);
  checkSequenceTimeout(now);
  updateChidori(now);
  drawVideo();
  shadowClone.draw(now);
  drawSkeleton();
  drawChidori(now);
  fireball.draw(now);
}

async function createWithFallback(Task, fileset, options) {
  try {
    return await Task.createFromOptions(fileset, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
  } catch {
    return await Task.createFromOptions(fileset, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
  }
}

const filesetPromise = FilesetResolver.forVisionTasks(WASM_URL);

async function createLandmarker() {
  return createWithFallback(HandLandmarker, await filesetPromise, {
    baseOptions: { modelAssetPath: MODEL_URL },
    runningMode: "VIDEO",
    numHands: 2,
  });
}

// Only the fireball needs this; without it the fire starts near the middle.
async function createFaceDetector() {
  return createWithFallback(FaceDetector, await filesetPromise, {
    baseOptions: { modelAssetPath: FACE_URL },
    runningMode: "VIDEO",
  });
}

// Only the shadow clone needs this, so the app starts without waiting for it;
// if it fails the clones fall back to faint copies of the whole frame.
async function createSegmenter() {
  return createWithFallback(ImageSegmenter, await filesetPromise, {
    baseOptions: { modelAssetPath: SEGMENTER_URL },
    runningMode: "VIDEO",
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });
}

async function start() {
  const btn = $("startBtn");
  btn.disabled = true;
  sound.ensure();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "再試一次";
    setStatus(`無法開啟鏡頭：${err.message}。請允許瀏覽器使用鏡頭。`);
    return;
  }
  $("start").classList.add("hidden");
  setStatus(samples.length ? "已載入之前錄的樣本。" : "還沒有樣本，先在上面錄每個手印吧。");
  loopStarted = true;
  loop();
}

// ---------- setup ----------

renderHud();
renderDemoButtons();
renderGuide();
renderTrainButtons();

$("startBtn").addEventListener("click", start);
$("clearBtn").addEventListener("click", () => {
  if (!confirm("確定要清除所有錄好的手印樣本嗎？")) return;
  samples = [];
  photos = {};
  saveSamples();
  saveJSON(PHOTO_KEY, photos);
  renderCounts();
  renderGuide();
});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const seal = SEALS.find((s) => s.key === e.key);
  const jutsu = JUTSUS.find((j) => j.testKey === e.key.toLowerCase());
  if (seal) startSession(seal.id);
  else if (jutsu) activateJutsu(jutsu);
});

createSegmenter()
  .then((seg) => (segmenter = seg))
  .catch((err) => console.warn("Person segmentation unavailable:", err));
createFaceDetector()
  .then((fd) => (faceDetector = fd))
  .catch((err) => console.warn("Face detection unavailable:", err));

createLandmarker()
  .then((lm) => {
    landmarker = lm;
    $("startBtn").disabled = false;
    $("startBtn").textContent = "開啟鏡頭";
  })
  .catch((err) => {
    $("startBtn").textContent = "模型載入失敗";
    setStatus(`手部模型載入失敗：${err.message}。請檢查網路後重新整理。`);
  });
