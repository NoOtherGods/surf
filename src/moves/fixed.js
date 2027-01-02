// How the bayonet, M9 bayonet and paracord knife move.
//
// Arm, wrist, fingers, knife and left hand overlap here, so every value has
// keyframes of its own: a key only sets the values it names, and the rest run
// on through it. A key is [seconds, values, how it is reached]:
//   nothing   smoothly, never past a key
//   'hit'     at full speed, then stops dead
//   'out'     fast, then ever slower, like a throw up to its top
//   'in'      from still, ever faster, like a fall
//   'even'    at one speed, like a spin in the air
// On top of the values in rig.js, the knife can be held by a point along it:
//   at         that point, in centimetres above the guard (below is negative)
//   gx gy gz   moves it. The knife turns about it, whatever the angles.
import { REST, clip, pack } from './rig.js';

const START = { ...REST, at: 0, gx: 0, gy: 0, gz: 0 };
const FRAME = 1 / 60;

// The hand wide open, and the knife at the fingertips in front of it, its flat
// along the palm. Held there by the guard it can turn right round.
const WIDE = { f0: 0.9, f1: 0.9, f2: 0.95, f3: 1, f4: 1 };
const FIST = { f0: 0, f1: 0, f2: 0, f3: 0, f4: 0 };
const TIPS = { gx: -3.15, gy: 1.2, gz: 0.4, kw: -1.3 };
const PALM = { gx: 0, gy: 0, gz: 0, kw: 0 };
// The handle in the fist with the blade down, once turned over about its middle.
const REVERSED = { gx: 0.25, gy: -0.5, gz: -0.3, kp: 0.2, kw: 0 };

/** One value over time, from its own keys: [seconds, value, how]. */
function track(keys) {
  const rate = keys.map(([t, v], i) => (i ? (v - keys[i - 1][1]) / (t - keys[i - 1][0]) : 0));
  // The speed at which a neighbour leaves or arrives at key i, unless it is smooth.
  const before = (i) => ({ hit: 0, in: 0, out: 0, even: rate[i] })[keys[i][2]];
  const after = (i) => ({ hit: rate[i + 1], in: 0, out: 2 * rate[i + 1], even: rate[i + 1] })[keys[i + 1][2]];
  const smooth = (i) => {
    if (i === 0 || i === keys.length - 1 || rate[i] * rate[i + 1] <= 0) return 0;
    const [a, b] = [keys[i][0] - keys[i - 1][0], keys[i + 1][0] - keys[i][0]];
    return (3 * (a + b)) / ((2 * b + a) / rate[i] + (b + 2 * a) / rate[i + 1]);
  };
  // Never so fast that the curve runs past a key.
  const within = (speed, r) => (speed * r <= 0 ? 0 : Math.sign(r) * Math.min(Math.abs(speed), 3 * Math.abs(r)));
  const parts = keys.slice(1).map(([, , how], k) => {
    const i = k + 1;
    if (how === 'out') return (u) => u * (2 - u);
    if (how === 'in') return (u) => u * u;
    if (how === 'even') return (u) => u;
    const r = rate[i];
    if (!r) return () => 0;
    const from = within(before(i - 1) ?? smooth(i - 1), r) / r;
    const to = how === 'hit' ? 1.6 : within((i < keys.length - 1 && after(i)) || smooth(i), r) / r;
    return (u) => (u ** 3 - 2 * u * u + u) * from + (3 - 2 * u) * u * u + (u ** 3 - u * u) * to;
  });
  return (t) => {
    let i = 1;
    while (i < keys.length - 1 && t > keys[i][0]) i++;
    if (i >= keys.length) return keys[0][1];
    const [[a, from], [b, to]] = [keys[i - 1], keys[i]];
    return from + (to - from) * parts[i - 1](Math.min(1, Math.max(0, (t - a) / (b - a))));
  };
}

/** An animation out of keys for each part. Whatever is not named rests at both ends. */
function layered(length, ...parts) {
  const tracks = {};
  const keys = parts.flat().sort((a, b) => a[0] - b[0]);
  for (const k in START) {
    const own = keys.filter(([, values]) => k in values).map(([t, values, how]) => [t, values[k], how]);
    if (own[0]?.[0] !== 0) own.unshift([0, START[k]]);
    if (own.at(-1)[0] < length) own.push([length, k === 'flip' ? own.at(-1)[1] : START[k]]);
    tracks[k] = track(own);
  }
  const count = Math.round(length / FRAME);
  return pack(clip(Array.from({ length: count + 1 }, (_, i) => {
    const t = (length * i) / count;
    const pose = {};
    for (const k in START) pose[k] = tracks[k](t);
    const { at, gx, gy, gz, ...rest } = pose;
    // Where turning about the guard would take the held point, taken back.
    const [f, w, p] = [pose.flip * Math.PI, pose.kw, pose.kp];
    const [x, y, z] = [-Math.sin(f) * Math.cos(w), Math.cos(f), Math.sin(f) * Math.sin(w)];
    rest.kx += gx - at * x;
    rest.ky += gy + at * (1 - y * Math.cos(p) + z * Math.sin(p));
    rest.kz += gz - at * (y * Math.sin(p) + z * Math.cos(p));
    return [t, rest];
  })));
}

