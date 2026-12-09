// Hand-seal illustrations, redrawn from the poses in the manga's twelve-seal
// chart and drawn the same way round: as seen from the front, so left and
// right are swapped compared with the mirrored camera view. Each hand wears
// a fingerless glove with a metal plate; the sleeves are colored so the two
// hands can be told apart, and each forearm runs off the edge it comes from.
// Finger angles: 0 points up, 90 points right, 180 down, 270 left.

const SKIN = "#f6d2b0";
const SKIN_SHADE = "#e3b08a";
const LINE = "#2a1d17";
const GLOVE = "#2b2d35";
const PLATE = "#cfd6de";
const HANDS = {
  a: { sleeve: "#3f74b5", sleeveLine: "#1d3a5c" },
  b: { sleeve: "#d27a3e", sleeveLine: "#6b3a17" },
};

const stroke = `stroke="${LINE}" stroke-width="2" stroke-linejoin="round"`;

// A finger pointing up from (0, 0), slightly tapered, with knuckle creases,
// an optional nail, and a glove covering the base.
function finger(x, y, len, angle, { w = 16, nail = true, glove = 0.28, curled = false } = {}) {
  const b = w / 2, t = w * 0.42;
  const outline = `M ${-b} 4 L ${-t} ${-len + t} A ${t} ${t} 0 0 1 ${t} ${-len + t} L ${b} 4 Z`;
  const parts = [`<path d="${outline}" fill="${curled ? SKIN_SHADE : SKIN}" ${stroke}/>`];
  for (const f of curled ? [] : [0.42, 0.7]) {
    const cy = -len * f, hw = b * 0.55;
    parts.push(`<path d="M ${-hw} ${cy} Q 0 ${cy + 2.5} ${hw} ${cy}" fill="none" stroke="${LINE}" stroke-width="1.1" opacity=".55"/>`);
  }
  if (nail && !curled) {
    parts.push(`<rect x="${-t * 0.62}" y="${-len + t * 0.35}" width="${t * 1.24}" height="${t * 1.5}" rx="${t * 0.55}"
      fill="#fbe7d6" stroke="${LINE}" stroke-width="1.1"/>`);
  }
  if (glove > 0) {
    const g = len * glove;
    parts.push(`<path d="M ${-b - 0.5} 4 L ${-b + 0.3} ${-g} Q 0 ${-g - 3} ${b - 0.3} ${-g} L ${b + 0.5} 4 Z" fill="${GLOVE}" ${stroke}/>`);
  }
  return `<g transform="translate(${x} ${y}) rotate(${angle})">${parts.join("")}</g>`;
}

// The rounded bend where a finger folds over.
function knuckle(x, y, r = 8) {
  return `<path d="M ${x - r} ${y + 3} A ${r} ${r} 0 0 1 ${x + r} ${y + 3} Z" fill="${SKIN_SHADE}" ${stroke}/>`;
}

const thumb = (x, y, len, angle, opts = {}) => finger(x, y, len, angle, { w: 19, glove: 0.35, ...opts });

// Back of a gloved hand with a riveted metal plate.
function handBack(x, y, w, h, r = 14) {
  const px = x + w * 0.2, py = y + h * 0.22, pw = w * 0.6, ph = h * 0.5;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${GLOVE}" ${stroke}/>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="3" fill="${PLATE}" ${stroke}/>
    <path d="M ${px + pw * 0.25} ${py + ph * 0.85} L ${px + pw * 0.55} ${py + ph * 0.15}
             M ${px + pw * 0.45} ${py + ph * 0.85} L ${px + pw * 0.75} ${py + ph * 0.15}"
      stroke="#8f9aa6" stroke-width="1.6"/>
    ${[[0.1, 0.18], [0.9, 0.18], [0.1, 0.82], [0.9, 0.82]]
      .map(([fx, fy]) => `<circle cx="${px + pw * fx}" cy="${py + ph * fy}" r="1.6" fill="${LINE}"/>`).join("")}`;
}

// Palm side of a gloved hand: no plate, just a padded palm and creases.
function handPalm(x, y, w, h, r = 14) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${GLOVE}" ${stroke}/>
    <rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="${r - 5}" fill="#3d404b"/>
    <path d="M ${x + 12} ${y + h * 0.38} Q ${x + w * 0.5} ${y + h * 0.3} ${x + w - 12} ${y + h * 0.42}
             M ${x + 14} ${y + h * 0.6} Q ${x + w * 0.45} ${y + h * 0.66} ${x + w * 0.62} ${y + h - 10}"
      fill="none" stroke="#6b707e" stroke-width="1.6" stroke-linecap="round"/>`;
}

