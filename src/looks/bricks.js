// Things made of blocks, for the worlds of toybox.js. One unit is as long as an arm.
// A thing is a function of a dice that returns boxes: [x, y, z, wide, high, deep, more],
// standing on y 0 and looking towards +z, which is where riders come from.
// colour: any colour, or nothing for the one of the part of the course it stands in.
import { mix } from './kit.js';

const TAU = Math.PI * 2;

// --- Tools ----------------------------------------------------------------------------

/** A box that stands on y. f: how bright it is. */
export const box = (x, y, z, w, h, d, colour, f = 0.4, more) => [x, y + h / 2, z, w, h, d, { colour, fill: f, ...more }];

/** The same things somewhere else. */
export const move = (list, x = 0, y = 0, z = 0, k = 1) => list.map(([a, b, c, w, h, d, m]) => [a * k + x, b * k + y, c * k + z, w * k, h * k, d * k, m?.arm ? { ...m, arm: m.arm.map((q) => q * k) } : m]);

/** A picture of squares, one letter each, laid out in as few boxes as will do. colours: by letter. */
export function sprite(rows, colours, { px = 1, deep = 1, y = 0, fill = 0.5 } = {}) {
  const wide = Math.max(...rows.map((r) => r.length));
  const left = rows.map((r) => [...r.padEnd(wide)]);
  const out = [];
  for (let j = 0; j < left.length; j++) {
    for (let i = 0; i < wide; i++) {
      const c = left[j][i];
      if (c === ' ' || c === '.') continue;
      let [w, h] = [1, 1];
      while (i + w < wide && left[j][i + w] === c) w++;
      while (j + h < left.length && left[j + h].slice(i, i + w).every((q) => q === c)) h++;
      for (let q = j; q < j + h; q++) left[q].fill(' ', i, i + w);
      out.push([(i + w / 2 - wide / 2) * px, y + (left.length - j - h / 2) * px, 0, w * px, h * px, deep, { colour: colours[c], fill }]);
    }
  }
  return out;
}

// Letters of 3 by 5, a few of them wider.
const FONT = Object.fromEntries(Object.entries({
  A: '757 5 5', B: '656 5 6', C: '744 4 7', D: '655 5 6', E: '746 4 7', F: '746 4 4', G: '745 5 7', H: '557 5 5', I: '722 2 7', J: '111 5 7', K: '556 5 5', L: '444 4 7',
  O: '755 5 7', P: '757 4 4', R: '756 5 5', S: '747 1 7', T: '722 2 2', U: '555 5 7', V: '555 5 2', X: '552 5 5', Y: '557 2 2', Z: '712 4 7',
  0: '755 5 7', 1: '262 2 7', 2: '717 4 7', 3: '717 1 7', 4: '557 1 1', 5: '747 1 7', ':': '020 2 0', '-': '007 0 0', '?': '712 0 2', '!': '222 0 2', "'": '220 0 0', ',': '000 2 4',
}).map(([c, code]) => [c, [...code.replace(/ /g, '')].map((n) => (+n).toString(2).padStart(3, '0').replace(/0/g, ' ').replace(/1/g, '#'))]));
Object.assign(FONT, { N: ['#  #', '## #', '# ##', '#  #', '#  #'], W: ['#   #', '#   #', '# # #', '## ##', '#   #'], Q: ['###', '# #', '# #', '###', '  #'], ' ': Array(5).fill('  ') });
FONT.M = ['#   #', '## ##', '# # #', '#   #', '#   #'];

/** Words in big square letters. */
export function words(text, colour, { px = 1, deep = 1, y = 0, fill = 0.7 } = {}) {
  const rows = ['', '', '', '', ''];
  for (const c of text.toUpperCase()) FONT[c]?.forEach((r, i) => (rows[i] += `${r} `));
  return sprite(rows.map((r) => r.slice(0, -1)), { '#': colour }, { px, deep, y, fill });
}

/** Boxes round in a circle, standing up like a wheel, or lying down. many: how many. colours take turns. */
export function ring(many, r, thick, deep, colours, { y = r, lie = false, spin = 0, fill = 0.5, from = 0, x = 0, z = 0 } = {}) {
  const long = 2 * r * Math.tan(Math.PI / many) * 1.04;
  return Array.from({ length: many }, (_, i) => {
    const a = ((i + from) / many) * TAU;
    const colour = colours[i % colours.length];
    const about = spin ? { spin, arm: [0, r] } : {};
    if (lie) return spin ? [x, y, z, long, deep, thick, { colour, fill, turn: a, ...about }] : [x + Math.sin(a) * r, y, z + Math.cos(a) * r, long, deep, thick, { colour, fill, turn: a }];
    // Something that spins about the way it looks lies down first, and is then stood up.
    if (spin) return [x, y, z, long, deep, thick, { colour, fill, face: a, ...about }];
    return [x - Math.sin(a) * r, y + Math.cos(a) * r, z, long, thick, deep, { colour, fill, tip: [0, a] }];
  });
}

/** Bars from the middle outwards, like a wheel's. */
export const spokes = (many, r, w, deep, colour, { y = r, spin = 0, fill = 0.5, z = 0 } = {}) => Array.from({ length: many }, (_, i) => {
  const a = (i / many) * TAU;
  if (spin) return [0, y, z, w, deep, r, { colour, fill, face: a, spin, arm: [0, r / 2] }];
  return [(-Math.sin(a) * r) / 2, y + (Math.cos(a) * r) / 2, z, w, r, deep, { colour, fill, tip: [0, a] }];
});

/** What something stands on: a slab, and rock that gets thinner below it. */
export const ground = (w, d, top, rock = top, f = 0.3) => [box(0, -1, 0, w, 1, d, top, f, { cell: 2 }), box(0, -5, 0, w * 0.82, 4, d * 0.82, rock, 0.14, { cell: 2 }), box(0, -11, 0, w * 0.5, 6, d * 0.5, rock, 0.09), box(0, -19, 0, w * 0.22, 8, d * 0.22, rock, 0.06)];

/** A roof or a hill in steps. */
export const steps = (n, x, y, z, w, h, d, colour, { end = 0.1, f = 0.45, more } = {}) => Array.from({ length: n }, (_, i) => {
  const k = mix(1, end, i / Math.max(1, n - 1));
  return box(x, y + (i * h) / n, z, w * k, h / n, d * k, colour, f + i * 0.03, more);
});

/** The teeth on top of a wall. */
export const teeth = (x, y, z, w, d, colour, f = 0.4) => {
  const n = Math.max(2, Math.round(w / 2.6));
  return Array.from({ length: n }, (_, i) => box(x + ((i + 0.5) / n - 0.5) * w, y, z, (w / n) * 0.55, 1.1, d, colour, f));
};

export const YELLOW = '#ffd93a';
export const RED = '#ff3a3a';
export const WHITE = '#f4f6ff';
export const BLACK = '#05060a';
const DARK = { fill: 0 };
export const eye = (x, y, z, w = 0.8) => [x, y, z, w, w, w, { colour: BLACK, ...DARK }];

