// Arcadia: an original course in the spirit of surf_utopia. Huge halls, ridge
// ramps to ride on either side, long curves, split paths and big drops. The
// layout below is a list of pieces swept along one path; nothing is taken from
// the original map.
import { add, dot, forwardOf, rightOf, makeBrush, hullOffset, normalize, cross } from './physics.js';
import { BrushTree } from './bsp.js';

const rad = (d) => (d * Math.PI) / 180;

// ridge: a long roof shape, ridden on either side. lanes: ridges side by side.
// curve: a banked wall on the outside of a turn, positive to the left.
// gap: open air between them. tilt: downhill slope in degrees, start to end.
const PIECES = [
  { type: 'gap', len: 500, drop: 260 },
  { type: 'ridge', name: 'The plunge', len: 5600, tilt: [25, 2], face: 1000 },
  { type: 'gap', len: 700, drop: 230 },
  { type: 'ridge', name: 'Long hall', len: 4200, tilt: [8, 5], face: 900 },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'West curve', turn: 90, radius: 4400, tilt: 6, face: 1200 },
  { type: 'gap', len: 1000, drop: 320 },
  { type: 'lanes', name: 'Twin ridges', len: 4400, tilt: [9, 5], face: 760, lanes: [-680, 680] },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'The horseshoe', turn: -150, radius: 4600, tilt: 5, face: 1250 },
  { type: 'gap', len: 700, drop: 300 },
  { type: 'ridge', name: 'First step', len: 1900, tilt: [9, 6], face: 820 },
  { type: 'gap', len: 700, drop: 300 },
  { type: 'ridge', name: 'Second step', len: 1900, tilt: [9, 6], face: 780 },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'Last curve', turn: 120, radius: 5200, tilt: 6, face: 1250 },
  { type: 'gap', len: 800, drop: 300 },
  { type: 'ridge', name: 'The way out', len: 5200, tilt: [16, 1], face: 900 },
  { type: 'gap', len: 2600, drop: 1000 },
  { type: 'end', len: 1600 },
];
const SLOPE = 52; // degrees, of every ramp face
const HALL = 1650; // half the width of a hall
const FLOOR = 1250; // below the path
const ROOF = 1500; // above it
const NOSE = 1500; // ridges rise out of a low tip, so clipping one glances off

const STONE = [196, 176, 200];
const DEEP = [88, 74, 118];
const TEAL = [36, 140, 150];
const CORAL = [226, 84, 78];
const RAMP = [250, 226, 196];
const GLASS = [170, 230, 230];

/** Points along the course, with the direction there and the piece it is in. */
function layPath() {
  const path = [{ p: [0, 0, 0], yaw: 0, piece: -1, at: 0 }];
  PIECES.forEach((piece, index) => {
    const len = piece.type === 'curve' ? Math.abs(rad(piece.turn)) * piece.radius : piece.len;
    const steps = Math.ceil(len / (piece.type === 'curve' ? 480 : 420));
    for (let i = 1; i <= steps; i++) {
      const last = path.at(-1);
      const yaw = last.yaw + (piece.turn ? rad(piece.turn) / steps : 0);
      const t = (i - 0.5) / steps;
      let down;
      if (piece.type === 'gap') down = (piece.drop * (2 * i - 1)) / (steps * steps);
      else if (piece.type === 'end') down = 0;
      else {
        const [a, b] = [piece.tilt].flat();
        down = Math.tan(rad(b === undefined ? a : a + (b - a) * t)) * (len / steps);
      }
      const f = forwardOf((yaw + last.yaw) / 2);
      path.push({ p: add(add(last.p, f, len / steps), [0, -1, 0], down), yaw, piece: index, at: last.at + len / steps });
    }
  });
  return path;
}