// The M9: heavy. It swings up wide and slams into the palm.
const m9Draw = layered(1.1,
  [ // arm
    [0, { x: 5, lift: -12, z: -2, hold: 0.55 }],
    [0.3, { x: 1.5, z: 3 }],
    [0.34, { lift: 1.6 }],
    [0.44, { lift: 2, hold: 0.7 }],
    [0.54, { lift: -1.6, z: -0.6 }, 'out'],
    [0.6, { hold: 1.0 }],
    [0.78, { lift: 0.5, x: -0.4, z: 0 }],
    [1.1, { lift: 0, x: 0 }],
  ],
  [ // wrist
    [0, { tip: 0.9, roll: -1.5, turn: 0.5 }],
    [0.32, { tip: -0.2, roll: 0.25, turn: -0.1 }],
    [0.44, { tip: -0.3, roll: 0.3 }],
    [0.55, { tip: 0.22, roll: -0.12, turn: 0.08 }, 'out'],
    [0.78, { tip: -0.05, roll: 0.05, turn: 0 }],
    [1.1, { tip: 0, roll: 0 }],
  ],
  [ // fingers
    [0, { f0: 0.1, f1: 0.2, f2: 0.35, f3: 0.5, f4: 0.1 }],
    [0.28, { f0: 0.35, f1: 0.5, f2: 0.6, f3: 0.7, f4: 0.35 }],
    [0.42, { f0: 0.4, f1: 0.55, f2: 0.7, f3: 0.8, f4: 0.4 }],
    [0.47, { f4: 0, f0: 0 }],
    [0.5, { f1: 0 }],
    [0.54, { f2: 0 }],
    [0.59, { f3: 0 }],
  ],
  [ // knife
    [0, { ky: 0.3, kx: -0.5 }],
    [0.2, { ky: 0.5 }],
    [0.33, { ky: 3 }, 'out'],
    [0.39, { kx: -0.5 }],
    [0.45, { ky: 0, kx: 0 }, 'in'],
  ],
  [ // left hand
    [0, { ly: -7, lx: -2 }],
    [0.38, { ly: 0.2, lx: -2.6 }],
    [0.58, { ly: -0.7, lr: 0.06 }],
    [1.1, { ly: 0, lx: 0, lr: 0 }],
  ],
);

// Thrown up hard, two turns in the air, and caught with a heavy hand.
const m9Throw = layered(5.5,
  [ // arm
    [0.42, { hold: 0 }],
    [0.46, { x: -5, y: 3, z: 3, lift: 1 }],
    [0.6, { lift: -0.6 }],
    [0.74, { lift: 1.1 }],
    [0.84, { lift: 0.8 }],
    [1.06, { lift: -3.4, z: 2 }],
    [1.24, { lift: 1.8, z: 4 }],
    [1.4, { lift: 1.2 }],
    [1.75, { lift: 0.4, z: 3 }],
    [1.93, { lift: 0.9 }],
    [2.08, { lift: -3.6, z: 1.8 }, 'out'],
    [2.45, { lift: 0.8, z: 3 }],
    [2.7, { lift: 0.4 }],
    [3.1, { lift: 0.2, x: -5.5 }],
    [3.5, { lift: 1, x: -12 }],
    [4.05, { lift: 0.3, x: -12 }],
    [4.4, { lift: 0.8, x: -7, y: 3, z: 3 }],
    [4.5, { hold: 0, lift: 1.4 }],
    [4.86, { lift: -0.9, hold: 1, x: 0.8, y: 0, z: -0.5 }],
    [5.15, { lift: 0.25, x: 0, z: 0 }],
  ],
  [ // wrist
    [0.2, { tip: -0.12, roll: 0.1 }],
    [0.5, { tip: 0.05, turn: 0.28, roll: 0.16 }],
    [0.6, { tip: 0.12 }],
    [0.76, { tip: -0.08, turn: 0.2 }],
    [1.06, { tip: 0.24, roll: 0.05, turn: 0.1 }],
    [1.24, { tip: -0.16, roll: 0.12 }],
    [1.6, { tip: -0.02, roll: 0.1 }],
    [1.93, { tip: -0.06 }],
    [2.07, { tip: 0.22, roll: -0.08 }, 'out'],
    [2.4, { tip: -0.06, roll: 0.1, turn: 0.1 }],
    [2.75, { turn: -0.3, roll: -0.15, tip: 0.05 }],
    [3.08, { turn: -0.38, roll: -0.05, tip: 0.1 }],
    [3.52, { turn: 1.6, roll: -0.08, tip: 0.02 }],
    [4.05, { turn: 1.35, roll: 0.08, tip: 0.1 }],
    [4.55, { tip: -0.25, roll: 0.35, turn: 0.2 }],
    [4.88, { tip: 0.12, roll: -0.08, turn: 0.05 }],
    [5.2, { tip: 0, roll: 0, turn: 0 }],
  ],
  [ // fingers
    [0.6, { f3: 0, f2: 0 }],
    [0.72, { f3: 0.25, f2: 0.12 }],
    [0.82, { f3: 0, f2: 0 }],
    [0.94, { f3: 0, f2: 0, f1: 0, f0: 0, f4: 0 }],
    [1.1, { f3: 0.6, f2: 0.35 }],
    [1.17, { f1: 0.5, f0: 0.4, f4: 0.5 }],
    [1.25, { f4: 1, f0: 1, f1: 1, f2: 1, f3: 1 }],
    [1.6, { f0: 0.85, f1: 0.8, f2: 0.85, f3: 0.95 }],
    [1.84, { f0: 1, f1: 1, f2: 1, f3: 1, f4: 1 }],
    [1.93, { f4: 0.9 }],
    [1.98, { f0: 0, f4: 0 }],
    [2.01, { f1: 0 }],
    [2.05, { f2: 0 }],
    [2.1, { f3: 0 }],
  ],
  [ // knife
    [1.13, { gx: 0 }],
    [1.21, { gx: -1.7 }],
    [1.23, { gy: 0 }],
    [1.26, { flip: 0 }],
    [1.34, { flip: 0.12 }, 'in'],
    [1.36, { gx: -3.8 }],
    [1.57, { gy: 15 }, 'out'],
    [1.8, { gx: -2.6 }],
    [1.91, { flip: 4 }, 'even'],
    [1.92, { gx: 0 }],
    [1.92, { gy: 0 }, 'in'],
  ],
  [ // left hand
    [0.5, { lx: -0.6, ly: -0.8 }],
    [1.08, { ly: -2, lx: 0.4 }],
    [1.3, { ly: 0.8, lr: -0.12 }],
    [1.9, { ly: 0.2 }],
    [2.1, { ly: -1.8, lr: 0.05 }],
    [2.6, { ly: -0.6, lx: -0.8 }],
    [4.4, { ly: -0.9, lx: -0.5, lr: 0 }],
    [4.9, { ly: 0.5, lx: 0.2 }],
    [5.3, { ly: 0, lx: 0 }],
  ],
);


