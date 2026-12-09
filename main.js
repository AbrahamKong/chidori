import { FaceDetector, FilesetResolver, HandLandmarker, ImageSegmenter } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
import { SEAL_ART } from "./seals.js";
import { createShadowClone } from "./clone.js";
import { createFireball } from "./fire.js";
import { createChidori } from "./chidori.js";
import { createRasengan } from "./rasengan.js";
import { createSummoning } from "./summon.js";
import { createKirin } from "./kirin.js";
import { createVacuumSphere } from "./wind.js";
import { createEarthWall } from "./earth.js";
import { createGeneric } from "./generic.js";
import { createSusanoo } from "./susanoo.js";
import { createPerfectSusanoo } from "./susanoo-perfect.js";
import { createDojutsu } from "./dojutsu.js";
import { createHiraishin } from "./hiraishin.js";
import { LIST_JUTSU } from "./jutsu-data.js";
import { EXTRA_JUTSU } from "./extra-jutsu.js";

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
  { id: "palm", label: "張開手掌 Palm", key: "p", kanji: "掌", name: "單手張開手掌" },
  { id: "twoPalms", label: "雙手張開 Two Palms", key: "o", kanji: "雙", name: "雙手張開手掌" },
  { id: "rat", label: "子 Rat", key: "q", kanji: "子", name: "Rat 鼠" },
  { id: "dragon", label: "辰 Dragon", key: "w", kanji: "辰", name: "Dragon 龍" },
  { id: "bird", label: "酉 Bird", key: "e", kanji: "酉", name: "Bird 雞" },
  { id: "dog", label: "戌 Dog", key: "d", kanji: "戌", name: "Dog 狗" },
  { id: "prayer", label: "合掌 Prayer", key: "-", kanji: "合", name: "雙手合掌" },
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
  { id: "rasengan", name: "螺旋丸", banner: "螺旋丸！", sequence: ["palm"], testKey: "r" },
  { id: "bigRasengan", name: "超大玉螺旋丸", banner: "超大玉螺旋丸！", sequence: ["twoPalms"], testKey: "b", effect: "rasengan", variant: "big" },
  { id: "barrage", name: "螺旋多連丸", banner: "螺旋多連丸！", sequence: ["cross", "palm"], testKey: "n", effect: "rasengan", variant: "barrage" },
  { id: "planetary", name: "行星螺旋丸", banner: "行星螺旋丸！", sequence: ["cross", "twoPalms"], testKey: "m", effect: "rasengan", variant: "planetary" },
  { id: "shuriken", name: "風遁・螺旋手裏劍", banner: "風遁・螺旋手裏劍！", sequence: ["horse", "palm"], testKey: "s", effect: "rasengan", variant: "shuriken" },
  { id: "tailed", name: "尾獸玉螺旋手裏劍", banner: "尾獸玉螺旋手裏劍！", sequence: ["horse", "twoPalms"], testKey: "t", effect: "rasengan", variant: "tailed" },
  { id: "rainbow", name: "七彩螺旋丸", banner: "七彩螺旋丸！", sequence: ["hare", "palm"], testKey: "y", effect: "rasengan", variant: "rainbow" },
  { id: "magnet", name: "仙法・磁遁螺旋丸", banner: "仙法・磁遁螺旋丸！", sequence: ["boar", "palm"], testKey: "g", effect: "rasengan", variant: "magnet" },
  // Naruto and Sasuke's combination: Sasuke's Chidori seals, then Naruto's
  // two-handed Rasenshuriken.
  {
    id: "scorch", name: "灼遁・光輪疾風漆黑矢零式", banner: "灼遁・光輪疾風漆黑矢零式！",
    sequence: ["ox", "hare", "monkey", "horse", "twoPalms"], testKey: "h", effect: "rasengan", variant: "scorch",
  },
  {
    id: "nineTails", name: "仙法・超尾獸螺旋手裏劍", banner: "仙法・超尾獸螺旋手裏劍！",
    sequence: ["cross", "horse", "twoPalms"], testKey: "j", effect: "rasengan", variant: "nineTails",
  },
  {
    id: "phoenix", name: "火遁‧鳳仙花火", banner: "火遁‧鳳仙花火！",
    sequence: ["rat", "tiger", "dog", "ox", "hare", "tiger"], testKey: "k", effect: "fireball", variant: "phoenix",
  },
  { id: "summon", name: "通靈之術", banner: "通靈之術！", sequence: ["boar", "dog", "bird", "monkey", "ram"], testKey: "l" },
  // Kirin is lightning called down from the sky: the Dragon seal, then
  // Chidori's seals.
  { id: "kirin", name: "雷遁・麒麟", banner: "雷遁・麒麟！", sequence: ["dragon", "ox", "hare", "monkey"], testKey: "i" },
  // A Mangekyō Sharingan technique with no seals, so it fires from its button.
  { id: "susanoo", name: "須佐能乎", banner: "須佐能乎！", sequence: [] },
  { id: "susanooPerfect", name: "須佐能乎・完全體", banner: "完全體・須佐能乎！", sequence: [] },
  { id: "sharingan", name: "寫輪眼", banner: "寫輪眼！", sequence: [], effect: "dojutsu", params: { variant: "sharingan" } },
  { id: "mangekyo", name: "萬花筒寫輪眼（鼬）・月讀", banner: "月讀！", sequence: [], effect: "dojutsu", params: { variant: "itachi" } },
  { id: "msSasuke", name: "萬花筒寫輪眼（佐助）・天照", banner: "天照！", sequence: [], effect: "dojutsu", params: { variant: "sasuke" } },
  { id: "emsSasuke", name: "永恆萬花筒（佐助）・加具土命", banner: "炎遁·加具土命！", sequence: [], effect: "dojutsu", params: { variant: "sasukeEternal" } },
  { id: "msMadara", name: "萬花筒寫輪眼（斑）", banner: "萬花筒寫輪眼！", sequence: [], effect: "dojutsu", params: { variant: "madara" } },
  { id: "emsMadara", name: "永恆萬花筒（斑）・天礙震星", banner: "天礙震星！", sequence: [], effect: "dojutsu", params: { variant: "madaraEternal" } },
  { id: "msObito", name: "萬花筒寫輪眼（帶土）・神威", banner: "神威！", sequence: [], effect: "dojutsu", params: { variant: "obito" } },
  { id: "msKakashi", name: "萬花筒寫輪眼（卡卡西）・神威", banner: "神威！", sequence: [], effect: "dojutsu", params: { variant: "kakashi" } },
  { id: "msShisui", name: "萬花筒寫輪眼（止水）・別天神", banner: "別天神！", sequence: [], effect: "dojutsu", params: { variant: "shisui" } },
  { id: "msIzuna", name: "萬花筒寫輪眼（泉奈）", banner: "萬花筒寫輪眼！", sequence: [], effect: "dojutsu", params: { variant: "izuna" } },
  { id: "rinnegan", name: "輪迴眼", banner: "輪迴眼！", sequence: [], effect: "dojutsu", params: { variant: "rinnegan" } },
  { id: "byakugan", name: "白眼", banner: "白眼！", sequence: [], effect: "dojutsu", params: { variant: "byakugan" } },
  // Seal orders below are from the Wikipedia jutsu list (jutsu_list.html).
  {
    id: "dragonFire", name: "火遁‧火龍炎彈", banner: "火遁‧火龍炎彈！",
    sequence: ["ram", "horse", "snake", "dragon", "rat", "ox", "tiger"], testKey: "a", effect: "fireball", variant: "dragons",
  },
  {
    id: "waterWave", name: "水遁‧水亂波", banner: "水遁‧水亂波！",
    sequence: ["dragon", "ox", "hare"], testKey: "u", effect: "fireball", variant: "water",
  },
  { id: "vacuum", name: "風遁·真空玉", banner: "風遁·真空玉！", sequence: ["rat", "hare", "dog"], testKey: "z" },
  { id: "earthWall", name: "土遁·土流壁", banner: "土遁·土流壁！", sequence: ["dragon", "ram"], testKey: "x", effect: "earth" },
];