/** Convex solid between two matching outlines. Twisted sides are split outward. */
function loft(a, b, extra) {
  const n = a.length;
  const verts = [...a, ...b];
  const faces = [a.map((_, i) => i), b.map((_, i) => n + i)];
  const centre = verts.reduce((s, v) => add(s, v, 1 / verts.length), [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const q = [i, (i + 1) % n, n + ((i + 1) % n), n + i];
    const [v0, v1, v2, v3] = q.map((k) => verts[k]);
    let normal = normalize(cross(add(v1, v0, -1), add(v2, v0, -1)));
    if (dot(normal, add(centre, v0, -1)) > 0) normal = normal.map((c) => -c);
    const off = dot(normal, add(v3, v0, -1));
    if (Math.abs(off) < 0.01) faces.push(q);
    else if (off < 0) faces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    else faces.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
  }
  return makeBrush(verts, faces, extra);
}

/** Collects coloured triangles into chunks that can be culled. */
class Builder {
  chunks = new Map();

  add(key, kind, corners, colour, outward) {
    const id = `${key} ${kind}`;
    if (!this.chunks.has(id)) this.chunks.set(id, { kind, p: [], c: [], n: [], i: [] });
    const chunk = this.chunks.get(id);
    for (let k = 1; k < corners.length - 1; k++) {
      const tri = [corners[0], corners[k], corners[k + 1]];
      let n = cross(add(tri[1], tri[0], -1), add(tri[2], tri[0], -1));
      if (Math.hypot(...n) < 1) continue;
      n = normalize(n);
      if (dot(n, outward) < 0) {
        n = n.map((c) => -c);
        tri.reverse();
      }
      // Low sun from ahead and to the left, and light from the sky.
      const light = 0.58 + 0.26 * Math.max(0, n[1]) + 0.3 * Math.max(0, dot(n, [-0.52, 0.45, -0.72]));
      for (const v of tri) {
        chunk.i.push(chunk.p.length / 3);
        chunk.p.push(...v);
        chunk.n.push(...n.map((c) => Math.round(c * 127)));
        chunk.c.push(...colour.map((c) => Math.min(255, Math.round(c * light))));
      }
    }
  }

  meshes() {
    return [...this.chunks.values()].map(({ kind, p, c, n, i }) => ({
      kind,
      position: new Float32Array(p),
      colour: new Uint8Array(c),
      normal: new Int8Array(n),
      index: new Uint32Array(i),
    }));
  }
}

export function buildArcadia() {
  const path = layPath();
  const brushes = [];
  const out = new Builder();
  /** A point beside the path: right and up from it. */
  const at = (s, right, up) => add(add(s.p, rightOf(s.yaw), right), [0, 1, 0], up);
  const collide = (a, b) => {
    const brush = loft(a, b, { kind: 'world' });
    for (let k = 0; k < 3; k++) {
      (brush.lo ??= [])[k] = Math.min(...brush.verts.map((v) => v[k]));
      (brush.hi ??= [])[k] = Math.max(...brush.verts.map((v) => v[k]));
    }
    brushes.push(brush);
    return brush;
  };
  const solid = (a, b, key, colour, kind = 0) => {
    const brush = collide(a, b);
    if (!colour) return;
    const centre = brush.verts.reduce((s, v) => add(s, v, 1 / brush.verts.length), [0, 0, 0]);
    for (const f of brush.faces) {
      const v = f.map((i) => brush.verts[i]);
      out.add(key, kind, v, colour, add(v[0], centre, -1));
    }
  };

  // A ramp is many short solids. A rider pressed against one would catch the
  // exposed end of the next, so neighbours overlap: a piece reaches back into
  // the last one where that hides its end, and otherwise the last reaches on.
  const REACH = 80;
  const runs = new Map(); // lane: the outlines of a ramp so far
  const ramp = (lane, a, b, key) => {
    if (!runs.has(lane)) runs.set(lane, []);
    runs.get(lane).push([a, b]);
    const centre = [...a, ...b].reduce((s, v) => add(s, v, 1 / (a.length * 2)), [0, 0, 0]);
    for (const f of loft(a, b).faces) {
      const v = f.map((i) => [...a, ...b][i]);
      out.add(key, 0, v, RAMP, add(v[0], centre, -1));
    }
  };
  const stretch = (from, to, by) => from.map((v, i) => {
    const d = add(v, to[i], -1);
    return add(v, d, by / Math.hypot(...d));
  });
  const closeRamps = () => {
    for (const run of runs.values()) {
      const ends = run.map(([a, b]) => [a, b]);
      for (let i = 1; i < run.length; i++) {
        const back = stretch(run[i][0], run[i][1], REACH);
        const last = loft(...run[i - 1]);
        // The rideable faces: steep, and leaning up.
        const faces = last.planes.filter(({ n }) => n[1] > 0.3 && n[1] < 0.95);
        const hidden = back.slice(0, 3).every((v) => faces.every(({ n, d }) => dot(v, n) - d - hullOffset(n) < 0.05));
        if (hidden) ends[i][0] = back;
        else {
          ends[i - 1][1] = stretch(run[i - 1][1], run[i - 1][0], REACH);
          ends[i][0] = stretch(run[i][0], run[i][1], -REACH / 2); // tucked under it
        }
      }
      for (const [a, b] of ends) collide(a, b);
    }
    runs.clear();
  };

  const tan = Math.tan(rad(SLOPE));
  const ridge = (s, face, lane, size) => {
    const half = face / tan;
    const base = -face / 2;
    return [at(s, lane - half * size, base), at(s, lane, base + face * size), at(s, lane + half * size, base)];
  };
  const bank = (s, face, side) => {
    const half = face / tan / 2;
    return [at(s, -half * side, -face / 2), at(s, half * side, face / 2), at(s, (half + 30) * side, face / 2), at(s, (half + 30) * side, -face / 2)];
  };

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const piece = PIECES[b.piece];
    const key = i >> 3;
    // Ramps
    if (piece.type === 'ridge' || piece.type === 'lanes') {
      const begun = path.findIndex((s) => s.piece === b.piece) - 1;
      const size = (s) => (b.piece === 1 ? 1 : Math.min(1, 0.68 + (0.32 * (s.at - path[begun].at)) / NOSE));
      for (const lane of piece.lanes ?? [0]) ramp(lane, ridge(a, piece.face, lane, size(a)), ridge(b, piece.face, lane, size(b)), key);
    } else if (piece.type === 'curve') {
      const side = Math.sign(piece.turn);
      ramp(0, bank(a, piece.face, side), bank(b, piece.face, side), key);
    } else closeRamps();

    // The hall: solid walls, floor and roof beams, painted in bands.
    for (const side of [-1, 1]) {
      const box = (s) => [at(s, side * HALL, -FLOOR), at(s, side * HALL, ROOF), at(s, side * (HALL + 60), ROOF), at(s, side * (HALL + 60), -FLOOR)];
      solid(box(a), box(b), key, null);
      const inward = rightOf(a.yaw).map((c) => -c * side);
      const bands = [
        [-FLOOR, -700, DEEP], [-700, -640, CORAL], [-640, 380, STONE], [380, 440, CORAL],
        [440, 900, (i >> 1) % 3 ? TEAL : DEEP], [900, 960, CORAL], [960, ROOF, STONE],
      ];
      for (const [lo, hi, colour] of bands) {
        // Tall windows in the upper wall, every few steps.
        const window = lo === 960 && i % 4 < 2;
        out.add(key, window ? 1 : 0, [at(a, side * HALL, lo), at(b, side * HALL, lo), at(b, side * HALL, hi), at(a, side * HALL, hi)], window ? GLASS : colour, inward);
      }
    }
    const slab = (s) => [at(s, -HALL, -FLOOR), at(s, HALL, -FLOOR), at(s, HALL, -FLOOR - 60), at(s, -HALL, -FLOOR - 60)];
    solid(slab(a), slab(b), key, null);
    out.add(key, 0, [at(a, -HALL, -FLOOR), at(a, HALL, -FLOOR), at(b, HALL, -FLOOR), at(b, -HALL, -FLOOR)], DEEP, [0, 1, 0]);
    if (i % 4 === 0) {
      const f = forwardOf(b.yaw);
      const beam = (d) => [[-HALL, ROOF], [HALL, ROOF], [HALL, ROOF - 130], [-HALL, ROOF - 130]].map(([x, y]) => add(at(b, x, y), f, d));
      solid(beam(-70), beam(70), key, i % 8 ? STONE : CORAL);
    }
  }

  // Start: a ledge over the left side of the first ridge, with a wall behind.
  const first = path[0];
  const f0 = forwardOf(0);
  const ledge = (d) => [[-HALL, 0], [HALL, 0], [HALL, -90], [-HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
  solid(ledge(-700), ledge(0), 0, TEAL);
  const back = (d) => [[-HALL, ROOF], [HALL, ROOF], [HALL, -90], [-HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
  solid(back(-760), back(-700), 0, STONE);
  for (const side of [-1, 1]) {
    const wall = (d) => [[side * HALL, ROOF], [side * (HALL + 60), ROOF], [side * (HALL + 60), -90], [side * HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
    solid(wall(-700), wall(0), 0, STONE);
  }

  // Finish: a glowing sheet across the last hall, and an end wall beyond it.
  const lastPiece = PIECES.length - 1;
  const gateAt = path.findIndex((s) => s.piece === lastPiece) - 1;
  const sheet = (s, top = ROOF) => [at(s, -HALL, -FLOOR), at(s, HALL, -FLOOR), at(s, HALL, top), at(s, -HALL, top)];
  // Taller than it looks, so flying in fast and high still counts.
  const end = loft(sheet(path[gateAt], ROOF + 3000), sheet(path.at(-1), ROOF + 3000), { kind: 'end' });
  const gate = path[gateAt];
  out.add('gate', 1, sheet(gate), CORAL, forwardOf(gate.yaw).map((c) => -c));
  const last = path.at(-1);
  const f = forwardOf(last.yaw);
  solid(sheet(last), sheet(last).map((v) => add(v, f, 60)), 'gate', TEAL);

  const ramps = PIECES.map((p, i) => (p.name ? i : -1)).filter((i) => i >= 0);
  const nearest = (pos) => {
    let best = path[0];
    let gap = Infinity;
    for (const s of path) {
      const d = (s.p[0] - pos[0]) ** 2 + (s.p[1] - pos[1]) ** 2 + (s.p[2] - pos[2]) ** 2;
      if (d < gap) [best, gap] = [s, d];
    }
    return best;
  };

  return {
    id: 'arcadia',
    start: { pos: at(first, -470, 1).map((c, i) => c - f0[i] * 160), yaw: 0 },
    run: 600,
    respawnSpeed: 1300,
    brushes: new BrushTree(brushes),
    meshes: out.meshes(),
    ramp: [0.24, 0.14, 0.12], // how far slopes are lifted from the walls
    ends: [end],
    fails: [],
    pushes: [],
    path,
    pieces: PIECES,
    nearest,
    /** Under the ramps there is only floor. */
    tooLow: (pos) => pos[1] < nearest(pos).p[1] - FLOOR + 330,
    sections: ramps.length,
    sectionAt: (pos) => ramps.indexOf(nearest(pos).piece),
  };
}