// Spun three times between finger and thumb, turned over, and spun once back.
const m9Twirl = layered(5.6,
  [ // arm
    [0.4, { hold: 0 }],
    [0.5, { x: -8, y: 3, z: 3, lift: 0.8 }],
    [0.9, { lift: -0.8 }],
    [1.15, { lift: 0.9 }],
    [1.35, { lift: 0.2 }],
    [1.55, { lift: 0.8 }],
    [1.75, { lift: 0.3 }],
    [2.02, { lift: 1.2 }],
    [2.18, { lift: -1.2, x: -7 }, 'out'],
    [2.5, { lift: 0.3 }],
    [2.95, { x: -7.5, lift: 0.1 }],
    [3.35, { x: -13, lift: 0.8 }],
    [3.9, { x: -12.5, lift: 0.3 }],
    [4.3, { x: -8, lift: -0.4 }],
    [4.62, { hold: 0, lift: 1.2, z: 3, y: 3 }],
    [4.95, { hold: 1, lift: -0.8, x: 0.7, y: 0, z: -0.4 }],
    [5.25, { lift: 0.2, x: 0, z: 0 }],
  ],
  [ // wrist
    [0.3, { tip: -0.15 }],
    [0.55, { turn: 0.95, roll: 0.05, tip: 0.02 }],
    [0.92, { turn: 1.05, roll: -0.12, tip: 0.1 }],
    [1.12, { roll: 0.14, tip: -0.06 }],
    [1.35, { roll: 0.02, tip: 0.05 }],
    [1.6, { roll: 0.12, tip: -0.03 }],
    [1.9, { turn: 0.95, roll: 0, tip: 0.02 }],
    [2.2, { turn: 0.1, roll: -0.35, tip: 0.12 }],
    [2.45, { roll: -0.2, tip: -0.05 }],
    [2.95, { turn: 0.2, roll: -0.12, tip: 0.02 }],
    [3.35, { turn: 1.6, roll: -0.05, tip: 0.1 }],
    [3.9, { turn: 1.4, roll: -0.16, tip: -0.02 }],
    [4.25, { turn: 0.95, roll: -0.1, tip: 0.08 }],
    [4.6, { turn: 0.6, roll: 0.2, tip: -0.12 }],
    [4.95, { turn: 0, roll: -0.08, tip: 0.12 }],
    [5.3, { roll: 0, tip: 0 }],
  ],
  [ // fingers
    [0.18, { f3: 0, f2: 0 }],
    [0.22, { f1: 0, f0: 0, f4: 0 }],
    [0.36, { f3: 1, f4: 1 }],
    [0.4, { f2: 0.95 }],
    [0.43, { f1: 0.9 }],
    [0.46, { f0: 0.9 }],
    [0.9, { f0: 0.92, f1: 0.95, f2: 1 }],
    [1.3, { f3: 0.92, f2: 0.95, f1: 1 }],
    [1.7, { f3: 1, f2: 1, f1: 0.92, f0: 0.95 }],
    [2.06, WIDE],
    [2.13, { f0: 0, f4: 0.3 }],
    [2.16, { f1: 0, f4: 0 }],
    [2.2, { f2: 0 }],
    [2.25, { f3: 0 }],
    [3.92, FIST],
    [4.06, { f3: 1, f4: 1 }],
    [4.1, { f2: 0.95 }],
    [4.13, { f1: 0.9 }],
    [4.15, { f0: 0.9 }],
    [4.64, WIDE],
    [4.71, { f0: 0, f4: 0.3 }],
    [4.74, { f1: 0, f4: 0 }],
    [4.78, { f2: 0 }],
    [4.83, { f3: 0 }],
  ],
  [ // knife
    [0.32, { gx: 0, gz: 0 }],
    [0.3, { gy: 0 }],
    [0.42, { gy: 1.8, kw: 0 }],
    [0.54, { gx: -3.15, gz: 0.4 }],
    [0.66, { gy: 1.2, kw: -1.3 }],
    [0.6, { flip: 0 }],
    [0.92, { flip: -0.2 }],
    [1.12, { flip: 0.5 }, 'in'],
    [1.7, { flip: 4.6 }, 'even'],
    [2.02, { flip: 6 }, 'out'],
    [1.96, TIPS],
    [2.03, { gy: 2 }],
    [2.08, { kw: 0 }],
    [2.14, PALM],
    [4.0, { gx: 0, gz: 0 }],
    [3.98, { gy: 0 }],
    [4.08, { gy: 1.8, kw: 0 }],
    [4.18, { gx: -4.1, gz: 0.4 }],
    [4.27, { gy: 1.2, kw: -1.45 }],
    [4.2, { flip: 6 }],
    [4.32, { flip: 6.12 }],
    [4.59, { flip: 4 }],
    [4.54, { ...TIPS, gx: -4, kw: -1.45 }],
    [4.6, { gy: 2.2 }],
    [4.67, { kw: 0 }],
    [4.72, PALM],
  ],
  [ // left hand
    [0.55, { lx: -3, ly: -1.4 }],
    [1.1, { lr: -0.08, ly: -0.4 }],
    [2.05, { ly: -0.8, lr: 0, lx: -3 }],
    [2.25, { ly: -1.5 }],
    [3.4, { lx: -2.6, ly: -0.8, lr: 0.08 }],
    [4.45, { lx: -2.8, ly: -1.4 }],
    [5, { lx: 0.2, ly: 0.5, lr: 0 }],
    [5.4, { lx: 0, ly: 0 }],
  ],
);

