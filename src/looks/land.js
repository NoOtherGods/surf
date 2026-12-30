// Ground that follows a course: a valley always clear of the riders, rising to
// a crest on both sides, in fine squares near the course and coarse ones far off.
import * as THREE from 'three';
import { fbm, mix, smooth, clamp } from './kit.js';
import { still } from './scenery.js';

/**
 * low: how far under the course the ground stays. wide: half the valley floor.
 * steep: how fast the sides rise. crest: how high above the course they stop.
 * step: height of terraces. shape(x, z, h, near): a last say over every height.
 */
export function terrain(way, { seed = 1, low, wide, steep, crest, rough, step = 0, shape, material, tile = 7200, fine = 24, reach = 26000, close = 8500, uv = false }) {
  const xs = way.path.map((s) => s.p[0]);
  const zs = way.path.map((s) => s.p[2]);
  // Points far away never matter here, and a point every few steps is plenty.
  const pts = way.path.filter((s, i) => i % Math.max(1, Math.round(420 / (way.length / way.path.length))) === 0).map((s) => s.p);
  const near = new Map();
  let built = false;
  const around = (x, z) => {
    const [i, j] = [Math.round(x / 7200), Math.round(z / 7200)];
    const id = `${i} ${j}`;
    if (!near.has(id)) {
      const list = pts.map((p) => [p, Math.hypot(p[0] - i * 7200, p[2] - j * 7200)]);
      const best = Math.min(...list.map((q) => q[1]));
      near.set(id, list.filter((q) => q[1] < Math.max(24000, best + 15000)).map((q) => q[0]));
    }
    return near.get(id);
  };
  const cache = new Map();
  const height = (x, z) => {
    const id = Math.round(x) * 1e6 + Math.round(z);
    const had = cache.get(id);
    if (had !== undefined) return had;
    // The lowest of what every bit of the course allows.
    let cap = Infinity;
    let best = Infinity;
    let y = 0;
    let [sx, sz] = [0, 0];
    const turn = fbm(x / 2400 + seed, z / 2400, 3);
    const lean = steep * mix(0.55, 1.6, turn);
    for (const p of around(x, z)) {
      const d = Math.sqrt((p[0] - x) ** 2 + (p[2] - z) ** 2);
      cap = Math.min(cap, p[1] + low + Math.max(0, d - wide) * lean);
      if (d < best) {
        best = d;
        y = p[1];
        sx = x - p[0];
        sz = z - p[2];
      }
    }
    const top = y + crest * mix(0.35, 1.25, fbm(x / 9000 + seed * 3, z / 9000, 3)) + rough * (fbm(x / 3000, z / 3000 + seed, 4) - 0.5) * 2 - Math.max(0, best - 9000) * 0.12;
    let h = Math.min(cap, top) + smooth(wide * 0.6, wide * 2, best) * 220 * (fbm(x / 700 + seed, z / 700, 3) - 0.5);
    if (shape) h = Math.min(cap, shape(x, z, h, { d: best, y, side: [sx, sz] }));
    if (step) {
      const k = h / step + 0.6 * fbm(x / 5000, z / 5000, 2);
      const f = k - Math.floor(k);
      h = Math.min(cap + 60, h + (smooth(0.62, 0.98, f) - f) * step * 0.9);
    }
    // While riding it would only grow, and every so often a frame would wait for that.
    if (!built) cache.set(id, h);
    return h;
  };
  const group = new THREE.Group();
  const [x0, x1, z0, z1] = [Math.min(...xs) - reach, Math.max(...xs) + reach, Math.min(...zs) - reach, Math.max(...zs) + reach];
  for (let i = Math.floor(x0 / tile); i <= x1 / tile; i++) {
    for (let j = Math.floor(z0 / tile); j <= z1 / tile; j++) {
      const c = [(i + 0.5) * tile, (j + 0.5) * tile];
      const { d } = way.near(...c);
      if (d > reach) continue;
      const n = d < close ? fine : Math.round(d < close * 1.9 ? fine / 3 : fine / 6);
      group.add(still(patch(i * tile, j * tile, tile, n, height, material, uv)));
    }
  }
  const settle = () => {
    built = true;
    cache.clear();
  };
  return { group, height, settle };
}

function patch(x0, z0, size, n, height, material) {
  const w = n + 3; // one more row each way, bent down as a skirt
  const p = new Float32Array(w * w * 3);
  const nrm = new Float32Array(w * w * 3);
  const s = size / n;
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) {
      const [a, b] = [clamp(i - 1, 0, n), clamp(j - 1, 0, n)];
      const [x, z] = [x0 + a * s, z0 + b * s];
      const edge = a !== i - 1 || b !== j - 1;
      const o = (j * w + i) * 3;
      p[o] = x;
      p[o + 1] = height(x, z) - (edge ? s * 1.5 : 0);
      p[o + 2] = z;
      const e = s * 0.75;
      const g = [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)];
      const l = Math.hypot(...g);
      nrm.set(g.map((c) => c / l), o);
    }
  }
  const index = new Uint16Array((w - 1) ** 2 * 6);
  let k = 0;
  for (let j = 0; j < w - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      const flip = Math.abs(p[a * 3 + 1] - p[(a + w + 1) * 3 + 1]) < Math.abs(p[(a + 1) * 3 + 1] - p[(a + w) * 3 + 1]);
      index.set(flip ? [a, a + w, a + w + 1, a, a + w + 1, a + 1] : [a, a + w, a + 1, a + 1, a + w, a + w + 1], k);
      k += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
