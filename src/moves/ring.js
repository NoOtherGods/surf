// How the karambit moves: it lives on its ring.
import { REST, clip, sample } from './rig.js';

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
  // Every layer's own keys, and steps in between: close ones while the ring is on.
  const times = parts.flatMap((part) => part.times).filter((t) => t < length);
  for (let t = 0; t < length - 0.02; t += sample(parts[2], Math.min(t, parts[2].length)).hook > 0 ? 0.025 : 0.1) times.push(t);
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
    // Nothing pulls once the ring has slid off.
    if (!pose.hook) return;
    const [before, after] = [keys[Math.max(0, i - 1)], keys[i + 1]];
    const speed = (after[1].spin - before[1].spin) / (after[0] - before[0]);
    const pull = pose.hook ** 3 * Math.min(1, Math.abs(speed) / 6) * Math.max(0, 1 - Math.abs(pose.kz) / 2);
    const a = pose.spin * Math.PI;
    pose.tip += 0.07 * pull * Math.cos(a);
    pose.turn += 0.07 * pull * Math.sin(a);
    pose.lift -= 0.45 * pull * Math.cos(a - 0.5);
    pose.x += 0.7 * pull * Math.sin(a - 0.5);
    pose.point -= 0.03 * pull * (1 + Math.cos(a - 0.9));
  });
  return clip(keys);
}

// Fingers while the ring turns: the index straight, the rest tucked in clear of
// the handle.
const TUCK = { point: 1, f1: 0.5, f2: 0.35, f3: 0.35, f4: 0.6 };

/**
 * Onto the finger: the hand opens, the knife rolls out of it and the index goes
 * through the ring. Takes d seconds from t, in which the knife turns 1.21.
 * Threaded between the fingers with some care, so change it with the check at hand.
 */
const on = (t, d) => ({
  fingers: [
    [t, { point: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0 }],
    [t + d * 0.17, { f0: 0.7, f1: 0.7, f2: 0.7, f3: 0.7, f4: 0.9 }],
    [t + d * 0.29, { f0: 0.76, f1: 0.99, f2: 0.85, f3: 0.77, f4: 0.68 }],
    [t + d * 0.5, { point: 0.36, f0: 0.92, f1: 0.47, f2: 0.68, f3: 0.49, f4: 0.87 }],
    [t + d * 0.75, { point: 0.75, f0: 0.76, f1: 0.58, f2: 0.43, f3: 0.6, f4: 0.57 }],
    [t + d, { f0: 0, ...TUCK }],
  ],
  knife: [
    [t, {}],
    [t + d * 0.17, { kx: -0.87, kz: 0.49 }],
    [t + d * 0.29, { hook: 0.31, spin: 0.2, kx: -2.63, ky: 0.68, kz: 2.33, kp: -0.27, kw: 0.59 }],
    [t + d * 0.5, { hook: 0.42, spin: 0.46, kx: -1.22, ky: 0.19, kz: -0.82, kp: -0.05, kw: 0.19 }],
    [t + d * 0.75, { hook: 0.64, spin: 0.9, kx: -2.24, ky: 0.58, kz: -1.39, kp: -0.53, kw: 0.53 }],
    [t + d, { hook: 1, spin: 1.21, kx: 0, ky: 0, kz: 0, kp: 0, kw: 0 }],
  ],
});

