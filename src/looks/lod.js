// Less detail far away. Every merged region and every group of copies carries
// simpler versions of itself in the same buffers: only the list of triangles
// changes. Each step lets corners move by up to so many units, and a step is
// used only where that is about a pixel or two on the screen.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';

export const STEPS = [10, 22, 48, 100, 210, 440, 900]; // units
const known = new WeakMap();

/** A list of triangles for so many corners, in half the memory where they can be counted in two bytes. */
export const listOf = (length, corners) => (corners <= 65535 ? new Uint16Array(length) : new Uint32Array(length));

/**
 * Lets go of the page's own copy once the graphics card has it: a big map would otherwise lie in
 * memory twice, and an iPhone closes a page that takes too much. Only for what is drawn as it is.
 */
export const handOff = (attribute) => attribute.onUpload(function () {
  this.array = null;
});

/** Triangles of a geometry with everything inside a cube of `cell` pulled together. */
export function coarse(geo, cell, soft = false) {
  const { position, normal } = geo.attributes;
  const n = position.count;
  const index = geo.index?.array;
  const total = index ? index.length : n;
  // On something with hard edges each side keeps its own corners, so that it stays as bright as it was.
  let info = known.get(geo);
  if (!info) known.set(geo, (info = { hard: hard(position, normal), steps: new Map() }));
  const main = new Map(); // cube: the corner that stands for it
  const own = new Map(); // cube and side: the same, for that side
  const to = new Uint32Array(n);
  const place = new Array(n);
  const off = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [position.getX(i) / cell[0], position.getY(i) / cell[1], position.getZ(i) / cell[2]];
    const [a, b, c] = [Math.round(x), Math.round(y), Math.round(z)];
    const id = (place[i] = (a + 4096) * 67108864 + (b + 4096) * 8192 + c + 4096);
    off[i] = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2;
    const best = main.get(id);
    if (best === undefined || off[i] < off[best] - 1e-6) main.set(id, i);
  }
  if (info.hard && !soft) {
    const side = (i) => {
      const [x, y, z] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
      const [a, b, c] = [Math.abs(x), Math.abs(y), Math.abs(z)];
      return a > b && a > c ? (x > 0 ? 0 : 1) : b > c ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
    };
    const gap = (i, m) => (position.getX(i) - position.getX(m)) ** 2 + (position.getY(i) - position.getY(m)) ** 2 + (position.getZ(i) - position.getZ(m)) ** 2;
    const keys = new Array(n);
    for (let i = 0; i < n; i++) {
      const id = (keys[i] = place[i] * 6 + side(i));
      const m = main.get(place[i]);
      const best = own.get(id);
      if (best === undefined || gap(i, m) < gap(best, m)) own.set(id, i);
    }
    for (let i = 0; i < n; i++) to[i] = own.get(keys[i]);
  } else for (let i = 0; i < n; i++) to[i] = main.get(place[i]);
  const out = [];
  for (let k = 0; k < total; k += 3) {
    const [a, b, c] = index ? [index[k], index[k + 1], index[k + 2]] : [k, k + 1, k + 2];
    // Gone, once two of its corners are in one cube.
    if (place[a] === place[b] || place[b] === place[c] || place[a] === place[c]) continue;
    out.push(to[a], to[b], to[c]);
  }
  return out;
}

function hard(position, normal) {
  const first = new Map();
  let sharp = 0;
  const n = Math.min(position.count, 600);
  for (let i = 0; i < n; i++) {
    const id = `${position.getX(i).toFixed(3)} ${position.getY(i).toFixed(3)} ${position.getZ(i).toFixed(3)}`;
    const k = first.get(id);
    if (k === undefined) first.set(id, i);
    else if (normal.getX(i) * normal.getX(k) + normal.getY(i) * normal.getY(k) + normal.getZ(i) * normal.getZ(k) < 0.9) sharp++;
  }
  return sharp > n * 0.05;
}