// --- The pool -----------------------------------------------------------------------------
const WATER = '#1fc8ff';
const basin = (water, deck, rope) => (r) => {
  const [w, d] = [mix(30, 44, r()), mix(16, 24, r())];
  const out = [...ground(w, d, deck, '#3a7a9a', 0.42), box(0, 0, 0, w - 5, 0.5, d - 5, water, 0.62, { cell: 2 })];
  for (let i = 1; i < 4; i++) for (let k = 0; k < 5; k++) out.push(box((k - 2) * ((w - 6) / 5), 0.5, (i / 4 - 0.5) * (d - 5), (w - 6) / 5 - 0.3, 0.4, 0.4, k % 2 ? WHITE : rope, 0.7));
  for (const s of [-1, 1]) out.push(box(s * 1, 0, d / 2 - 2, 0.3, 3.4, 0.3, WHITE, 0.7));
  return out;
};
const duckOf = (body, beak, eyes) => () => [
  box(0, 0, 0, 7, 3.4, 9, body, 0.5), box(0, 3.4, -3.2, 5, 1.6, 3, body, 0.5), box(0, 3, 2.6, 4.6, 5, 4.6, body, 0.56), box(0, 4.6, 5.6, 2.6, 1, 2, beak, 0.6),
  ...[-1, 1].flatMap((s) => [box(s * 3.8, 1.2, -0.6, 0.9, 1.8, 4.6, body, 0.62), eyes ? [s * 1.5, 6.4, 5, 0.9, 0.9, 0.3, { colour: eyes, fill: 1 }] : eye(s * 1.5, 6.4, 4.8)]),
];
const umbrella = (r) => {
  const c = [RED, '#ff8a1f', '#2f8aff', '#ff4ab0'][Math.floor(r() * 4)];
  return [...ground(12, 9, '#ffe9b8', '#c8a060'), box(0, 0, 0, 0.4, 8, 0.4, WHITE, 0.6), ...[9, 6.6, 4.2, 1.6].map((w, i) => box(0, 7 + i * 0.8, 0, w, 0.8, w, i % 2 ? WHITE : c, 0.55)),
    box(3.4, 0.6, 1, 2.4, 0.5, 6, c, 0.5), [3.4, 2, -2.2, 2.4, 0.4, 3.2, { colour: c, fill: 0.5, tip: [-0.9, 0] }]];
};
const slide = (tube, tower) => (r) => {
  const h = mix(18, 26, r());
  const out = [...ground(24, 24, '#e8d8b0', '#3a7a9a'), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 2, 0, z * 2, 0.7, h, 0.7, tower, 0.5))), box(0, h, 0, 6.5, 0.8, 6.5, tower, 0.5), ...steps(3, 0, h + 4, 0, 7, 2.4, 7, RED), ...[-1, 1].map((x) => box(x * 2.8, h, 0, 0.4, 4, 0.4, WHITE, 0.6)),
    box(0, 0, 0, 20, 0.5, 20, WATER, 0.6, { cell: 2 })];
  const n = Math.round(h * 1.5);
  for (let i = 0; i < n; i++) {
    const a = i * 0.36;
    out.push([Math.sin(a) * 6.6, h - (i / n) * (h - 1), Math.cos(a) * 6.6, 2.9, 1.2, 3.2, { colour: i % 4 === 3 ? WHITE : tube, fill: 0.55, turn: a + Math.PI / 2 }]);
  }
  return out;
};
const tower = () => [...ground(20, 16, '#e8f4ff', '#3a7a9a'), box(0, 0, 4, 18, 0.5, 8, WATER, 0.6, { cell: 2 }), box(0, 0, -5, 3, 24, 3, WHITE, 0.4, { cell: 2 }), ...[8, 16, 24].flatMap((y, i) => [box(0, y, -4, 6, 0.6, 6, ['#ffd93a', '#ff8a1f', RED][i], 0.6), box((i - 1) * 1.6, y + 0.6, 1.5, 1.5, 0.3, 8, WHITE, 0.7)])];
const guard = () => [...ground(9, 9, '#ffe9b8', '#c8a060'), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 1.7, 0, z * 1.7, 0.5, 8, 0.5, WHITE, 0.6))), ...[2, 4, 6].map((y) => box(0, y, 1.9, 3.4, 0.4, 0.4, WHITE, 0.6)), box(0, 8, 0, 4.6, 0.6, 4.6, RED, 0.6), box(0, 8.6, -2, 4.6, 3.6, 0.5, RED, 0.6), ...steps(2, 0, 14, 0, 6, 1.4, 6, RED, { end: 0.5 }), ...[-1, 1].map((x) => box(x * 2, 8, -2, 0.3, 6, 0.3, WHITE, 0.6))];
const float = (r) => ring(16, 5.4, 2.4, 2, [RED, RED, WHITE, WHITE], { lie: true, y: 1, spin: 0.25, fill: 0.55, from: r() });
const ball = () => [[0, 4, 0, 6, 6, 6, { colour: WHITE, fill: 0.55, spin: 0.4, tip: [0.4, 0.3] }], ...[[7.2, 3.4, 3.4, RED], [3.4, 7.2, 3.4, YELLOW], [3.4, 3.4, 7.2, '#2f8aff']].map(([w, h, d, c]) => [0, 4, 0, w, h, d, { colour: c, fill: 0.6, spin: 0.4, tip: [0.4, 0.3] }])];
const cone = () => sprite(['   pppp   ', '  pppppp  ', ' pwpppppp ', ' pwpppppp ', ' ssssssss ', 'ssssssssss', ' cocococo ', '  ocococ  ', '  cococo  ', '   ococ   ', '   coco   ', '    oc    ', '    co    '], { p: '#ff8ac0', w: WHITE, s: '#fff0c8', c: '#e0a050', o: '#b8742f' }, { deep: 3 });
const lolly = () => sprite([' rrrrr ', 'rrrrrrr', 'rrrrrrr', 'wwwwwww', 'wwwwwww', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb', '   s   ', '   s   ', '   s   '], { r: RED, w: WHITE, b: '#2f8aff', s: '#e8c890' }, { deep: 2.4 });
const lockersOf = (colours) => (r) => [...ground(24, 7, '#d8e8f0', '#4a6a7a'), ...Array.from({ length: 9 }, (_, i) => [box((i - 4) * 2.4, 0, -1, 2.2, 8, 2.4, colours[Math.floor(r() * colours.length)], 0.36), box((i - 4) * 2.4, 5.6, 0.35, 1.3, 0.25, 0.2, BLACK, 0), box((i - 4) * 2.4 + 0.6, 3.6, 0.35, 0.3, 0.6, 0.3, WHITE, 0.8)]).flat(), box(0, 1.4, 2.2, 18, 0.5, 1.4, '#d0a060', 0.5)];
const kiosk = () => [...ground(18, 12, '#ffe9b8', '#c8a060'), box(0, 0, -1, 14, 4, 7, '#2fb0c8', 0.36), box(0, 4, -3, 14, 5, 3, '#2fb0c8', 0.3), ...Array.from({ length: 7 }, (_, i) => [(i - 3) * 2.2, 9.6, 0.8, 2.2, 0.5, 8, { colour: i % 2 ? WHITE : RED, fill: 0.6, tip: [0.22, 0] }]), ...move(words('SNACKS', YELLOW, { deep: 0.6, px: 0.62 }), 0, 11, 2)];
const waves = () => Array.from({ length: 9 }, (_, i) => { const h = 3 + 2.6 * (1 + Math.sin(i * 1.4)); return [box((i - 4) * 3.4, 0, 0, 3.4, h, 14, i % 2 ? '#1f9aff' : WATER, 0.45, { cell: 2 }), box((i - 4) * 3.4, h, 0, 3.4, 0.7, 14, WHITE, 0.55)]; }).flat();
const flamingo = () => [...ring(12, 4.4, 2.2, 2, ['#ff6ab8'], { lie: true, y: 1 }), box(0, 1.4, 4.6, 1.4, 7, 1.4, '#ff6ab8', 0.55), box(0, 7.4, 5.4, 1.8, 1.8, 3, '#ff6ab8', 0.6), box(0, 6.8, 7.2, 1.2, 1.4, 1.2, BLACK, 0.1), eye(1, 8.6, 6, 0.5), eye(-1, 8.6, 6, 0.5)];
const goggles = () => sprite(['s  bbb bbb  s', 'sssbwbbbwbsss', 's  bbb bbb  s'], { s: YELLOW, b: '#2f8aff', w: WHITE }, { px: 1.4, deep: 2 });
export const signOf = (text, colour, back) => () => { const w = words(text, colour, { deep: 0.5 }); const wide = Math.max(...w.map(([x, , , q]) => x + q / 2)) * 2 + 3; return [box(0, 0, -0.6, wide, 9, 0.8, back, 0.3), ...move(w, 0, 2, 0.2), ...[-1, 1].map((s) => box(s * wide * 0.36, -16, -0.6, 0.7, 16, 0.7, back, 0.3))]; };

// --- A sandy town --------------------------------------------------------------------------
const SAND = '#e8bc70';
const CLAY = '#c88a48';
const TEAL = '#2fa8a0';
const palm = (r) => {
  const h = mix(9, 15, r());
  const out = [...ground(6, 6, SAND, CLAY), ...Array.from({ length: 5 }, (_, i) => box(i * 0.28, (i * h) / 5, 0, 1.1, h / 5, 1.1, i % 2 ? '#a8703a' : '#8a5a2c', 0.4))];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + r();
    out.push([1.2 + Math.sin(a) * 2.2, h + 0.5, Math.cos(a) * 2.2, 1.2, 0.4, 4.4, { colour: '#4ad05a', fill: 0.5, turn: a }], [1.2 + Math.sin(a) * 5, h - 0.4, Math.cos(a) * 5, 1, 0.4, 2.6, { colour: '#2fa848', fill: 0.5, turn: a, tip: [0.5, 0] }]);
  }
  return out;
};
const sandHouse = (r) => {
  const [w, h, d] = [mix(10, 17, r()), mix(8, 15, r()), mix(9, 14, r())];
  const out = [...ground(w + 5, d + 5, SAND, CLAY), box(0, 0, 0, w, h, d, SAND, 0.34, { cell: 2 }), box(0, h, 0, w + 0.8, 0.8, d + 0.8, CLAY, 0.45), box(-w * 0.2, h + 0.8, -1, w * 0.45, 3.4, d * 0.5, SAND, 0.4)];
  for (let i = 0; i < 3; i++) out.push(box((i - 1) * w * 0.3, h * 0.6, d / 2, 1.6, 2.2, 0.4, BLACK, 0), box((i - 1) * w * 0.3 + 1.2, h * 0.6, d / 2 + 0.2, 0.8, 2.2, 0.3, TEAL, 0.5));
  return [...out, box(w * 0.15, 0, d / 2, 2.6, 4.6, 0.4, TEAL, 0.4), box(-w * 0.28, 0, d / 2 + 1.4, 2.2, 2.2, 2.2, '#b87838', 0.4)];
};
const crate = (x, y, z, w, turn = 0) => [[x, y + w / 2, z, w, w, w, { colour: '#b87838', fill: 0.34, turn }], [x, y + w / 2, z, w * 1.03, w * 0.16, w * 1.03, { colour: '#e0a860', fill: 0.5, turn }], [x, y + w / 2, z, w * 0.16, w * 1.03, w * 1.03, { colour: '#e0a860', fill: 0.5, turn }]];
const crates = (r) => [...ground(17, 12, SAND, CLAY), ...crate(-4, 0, 0, 5), ...crate(1.8, 0, 0.6, 5, 0.12), ...crate(-1.2, 5, 0, 5, r()), ...crate(6.4, 0, 1.6, 3.4, 0.3), ...(r() < 0.5 ? crate(-1.2, 10, 0, 3.4, r()) : [])];
const barrels = (r) => [...ground(10, 8, SAND, CLAY), ...[[-2.4, 0], [1.4, 0.8], [-0.4, -2]].flatMap(([x, z], i) => { const c = [RED, '#2f8aff', '#3fb85a'][(i + Math.floor(r() * 3)) % 3]; return [box(x, 0, z, 2.6, 4, 2.6, c, 0.42, { turn: 0.4 }), box(x, 1.8, z, 2.9, 0.4, 2.9, WHITE, 0.5, { turn: 0.4 })]; })];
const arch = (stone, more = []) => () => [...ground(26, 9, stone, CLAY), ...[-1, 1].map((s) => box(s * 8, 0, 0, 7, 16, 6, stone, 0.34, { cell: 2 })), box(0, 11, 0, 9, 5, 6, stone, 0.34, { cell: 2 }), ...[-1, 1].map((s) => box(s * 3.6, 9, 0, 1.9, 2, 5.8, stone, 0.4)), box(0, 16, 0, 24.5, 1, 7, CLAY, 0.45), ...more];
const doors = () => arch(SAND, [[-3.2, 4.6, 3.6, 4.4, 9, 0.6, { colour: TEAL, fill: 0.45, turn: 0.7 }], [3.2, 4.6, 3.6, 4.4, 9, 0.6, { colour: TEAL, fill: 0.45, turn: -0.7 }], box(0, 0, -2, 9, 11, 0.6, BLACK, 0)])();
const mosque = (r) => {
  const h = mix(22, 34, r());
  return [...ground(26, 22, SAND, CLAY), box(0, 0, 0, 18, 11, 16, SAND, 0.34, { cell: 2 }), box(0, 11, 0, 13, 2, 13, CLAY, 0.4), ...steps(6, 0, 13, 0, 11, 7, 11, TEAL, { end: 0.25 }), box(0, 20, 0, 0.5, 4, 0.5, YELLOW, 0.8), box(0, 0, 8.1, 5, 7, 0.4, BLACK, 0),
    box(-11, 0, 3, 3.4, h, 3.4, SAND, 0.38, { cell: 2 }), box(-11, h, 3, 5, 0.8, 5, CLAY, 0.5), box(-11, h + 0.8, 3, 2.6, 4, 2.6, SAND, 0.4), ...steps(3, -11, h + 4.8, 3, 3.6, 3, 3.6, TEAL)];
};
const car = () => [...ground(20, 12, SAND, CLAY), box(0, 1.4, 0, 13, 2.8, 6, '#3f7ad0', 0.4), box(-0.6, 4.2, 0, 7, 2.4, 5.4, '#3f7ad0', 0.46), box(-0.6, 4.5, 0, 7.2, 1.6, 4.6, BLACK, 0.02), box(-0.6, 4.5, 0, 5.8, 1.6, 5.6, BLACK, 0.02), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 4.1, 0, z * 2.7, 2.8, 2.8, 1.2, '#20242c', 0.5))), box(6.6, 2.4, 1.8, 0.3, 0.8, 1.2, YELLOW, 1), box(6.6, 2.4, -1.8, 0.3, 0.8, 1.2, YELLOW, 1)];
const site = (letter) => () => [...ground(28, 12, SAND, CLAY), box(0, 0, -3, 24, 19, 2, SAND, 0.32, { cell: 2 }), ...move(ring(20, 7.4, 1.3, 0.5, [RED], { y: 10 }), 0, 0, -1.6), ...move(words(letter, RED, { px: 1.7, deep: 0.6 }), 0, 5.8, -1.6), ...crate(-8, 0, 2, 4.4, 0.2), ...crate(8, 0, 1.4, 5)];
const stall = (r) => { const c = [RED, TEAL, '#ff8a1f'][Math.floor(r() * 3)]; return [...ground(14, 10, SAND, CLAY), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 5, 0, z * 3, 0.5, 7 - z, 0.5, '#8a5a2c', 0.5))), ...Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 2, 7.4, 0, 2, 0.4, 8, { colour: i % 2 ? WHITE : c, fill: 0.55, tip: [0.28, 0] }]), box(0, 0, 0.6, 10, 2.6, 4, '#a8703a', 0.4), ...[-3, -1, 1, 3].map((x, i) => box(x, 2.6, 0.6, 1.5, 1, 2.6, ['#ff8a1f', '#4ad05a', RED, YELLOW][i], 0.7))]; };
const tunnel = () => [...ground(20, 22, CLAY, '#6a4426'), ...[-1, 1].map((s) => box(s * 7.5, 0, 0, 5, 12, 20, CLAY, 0.24, { cell: 2 })), box(0, 9, 0, 10.4, 4, 20, CLAY, 0.24, { cell: 2 }), box(0, 0, -6, 10, 9, 0.6, BLACK, 0), ...[-6, 0, 6].map((z) => box(0, 8, z + 1, 1, 1, 1, '#ffd08a', 1))];
const goose = () => sprite(['  www      ', ' wwbw      ', 'oowww      ', '  www      ', '  www      ', '  wwwwwwww ', ' wwwwwwwwww', ' wwwgggwww ', '  wwwwwww  ', '   o  o    ', '  oo oo    '], { w: WHITE, b: BLACK, o: '#ff9a2a', g: '#a8b0c0' }, { deep: 1.4 });
const timer = (text) => () => [box(0, 0, 0, 22, 10, 5, '#3a4048', 0.4), ...move(words(text, RED, { deep: 0.5, fill: 1 }), 0, 2.6, 2.7), ...[-8, -4, 0, 4, 8].map((x, i) => box(x, 10, 0, 1, 2 + (i % 2), 1, i % 2 ? RED : YELLOW, 0.6))];

