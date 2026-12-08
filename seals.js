// Simplified hand-seal illustrations, redrawn from the poses in the manga's
// twelve-seal chart and drawn the same way round. The two hands are told apart
// by color, and each forearm runs off the edge it comes from. Fingers are
// capsules; an angle of 0 points up, 90 points right.

const LEFT = { fill: "#bfe3ff", stroke: "#1d3a5c", fold: "#9ccdf5" };
const RIGHT = { fill: "#ffd9b8", stroke: "#6b3a17", fold: "#f2b98a" };

function finger(x, y, len, angle, c, { w = 14, fill = c.fill } = {}) {
  return `<rect x="${-w / 2}" y="${-len}" width="${w}" height="${len}" rx="${w / 2}"
    transform="translate(${x} ${y}) rotate(${angle})" fill="${fill}" stroke="${c.stroke}" stroke-width="2.5"/>`;
}

function palm(x, y, w, h, c, r = 16) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2.5"/>`;
}

function svg(body) {
  return `<svg viewBox="0 0 220 210" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
}

// 丑 Ox: hand A lies flat with its fingers pointing across; hand B comes up
// from below and its index finger weaves up between A's fingers.
const ox = svg([
  palm(-20, 94, 82, 40, LEFT, 12),
  finger(104, 124, 70, 90, LEFT),
  finger(104, 137, 54, 90, LEFT, { w: 12 }),

  palm(150, 158, 100, 40, RIGHT, 12),
  palm(110, 148, 60, 54, RIGHT),
  finger(128, 158, 124, 0, RIGHT),

  finger(104, 97, 74, 90, LEFT),
  finger(104, 110, 80, 90, LEFT),
  palm(50, 88, 62, 54, LEFT),

  finger(142, 162, 18, 0, RIGHT, { w: 12, fill: RIGHT.fold }),
  finger(155, 164, 16, 0, RIGHT, { w: 12, fill: RIGHT.fold }),
  finger(114, 182, 36, 245, RIGHT),
].join(""));

// 卯 Hare: both hands make a finger gun. The upper hand points across with
// its thumb up; the lower hand sits in front and points the other way.
const hare = svg([
  palm(-20, 72, 90, 40, LEFT, 12),
  finger(112, 102, 84, 90, LEFT),
  finger(106, 78, 46, 12, LEFT),
  palm(60, 66, 60, 52, LEFT),

  finger(108, 150, 84, 270, RIGHT),
  palm(150, 124, 100, 42, RIGHT, 12),
  palm(100, 118, 62, 52, RIGHT),
].join(""));

// 申 Monkey: both hands lie flat, palms pressed together, fingers straight and
// pointing toward the other wrist. Hand A's fingertips show above hand B.
const monkey = svg([
  palm(-20, 96, 82, 36, LEFT, 12),
  finger(104, 90, 92, 90, LEFT, { w: 10 }),
  finger(104, 97, 96, 90, LEFT, { w: 10 }),
  finger(104, 106, 90, 90, LEFT, { w: 10 }),
  palm(50, 90, 60, 44, LEFT),

  palm(160, 104, 90, 38, RIGHT, 12),
  palm(112, 100, 60, 46, RIGHT),
  finger(118, 110, 62, 270, RIGHT, { w: 12 }),
  finger(118, 123, 66, 270, RIGHT, { w: 12 }),
  finger(118, 135, 56, 270, RIGHT, { w: 11 }),
].join(""));

export const SEAL_ART = { ox, hare, monkey };