/** A geometry's triangles at every step, for copies of about this size: [all of them, step 1, ...]. */
export function stepsOf(geo, scale) {
  // Sizes that are close share their steps: those of the biggest.
  const size = scale.map((s) => 2 ** (Math.ceil(Math.log2(Math.max(1e-6, Math.abs(s))) * 2) / 2));
  const key = size.join();
  if (!known.get(geo)) known.set(geo, { hard: hard(geo.attributes.position, geo.attributes.normal), steps: new Map() });
  const { steps } = known.get(geo);
  if (!steps.has(key)) {
    const n = geo.index ? geo.index.count : geo.attributes.position.count;
    const all = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
    const list = [all];
    for (const far of STEPS) {
      const last = list.at(-1);
      const next = last.length ? coarse(geo, size.map((s) => far / s)) : last;
      list.push(next.length < last.length ? next : last);
    }
    steps.set(key, list);
  }
  return steps.get(key);
}

/** Which part of a mesh's triangles to draw at which step. */
export const setRanges = (mesh, ranges) => (mesh.userData.ranges = ranges);

/** One geometry that is `near` up close and `far` from the given step on, for shapes that can be made with less. */
export function twoWays(near, far, step) {
  const geo = mergeGeometries([near, far].map((g) => {
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) if (g.attributes[name]) out.setAttribute(name, g.attributes[name]);
    const n = g.attributes.position.count;
    out.setIndex(g.index ?? [...Array(n).keys()]);
    return out;
  }));
  const [a, b] = [near, far].map((g) => g.index?.count ?? g.attributes.position.count);
  return { geo, ranges: Array.from({ length: STEPS.length + 1 }, (_, k) => (k < step ? [0, a] : [a, b])) };
}

/** The same buffers, with a part to draw of its own. */
export function own(geo) {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) out.setAttribute(name, a);
  out.setIndex(geo.index);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  out.boundingSphere = geo.boundingSphere;
  return out;
}

/** Gives groups of copies their steps, splitting those that go all along the course. */
export function lighten(world) {
  const found = [];
  world.traverse((o) => {
    if (o.isInstancedMesh && !o.userData.ranges && o.geometry.attributes.normal) found.push(o);
  });
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  for (const mesh of found) {
    const { geometry: geo } = mesh;
    const n = geo.index ? geo.index.count : geo.attributes.position.count;
    if ((n / 3) * mesh.count < 600 || !mesh.frustumCulled) continue;
    // The biggest copy decides, so that none is ever simpler than it may be.
    const most = [0, 0, 0];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      s.setFromMatrixScale(m);
      s.toArray().forEach((x, k) => (most[k] = Math.max(most[k], x)));
    }
    const steps = stepsOf(geo, most);
    const total = steps.reduce((sum, l, i) => sum + (i && l === steps[i - 1] ? 0 : l.length), 0);
    const index = listOf(total, geo.attributes.position.count);
    const ranges = [];
    let o = 0;
    steps.forEach((l, i) => {
      if (i && l === steps[i - 1]) return ranges.push(ranges[i - 1]);
      index.set(l, o);
      ranges.push([o, l.length]);
      o += l.length;
    });
    // The same buffers, with its own list of triangles.
    const own = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes)) own.setAttribute(name, a);
    own.setIndex(handOff(new THREE.BufferAttribute(index, 1)));
    own.boundingSphere = geo.boundingSphere;
    own.boundingBox = geo.boundingBox;
    mesh.geometry = own;
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    setRanges(mesh, ranges);
  }
}

/** Everything in a world that has steps. */
export function steppedIn(world) {
  const list = [];
  world.traverse((o) => {
    if (o.userData.ranges) list.push({ mesh: o, ball: o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere, step: -1 });
  });
  return list;
}

const at = new THREE.Vector3();
/**
 * Picks every step for this frame. reach: how many units away one unit of change may be shown.
 * dens: how thick the air is. What the mist has half hidden may be simpler still.
 */
export function pickSteps(list, eye, reach, dens = 0) {
  for (const l of list) {
    let d = Math.max(0, at.copy(l.ball.center).applyMatrix4(l.mesh.matrixWorld).distanceTo(eye) - l.ball.radius);
    d /= Math.max(0.2, Math.exp(-((d * dens) ** 1.25))); // as inAir in kit.js
    let k = 0;
    while (k < STEPS.length && STEPS[k] * reach * (k < l.step ? 0.92 : 1) < d) k++;
    if (k === l.step) continue;
    l.step = k;
    const [from, count] = l.mesh.userData.ranges[k];
    l.mesh.geometry.setDrawRange(from, count);
    l.mesh.layers.mask = count ? 1 : 0; // nothing left of it from here
  }
}