/** Off the finger and into the palm with a slap. Starts at 0.86 before spin n, an even number. */
const off = (t, d, n) => ({
  fingers: [
    [t, { f0: 0, ...TUCK }],
    [t + d * 0.25, { point: 0.89, f0: 0.31, f1: 0.81, f2: 0.53, f3: 0.94, f4: 0.6 }],
    [t + d * 0.5, { point: 0, f0: 0.8, f1: 0.53, f2: 0.85, f3: 0.45, f4: 0.32 }],
    [t + d * 0.7, { f0: 0.53, f1: 1, f2: 0.87, f3: 0.63, f4: 0.92 }],
    [t + d * 0.87, { f0: 0.6, f1: 0.6, f2: 0.65, f3: 0.7, f4: 0.9 }],
    // They close one after another, the little finger last and then the thumb.
    [t + d, { f0: 0, f1: 0.08, f2: 0.2, f3: 0.38, f4: 0.5 }, 'hit'],
    [t + d + 0.05, { f1: 0, f2: 0.03, f3: 0.14, f4: 0.25 }],
    [t + d + 0.12, { f2: 0, f3: 0, f4: 0 }],
  ],
  knife: [
    [t, { hook: 1, spin: n - 0.86 }],
    [t + d * 0.25, { hook: 0.67, spin: n - 0.62, kx: -4.12, ky: -1.32, kz: -1.95, kp: -0.57, kw: 0.02 }],
    [t + d * 0.5, { hook: 0.53, spin: n - 0.3, kx: -0.78, ky: 0.79, kz: -0.8, kp: 0.15, kw: -0.07 }],
    [t + d * 0.69, { hook: 0.34, spin: n - 0.07, kx: -3.85, ky: 0.6, kz: 2.3, kp: -0.32, kw: 0.47 }],
    [t + d * 0.78, { hook: 0.11, spin: n - 0.01, kx: -3.14, ky: -0.74, kz: -0.4, kp: -0.38, kw: 0.11 }],
    [t + d * 0.87, { hook: 0, spin: n, kx: -2.03, ky: 0, kz: -0.61, kp: 0, kw: 0 }],
    [t + d, { kx: 0, kz: 0 }, 'hit'],
  ],
});

const draw = layers(1.3, {
  arm: [
    [0, { hold: 0.2, x: 2, y: -19, tip: 0.5, turn: 0.2, roll: -0.5 }],
    [0.26, { x: -5, y: 0, lift: 2.2, tip: -0.05, turn: 0.45, roll: 0.1 }],
    [0.6, { lift: 1.6, tip: 0, turn: 0.5, roll: 0 }],
    [0.76, { hold: 0.4, x: -4, lift: 2.8, tip: -0.14, turn: 0.3, roll: -0.08 }],
    [0.97, { hold: 1, x: -0.4, lift: -1.2, tip: 0.17, turn: -0.06, roll: 0.12 }],
    [1.13, { x: 0.2, lift: 0.4, tip: -0.05, turn: 0.02, roll: -0.04 }],
    [1.3, { x: 0, lift: 0, tip: 0, turn: 0, roll: 0 }],
  ],
  fingers: [[0, { ...TUCK, f1: 0.38, f2: 0.2, f3: 0.05, f4: 0.4 }], ...off(0.67, 0.27, 6).fingers],
  knife: [[0, { hook: 1, spin: 0 }], ...off(0.67, 0.27, 6).knife],
  left: [
    [0, { ly: -5, lx: -2 }],
    [0.35, { ly: -2.5, lx: -2.5, lr: 0.05 }],
    [0.75, { ly: -2.5, lx: -2.7 }],
    [0.93, { ly: -2.2, lx: -1.8, lr: -0.02 }],
    [1.08, { ly: -0.4, lx: -0.3, lr: -0.04 }],
    [1.3, { ly: 0, lx: 0, lr: 0 }],
  ],
});

// Both sides of the blade in the closed hand: the palm side, then the wrist
// rolled right over so that the knuckles face the eye.
const PALM = { hold: 0, x: -5, y: 4, lift: 0.8, tip: -0.09, turn: 0.42, roll: 0.34 };
const KNUCKLES = { hold: 1, x: -8, y: 0, lift: 0.6, tip: 0.48, turn: -1.42, roll: 0.14 };
const HOME = { hold: 1, x: 0, y: 0, lift: 0, tip: 0, turn: 0, roll: 0 };

