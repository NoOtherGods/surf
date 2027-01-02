// Finds what is near a moving player among thousands of solids.
import { dot } from './physics.js';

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
    const x0 = Math.min(p[0], q[0]) - REACH;
    const y0 = Math.min(p[1], q[1]) - REACH;
    const z0 = Math.min(p[2], q[2]) - REACH;
    const x1 = Math.max(p[0], q[0]) + REACH;
    const y1 = Math.max(p[1], q[1]) + REACH;
    const z1 = Math.max(p[2], q[2]) + REACH;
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