// The panel groups jutsu by element.
const ELEMENTS = [
  // Newest additions, shown first and open; each also stays in its own group.
  { id: "new", name: "新增忍術", color: "#ff6fb0", jutsu: ["susanooPerfect", "w043", "emsMadara", "kirin", "magnet", "w196", "w133", "x023"] },
  { id: "dojutsu", name: "瞳術", color: "#ff4d5e", jutsu: [
    "sharingan", "mangekyo", "msSasuke", "emsSasuke", "msMadara", "emsMadara",
    "msObito", "msKakashi", "msShisui", "msIzuna", "susanoo", "susanooPerfect", "rinnegan", "byakugan",
  ] },
  { id: "fire", name: "火遁", color: "#ff7a3d", jutsu: ["fireball", "phoenix", "dragonFire"] },
  { id: "water", name: "水遁", color: "#4aa8ff", jutsu: ["waterWave"] },
  { id: "wind", name: "風遁", color: "#5fd6ad", jutsu: ["vacuum"] },
  { id: "lightning", name: "雷遁", color: "#a9bcff", jutsu: ["chidori", "kirin"] },
  { id: "earth", name: "土遁", color: "#c99a5b", jutsu: ["earthWall"] },
  {
    id: "rasengan", name: "螺旋丸系列", color: "#6cc4ff",
    jutsu: ["rasengan", "bigRasengan", "barrage", "planetary", "shuriken", "tailed", "rainbow", "magnet", "scorch", "nineTails"],
  },
  { id: "other", name: "其他忍術", color: "#c7a6ff", jutsu: ["clone", "summon"] },
];
// Each jutsu runs one effect; most share their id with it.
for (const j of JUTSUS) j.effect ||= j.id;