// The look everyone knows: up onto the finger, round and round, into the palm
// with a slap, then one side of the blade and the other.
const look = layers(5.4, {
  arm: [
    [0, {}],
    [0.13, { tip: 0.14, roll: -0.08, lift: -0.8 }],
    [0.42, { hold: 0, x: -5, lift: 2.4, tip: -0.1, turn: 0.35, roll: 0.1 }],
    [0.62, { lift: 1.6, tip: 0, turn: 0.45, roll: 0 }],
    [1.7, { lift: 1.9, turn: 0.4, roll: 0.05 }],
    [1.93, { lift: 3, tip: -0.16, turn: 0.35, roll: 0.14 }],
    [2.13, { x: -4, y: 3, lift: 0.2, tip: 0.13, turn: 0.28, roll: 0.08 }],
    [2.38, { ...PALM, turn: 0.24, roll: 0.3 }],
    [2.75, { lift: 1.2, tip: -0.17, turn: 0.5, roll: 0.42 }],
    [3.08, { lift: 0.8, tip: -0.04, turn: 0.6, roll: 0.38 }],
    [3.22, { tip: 0.02, turn: 0.62, roll: 0.32 }],
    [3.62, { ...KNUCKLES, lift: 1, tip: 0.42, turn: -1.3, roll: 0.24 }],
    [4.02, { lift: 0.5, tip: 0.5, turn: -1.56, roll: 0.1 }],
    [4.45, { lift: 0.9, tip: 0.66, turn: -1.36, roll: 0.08 }],
    [4.95, { ...HOME, x: -0.5, lift: -0.5, tip: 0.08, turn: 0.07, roll: 0.06 }],
    [5.15, { x: 0.1, lift: 0.15, tip: -0.02, turn: -0.01, roll: -0.02 }],
    [5.4, HOME],
  ],
  fingers: [
    ...on(0.1, 0.34).fingers,
    [1.1, { f1: 0.42, f2: 0.26, f3: 0.12, f4: 0.45 }],
    ...off(1.86, 0.27, 12).fingers,
    // A last squeeze as the wrist comes over.
    [3.2, {}],
    [3.4, { f3: 0.1, f4: 0.15 }],
    [3.6, { f3: 0, f4: 0 }],
  ],
  knife: [...on(0.1, 0.34).knife, [0.75, { spin: 3 }], [1.5, { spin: 8.6 }], ...off(1.86, 0.27, 12).knife],
  left: [
    [0, {}],
    [0.2, { lx: -5.6, ly: -4, lz: 4, lr: 0.06 }],
    [0.55, { lx: -3.2, ly: -3.2, lz: 0, lr: 0.08 }],
    [1.9, { lx: -3.2, ly: -3.4 }],
    [2.15, { lx: -2.4, ly: -3.8, lr: 0.02 }],
    [2.6, { lx: -2, ly: -2.6, lr: 0.05 }],
    [3.2, { lx: -2, ly: -2.6 }],
    [3.7, { lx: -4, ly: -2, lr: -0.1 }],
    [4.5, { lx: -4.2, ly: -2.2, lr: -0.08 }],
    [5.1, { lx: -0.2, ly: 0.2, lr: -0.02 }],
    [5.4, { lx: 0, ly: 0, lr: 0 }],
  ],
});

// Off the end of the finger, away along it (d) and up (u), in centimetres.
const loose = (d, u) => ({ ky: 0.486 * d + u, kz: -0.874 * d });