// --- Castles ---------------------------------------------------------------------------------
/** A round tower as far as blocks can: with a pointed roof, or teeth. */
const turret = (x, z, w, h, stone, roof, lit = '#ffd27a') => [box(x, 0, z, w, h, w, stone, 0.3, { cell: 2 }), box(x, h, z, w * 1.22, 1, w * 1.22, stone, 0.4), ...(roof ? steps(5, x, h + 1, z, w * 1.16, w * 1.7, w * 1.16, roof, { end: 0.12 }) : teeth(x, h + 1, z, w * 1.22, w * 1.22, stone)), ...[0.4, 0.68].map((k) => box(x, h * k, z + w / 2, w * 0.2, w * 0.38, 0.3, lit, 1))];
export const castle = (stone, roof, rock, flag) => (r) => {
  const h = mix(20, 28, r());
  return [...ground(46, 30, rock, rock, 0.26), box(0, 0, -4, 24, 12, 14, stone, 0.28, { cell: 2 }), ...(roof ? steps(4, 0, 12, -4, 25, 6, 15, roof, { end: 0.4 }) : teeth(0, 12, 2.4, 24, 1.4, stone)),
    ...turret(-15, -2, 7, h, stone, roof), ...turret(14, -5, 6, h * 0.8, stone, roof), ...turret(3, -10, 7, h * 1.35, stone, roof), ...turret(-7, 6, 4.4, h * 0.6, stone, roof), ...turret(8, 7, 4, h * 0.5, stone, roof),
    box(0, 0, 9, 34, 6, 1.6, stone, 0.3, { cell: 2 }), ...teeth(0, 6, 9, 34, 1.6, stone), box(0, 0, 9.9, 4, 5, 0.3, BLACK, 0), ...[-9, -4.5, 0, 4.5, 9].map((x) => box(x, 6, 3.1, 1.2, 3, 0.3, '#ffd27a', 1)),
    box(3, h * 1.35 + 13, -10, 0.3, 4, 0.3, WHITE, 0.6), box(4.9, h * 1.35 + 15, -10, 3.6, 1.8, 0.2, flag, 0.8)];
};
const banner = (colours, art) => (r) => { const c = colours[Math.floor(r() * colours.length)]; return [...move([box(0, 0, 0, 7, 15, 0.5, c[0], 0.42), box(0, 1.6, 0.05, 5.6, 12, 0.6, c[1], 0.3), ...[-1, 1].map((s) => box(s * 2, -2, 0, 2.6, 2, 0.5, c[0], 0.42)), ...move(art(c), 0, 4, 0.5)], 0, 6), box(0, 21, 0, 9, 0.6, 0.8, '#c8a050', 0.7), box(0, -14, -0.8, 0.8, 38, 0.8, '#8a6a3a', 0.4)]; };
const shield = (c) => sprite([' ##### ', '#######', '###o###', '##ooo##', '###o###', ' ##### ', '  ###  ', '   #   '], { '#': c[0], o: WHITE }, { px: 0.7, deep: 0.4, fill: 0.8 });

// --- A school for wizards -----------------------------------------------------------------------
const NIGHTSTONE = '#7a78c8';
const train = () => {
  const out = [];
  for (let i = 0; i < 5; i++) out.push(box((i - 2) * 12, -16, 0, 3, 16, 6, NIGHTSTONE, 0.24, { cell: 2 }), box((i - 2) * 12, -2.6, 0, 6.6, 2.6, 6, NIGHTSTONE, 0.28));
  out.push(box(0, 0, 0, 62, 1.6, 7, NIGHTSTONE, 0.34, { cell: 2 }));
  out.push(box(18, 2.6, 0, 13, 4, 4, '#e02a2a', 0.5), box(10, 2.6, 0, 4, 6.4, 5, '#c81f24', 0.5), box(22, 6.6, 0, 1.4, 3, 1.4, '#20242c', 0.5), box(25, 3, 0, 1, 3, 3, '#20242c', 0.5), box(25.6, 4, 0, 0.4, 1.2, 1.2, YELLOW, 1));
  for (let i = 0; i < 4; i++) out.push(box(15 + i * 3, 1.6, 2.2, 2, 2, 0.8, '#20242c', 0.6), [22 - i * 4, 11.4 + i * 1.7, 0, 2.4 + i * 0.9, 1.8 + i * 0.6, 2.4 + i * 0.7, { colour: WHITE, fill: 0.4 }]);
  for (let k = 0; k < 3; k++) out.push(box(0.5 - k * 12, 2.6, 0, 11, 5, 4.6, '#a81c24', 0.42), box(0.5 - k * 12, 7.6, 0, 11.4, 0.6, 5, '#ffc23f', 0.6), ...[-3.6, 0, 3.6].map((x) => box(0.5 - k * 12 + x, 4.8, 2.3, 2, 1.6, 0.3, '#ffe08a', 1)));
  return out;
};
const candles = (r) => Array.from({ length: 11 }, () => { const [x, y, z, h] = [(r() - 0.5) * 22, r() * 20, (r() - 0.5) * 14, mix(2, 4, r())]; return [box(x, y, z, 0.9, h, 0.9, '#fff0d0', 0.6), box(x, y + h + 0.2, z, 0.6, 1.1, 0.6, '#ffb02a', 1)]; }).flat();
const stairway = (r) => { const s = r() < 0.5 ? 0.16 : -0.16; return [box(0, -14, 0, 4, 28, 4, NIGHTSTONE, 0.26, { cell: 2 }), ...Array.from({ length: 12 }, (_, i) => [0, i * 1.1, 0, 5, 1.1, 1.7, { colour: i % 2 ? '#c8c0f0' : NIGHTSTONE, fill: 0.42, spin: s, arm: [0, 2.8 + i * 1.7] }]), box(0, 14, 0, 6, 1, 6, '#ffc23f', 0.5)]; };
const hoops = () => [-1, 0, 1].flatMap((s) => { const h = s ? 13 : 19; return [box(s * 9, -12, 0, 0.8, 12 + h, 0.8, '#ffc23f', 0.6), ...ring(12, 3.6, 0.8, 0.8, ['#ffc23f'], { x: s * 9, y: h + 3.6, fill: 0.8 })]; });
const broom = (r) => { const t = [0, mix(-0.3, 0.3, r())]; return [[0, 4, 0, 16, 0.7, 0.7, { colour: '#a8682f', fill: 0.5, tip: t }], ...[0, 1, 2].map((i) => { const x = -8.4 - i * 1.8; return [x * Math.cos(t[1]), 4 + x * Math.sin(t[1]), 0, 2, 1.6 + i * 0.7, 1.6 + i * 0.7, { colour: i ? '#e0b050' : RED, fill: 0.5, tip: t }]; })]; };
const owl = () => [box(0, -14, 0, 3, 14, 3, '#7a5a3a', 0.3), box(0, 0, 0, 7, 8, 5.6, '#b8804a', 0.42), box(0, 1, 2.5, 4.8, 5, 0.8, '#f0d8a8', 0.5), box(0, 7.6, 0, 7.6, 5.4, 6, '#c89058', 0.45), ...[-1, 1].flatMap((s) => [box(s * 1.9, 8.8, 3, 2.8, 2.8, 0.4, '#ffe08a', 0.9), eye(s * 1.9, 10.2, 3.4, 1.2), box(s * 2.8, 13, 0, 1.6, 1.6, 1.6, '#b8804a', 0.45), box(s * 4, 1.4, -0.4, 1.2, 6, 4.6, '#8a5a30', 0.42), box(s * 1.6, -0.6, 2.6, 1.2, 0.8, 1.4, '#ff9a2a', 0.7)]), box(0, 8, 3.2, 1.1, 1.4, 1, '#ff9a2a', 0.8)];
const darkTree = (r) => {
  const h = mix(18, 30, r());
  const out = [box(0, -18, 0, 2.6, 18 + h * 0.5, 2.6, '#5a4a78', 0.26)];
  for (let i = 0; i < 5; i++) out.push(box((r() - 0.5) * 1.6, h * (0.2 + i * 0.16), 0, (13 - i * 2.4) * mix(0.8, 1.1, r()), h * 0.12, 13 - i * 2.4, i % 2 ? '#2f7a68' : '#286058', 0.32));
  return r() < 0.4 ? [...out, ...[-1, 1].map((s) => box(s * 0.8, h * 0.26, 6.8, 0.7, 0.7, 0.4, '#ffe03a', 1))] : out;
};
const whomper = () => { // it does not like visitors
  const out = [...ground(16, 16, '#3a7a4a', '#4a3a5a'), box(0, 0, 0, 5, 9, 5, '#8a5a3a', 0.34), box(0, 9, 0, 7.4, 4, 7.4, '#8a5a3a', 0.4)];
  for (let i = 0; i < 7; i++) out.push([0, 12.6 + i * 0.5, 0, 1.4, 1.4, 9, { colour: '#a8703f', fill: 0.4, spin: 0.35, turn: (i / 7) * TAU, arm: [0, 6] }], [0, 13.4 + i * 0.5, 0, 3.4, 3.4, 3.4, { colour: '#5ac05a', fill: 0.42, spin: 0.35, turn: (i / 7) * TAU, arm: [0, 11.4] }]);
  return out;
};
const chessman = (kind, c) => [box(0, 0, 0, 6, 1.4, 6, c, 0.45), box(0, 1.4, 0, 4.4, 1.2, 4.4, c, 0.4), box(0, 2.6, 0, 3, kind === 'pawn' ? 4 : 7, 3, c, 0.36),
  ...(kind === 'pawn' ? [box(0, 6.6, 0, 3.8, 3.4, 3.8, c, 0.5)] : kind === 'rook' ? [box(0, 9.6, 0, 5.2, 1.6, 5.2, c, 0.45), ...teeth(0, 11.2, 0, 5.2, 5.2, c)] : kind === 'knight' ? [box(0, 8.6, 0.6, 3, 4, 4.4, c, 0.45), box(0, 10.4, 3.2, 2.4, 2.4, 3.4, c, 0.5), box(0, 12.6, -0.6, 0.8, 1.4, 1.2, c, 0.6)] : [box(0, 9.6, 0, 4.6, 1.4, 4.6, c, 0.45), box(0, 11, 0, 3, 2, 3, c, 0.5), box(0, 13, 0, 0.8, 3, 0.8, YELLOW, 0.8), box(0, 14, 0, 2.4, 0.8, 0.8, YELLOW, 0.8)])];
const chess = () => {
  const out = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) out.push(box((i - 2.5) * 7, -1, (k - 1.5) * 7, 7, 1, 7, (i + k) % 2 ? WHITE : '#3a3468', (i + k) % 2 ? 0.44 : 0.3));
  [['rook', 0, 0], ['knight', 1, 0], ['king', 2, 0], ['pawn', 3, 1], ['pawn', 1, 1]].forEach(([kind, i, k]) => out.push(...move(chessman(kind, WHITE), (i - 2.5) * 7, 0, (k - 1.5) * 7)));
  [['king', 4, 0], ['rook', 5, 0], ['pawn', 4, 2], ['pawn', 5, 1]].forEach(([kind, i, k]) => out.push(...move(chessman(kind, '#8a4aff'), (i - 2.5) * 7, 0, (k - 1.5) * 7)));
  return [...out, box(0, -12, 0, 30, 11, 18, '#3a3468', 0.14)];
};
const pawns = (r) => move(chessman(['pawn', 'rook', 'knight', 'king'][Math.floor(r() * 4)], r() < 0.5 ? WHITE : '#8a4aff'), 0, 0, 0, mix(1.2, 1.9, r()));
const potion = (r) => { const c = ['#4aff7a', '#ff4ad0', '#ffb02a', '#3ad0ff'][Math.floor(r() * 4)]; return [box(0, 0, 0, 7.4, 5.6, 7.4, c, 0.6), box(0, 5.6, 0, 7.6, 2, 7.6, '#c8d0ff', 0.2), box(0, 7.6, 0, 4, 1.6, 4, '#c8d0ff', 0.24), box(0, 9.2, 0, 2.4, 3, 2.4, '#c8d0ff', 0.28), box(0, 12.2, 0, 2.8, 1.4, 2.8, '#a8703a', 0.5), ...[0, 1, 2].map((i) => [(r() - 0.5) * 6, 15 + i * 2.4, (r() - 0.5) * 4, 1.2, 1.2, 1.2, { colour: c, fill: 0.8, spin: 1, tip: [0.6, 0.7] }])]; };
const books = (r) => Array.from({ length: 5 }, (_, i) => { const c = ['#c82a3a', '#2f6ad0', '#2fa05a', '#d0a02a', '#8a4ac8'][(i + Math.floor(r() * 5)) % 5]; const t = (r() - 0.5) * 0.7; return [[0, i * 2.3 + 1.1, 0, 10, 2.2, 7.4, { colour: c, fill: 0.42, turn: t }], [0.2, i * 2.3 + 1.1, 0.35, 9.7, 1.4, 7.4, { colour: '#fff0d0', fill: 0.55, turn: t }]]; }).flat();
const hat = () => [box(0, 0, 0, 13, 1, 13, '#5a3ad0', 0.45), box(0, 1, 0, 8, 1.6, 8, '#ffc23f', 0.6), box(0, 2.6, 0, 7.4, 3.4, 7.4, '#5a3ad0', 0.42), box(0.6, 6, 0, 5.6, 3.2, 5.6, '#5a3ad0', 0.45), box(1.6, 9.2, 0, 3.8, 3, 3.8, '#5a3ad0', 0.48), box(3.2, 12, 0, 2.2, 2.4, 2.2, '#5a3ad0', 0.5), ...[[-1.6, 4, 3.8], [1.8, 7.2, 3], [0.8, 4.6, 3.8]].map(([x, y, z]) => box(x, y, z, 1, 1, 0.3, YELLOW, 1))];
const boat = () => [box(0, 0, 0, 5, 1.6, 11, '#a8682f', 0.42), box(0, 1.2, 0, 3.8, 0.8, 9.6, '#5a3418', 0.4), ...[-1, 1].map((s) => box(0, 1, s * 5.8, 3, 2, 1.2, '#a8682f', 0.5)), box(0, 2, 5.8, 0.4, 5, 0.4, '#8a5a2c', 0.5), box(0, 6.4, 5.8, 1.6, 2, 1.6, '#ffc85a', 1), box(0, -1, 0, 16, 1, 18, '#2a4ab0', 0.4, { cell: 2 })];
const spell = (r) => { const c = ['#4aff8a', '#ff4a5a', '#5ac8ff', '#ffd84a'][Math.floor(r() * 4)]; return [...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; const l = i % 2 ? 5 : 8; return [Math.cos(a) * l * 0.62, 8 + Math.sin(a) * l * 0.62, 0, l, 0.7, 0.7, { colour: c, fill: 0.9, tip: [0, a] }]; }), [0, 8, 0, 2.6, 2.6, 2.6, { colour: WHITE, fill: 1, spin: 1.2, tip: [0.6, 0.7] }]]; };

