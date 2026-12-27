// How the butterfly knife moves.
import { UP, clip, show } from './rig.js';

const draw = clip([
  [0, { hold: 0, blade: 1, open: 1, x: 4, y: -16, tip: 0.5, turn: -0.5, roll: -0.7 }],
  [0.3, { hold: 0, blade: 1, open: 1, x: -1, y: 0, z: 1, tip: 0.05, turn: -0.1, roll: -0.15 }],
  [0.58, { hold: 0, blade: 0, bite: -1, open: 1, x: -1.5, y: 1.6, z: 1.5, tip: -0.12, turn: 0.05, roll: 0.12 }],
  [0.84, { hold: 0, open: 1, x: -0.6, y: 1, z: 1, tip: 0.02, turn: 0, roll: -0.08 }],
  [1.0, { hold: 0.35, open: 0.1 }],
  [1.3, {}],
]);

const inspect = clip([
  [0, {}],
  [0.5, { ...UP, open: 0 }],
  [0.7, { ...UP, open: 1, roll: -0.1 }],
  [1.2, { ...UP, open: 1, bite: -1, roll: -0.18 }],
  [1.7, { ...UP, open: 1, blade: 1, roll: 0.05 }],
  [2.0, { ...UP, open: 1, blade: 1, y: 5, roll: 0.1 }],
  [2.45, { ...UP, open: 1, bite: -1, roll: -0.18 }],
  [2.9, { ...UP, open: 1, roll: 0 }],
  [3.15, { ...UP, roll: 0 }],
  ...show(3.55),
]);

export const butterfly = { draw, inspects: [inspect] };
