// Simplified hand-seal illustrations, drawn as seen in the mirrored camera
// view: the left hand (blue) is on the left, the right hand (orange) on the
// right. Fingers are capsules; an angle of 0 points up, 90 points right.

const LEFT = { fill: "#bfe3ff", stroke: "#1d3a5c", fold: "#9ccdf5" };
const RIGHT = { fill: "#ffd9b8", stroke: "#6b3a17", fold: "#f2b98a" };

function finger(x, y, len, angle, c, { w = 14, fill = c.fill } = {}) {
  return `<rect x="${-w / 2}" y="${-len}" width="${w}" height="${len}" rx="${w / 2}"
    transform="translate(${x} ${y}) rotate(${angle})" fill="${fill}" stroke="${c.stroke}" stroke-width="2.5"/>`;
}

function palm(x, y, w, h, c, r = 16) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2.5"/>`;
}

function label(x, y, text, c) {
  return `<text x="${x}" y="${y}" font-size="13" font-weight="700" fill="${c.stroke}" text-anchor="middle">${text}</text>`;
}

function svg(body) {
  return `<svg viewBox="0 0 220 210" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
}

// 丑 Ox: right hand upright behind; left hand flat across it pointing right.
// The right middle and ring fingers fold down over the left knuckles.
const ox = svg([
  finger(118, 152, 78, 0, RIGHT),
  finger(133, 152, 40, 0, RIGHT),
  finger(148, 152, 40, 0, RIGHT),
  finger(162, 152, 60, 0, RIGHT, { w: 13 }),
  palm(108, 142, 64, 58, RIGHT),
  finger(114, 170, 40, -55, RIGHT),

  finger(72, 120, 94, 90, LEFT),
  finger(72, 134, 100, 90, LEFT),
  finger(72, 148, 94, 90, LEFT),
  finger(72, 161, 80, 90, LEFT, { w: 13 }),
  palm(20, 112, 60, 56, LEFT),
  finger(42, 118, 42, -15, LEFT),

  finger(133, 108, 26, 180, RIGHT, { fill: RIGHT.fold }),
  finger(148, 108, 26, 180, RIGHT, { fill: RIGHT.fold }),

  label(40, 196, "左手", LEFT),
  label(190, 60, "右手", RIGHT),
].join(""));

// 卯 Hare: left hand makes a finger gun; right hand cups the top of the left
// fist with its pinky sticking out.
const hare = svg([
  finger(90, 114, 82, 90, LEFT),
  finger(88, 104, 46, 12, LEFT),
  palm(30, 96, 66, 66, LEFT, 20),
  finger(52, 122, 44, 90, LEFT, { w: 13, fill: LEFT.fold }),
  finger(52, 136, 44, 90, LEFT, { w: 13, fill: LEFT.fold }),
  finger(52, 150, 40, 90, LEFT, { w: 13, fill: LEFT.fold }),

  finger(66, 72, 50, 55, RIGHT, { w: 13 }),
  palm(12, 56, 62, 46, RIGHT, 18),
  finger(30, 96, 40, 185, RIGHT),
  finger(44, 98, 44, 182, RIGHT),
  finger(58, 100, 40, 180, RIGHT),

  label(60, 196, "左手", LEFT),
  label(42, 44, "右手", RIGHT),
].join(""));

// 申 Monkey: palms pressed together, fingers straight; the left thumb pokes
// out between the right ring and pinky fingers.
const monkey = svg([
  finger(63, 120, 62, 0, LEFT),
  finger(78, 120, 70, 0, LEFT),
  finger(93, 120, 66, 0, LEFT),
  finger(107, 120, 54, 0, LEFT, { w: 13 }),
  palm(55, 112, 62, 72, LEFT),

  palm(84, 116, 62, 74, RIGHT),
  finger(127, 128, 40, 8, LEFT),
  finger(92, 124, 66, 0, RIGHT),
  finger(106, 124, 72, 0, RIGHT),
  finger(120, 124, 66, 0, RIGHT),
  finger(140, 124, 52, 0, RIGHT, { w: 13 }),

  label(40, 150, "左手", LEFT),
  label(178, 150, "右手", RIGHT),
  label(186, 96, "左拇指", LEFT),
  `<path d="M164 92 L134 98" stroke="${LEFT.stroke}" stroke-width="1.5" fill="none"/>`,
].join(""));

export const SEAL_ART = { ox, hare, monkey };