// The bayonet: rolled over the open hand on the way up, and caught by the handle.
const bayonetDraw = layered(1.15,
  [ // arm
    [0, { x: -3, y: 2, lift: -13, z: 0, hold: 0 }],
    [0.3, { lift: 0.4, z: 3, hold: 0 }],
    [0.52, { lift: 1.4, x: -6 }],
    [0.68, { lift: -1.6, x: -4, z: 1 }, 'out'],
    [0.56, { hold: 0 }],
    [0.84, { hold: 1, x: 0.5, y: 0 }],
    [0.92, { lift: 0.4, z: 0 }],
    [1.15, { lift: 0, x: 0 }],
  ],
  [ // wrist
    [0, { turn: 0.9, tip: 0.5, roll: -0.4 }],
    [0.32, { turn: 1, tip: -0.1, roll: 0.15 }],
    [0.55, { turn: 0.7, tip: -0.05, roll: 0 }],
    [0.68, { tip: 0.16, roll: -0.12, turn: 0.35 }, 'out'],
    [0.88, { turn: -0.04, tip: -0.06, roll: 0.07 }],
    [1.12, { turn: 0, tip: 0, roll: 0 }],
  ],
  [ // fingers
    [0, WIDE],
    [0.3, { f0: 0.95, f1: 1, f2: 0.95 }],
    [0.55, WIDE],
    [0.62, { f0: 0, f4: 0.3 }],
    [0.65, { f1: 0, f4: 0 }],
    [0.68, { f2: 0 }],
    [0.73, { f3: 0 }],
  ],
  [ // knife
    [0, { ...TIPS, flip: -3.1 }],
    [0.5, { flip: -0.12 }, 'even'],
    [0.6, { flip: 0 }, 'out'],
    [0.3, { gy: 1.2 }],
    [0.44, { gy: 5 }, 'out'],
    [0.61, { gy: 0 }, 'in'],
    [0.5, { gx: -3.15, gz: 0.4, kw: -1.3 }],
    [0.57, { kw: 0 }],
    [0.63, { gx: 0, gz: 0 }, 'hit'],
  ],
  [ // left hand
    [0, { ly: -9, lx: -1 }],
    [0.45, { ly: -0.4, lx: -2.4 }],
    [0.68, { ly: -0.7, lx: 0.3, lr: 0.05 }],
    [1.1, { ly: 0, lx: 0, lr: 0 }],
  ],
);

