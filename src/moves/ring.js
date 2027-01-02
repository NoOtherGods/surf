// How the karambit moves. The index finger is through its ring all the time: the
// others open, the knife turns round the index and is slapped back into the fist.
//
// Here hook slides the ring along the index, from where it sits in the fist (0)
// to where it turns freely (1), and past the fingertip from about 3.5 on. spin
// is counted from the fist: at -0.5 the handle points out of the palm, at -1 to
// the thumb's side and at -1.5 over the back of the hand.
import { REST, clip, pack, sample } from './rig.js';

/**
 * An animation in layers. The arm, the fingers, the knife and the free hand each
 * have their own keyframes, so that one may lead and another follow. A key here
 * says only what changes since the key before it. While the knife spins on the
 * finger the hand is made to circle against its weight.
 */
function layers(length, { arm, fingers, knife, left }) {
  const parts = [arm, fingers, knife, left].map((keys) => {
    let pose = {};
    return clip(keys.map(([t, change, how]) => [t, (pose = { ...pose, ...change }), how]));
  });
  // Every layer's own keys, and steps in between: close ones while the ring is out.
  const times = parts.flatMap((part) => part.times).filter((t) => t < length);
  for (let t = 0; t < length - 0.02; t += sample(parts[2], Math.min(t, parts[2].length)).hook > 0.01 ? 0.025 : 0.1) times.push(t);
  const keys = [];
  for (const t of [...times.sort((a, b) => a - b), length]) {
    if (keys.length && t - keys.at(-1)[0] < 0.008) continue;
    const pose = { ...REST };
    for (const part of parts) {
      const more = sample(part, Math.min(t, part.length));
      for (const k in REST) pose[k] += more[k] - REST[k];
    }
    keys.push([t, pose]);
  }
  keys.forEach(([, pose], i) => {
    // Nothing pulls in the fist, nor while the knife is in the air.
    const on = Math.max(0, Math.min(1, pose.hook, (4 - pose.hook) / 2));
    if (!on || i === keys.length - 1) return;
    const [before, after] = [keys[Math.max(0, i - 1)], keys[i + 1]];
    const speed = (after[1].spin - before[1].spin) / (after[0] - before[0]);
    const pull = on ** 3 * Math.min(1, Math.abs(speed) / 6);
    const a = pose.spin * Math.PI;
    const lead = a + 0.5 * Math.sign(speed);
    pose.x -= 0.6 * pull * Math.cos(a);
    pose.lift -= 0.45 * pull * Math.sin(a);
    pose.tip -= 0.07 * pull * Math.sin(lead);
    pose.turn += 0.07 * pull * Math.cos(lead);
  });
  return pack(clip(keys));
}

const FIST = { point: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0 };
const IN = { hook: 0, kp: 0, kw: 0 };
// Fingers while the ring turns: the index straight, the rest clear of the handle.
const TUCK = { point: 1, f0: 0, f1: 0, f2: 0.3, f3: 0.4, f4: 0.7 };
const OUT = { hook: 1, kp: -0.07, kw: 0 };

/**
 * The way out of the fist, as a share of the time, then the fingers and the
 * knife. Worked out so that nothing cuts through the glove: the fingers open,
 * the handle swings out of the palm and the index straightens under it.
 */
