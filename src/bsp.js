// Loads a map converted by scripts/import_bsp.py.
import { hullOffset, dot } from './physics.js';

const REACH = 80; // the hull plus a little, around a brush

/** Finds the few brushes near a movement among thousands. */
export class BrushTree {
  constructor(brushes) {
    this.brushes = brushes;
    this.found = [];
    this.stack = [];
    this.root = this.build(brushes.map((_, i) => i));
  }

  build(ids) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const i of ids) {
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], this.brushes[i].lo[a]);
        hi[a] = Math.max(hi[a], this.brushes[i].hi[a]);
      }
    }
    if (ids.length <= 6) return { lo, hi, ids };
    const axis = [0, 1, 2].reduce((m, a) => (hi[a] - lo[a] > hi[m] - lo[m] ? a : m), 0);
    const mid = (i) => this.brushes[i].lo[axis] + this.brushes[i].hi[axis];
    ids.sort((a, b) => mid(a) - mid(b));
    const half = ids.length >> 1;
    return { lo, hi, a: this.build(ids.slice(0, half)), b: this.build(ids.slice(half)) };
  }

  near(p, q) {
    const { found, stack } = this;
    found.length = 0;
    const [x0, y0, z0] = [Math.min(p[0], q[0]) - REACH, Math.min(p[1], q[1]) - REACH, Math.min(p[2], q[2]) - REACH];
    const [x1, y1, z1] = [Math.max(p[0], q[0]) + REACH, Math.max(p[1], q[1]) + REACH, Math.max(p[2], q[2]) + REACH];
    stack.push(this.root);
    while (stack.length) {
      const n = stack.pop();
      if (n.lo[0] > x1 || n.hi[0] < x0 || n.lo[1] > y1 || n.hi[1] < y0 || n.lo[2] > z1 || n.hi[2] < z0) continue;
      if (n.ids) for (const i of n.ids) found.push(this.brushes[i]);
      else stack.push(n.a, n.b);
    }
    return found;
  }
}

/** Is the player's hull at p touching this volume? */
export function inside({ planes }, p) {
  for (let i = 0; i < planes.length; i++) if (!(dot(p, planes[i].n) <= planes[i].d)) return false;
  return true;
}

/** Maps are stored as gzip in base64. */
export async function unpackMap(text) {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function readMap(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0) !== 0x53555246) throw new Error('Not a converted map');
  const size = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
  const part = (name, Type) => new Type(buffer, 8 + size + head.parts[name][0], head.parts[name][1]);

  const flat = part('planes', Float32Array);
  const planes = [];
  for (let i = 0; i < flat.length; i += 4) {
    const n = [flat[i], flat[i + 1], flat[i + 2]];
    const l = Math.hypot(...n);
    for (let a = 0; a < 3; a++) n[a] /= l;
    planes.push({ n, d: flat[i + 3] / l - hullOffset(n), face: flat[i + 3] / l });
  }
  const counts = part('counts', Uint8Array);
  const sides = part('sides', Uint32Array);
  const brushes = [];
  let at = 0;
  for (const count of counts) {
    const brush = { kind: 'world', planes: [], lo: [-1e6, -1e6, -1e6], hi: [1e6, 1e6, 1e6] };
    for (let i = 0; i < count; i++) {
      const plane = planes[sides[at++]];
      brush.planes.push(plane);
      for (let a = 0; a < 3; a++) {
        if (plane.n[a] > 0.9999) brush.hi[a] = plane.face;
        if (plane.n[a] < -0.9999) brush.lo[a] = -plane.face;
      }
    }
    brushes.push(brush);
  }
  const triggers = head.triggers.map((t) => ({ ...t, planes: t.planes.map((i) => planes[i]) }));
  const meshes = head.meshes.map((kind, i) => ({
    kind, // 0 solid, 1 glass, 2 water, 3 neon tiles
    position: part(`p${i}`, Int16Array),
    colour: part(`c${i}`, Uint8Array),
    normal: part(`n${i}`, Int8Array),
    index: part(`i${i}`, Uint32Array),
    tile: kind === 3 ? part(`u${i}`, Float32Array) : null,
  }));
  return { brushes: new BrushTree(brushes), triggers, meshes, spots: head.spots };
}