// --- France, long ago -------------------------------------------------------------------------------
const STONE = '#b8c0d0';
const vines = () => [...ground(30, 20, '#7ac04a', '#7a5a38'), ...[-7, -2.4, 2.4, 7].flatMap((z) => [box(0, 0, z, 27, 3.4, 1.7, '#3f9a3a', 0.4), ...Array.from({ length: 6 }, (_, i) => box((i - 2.5) * 4.4, 0.9, z + 1, 1.1, 1.6, 0.7, '#a04ae0', 0.7))])];
const hay = () => [...ground(20, 13, '#9ac85a', '#7a5a38'), box(0, 2.2, 0, 13, 1, 7, '#a8682f', 0.45), ...steps(3, 0, 3.2, 0, 12.4, 5, 6.6, '#ffd24a', { end: 0.6 }), ...[-1, 1].flatMap((s) => ring(8, 2.1, 0.6, 0.6, ['#7a4a20'], { x: 3, y: 2.1, z: s * 4 })), [-9.4, 2, 0, 7, 0.5, 0.5, { colour: '#a8682f', fill: 0.5, tip: [0, 0.35] }]];
const gatehouse = (stone, roof) => () => [...ground(30, 14, '#7ac04a', '#7a5a38'), ...turret(-9, 0, 8, 18, stone, roof), ...turret(9, 0, 8, 18, stone, roof), box(0, 9, 0, 11, 7, 6, stone, 0.3, { cell: 2 }), ...teeth(0, 16, 2.4, 11, 1.2, stone), box(0, 0, -2.6, 10, 9, 0.4, BLACK, 0), ...[-3, -1, 1, 3].map((x) => box(x, 4.4, 2.4, 0.5, 5, 0.5, '#7a828f', 0.5))];
const horse = (body, rider, lance) => [box(0, 5, 0, 10, 4.6, 4, body, 0.4), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 3.8, 0, z * 1.2, 1.4, 5, 1.4, body, 0.36))), box(5.2, 7.6, 0, 2.8, 5, 2.6, body, 0.42), box(7.2, 11, 0, 4.4, 2.4, 2.4, body, 0.46), box(-5.4, 5.4, 0, 1, 4.4, 1, body, 0.5), box(-0.4, 9.6, 0, 3, 5, 3, rider, 0.5), box(-0.4, 14.6, 0, 2.4, 2.6, 2.4, rider, 0.6), box(0.7, 15.4, 0, 0.4, 0.6, 2, BLACK, 0), box(-0.4, 17.2, 0, 0.7, 1.6, 2.6, RED, 0.7), [6, 11.6, 2.2, 19, 0.7, 0.7, { colour: lance, fill: 0.7, tip: [0, 0.12] }]];
const statue = () => [...ground(20, 14, STONE, '#7a5a38'), box(0, 0, 0, 14, 5, 8, STONE, 0.36, { cell: 2 }), ...move(horse('#8a98b0', '#a8b4c8', YELLOW), 0, 5)];
const knight = (coat, tent) => (r) => [...ground(24, 12, '#6ac85a', '#7a5a38'), ...move(horse(r() < 0.5 ? WHITE : '#8a5a3a', '#c8d4e8', YELLOW), 0, 0, 0), box(0, 4.6, 0, 8, 3.4, 4.4, r() < 0.5 ? coat : tent, 0.5)];
const chicken = () => [box(0, 2, 0, 6, 5, 7, WHITE, 0.5), box(0, 5, 3.4, 3.6, 5, 3, WHITE, 0.55), box(0, 10, 3.2, 0.9, 1.4, 2.4, RED, 0.8), box(0, 7.4, 5.2, 1.4, 1, 1.4, '#ff9a2a', 0.8), box(0, 5.8, 5, 0.9, 1.4, 0.7, RED, 0.8), box(0, 6, -3.8, 2.4, 3.4, 1.4, WHITE, 0.5), ...[-1, 1].flatMap((s) => [eye(s * 1.9, 8.6, 4, 0.7), box(s * 3.2, 3.4, -0.4, 0.8, 2.6, 4, '#e0e4f0', 0.6), box(s * 1.5, 0, 0.6, 0.6, 2, 0.6, '#ff9a2a', 0.8)])];
const fountain = () => [...ground(24, 24, STONE, '#7a828f'), ...ring(12, 9, 1.6, 2.6, [STONE], { lie: true, y: 1.3, fill: 0.4 }), box(0, 0, 0, 15, 1.4, 15, WATER, 0.6, { cell: 2 }), box(0, 0, 0, 3, 7, 3, STONE, 0.4), box(0, 7, 0, 9, 1.2, 9, STONE, 0.45), box(0, 8, 0, 7.6, 0.6, 7.6, WATER, 0.7), box(0, 8.4, 0, 1.8, 4.4, 1.8, STONE, 0.42), box(0, 12.8, 0, 5, 1, 5, STONE, 0.45), box(0, 13.6, 0, 1, 4, 1, WATER, 0.8), ...[-1, 1].flatMap((s) => [box(s * 3.9, 1.4, 0, 0.6, 6.4, 2, WATER, 0.8), box(0, 1.4, s * 3.9, 2, 6.4, 0.6, WATER, 0.8)])];
const chapel = () => [...ground(22, 28, '#7ac04a', '#7a5a38'), box(0, 0, -2, 12, 10, 18, STONE, 0.3, { cell: 2 }), ...[-1, 1].map((s) => [s * 3.4, 12.6, -2, 9, 0.8, 19, { colour: '#4a68b0', fill: 0.45, tip: [0, -s * 0.8] }]), box(0, 10, 4, 5, 9, 5, STONE, 0.34, { cell: 2 }), ...steps(5, 0, 19, 4, 5.6, 10, 5.6, '#4a68b0', { end: 0.1 }), box(0, 29, 4, 0.5, 3.4, 0.5, YELLOW, 0.9), box(0, 30.6, 4, 2, 0.5, 0.5, YELLOW, 0.9), ...[['#ff4a5a', -1.2, 5.4], ['#4a9aff', 0, 5.4], [YELLOW, 1.2, 5.4], ['#4aff8a', -1.2, 7], ['#ff4ad0', 0, 7], ['#ff9a2a', 1.2, 7]].map(([c, x, y]) => box(x, y, 7.1, 1.1, 1.5, 0.3, c, 1)), box(0, 0, 7.1, 3, 4.4, 0.3, '#6a3f1c', 0.4)];
const brokenBridge = (stone) => () => [-1, 1].flatMap((s) => [box(s * 20, -20, 0, 6, 34, 8, stone, 0.26, { cell: 2 }), box(s * 13, 10, 0, 14, 3, 8, stone, 0.36, { cell: 2 }), box(s * 14, 7, 0, 7, 3, 7, stone, 0.3), box(s * 5.4, 10.6, 1, 2.2, 2, 5, stone, 0.4), ...teeth(s * 13, 13, 3.4, 13, 1, stone), ...teeth(s * 13, 13, -3.4, 13, 1, stone), [s * 2.4, 4 - s * 3, 1, 2.6, 2, 2.4, { colour: stone, fill: 0.4, tip: [0.5, 0.7], spin: 0.3 }]]);
const barrel = (r) => [0, 1, 2].slice(0, 1 + Math.floor(r() * 3)).flatMap((i) => { const [x, y] = [[-2.9, 0], [2.9, 0], [0, 4.7]][i]; return [box(x, y + 0.5, 0, 5, 4, 7, '#a8622a', 0.42), box(x, y, 0, 3.6, 5, 7, '#a8622a', 0.42), box(x, y + 0.4, 2, 5.2, 4.2, 0.7, '#7a828f', 0.55), box(x, y + 0.4, -2, 5.2, 4.2, 0.7, '#7a828f', 0.55)]; });
const DRAGON = ['            hh h     ', '           bbbbb     ', '          bbebbbbb   ', '   ww     bbbbbbbbf  ', '  wwww    bbbb  tt ff', ' wwwwwww  bbbb       ', ' wwwwwwwwbbbbb       ', '  www wwwbbbbo       ', '  w   wwbbbbbo       ', '      bbbbbboo       ', 'b    bbbbbbboo       ', 'bb   bbbbbbbo        ', ' bb bbbbbbbbb        ', '  bbbbb b  bb        ', '   bbb bb  bb        ', '       cc  cc        '];
const dragon = (body, wing, belly) => () => sprite(DRAGON, { b: body, w: wing, o: belly, h: WHITE, e: BLACK, t: WHITE, f: '#ff7a1f', c: WHITE }, { px: 1.4, deep: 3.4 });
export const roundTree = (leaf, more) => (r) => { const w = mix(7, 12, r()); return [box(0, -16, 0, 2, 20, 2, '#8a5a34', 0.34), box(0, 4, 0, w, w * 0.6, w, leaf, 0.36), box(w * 0.1, 4 + w * 0.6, 0, w * 0.66, w * 0.36, w * 0.66, leaf, 0.44), ...(more ? [[-0.3, 0.2], [0.3, 0.42], [0, 0.1]].map(([x, y]) => box(x * w, 4 + y * w, w / 2, 1, 1, 0.6, more, 0.9)) : [])]; };