// Looked over slowly, both sides, and then the point tried on a fingertip.
const bayonetLook = layered(5.6,
  [ // arm
    [0.45, { hold: 0 }],
    [0.55, { x: -6, y: 3, z: 3, lift: 0.6 }],
    [1.4, { lift: 0.1, x: -6.5 }],
    [1.9, { x: -13, lift: 0.9 }],
    [2.45, { x: -12.5, lift: 0.4 }],
    [2.95, { x: -0.5, lift: 3, z: 1 }],
    [3.12, { x: -1.4, lift: 2.6 }],
    [3.3, { x: -0.4, lift: 3 }],
    [3.45, { x: -1.4, lift: 2.6 }],
    [3.9, { x: -6.5, lift: 0.4, z: 3 }],
    [4.55, { hold: 0, lift: 0.9, y: 3 }],
    [4.95, { hold: 1, lift: -0.6, x: 0.5, y: 0, z: -0.3 }],
    [5.25, { lift: 0.15, x: 0, z: 0 }],
  ],
  [ // wrist
    [0.25, { tip: -0.14 }],
    [0.55, { roll: -0.3, turn: -0.3, tip: 0.06 }],
    [1.35, { roll: -0.22, turn: 0.4, tip: 0 }],
    [1.6, { tip: -0.05 }],
    [1.95, { turn: 1.6, roll: -0.1, tip: 0.12 }],
    [2.45, { turn: 1.42, roll: -0.2, tip: 0.02 }],
    [2.95, { turn: -0.35, roll: 0.62, tip: 0.05 }],
    [3.12, { roll: 0.68 }],
    [3.3, { roll: 0.6 }],
    [3.45, { roll: 0.66, turn: -0.35, tip: 0.05 }],
    [3.9, { roll: 0.1, turn: 0.15, tip: -0.05 }],
    [4.5, { roll: 0.25, turn: 0.05, tip: -0.15 }],
    [4.95, { roll: -0.06, turn: 0, tip: 0.1 }],
    [5.3, { roll: 0, tip: 0 }],
  ],
  [ // fingers
    [3.72, FIST],
    [3.86, { f3: 0.9, f4: 1 }],
    [3.9, { f2: 0.8 }],
    [3.94, { f1: 0.7, f0: 0.6 }],
    [4.36, { f0: 0.6, f1: 0.7, f2: 0.8, f3: 0.9, f4: 1 }],
    [4.44, { f0: 0 }],
    [4.48, { f1: 0, f4: 0 }],
    [4.53, { f2: 0 }],
    [4.58, { f3: 0 }],
  ],
  [ // knife
    [3.76, { gx: 0, gy: 0 }],
    [3.86, { kw: 0 }],
    [3.92, { gx: -1.3, gy: 1.9 }],
    [4.1, { kw: -1.35 }],
    [4.22, { kw: -1.15 }],
    [4.34, { gx: -1.3 }],
    [4.36, { gy: 1.9 }],
    [4.39, { kw: 0 }],
    [4.46, { gx: 0, gy: 0 }],
  ],
  [ // left hand
    [0.6, { lx: -0.8, ly: -0.8 }],
    [2.4, { lx: -1.5, ly: -0.6, lz: 0, lr: 0 }],
    [2.95, { lx: -4, ly: 2.4, lz: 7.4, lr: 0.05 }],
    [3.12, { lx: -3, ly: 3 }],
    [3.24, { lx: -3.9, ly: 2.5 }, 'out'],
    [3.34, { lx: -3.8, ly: 2.5 }],
    [3.45, { lx: -3, ly: 3 }],
    [3.56, { lx: -5, ly: 1.4, lr: 0.14, lz: 6 }, 'out'],
    [4.05, { lx: -1, ly: -1, lr: 0, lz: 0 }],
    [4.95, { lx: 0.1, ly: 0.4 }],
    [5.4, { lx: 0, ly: 0 }],
  ],
);

// Turned over into a reverse grip, shown along its length, and turned back.
const bayonetReverse = layered(5.2,
  [ // arm
    [0.42, { hold: 0 }],
    [0.45, { x: -6, y: 3, z: 3, lift: 1 }],
    [0.68, { lift: -1.8 }],
    [0.84, { lift: 2.4 }],
    [1.02, { lift: 3 }],
    [1.16, { lift: 1.8, x: -7 }, 'out'],
    [1.5, { lift: 4.6, x: -15 }],
    [2.0, { lift: 4 }],
    [2.55, { lift: 4.5, x: -13 }],
    [2.86, { lift: 1.2, x: -7 }],
    [3.02, { lift: 2.6 }],
    [3.18, { lift: 2 }],
    [3.32, { lift: -1.2, x: -6 }, 'out'],
    [3.65, { lift: 0.6 }],
    [4.1, { lift: 0.2, hold: 0, z: 3, y: 3 }],
    [4.55, { hold: 1, lift: -0.6, x: 0.6, y: 0, z: -0.3 }],
    [4.85, { lift: 0.15, x: 0, z: 0 }],
  ],
  [ // wrist
    [0.25, { tip: -0.12 }],
    [0.5, { turn: 0.5, tip: 0.05 }],
    [0.7, { tip: 0.22, turn: 0.8 }],
    [0.86, { tip: -0.12 }],
    [1.02, { tip: 0, turn: 0.7, roll: 0 }],
    [1.55, { roll: -1.35, turn: -0.1, tip: 0.2 }],
    [1.95, { roll: -1.25, turn: -0.3, tip: 0.26 }],
    [2.2, { turn: -0.25, tip: 0.22 }],
    [2.55, { roll: -1.38, turn: 0.5, tip: 0.3 }],
    [2.86, { roll: -0.3, turn: 0.8, tip: 0.2 }],
    [3.02, { tip: -0.1, roll: 0.05 }],
    [3.18, { turn: 0.6, roll: -0.05, tip: 0 }],
    [3.34, { tip: 0.18, turn: 0.2, roll: -0.25 }, 'out'],
    [3.7, { tip: -0.04, turn: -0.2, roll: -0.15 }],
    [4.15, { turn: 0, tip: -0.14, roll: 0.15 }],
    [4.55, { tip: 0.1, roll: -0.06 }],
    [4.9, { tip: 0, roll: 0 }],
  ],
  [ // fingers
    [0.6, FIST],
    [0.74, { f3: 1, f4: 1 }],
    [0.77, { f2: 0.95 }],
    [0.8, { f0: 0.95, f1: 1 }],
    [1.07, WIDE],
    [1.13, { f3: 0, f4: 0.4 }],
    [1.16, { f2: 0 }],
    [1.19, { f1: 0, f4: 0 }],
    [1.23, { f0: 0 }],
    [2.76, FIST],
    [2.9, { f0: 0.9, f4: 1 }],
    [2.93, { f1: 0.9 }],
    [2.96, { f2: 0.95, f3: 1 }],
    [3.21, WIDE],
    [3.28, { f0: 0, f4: 0.3 }],
    [3.31, { f1: 0, f4: 0 }],
    [3.35, { f2: 0 }],
    [3.4, { f3: 0 }],
  ],
  [ // knife
    [0, { at: -4.5 }],
    [5.2, { at: -4.5 }],
    [0.68, { gx: 0, gy: 0, gz: 0 }],
    [0.76, { kw: 0 }],
    [0.8, { gx: -3.6, gz: 0, gy: 1.8 }],
    [0.86, { flip: 0 }],
    [0.87, { kw: -1.3 }],
    [0.93, { gy: 3.4 }, 'out'],
    [1.05, { gy: 0.6 }, 'in'],
    [1.02, { gx: -3.6, gz: 0, kw: -1.3, kp: 0 }],
    [1.06, { flip: 1 }, 'even'],
    [1.12, { kw: 0 }],
    [1.16, REVERSED],
    [2.8, REVERSED],
    [2.9, { kw: 0 }],
    [2.94, { gx: -4.8, gz: 0 }],
    [3.02, { kw: -1.55, gy: 0.6, flip: 1, kp: 0 }],
    [3.11, { gy: 3.4 }, 'out'],
    [3.21, { gy: 1.6 }, 'in'],
    [3.19, { gx: -4.3, gz: 0, kw: -1.45 }],
    [3.22, { flip: 2 }, 'even'],
    [3.27, { kw: 0 }],
    [3.3, PALM],
  ],
  [ // left hand
    [0.7, { lx: -0.6, ly: -1.4 }],
    [0.95, { ly: 0 }],
    [1.6, { lx: -2, ly: -1.6, lr: 0.1 }],
    [2.7, { lx: -1.6, ly: -1.8 }],
    [3.05, { ly: -0.2, lr: 0 }],
    [3.32, { ly: -1.4, lx: -0.8 }],
    [4.55, { ly: 0.4, lx: 0.1 }],
    [5, { ly: 0, lx: 0 }],
  ],
);