// The rest of the Wikipedia jutsu list, each drawn by one of the effect
// engines with its own settings (see jutsu-data.js). A few picked ones join
// the main list (霧隱之術, 水鮫彈, the 穢土轉生 family); the others go in the
// archive at the bottom of the panel and only fire from their buttons.
const FEATURED_LIST = new Set(["w031", "w040", "w043", "w240", "w241", "w242"]);
const ENGINE_EFFECT = {
  breath: "fireball", generic: "generic", kirin: "kirin", clone: "clone",
  earth: "earth", chidori: "chidori", rasengan: "rasengan", vacuum: "vacuum", hiraishin: "hiraishin",
};
for (const w of [...LIST_JUTSU, ...EXTRA_JUTSU]) {
  JUTSUS.push({
    id: w.id, name: w.name, banner: `${w.name}！`, sequence: w.seals, element: w.element, rank: w.rank,
    effect: ENGINE_EFFECT[w.engine], variant: w.params.variant || w.params.mode, params: w.params,
    sealNote: w.sealNote, fromList: true, archived: !FEATURED_LIST.has(w.id),
  });
}

// Only one jutsu per seal order can be made by signing (the first listed,
// so the hand-built ones win); the rest, and jutsu with no seals, are
// demo-button only.
const bySequence = new Map();
for (const j of JUTSUS) {
  const key = j.sequence.join();
  if (!j.sequence.length || j.archived) j.noTrigger = true;
  else if (bySequence.has(key)) {
    j.noTrigger = true;
    j.sameAs = bySequence.get(key).name;
  } else bySequence.set(key, j);
}
const SIGNABLE = JUTSUS.filter((j) => !j.noTrigger);
for (const el of ELEMENTS) {
  el.jutsu.push(...JUTSUS.filter((j) => j.fromList && !j.archived && j.element === el.id).map((j) => j.id));
  el.archive = JUTSUS.filter((j) => j.archived && j.element === el.id).map((j) => j.id);
}

// When a finished sequence is also the start of a longer one (十字印 is
// Shadow Clone but also starts Rasengan Barrage), wait this long for the next
// seal before firing the short one. Each seal that keeps a longer one going
// restarts the wait.
const PENDING_MS = 1600;

// Optional reference pictures numbered in zodiac order (子 = 1 ... 亥 = 12).
// The folder is gitignored, so they only show up when running locally; the
// public site falls back to the drawings in seals.js.
const LOCAL_SEAL_IMAGES = { rat: 1, ox: 2, tiger: 3, hare: 4, dragon: 5, snake: 6, horse: 7, ram: 8, monkey: 9, bird: 10, dog: 11, boar: 12 };

const STORAGE_KEY = "chidori-samples-v2";
const PHOTO_KEY = "chidori-photos-v2";
const INTRO_HIDE_KEY = "chidori-intro-hidden";
const COUNTDOWN_MS = 3000;
const RECORD_MS = 3000;
const PHOTO_AFTER_SAMPLES = 10;
const MAX_SAMPLES_PER_SEAL = 300;
const RECORD_INTERVAL_MS = 80;
const K = 7;
const MIN_CONFIDENCE = 0.6;
const STABLE_FRAMES = 6;
const SEQUENCE_TIMEOUT_MS = 4000;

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
  return { count: sorted.length, v, ext: extensionOf(v) };
}

