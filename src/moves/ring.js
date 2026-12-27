// How the knives with a ring move: the karambit and the night key.
import { clip, show } from './rig.js';

const draw = clip([
  [0, { hook: 1, point: 1, x: 3, y: -18, roll: -0.4 }],
  [0.3, { hook: 1, point: 1, spin: 1, x: -0.5, y: 1 }],
  [0.8, { hook: 1, point: 1, spin: 4, y: 1 }],
  [0.95, { hook: 1, point: 1, open: 1, spin: 4 }],
  [1.25, { open: 1, spin: 4 }],
  [1.45, { spin: 4 }],
]);

// Slips its ring over the index finger, spins three times round it, and back.
const inspect = clip([
  [0, {}],
  [0.25, { open: 1, lift: 2 }],
  [0.65, { open: 1, point: 1, hook: 1, lift: 4 }],
  [0.85, { point: 1, hook: 1, lift: 4, spin: 0.35 }],
  [1.35, { point: 1, hook: 1, lift: 4, spin: 2 }],
  [1.85, { point: 1, hook: 1, lift: 4, spin: 4 }],
  [2.5, { point: 1, hook: 1, lift: 4, spin: 6 }],
  [2.7, { open: 1, point: 1, hook: 1, lift: 4, spin: 6 }],
  [3.1, { open: 1, lift: 2, spin: 6 }],
  [3.3, { spin: 6 }],
  ...show(3.8).map(([t, pose]) => [t, { ...pose, spin: 6 }]),
]);

export const karambit = { draw, inspects: [inspect] };
export const key = { draw, inspects: [inspect] };
