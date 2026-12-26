// Sculpts the glove and the sleeve as smooth solids, skins the glove to the
// skeleton, and writes both to src/handmesh.js.
//   node scripts/sculpt.mjs
import { writeFileSync } from 'node:fs';
import { DIGITS, WRIST, boneOf } from '../src/skeleton.js';

const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};

/** A round cone from a to b. Returns the distance, and how far along it is. */
function cone(p, a, b, ra, rb) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
  return [len(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (ra + (rb - ra) * t), t];
}
const egg = (p, c, r) => {
  const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]];
  const k = len(...q);
  return (k - 1) * Math.min(...r);
};

function digit(p, f) {
  let d = 99;
  for (let k = 0; k < 3; k++) {
    // Fingers are a little fuller between the joints on the palm side.
    d = smin(d, cone(p, f.joints[k], f.joints[k + 1], f.width[k], f.width[k + 1])[0], 0.12);
    const mid = f.joints[k].map((c, i) => c + (f.joints[k + 1][i] - c) * 0.5 + f.axes[2][i] * 0.22);
    const w = (f.width[k] + f.width[k + 1]) / 2;
    d = smin(d, len(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) - w * 0.9, 0.5);
  }
  // Folds in the glove at the two joints.
  for (const k of [1, 2]) {
    const q = [0, 1, 2].map((i) => p[i] - f.joints[k][i]);
    const along = q[0] * f.axes[1][0] + q[1] * f.axes[1][1] + q[2] * f.axes[1][2];
    const back = -(q[0] * f.axes[2][0] + q[1] * f.axes[2][1] + q[2] * f.axes[2][2]);
    if (len(...q) < 2.2) d += 0.055 * Math.cos(along * 9) * Math.exp(-along * along * 2.4) * (back > 0 ? 1 : 0.7) - 0.05 * Math.exp(-along * along * 2) * Math.max(0, back);
  }
  return d;
}

const wristShape = (p) => {
  const t = clamp((-8 - p[1]) / 5);
  const r = 2.35 + t * 0.55;
  const q = len(p[0] / 1.18, p[2] / 0.88, 0) - r;
  return Math.max(q, p[1] + 7.4, -13.2 - p[1]);
};

function palm(p) {
  let d = 99;
  DIGITS.slice(0, 4).forEach((f, i) => {
    const root = [f.at[0] * 0.55, -8.2, 0.1 - Math.abs(i - 1.3) * 0.05];
    d = smin(d, cone(p, root, f.at, 1.5, 1.16)[0], 0.9);
  });
  d = smin(d, egg(p, [2.5, -5.3, 1.05], [1.75, 2.9, 1.45]), 1.1); // the ball of the thumb
  d = smin(d, egg(p, [-2.3, -5.4, 0.85], [1.45, 2.8, 1.25]), 1); // the heel of the hand
  d = smin(d, wristShape(p), 1.3);
  return d;
}

/** A rounded block, in a digit's own axes. */
function block(p, f, at, half, round) {
  const q = [0, 1, 2].map((i) => p[i] - at[i]);
  const e = f.axes.map((a, i) => Math.abs(q[0] * a[0] + q[1] * a[1] + q[2] * a[2]) - half[i] + round);
  return len(...e.map((c) => Math.max(0, c))) + Math.min(0, Math.max(...e)) - round;
}

/** Moulded guards over the knuckles, slim plates on the fingers, and the strap. */
function guards(p) {
  let d = 99;
  DIGITS.slice(0, 4).forEach((f) => {
    const on = (y, z) => f.at.map((c, i) => c + f.axes[1][i] * y - f.axes[2][i] * z);
    d = Math.min(d, block(p, f, on(-0.35, 1.02), [0.8, 1.05, 0.42], 0.3));
    d = Math.min(d, block(p, f, on(f.bones[0] * 0.56, f.width[0] - 0.2), [0.5, 0.95, 0.32], 0.2));
  });
  return d;
}
const strap = (p) => {
  const [y, r] = [Math.abs(p[1] + 10.55) - 0.75 + 0.36, len(p[0] / 1.18, p[2] / 0.88, 0) - 3.02 + 0.36];
  return len(Math.max(0, y), Math.max(0, r), 0) + Math.min(0, Math.max(y, r)) - 0.36;
};

function glove(p) {
  let d = palm(p);
  DIGITS.forEach((f, i) => (d = smin(d, digit(p, f), i === 4 ? 1 : 0.42)));
  d = smin(d, guards(p), 0.1);
  return smin(d, strap(p), 0.2);
}

