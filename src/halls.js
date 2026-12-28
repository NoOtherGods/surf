// Builds a course from a list of pieces swept along one path: ridge ramps to
// ride on either side, banked curves, split paths, boosts and drops, inside
// halls or under open sky. src/levels.js has the lists.
import { TICK, add, dot, forwardOf, rightOf, makeBrush, hullOffset, normalize, cross } from './physics.js';
import { BrushTree } from './bsp.js';

const rad = (d) => (d * Math.PI) / 180;

// ridge: a long roof shape, ridden on either side. lanes: ridges side by side.
// curve: a banked wall on the outside of a turn, positive to the left.
// gap: open air between them. wind: how hard the air there pushes to the right and up. tilt: downhill slope in degrees, start to end.
// slab: one bank to ride, on the left (side -1) or the right (1). off: how far a
// ramp is to the right of the path. A gap with a turn bends the way across it.
// valley: two banks facing each other, under arches. taper: how much of a ridge
// is left at its end. moves: a ridge that slides from side to side, how far and
// how many seconds there and back. slim: the lane of a fork that is narrow but
// boosts. hops: flat blocks that riders bounce over, each { from, to, x, half,
// down, sways }: where along the piece, how far to the right, half its width and
// how far below the start. fall is how much the path itself sinks. slope: how steep a curve's bank is. boost: a ridge that speeds riders up to this.
const SLOPE = 52; // degrees, of every ramp face
const HALL = 1650; // half the width of a hall
const FLOOR = 1250; // below the path
const ROOF = 1500; // above it
const NOSE = 1500; // how long a ridge takes to reach full size
const BLOCK = 110; // how thick a block is
const DIP = 380; // how far the front of a curve, a tunnel or a slab dips

/** How far below the path a ramp hangs, a distance after its start. */
export function dipOf({ type, len, turn, radius }, along) {
  if (!['curve', 'valley', 'slab'].includes(type)) return 0;
  const whole = type === 'curve' ? Math.abs(rad(turn)) * radius : len;
  const reach = Math.min(2200, whole * 0.6);
  return DIP * (reach / 2200) ** 2 * Math.max(0, 1 - along / reach) ** 2;
}

/**
 * Looks. walls: 'hall' has walls, floor and beams, 'canyon' low walls and a
 * floor, 'open' nothing but the ramps over the sea.
 */
export const THEMES = {
  arcadia: {
    walls: 'hall', stone: [196, 176, 200], deep: [88, 74, 118], panel: [36, 140, 150], trim: [226, 84, 78], ramp: [250, 226, 196],
    glass: [170, 230, 230], glow: [255, 214, 90], lift: [0.24, 0.14, 0.12], hop: [[24, 122, 132], [255, 224, 110], [18, 92, 108]],
  },
  saltwind: {
    walls: 'open', stone: [236, 240, 244], deep: [60, 110, 150], panel: [240, 190, 90], trim: [240, 120, 90], ramp: [244, 248, 250],
    glass: [200, 240, 250], glow: [255, 200, 70], lift: [0.26, 0.26, 0.24], hop: [[232, 92, 70], [255, 246, 226], [196, 66, 58]],
    sky: { low: '#d8f0f2', mid: '#7cc6e8', high: '#2a78c0', glow: '#fff6d8', sun: '#fffdf0', at: [-0.35, 0.42, -0.84] },
  },
  nightline: {
    walls: 'hall', stone: [58, 54, 96], deep: [26, 22, 54], panel: [44, 40, 92], trim: [255, 60, 170], ramp: [120, 110, 190],
    glass: [90, 220, 255], glow: [60, 240, 255], lift: [0.1, 0.08, 0.2], bright: true, hop: [[150, 30, 112], [255, 120, 210], [104, 20, 92]],
    sky: { low: '#3b2470', mid: '#1b1548', high: '#070a24', glow: '#7a4cc0', sun: '#f4f0ff', at: [0.3, 0.34, -0.89] },
  },
  ember: {
    walls: 'canyon', stone: [120, 66, 58], deep: [58, 28, 34], panel: [150, 78, 52], trim: [255, 150, 50], ramp: [226, 168, 130],
    glass: [255, 180, 110], glow: [255, 230, 120], lift: [0.26, 0.12, 0.04], hop: [[34, 74, 92], [120, 240, 230], [24, 54, 72]],
    sky: { low: '#e8743a', mid: '#8a2c34', high: '#2a1026', glow: '#ffb45a', sun: '#ffe6b0', at: [0.1, 0.1, -0.99] },
  },
};