// --- The table and the sword ---------------------------------------------------------------------------
const GOLD = '#ffc83a';
const blade = (y, k = 1, down = true) => move([box(0, 4, 0, 1.8, 15, 0.7, '#dce8ff', 0.7), box(0, 4, 0, 0.5, 15, 0.9, WHITE, 0.9), box(0, 19, 0, 7, 1.2, 1.3, GOLD, 0.7), box(0, 20.2, 0, 1.1, 4, 1.1, '#3a5ae0', 0.6), box(0, 24.2, 0, 2, 1.8, 1.6, RED, 0.8)].map(([a, b, c, w, h, d, m]) => [a, down ? b : 24 - b, c, w, h, d, m]), 0, y, 0, k);
const swordStone = () => [...ground(20, 20, '#5ac85a', '#7a5a38'), ...steps(3, 0, 0, 0, 13, 7, 11, '#9aa4b8', { end: 0.6, f: 0.34 }), ...blade(1, 1.15), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return [Math.cos(a) * 8, 26 + Math.sin(a) * 8, -1.6, 4, 0.5, 0.5, { colour: GOLD, fill: 0.9, tip: [0, a] }]; })];
const roundTable = () => [...ground(34, 34, '#8a94a8', '#5a6278'), ...ring(16, 7.4, 3.4, 1.2, ['#c8843a', '#a8682f'], { lie: true, y: 5, fill: 0.45 }), box(0, 4.3, 0, 13, 1.2, 13, '#c8843a', 0.4, { turn: Math.PI / 8 }), box(0, 0, 0, 5, 4.4, 5, '#a8682f', 0.4), ...blade(5.4, 0.42), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; const [s, c] = [Math.sin(a), Math.cos(a)]; const col = [RED, '#3a6aff', GOLD, '#3fc05a'][i % 4]; return [[s * 12.6, 1.6, c * 12.6, 3, 3.2, 3, { colour: col, fill: 0.42, turn: a }], [s * 14, 4.8, c * 14, 3, 9.6, 0.7, { colour: col, fill: 0.5, turn: a }]]; }).flat()];
const tent = (r) => { const c = [RED, '#3a6aff', '#3fc05a', '#b04ae0'][Math.floor(r() * 4)]; return [...ground(15, 15, '#6ac85a', '#7a5a38'), ...[-2, -1, 0, 1, 2].map((i) => box(i * 2, 0, 0, 2, 7, 10, i % 2 ? WHITE : c, 0.46)), box(0, 0, 5.1, 2.4, 5, 0.3, BLACK, 0), ...steps(5, 0, 7, 0, 12, 6.4, 12, c, { end: 0.12 }), box(0, 13.4, 0, 0.4, 4, 0.4, GOLD, 0.7), box(1.9, 15.6, 0, 3.4, 1.6, 0.3, c, 0.8)]; };
const wizardTower = () => { let x = 0; const out = [...ground(16, 16, '#5a8a6a', '#4a4a6a')]; for (let i = 0; i < 6; i++) { x += [0, 0.9, 0.6, -0.8, -1.2, 0.5][i]; out.push(box(x, i * 5, 0, 7.4 - i * 0.4, 5, 7.4 - i * 0.4, '#8a7ac8', 0.3 + (i % 2) * 0.06, { cell: 2 }), box(x + (i % 2 ? 1 : -1), i * 5 + 1.6, 3.9 - i * 0.2, 1.2, 1.8, 0.3, YELLOW, 1)); } return [...out, box(x, 30, 0, 9, 1.4, 9, '#6a5ab0', 0.4), ...move(hat(), x, 31.4, 0, 0.9), ...[0, 1, 2].map((i) => [x, 36 + i * 3, 0, 1.4, 1.4, 1.4, { colour: YELLOW, fill: 1, spin: 0.7, turn: i * 2.1, arm: [0, 10] }])]; };
const lakeArm = () => [...ground(28, 22, '#3a8ae0', '#2a5a9a', 0.5), ...ring(12, 5, 0.6, 0.3, [WHITE], { lie: true, y: 0.3 }), box(0, 0, 0, 2.4, 8, 2.4, '#ffd8c0', 0.55), box(0, 0, 0, 3.2, 3.4, 3.2, WHITE, 0.6), box(0, 8, 0, 3.4, 2.6, 2.8, '#ffd8c0', 0.6), ...blade(3.4, 1.1, false)];
const cup = () => [...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [Math.cos(a) * 12, 9 + Math.sin(a) * 12, -2.6, i % 2 ? 4 : 8, 0.6, 0.6, { colour: '#fff0a8', fill: 0.9, tip: [0, a] }]; }), box(0, 0, 0, 7, 1.4, 7, GOLD, 0.55), box(0, 1.4, 0, 2.2, 5, 2.2, GOLD, 0.55), box(0, 6.4, 0, 6, 1.6, 6, GOLD, 0.55), box(0, 8, 0, 9, 6, 9, GOLD, 0.6), box(0, 14, 0, 10, 1, 10, '#fff0a8', 0.8), box(0, 10, 4.6, 1.8, 1.8, 0.4, RED, 0.9)];
const stones = () => [...ground(34, 30, '#5a9a5a', '#5a5a4a'), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU * 0.86 + 0.6; const [s, c] = [Math.sin(a) * 11, Math.cos(a) * 11]; return [[s, 5.4, c, 3.6, 11, 2.2, { colour: '#a0a8b8', fill: 0.36, turn: a }], ...(i % 2 ? [[s, 12, c, 8, 2, 2.4, { colour: '#a0a8b8', fill: 0.42, turn: a }]] : [])]; }).flat()];
const greenKnight = () => person('#3fc05a', '#2f8a3f', '#8af09a', { axe: true });
/** Somebody made of blocks. */
function person(coat, legs, skin, { axe, line, hold, hat: top } = {}) {
  const out = [...[-1, 1].flatMap((s) => [box(s * 1.3, 0, 0, 2.2, 5.6, 2.4, legs, 0.4), box(s * 3.4, 6, 0.6, 1.7, 6, 2, coat, 0.44), box(s * 3.4, 5, 0.6, 1.6, 1.2, 1.8, skin, 0.6)]), box(0, 5.6, 0, 5, 6.6, 3, coat, 0.42), box(0, 12.4, 0, 3.8, 3.8, 3.8, skin, 0.5), ...[-1, 1].map((s) => eye(s * 0.9, 14.6, 1.9, 0.6))];
  if (top) out.push(box(0, 15.8, 0, 6, 0.7, 6, top, 0.5), box(0, 16.5, 0, 4, 2, 4, top, 0.5));
  if (axe) out.push(box(5, 0, 2, 0.7, 16, 0.7, '#a8682f', 0.5), box(6.6, 11.6, 2, 3.2, 4.6, 0.6, '#dce8ff', 0.7), box(4, 12.4, 2, 1.6, 3, 0.6, '#dce8ff', 0.7));
  if (hold) out.push(...move(hold, 3.6, 4, 3));
  // The light that is on people in the dark.
  if (line) out.push(box(0, -0.6, 0, 9, 0.5, 6, line, 1), [0, 21, 0, 1.8, 1.8, 1.8, { colour: line, fill: 1, spin: 0.9, tip: [0.6, 0.7] }]);
  return out;
}
const crown = () => [...ring(10, 5, 1, 3.4, [GOLD], { lie: true, y: 1.7, fill: 0.6 }), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return [[Math.sin(a) * 5, 4.8, Math.cos(a) * 5, 1.6, 3, 1, { colour: GOLD, fill: 0.6, turn: a }], [Math.sin(a) * 5, 7, Math.cos(a) * 5, 1.3, 1.3, 1.3, { colour: [RED, '#3a6aff'][i % 2], fill: 0.9, turn: a }]]; }).flat()];
const deadTree = (r) => [box(0, -14, 0, 1.8, 24, 1.8, '#8a7a70', 0.34), ...Array.from({ length: 5 }, (_, i) => { const s = i % 2 ? 1 : -1; const l = mix(4, 7, r()); return [s * l * 0.4, 5 + i * 1.7, 0, l, 0.8, 0.8, { colour: '#8a7a70', fill: 0.4, tip: [0, s * 0.6], turn: i }]; })];

// --- The pool after dark -----------------------------------------------------------------------------------
const INNO = '#2fe06a';
const LIAR = '#ff2a3a';
const COP = '#2f7aff';
const suspect = (r) => { const k = r(); const [c, h] = k < 0.55 ? [INNO] : k < 0.8 ? [LIAR] : [COP, '#2a3a5a']; return person('#5a6478', '#2a303c', '#d8b090', { line: c, hat: h, hold: k >= 0.55 && k < 0.8 ? [[0, 2.4, 2, 0.6, 1.2, 5, { colour: '#c8d4e8', fill: 0.8 }]] : null }); };
const radar = () => [...ring(24, 11, 0.8, 0.8, [INNO], { y: 12, fill: 0.9 }), ...ring(16, 5.5, 0.35, 0.5, ['#1a8a48'], { y: 12, fill: 0.7 }), box(0, 1, -0.6, 0.3, 22, 0.3, '#1a8a48', 0.7), [0, 12, -0.6, 22, 0.3, 0.3, { colour: '#1a8a48', fill: 0.7 }], [0, 12, 0, 0.7, 0.5, 10.6, { colour: INNO, fill: 1, face: 0, spin: -1.5, arm: [0, 5.3] }], box(4, 15, 0, 1.4, 1.4, 0.8, INNO, 1), box(-6, 8, 0, 1.4, 1.4, 0.8, INNO, 1), box(-1, 4, 0, 1.4, 1.4, 0.8, LIAR, 1)];
const booth = () => [...ground(18, 12, '#3a5a68', '#1a3440'), ...[-1, 1].map((s) => box(s * 4.6, 0, 0, 0.8, 12, 8, '#8ab0c0', 0.3)), box(0, 0, -4, 10, 12, 0.8, '#8ab0c0', 0.3), box(0, 12, 0, 10.4, 1.2, 8.6, '#8ab0c0', 0.4), box(-2.4, 13.2, 2, 2.4, 2.4, 2.4, INNO, 1), box(2.4, 13.2, 2, 2.4, 2.4, 2.4, LIAR, 1), box(7.6, 0, 2, 2, 4, 2, '#3a5a68', 0.4), box(7.6, 4, 2, 1.2, 0.6, 1.2, LIAR, 1)];
const pistons = () => [...ground(26, 12, '#3a5a68', '#1a3440'), ...[-8, 0, 8].flatMap((x, i) => [box(x, 0, 0, 5.4, 7, 5.4, '#2a8a98', 0.34, { cell: 2 }), box(x, 7, 0, 2, 3 + i * 3, 2, '#c8d4e0', 0.6), box(x, 10 + i * 3, 0, 5, 1.6, 5, '#ff8a2a', 0.5)]), box(0, 2, 4, 25, 1.6, 1.6, '#ff8a2a', 0.5), box(-12, 2, 4, 1.6, 14, 1.6, '#ff8a2a', 0.5), [8, 9, 4, 4.4, 0.6, 0.6, { colour: RED, fill: 0.8, face: 0, spin: 0.8 }], [8, 9, 4, 0.6, 0.6, 4.4, { colour: RED, fill: 0.8, face: 0, spin: 0.8 }]];
const wetSign = () => [[0, 5, 1.4, 6, 10, 0.4, { colour: YELLOW, fill: 0.6, tip: [-0.24, 0] }], [0, 5, -1.4, 6, 10, 0.4, { colour: YELLOW, fill: 0.5, tip: [0.24, 0] }], ...sprite(['  k  ', ' kkk ', 'k k k', '  k  ', ' k kk', 'k    '], { k: BLACK }, { px: 0.8, deep: 0.5, y: 2.4, fill: 0 }).map(([x, y, z, ...q]) => [x, y, z + 1.6 - (y - 5) * 0.24, ...q])];
const lens = () => [...ring(14, 5.4, 1.3, 1.2, ['#3a78ff'], { y: 12, fill: 0.7 }), box(0, 8, -0.4, 7.4, 8, 0.3, '#a8e0ff', 0.2), [5.6, 4.4, 0, 1.8, 7, 1.6, { colour: '#a8682f', fill: 0.6, tip: [0, 0.75] }]];
const question = () => sprite([' ##### ', '##   ##', '     ##', '    ## ', '   ##  ', '   ##  ', '       ', '   ##  '], { '#': YELLOW }, { px: 1.6, deep: 1.8, fill: 0.7 });
const lamp = () => [box(0, -18, 0, 1.2, 40, 1.2, '#7a8a98', 0.4), box(0, 22, 0, 10, 1, 1.4, '#7a8a98', 0.5), ...[-3.6, 0, 3.6].map((x) => [x, 21.4, 1.4, 2.8, 2.2, 1, { colour: '#e0f8ff', fill: 1, tip: [0.4, 0] }])];
const secret = () => [...ground(20, 9, '#3a5a68', '#1a3440'), box(0, 0, -1, 18, 14, 2, '#5a98a8', 0.26, { cell: 2 }), box(0, 0, 0.1, 6, 9.6, 0.3, BLACK, 0), box(0, 0, 0.2, 1, 9.6, 0.3, LIAR, 1), [5.6, 4.8, 1.6, 5.4, 9.4, 0.6, { colour: '#5a98a8', fill: 0.4, turn: 0.6 }]];