// The rare one: three turns, a dead stop, back the other way in another plane,
// then thrown clear of the finger and caught on it through the ring.
const trick = layers(5.7, {
  arm: [
    [0, {}],
    [0.12, { tip: 0.12, roll: -0.1, lift: -0.7 }],
    [0.4, { hold: 0.6, x: -7, lift: 2.6, tip: -0.1, turn: 0.75, roll: 0.08 }],
    [0.6, { lift: 1.9, tip: 0, turn: 0.9, roll: 0 }],
    [1.28, { lift: 1.9, turn: 0.85 }],
    [1.5, { lift: 3, tip: -0.12, turn: 0.72, roll: -0.12 }],
    [1.62, { lift: 2.7, tip: -0.1, turn: 0.68, roll: -0.12 }],
    [1.95, { hold: 0, lift: 1.7, tip: 0.03, turn: 0.5, roll: 0.08 }],
    [2.18, { lift: 0.2, tip: 0.16, turn: 0.5, roll: 0.02 }],
    [2.36, { lift: 2.8, tip: -0.26, turn: 0.45, roll: 0.06 }],
    [2.62, { lift: 0.4, tip: 0.02, turn: 0.4, roll: 0.03 }],
    [2.86, { x: -8, lift: 1.5, tip: -0.05, turn: 0.42 }],
    [3.02, { x: -6, lift: -0.1, tip: 0.13, turn: 0.46, roll: -0.04 }],
    [3.3, { lift: 2, tip: -0.08, turn: 0.38, roll: 0.08 }],
    [3.6, { lift: 3, tip: -0.16, turn: 0.33, roll: 0.14 }],
    [3.8, { x: -4, y: 3, lift: 0.2, tip: 0.13, turn: 0.28, roll: 0.08 }],
    [4.02, { ...PALM, turn: 0.36 }],
    [4.6, { lift: 1.1, tip: -0.16, turn: 0.62, roll: 0.42 }],
    [5.15, { ...HOME, x: -0.4, lift: -0.5, tip: 0.1, turn: -0.05, roll: 0.08 }],
    [5.4, { x: 0.1, lift: 0.15, tip: -0.02, turn: 0.01, roll: -0.02 }],
    [5.7, HOME],
  ],
  fingers: [
    ...on(0.08, 0.34).fingers,
    [1.2, { f1: 0.42, f2: 0.26, f3: 0.12, f4: 0.45 }],
    [1.5, { f1: 0.52, f2: 0.4, f3: 0.32, f4: 0.7 }],
    [2.2, { f1: 0.4, f2: 0.22, f3: 0.08, f4: 0.3 }],
    // The hand opens as the knife leaves it, and closes up for the catch.
    [2.46, { f1: 0.42, f2: 0.35, f3: 0.35, f4: 0.8 }],
    [2.62, { f1: 0.5, f2: 0.65, f3: 0.75, f4: 1 }],
    [2.8, { f1: 0.45, f2: 0.3, f3: 0.3, f4: 0.6 }],
    [2.95, { f1: 0.38, f2: 0.18, f3: 0.04, f4: 0.3 }],
    [3.3, { f1: 0.5, f2: 0.38, f3: 0.35, f4: 0.6 }],
    ...off(3.52, 0.27, 0).fingers,
  ],
  knife: [
    ...on(0.08, 0.34).knife,
    [0.7, { spin: 3 }],
    [1.25, { spin: 6.9 }],
    [1.5, { spin: 7.75 }],
    [1.6, { spin: 7.8 }],
    [1.9, { spin: 6.5 }],
    [2.31, { spin: 3, ...loose(0, 0) }],
    [2.36, { spin: 2.7, ...loose(2.6, 0) }],
    [2.41, { spin: 2.4, ...loose(5.2, 0) }],
    [2.52, { spin: 1.8, ...loose(6.6, 5), kw: 0.25 }],
    [2.64, { spin: 1.1, ...loose(7, 6.8), kw: 0.35 }],
    [2.76, { spin: 0.4, ...loose(6.6, 4.8), kw: 0.2 }],
    [2.86, { spin: -0.2, ...loose(5.4, 0.6), kw: 0 }],
    [2.96, { spin: -0.75, ...loose(0, 0) }, 'hit'],
    [3.14, { spin: -1.3 }],
    [3.34, { spin: -1.5 }],
    ...off(3.52, 0.27, 0).knife,
  ],
  left: [
    [0, {}],
    [0.18, { lx: -5.6, ly: -4, lz: 4, lr: 0.06 }],
    [0.55, { lx: -5, ly: -5, lz: 0, lr: 0.08 }],
    [1.3, { lx: -5.2, ly: -5.2 }],
    [1.6, { lx: -3.6, ly: -3.4, lr: 0.02 }],
    [2.2, { lx: -3.4, ly: -5, lr: 0.06 }],
    [2.62, { lx: -5, ly: -5.4, lr: 0.02 }],
    [2.98, { lx: -3.4, ly: -4.6, lr: 0.06 }],
    [3.8, { lx: -2.6, ly: -3.8 }],
    [4.6, { lx: -2, ly: -2.4 }],
    [5.3, { lx: -0.2, ly: 0.2, lr: -0.02 }],
    [5.7, { lx: 0, ly: 0, lr: 0 }],
  ],
});