/** Points along the course, with the direction there and the piece it is in. */
function layPath(pieces) {
  const path = [{ p: [0, 0, 0], yaw: 0, piece: -1, at: 0 }];
  pieces.forEach((piece, index) => {
    const len = piece.type === 'curve' ? Math.abs(rad(piece.turn)) * piece.radius : piece.len;
    const steps = Math.ceil(len / (piece.type === 'curve' ? 480 : 420));
    for (let i = 1; i <= steps; i++) {
      const last = path.at(-1);
      const yaw = last.yaw + (piece.turn ? rad(piece.turn) / steps : 0);
      const t = (i - 0.5) / steps;
      let down;
      if (piece.type === 'gap') down = (piece.drop * (2 * i - 1)) / (steps * steps);
      else if (piece.type === 'hops') down = piece.fall / steps;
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
      const light = this.bright && Math.max(...colour) > 230 ? 1 : 0.58 + 0.26 * Math.max(0, n[1]) + 0.3 * Math.max(0, dot(n, [-0.52, 0.45, -0.72]));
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

export function buildHalls({ id, pieces, theme = 'arcadia', respawnSpeed = 1300 }) {
  const look = THEMES[theme];
  const { stone: STONE, deep: DEEP, panel: TEAL, trim: CORAL, ramp: RAMP, glass: GLASS } = look;
  const canyon = look.walls === 'canyon';
  const wallTop = canyon ? 520 : ROOF;
  const path = layPath(pieces);
  const pushes = [];
  const brushes = [];
  const shapes = []; // every stretch of ramp and block as it was meant, for other ways to draw them
  const out = new Builder();
  out.bright = look.bright; // trims and boosts shine in the dark
  /** A point beside the path: right and up from it. */
  const at = (s, right, up) => add(add(s.p, rightOf(s.yaw), right), [0, 1, 0], up);
  const collide = (a, b) => {
    const brush = loft(a, b, { kind: 'world' });
    for (let k = 0; k < 3; k++) {
      (brush.lo ??= [])[k] = Math.min(...brush.verts.map((v) => v[k]));
      (brush.hi ??= [])[k] = Math.max(...brush.verts.map((v) => v[k]));
    }
    if (mover) mover.solids.push(brush);
    else brushes.push(brush);
    return brush;
  };
  let mover = null; // the moving ramp being built, if any
  const movers = [];
  const solid = (a, b, key, colour, kind = 0) => {
    const brush = collide(a, b);
    if (colour) show(brush, key, colour, kind);
  };
  const show = (brush, key, colour, kind = 0) => {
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
  let here = {}; // the stretch being built
  const runs = new Map(); // lane: the outlines of a ramp so far
  const ramp = (lane, a, b, key, colour = RAMP) => {
    if (!runs.has(lane)) runs.set(lane, []);
    runs.get(lane).push([a, b]);
    shapes.push({ ...here, lane, a, b, mover });
    const centre = [...a, ...b].reduce((s, v) => add(s, v, 1 / (a.length * 2)), [0, 0, 0]);
    for (const f of loft(a, b).faces) {
      const v = f.map((i) => [...a, ...b][i]);
      (mover?.out ?? out).add(key, 0, v, colour, add(v[0], centre, -1));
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
    if (mover) {
      movers.push(mover);
      mover = null;
    }
  };

  const tan = Math.tan(rad(SLOPE));
  const ridge = (s, face, lane, size) => {
    const half = face / tan;
    const base = -face / 2;
    return [at(s, lane - half * size, base), at(s, lane, base + face * size), at(s, lane + half * size, base)];
  };
  const bank = (s, face, side, slope = SLOPE, middle = 0) => {
    const half = face / Math.tan(rad(slope)) / 2;
    const x = (r) => middle + r * side;
    return [at(s, x(-half), -face / 2), at(s, x(half), face / 2), at(s, x(half + 30), face / 2), at(s, x(half + 30), -face / 2)];
  };

  /** A point of the path by its distance. */
  const station = (d, i) => {
    while (path[i].at < d && i < path.length - 1) i++;
    const [a, b] = [path[i - 1], path[i]];
    const t = (d - a.at) / (b.at - a.at);
    return { p: add(a.p, add(b.p, a.p, -1), t), yaw: a.yaw + (b.yaw - a.yaw) * t };
  };
  /** Floating blocks to hop over: a bright rim, stripes across the top, and a dark keel. */
  const addBlocks = (piece, index, first) => {
    const start = began[index];
    const top = path[first - 1].p[1];
    for (const block of piece.blocks) {
      const middle = station(start + (block.from + block.to) / 2, first);
      const own = block.sways && { solids: [], out: new Builder(), from: start + block.from, to: start + block.to, right: rightOf(middle.yaw), ...block.sways };
      if (own) own.out.bright = look.bright;
      const paint = own?.out ?? out;
      const bars = Math.max(2, Math.round((block.to - block.from) / 170));
      const y = top - block.down;
      const cut = (k) => {
        const s = station(start + block.from + ((block.to - block.from) * k) / bars, first);
        return (right, down) => [0, 1, 2].map((c) => (c === 1 ? y - down : at(s, block.x + right, 0)[c]));
      };
      const [w, rim] = [block.half, 34];
      const quad = (corners, colour, n) => paint.add(`hop${index}`, 0, corners, colour, n);
      for (let k = 1; k <= bars; k++) {
        const [a, b] = [cut(k - 1), cut(k)];
        const box = (c) => [c(-w, 0), c(w, 0), c(w, BLOCK), c(-w, BLOCK)];
        const brush = loft(box(a), box(b), { kind: 'hop' });
        for (let c = 0; c < 3; c++) {
          (brush.lo ??= [])[c] = Math.min(...brush.verts.map((v) => v[c]));
          (brush.hi ??= [])[c] = Math.max(...brush.verts.map((v) => v[c]));
        }
        (own?.solids ?? brushes).push(brush);
        shapes.push({ piece: index, hop: true, first: k === 1, last: k === bars, a: box(a), b: box(b), mover: own });
        const last = k === 1 || k === bars;
        quad([a(-w + rim, 0), a(w - rim, 0), b(w - rim, 0), b(-w + rim, 0)], last ? look.hop[1] : look.hop[k % 2 ? 0 : 2], [0, 1, 0]);
        for (const side of [-1, 1]) {
          const aside = [a, b].map((c) => add(c(side, 0), c(0, 0), -1));
          quad([a(side * (w - rim), 0), a(side * w, 0), b(side * w, 0), b(side * (w - rim), 0)], look.hop[1], [0, 1, 0]);
          quad([a(side * w, 0), b(side * w, 0), b(side * w, 40), a(side * w, 40)], look.hop[1], aside[0]);
          quad([a(side * w, 40), b(side * w, 40), b(side * w * 0.6, BLOCK), a(side * w * 0.6, BLOCK)], look.deep, aside[0]);
        }
      }
      for (const [c, way] of [[cut(0), -1], [cut(bars), 1]]) {
        const n = forwardOf(middle.yaw).map((v) => v * way);
        quad([c(-w, 0), c(w, 0), c(w, 40), c(-w, 40)], look.hop[1], n);
        quad([c(-w, 40), c(w, 40), c(w * 0.6, BLOCK), c(-w * 0.6, BLOCK)], look.deep, n);
      }
      if (own) movers.push(own);
    }
  };

  const began = pieces.map((_, k) => path[path.findIndex((s) => s.piece === k) - 1].at);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const piece = pieces[b.piece];
    const key = i >> 3;
    // The front of a ramp is small on a ridge and dips on a curve, so clipping
    // it is a bump and not a dead stop.
    const tip = (s, length) => (b.piece === 1 ? 0 : Math.max(0, 1 - (s.at - began[b.piece]) / length));
    const size = (s) => 1 - 0.32 * tip(s, Math.min(NOSE, piece.len / 2));
    const off = piece.off ?? 0; // to the right of the path
    here = { piece: b.piece, from: a.at, to: b.at };
    const low = (s) => ({ ...s, p: add(s.p, [0, -1, 0], dipOf(piece, s.at - began[b.piece])) });
    // Ramps
    if (piece.type === 'ridge' || piece.type === 'lanes') {
      if (piece.moves && !mover) {
        mover = { solids: [], out: new Builder(), from: began[b.piece], to: 0, right: rightOf(b.yaw), ...piece.moves };
        mover.out.bright = look.bright;
      }
      if (mover) mover.to = b.at;
      const narrow = (s) => 1 - (1 - (piece.taper ?? 1)) * Math.min(1, Math.max(0, (s.at - began[b.piece]) / piece.len));
      (piece.lanes ?? [0]).map((lane) => lane + off).forEach((lane, k) => {
        const slim = piece.slim === k;
        const face = (s) => piece.face * (slim ? 0.6 : 1) * narrow(s);
        const striped = (piece.boost && (piece.slim === undefined || slim)) || mover;
        ramp(lane, ridge(a, face(a), lane, size(a)), ridge(b, face(b), lane, size(b)), key, striped && i % 2 ? look.glow : RAMP);
      });
      if (piece.boost) {
        // Everything just above this stretch of the ridge pushes forward.
        const [l, r] = (piece.slim === undefined ? [-900, 900] : [piece.lanes[piece.slim] - 420, piece.lanes[piece.slim] + 420]).map((x) => x + off);
        const box = (s) => [at(s, l, -700), at(s, r, -700), at(s, r, 700), at(s, l, 700)];
        const dir = normalize(add(b.p, a.p, -1));
        pushes.push({ planes: loft(box(a), box(b)).planes, dir, speed: piece.boost, rate: 14 });
      }
    } else if (piece.type === 'valley') {
      const half = piece.face / tan / 2;
      for (const side of [-1, 1]) ramp(side, bank(low(a), piece.face, side, SLOPE, off + half * side), bank(low(b), piece.face, side, SLOPE, off + half * side), key);
      if (i % 2) {
        const f = forwardOf(b.yaw);
        const [x, y] = [half * 2 + 30, piece.face / 2];
        const arch = [[-x, y], [-x * 0.8, y + 420], [-x * 0.35, y + 620], [x * 0.35, y + 620], [x * 0.8, y + 420], [x, y]];
        for (let k = 1; k < arch.length; k++) {
          const bar = (d) => [arch[k - 1], arch[k], [arch[k][0] * 1.08, arch[k][1] + 60], [arch[k - 1][0] * 1.08, arch[k - 1][1] + 60]].map(([r, u]) => add(at(b, off + r, u), f, d));
          show(loft(bar(-30), bar(30)), key, look.glow);
        }
      }
    } else if (piece.type === 'slab') {
      ramp(0, bank(low(a), piece.face, piece.side, SLOPE, off), bank(low(b), piece.face, piece.side, SLOPE, off), key);
    } else if (piece.type === 'curve') {
      const side = Math.sign(piece.turn);
      ramp(0, bank(low(a), piece.face, side, piece.slope), bank(low(b), piece.face, side, piece.slope), key);
    } else {
      closeRamps();
      if (piece.type === 'hops' && b.piece !== path[i - 1].piece) addBlocks(piece, b.piece, i);
    }

    if (look.walls === 'open') continue;

    // The hall: solid walls, floor and roof beams, painted in bands.
    for (const side of [-1, 1]) {
      const box = (s) => [at(s, side * HALL, -FLOOR), at(s, side * HALL, ROOF + 2000), at(s, side * (HALL + 60), ROOF + 2000), at(s, side * (HALL + 60), -FLOOR)];
      solid(box(a), box(b), key, null);
      const inward = rightOf(a.yaw).map((c) => -c * side);
      const bands = [
        [-FLOOR, -700, DEEP], [-700, -640, CORAL], [-640, 380, STONE], [380, 440, CORAL],
        [440, 900, (i >> 1) % 3 ? TEAL : DEEP], [900, 960, CORAL], [960, ROOF, STONE],
      ];
      for (const [lo, top, colour] of bands) {
        const hi = Math.min(top, wallTop);
        if (hi <= lo) continue;
        // Tall windows in the upper wall, every few steps.
        const window = lo === 960 && i % 4 < 2;
        out.add(key, window ? 1 : 0, [at(a, side * HALL, lo), at(b, side * HALL, lo), at(b, side * HALL, hi), at(a, side * HALL, hi)], window ? GLASS : colour, inward);
      }
    }
    const slab = (s) => [at(s, -HALL, -FLOOR), at(s, HALL, -FLOOR), at(s, HALL, -FLOOR - 60), at(s, -HALL, -FLOOR - 60)];
    collide(slab(a), slab(b)).kind = 'floor';
    out.add(key, 0, [at(a, -HALL, -FLOOR), at(a, HALL, -FLOOR), at(b, HALL, -FLOOR), at(b, -HALL, -FLOOR)], DEEP, [0, 1, 0]);
    if (i % 4 === 0 && !canyon) {
      const f = forwardOf(b.yaw);
      const beam = (d) => [[-HALL, ROOF], [HALL, ROOF], [HALL, ROOF - 130], [-HALL, ROOF - 130]].map(([x, y]) => add(at(b, x, y), f, d));
      // Only for show: nobody should lose a run to the ceiling.
      show(loft(beam(-70), beam(70)), key, i % 8 ? STONE : CORAL);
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
  const lastPiece = pieces.length - 1;
  const gateAt = path.findIndex((s) => s.piece === lastPiece) - 1;
  const sheet = (s, top = ROOF) => [at(s, -HALL, -FLOOR), at(s, HALL, -FLOOR), at(s, HALL, top), at(s, -HALL, top)];
  // Taller than it looks, so flying in fast and high still counts.
  const end = loft(sheet(path[gateAt], ROOF + 3000), sheet(path.at(-1), ROOF + 3000), { kind: 'end' });
  const gate = path[gateAt];
  out.add('gate', 1, sheet(gate), CORAL, forwardOf(gate.yaw).map((c) => -c));
  const tail = path.at(-1);
  const f = forwardOf(tail.yaw);
  solid(sheet(tail), sheet(tail).map((v) => add(v, f, 60)), 'gate', TEAL);

  for (const m of movers) {
    m.brushes = new BrushTree(m.solids);
    m.meshes = m.out.meshes();
    m.shift = (ticks) => m.right.map((c) => c * m.far * Math.sin((ticks * TICK * 2 * Math.PI) / m.period));
  }

  const sea = look.walls === 'open' ? Math.min(...path.map((s) => s.p[1])) - 1500 : null;
  const ramps = pieces.map((p, i) => (p.name ? i : -1)).filter((i) => i >= 0);
  // Asked several times every tick, so it looks around the last answer first and
  // skips every stretch of the path that is further away than that.
  const stretches = [];
  for (let from = 0; from < path.length; from += 10) {
    const part = path.slice(from, from + 10);
    const mid = part[part.length >> 1].p;
    stretches.push({ part, mid, reach: Math.max(...part.map((s) => Math.hypot(...add(s.p, mid, -1)))) });
  }
  let last = { pos: null, stretch: stretches[0], best: null };
  const nearest = (pos) => {
    if (pos === last.pos) return last.best;
    const [x, y, z] = pos;
    let best = null;
    let gap = Infinity;
    let stretch = null;
    const look = (s) => {
      for (const q of s.part) {
        const d = (q.p[0] - x) ** 2 + (q.p[1] - y) ** 2 + (q.p[2] - z) ** 2;
        if (d < gap || (d === gap && q.at < best.at)) [best, gap, stretch] = [q, d, s];
      }
    };
    look(last.stretch);
    let reach = Math.sqrt(gap);
    for (const s of stretches) {
      if (s === last.stretch) continue;
      const d = (s.mid[0] - x) ** 2 + (s.mid[1] - y) ** 2 + (s.mid[2] - z) ** 2;
      if (d > (reach + s.reach) ** 2) continue;
      look(s);
      reach = Math.sqrt(gap);
    }
    last = { pos, stretch, best };
    return best;
  };

  return {
    id,
    theme,
    sky: look.sky,
    sea,
    start: { pos: at(first, -470, 1).map((c, i) => c - f0[i] * 160), yaw: 0 },
    run: 600,
    respawnSpeed,
    brushes: new BrushTree(brushes),
    meshes: out.meshes(),
    shapes,
    gate: path[gateAt],
    ramp: look.lift, // how far slopes are lifted from the walls
    ends: [end],
    fails: [],
    pushes,
    path,
    movers,
    /** The moving ramp or block around a point of the course, if there is one. */
    moverAt: (pos, reach = 100) => {
      if (!movers.length) return null;
      const s = nearest(pos);
      const f = forwardOf(s.yaw);
      const d = s.at + (pos[0] - s.p[0]) * f[0] + (pos[2] - s.p[2]) * f[2];
      return movers.find((m) => d >= m.from - reach && d <= m.to + 100) ?? null;
    },
    pieces,
    nearest,
    /** How the air pushes there, in units a second faster every second, or nothing. */
    windAt: pieces.some((p) => p.wind) ? (pos) => {
      const s = nearest(pos);
      const { wind } = pieces[s.piece] ?? {};
      return wind && add([0, wind.up, 0], rightOf(s.yaw), wind.side);
    } : null,
    /** Below here only the ground is left to land on, or a ramp further down. */
    tooLow: (pos) => {
      const s = nearest(pos);
      return pos[1] < s.p[1] - (pieces[s.piece]?.type === 'hops' ? 480 : FLOOR - 330);
    },
    /** In the sea, or somehow under the floor. */
    underground: (pos) => (look.walls === 'open' ? pos[1] < sea : pos[1] < nearest(pos).p[1] - FLOOR - 500),
    /** The last section that starts at or before this point. */
    reached: (pos) => {
      const { piece } = nearest(pos);
      return ramps.filter((r) => r <= piece).length - 1;
    },
    sections: ramps.length,
    steps: ramps.map((r) => pieces[r].step ?? 0), // the ramp of the recipe that each section is
    sectionAt: (pos) => ramps.indexOf(nearest(pos).piece),
  };
}
