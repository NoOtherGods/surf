// Builds a course from a list of pieces swept along one path: ridge ramps to
// ride on either side, banked curves, split paths, boosts and drops, under
// open sky. src/levels.js has the lists and src/looks draws them.
import { TICK, add, dot, forwardOf, rightOf, makeBrush, hullOffset, normalize, cross } from './physics.js';
import { BrushTree } from './bsp.js';

const rad = (d) => (d * Math.PI) / 180;

// ridge: a long roof shape, ridden on either side. lanes: ridges side by side.
// curve: a banked wall on the outside of a turn, positive to the left.
// gap: open air between them. wind: how hard the air there pushes to the right and
// up. needle: two posts to fly between, how far across, how far to the right and
// half the room there is. tilt: downhill slope in degrees, start to end.
// shaft: floors in a gap, each with a hole to fall through: how far across, how far
// to the right, half its width and
// length, and how much floor there is before and after it. lock: a stretch of a gap that takes
// speed off. round: a slab that is part of a corkscrew, with a tower in the middle.
// slab: one bank to ride, on the left (side -1) or the right (1). off: how far a
// ramp is to the right of the path. A gap with a turn bends the way across it.
// valley: two banks facing each other, under arches. taper: how much of a ridge
// is left at its end. moves: a ridge that slides from side to side, how far and
// how many seconds there and back. slim: the lane of a fork that is narrow but
// boosts. hops: flat blocks that riders bounce over, each { from, to, x, half,
// down, sways }: where along the piece, how far to the right, half its width and
// how far below the start. fall is how much the path itself sinks. slope: how steep a curve's bank is. boost: a ridge that speeds riders up to this.
// tilt can also be a function of how far along a ramp is, from 0 to 1, for hills and launches.
// fine: [length, reach] of the shorter pieces it is made of, where a ramp bends so much that riders would feel the joints.
// sway: the same for how far it is to the side. sides: a ridge with two faces of different
// heights, [left, right]. pipe: a valley whose walls get steeper further up. twin: where the same
// ramp stands a second time, mirrored. spin: bars that turn in a gap like a mill, to fly between.
// split: a stretch with several ways through, each { tag, legs }: its ramps, which are pieces
// with from, how far into the stretch they begin, and lift, how far above the path they are.
const SLOPE = 52; // degrees, of every ramp face
const HALL = 1650; // half the width of the ledge and the gate
const FLOOR = 1250; // below the path
const ROOF = 1500; // the gate reaches this far above it
const NOSE = 1500; // how long a ridge takes to reach full size
const BLOCK = 110; // how thick a block is
const POST = { wide: 300, deep: 170, low: -2300, high: 1250 }; // of a gate in mid-air
const PLATE = { wide: 1500, thick: 50 }; // of a shaft's floors, from the middle of the hole
export const PIPE = { low: 48.5, high: 65, part: 0.6 }; // the lower part of a wall, the rest, and how much is which
const DIP = 380; // how far the front of a curve, a tunnel or a slab dips

/** How far below the path a ramp hangs, a distance after its start. */
export function dipOf({ type, len, turn, radius }, along) {
  if (!['curve', 'valley', 'slab'].includes(type)) return 0;
  const whole = type === 'curve' ? Math.abs(rad(turn)) * radius : len;
  const reach = Math.min(2200, whole * 0.6);
  return DIP * (reach / 2200) ** 2 * Math.max(0, 1 - along / reach) ** 2;
}