// --- Dug by dwarves -------------------------------------------------------------------------------------------
export const glyph = (rows, colour, back) => () => [...sprite(rows, { '#': colour }, { px: 1.7, deep: 1.6, fill: 0.75 }), ...(back ? [box(0, -1.4, -1.6, rows[0].length * 1.7 + 3, rows.length * 1.7 + 2.8, 0.8, back, 0.3)] : [])];
const AT = [' ##### ', '#     #', '# ### #', '# # # #', '# #### ', '#      ', ' ##### '];
const SUN = ['#  #  #', ' ##### ', ' #   # ', '## # ##', ' #   # ', ' ##### ', '#  #  #'];
const TILDE = [' ##   #', '#  ### ', '       ', ' ##   #', '#  ### '];
const CLUB = ['  ###  ', '  ###  ', ' # # # ', '#######', '#######', '   #   ', '  ###  '];
const SPADE = ['   #   ', '  ###  ', ' ##### ', '#######', '#######', '   #   ', '  ###  '];
const FACE = [' ##### ', '#     #', '# # # #', '#     #', '# ### #', '#     #', ' ##### '];
const POUND = ['  ### ', ' #   #', ' #    ', '####  ', ' #    ', ' #    ', '######'];
const GEM = ['   #   ', '  ###  ', ' ##### ', '#######', ' ##### ', '  ###  ', '   #   '];
const BEAST = ['####  ', '#   # ', '#    #', '#    #', '#    #', '#   # ', '####  '];
const ROCK = '#8a7a90';
const mug = () => [box(0, 0, 0, 7, 9, 7, '#b8702f', 0.42), box(0, 1.6, 0, 7.4, 1, 7.4, '#c8d0dc', 0.5), box(0, 6.4, 0, 7.4, 1, 7.4, '#c8d0dc', 0.5), box(0, 9, 0, 8, 2, 8, '#fff4d8', 0.7), box(2.4, 6.6, 3.6, 2.4, 3, 1.4, '#fff4d8', 0.7), box(5.6, 2, 0, 1.2, 5.6, 1.6, '#b8702f', 0.5), box(4.4, 2, 0, 2, 1.2, 1.6, '#b8702f', 0.5), box(4.4, 6.4, 0, 2, 1.2, 1.6, '#b8702f', 0.5)];
const mushroom = (r) => { const c = ['#c84ae0', '#8a5aff', '#4ad0c0', '#ff5a8a'][Math.floor(r() * 4)]; const h = mix(10, 24, r()); const w = mix(9, 16, r()); return [box(0, -14, 0, 2.8, 14 + h, 2.8, '#e8d8c8', 0.36), box(0, h, 0, w, 2.6, w, c, 0.44), box(0, h + 2.6, 0, w * 0.74, 2.4, w * 0.74, c, 0.5), box(0, h + 5, 0, w * 0.4, 1.6, w * 0.4, c, 0.56), ...[[-0.3, 0.5], [0.24, 0.5], [0, 0.37]].map(([x, z], i) => box(x * w, h + (i > 1 ? 3 : 0.6), z * w, 1.4, 1.4, 0.5, WHITE, 0.9))]; };
const dwarf = (gold) => () => { const m = (c) => gold ?? c; return [box(0, -12, 0, 12, 12, 10, ROCK, 0.26, { cell: 2 }), ...[-1, 1].flatMap((s) => [box(s * 1.8, 0, 0, 3, 3.4, 4, m('#5a4030'), 0.4), box(s * 4.7, 3.4, 0.6, 2.4, 5.4, 3, m('#3a78c8'), 0.44), eye(s * 1.4, 11.4, 2.6, 0.7)]), box(0, 3.4, 0, 7, 6.4, 5, m('#3a78c8'), 0.42), box(0, 9.6, 0, 5.4, 4, 4.8, m('#ffc8a0'), 0.55), box(0, 4.6, 2.8, 5, 6.2, 1.4, m('#ff8a2a'), 0.6), box(0, 9.8, 3, 1.5, 1.3, 1.2, m('#ffa888'), 0.7), box(0, 13.4, 0, 6.2, 2.4, 5.6, m('#a8b4c8'), 0.5), ...[-1, 1].map((s) => [s * 4, 15.4, 0, 1.2, 3.4, 1.2, { colour: m('#fff0d0'), fill: 0.7, tip: [0, -s * 0.4] }]), box(6, 1, 3, 0.8, 13, 0.8, m('#a8682f'), 0.5), [6, 14, 3, 8, 1.3, 1.2, { colour: m('#c8d4e8'), fill: 0.6 }]]; };
const pick = () => sprite(['  ssssss   ', ' ss    sss ', 'ss     wws ', 's     ww ss', '     ww   s', '    ww     ', '   ww      ', '  ww       ', ' ww        ', 'ww         '], { s: '#c8d4e8', w: '#a8682f' }, { px: 1.4, deep: 1.8 });
const shaftway = () => [...Array.from({ length: 6 }, (_, i) => [...[-1, 1].map((s) => box(s * 7, i * 6 - 14, 0, 8, 1.2, 18, ROCK, 0.34, { cell: 2 })), ...[-1, 1].map((s) => box(0, i * 6 - 14, s * 7, 6, 1.2, 4, ROCK, 0.34)), ...[0, 1, 2].map((k) => { const a = (i * 3 + k) * 0.7; return [Math.sin(a) * 1.8, i * 6 - 12.6 + k * 2, Math.cos(a) * 1.8, 3, 0.7, 1.6, { colour: '#ffb84a', fill: 0.6, turn: a }]; }), box(i % 2 ? 6 : -6, i * 6 - 12.8, 8, 1, 2, 1, '#ffb02a', 1)]).flat(), ...[-1, 1].map((s) => box(s * 10.6, -14, -8, 1.4, 36, 1.4, ROCK, 0.4))];
const magma = () => [...ground(26, 20, '#5a2a24', '#3a1a1c'), box(0, 0, 1, 20, 0.8, 14, '#ff5a1a', 0.9, { cell: 2 }), box(0, 0, -8, 24, 26, 3, '#5a3a3c', 0.24, { cell: 2 }), box(0, 1, -5.8, 6, 24, 1.6, '#ff7a1a', 0.9), box(0.6, 1, -4.8, 2.4, 22, 1, '#ffd04a', 1), ...[-6, 5, 7].map((x, i) => box(x, 0.8, i * 2, 2.4, 1.4, 2.4, '#3a1a1c', 0.3))];
const crystals = (r) => [...ground(18, 14, ROCK, '#3a2a48'), ...Array.from({ length: 6 }, (_, i) => { const h = mix(7, 24, r()); return [(i - 2.5) * 2.6, h * 0.42, (r() - 0.5) * 6, 2.2, h, 2.2, { colour: ['#4ae0ff', '#c86aff', '#ff6ac0', '#6affb0'][Math.floor(r() * 4)], fill: 0.5, tip: [(r() - 0.5) * 0.5, (i - 2.5) * -0.13], turn: r() }]; })];
const vein = (r) => [box(0, -20, -2, 14, 56, 9, '#3a3448', 0.2, { cell: 2 }), ...Array.from({ length: 9 }, (_, i) => box(Math.sin(i * 1.1) * 4, -18 + i * 5.6, 2.7, 2.2, 5.9, 1.2, '#2ae8ff', 0.9)), ...Array.from({ length: 6 }, () => box((r() - 0.5) * 12, r() * 40 - 14, 2.6, 1, 1, 0.8, '#a8fbff', 1))];
const millWheel = () => [...ground(24, 14, '#5a5068', '#3a3448'), box(0, 0, -4, 5, 11, 4, '#8a5a34', 0.36), ...ring(12, 8, 1.4, 4, ['#a8682f', '#c8843a'], { y: 10, spin: 0.5, fill: 0.45 }), ...spokes(6, 8, 0.8, 2, '#8a5a34', { y: 10, spin: 0.5 }), box(0, 0, 1, 22, 0.8, 7, '#2f7aff', 0.6, { cell: 2 })];
const minecart = (r) => { const c = ['#ffc83a', '#2ae8ff', '#ff4a6a', '#c8d4e8'][Math.floor(r() * 4)]; return [...ground(24, 8, '#5a5068', '#3a3448'), ...[-1, 1].map((s) => box(0, 0, s * 2, 24, 0.5, 0.5, '#a8b4c8', 0.6)), ...[-9, -5, -1, 3, 7, 11].map((x) => box(x, -0.3, 0, 1, 0.5, 6, '#8a5a34', 0.5)), box(0, 1.6, 0, 8.4, 4.4, 5.6, '#7a8494', 0.4), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 2.6, 0.4, z * 2.4, 2, 2, 0.6, '#3a4048', 0.6))), ...[[-2, 0], [1, 0.6], [2.4, -1], [-0.4, -1]].map(([x, z], i) => [x, 6.6 + (i % 2), z, 2.6, 2.4, 2.6, { colour: c, fill: 0.7, tip: [0.4 * i, 0.5], turn: i }])]; };
const carp = () => sprite(['      ff      ', '     ffff     ', 'f  bbbbbbbbb  ', 'ffbbbbbbbbebb ', 'ffbbbbbbbbbbbt', 'ffbbobobobbt  ', 'f  bbbbbbbbbt ', '     ff  f    '], { b: '#4a9ac8', f: '#ff5a3a', e: WHITE, t: WHITE, o: '#8ad8f0' }, { px: 1.4, deep: 3 });
const anvil = () => [...ground(16, 12, '#5a5068', '#3a3448'), box(0, 0, 0, 7, 2, 5, '#7a8494', 0.42), box(0, 2, 0, 4, 3, 3.4, '#7a8494', 0.4), box(0, 5, 0, 11, 2.6, 5, '#8a94a4', 0.46), box(-6.6, 5.6, 0, 2.6, 1.6, 2.6, '#8a94a4', 0.5), box(1, 7.6, 0, 5, 0.8, 1.6, '#ff7a1a', 1), [4, 13, 1.4, 1, 10, 1, { colour: '#a8682f', fill: 0.5, tip: [0, -0.6] }], [1.4, 16.8, 1.4, 5, 3, 3, { colour: '#c8d4e8', fill: 0.55, tip: [0, -0.6] }]];
const demon = () => sprite(['h         h', 'hh       hh', ' hrrrrrrrh ', '  rrrrrrr  ', '  ryrrryr  ', '  rrrrrrr  ', '  rwrwrwr  ', '   rrrrr   ', 'rrrrrrrrrrr', 'r rrrrrrr r', 'r rrrrrrr r', 'y rrrrrrr y', '  rrr rrr  ', '  rr   rr  ', ' yyy   yyy '], { h: '#fff0d0', r: '#e02a2a', y: YELLOW, w: WHITE }, { px: 1.5, deep: 3.2 });
const goblin = (r) => person('#5a6a3a', '#3a3428', '#6ae04a', { hold: [[0, 2.4, 1, 0.7, 9, 0.7, { colour: r() < 0.5 ? '#c8d4e8' : '#a8682f', fill: 0.6, tip: [0.4, 0] }]] });

// --- The wheel ----------------------------------------------------------------------------------------------------
const POWERS = ['#ff4a3a', '#3f8aff', '#fff4d0', '#3fe07a', '#c8a0ff'];
const turningWheel = (serpent = true) => (y = 14) => [...ring(28, 12, 2, 2, ['#dfe4f8', '#b8c0e0'], { y, spin: 0.14, fill: 0.55 }), ...spokes(7, 11.4, 1.3, 1.4, '#dfe4f8', { y, spin: 0.14 }), [0, y, 0, 3.6, 2.6, 3.6, { colour: GOLD, fill: 0.7, face: 0, spin: 0.14 }],
  ...(serpent ? [...ring(26, 16, 1.8, 1.8, ['#ffc83a', '#e0962a'], { y, fill: 0.55, z: 0.4 }).slice(0, 25), [2, y + 16.2, 1.2, 5, 3, 3, { colour: GOLD, fill: 0.7, tip: [0, -0.1] }], box(3.6, y + 16.8, 2.4, 0.8, 0.8, 0.6, RED, 1)] : [])];