const WAY = [
  [0, FIST, { ...IN, spin: 0 }],
  [0.18, { point: 0, f0: 0.4, f1: 0.73, f2: 0.6, f3: 0.54, f4: 0.68 }, { hook: -0.01, kp: 0.07, kw: -0.18, spin: -0.06 }],
  [0.36, { point: 0.18, f0: 0.65, f1: 1, f2: 0.87, f3: 0.9, f4: 0.99 }, { hook: 0.2, kp: 0.05, kw: -0.26, spin: -0.24 }],
  [0.55, { point: 0.6, f0: 0.47, f1: 0.88, f2: 0.85, f3: 0.92, f4: 0.99 }, { hook: 0.61, kp: 0.01, kw: -0.04, spin: -0.42 }],
  [0.77, { point: 0.94, f0: 0.2, f1: 0.62, f2: 0.63, f3: 0.7, f4: 0.89 }, { hook: 0.97, kp: -0.01, kw: 0.01, spin: -0.59 }],
  [1, TUCK, { ...OUT, spin: -0.75 }],
];
/** Out of the fist from spin n, in d seconds from t. */
const open = (t, d, n = 0) => ({
  fingers: WAY.map(([u, fingers]) => [t + u * d, fingers]),
  knife: WAY.map(([u, , knife]) => [t + u * d, { ...knife, spin: n + knife.spin }]),
});
/** Back into it, up to spin n, with a slap. The fingers close one after another. */
const close = (t, d, n = 0) => ({
  fingers: [
    ...WAY.slice(1).reverse().map(([u, fingers]) => [t + (1 - u) * d, fingers]),
    [t + d, { ...FIST, f2: 0.12, f3: 0.3, f4: 0.4 }, 'hit'],
    [t + d + 0.06, { f2: 0, f3: 0.12, f4: 0.2 }],
    [t + d + 0.14, { f3: 0, f4: 0 }],
  ],
  knife: WAY.slice().reverse().map(([u, , knife]) => [t + (1 - u) * d, { ...knife, spin: n + knife.spin }, u ? undefined : 'hit']),
});

// The palm to the eye: ring on top, the blade out below the little finger.
const PALM = { tip: -0.25, turn: 2.08, roll: -0.2 };
const AWAY = { lx: -4, ly: -9, lz: 4 }; // the free hand, out of the blade's way

/** Up from below, turning on the finger, and into the fist. */
const draw = (() => {
  const shut = close(0.68, 0.36);
  return layers(1.36, {
    arm: [
      [0, { x: 3, lift: -17, z: -2, tip: -0.7, turn: 0.35, roll: -0.35 }],
      [0.36, { x: 0.3, lift: 1.4, z: -4, tip: 0.1, turn: 0.05, roll: 0.06 }],
      [0.62, { lift: 1.9, z: -4, tip: 0.16, turn: 0, roll: 0.05 }],
      [0.84, { lift: 2.3, z: -2.5, tip: 0.2, turn: -0.12, roll: 0 }],
      [1.04, { x: 0.5, lift: -0.4, z: 0.2, tip: -0.1, turn: 0.1, roll: -0.1 }],
      [1.16, { x: 0.1, lift: -0.55, z: 0.2, tip: -0.07, turn: 0.04, roll: -0.05 }],
      [1.36, { x: 0, lift: 0, z: 0, tip: 0, turn: 0, roll: 0 }],
    ],
    fingers: [[0, TUCK], ...shut.fingers],
    knife: [[0, { ...OUT, spin: -4.3 }], ...shut.knife],
    left: [[0, { lx: -3, ly: -10, lz: 2 }], [0.45, { ly: -7 }], [1.1, { lx: 0, ly: 0.3, lz: 0 }], [1.36, { ly: 0 }]],
  });
})();