// How straight each finger is: fingertip-to-wrist over knuckle-to-wrist
// distance, about 1 when curled and 2 when straight. Computed from the
// normalized vector, so samples recorded before this existed still work.
const FINGERS = [[4, 2], [8, 5], [12, 9], [16, 13], [20, 17]];
const EXT_WEIGHT = 1.5;

// 寅 Tiger and 未 Ram differ only in the ring and little fingers: interlaced
// in Tiger, the right hand's stacked on top of the left's in Ram. Their tips
// and last joints count more in the distance.
const RING_LITTLE = new Set([15, 16, 19, 20]);
const RING_LITTLE_WEIGHT = 3;
const POINT_WEIGHTS = Array.from({ length: 42 * 3 }, (_, i) => (RING_LITTLE.has(Math.floor(i / 3) % 21) ? RING_LITTLE_WEIGHT : 1));
const extCache = new WeakMap();

function extensionOf(v) {
  const ext = [];
  for (let hand = 0; hand * 63 < v.length; hand++) {
    const at = (i) => [v[hand * 63 + i * 3], v[hand * 63 + i * 3 + 1]];
    const [wx, wy] = at(0);
    for (const [tip, knuckle] of FINGERS) {
      const [tx, ty] = at(tip), [kx, ky] = at(knuckle);
      ext.push(Math.hypot(tx - wx, ty - wy) / (Math.hypot(kx - wx, ky - wy) || 1e-6));
    }
  }
  return ext;
}

