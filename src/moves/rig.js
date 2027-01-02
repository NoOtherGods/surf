// How the knife hand moves. An animation is a list of keyframes: seconds, then
// only what differs from the resting pose. Values run through the keys on a
// smooth curve that keeps its speed but never goes past a key, so a spin that
// climbs over several keys turns evenly, and two equal keys make a pause.
//
// The hand:
//   hold    1 is the resting grip, back of the hand to the eye and the blade
//           across the view; 0 has the knife upright and the palm to the left
//   x y z   move the arm, in centimetres. On a tall screen a move left counts
//           0.4 and a move up 0.2, to keep the view clear
//   lift    moves the arm up, on every screen
//   tip turn roll   bend the wrist, in radians, about x, y and z
//   open    loosens all the fingers: 0 grips, 1 is loose
//   f0 to f4   the same for one finger more: index, middle, ring, little, thumb
//   point   straightens the index finger
//   thumb   sticks the thumb out, up and away from the palm
//   wave    ripples the fingers
// The knife, in the hand's own space, where it stands along y with its edge to
// the left (-x), the flat to the eye (+z) and the fingers reaching away (-z):
//   kx ky kz   move it, in centimetres; rise is the same as ky
//   kp kw   lean it about x and y, in radians
//   flip    turns it over about where blade and handle meet, in half turns
//   spin    turns the karambit about its ring, in half turns
//   at      which point along the knife stays put when flip, kp and kw turn it:
//           centimetres up from where blade and handle meet, so -4 is mid grip
//   by      the same, but how far that point is to the right of the knife
//   whirl   rolls it about its own length, in half turns
//   hook    slides the karambit's ring along the index finger: 0 in the fist, 1
//           where it turns freely, more than 3.5 past the tip
//   blade bite   the butterfly's blade and loose handle, in half turns: blade 1
//           is folded into the handles, bite 1 or -1 has the handle up
//   twist   turns floating shards, in half turns
//   orbit   turns them round the long middle one, in half turns
//   free    1 leaves the shards standing in the air while the handle moves
//   s0 to s3   each shard's own way: 0 in place, 1 thrown wide, -1 gone into
//           the light at the end of the handle. s0 is the long middle one
// The left hand: lx ly lz move it, lr rolls it, lp and lw lean it about x and y,
// lf closes its fingers. meet 1 keeps it as near the right hand as on a phone,
// for when they touch, whatever the shape of the screen and the size of the hands.
export const REST = {
  hold: 1, x: 0, y: 0, z: 0, lift: 0, tip: 0, turn: 0, roll: 0,
  open: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0, point: 0, thumb: 0, wave: 0,
  kx: 0, ky: 0, kz: 0, kp: 0, kw: 0, rise: 0, flip: 0, spin: 0, hook: 0, blade: 0, bite: 0, twist: 0,
  at: 0, by: 0, whirl: 0, orbit: 0, free: 0, s0: 0, s1: 0, s2: 0, s3: 0,
  lx: 0, ly: 0, lz: 0, lr: 0, lp: 0, lw: 0, lf: 0, meet: 0,
};
const KEYS = Object.keys(REST);

/** Counted in half turns, so a whole turn more looks the same. */
export const ANGLES = ['blade', 'bite', 'spin', 'flip', 'twist', 'whirl', 'orbit'];

/**
 * Makes an animation. A key is [seconds, pose], or [seconds, pose, 'hit'] to
 * arrive at full speed and stop dead, as when a handle lands in the palm.
 */
export function clip(keys) {
  const times = keys.map(([t]) => t);
  const poses = keys.map(([, pose]) => ({ ...REST, ...pose }));
  const n = keys.length;
  const slopes = {}; // speed into and out of every key
  for (const k of KEYS) {
    const rate = (i) => (poses[i + 1][k] - poses[i][k]) / (times[i + 1] - times[i]);
    slopes[k] = keys.map((key, i) => {
      if (i === 0 || i === n - 1) return [0, 0];
      const [a, b] = [rate(i - 1), rate(i)];
      if (key[2] === 'hit') return [a * 1.6, 0];
      if (a * b <= 0) return [0, 0];
      // The harmonic mean: never overshoots.
      const [h0, h1] = [times[i] - times[i - 1], times[i + 1] - times[i]];
      const m = (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
      return [m, m];
    });
  }
  return { times, poses, slopes, length: times[n - 1] };
}

/** The pose at a time. */
export function sample({ times, poses, slopes }, t) {
  let i = 0;
  while (i < times.length - 2 && t > times[i + 1]) i++;
  const h = times[i + 1] - times[i];
  const u = Math.min(1, Math.max(0, (t - times[i]) / h));
  const [u2, u3] = [u * u, u * u * u];
  const [a, b] = [poses[i], poses[i + 1]];
  const out = {};
  for (const k of KEYS) {
    out[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * slopes[k][i][1] + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * slopes[k][i + 1][0];
  }
  return out;
}

/**
 * The same animation as one plain row of numbers. There are hundreds of thousands of them in all,
 * and as objects they would make every tidying of the memory, which stops the game, twice as long.
 */
export function pack({ times, poses, slopes, length }) {
  const moving = KEYS.filter((k) => poses.some((p) => p[k] !== REST[k]) || slopes[k].some(([a, b]) => a || b));
  const wide = moving.length * 3;
  const table = new Float64Array(times.length * wide); // of every value: what it is, and its speed in and out
  times.forEach((_, i) => moving.forEach((k, j) => table.set([poses[i][k], ...slopes[k][i]], i * wide + j * 3)));
  return { times: Float64Array.from(times), moving, table, length };
}

const now = { ...REST };
/** The pose of a packed animation at a time. The next call writes over it. */
export function poseAt({ times, moving, table }, t) {
  let i = 0;
  while (i < times.length - 2 && t > times[i + 1]) i++;
  const h = times[i + 1] - times[i];
  const u = Math.min(1, Math.max(0, (t - times[i]) / h));
  const u2 = u * u;
  const u3 = u * u * u;
  const wide = moving.length * 3;
  for (const k in REST) now[k] = REST[k];
  for (let j = 0, a = i * wide; j < moving.length; j++, a += 3) {
    const b = a + wide;
    now[moving[j]] = (2 * u3 - 3 * u2 + 1) * table[a] + (u3 - 2 * u2 + u) * h * table[a + 2] + (3 * u2 - 2 * u3) * table[b] + (u3 - u2) * h * table[b + 1];
  }
  return now;
}

// A raised hand, turned palm to the left, for showing a knife off.
export const UP = { hold: 0, x: -4, y: 6, z: 3 };
export const LOW = { ...UP, y: -1 };
/** Shows one side of the knife and then the other, from a time on. */
export const show = (t) => [
  [t, { ...UP, tip: -0.1, turn: 0.4, roll: 0.35 }],
  [t + 0.35, { ...UP, tip: -0.1, turn: 0.4, roll: 0.35 }],
  [t + 0.9, { ...UP, tip: -0.05, turn: -0.6, roll: 0.2 }],
  [t + 1.25, { ...UP, tip: -0.05, turn: -0.6, roll: 0.2 }],
  [t + 1.8, {}],
];