const wheelOnFoot = () => [...ground(20, 10, '#5a5480', '#3a3460'), ...[-1, 1].map((s) => [s * 3, 5.6, -2.4, 1.4, 17, 1.4, { colour: '#8a84b8', fill: 0.4, tip: [0, s * 0.3] }]), ...turningWheel()()];
const inn = () => [...ground(24, 18, '#6aa84a', '#6a5238'), box(0, 0, 0, 16, 7, 10, '#c8b8a0', 0.34, { cell: 2 }), box(0, 7, 0, 17.4, 5.6, 11, '#f0e0c0', 0.34), ...[-7, -2.4, 2.4, 7].map((x) => box(x, 7, 5.6, 0.7, 5.6, 0.3, '#7a4a28', 0.5)), ...[-1, 1].map((s) => [0, 15, s * 3.2, 18.4, 0.9, 8, { colour: '#e0502f', fill: 0.5, tip: [s * 0.66, 0] }]), box(5, 13, -1, 2.4, 8, 2.4, '#8a8078', 0.4), ...[-5, 0, 5].map((x) => box(x, 8.8, 5.7, 1.8, 2, 0.3, '#ffd27a', 1)), box(-3, 0, 5.1, 2.6, 4.6, 0.3, '#7a4a28', 0.5), box(3.6, 2.4, 5.1, 2.4, 2, 0.3, '#ffd27a', 1)];
const whiteTower = () => [...ground(30, 26, '#8a94b0', '#5a5a78'), box(0, 0, 0, 20, 5, 16, WHITE, 0.32, { cell: 2 }), ...[-1, 1].flatMap((s) => turret(s * 9, 3, 4, 11, WHITE, '#a8b4d8')), box(0, 5, 0, 9, 30, 9, WHITE, 0.4, { cell: 2 }), box(0, 35, 0, 11, 1.4, 11, '#dfe4f8', 0.5), box(0, 36.4, 0, 7, 9, 7, WHITE, 0.44, { cell: 2 }), box(0, 45.4, 0, 8.6, 1.2, 8.6, '#dfe4f8', 0.5), box(0, 46.6, 0, 3, 3, 3, '#fff0a8', 1), ...['#3f8aff', RED, WHITE, '#3fc05a', '#a8703a', '#ffd93a', '#8a94a8'].map((c, i) => box(0, 8 + i * 3.7, 4.6, 5, 1.4, 0.3, c, 0.9))];
const threads = () => POWERS.flatMap((c, k) => Array.from({ length: 7 }, (_, i) => { const y = (t) => 8 + Math.sin(t * 1.1 + k * 1.26) * 6; const [a, b] = [y(i), y(i + 1)]; return [(i - 3) * 5, (a + b) / 2, Math.cos(i * 1.1 + k * 1.26) * 3, Math.hypot(5, b - a) + 0.4, 0.8, 0.8, { colour: c, fill: 0.9, tip: [0, Math.atan2(b - a, 5)] }]; }));
const waygate = () => [...ground(16, 10, '#5a5480', '#2a2444'), box(0, 0, 0, 10, 17, 1.6, '#a8a0c8', 0.3, { cell: 2 }), box(0, 17, 0, 7, 2, 1.6, '#a8a0c8', 0.36), ...[[-3, 3], [3, 4], [-2.6, 8], [2.8, 10], [-3, 13], [0, 6], [0.4, 12]].map(([x, y], i) => [x, y, 1, 2, 1, 0.5, { colour: '#4ad07a', fill: 0.7, tip: [0, i % 2 ? 0.6 : -0.6] }]), box(0, 1, 1, 0.5, 15, 0.4, '#e0f0ff', 1)];
const isleBridge = () => [box(0, 0, 0, 13, 1.6, 13, '#6a6488', 0.34, { cell: 2 }), ...steps(4, 0, -9, 0, 3, 9, 3, '#4a4468', { end: 3.4, f: 0.16 }), ...[0, 1, 2, 3].map((i) => box(8.4 + i * 4.4, 0.4 + Math.sin(i * 0.9) * 2, 0, 4.4, 1, 3.4, '#8a84a8', 0.4)), box(-4, 1.6, 4, 1.4, 8, 1.4, '#8a84a8', 0.4), box(-4, 9.6, 4, 2, 2.2, 2, '#ffe08a', 1), box(3, 1.6, -3, 3.4, 5, 0.9, '#a8a0c8', 0.4)];
const yinyang = () => { const rows = Array.from({ length: 21 }, (_, j) => Array.from({ length: 21 }, (_, i) => { const [x, y] = [i - 10, j - 10]; if (Math.hypot(x, y) > 10.4) return ' '; if (Math.hypot(x, y + 5) < 5.2) return 'w'; if (Math.hypot(x, y - 5) < 5.2) return 'k'; return x < 0 ? 'w' : 'k'; }).join('')); return [...sprite(rows, { w: WHITE, k: '#2a2a38' }, { px: 1.2, deep: 2, fill: 0.42 }), ...ring(24, 13.4, 0.8, 1.2, ['#c8c8e0'], { y: 12.6, fill: 0.9 })]; };
const horn = () => sprite(['           gg', '          ggg', 'ss       gggg', 'sgg     ggwgg', ' ggg   ggg gg', '  ggggggg   g', '   gwggg     ', '    ggg      '], { g: GOLD, w: WHITE, s: '#c8d4e8' }, { px: 1.5, deep: 2 });
const wolf = () => sprite(['          g  ', '         ggg ', '         gygg', 'g        gggg', 'gg ggggggggww', ' gggggggggg  ', '  ggggggggg  ', '  gggggggg   ', '  g g  g g  ', '  g g  g g  '], { g: '#9aa4c0', y: YELLOW, w: WHITE, k: BLACK }, { px: 1.4, deep: 2.4 });
const raven = () => sprite(['    kkk     ', '   kkrkyy   ', '   kkkkk    ', '  kkkkkk    ', ' kkkkkkk    ', 'kkkkkkk     ', 'k kkkk      ', '   y y      '], { k: '#4a4a78', r: RED, y: YELLOW }, { px: 1.2, deep: 1.8 });
const spears = (r) => Array.from({ length: 9 }, (_, i) => { const [x, h, t] = [(i - 4) * 2.4, mix(14, 22, r()), (r() - 0.5) * 0.16]; return [[x, h / 2 - 8, 0, 0.6, h + 16, 0.6, { colour: '#a8682f', fill: 0.5, tip: [0, t] }], [x - t * h * 0.9, h + 1.4, 0, 1.4, 3.4, 0.6, { colour: '#dce8ff', fill: 0.8, tip: [0, t] }], ...(i % 3 === 1 ? [box(x, 3, 0.8, 4, 5, 0.7, ['#c84a3a', '#e0a83a', '#8a5a3a'][(i / 3) | 0], 0.5)] : [])]; }).flat();
const glassColumn = (r) => [...Array.from({ length: 5 }, (_, i) => { const h = mix(16, 32, r()); return box((i - 2) * 5, -10, (r() - 0.5) * 9, 2.2, h, 2.2, '#c8f0ff', 0.4 + r() * 0.3); }), ...Array.from({ length: 4 }, () => [(r() - 0.5) * 22, r() * 18, (r() - 0.5) * 8, 2, 2, 2, { colour: POWERS[Math.floor(r() * 5)], fill: 0.6, spin: 0.4, tip: [0.6, 0.7] }])];
const dune = (r) => [...steps(5, 0, -8, 0, mix(26, 38, r()), mix(9, 16, r()), 20, '#e0703a', { end: 0.2, f: 0.3 }), ...(r() < 0.5 ? [box(-6, -2, 9, 1.6, 7, 1.6, '#4ac06a', 0.5), box(-8, 1.4, 9, 2.6, 1.2, 1.2, '#4ac06a', 0.5), box(-9, 1.4, 9, 1.2, 3.4, 1.2, '#4ac06a', 0.5)] : [])];
const mountain = () => [...steps(8, 0, -14, 0, 46, 34, 40, '#7a7498', { end: 0.32, f: 0.22, more: { cell: 2 } }), box(-5, 20, 0, 8, 7, 9, '#8a84a8', 0.3), box(-6, 27, 0, 4, 4, 5, WHITE, 0.4), box(4, 19, 2, 5, 1.6, 6, '#ff5a2a', 0.9), ...[0, 1, 2, 3].map((i) => box(4 + i * 2.4, 22 + i * 5, 2, 5 + i * 2, 4, 5 + i * 1.6, '#9a94b8', 0.3)), ...[[-12, 5], [9, 8], [-4, 12]].map(([x, y]) => box(x, y, 18 - y * 0.7, 4, 2, 1, WHITE, 0.4))];
const greenMan = (r) => [...person('#3fa84a', '#7a5a34', '#6ad05a'), ...Array.from({ length: 9 }, () => box((r() - 0.5) * 8, 7 + r() * 10, (r() - 0.5) * 5, 1.3, 1.3, 1.3, ['#ff8ac0', '#ffe04a', '#8af05a'][Math.floor(r() * 3)], 0.8))];
const heronBlade = () => [...blade(0, 1.2), ...sprite(['  ##', '  # ', ' ## ', '### ', ' #  ', ' # '], { '#': '#1a2a5a' }, { px: 0.36, deep: 1.4, y: 9, fill: 0.3 })];
const deadCity = (r) => { const out = [...ground(34, 22, '#8a84a0', '#4a4460')]; for (let i = 0; i < 5; i++) { const [x, z, h, w] = [(i - 2) * 6.4, (r() - 0.5) * 9, mix(6, 19, r()), mix(4, 5.6, r())]; out.push(box(x, 0, z, w, h, w, '#b8b0d0', 0.28, { cell: 2 }), ...(r() < 0.5 ? steps(3, x, h, z, w * 1.1, 3.4, w * 1.1, '#d0c8e8', { end: 0.3 }) : [[x + 1, h + 0.6, z, w * 0.6, 2.4, w * 0.5, { colour: '#b8b0d0', fill: 0.3, tip: [0.2, 0.4] }]]), box(x, h * 0.5, z + w / 2, 1, 1.8, 0.3, BLACK, 0)); } return [...out, box(-1, 0, 9, 1.6, 3.4, 1.4, '#1a1428', 0.1), box(-1, 3.4, 9, 1.2, 1, 1.2, '#1a1428', 0.1), box(-1, 3.7, 9.7, 0.9, 0.25, 0.2, RED, 1)]; };
const ferry = () => [box(0, 0, 0, 22, 1.4, 11, '#a8703a', 0.42, { cell: 2 }), ...[-1, 1].map((s) => box(0, 1.4, s * 5, 22, 1.6, 0.6, '#8a5a2c', 0.45)), box(-6, 1.4, 0, 0.8, 11, 0.8, '#8a5a2c', 0.5), box(-6, 10, 0, 1.8, 2.2, 1.8, '#ffd27a', 1), ...move(horse('#2a2a34', '#5a5480', '#8a5a2c'), 3, 1.4, 0, 0.7), box(0, -1.2, 0, 34, 1, 20, '#2f6ad0', 0.45, { cell: 2 })];

// --- The disco --------------------------------------------------------------------------------
// Two kinds of face that the shader of that world draws by itself, by how bright they are.
export const TILES = 3; // a floor whose squares change colour on the beat
export const MIRRORS = 4; // little mirrors that catch the light one after the other
const PINK = '#ff4ad0';
const CYAN = '#3fe8ff';
const VIOLET = '#9a5aff';
/** A ball of mirrors. r: how big, many: how many plates go round its middle. */
export const mirrorBall = (r, many, y = 0, cell = r / 7) => {
  const rows = Math.round(many / 2);
  const out = [];
  for (let j = 0; j < rows; j++) {
    const up = ((j + 0.5) / rows - 0.5) * Math.PI;
    const n = Math.max(4, Math.round(many * Math.cos(up)));
    const wide = 2 * r * Math.cos(up) * Math.tan(Math.PI / n) + r * 0.03;
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) / 2) / n) * TAU;
      const f = Math.cos(up) * r;
      out.push([Math.sin(a) * f, y + Math.sin(up) * r, Math.cos(a) * f, wide, (r * Math.PI) / rows, r * 0.1, { colour: WHITE, fill: MIRRORS, cell, turn: a, tip: [-up, 0] }]);
    }
  }
  return out;
};
const ball8 = () => [box(0, 17, 0, 0.3, 14, 0.3, '#c8c8e0', 0.5), ...mirrorBall(6, 14, 11), box(0, 16.8, 0, 1.8, 1, 1.8, '#c8c8e0', 0.5)];
const danceFloor = (r) => {
  const w = mix(26, 36, r());
  return [box(0, -1.4, 0, w, 1.4, w, WHITE, TILES, { cell: 4 }), box(0, -2.4, 0, w + 2, 1, w + 2, VIOLET, 0.4), box(0, -10, 0, w * 0.4, 7.6, w * 0.4, '#3a1a6a', 0.3),
    ...[0, 1, 2].flatMap((i) => move(dancer(r), (i - 1) * w * 0.28, 0, (r() - 0.5) * w * 0.5, 0.9))];
};
const dancer = (r) => {
  const c = [PINK, CYAN, YELLOW, '#5aff8a', '#ff8a2a'][Math.floor(r() * 5)];
  const s = r() < 0.5 ? 1 : -1;
  return [box(-1, 0, 0, 1.3, 4, 1.4, WHITE, 0.4), box(1, 0, 0, 1.3, 4, 1.4, WHITE, 0.4), box(0, 4, 0, 3.6, 4, 2, c, 0.55), box(0, 8.3, 0, 2.2, 2.2, 2.2, '#e0a080', 0.5), box(0, 9.8, -0.2, 3.4, 1.8, 3.2, '#4a2a1a', 0.4),
    // One arm up, one down: everybody knows this one.
    [s * 3.2, 9.4, 0, 1, 5, 1, { colour: c, fill: 0.55, tip: [0, -s * 0.7] }], [-s * 2.9, 4.8, 0, 1, 4, 1, { colour: c, fill: 0.55, tip: [0, -s * 0.6] }]];
};
const speakers = (r) => [...ground(16, 10, '#5a3a9a', '#2a1a5a'), ...[0, 1, 2].flatMap((i) => {
  const y = i * 9;
  const c = [PINK, CYAN, YELLOW][(i + Math.floor(r() * 3)) % 3];
  return [box(0, y, 0, 11, 8.7, 8, '#2a1a4a', 0.55), ...ring(12, 2.9, 0.7, 0.8, [c], { y: y + 3.6, z: 4.3, fill: 0.9 }), box(0, y + 2.6, 4, 2, 2, 0.8, c, 0.8), box(0, y + 7, 4, 2.6, 1, 0.8, WHITE, 0.6)];
})];
const jukebox = () => [...ground(16, 12, '#7a4ac8', '#2a1a5a'), box(0, 0, 0, 11, 11, 7, '#c83a5a', 0.5), ...steps(4, 0, 11, 0, 11, 5, 7, '#ff8a2a', { end: 0.45 }), box(0, 7.5, 3.4, 8, 5.6, 0.8, '#fff0b0', 0.8, { cell: 1.6 }),
  ...[-1, 1].flatMap((s) => [box(s * 5, 0.6, 3.6, 0.9, 12, 0.9, CYAN, 0.95), box(s * 3.9, 0.6, 3.7, 0.6, 6, 0.6, PINK, 0.95)]), ...[0, 1, 2, 3].map((i) => box(0, 1 + i * 1.5, 3.6, 6, 0.7, 0.6, i % 2 ? YELLOW : WHITE, 0.7)), box(0, 5.9, 4.4, 7, 0.6, 1.6, WHITE, 0.6)];