/** Leather on the palm and the finger pads: above zero inside the patch. */
function leather(p, n) {
  let nearest = 99;
  let owner = null;
  for (const f of DIGITS) {
    const d = cone(p, f.joints[0], f.joints[3], f.width[0], f.width[3])[0];
    if (d < nearest) [nearest, owner] = [d, f];
  }
  // Which way is the palm side: the digit's own way on a digit, the hand's on
  // the palm, and something between where they meet.
  const own = owner === DIGITS[4] ? clamp((p[0] - 3.6) / 2.2) : clamp((p[1] + 1.2) / 1.6);
  const face = [0, 1, 2].reduce((sum, i) => sum + n[i] * (owner.axes[2][i] * own + (i === 2 ? 1 - own : 0)), 0);
  let m = face * 0.9 - 0.12;
  // Finger tips are capped all the way round.
  const last = owner.joints[2].map((c, i) => c + (owner.joints[3][i] - c) * 0.42);
  const past = [0, 1, 2].reduce((s, i) => s + (p[i] - last[i]) * owner.axes[1][i], 0);
  if (nearest < 0.5) m = Math.max(m, past * 0.7);
  return clamp(Math.min(m, (p[1] + 8.9) * 0.5), -1, 1);
}

const ROLL = 0.32;
/** A jacket sleeve along -y from the wrist, bunched into folds, with a thick hem. */
function sleeve(p) {
  const y = -p[1];
  const t = clamp((y - 11.6) / 26);
  const angle = Math.atan2(p[2], p[0]);
  const r = 3.35 + t * 2.5;
  const swell = Math.sin(y * 1.55 + Math.sin(angle * 2 + 0.6) * 1.3 + Math.sin(angle + 2) * 0.8);
  const folds = 0.3 * swell * Math.exp(-(((y - 17) / 6) ** 2)) + 0.16 * Math.sin(y * 0.8 + angle * 3) * t;
  let d = len(p[0] / 1.1, p[2] / 0.95, 0) - r - folds;
  d = Math.max(d, 11.9 - y, y - 38);
  const hem = len(len(p[0] / 1.1, p[2] / 0.95, 0) - 3.3, (y - 12.3) * 0.55, 0) - ROLL * 1.5;
  d = smin(d, hem, 0.12);
  return Math.max(d, -(Math.max(len(p[0] / 1.1, p[2] / 0.95, 0) - 2.7, y - 13.4))); // the opening
}

const gradient = (f, p, e = 0.03) => {
  const g = [0, 1, 2].map((i) => {
    const a = [...p];
    const b = [...p];
    a[i] += e;
    b[i] -= e;
    return f(a) - f(b);
  });
  const l = len(...g) || 1;
  return g.map((c) => c / l);
};

/** Surface nets: one vertex in every cell the surface passes through. */
function mesh(f, lo, hi, step) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 1);
  const field = new Float32Array(n[0] * n[1] * n[2]);
  const id = (x, y, z) => x + n[0] * (y + n[1] * z);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) field[id(x, y, z)] = f([lo[0] + x * step, lo[1] + y * step, lo[2] + z * step]);
  const at = new Map();
  const verts = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1, (k >> 1) & 1, k >> 2]);
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const v = corners.map(([a, b, c]) => field[id(x + a, y + b, z + c)]);
    if (v.every((q) => q > 0) || v.every((q) => q <= 0)) continue;
    const sum = [0, 0, 0];
    let count = 0;
    for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
      const j = i | bit;
      if (j === i || v[i] > 0 === v[j] > 0) continue;
      const t = v[i] / (v[i] - v[j]);
      for (let k = 0; k < 3; k++) sum[k] += corners[i][k] + (corners[j][k] - corners[i][k]) * t;
      count++;
    }
    let p = [x, y, z].map((c, k) => lo[k] + (c + sum[k] / count) * step);
    // Settle onto the true surface.
    for (let k = 0; k < 2; k++) {
      const g = gradient(f, p);
      const d = clamp(f(p), -step * 0.3, step * 0.3);
      p = p.map((c, i) => c - g[i] * d);
    }
    at.set(id(x, y, z), verts.length);
    verts.push(p);
  }
  const faces = [];
  const step3 = [1, n[0], n[0] * n[1]];
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const here = id(x, y, z);
    for (let a = 0; a < 3; a++) {
      const inside = field[here] <= 0;
      if (inside === field[here + step3[a]] <= 0) continue;
      const [u, w] = [step3[(a + 1) % 3], step3[(a + 2) % 3]];
      const q = [here - u - w, here - w, here, here - u].map((k) => at.get(k));
      const [i, j, k, l] = inside ? q : [...q].reverse();
      faces.push(i, j, k, i, k, l);
    }
  }
  return { verts, faces };
}