// Forearm in a colored sleeve, given as a polygon so it can come in at an angle.
function forearm(points, hand) {
  return `<polygon points="${points}" fill="${HANDS[hand].sleeve}" stroke="${HANDS[hand].sleeveLine}" stroke-width="2" stroke-linejoin="round"/>`;
}

function label(x, y, text, hand) {
  return `<text x="${x}" y="${y}" font-size="15" font-weight="700" text-anchor="middle"
    fill="${HANDS[hand].sleeveLine}">${text}</text>`;
}

// Everything in a layer gets a soft drop shadow so overlapping hands separate.
function layer(id, body) {
  return `<g filter="url(#${id}-shadow)">${body}</g>`;
}

function svg(id, layers) {
  return `<svg viewBox="0 0 300 240" xmlns="http://www.w3.org/2000/svg" role="img">
    <defs><filter id="${id}-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#000" flood-opacity=".28"/>
    </filter></defs>
    ${layers.join("")}
  </svg>`;
}

// Visible finger lengths from the knuckle, in real-hand proportions, shared by
// every hand so all of them are the same size.
const MIDDLE = 112;
const LEN = {
  index: Math.round(MIDDLE * 0.9),
  middle: MIDDLE,
  ring: Math.round(MIDDLE * 0.9),
  pinky: Math.round(MIDDLE * 0.72),
  thumb: Math.round(MIDDLE * 0.58),
};

// 丑 Ox: the hands interlock at 90 degrees. Seen from the front, the signer's
// right hand comes in from the left: it lies flat, palm down, its index and
// little fingers straight and passing behind the other hand, while its middle
// and ring fingers hook around the other hand's fingers and fold down in
// front. The signer's left hand stands upright with its palm facing the right
// hand, seen from the side: all five fingers straight, the four fingers
// stacked edge-on and the thumb pointing forward.
const ox = svg("ox", [
  layer("ox", [
    forearm("-10,98 50,94 50,146 -10,150", "a"),
    finger(118, 101, LEN.index, 90),
    finger(118, 143, LEN.pinky, 90, { w: 14 }),
  ].join("")),
  layer("ox", [
    finger(192, 162, LEN.pinky, 0, { w: 14, nail: false, glove: 0.12 }),
    finger(188, 162, LEN.ring, 0, { w: 15, nail: false, glove: 0.12 }),
    finger(184, 162, LEN.middle, 0, { w: 15, nail: false, glove: 0.12 }),
    finger(179, 162, LEN.index, 0, { nail: false, glove: 0.12 }),
    forearm("204,190 310,200 310,240 204,224", "b"),
    handPalm(164, 152, 50, 72, 12),
    thumb(170, 192, LEN.thumb - 18, 270),
  ].join("")),
  layer("ox", [
    finger(118, 115, 66, 90),
    finger(118, 129, 58, 90),
    finger(184, 115, 28, 180, { glove: 0, w: 15 }),
    finger(176, 129, 26, 180, { glove: 0, w: 15 }),
    knuckle(184, 109),
    knuckle(176, 123),
    handBack(40, 92, 84, 64),
  ].join("")),
  label(70, 78, "右手（掌心朝下）", "a"),
  label(254, 128, "左手", "b"),
  label(254, 146, "（掌心朝右手）", "b"),
]);

// 卯 Hare: both hands make a finger gun. The upper hand points right with its
// thumb up; the lower hand sits in front and points left.
const hare = svg("hare", [
  layer("hare", [
    forearm("-10,74 84,70 84,124 -10,128", "a"),
    finger(152, 98, LEN.index, 90),
    thumb(144, 72, LEN.thumb, 14),
    finger(152, 112, 16, 90, { curled: true, glove: 0.6 }),
    finger(150, 124, 14, 90, { curled: true, glove: 0.6, w: 14 }),
    handBack(78, 64, 80, 70),
  ].join("")),
  layer("hare", [
    forearm("214,146 310,140 310,198 214,202", "b"),
    finger(146, 166, LEN.index, 270),
    finger(146, 180, 16, 270, { curled: true, glove: 0.6 }),
    finger(148, 192, 14, 270, { curled: true, glove: 0.6, w: 14 }),
    handBack(142, 136, 80, 72),
  ].join("")),
]);