const record = (r) => {
  const c = [PINK, CYAN, YELLOW, '#ff5a3a'][Math.floor(r() * 4)];
  return [...ring(20, 9, 1.6, 0.8, ['#3a2a5a', '#4a386e'], { y: 11, spin: 0.9 }), ...ring(18, 7, 1.7, 0.8, ['#2c2048', '#3a2a5a'], { y: 11, spin: 0.9 }), ...ring(14, 5, 1.8, 0.8, ['#3a2a5a', '#54407c'], { y: 11, spin: 0.9 }), ...ring(10, 2.9, 2, 1, [c, c, c, WHITE, c], { y: 11, spin: 0.9, fill: 0.8 }), box(0, 10.4, 0, 1.2, 1.2, 1.4, WHITE, 0.9)];
};
const skate = (r) => {
  const c = [WHITE, PINK, CYAN][Math.floor(r() * 3)];
  return [box(0, 2.4, 0, 4.4, 3, 11, c, 0.5), box(0, 5.4, -3, 4.4, 6, 5, c, 0.5), box(0, 1.6, 0, 4.8, 0.8, 12, '#ff5a3a', 0.6), box(0, 11, -3, 5, 0.9, 5.6, YELLOW, 0.7),
    ...[0, 1, 2].map((i) => box(0, 5.5 + i * 1.6, -0.4, 4.8, 0.5, 0.5, YELLOW, 0.8)), ...[-1, 1].flatMap((s) => [-3.8, 3.8].map((z) => box(s * 2, -0.6, z, 1.4, 2.4, 2.4, '#ffb03a', 0.7))), box(0, 0.4, 6.2, 2, 1.8, 1.4, '#ff5a3a', 0.6)];
};
const platformShoe = (r) => {
  const c = [PINK, YELLOW, VIOLET][Math.floor(r() * 3)];
  return [0, 1, 2, 3].map((i) => box(0, i * 1.3, 2.5, 5.4, 1.2, 9, [PINK, YELLOW, CYAN, '#ff8a2a'][i], 0.65)).concat([box(0, 0, -5, 4.6, 7.6, 3.4, '#ff8a2a', 0.6), box(0, 5.2, 4, 5, 3, 6.4, c, 0.55), [0, 7.4, -1.6, 4.8, 2.2, 8, { colour: c, fill: 0.55, tip: [0.35, 0] }], box(0, 8, -5, 4.8, 5, 3, c, 0.55), [0, 9.8, 7.3, 2.4, 2.4, 0.4, { colour: WHITE, fill: 0.9, tip: [0, 0.785] }]]);
};
const rope = (r) => [...ground(24, 8, '#c81a3a', '#4a1a3a'), ...[-1, 0, 1].flatMap((i) => [box(i * 9, 0, 0, 0.8, 6, 0.8, YELLOW, 0.7), box(i * 9, 6, 0, 1.4, 1.4, 1.4, YELLOW, 0.8), box(i * 9, 0, 0, 2.6, 0.5, 2.6, YELLOW, 0.6)]),
  ...[-0.5, 0.5].flatMap((i) => [-1, 0, 1].map((k) => [i * 9 + k * 2.7, 4.6 - (k ? 0 : 0.9), 0, 3, 0.8, 0.8, { colour: '#ff3a5a', fill: 0.7, tip: [0, k * 0.32] }])), ...[0, 1].flatMap((i) => move(dancer(r), i * 8 - 4, 0, -2.6, 0.8))];
const coats = (r) => [...ground(20, 8, '#7a4ac8', '#2a1a5a'), ...[-1, 1].map((s) => box(s * 8.5, 0, 0, 0.6, 12, 0.6, WHITE, 0.6)), box(0, 11.6, 0, 18, 0.6, 0.6, WHITE, 0.6),
  ...[0, 1, 2, 3, 4].map((i) => [PINK, CYAN, YELLOW, '#ff8a2a', '#5aff8a'][(i + Math.floor(r() * 5)) % 5]).flatMap((c, i) => [box(i * 3.2 - 6.4, 3.4, 0, 2.5, 7.6, 3.4, c, 0.5), box(i * 3.2 - 6.4, 11, 0, 0.3, 1, 0.3, WHITE, 0.7)])];
const lasers = (r) => [box(0, -2, 0, 5, 3, 5, '#2a1a4a', 0.5), ...[-2, -1, 0, 1, 2].map((i) => {
  const a = i * 0.3 + (r() - 0.5) * 0.1;
  return [Math.sin(-a) * 27, 1 + Math.cos(a) * 27, 0, 0.45, 54, 0.45, { colour: [PINK, CYAN, '#5aff8a', YELLOW, '#ff5a3a'][i + 2], fill: 1, tip: [0, a] }];
})];
export const neon = (text, c) => () => { const w = words(text, c, { deep: 0.7, fill: 1 }); const wide = Math.max(...w.map(([x, , , q]) => x + q / 2)) * 2 + 3; return [...w.map((b) => [b[0], b[1] + 9, 0.8, ...b.slice(3)]), box(0, 7.6, 0, wide, 7.8, 0.6, '#1a0c34', 0.3), ...[-1, 1].flatMap((s) => [box(s * wide * 0.35, -8, -0.4, 0.9, 16, 0.9, VIOLET, 0.5), box(s * wide * 0.5, 7.4, 0.3, 0.5, 8.2, 0.7, CYAN, 0.9)]), ...[7.2, 15.4].map((y) => box(0, y, 0.3, wide, 0.5, 0.7, CYAN, 0.9))]; };
const star = (r) => { const c = [YELLOW, PINK, CYAN][Math.floor(r() * 3)]; return [0, 0.785].map((a) => [0, 6, 0, 7, 7, 1.4, { colour: c, fill: 0.75, tip: [0, a], turn: 0 }]).concat([[0, 6, 0.6, 3.4, 3.4, 1.4, { colour: WHITE, fill: 0.95, tip: [0, 0.4] }]]); };
const glass = (r) => [...ground(8, 8, '#c81a8a', '#4a1a6a'), box(0, 0, 0, 5, 0.6, 5, '#e8f4ff', 0.6), box(0, 0.6, 0, 0.7, 6, 0.7, '#e8f4ff', 0.7), ...[1.6, 3.4, 5.2, 7].map((w, i) => box(0, 6.6 + i * 1.1, 0, w, 1.1, w, r() < 0.5 ? PINK : '#ff8a2a', 0.6)), [1, 11, 0, 0.4, 7, 0.4, { colour: YELLOW, fill: 0.9, tip: [0, -0.45] }], box(-2, 11, 0, 1.6, 1.6, 1.6, RED, 0.8)];

export const BRICKS = {
  ball8, danceFloor, dancer, speakers, jukebox, record, skate, platformShoe, rope, coats, lasers, star, glass, discoSign: neon('Disco', PINK), nightSign: neon('All night', YELLOW), hitSign: neon('Boogie', CYAN), bigBall: () => mirrorBall(10, 30, 10), farBall: () => mirrorBall(10, 14, 10, 1.2),
  basin: basin(WATER, '#e8f4ff', RED), duck: duckOf('#ffd93a', '#ff8a1f'), umbrella, slide: slide('#2f8aff', '#ffd93a'), slideRed: slide(RED, WHITE), diving: tower, guard, float, ball, cone, lolly, lockers: lockersOf(['#ff6a5a', '#ffd93a', '#2fc0d8', '#5ae08a']), kiosk, waves, flamingo, goggles,
  poolSign: signOf('POOL', '#ffffff', '#1f7ac8'), noRunning: signOf('NO RUNNING', RED, WHITE), openSign: signOf('OPEN', INNO, '#1a4a68'),
  palm, sandHouse, crates, barrels, sandArch: arch(SAND), doors, mosque, car, siteA: site('A'), siteB: site('B'), stall, tunnel, goose, timer: timer('0:40'), aSign: signOf('A', RED, SAND), bSign: signOf('B', RED, SAND),
  owlCastle: castle(NIGHTSTONE, '#4a3ad0', '#4a5a8a', RED), train, candles, stairway, hoops, broom, owl, darkTree, whomper, chess, pawns, potion, books, hat, boat, spell,
  houseBanner: banner([['#d82a3a', '#ffc23f'], ['#2fa05a', '#dce8f0'], ['#ffc23f', '#2a2a34'], ['#2f6ad8', '#c8a060']], shield),
  cobbleCastle: castle(STONE, '#3f6ac0', '#7ac04a', '#3f6ac0'), cobbleGate: gatehouse(STONE, '#3f6ac0'), vines, hay, statue, chicken, fountain, chapel, brokenBridge: brokenBridge(STONE), barrel, goldDragon: dragon(GOLD, '#ff8a2a', '#fff0a8'), oak: roundTree('#5ac04a'), appleTree: roundTree('#4aa84a', RED),
  tapestry: banner([['#3f6ac0', '#ffd24a'], ['#a82a3a', '#f0e0c0']], shield), keepTower: () => [...ground(12, 12, '#7ac04a', '#7a5a38'), ...turret(0, 0, 7, 20, STONE, '#3f6ac0')],
  swordStone, roundTable, tent, wizardTower, lakeArm, cup, stones, greenKnight, crown, deadTree, joust: knight(RED, '#3a6aff'), redDragon: dragon('#e82f3a', '#a81c2a', '#ffb04a'), whiteDragon: dragon(WHITE, '#a8c8ff', '#dfe8ff'), camelot: castle('#e8ecff', '#3a5ae0', '#5ac85a', GOLD), camelotGate: gatehouse('#e8ecff', '#3a5ae0'), swordUp: () => blade(0, 1.1),
  courtBanner: banner([['#c82a3a', '#ffd24a'], ['#2f4ad0', '#ffd24a'], ['#f0f4ff', '#c82a3a']], shield),
  nightBasin: basin('#12e0d0', '#3a6a7a', LIAR), nightLockers: lockersOf(['#2a6a7a', '#3a5a6a', '#6a2a3a', '#2a4a78']), nightSlide: slide('#8a2aff', '#4a6a78'), badDuck: duckOf('#e0b82f', '#c8501f', LIAR), suspect, radar, booth, pistons, wetSign, lens, question, lamp, secret, closed: signOf('CLOSED', LIAR, '#12303c'), exit: signOf('EXIT', INNO, '#12303c'), bomb: timer('0:45'), nightDiving: tower,
  dwarf: dwarf(), goldDwarf: dwarf('#ffc83a'), pick, mug, mushroom, barrel2: barrel, shaftway, magma, crystals, vein, millWheel, minecart, carp, anvil, demon, goblin,
  gAt: glyph(AT, '#ffffff', '#2a3a6a'), gSun: glyph(SUN, '#ffe04a', '#5a3a1a'), gFace: glyph(FACE, '#4ae0ff', '#1a3a5a'), gTilde: glyph(TILDE, '#3f8aff', '#12204a'), gLava: glyph(TILDE, '#ff5a1a', '#4a1410'), gClub: glyph(CLUB, '#4ae06a', '#143a1c'), gSpade: glyph(SPADE, '#c86aff', '#2a1448'), gPound: glyph(POUND, '#2ae8ff', '#0c3a48'), gGem: glyph(GEM, '#ff5a8a', '#48142a'), gBeast: glyph(BEAST, '#ff3a2a', '#48100c'),
  wheel: wheelOnFoot, inn, whiteTower, threads, waygate, isleBridge, yinyang, horn, wolf, raven, spears, glassColumn, dune, mountain, greenMan, heronBlade, deadCity, ferry, willow: roundTree('#6ac05a'),
};