/** How open the surface is to the light around it, from 0 to 1. */
function light(f, p, n) {
  let shade = 0;
  for (const [d, w] of [[0.25, 1.1], [0.6, 0.7], [1.2, 0.36], [2.2, 0.16]]) shade += w * Math.max(0, d - f(p.map((c, i) => c + n[i] * d)));
  return clamp(1 - shade);
}

function skin(p) {
  let nearest = 99;
  let who = 0;
  DIGITS.forEach((f, i) => {
    const d = Math.min(...[0, 1, 2].map((k) => cone(p, f.joints[k], f.joints[k + 1], f.width[k], f.width[k + 1])[0]));
    if (d < nearest) [nearest, who] = [d, i];
  });
  const f = DIGITS[who];
  const out = [];
  // Along the digit, each joint hands over from one bone to the next.
  const s = [0, 1, 2].reduce((t, i) => t + (p[i] - f.at[i]) * f.axes[1][i], 0);
  const ends = [0, f.bones[0], f.bones[0] + f.bones[1]];
  const soft = [who === 4 ? 1.5 : 0.95, 0.62, 0.55];
  const past = ends.map((e, k) => {
    const t = clamp((s - e) / soft[k] / 2 + 0.5);
    return t * t * (3 - 2 * t);
  });
  const near = who === 4 ? clamp(1 - (nearest - 0.25) / 1.1) : clamp(1 - (nearest - 0.3) / 0.7);
  const hand = past[0] * near;
  const wrist = clamp((WRIST[1] - p[1]) / 2.4 + 0.5);
  out.push([0, (1 - hand) * wrist], [1, (1 - hand) * (1 - wrist)]);
  out.push([boneOf(who, 0), hand * (1 - past[1])], [boneOf(who, 1), hand * past[1] * (1 - past[2])], [boneOf(who, 2), hand * past[1] * past[2]]);
  const best = out.sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = best.reduce((t, [, w]) => t + w, 0);
  return best.map(([b, w]) => [b, w / sum]);
}

function pack({ verts, faces }, f, masks, weights) {
  const b64 = (typed) => Buffer.from(typed.buffer).toString('base64');
  const normals = verts.map((p) => gradient(f, p));
  const looks = verts.flatMap((p, i) => [...masks(p, normals[i]).map((m) => Math.round(clamp(m, -1, 1) * 127)), Math.round(light(f, p, normals[i]) * 127)]);
  const out = {
    position: b64(new Int16Array(verts.flat().map((c) => Math.round(c * 800)))),
    normal: b64(new Int8Array(normals.flat().map((c) => Math.round(c * 127)))),
    looks: b64(new Int8Array(looks)),
    index: b64(new Uint16Array(faces)),
  };
  if (weights) {
    const all = verts.map(weights);
    out.bones = b64(new Uint8Array(all.flatMap((w) => w.map(([b]) => b))));
    out.weights = b64(new Uint8Array(all.flatMap((w) => w.map(([, x]) => Math.round(x * 255)))));
  }
  return out;
}

const hand = mesh(glove, [-5.4, -13.8, -3], [9.4, 11.6, 5.4], 0.27);
const arm = mesh(sleeve, [-7.6, -39, -7.2], [7.6, -11, 7.2], 0.62);
if (Math.max(hand.verts.length, arm.verts.length) > 65535) throw new Error('too many points');
// Masks are distances to the edge of a patch, so its outline stays crisp: guards
// and strap, leather.
const patch = (p, n) => [Math.max((0.13 - guards(p)) * 3, 1 - Math.abs(p[1] + 10.6)), leather(p, n)];
const hem = (p) => [(13.35 + p[1]) * 1, -1];
const text = `// Written by scripts/sculpt.mjs. Do not edit.
export const glove = ${JSON.stringify(pack(hand, glove, patch, skin))};
export const sleeve = ${JSON.stringify(pack(arm, sleeve, hem))};
`;
writeFileSync(new URL('../src/handmesh.js', import.meta.url), text);
console.log('glove', hand.verts.length, 'points', hand.faces.length / 3, 'triangles; sleeve', arm.verts.length, arm.faces.length / 3, ';', (text.length / 1024) | 0, 'KB');
