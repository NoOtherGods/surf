// The bones of a right hand in centimetres, shared by the sculptor and the game.
// Fingers point along +y, the palm faces +z and the thumb is on +x. Each finger
// has three bones along its own y axis and curls by turning about its own x.
const rad = (d) => (d * Math.PI) / 180;

export const WRIST = [0, -9, 0];
export const FINGERS = [
  { name: 'index', at: [2.85, 0, 0], splay: rad(-5), bones: [4.4, 2.7, 2.1], width: [1.06, 0.97, 0.9, 0.74] },
  { name: 'middle', at: [0.95, 0.45, -0.1], splay: rad(-1), bones: [4.8, 3, 2.2], width: [1.08, 0.99, 0.92, 0.76] },
  { name: 'ring', at: [-0.95, 0.2, -0.05], splay: rad(4), bones: [4.5, 2.8, 2.1], width: [1.04, 0.95, 0.88, 0.73] },
  { name: 'little', at: [-2.7, -0.6, 0.1], splay: rad(10), bones: [3.5, 2.1, 1.9], width: [0.94, 0.85, 0.79, 0.66] },
];
export const THUMB = { name: 'thumb', at: [1.9, -7, 0.9], along: [0.6, 0.74, 0.3], pad: [-0.62, 0.1, 0.78], bones: [3.9, 2.8, 2.1], width: [1.6, 1.22, 1.08, 0.86] };

const sub = (a, b) => a.map((c, i) => c - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((c) => c / Math.hypot(...a));

/** Every digit as its first joint, its three axes and the ends of its bones. */
export const DIGITS = [...FINGERS, THUMB].map((f) => {
  let axes;
  if (f.along) {
    const y = unit(f.along);
    const z = unit(sub(f.pad, y.map((c) => c * dot(f.pad, y))));
    axes = [cross(y, z), y, z];
  } else axes = [[Math.cos(f.splay), Math.sin(f.splay), 0], [-Math.sin(f.splay), Math.cos(f.splay), 0], [0, 0, 1]];
  const joints = [f.at];
  for (const len of f.bones) joints.push(joints.at(-1).map((c, i) => c + axes[1][i] * len));
  return { ...f, axes, joints };
});
// Bone 0 is the forearm, 1 the palm, then three for each digit.
export const boneOf = (digit, k) => 2 + digit * 3 + k;