// The paracord knife: tossed across from the left hand, and snatched.
const paracordDraw = layered(1.3,
  [ // arm
    [0, { x: 0, y: 2, lift: -12, z: 2, hold: 0 }],
    [0.36, { lift: 0.6, x: -5 }],
    [0.6, { lift: 1.2, x: -8, hold: 0 }],
    [0.72, { x: -2.5, lift: -0.4, z: 1 }, 'out'],
    [0.98, { hold: 1, lift: 0.5, x: 0.6, y: 0, z: 0 }],
    [1.15, { lift: -0.15, x: -0.1 }],
    [1.3, { lift: 0, x: 0 }],
  ],
  [ // wrist
    [0, { turn: 0.5, tip: 0.3, roll: -0.3 }],
    [0.4, { turn: 1, tip: 0, roll: 0.15 }],
    [0.62, { turn: 0.85, tip: -0.1, roll: 0.25 }],
    [0.76, { turn: 0.2, tip: 0.12, roll: -0.3 }, 'out'],
    [1.0, { turn: -0.05, tip: -0.08, roll: 0.1 }],
    [1.25, { turn: 0, tip: 0, roll: 0 }],
  ],
  [ // fingers
    [0, { f0: 0.6, f1: 0.6, f2: 0.6, f3: 0.6, f4: 0.7 }],
    [0.4, { f4: 1, f0: 0.95 }],
    [0.44, { f1: 1 }],
    [0.48, { f2: 1, f3: 1 }],
    [0.63, WIDE],
    [0.7, { f0: 0, f4: 0.3 }],
    [0.73, { f1: 0, f4: 0 }],
    [0.77, { f2: 0 }],
    [0.83, { f3: 0 }],
  ],
  [ // knife
    [0, { gx: -9.8, gy: -6, gz: -17, kw: -1.2, flip: -3.6 }],
    [0.1, { gx: -9.8, gy: -6, gz: -17 }],
    [0.38, { gy: 6 }, 'out'],
    [0.63, { gy: 1.6 }, 'in'],
    [0.12, { flip: -3.6 }],
    [0.64, { flip: 0 }, 'even'],
    [0.3, { gx: -7 }, 'even'],
    [0.6, { gx: -3.3 }, 'even'],
    [0.6, { gz: 0.4, kw: -1.2 }, 'even'],
    [0.66, { kw: 0 }],
    [0.68, { gy: 0 }],
    [0.71, { gx: 0, gz: 0 }],
  ],
  [ // left hand
    [0, { ly: -9, lx: -2, lr: -0.25 }],
    [0.12, { ly: -4 }],
    [0.3, { ly: 1.6, lx: -1, lr: 0.15 }],
    [0.62, { ly: -0.8, lx: -2.4, lr: 0.05 }],
    [0.8, { ly: -1 }],
    [1.2, { ly: 0, lx: 0, lr: 0 }],
  ],
);

