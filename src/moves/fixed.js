// How the bayonet, M9 bayonet and paracord knife move.
import { LOW, clip, show } from './rig.js';

const draw = clip([
  [0, { x: 5, y: -17, tip: 0.6, roll: -0.8 }],
  [0.4, { x: -0.8, y: 1.6, tip: -0.12, roll: 0.16 }],
  [0.7, {}],
]);

// Thrown up out of the hand, over once, and caught.
const inspect = clip([
  [0, {}],
  [0.5, { ...LOW }],
  [0.75, { ...LOW, y: -3, open: 0.8 }],
  [1.1, { ...LOW, open: 1, rise: 14.5 }],
  [1.5, { ...LOW, open: 1, rise: 17, flip: 1 }],
  [1.9, { ...LOW, open: 1, rise: 14.5, flip: 2 }],
  [2.25, { ...LOW, y: -3, open: 0.8, flip: 2 }],
  [2.45, { ...LOW, flip: 2 }],
  ...show(3).map(([t, pose]) => [t, { ...pose, flip: 2 }]),
]);

export const bayonet = { draw, inspects: [inspect] };
export const m9 = { draw, inspects: [inspect] };
export const paracord = { draw, inspects: [inspect] };