/** Points along the course, with the direction there and the piece it is in. */
function layPath(pieces) {
  const path = [{ p: [0, 0, 0], yaw: 0, piece: -1, at: 0 }];
  pieces.forEach((piece, index) => {
    const len = piece.type === 'curve' ? Math.abs(rad(piece.turn)) * piece.radius : piece.len;
    const steps = Math.ceil(len / (piece.type === 'curve' ? 480 : piece.fine ? piece.fine[0] : typeof piece.tilt === 'function' ? 240 : 420));
    for (let i = 1; i <= steps; i++) {
      const last = path.at(-1);
      const yaw = last.yaw + (piece.turn ? rad(piece.turn) / steps : 0);
      const t = (i - 0.5) / steps;
      let down;
      if (piece.type === 'gap') down = (piece.drop * (2 * i - 1)) / (steps * steps);
      else if (piece.type === 'hops') down = piece.fall / steps;
      else if (piece.type === 'end') down = 0;
      else if (typeof piece.tilt === 'function') down = Math.tan(rad(piece.tilt(t))) * (len / steps);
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

export function buildHalls({ id, pieces, theme, respawnSpeed = 1300 }) {
  const path = layPath(pieces);
  const pushes = [];
  const brushes = [];
  const shapes = []; // every stretch of ramp and block as it was meant, for other ways to draw them
  /** A point beside the path: right and up from it. */
  const at = (s, right, up) => add(add(s.p, rightOf(s.yaw), right), [0, 1, 0], up);
  let mover = null; // the moving ramp being built, if any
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

  const movers = [];
  const gates = [];
  const spinners = [];
  const boxes = []; // floors and towers, as { p, size, yaw }
  const holes = []; // in the floors
  const locks = [];
  /** A solid box. What it stops: riders who touch a floor have fallen. */
  const addBox = (p, size, yaw, kind = 'world') => {
    const f = forwardOf(yaw);
    const r = rightOf(yaw);
    const [w, h, d] = size.map((c) => c / 2);
    const face = (z) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => add(add(add(p, r, x), f, z), [0, y, 0]));
    collide(face(-d), face(d)).kind = kind;
    boxes.push({ p, size, yaw });
  };

  // A ramp is many short solids. A rider pressed against one would catch the
  // exposed end of the next, so neighbours overlap: a piece reaches back into
  // the last one where that hides its end, and otherwise the last reaches on.
  const REACH = 80;
  let here = {}; // the stretch being built
  const runs = new Map(); // lane: the outlines of a ramp so far
  const ways = new Map(); // lane: which way through which split it is part of
  const ramp = (lane, a, b, more) => {
    if (!runs.has(lane)) runs.set(lane, []);
    runs.get(lane).push([a, b, more?.fine]);
    shapes.push({ ...here, lane, a, b, mover, ...more });
  };
  const stretch = (from, to, by) => from.map((v, i) => {
    const d = add(v, to[i], -1);
    return add(v, d, by / Math.hypot(...d));
  });
  const closeRamps = () => {
    for (const [lane, run] of runs) {
      const ends = run.map(([a, b]) => [a, b]);
      for (let i = 1; i < run.length; i++) {
        const reach = run[i][2]?.[1] ?? REACH;
        const back = stretch(run[i][0], run[i][1], reach);
        const last = loft(...run[i - 1]);
        // The rideable faces: steep, and leaning up.
        const faces = last.planes.filter(({ n }) => n[1] > 0.3 && n[1] < 0.95);
        const out = Math.max(...back.slice(0, 3).flatMap((v) => faces.map(({ n, d }) => dot(v, n) - d - hullOffset(n))));
        const hidden = out < (run[i][2] ? 0.001 : 0.05);
        // A front edge that sticks out of the ramp before it, or is level with it, stops whoever is pressed against that one dead.
        const under = (c) => (run[i][2] || (hidden && out > 0.001) ? c.map(([x, y, z]) => [x, y - 0.08, z]) : c);
        if (hidden) ends[i][0] = under(back);
        else {
          ends[i - 1][1] = stretch(run[i - 1][1], run[i - 1][0], reach);
          ends[i][0] = under(stretch(run[i][0], run[i][1], -reach / 2)); // tucked under it
        }
      }
      for (const [a, b] of ends) {
        const brush = collide(a, b);
        if (ways.has(lane)) brush.way = ways.get(lane);
      }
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
  /** Floating blocks to hop over. */
  const addBlocks = (piece, index, first) => {
    const start = began[index];
    const top = path[first - 1].p[1];
    for (const block of piece.blocks) {
      const middle = station(start + (block.from + block.to) / 2, first);
      const own = block.sways && { solids: [], from: start + block.from, to: start + block.to, right: rightOf(middle.yaw), ...block.sways };
      const bars = Math.max(2, Math.round((block.to - block.from) / 170));
      const y = top - block.down;
      const cut = (k) => {
        const s = station(start + block.from + ((block.to - block.from) * k) / bars, first);
        return (right, down) => [0, 1, 2].map((c) => (c === 1 ? y - down : at(s, block.x + right, 0)[c]));
      };
      const w = block.half;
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
      }
      if (own) movers.push(own);
    }
  };

  /** One of the newer ramps, piece by piece along the course. */
  const sweep = (leg, index, from, first, more, id = '') => {
    const { len, face, type } = leg;
    const n = Math.ceil(len / (leg.fine ? leg.fine[0] : typeof leg.tilt === 'function' ? 240 : 420));
    const value = (f, t) => (typeof f === 'function' ? f(t) : f ?? 0);
    const cut = (k) => {
      const t = k / n;
      const s = station(from + len * t, first);
      const p = add(s.p, [0, 1, 0], value(leg.lift, t) - dipOf(leg, len * t));
      const size = 1 - 0.32 * Math.max(0, 1 - (len * t) / Math.min(NOSE, len / 2));
      const x = value(leg.off, t) + value(leg.sway, t);
      const k1 = 1 - (1 - (leg.taper ?? 1)) * t;
      const q = { ...s, p };
      if (type === 'ridge') {
        const [l, r] = leg.sides?.(t) ?? [face * k1, face * k1];
        const top = -face / 2 + face * size;
        return { 0: [at(q, x - (l / tan) * size, top - l * size), at(q, x, top), at(q, x + (r / tan) * size, top - r * size)] };
      }
      if (type === 'slab') return { 0: bank(q, face, leg.side, SLOPE, x) };
      if (!leg.pipe) return Object.fromEntries([-1, 1].map((side) => [side, bank(q, face, side, SLOPE, x + (side * face) / tan / 2)]));
      const [low, high] = [face * PIPE.part, face * (1 - PIPE.part)];
      const [a, b] = [low / Math.tan(rad(PIPE.low)), high / Math.tan(rad(PIPE.high))];
      const wall = (side, x0, x1, y0, y1) => [at(q, x + side * x0, y0), at(q, x + side * x1, y1), at(q, x + side * (x1 + 30), y1), at(q, x + side * (x1 + 30), y0)];
      return Object.fromEntries([-1, 1].flatMap((side) => [[side, wall(side, 0, a, -face / 2, low - face / 2)], [side * 2, wall(side, a, a + b, low - face / 2, face / 2)]]));
    };
    here = { piece: index, from, to: from + len };
    for (let k = 0; k < n; k++) {
      const [a, b] = [cut(k), cut(k + 1)];
      for (const lane of Object.keys(a)) {
        const name = `${id}/${lane}`;
        ramp(name, a[lane], b[lane], { boost: !!leg.boost, tint: leg.tint, ...(leg.fine && { fine: leg.fine }), ...more });
        if (more?.way) ways.set(name, more.way);
      }
      if (leg.boost) {
        const [c, d] = [k, k + 1].map((j) => {
          const s = station(from + (len * j) / n, first);
          return { ...s, p: add(s.p, [0, 1, 0], value(leg.lift, j / n)) };
        });
        const box = (s, t) => [[-420, -700], [420, -700], [420, 700], [-420, 700]].map(([x, y]) => at(s, value(leg.off, t) + x, y));
        pushes.push({ planes: loft(box(c, k / n), box(d, (k + 1) / n)).planes, dir: normalize(add(d.p, c.p, -1)), speed: leg.boost, rate: 14 });
      }
    }
  };

  const began = pieces.map((_, k) => path[path.findIndex((s) => s.piece === k) - 1].at);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const piece = pieces[b.piece];
    // The front of a ramp is small on a ridge and dips on a curve, so clipping
    // it is a bump and not a dead stop.
    const tip = (s, length) => (b.piece === 1 ? 0 : Math.max(0, 1 - (s.at - began[b.piece]) / length));
    const size = (s) => 1 - 0.32 * tip(s, Math.min(NOSE, piece.len / 2));
    const off = piece.off ?? 0; // to the right of the path
    here = { piece: b.piece, from: a.at, to: b.at };
    const low = (s) => ({ ...s, p: add(s.p, [0, -1, 0], dipOf(piece, s.at - began[b.piece])) });
    // Ramps
    const fresh = b.piece !== path[i - 1].piece;
    if (piece.twin !== undefined && fresh) sweep({ ...piece, off: piece.twin, side: -piece.side, twin: undefined }, b.piece, began[b.piece], i, { twin: true }, 'twin');
    if (piece.type === 'split') {
      if (!fresh) continue;
      // A ramp that two ways share is there once, and is no sign of either.
      const legs = new Map();
      piece.routes.forEach(({ tag, legs: own }, r) => own.forEach((leg) => {
        const key = [leg.from, leg.len, leg.at].join();
        legs.set(key, { leg, way: legs.has(key) ? null : { piece: b.piece, route: r, tag } });
      }));
      let n = 0;
      for (const { leg, way } of legs.values()) sweep(leg, b.piece, began[b.piece] + leg.from, i, { way }, `${b.piece}.${n++}`);
    } else if (piece.sway || piece.sides || piece.pipe) {
      if (fresh) sweep(piece, b.piece, began[b.piece], i, {}, 'own');
    } else if (piece.type === 'ridge' || piece.type === 'lanes') {
      if (piece.moves && !mover) mover = { solids: [], from: began[b.piece], to: 0, right: rightOf(b.yaw), ...piece.moves };
      if (mover) mover.to = b.at;
      const narrow = (s) => 1 - (1 - (piece.taper ?? 1)) * Math.min(1, Math.max(0, (s.at - began[b.piece]) / piece.len));
      (piece.lanes ?? [0]).map((lane) => lane + off).forEach((lane, k) => {
        const slim = piece.slim === k;
        const face = (s) => piece.face * (slim ? 0.6 : 1) * narrow(s);
        ramp(lane, ridge(a, face(a), lane, size(a)), ridge(b, face(b), lane, size(b)), piece.fine && { fine: piece.fine });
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
      for (const side of [-1, 1]) ramp(side, bank(low(a), piece.face, side, SLOPE, off + half * side), bank(low(b), piece.face, side, SLOPE, off + half * side));
    } else if (piece.type === 'slab') {
      ramp(0, bank(low(a), piece.face, piece.side, SLOPE, off), bank(low(b), piece.face, piece.side, SLOPE, off));
    } else if (piece.type === 'curve') {
      const side = Math.sign(piece.turn);
      ramp(0, bank(low(a), piece.face, side, piece.slope), bank(low(b), piece.face, side, piece.slope));
    } else {
      closeRamps();
      if (piece.needle && b.piece !== path[i - 1].piece) {
        const { at: far, x, half } = piece.needle;
        const s = station(began[b.piece] + far, i);
        const f = forwardOf(s.yaw).map((c) => (c * POST.deep) / 2);
        for (const side of [-1, 1]) {
          const [l, r] = [x + side * half, x + side * (half + POST.wide)].sort((p, q) => p - q);
          const face = [at(s, l, POST.low), at(s, r, POST.low), at(s, r, POST.high), at(s, l, POST.high)];
          collide(face.map((v) => add(v, f, -1)), face.map((v) => add(v, f)));
        }
        gates.push({ p: at(s, x, 0), yaw: s.yaw, half, ...POST });
      }
      if (b.piece !== path[i - 1].piece) {
        for (const { at: far, x, half, long, back, front } of piece.shaft ?? []) {
          const s = station(began[b.piece] + far, i);
          const p = at(s, x, 0);
          const f = forwardOf(s.yaw);
          const r = rightOf(s.yaw);
          for (const side of [-1, 1]) {
            addBox(add(add(p, r, (side * (half + PLATE.wide)) / 2), f, (front - back) / 2), [PLATE.wide - half, PLATE.thick, long * 2 + front + back], s.yaw, 'floor');
            const strip = side > 0 ? front : back;
            if (strip > 60) addBox(add(p, f, side * (long + strip / 2)), [half * 2, PLATE.thick, strip], s.yaw, 'floor');
          }
          holes.push({ p, yaw: s.yaw, half, long });
        }
        if (piece.lock) {
          const [from, to] = [piece.lock.from, piece.lock.to].map((d) => station(began[b.piece] + d, i));
          const box = (s) => [at(s, -HALL * 1.5, -1700), at(s, HALL * 1.5, -1700), at(s, HALL * 1.5, 2600), at(s, -HALL * 1.5, 2600)];
          pushes.push({ planes: loft(box(from), box(to)).planes, dir: forwardOf(from.yaw), speed: 0, most: piece.lock.speed });
          locks.push({ p: from.p, to: to.p, yaw: from.yaw });
        }
      }
      if (piece.spin && fresh) {
        const s = station(began[b.piece] + piece.spin.at, i);
        spinners.push({ ...piece.spin, p: at(s, piece.spin.x, piece.spin.y), yaw: s.yaw });
      }
      if (piece.type === 'hops' && b.piece !== path[i - 1].piece) addBlocks(piece, b.piece, i);
    }
  }

  // The towers that corkscrews go round.
  for (let k = 0; k < pieces.length; k++) {
    if (!pieces[k].round || pieces[k - 2]?.round) continue;
    let last = k;
    while (pieces[last + 2]?.round) last += 2;
    if (last - k < 4) continue; // too few steps to go round anything
    const way = path.filter((s) => s.piece >= k && s.piece <= last);
    // Where the normals of the first and last step meet.
    const [p, q] = [way[0], way.at(-1)];
    const mid = way[way.length >> 1];
    const r = [p, mid, q].map((s) => rightOf(s.yaw).map((c) => c * -pieces[k].side));
    const cross2 = r[0][0] * r[1][2] - r[0][2] * r[1][0];
    const t = ((mid.p[0] - p.p[0]) * r[1][2] - (mid.p[2] - p.p[2]) * r[1][0]) / cross2;
    const centre = add(p.p, r[0], t);
    const room = Math.min(...way.map((s) => Math.hypot(s.p[0] - centre[0], s.p[2] - centre[2])));
    const wide = Math.min(2600, (room - 1150) * 1.4);
    if (!(wide > 200)) continue;
    const [top, low] = [p.p[1] + 2200, q.p[1] - 5000];
    addBox([centre[0], (top + low) / 2, centre[2]], [wide, top - low, wide], p.yaw);
  }

  // Start: a ledge over the left side of the first ridge, with a wall behind.
  const first = path[0];
  const f0 = forwardOf(0);
  const ledge = (d) => [[-HALL, 0], [HALL, 0], [HALL, -90], [-HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
  collide(ledge(-700), ledge(0));
  const back = (d) => [[-HALL, ROOF], [HALL, ROOF], [HALL, -90], [-HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
  collide(back(-760), back(-700));
  for (const side of [-1, 1]) {
    const wall = (d) => [[side * HALL, ROOF], [side * (HALL + 60), ROOF], [side * (HALL + 60), -90], [side * HALL, -90]].map(([x, y]) => add(at(first, x, y), f0, d));
    collide(wall(-700), wall(0));
  }

  // Finish: a glowing sheet across the last hall, and an end wall beyond it.
  const lastPiece = pieces.length - 1;
  const gateAt = path.findIndex((s) => s.piece === lastPiece) - 1;
  const sheet = (s, top = ROOF) => [at(s, -HALL, -FLOOR), at(s, HALL, -FLOOR), at(s, HALL, top), at(s, -HALL, top)];
  // Taller than it looks, so flying in fast and high still counts.
  const end = loft(sheet(path[gateAt], ROOF + 3000), sheet(path.at(-1), ROOF + 3000), { kind: 'end' });
  const tail = path.at(-1);
  const f = forwardOf(tail.yaw);
  collide(sheet(tail), sheet(tail).map((v) => add(v, f, 60)));

  for (const m of movers) {
    m.brushes = new BrushTree(m.solids);
    m.shift = (ticks) => m.right.map((c) => c * m.far * Math.sin((ticks * TICK * 2 * Math.PI) / m.period));
  }

  const sea = Math.min(...path.map((s) => s.p[1])) - 1500;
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
        if (d < gap || (d === gap && q.at < best.at)) {
          best = q;
          gap = d;
          stretch = s;
        }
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
    sea,
    start: { pos: at(first, -470, 1).map((c, i) => c - f0[i] * 160), yaw: 0 },
    run: 600,
    respawnSpeed,
    brushes: new BrushTree(brushes),
    shapes,
    gate: path[gateAt],
    ends: [end],
    fails: [],
    pushes,
    path,
    movers,
    gates,
    spinners,
    boxes,
    holes,
    locks,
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
      return pos[1] < s.p[1] - (pieces[s.piece]?.type === 'hops' ? 480 : FLOOR - 330 + (pieces[s.piece]?.deep ?? 0));
    },
    /** Under everything. */
    underground: (pos) => pos[1] < sea,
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