// Flipped off the fingertips: once, twice, and then a big one, snatched back.
const paracordFlips = layered(5.3,
  [ // arm
    [0.36, { hold: 0 }],
    [0.45, { x: -8, y: 3, z: 3, lift: 0.8 }],
    [0.74, { lift: -1 }],
    [0.86, { lift: 1 }],
    [1.12, { lift: 0.5 }],
    [1.24, { lift: -1.2 }, 'out'],
    [1.36, { lift: 1.1 }],
    [1.62, { lift: 0.5 }],
    [1.78, { lift: -2.6, x: -8 }, 'out'],
    [1.96, { lift: 1.6 }],
    [2.3, { lift: 0.6 }],
    [2.54, { lift: 1.4 }],
    [2.68, { lift: -1.6, x: -6.5 }, 'out'],
    [3.0, { lift: 0.5 }],
    [3.45, { x: -12, lift: 0.7 }],
    [4.05, { x: -12, lift: 0.1 }],
    [4.4, { hold: 0, lift: 1, y: 3, z: 3, x: -7 }],
    [4.74, { hold: 1, lift: -0.7, x: 0.9, y: 0, z: -0.3 }],
    [5.0, { lift: 0.25, x: -0.1, z: 0 }],
    [5.3, { lift: 0, x: 0 }],
  ],
  [ // wrist
    [0.25, { tip: -0.15 }],
    [0.5, { turn: 0.95, roll: 0.1, tip: 0 }],
    [0.74, { tip: 0.16, roll: 0 }],
    [0.88, { tip: -0.1, roll: 0.14 }],
    [1.12, { tip: -0.02 }],
    [1.24, { tip: 0.14, roll: 0 }, 'out'],
    [1.38, { tip: -0.1, roll: 0.16 }],
    [1.62, { tip: 0 }],
    [1.78, { tip: 0.26, roll: -0.05, turn: 1 }, 'out'],
    [1.97, { tip: -0.16, roll: 0.2 }],
    [2.5, { tip: -0.05, roll: 0.12, turn: 0.9 }],
    [2.7, { tip: 0.14, roll: -0.25, turn: 0.1 }, 'out'],
    [3.0, { tip: -0.05, roll: -0.05, turn: 0.05 }],
    [3.45, { turn: 1.65, roll: 0.1, tip: 0.05 }],
    [3.75, { roll: -0.2 }],
    [4.05, { roll: 0.05, turn: 1.4 }],
    [4.42, { turn: 0.2, roll: 0.4, tip: -0.15 }],
    [4.76, { turn: 0, roll: -0.1, tip: 0.12 }],
    [5.05, { roll: 0.02, tip: 0 }],
  ],
  [ // fingers
    [0.16, { f3: 0, f2: 0 }],
    [0.2, { f1: 0, f0: 0, f4: 0 }],
    [0.32, { f3: 1, f4: 1 }],
    [0.36, { f2: 0.95 }],
    [0.4, { f1: 0.9, f0: 0.9 }],
    [0.92, { f0: 1, f1: 1, f2: 1, f3: 1 }],
    [1.16, { ...WIDE, f3: 0.92 }],
    [1.42, { f0: 1, f1: 1, f2: 1, f3: 1 }],
    [1.68, { ...WIDE, f3: 0.92 }],
    [2.0, { f0: 1, f1: 1, f2: 1, f3: 1 }],
    [2.52, WIDE],
    [2.6, { f0: 0, f4: 0.3 }],
    [2.63, { f1: 0, f4: 0 }],
    [2.67, { f2: 0 }],
    [2.72, { f3: 0 }],
  ],
  [ // knife
    [0.28, { gx: 0, gz: 0 }],
    [0.32, { gy: 0, kw: 0 }],
    [0.48, { gx: -3.15, gz: 0.4 }],
    [0.56, { kw: -1.3, gy: 1.2 }],
    [0.6, { flip: 0 }],
    [0.76, { flip: 0.12 }],
    [0.84, { gy: 1.2, flip: 0 }],
    [0.98, { gy: 7 }, 'out'],
    [1.12, { gy: 1.2 }, 'in'],
    [1.12, { flip: -2 }, 'even'],
    [1.33, { gy: 1.2, flip: -2 }],
    [1.48, { gy: 8 }, 'out'],
    [1.63, { gy: 1.2 }, 'in'],
    [1.63, { flip: -4 }, 'even'],
    [1.78, { flip: -3.85 }, 'out'],
    [1.94, { gy: 1.2, flip: -4 }],
    [2.24, { gy: 13.5 }, 'out'],
    [2.52, { gy: 1.8 }, 'in'],
    [2.51, { flip: -8 }, 'even'],
    [2.48, { gx: -3.15, gz: 0.4, kw: -1.3 }],
    [2.58, { kw: 0 }],
    [2.61, PALM],
  ],
  [ // left hand
    [0.5, { lx: -3, ly: -1.4 }],
    [0.88, { ly: -0.7, lr: -0.05 }],
    [1.2, { ly: -1.2 }],
    [1.4, { ly: -0.7 }],
    [1.78, { ly: -1.8, lr: 0.05 }],
    [2.05, { ly: 0.2, lr: -0.1 }],
    [2.68, { ly: -1.6, lr: 0, lx: -3 }],
    [3.5, { lx: -2.4, ly: -0.6 }],
    [4.8, { lx: 0.3, ly: 0.5 }],
    [5.2, { lx: 0, ly: 0 }],
  ],
);