function sampleExtension(sample) {
  let ext = extCache.get(sample);
  if (!ext) extCache.set(sample, (ext = extensionOf(sample.v)));
  return ext;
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
      for (let i = 0; i < s.v.length; i++) d += POINT_WEIGHTS[i] * (s.v[i] - features.v[i]) ** 2;
      const ext = sampleExtension(s);
      for (let i = 0; i < ext.length; i++) d += EXT_WEIGHT * (ext[i] - features.ext[i]) ** 2;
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

let currentJutsu = null;
let pending = null;

// Every jutsu tracks its own progress through its seal sequence. When several
// complete on the same seal the longest wins, and a short one that could still
// grow into a longer one waits for the next seal.
function onSeal(seal) {
  if (seal === "none" || activeJutsuId()) return;
  const now = performance.now();
  for (const j of SIGNABLE) {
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
  const couldGrowPast = (n) => SIGNABLE.some((k) => k.sequence.length > progress[k.id] && progress[k.id] >= n);
  const done = SIGNABLE
    .filter((j) => progress[j.id] === j.sequence.length)
    .sort((a, b) => b.sequence.length - a.sequence.length)[0];
  if (done) {
    if (couldGrowPast(done.sequence.length)) pending = { jutsu: done, at: now };
    else activateJutsu(done);
  } else if (pending) {
    // Still heading for something longer: keep waiting. Otherwise the chain
    // broke, so fire the short jutsu now.
    if (couldGrowPast(pending.jutsu.sequence.length)) pending.at = now;
    else activateJutsu(pending.jutsu);
  }
  renderSequence();
}

function checkPending(now) {
  if (pending && now - pending.at > PENDING_MS) activateJutsu(pending.jutsu);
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
  return currentJutsu?.id ?? null;
}

// Called by each effect when it finishes; several can run at once (Rasengan
// Barrage runs the clones too), so only the jutsu's own effect clears it.
function effectEnded(effect) {
  if (currentJutsu?.effect === effect) currentJutsu = null;
  renderSequence();
}

const RASENGAN_SOUND = {
  big: { pitch: 0.6 },
  shuriken: { pitch: 1.2, whistle: true },
  tailed: { pitch: 0.5, whistle: true },
  rainbow: { pitch: 1.3 },
  magnet: { pitch: 0.8 },
  scorch: { pitch: 0.45, whistle: true },
  nineTails: { pitch: 0.7, whistle: true },
};

function activateJutsu(jutsu) {
  pending = null;
  if (activeJutsuId()) return;
  for (const j of JUTSUS) progress[j.id] = 0;
  currentJutsu = jutsu;
  $("banner").textContent = jutsu.banner;
  replayAnimation($("banner"), "show");
  const params = jutsu.params || {};
  switch (jutsu.effect) {
    case "chidori":
      activateChidori(params);
      break;
    case "clone":
      shadowClone.activate(params);
      break;
    case "fireball":
      fireball.activate(jutsu.variant, params);
      if (jutsu.variant === "water" || params.palette === "water") sound.gush();
      else sound.roar();
      break;
    case "vacuum":
      vacuum.activate();
      break;
    case "earth":
      earthWall.activate(params);
      break;
    case "summon":
      summoning.activate();
      break;
    case "susanoo":
      susanoo.activate();
      sound.storm();
      sound.roar();
      break;
    case "hiraishin":
      hiraishin.activate();
      break;
    case "dojutsu":
      dojutsu.activate(params);
      sound.whoosh();
      break;
    case "susanooPerfect":
      susanooPerfect.activate();
      sound.storm();
      sound.roar();
      break;
    case "kirin":
      kirin.activate(params);
      sound.storm();
      break;
    case "generic":
      generic.activate(params.kind, params);
      ELEMENT_SOUND[jutsu.element]?.();
      break;
    default:
      if (jutsu.variant === "barrage") shadowClone.activate();
      rasengan.activate(jutsu.variant);
      sound.humStart(RASENGAN_SOUND[jutsu.variant]);
  }
  renderSequence();
}

// Archetype effects borrow a sound for their element.
const ELEMENT_SOUND = {
  fire: () => sound.roar(),
  water: () => sound.gush(),
  wind: () => sound.whoosh(),
  earth: () => sound.rumble(),
  lightning: () => sound.thunder(false),
  other: () => sound.thump(),
};

const shadowClone = createShadowClone({
  canvas,
  ctx,
  video,
  getSegmenter: () => segmenter,
  onPoof: () => sound.poof(),
  onEnd: () => effectEnded("clone"),
});

const rasengan = createRasengan({
  canvas,
  ctx,
  getHands: () => hands,
  getCloneTransforms: () => shadowClone.transforms,
  onEnd: () => {
    sound.humStop();
    effectEnded("rasengan");
  },
});

function shake(ms) {
  canvas.classList.add("shake");
  setTimeout(() => {
    if (!chidori.active) canvas.classList.remove("shake");
  }, ms);
}

const summoning = createSummoning({
  canvas,
  ctx,
  onBurst: () => {
    sound.thump();
    shake(450);
  },
  onBark: () => sound.bark(),
  onEnd: () => effectEnded("summon"),
});

// Kirin strikes the signer's right hand, or the middle of the frame.
const kirin = createKirin({
  canvas,
  ctx,
  getTarget: () => {
    if (!hands.length) return { x: canvas.width * 0.55, y: canvas.height * 0.6 };
    const hand = hands.reduce((best, h) => (h[0].x > best[0].x ? h : best));
    return toPx(hand[9]);
  },
  onStrike: (main) => {
    sound.thunder(main);
    shake(main ? 600 : 250);
  },
  onEnd: () => effectEnded("kirin"),
});

const vacuum = createVacuumSphere({
  canvas,
  ctx,
  video,
  getFaceDetector: () => faceDetector,
  onShot: () => sound.whoosh(),
  onEnd: () => effectEnded("vacuum"),
});

const earthWall = createEarthWall({
  canvas,
  ctx,
  onRise: () => {
    sound.rumble();
    shake(700);
  },
  onCrumble: () => sound.rumble(0.5),
  onEnd: () => effectEnded("earth"),
});

const susanoo = createSusanoo({
  canvas,
  ctx,
  video,
  getSegmenter: () => segmenter,
  getFaceDetector: () => faceDetector,
  onEnd: () => effectEnded("susanoo"),
});

const DOJUTSU_SOUND = {
  amaterasu: () => sound.roar(),
  kagutsuchi: () => sound.roar(),
  kamui: () => sound.whoosh(),
  kamuiSelf: () => sound.whoosh(),
  pressure: () => sound.rumble(0.6),
  meteor: () => sound.rumble(1),
  crows: () => sound.whoosh(),
};

const hiraishin = createHiraishin({
  canvas,
  ctx,
  video,
  getSegmenter: () => segmenter,
  getHands: () => hands,
  onThrow: () => sound.whoosh(),
  onJump: () => {
    sound.whoosh();
    sound.chime();
  },
  onEnd: () => effectEnded("hiraishin"),
});

const dojutsu = createDojutsu({
  canvas,
  ctx,
  video,
  getFaceDetector: () => faceDetector,
  onAwaken: (variant) => (["sharingan", "rinnegan", "byakugan"].includes(variant) ? sound.chime() : sound.thunder(false)),
  onAbility: (ability) => DOJUTSU_SOUND[ability]?.(),
  onEnd: () => effectEnded("dojutsu"),
});

const susanooPerfect = createPerfectSusanoo({
  canvas,
  ctx,
  video,
  getSegmenter: () => segmenter,
  getFaceDetector: () => faceDetector,
  onLoose: () => {
    sound.whoosh();
    sound.thunder(false);
  },
  onEnd: () => effectEnded("susanooPerfect"),
});

const generic = createGeneric({
  canvas,
  ctx,
  video,
  getHands: () => hands,
  getSegmenter: () => segmenter,
  getFaceDetector: () => faceDetector,
  onEnd: () => effectEnded("generic"),
});

const fireball = createFireball({
  canvas,
  ctx,
  video,
  getFaceDetector: () => faceDetector,
  onEnd: () => effectEnded("fireball"),
});

// ---------- chidori ----------

function toPx(p) {
  return { x: p.x * canvas.width, y: p.y * canvas.height };
}

const chidori = createChidori({
  canvas,
  ctx,
  getHands: () => hands,
  onEnd: () => {
    canvas.classList.remove("shake");
    sound.stop();
    effectEnded("chidori");
  },
});

function activateChidori(params = {}) {
  chidori.activate(params);
  replayAnimation($("flash"), "go");
  canvas.classList.add("shake");
  sound.start();
}

// ---------- sound ----------

const sound = (() => {
  let ac = null;
  let out = null;
  let nodes = null;

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ac && AC) {
      ac = new AC();
      // Every sound goes through one master gain, so turning 音效 off
      // silences the ones already playing too.
      out = ac.createGain();
      out.connect(ac.destination);
    }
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
    burst.connect(lowpass).connect(burstGain).connect(out);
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
    src.connect(bandpass).connect(crackle).connect(master).connect(out);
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
    src.connect(filter).connect(gain).connect(out);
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
    src.connect(lowpass).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 6);

    const crackle = ac.createBufferSource();
    crackle.buffer = noise(6);
    const highpass = ac.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 2500;
    const crackleGain = ac.createGain();
    crackleGain.gain.value = 0;
    crackle.connect(highpass).connect(crackleGain).connect(out);
    crackle.start(now);
    crackle.stop(now + 6);
    for (let t = 0.2; t < 5.4; t += 0.04) {
      crackleGain.gain.setValueAtTime(Math.random() < 0.3 ? 0.25 * Math.random() : 0, now + t);
    }
  }

  // Rasengan hum: band-passed noise whose pitch wobbles like a spinning rotor,
  // over a low buzzing tone that winds up as the ball forms.
  let humNodes = null;

  function humStart({ pitch = 1, whistle = false } = {}) {
    if (!$("soundOn").checked || !ensure()) return;
    humStop();
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(2);
    src.loop = true;
    const bandpass = ac.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 700 * pitch;
    bandpass.Q.value = 1.2;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 9;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 350;
    lfo.connect(lfoGain).connect(bandpass.frequency);
    const tone = ac.createOscillator();
    tone.type = "sawtooth";
    tone.frequency.setValueAtTime(60 * pitch, now);
    tone.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.6);
    const toneFilter = ac.createBiquadFilter();
    toneFilter.type = "lowpass";
    toneFilter.frequency.value = 400;
    const toneGain = ac.createGain();
    toneGain.gain.value = 0.12;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.6, now + 0.4);
    src.connect(bandpass).connect(master);
    tone.connect(toneFilter).connect(toneGain).connect(master);
    master.connect(out);
    src.start();
    lfo.start();
    tone.start();
    const sources = [src, lfo, tone];
    // Rasenshuriken scream: a high whistle of narrow band-passed noise.
    if (whistle) {
      const air = ac.createBufferSource();
      air.buffer = noise(2);
      air.loop = true;
      const narrow = ac.createBiquadFilter();
      narrow.type = "bandpass";
      narrow.frequency.value = 2600;
      narrow.Q.value = 8;
      const airGain = ac.createGain();
      airGain.gain.value = 1.4;
      air.connect(narrow).connect(airGain).connect(master);
      air.start();
      sources.push(air);
    }
    humNodes = { sources, master };
  }

  function humStop() {
    if (!humNodes) return;
    const { sources, master } = humNodes;
    humNodes = null;
    const t = ac.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.3);
    for (const node of sources) node.stop(t + 0.35);
  }

  // Summoning: a deep thud as the palm hits the ground, then the smoke poof.
  function thump() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.35);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.55);
    poof();
  }

  // Kirin: the storm's low rumble as the clouds gather.
  function storm() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(5);
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 180;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.8, now + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 5);
    src.connect(lowpass).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 5);
  }

  // A thunderclap: a sharp crack, then a rolling boom.
  function thunder(big) {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const crack = ac.createBufferSource();
    crack.buffer = noise(0.3);
    const highpass = ac.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 1500;
    const crackGain = ac.createGain();
    crackGain.gain.setValueAtTime(big ? 1 : 0.5, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    crack.connect(highpass).connect(crackGain).connect(out);
    crack.start(now);
    crack.stop(now + 0.3);

    const boom = ac.createBufferSource();
    boom.buffer = noise(2.5);
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(600, now);
    lowpass.frequency.exponentialRampToValueAtTime(120, now + 2);
    const boomGain = ac.createGain();
    boomGain.gain.setValueAtTime(big ? 1 : 0.4, now + 0.02);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + (big ? 2.4 : 1.2));
    boom.connect(lowpass).connect(boomGain).connect(out);
    boom.start(now);
    boom.stop(now + 2.5);
  }

  // A small dog's bark: a buzzy tone that jumps up and drops, shaped by a
  // vowel-like filter.
  function bark() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(760, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.16);
    const formant = ac.createBiquadFilter();
    formant.type = "bandpass";
    formant.frequency.value = 1100;
    formant.Q.value = 3;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.7, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(formant).connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Water Wave: a rushing gush, band-passed noise that swells and bubbles.
  function gush() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(4.5);
    const bandpass = ac.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 900;
    bandpass.Q.value = 0.8;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 7;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain).connect(bandpass.frequency);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.9, now + 0.3);
    gain.gain.setValueAtTime(0.9, now + 3.4);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 4.4);
    src.connect(bandpass).connect(gain).connect(out);
    src.start(now);
    lfo.start(now);
    src.stop(now + 4.5);
    lfo.stop(now + 4.5);
  }

  // Vacuum Sphere: a quick whoosh, a band of noise sweeping down.
  function whoosh() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(0.5);
    const bandpass = ac.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.Q.value = 2;
    bandpass.frequency.setValueAtTime(2400, now);
    bandpass.frequency.exponentialRampToValueAtTime(500, now + 0.35);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.8, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(bandpass).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.5);
  }

  // Dōjutsu awakening: a bright ringing chime that falls away.
  function chime() {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    for (const [freq, level] of [[1760, 0.25], [2640, 0.12], [3520, 0.06]]) {
      const osc = ac.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, now + 1.2);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(level, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  // Earth Flow Wall: grinding, rumbling rock.
  function rumble(level = 1) {
    if (!$("soundOn").checked || !ensure()) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noise(1.6);
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 220;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    src.connect(lowpass).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 1.6);
  }

  function setEnabled(on) {
    if (!ac) return;
    out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.02);
    if (!on) {
      stop();
      humStop();
    }
  }

  return { setEnabled, ensure, start, stop, poof, roar, humStart, humStop, thump, storm, thunder, bark, gush, whoosh, rumble, chime };
})();
$("soundOn").addEventListener("change", (e) => sound.setEnabled(e.target.checked));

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
  let anyShown = false;
  for (const row of $("sequence").querySelectorAll(".hud-row")) {
    const id = row.dataset.jutsu;
    const shown = active ? active === id : progress[id] > 0 || pending?.jutsu.id === id;
    row.hidden = !shown;
    anyShown ||= shown;
  }
  $("sequence").hidden = !anyShown;
  for (const j of JUTSUS) {
    if (progress[j.id] > 0) {
      const entry = $("guide").querySelector(`[data-jutsu="${j.id}"]`);
      entry?.setAttribute("open", "");
      entry?.closest(".element-group")?.setAttribute("open", "");
    }
  }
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
  $("sequence").innerHTML = SIGNABLE.map((j) => `
    <div class="hud-row" data-jutsu="${j.id}">
      <span class="jutsu-name">${j.name}</span>
      ${j.sequence.map((id) => {
        const seal = SEALS.find((s) => s.id === id);
        return `<span class="seal">${seal.kanji}<small>${seal.label.split(" ").pop()}</small></span>`;
      }).join(`<span class="arrow">›</span>`)}
    </div>`).join("");
}

