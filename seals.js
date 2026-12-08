// Hand-seal illustrations, redrawn from the poses in the manga's twelve-seal
// chart and drawn the same way round (as seen from the front). Each hand wears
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

// 丑 Ox: the hands interlock at 90 degrees. The right hand lies flat with all
// five fingers straight. The left hand stands up from below: its index and
// little fingers rise straight up behind the right hand, while its middle and
// ring fingers hook over the top and fold down in front of the right fingers.
const ox = svg("ox", [
  layer("ox", [
    finger(172, 170, 150, 0, { glove: 0.14 }),
    finger(190, 170, 92, 0, { glove: 0.2 }),
    finger(206, 170, 90, 0, { glove: 0.2 }),
    finger(222, 172, 118, 0, { w: 14, glove: 0.16 }),
    forearm("166,222 232,222 240,246 158,246", "b"),
    handBack(160, 160, 78, 66),
    thumb(166, 204, 44, 296),
  ].join("")),
  layer("ox", [
    forearm("-10,96 70,92 70,146 -10,150", "a"),
    finger(140, 103, 104, 90),
    finger(140, 117, 112, 90),
    finger(140, 131, 104, 90),
    finger(140, 144, 86, 90, { w: 14 }),
    thumb(130, 96, 50, 52),
    handBack(62, 86, 84, 68),
  ].join("")),
  layer("ox", [
    finger(190, 88, 36, 180, { glove: 0, w: 15 }),
    finger(206, 88, 34, 180, { glove: 0, w: 15 }),
    knuckle(190, 88),
    knuckle(206, 88),
  ].join("")),
  label(30, 80, "右手", "a"),
  label(268, 226, "左手", "b"),
]);

// 卯 Hare: both hands make a finger gun. The upper hand points right with its
// thumb up; the lower hand sits in front and points left.
const hare = svg("hare", [
  layer("hare", [
    forearm("-10,74 84,70 84,124 -10,128", "a"),
    finger(152, 98, 112, 90),
    thumb(144, 72, 58, 14),
    finger(152, 112, 16, 90, { curled: true, glove: 0.6 }),
    finger(150, 124, 14, 90, { curled: true, glove: 0.6, w: 14 }),
    handBack(78, 64, 80, 70),
  ].join("")),
  layer("hare", [
    forearm("214,146 310,140 310,198 214,202", "b"),
    finger(146, 166, 118, 270),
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
    finger(136, 104, 122, 90, { w: 13, nail: false, glove: 0.15 }),
    finger(136, 113, 128, 90, { w: 13, nail: false, glove: 0.15 }),
    finger(136, 122, 120, 90, { w: 13, nail: false, glove: 0.15 }),
    handBack(60, 94, 82, 60),
  ].join("")),
  layer("monkey", [
    forearm("232,116 310,112 310,164 232,168", "b"),
    finger(160, 126, 78, 270),
    finger(160, 141, 84, 270),
    finger(160, 156, 72, 270, { w: 14 }),
    handBack(152, 112, 84, 62),
  ].join("")),
]);

export const SEAL_ART = { ox, hare, monkey };