// Left to swing from two fingers, flicked round, and rolled along the fingers.
const paracordRoll = layered(5.6,
  [ // arm
    [0.4, { hold: 0 }],
    [0.5, { x: -8, y: 3, z: 3, lift: 1.4 }],
    [0.95, { lift: 3.2, x: -8.5 }],
    [1.3, { x: -7.6 }],
    [1.65, { x: -8.8, lift: 2.8 }],
    [2.0, { x: -8, lift: 2.4 }],
    [2.2, { lift: 0.8 }],
    [2.4, { lift: 2.6 }],
    [2.72, { lift: 1.4 }],
    [2.88, { lift: -0.8 }, 'out'],
    [3.2, { lift: 0.8, x: -7 }],
    [3.6, { lift: 0.3 }],
    [4.0, { lift: 0.8 }],
    [4.35, { lift: 0.2, x: -7 }],
    [4.65, { hold: 0, lift: 1, z: 3, y: 3 }],
    [5.0, { hold: 1, lift: -0.7, x: 0.8, y: 0, z: -0.3 }],
    [5.3, { lift: 0.2, x: -0.1, z: 0 }],
    [5.6, { lift: 0, x: 0 }],
  ],
  [ // wrist
    [0.25, { tip: -0.12 }],
    [0.55, { turn: 0.95, roll: 0.05, tip: 0 }],
    [0.95, { roll: 0.16 }],
    [1.3, { roll: -0.1, tip: -0.05 }],
    [1.65, { roll: 0.12 }],
    [2.0, { roll: 0, tip: 0 }],
    [2.2, { tip: 0.2, roll: -0.12 }],
    [2.4, { tip: -0.14, roll: 0.16 }],
    [2.75, { tip: 0, roll: 0.05, turn: 0.9 }],
    [2.92, { tip: 0.14, roll: -0.2, turn: 0.35 }, 'out'],
    [3.3, { tip: -0.05, roll: -0.08, turn: 0.2 }],
    [3.7, { roll: -0.18, turn: 0.35 }],
    [4.1, { roll: -0.02, turn: 0.15 }],
    [4.65, { roll: 0.35, tip: -0.14, turn: 0.1 }],
    [5.02, { roll: -0.08, tip: 0.12, turn: 0 }],
    [5.35, { roll: 0.02, tip: 0 }],
  ],
  [ // fingers
    [0.18, { f3: 0, f2: 0 }],
    [0.22, { f1: 0, f0: 0, f4: 0 }],
    [0.36, { f3: 1, f4: 1 }],
    [0.4, { f2: 0.95 }],
    [0.44, { f1: 0.9, f0: 0.9 }],
    [1.3, { f3: 0.9, f2: 1 }],
    [1.8, { f3: 1, f2: 0.95 }],
    [2.45, { f0: 0.95, f1: 1, f2: 1 }],
    [2.74, WIDE],
    // Loosely round the handle, rippling as it rolls.
    [2.84, { f0: 0.55, f4: 0.9 }],
    [2.87, { f1: 0.6 }],
    [2.9, { f2: 0.7 }],
    [2.95, { f3: 0.8 }],
    [3.15, { f0: 0.8, f3: 0.6 }],
    [3.35, { f0: 0.55, f1: 0.85, f3: 0.8 }],
    [3.55, { f1: 0.6, f2: 0.95, f0: 0.75 }],
    [3.75, { f2: 0.7, f3: 1, f0: 0.55 }],
    [3.95, { f3: 0.75, f1: 0.8, f0: 0.75 }],
    [4.15, { f0: 0.6, f1: 0.6, f2: 0.7, f3: 0.8, f4: 0.9 }],
    [4.3, { f0: 0 }],
    [4.34, { f1: 0, f4: 0 }],
    [4.38, { f2: 0 }],
    [4.43, { f3: 0 }],
  ],
  [ // knife
    [0.32, { gx: 0, gz: 0 }],
    [0.36, { gy: 0, kw: 0 }],
    [0.52, { gx: -4.1, gz: 0.4 }],
    [0.6, { gy: 1.2, kw: -1.3 }],
    // Falls, and swings out.
    [0.58, { flip: 0 }],
    [0.82, { flip: 0.75 }, 'in'],
    [1.02, { flip: 1.24 }, 'out'],
    [1.38, { flip: 0.78 }],
    [1.74, { flip: 1.1 }],
    [2.06, { flip: 0.88 }],
    [2.22, { flip: 0.78 }],
    [2.42, { flip: 1.6 }, 'in'],
    [2.68, { flip: 3.45 }, 'even'],
    [2.82, { flip: 4 }, 'out'],
    [2.72, { ...TIPS, gx: -4.1, kw: -1.5 }],
    [2.84, { kw: 0, gx: -1.4, gy: 0, gz: 0 }],
    [3.0, { kw: 0 }],
    [3.5, { kw: 3.4 }],
    [3.66, { kw: 3.4 }],
    [4.18, { kw: 6.283 }],
    [4.1801, { kw: 0 }],
    [4.16, { gx: -1.4 }],
    [4.3, { gx: 0 }],
  ],
  [ // left hand
    [0.55, { lx: -3.2, ly: -1.4 }],
    [1.3, { lr: -0.08 }],
    [2.2, { ly: -1.8, lr: 0.04 }],
    [2.45, { ly: 0.3 }],
    [2.9, { ly: -1.4, lr: 0, lx: -3 }],
    [4.2, { lx: -1, ly: -0.8 }],
    [5.02, { lx: 0.2, ly: 0.5 }],
    [5.45, { lx: 0, ly: 0 }],
  ],
);

export const bayonet = { draw: bayonetDraw, inspects: [bayonetLook, bayonetReverse] };
export const m9 = { draw: m9Draw, inspects: [m9Throw, m9Twirl] };
export const paracord = { draw: paracordDraw, inspects: [paracordFlips, paracordRoll] };