// 申 Monkey: both hands lie flat, palms pressed together, fingers straight and
// pointing toward the other wrist. Hand A's fingers show above hand B's back.
const monkey = svg("monkey", [
  layer("monkey", [
    forearm("-10,104 70,100 70,148 -10,152", "a"),
    finger(136, 104, LEN.index, 90, { w: 13, nail: false, glove: 0.15 }),
    finger(136, 113, LEN.middle, 90, { w: 13, nail: false, glove: 0.15 }),
    finger(136, 122, LEN.ring, 90, { w: 13, nail: false, glove: 0.15 }),
    handBack(60, 94, 82, 60),
  ].join("")),
  layer("monkey", [
    forearm("232,116 310,112 310,164 232,168", "b"),
    finger(160, 122, LEN.index, 270, { w: 14 }),
    finger(160, 135, LEN.middle, 270, { w: 14 }),
    finger(160, 148, LEN.ring, 270, { w: 14 }),
    finger(160, 160, LEN.pinky, 270, { w: 12 }),
    handBack(152, 112, 84, 62),
  ].join("")),
]);

// 十字印 Cross (Shadow Clone): each hand holds up its index and middle fingers
// with the other fingers curled. One hand's two fingers stand upright; the
// other hand's two fingers lie across them in front, making a cross.
const cross = svg("cross", [
  layer("cross", [
    finger(144, 160, LEN.index, 0),
    finger(160, 158, LEN.middle, 0),
    finger(176, 162, 18, 0, { curled: true, glove: 0.5 }),
    finger(190, 166, 16, 0, { w: 14, curled: true, glove: 0.5 }),
    forearm("136,210 196,210 202,246 130,246", "b"),
    handBack(128, 154, 74, 62),
    thumb(134, 196, 34, 300, { curled: true }),
  ].join("")),
  layer("cross", [
    forearm("-10,100 50,96 50,148 -10,152", "a"),
    finger(104, 110, LEN.index, 90),
    finger(104, 125, LEN.middle, 90),
    finger(104, 139, 18, 90, { curled: true, glove: 0.5 }),
    finger(102, 151, 16, 90, { w: 14, curled: true, glove: 0.5 }),
    handBack(36, 96, 74, 64),
  ].join("")),
]);

// Both forearms come in low from the sides for the upright two-handed seals.
const lowArms = [
  forearm("-10,200 104,188 110,230 -10,240", "a"),
  forearm("310,200 196,188 190,230 310,240", "b"),
].join("");

// Interlaced lower fingers: rows alternate between the hands, each lying
// across the back of the other hand.
function interlace(rows, startY, { from = 0 } = {}) {
  const out = [];
  for (let i = 0; i < rows; i++) {
    const y = startY + i * 12;
    const left = (i + from) % 2 === 0;
    out.push(left
      ? finger(122, y, 58, 90, { w: 13, glove: 0.25 })
      : finger(178, y, 58, 270, { w: 13, glove: 0.25 }));
  }
  return out.join("");
}

// 寅 Tiger: fingers interlaced, both index and middle fingers pressed
// together and pointing straight up.
const tiger = svg("tiger", [
  lowArms,
  layer("tiger", [
    finger(140, 170, LEN.middle, 0, { w: 13 }),
    finger(160, 170, LEN.middle, 0, { w: 13 }),
    finger(145, 168, LEN.index, 0, { w: 14 }),
    finger(155, 168, LEN.index, 0, { w: 14 }),
    handBack(98, 160, 52, 66),
    handBack(150, 160, 52, 66),
  ].join("")),
  layer("tiger", interlace(3, 172)),
]);

// 巳 Snake: palms together and every finger interlaced, wrapping over the
// backs of the hands.
const snake = svg("snake", [
  lowArms,
  layer("snake", [
    handBack(98, 120, 52, 106),
    handBack(150, 120, 52, 106),
  ].join("")),
  layer("snake", interlace(4, 128)),
  layer("snake", [
    thumb(138, 168, 30, 12, { w: 16 }),
    thumb(162, 168, 30, -12, { w: 16 }),
  ].join("")),
]);

// 未 Ram: like 寅 Tiger, both hands' index and middle fingers are pressed
// together and point up, but the ring and little fingers are not interlaced:
// the right hand's lie on top of the left hand's. Seen from the front, the
// right hand comes in from the left.
const ram = svg("ram", [
  lowArms,
  layer("ram", [
    finger(140, 170, LEN.middle, 0, { w: 13 }),
    finger(160, 170, LEN.middle, 0, { w: 13 }),
    finger(145, 168, LEN.index, 0, { w: 14 }),
    finger(155, 168, LEN.index, 0, { w: 14 }),
    handBack(98, 160, 52, 66),
    handBack(150, 160, 52, 66),
  ].join("")),
  layer("ram", [
    finger(178, 176, 58, 270, { w: 13, glove: 0.25 }),
    finger(178, 189, 54, 270, { w: 13, glove: 0.25 }),
  ].join("")),
  layer("ram", [
    finger(122, 172, 58, 90, { w: 13, glove: 0.25 }),
    finger(122, 185, 54, 90, { w: 13, glove: 0.25 }),
  ].join("")),
]);