/** The one from the game: palm and blade shown, the back of the hand, then fast turns on the finger. */
const look = (() => {
  const out = open(2.62, 0.36);
  const shut = close(4.3, 0.36, -6);
  return layers(5.1, {
    arm: [
      [0, {}],
      [0.14, { lift: -0.7, turn: -0.12, tip: -0.05 }],
      [0.6, { x: -1, lift: 6.4, ...PALM, turn: 2.2 }],
      [0.8, { x: -1, lift: 6, ...PALM }],
      [1.1, { x: -0.8, lift: 6.1, ...PALM, roll: -0.16 }],
      // The flat catches the light as the wrist rolls.
      [1.6, { x: 0.5, lift: 6.3, tip: -0.6, turn: 1.95, roll: 0.42 }],
      [1.95, { lift: 6.4, tip: -0.63, turn: 1.97, roll: 0.46 }],
      [2.4, { x: -0.6, lift: 4.2, tip: 0.3, turn: 0.1, roll: 0.1 }],
      [2.62, { x: -0.5, lift: 3.8, tip: 0.26, turn: 0.04, roll: 0.08 }],
      [2.9, { x: -0.8, lift: 4, z: -4, tip: 0.12, turn: 0.1, roll: 0.05 }],
      [3.5, { x: -0.9, lift: 4.4, z: -6, tip: 0.2, turn: 0.02, roll: 0.05 }],
      [4.05, { x: -0.7, lift: 4, z: -5, tip: 0.16, turn: 0.1, roll: 0.1 }],
      [4.3, { x: -0.8, lift: 4.3, z: -4, tip: 0.24, turn: 0.18, roll: 0.12 }],
      [4.5, { x: -0.4, lift: 3.6, z: -2, tip: 0.2, turn: -0.12, roll: 0 }],
      [4.66, { x: 0.4, lift: 0.2, z: 0, tip: -0.08, turn: 0.1, roll: -0.1 }],
      [4.8, { x: 0.1, lift: -0.4, tip: -0.06, turn: 0.04, roll: -0.05 }],
      [5.1, { x: 0, lift: 0, tip: 0, turn: 0, roll: 0 }],
    ],
    fingers: [
      [0, FIST],
      // They let go a little and grip again, one after another.
      [0.7, FIST],
      [0.95, { f1: 0.14 }],
      [1.08, { f1: 0.06, f2: 0.12 }],
      [1.2, { f1: 0, f2: 0.05, f3: 0.12, f4: 0.1 }],
      [1.36, { f2: 0, f3: 0, f4: 0 }],
      ...out.fingers,
      ...shut.fingers,
    ],
    knife: [
      [0, { ...IN, spin: 0 }],
      ...out.knife,
      [4, { spin: -6.55 }],
      // It swings on past, hangs for a moment and falls back.
      [4.2, { spin: -6.92 }],
      ...shut.knife.slice(1),
    ],
    left: [[0, {}], [0.45, { ...AWAY }], [4.4, { ...AWAY }], [4.95, { lx: 0, ly: 0, lz: 0 }]],
  });
})();

/** Turned one way and the other, up onto an upright finger and thrown from it. */
const trick = (() => {
  const out = open(0.3, 0.36);
  const shut = close(5, 0.36, 4);
  const UPRIGHT = { tip: 1.05, turn: 0.1, roll: 0.05 };
  return layers(5.75, {
    arm: [
      [0, {}],
      [0.16, { lift: -0.7, tip: -0.12 }],
      [0.4, { x: -0.6, lift: 3, z: -3, tip: 0.2, turn: 0.1 }],
      [0.9, { x: -0.8, lift: 4.2, z: -6, tip: 0.16, turn: 0.06 }],
      [1.5, { lift: 4.2, tip: 0.2, turn: 0.1, roll: 0.05 }],
      [1.75, { lift: 4.6, tip: 0.24, turn: 0.2, roll: 0.1 }],
      [2.2, { lift: 3.6, z: -6, tip: 0.5, turn: 0.05, roll: 0.05 }],
      [2.75, { x: -0.6, lift: 1.6, z: -5, ...UPRIGHT }],
      // A dip, the throw, and the catch gives a little.
      [3.02, { lift: 0.1, tip: 0.98 }],
      [3.17, { lift: 3.1, tip: 1.12 }, 'hit'],
      [3.35, { lift: 2.4, tip: 1.05 }],
      [3.62, { lift: 2.5 }],
      [3.78, { lift: 0.9, tip: 1 }],
      [4.05, { lift: 1.7, tip: 1.02 }],
      [4.6, { x: -0.8, lift: 4, z: -5, tip: 0.24, turn: 0.1, roll: 0.05 }],
      [5, { x: -0.6, lift: 3.9, z: -4, tip: 0.2, turn: 0.1 }],
      [5.2, { x: -0.4, lift: 3.4, z: -2, tip: 0.2, turn: -0.12, roll: 0 }],
      [5.36, { x: 0.4, lift: 0.1, z: 0, tip: -0.08, turn: 0.1, roll: -0.1 }],
      [5.5, { x: 0.1, lift: -0.4, tip: -0.06, turn: 0.04, roll: -0.05 }],
      [5.75, { x: 0, lift: 0, tip: 0, turn: 0, roll: 0 }],
    ],
    fingers: [[0, FIST], ...out.fingers, ...shut.fingers],
    knife: [
      [0, { ...IN, spin: 0 }],
      ...out.knife,
      [1.55, { spin: -5.1 }],
      [1.75, { spin: -5.45 }],
      [1.95, { spin: -5.1 }],
      [3.08, { hook: 1, spin: -4.5 }],
      [3.17, { hook: 1.15, spin: -4.3 }],
      [3.24, { hook: 3.4, spin: -3.98 }],
      [3.32, { hook: 5.2, spin: -3.62 }],
      [3.45, { hook: 6.4, spin: -3.02, kp: 0.1, kw: 0.1 }],
      [3.59, { hook: 5.1, spin: -2.38 }],
      [3.68, { hook: 3, spin: -1.96 }],
      [3.74, { ...OUT, spin: -1.69 }],
      ...shut.knife,
    ],
    left: [[0, {}], [0.4, { ...AWAY }], [5.05, { ...AWAY }], [5.6, { lx: 0, ly: 0, lz: 0 }]],
  });
})();