// The quiet one: knuckles and palm first, then it hangs from the finger and
// swings, and one lazy turn takes it over the top and home.
const swing = layers(6.3, {
  arm: [
    [0, {}],
    [0.18, { tip: 0.1, turn: 0.1, lift: -0.5 }],
    [0.6, { ...KNUCKLES, lift: 1.1, turn: -1.58, roll: 0.04 }],
    [1.02, { lift: 0.5, tip: 0.62, turn: -1.3, roll: 0.16 }],
    [1.42, { lift: 0.9, tip: 0.4, turn: -1.5, roll: 0.1 }],
    [1.9, { ...PALM, turn: 0.22, roll: 0.42 }],
    [2.25, { lift: 1.5, tip: -0.16, turn: 0.55, roll: 0.36 }],
    [2.4, { lift: 1.3, tip: -0.12, turn: 0.56, roll: 0.3 }],
    [2.55, { lift: 1, tip: -0.02, turn: 0.42, roll: 0.24 }],
    [2.95, { x: -5, y: 0, lift: 5, tip: -0.08, turn: 0.5, roll: 0.1 }],
    [3.4, { lift: 4.3, tip: 0.03, turn: 0.32, roll: -0.05 }],
    [3.82, { lift: 4.8, tip: -0.04, turn: 0.58, roll: 0.07 }],
    [4.2, { lift: 3.8, tip: 0.12, turn: 0.5, roll: -0.05 }],
    [4.55, { lift: 3.2, tip: -0.06, turn: 0.45, roll: 0.05 }],
    [4.88, { lift: 3, tip: -0.15, turn: 0.35, roll: 0.13 }],
    [5.1, { x: -4, lift: 0.4, tip: 0.12, turn: 0.25, roll: 0.08 }],
    [5.35, { hold: 0.35, x: -3, lift: 1, tip: -0.06, turn: 0.2, roll: 0.14 }],
    [5.8, { ...HOME, x: -0.3, lift: -0.4, tip: 0.06, turn: -0.03, roll: 0.05 }],
    [6.02, { x: 0.1, lift: 0.1, tip: -0.02, turn: 0.01, roll: -0.01 }],
    [6.3, HOME],
  ],
  fingers: [
    [0, {}],
    // They ripple round the handle while it is looked at.
    [0.9, {}],
    [1.05, { f3: 0.22, f2: 0.05 }],
    [1.2, { f3: 0.05, f2: 0.22, f1: 0.08 }],
    [1.35, { f3: 0, f2: 0.05, f1: 0.18 }],
    [1.5, { f2: 0, f1: 0 }],
    ...on(2.42, 0.4).fingers,
    [3.4, { f1: 0.52, f2: 0.42, f3: 0.38, f4: 0.7 }],
    [4.2, { f1: 0.42, f2: 0.26, f3: 0.14, f4: 0.45 }],
    ...off(4.8, 0.29, 4).fingers,
  ],
  knife: [
    ...on(2.42, 0.4).knife,
    [2.92, { spin: 1.27 }],
    [3.34, { spin: 0.42 }],
    [3.8, { spin: 1.2 }],
    [4.14, { spin: 0.7 }],
    ...off(4.8, 0.29, 4).knife,
  ],
  left: [
    [0, {}],
    [0.6, { lx: -4, ly: -1.6, lr: -0.1 }],
    [1.4, { lx: -4.2, ly: -2, lr: -0.08 }],
    [2, { lx: -2.4, ly: -2.6, lr: 0.05 }],
    [2.5, { lx: -4.6, ly: -4.4, lr: 0.07 }],
    [3.4, { lx: -3, ly: -2.6, lr: 0.03 }],
    [4.2, { lx: -3.2, ly: -3.2, lr: 0.07 }],
    [5.1, { lx: -2.6, ly: -3.6, lr: 0.03 }],
    [5.85, { lx: -0.2, ly: 0.2, lr: -0.02 }],
    [6.3, { lx: 0, ly: 0, lr: 0 }],
  ],
});

export const karambit = { draw, inspects: [look, trick, swing] };