// 午 Horse: the index fingers meet at the top in a peak; the other fingers
// interlock between the hands.
const horse = svg("horse", [
  forearm("-10,146 50,136 50,192 -10,202", "a"),
  forearm("310,146 250,136 250,192 310,202", "b"),
  layer("horse", [
    finger(108, 150, LEN.index, 28),
    finger(192, 150, LEN.index, -28),
    handBack(40, 120, 74, 76),
    handBack(186, 120, 74, 76),
  ].join("")),
  layer("horse", [
    finger(108, 160, 46, 90, { w: 13, curled: true, glove: 0.2 }),
    finger(192, 168, 46, 270, { w: 13, curled: true, glove: 0.2 }),
    finger(108, 176, 46, 90, { w: 13, curled: true, glove: 0.2 }),
    finger(192, 184, 46, 270, { w: 13, curled: true, glove: 0.2 }),
  ].join("")),
]);

// 亥 Boar: both hands hang down side by side, backs facing out, fingers
// curled under and touching at the bottom.
const boar = svg("boar", [
  forearm("-10,30 100,62 100,112 -10,86", "a"),
  forearm("310,30 200,62 200,112 310,86", "b"),
  layer("boar", [
    ...[101, 114, 127, 140].map((x) => finger(x, 168, 30, 180, { w: 13, curled: true, glove: 0.3 })),
    ...[160, 173, 186, 199].map((x) => finger(x, 168, 30, 180, { w: 13, curled: true, glove: 0.3 })),
    handBack(92, 66, 58, 108),
    handBack(150, 66, 58, 108),
  ].join("")),
]);

// 螺旋丸 Rasengan pose: one open hand, fingers spread, palm toward the camera.
// Seen from the front, a right hand's thumb is on the viewer's right.
const palm = svg("palm", [
  forearm("124,192 178,192 184,246 118,246", "a"),
  layer("palm", [
    finger(120, 130, LEN.pinky, -16, { w: 14, nail: false, glove: 0.18 }),
    finger(137, 126, LEN.ring, -6, { nail: false, glove: 0.18 }),
    finger(155, 124, LEN.middle, 0, { nail: false, glove: 0.18 }),
    finger(173, 126, LEN.index, 8, { nail: false, glove: 0.18 }),
    thumb(184, 172, LEN.thumb, 58, { nail: false }),
    handPalm(110, 120, 80, 78),
  ].join("")),
]);

// 超大玉螺旋丸 pose: both hands open side by side, palms toward the camera,
// as if holding a huge ball. Seen from the front, each thumb points inward.
const twoPalms = svg("twoPalms", [
  forearm("62,192 116,192 122,246 56,246", "a"),
  forearm("184,192 238,192 244,246 178,246", "b"),
  layer("twoPalms", [
    finger(60, 132, LEN.pinky * 0.8, -18, { w: 12, nail: false, glove: 0.18 }),
    finger(74, 128, LEN.ring * 0.8, -8, { w: 13, nail: false, glove: 0.18 }),
    finger(89, 126, LEN.middle * 0.8, 0, { w: 13, nail: false, glove: 0.18 }),
    finger(104, 128, LEN.index * 0.8, 8, { w: 13, nail: false, glove: 0.18 }),
    thumb(114, 168, LEN.thumb * 0.8, 58, { w: 16, nail: false }),
    handPalm(52, 122, 66, 66),
    finger(240, 132, LEN.pinky * 0.8, 18, { w: 12, nail: false, glove: 0.18 }),
    finger(226, 128, LEN.ring * 0.8, 8, { w: 13, nail: false, glove: 0.18 }),
    finger(211, 126, LEN.middle * 0.8, 0, { w: 13, nail: false, glove: 0.18 }),
    finger(196, 128, LEN.index * 0.8, -8, { w: 13, nail: false, glove: 0.18 }),
    thumb(186, 168, LEN.thumb * 0.8, -58, { w: 16, nail: false }),
    handPalm(182, 122, 66, 66),
  ].join("")),
]);