/** The calm one: the fingers let go and the knife hangs from the index, swinging. */
const swing = (() => layers(6, {
  arm: [
    [0, {}],
    [0.18, { lift: -0.6, turn: -0.1, tip: -0.04 }],
    [0.8, { x: -1, lift: 6.8, ...PALM, turn: 2.16 }],
    [1.05, { lift: 6.5, ...PALM }],
    [1.4, { lift: 6.5, roll: -0.15 }],
    [1.9, { lift: 6.9, roll: -0.05 }],
    [2.4, { lift: 6.6, roll: -0.26 }],
    [2.9, { lift: 6.8, roll: -0.12 }],
    [3.3, { lift: 6.6, roll: -0.2 }],
    [3.52, { lift: 7.1, roll: -0.05 }],
    [3.68, { lift: 6.2, roll: -0.3 }],
    [3.9, { lift: 6.5, ...PALM }],
    [4.5, { lift: 5, tip: 0.32, turn: 0.2, roll: 0.16 }],
    [4.8, { lift: 4.6, tip: 0.32, turn: 0.06, roll: 0.14 }],
    [5.2, { lift: 4.6, tip: 0.32, turn: 0.06, roll: 0.14 }],
    [5.7, { x: 0, lift: -0.4, tip: -0.05, turn: 0, roll: -0.03 }],
    [6, { lift: 0, tip: 0, turn: 0, roll: 0 }],
  ],
  fingers: [
    [0, FIST],
    [1.2, FIST],
    [1.42, { f0: 0.15, f1: 0.55, f2: 0.35, f3: 0.2, f4: 0.7 }],
    [1.62, { f0: 0.3, thumb: 0.3, f1: 0.95, f2: 0.85, f3: 0.7, f4: 1 }],
    [1.8, { thumb: 0.6, f1: 1, f2: 1, f3: 1 }],
    [3.42, { f1: 1, f2: 1, f3: 1, f4: 1 }],
    [3.62, { f0: 0.1, thumb: 0.1, f1: 0.5, f2: 0.55, f3: 0.6, f4: 0.7 }],
    [3.72, { f0: 0, thumb: 0, f1: 0, f2: 0.12, f3: 0.28, f4: 0.4 }, 'hit'],
    [3.79, { f2: 0, f3: 0.1, f4: 0.2 }],
    [3.88, { f3: 0, f4: 0 }],
  ],
  knife: [
    [0, { ...IN, spin: 0 }],
    [1.3, { spin: 0 }],
    [1.62, { hook: 0.15, spin: -0.12 }],
    [1.95, { spin: -0.36 }],
    [2.42, { spin: 0.06 }],
    [2.86, { spin: -0.26 }],
    [3.28, { spin: 0.02 }],
    [3.5, { hook: 0.1, spin: -0.12 }],
    [3.72, { ...IN, spin: 0 }, 'hit'],
  ],
  left: [[0, {}], [0.6, { ...AWAY }], [5, { ...AWAY }], [5.7, { lx: 0, ly: 0, lz: 0 }]],
}))();

export const karambit = { draw, inspects: [look, trick, swing] };