// A folding group per element, holding whatever each jutsu puts in it.
function renderElementGroups(container, open, fill, keep = () => true, field = "jutsu") {
  container.innerHTML = "";
  for (const el of ELEMENTS) {
    const list = el[field].map((id) => JUTSUS.find((j) => j.id === id)).filter(keep);
    if (!list.length) continue;
    const group = document.createElement("details");
    group.className = "element-group";
    group.open = open || (el.id === "new" && field === "jutsu" && container.id === "demoButtons");
    group.style.setProperty("--el", el.color);
    group.innerHTML = `<summary><span class="el-dot"></span><h3>${el.name}</h3><span class="el-count">${list.length}</span></summary><div class="el-body"></div>`;
    const body = group.querySelector(".el-body");
    for (const j of list) fill(body, j);
    container.append(group);
  }
}

function renderDemoButtons() {
  for (const [container, field] of [[$("demoButtons"), "jutsu"], [$("archiveButtons"), "archive"]]) {
    renderElementGroups(container, false, (body, j) => addDemoButton(body, j), () => true, field);
  }
}

function addDemoButton(body, j) {
  const btn = document.createElement("button");
  btn.dataset.name = j.name;
  btn.innerHTML = `<b>${j.name}</b>${j.testKey ? `<kbd>${j.testKey.toUpperCase()}</kbd>` : ""}`;
  btn.addEventListener("click", () => {
    if (!loopStarted) {
      setStatus("請先開啟鏡頭。");
      return;
    }
    activateJutsu(j);
  });
  body.append(btn);
}