// 子 Rat: two fists stacked; the upper hand grips the lower hand's raised
// index and middle fingers.
const rat = svg("rat", [
  forearm("-10,152 112,142 116,204 -10,214", "b"),
  layer("rat", [
    finger(150, 136, 44, 0, { w: 15 }),
    finger(163, 136, 46, 0, { w: 15 }),
    handBack(112, 130, 66, 80),
    ...[0, 1, 2, 3].map((k) => finger(176, 146 + k * 15, 16, 90, { w: 13, curled: true, glove: 0.5 })),
  ].join("")),
  forearm("-10,58 110,50 114,108 -10,118", "a"),
  layer("rat", [
    handBack(110, 42, 72, 80),
    ...[0, 1, 2, 3].map((k) => finger(180, 58 + k * 16, 18, 90, { w: 14, curled: true, glove: 0.5 })),
    thumb(122, 116, 26, 160, { w: 16, curled: true }),
  ].join("")),
]);

// 辰 Dragon: fingers interlaced, both thumbs crossed on top, both little
// fingers pointing down side by side underneath.
const dragon = svg("dragon", [
  lowArms,
  layer("dragon", [
    finger(145, 196, 30, 180, { w: 12 }),
    finger(155, 196, 30, 180, { w: 12 }),
    handBack(98, 110, 52, 96),
    handBack(150, 110, 52, 96),
  ].join("")),
  layer("dragon", interlace(5, 122)),
  layer("dragon", [
    thumb(144, 122, 34, 14, { w: 16 }),
    thumb(156, 122, 34, -14, { w: 16 }),
  ].join("")),
]);

// 酉 Bird: both hands' fingers straight and pressed together into a peak,
// thumbs pointing down in the middle.
const bird = svg("bird", [
  forearm("-10,196 84,172 94,224 -10,240", "a"),
  forearm("310,196 216,172 206,224 310,240", "b"),
  layer("bird", [
    finger(128, 160, LEN.pinky, 18, { w: 12 }),
    finger(124, 168, LEN.ring, 19, { w: 13 }),
    finger(120, 176, LEN.middle * 0.98, 19.5, { w: 13 }),
    finger(116, 184, LEN.index * 1.04, 20, { w: 14 }),
    finger(172, 160, LEN.pinky, -18, { w: 12 }),
    finger(176, 168, LEN.ring, -19, { w: 13 }),
    finger(180, 176, LEN.middle * 0.98, -19.5, { w: 13 }),
    finger(184, 184, LEN.index * 1.04, -20, { w: 14 }),
    handBack(70, 150, 66, 72),
    handBack(164, 150, 66, 72),
  ].join("")),
  layer("bird", [
    thumb(142, 172, 36, 172, { w: 16 }),
    thumb(158, 172, 36, 188, { w: 16 }),
  ].join("")),
]);

// 戌 Dog: one hand makes a fist underneath; the other lies flat, palm down,
// on top of it with the fingers pointing across.
const dog = svg("dog", [
  forearm("310,156 214,150 214,206 310,212", "b"),
  layer("dog", [
    handBack(140, 136, 82, 72),
    ...[0, 1, 2, 3].map((k) => finger(152 + k * 16, 206, 16, 180, { w: 14, curled: true, glove: 0.5 })),
  ].join("")),
  forearm("310,88 220,84 220,136 310,140", "a"),
  layer("dog", [
    finger(156, 100, LEN.index, 270, { w: 14 }),
    finger(156, 113, LEN.middle, 270, { w: 14 }),
    finger(156, 126, LEN.ring, 270, { w: 14 }),
    finger(156, 138, LEN.pinky, 270, { w: 13 }),
    handBack(150, 90, 76, 58),
  ].join("")),
]);

// 合掌 Prayer: both palms pressed flat together, fingers straight up, as in
// prayer; seen from the front the hands are edge-on, thumbs toward the viewer.
const prayer = svg("prayer", [
  lowArms,
  layer("prayer", [
    finger(142, 170, LEN.middle, -1, { w: 13 }),
    finger(158, 170, LEN.middle, 1, { w: 13 }),
    finger(146, 172, LEN.index, -2, { w: 13 }),
    finger(154, 172, LEN.index, 2, { w: 13 }),
    handBack(100, 162, 50, 66),
    handBack(150, 162, 50, 66),
  ].join("")),
  layer("prayer", [
    thumb(145, 186, 40, -6, { w: 16 }),
    thumb(155, 186, 40, 6, { w: 16 }),
  ].join("")),
]);

export const SEAL_ART = { ox, hare, monkey, cross, tiger, snake, ram, horse, boar, palm, twoPalms, rat, dragon, bird, dog, prayer };