// Filter the archive buttons by name; matching groups open while searching.
function filterDemo(query) {
  const q = query.trim();
  for (const group of $("archiveButtons").querySelectorAll(".element-group")) {
    let shown = 0;
    for (const btn of group.querySelectorAll("button")) {
      const hit = !q || btn.dataset.name.includes(q);
      btn.hidden = !hit;
      shown += hit;
    }
    group.hidden = !shown;
    group.open = Boolean(q) && shown > 0;
  }
}

function renderGuide() {
  // Each jutsu folds away inside its element; its summary shows the seal order.
  renderElementGroups($("guide"), false, (container, j) => {
    const section = document.createElement("details");
    section.className = "jutsu";
    section.dataset.jutsu = j.id;
    const order = j.sequence.map((id) => SEALS.find((s) => s.id === id).kanji).join(" → ");
    const notes = [
      j.sameAs && `結印和「${j.sameAs}」相同，只能用示範按鈕發動。`,
      j.sealNote,
    ].filter(Boolean).map((n) => `<p class="seal-note">${n}</p>`).join("");
    section.innerHTML = `<summary><h3>${j.name}</h3><span class="order">${order}</span></summary>${notes}<div class="cards"></div>`;
    container.append(section);
    // Cards (and their pictures) are only built when the entry is opened.
    const cards = section.querySelector(".cards");
    section.addEventListener("toggle", () => {
      if (!section.open || cards.childElementCount) return;
      j.sequence.forEach((id, i) => cards.append(renderCard(id, i)));
      renderSequence();
    });
  }, (j) => j.sequence.length > 0);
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
  checkPending(now);
  drawVideo();
  shadowClone.draw(now);
  susanoo.draw(now);
  susanooPerfect.draw(now);
  hiraishin.draw(now);
  dojutsu.draw(now);
  drawSkeleton();
  chidori.draw(now);
  rasengan.draw(now);
  fireball.draw(now);
  kirin.draw(now);
  earthWall.draw(now);
  generic.draw(now);
  vacuum.draw(now);
  summoning.draw(now);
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

// Train-your-seals reminder; closes via ×, the OK button or Esc.
$("intro").addEventListener("close", () => {
  if ($("introHide").checked) saveJSON(INTRO_HIDE_KEY, true);
});
if (!loadJSON(INTRO_HIDE_KEY, false)) $("intro").showModal();
$("startBtn").addEventListener("click", start);
$("jutsuSearch").addEventListener("input", (e) => filterDemo(e.target.value));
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
  if (e.repeat || $("intro").open) return;
  const seal = SEALS.find((s) => s.key === e.key);
  const jutsu = JUTSUS.find((j) => j.testKey === e.key.toLowerCase());
  if (e.key === " " && rasengan.active) {
    e.preventDefault();
    rasengan.throwNow();
  } else if (seal) startSession(seal.id);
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
