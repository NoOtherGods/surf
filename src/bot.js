// Plays the map the way a thumb would: it only turns, at a limited rate, with
// optional reaction delay and wobble. It never sees A or D.
import { TICK, yawOf, wrap, add } from './physics.js';
import { Game, barAt } from './game.js';
import { dipOf } from './halls.js';
import { pipeOf } from './shapes.js';

export function playRun(map, { delay = 0, wobble = 0, maxRate = 3.5, limit = 90, manual = false, seed = 1, log } = {}) {
  let done = null;
  const game = new Game(map, (e, d) => {
    if (e === 'finish') done = d;
    log?.(e, d, game);
  });
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const phase = rnd() * 3;
  const queue = [];
  let rate = 0;
  let top = 0;
  game.launch();
  for (let i = 0; i < limit / TICK && !done; i++) {
    const { ramps, finish } = map;
    let k = Math.max(0, game.stage);
    // Leaving a ramp: start aiming at the next one.
    if (game.stage >= 0 && ramps[k].along(game.pos) > ramps[k].len - 60) k++;
    let target;
    if (k >= ramps.length) target = finish.centre;
    else {
      const r = ramps[k];
      const ahead = Math.max(250, r.along(game.pos) + Math.max(350, game.speed * 0.5));
      target = r.at(ahead);
      // Steer up or down the face to hold the middle of it.
      if (game.rampNormal) target = add(target, r.into, (r.at(r.along(game.pos))[1] - game.pos[1]) * 0.3);
    }
    let want = yawOf(add(target, game.pos, -1));
    want += wobble * Math.sin(i * TICK * 5 + phase) + wobble * 0.3 * rnd();
    queue.push(want);
    const seen = queue.length > delay / TICK ? queue.shift() : game.yaw;
    const wantRate = Math.max(-maxRate, Math.min(maxRate, wrap(seen - game.yaw) * 7));
    rate += (wantRate - rate) * 0.25;
    game.tick({ dyaw: rate * TICK, touching: true, keys: manual ? game.auto.key : null });
    top = Math.max(top, game.speed);
  }
  return { finished: !!done, time: game.time, falls: game.falls, top, stage: game.stage, game };
}

// How a hand misses. delay: seconds from seeing to steering. aim: how far off it
// points, in radians, drifting. height: how far from the wanted height it rides,
// as a share of the ramp's face. gust: how wrong it judges the wind, as a share. timing: how early or late it leaves a ramp, in
// seconds. slip: how often the thumb runs out of glass and has to be put back,
// times a minute. misread: how wrong it judges where to come down, in units.
export const STEADY = { delay: 0, aim: 0, height: 0, timing: 0, slip: 0, misread: 0, gust: 0, rate: 3.5, climb: 0.1, soft: 0.35, swing: 0.7, settle: 0.2 };
export const HUMAN = { delay: 0.2, aim: 0.02, height: 0.12, timing: 0.07, slip: 3, misread: 40, gust: 0.3, rate: 3.5, climb: 0.1, soft: 0.35, swing: 0.7, settle: 0.2 };

const RIDES = ['ridge', 'lanes', 'valley', 'slab', 'curve', 'hops'];
const SLOPE = Math.tan((52 * Math.PI) / 180);

/** The same for the newer ramps, which bend and rise: y is how high a line is, and turn which way it goes, both from the path. */
function newLines(piece) {
  const value = (f, t) => (typeof f === 'function' ? f(t) : f ?? 0);
  const middle = (t) => value(piece.off, t) + value(piece.sway, t);
  const lift = (t) => value(piece.lift, t);
  const turn = (t) => -Math.atan(((middle(Math.min(1, t + 0.02)) - middle(Math.max(0, t - 0.02))) / (Math.min(1, t + 0.02) - Math.max(0, t - 0.02))) / piece.len);
  const line = (rises, x, y = () => 0, face = () => piece.face) => ({ x: (t) => middle(t) + x(t), y: (t) => lift(t) + y(t), turn, rises, face });
  const half = (face) => face / SLOPE / 2;
  if (piece.type === 'slab') return [line(piece.side, () => 0)];
  if (piece.pipe) {
    const p = pipeOf(piece.face);
    return [-1, 1].map((side) => line(side, () => (side * p.half) / 2, () => p.middle, () => piece.face * 0.6));
  }
  if (piece.type === 'valley') return [-1, 1].map((side) => line(side, () => side * half(piece.face)));
  return [0, 1].map((k) => {
    const side = k ? 1 : -1;
    const face = (t) => piece.sides?.(t)[k] ?? piece.face * (1 - (1 - (piece.taper ?? 1)) * t);
    return line(-side, (t) => side * half(face(t)), (t) => (piece.face - face(t)) / 2, face);
  });
}

/** A course as one line of pieces: where it splits, the ramps of the way with this tag, or else of the first one. */
export function unroll({ path, pieces }, route) {
  const out = [];
  pieces.forEach((piece, real) => {
    const first = path.findIndex((q) => q.piece === real);
    let last = first;
    while (path[last + 1]?.piece === real) last++;
    const span = { first, last, from: path[first - 1].at, to: path[last].at };
    if (piece.type !== 'split') {
      out.push({ piece, real, span });
      return;
    }
    const tags = [route].flat();
    const pick = typeof tags[0] === 'number' ? piece.routes[tags[0] % piece.routes.length] : tags.map((t) => piece.routes.find((r) => r.tag === t)).find(Boolean) ?? piece.routes[0];
    let at = 0;
    const gap = (to) => to > at + 1 && out.push({ piece: { type: 'gap' }, real, span: { ...span, from: span.from + at, to: span.from + to } });
    for (const leg of pick.legs) {
      gap(leg.from);
      out.push({ piece: leg, real, span: { ...span, from: span.from + leg.from, to: span.from + leg.from + leg.len } });
      at = leg.from + leg.len;
    }
    gap(span.to - span.from);
  });
  return out;
}

/** The lines there are along a ramp: how far to the right of the path, and which way its face rises. */
export function linesOf(piece) {
  if (piece.from !== undefined || piece.sway || piece.sides || piece.pipe) return newLines(piece);
  const off = piece.off ?? 0;
  const half = (t, k) => ((piece.face ?? 0) * (piece.slim === k ? 0.6 : 1) * (1 - (1 - (piece.taper ?? 1)) * t)) / SLOPE;
  if (piece.type === 'curve') return [{ x: () => 0, rises: Math.sign(piece.turn) }];
  if (piece.type === 'hops') {
    // The block at that place, or the next one from a gap.
    const block = (t) => piece.blocks.find((b) => b.to >= t * piece.len) ?? piece.blocks.at(-1);
    return [{ x: (t) => block(t).x, rises: 0, block }];
  }
  if (piece.type === 'slab') return [{ x: () => off, rises: piece.side }];
  if (piece.type === 'valley') return [-1, 1].map((side) => ({ x: () => off + (side * half(0)) / 2, rises: side }));
  return (piece.lanes ?? [0]).flatMap((lane, k) => [-1, 1].map((side) => ({ x: (t) => off + lane + (side * half(t, k)) / 2, rises: -side })));
}

/**
 * The same kind of player on the campaign. It rides the middle of each ramp,
 * climbs before the end, works out where its flight comes down and steers there.
 * enough: gives up after this many falls. picky: prefers one side when both are about as good, so that seeds differ.
 */
export function playHalls(map, { hand = STEADY, seed = 1, limit = 200, look = 0.42, picky = 0, log, rescue = false, watch, enough = Infinity, begin = null, until = null, route } = {}) {
  const { path } = map;
  const way = unroll(map, route);
  const pieces = way.map((w) => w.piece);
  const game = new Game(map, (e, d) => log?.(e, d, game));
  game.wantRescue = rescue;
  if (begin) game.restart(begin);
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < 5; i++) rnd();
  const bell = () => (rnd() + rnd() + rnd()) * 1.0; // about 1 wide
  const index = new Map(path.map((q, i) => [q, i]));
  const spans = way.map((w) => w.span);
  const firstOf = map.pieces.map((_, real) => way.findIndex((w) => w.real === real));
  const lines = pieces.map((p) => (RIDES.includes(p.type) ? linesOf(p) : null));
  const tops = pieces.map((_, k) => path[spans[k].first - 1].p[1]);
  const chosen = [];
  const right = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
  /** A point of the course by distance, with the height of the middle of the face. */
  const along = (at, from = 0) => {
    let i = Math.max(1, from);
    while (i < path.length - 1 && path[i].at < at) i++;
    while (i > 1 && path[i - 1].at > at) i--;
    const [a, b] = [path[i - 1], path[i]];
    const t = Math.min(1.5, Math.max(0, (at - a.at) / (b.at - a.at)));
    return { p: add(a.p, add(b.p, a.p, -1), t), yaw: b.yaw, i };
  };
  const spot = (k, line, at, from) => {
    const q = along(at, from);
    if (!line) return { ...q, p: q.p };
    const t = Math.min(1, Math.max(0, (at - spans[k].from) / (spans[k].to - spans[k].from)));
    const p = add(q.p, right(q.yaw), line.x(t));
    return line.y ? { ...q, p: add(p, [0, 1, 0], line.y(t)), yaw: q.yaw + line.turn(t) } : { ...q, p };
  };
  /** How much higher or lower than the path the middle of a ramp is. */
  const liftOf = (k, d) => {
    const line = chosen[k] ?? lines[k]?.[0];
    return line?.y ? line.y(Math.min(1, Math.max(0, (d - spans[k].from) / (spans[k].to - spans[k].from)))) : 0;
  };
  const nextRide = (k) => {
    for (k++; k < pieces.length; k++) if (lines[k]) return k;
    return pieces.length - 1;
  };
  const inPiece = (k, at) => at < spans[k].to;

  /** How far the wind before ramp k takes a flight that has t seconds to go. */
  const carried = (k, at, speed, t) => {
    const { wind } = pieces[k - 1] ?? {};
    if (!wind) return { up: 0, side: 0 };
    const start = Math.max(0, (spans[k - 1].from - at) / speed);
    const long = Math.max(0, Math.min(t, (spans[k].from - at) / speed) - start);
    const far = long * long * 0.5 + long * Math.max(0, t - start - long);
    return { up: wind.up * far, side: wind.side * far };
  };

  /** Where a flight from here meets a ramp, trying the next one if it clears this one. */
  const landing = (k, at, i, pos, vel) => {
    const speed = Math.max(250, me.speed);
    for (; k < pieces.length; k = nextRide(k)) {
      const last = k === pieces.length - 1;
      const start = spans[k].from + (last ? 300 : Math.min(260, speed * 0.12));
      for (let d = Math.max(start, at + 60); d < spans[k].to - (last ? 0 : speed * 0.1); d += 120) {
        const t = (d - at) / speed;
        const y = pos[1] + vel[1] * t - 400 * t * t + carried(k, at, speed, t).up;
        const q = along(d, i);
        if (pieces[k].type === 'hops') {
          const block = lines[k][0].block((d - spans[k].from) / pieces[k].len);
          if (spans[k].from + block.from > d || y > tops[k] - block.down) continue;
          return { k, at: d, t, i: q.i, block };
        }
        if (last || y <= q.p[1] + liftOf(k, d) - 20 - dipOf(pieces[k], d - spans[k].from)) return { k, at: d, t, i: q.i };
      }
      if (last) return { k, at: spans[k].to - 200, t: 1, i };
      // Only just too high: the top of the face near its end will do.
      const d = spans[k].to - speed * 0.12;
      const t = (d - at) / speed;
      if (pieces[k].face && t > 0 && pos[1] + vel[1] * t - 400 * t * t + carried(k, at, speed, t).up <= along(d, i).p[1] + liftOf(k, d) + pieces[k].face * 0.25) return { k, at: d, t, i: along(d, i).i };
    }
  };

  const seen = []; // what the eyes have taken in, newest last
  let me = null; // where the player thinks they are
  let rate = 0;
  let drift = 0; // of the aim
  let ride = 0; // height this ramp is ridden at
  let early = 0; // seconds before the end of this ramp to look on
  let miss = 0; // sideways misjudgement of this landing
  let fooled = 0; // by the wind on this flight
  let slipping = 0;
  let current = -1;
  let falls = 0;
  game.launch();
  let restarts = 0; // falls before the first ramp, which start the run afresh
  for (let n = 0; n < limit / TICK && game.state !== 'finished' && game.falls < enough && !until?.(game); n++) {
    if (game.state === 'ready') {
      restarts++;
      falls = -1;
      game.launch();
    }
    // The eyes are late, but the hand knows how it has steered since.
    seen.push({ pos: game.pos, vel: game.vel, yaw: game.yaw, ramp: game.rampNormal });
    if (seen.length > 1 + Math.round(hand.delay / TICK)) seen.shift();
    {
      const { pos, vel, yaw, ramp } = seen[0];
      const late = (seen.length - 1) * TICK;
      const turn = game.yaw - yaw;
      const [c, si] = [Math.cos(turn), Math.sin(turn)];
      const half = [Math.cos(turn / 2), Math.sin(turn / 2)];
      const g = ramp ? 0 : 800;
      me = {
        ramp,
        vel: [vel[0] * c + vel[2] * si, vel[1] - g * late, vel[2] * c - vel[0] * si],
        pos: [pos[0] + (vel[0] * half[0] + vel[2] * half[1]) * late, pos[1] + vel[1] * late - (g * late * late) / 2, pos[2] + (vel[2] * half[0] - vel[0] * half[1]) * late],
      };
      const wind = ramp ? null : map.windAt?.(pos);
      if (wind) {
        me.vel = add(me.vel, wind, late);
        me.pos = add(me.pos, wind, (late * late) / 2);
      }
      // Bounces come like clockwork, so nobody waits to see one.
      if (game.hopping) [me.pos[1], me.vel[1]] = [game.pos[1], game.vel[1]];
      me.speed = Math.hypot(me.vel[0], me.vel[2]);
    }
    const near = map.nearest(me.pos);
    let i = index.get(near);
    const f = [-Math.sin(near.yaw), 0, -Math.cos(near.yaw)];
    const at = near.at + (me.pos[0] - near.p[0]) * f[0] + (me.pos[2] - near.p[2]) * f[2];
    let k = firstOf[Math.max(0, near.piece)];
    while (way[k + 1]?.real === way[k].real && !inPiece(k, at)) k++;
    if (pieces[k].type !== 'end' && !inPiece(k, at)) k++;
    const riding = lines[k] ? k : -1;
    if (falls !== game.falls) {
      // Put back on an earlier ramp: look again.
      falls = game.falls;
      seen.length = 0;
      chosen.length = 0;
      current = -1;
    }
    if (riding >= 0 && riding !== current && me.ramp) {
      current = riding;
      ride = hand.height * bell();
      early = 0.16 + hand.timing * bell();
      miss = hand.misread * bell();
      if (map.windAt) fooled = (hand.gust ?? 0) * bell();
    }
    const speed = Math.max(300, me.speed);
    const left = riding >= 0 ? (spans[riding].to - at) / speed : 0;
    const settled = me.ramp && riding >= 0 && left > early;
    const choose = (k, to) => {
      if (chosen[k] || !lines[k]) return chosen[k];
      const cost = (line) => {
        const t = Math.max(0.2, (to - at) / speed);
        const q = spot(k, line, to, i);
        const r = right(q.yaw);
        const off = add(q.p, add(me.pos, me.vel, t / 2), -1);
        // Crossing over the top is harder than dropping onto the near face.
        return Math.abs(r[0] * off[0] + r[2] * off[2]) - line.rises * picky;
      };
      return (chosen[k] = [...lines[k]].sort((a, b) => cost(a) - cost(b))[0]);
    };
    let want;
    if (settled) {
      if (pieces[riding].type !== 'end') {
        // Whichever side of the ramp this turned out to be.
        const r = right(near.yaw);
        const x = (me.pos[0] - near.p[0]) * r[0] + (me.pos[2] - near.p[2]) * r[2];
        const shift = pieces[riding].moves ? map.moverAt(me.pos)?.shift(game.ticks) : null;
        const own = shift ? shift[0] * r[0] + shift[2] * r[2] : 0;
        const t = Math.min(1, Math.max(0, (at - spans[riding].from) / (spans[riding].to - spans[riding].from)));
        chosen[riding] = [...lines[riding]].sort((a, b) => Math.abs(a.x(t) + own - x) - Math.abs(b.x(t) + own - x))[0];
        if (pieces[riding].sides) {
          // Over the top, to the side that is about to be the good one.
          const soon = Math.min(1, t + (speed * 0.45) / pieces[riding].len);
          chosen[riding] = [...lines[riding]].sort((a, b) => b.face(soon) - a.face(soon))[0];
        }
      }
      const ahead = at + Math.max(420, speed * look);
      let target = spot(riding, chosen[riding], ahead, i).p;
      const mover = map.moverAt?.(me.pos);
      if (mover) target = add(target, mover.shift(game.ticks + (ahead - at) / speed / TICK));
      want = yawOf(add(target, me.pos, -1));
      const r = right(game.yaw);
      const into = r[0] * me.ramp[0] + r[2] * me.ramp[2] < 0 ? 1 : -1;
      const face = lines[riding][0].y ? chosen[riding].face(Math.min(1, Math.max(0, (at - spans[riding].from) / (spans[riding].to - spans[riding].from)))) : pieces[riding].face ?? 0; // none on the side of a block
      const height = along(at, i).p[1] + liftOf(riding, at) - dipOf(pieces[riding], at - spans[riding].from) + face * (ride + (left < 0.7 ? hand.climb : 0));
      want -= into * Math.max(-0.3, Math.min(0.3, (height - me.pos[1]) * 0.0009));
    } else {
      const from = riding >= 0 && (left <= early || at > spans[riding].to - 200) ? nextRide(riding) : lines[k] ? k : nextRide(k);
      const land = landing(from, at, i, me.pos, me.vel);
      const line = choose(land.k, land.at);
      const q = spot(land.k, line, land.at, land.i);
      // Near the front of a ramp, keep a little wide of its tip.
      const wide = 80 * (line?.rises ?? 0) * Math.max(0, 1 - (land.at - spans[land.k].from) / 900);
      let target = add(q.p, right(q.yaw), miss * Math.min(1, land.t) - wide - carried(land.k, at, speed, land.t).side * (1 + fooled));
      const mover = (pieces[land.k].moves || land.block?.sways) && map.moverAt(along(land.at, land.i).p, land.block ? 0 : 500);
      if (mover) target = add(target, mover.shift(game.ticks + land.t / TICK));
      const bearing = yawOf(add(target, me.pos, -1));
      // Swing round so as to come in along the ramp and a little down its face,
      // which is how a landing keeps its speed.
      const fall = Math.max(0, 800 * land.t - me.vel[1] - speed * 0.1);
      const down = (line?.rises ?? 0) * Math.min(0.3, (hand.soft * fall) / speed) * Math.min(1, Math.max(0, (land.at - spans[land.k].from - 300) / 600));
      want = bearing + Math.max(-0.5, Math.min(0.5, hand.swing * wrap(bearing - q.yaw - down)));
      // Just before touching down only the angle matters.
      const homing = Math.min(1, Math.max(0, (land.t - 0.1) / hand.settle));
      want += wrap(q.yaw + down - want) * (1 - homing);
      // First through the gate, if there is one on the way.
      const { needle } = pieces[land.k - 1] ?? {};
      const { shaft, turn = 0 } = pieces[land.k - 1] ?? {};
      const start = spans[land.k - 1]?.from ?? 0;
      const hole = shaft?.find((h) => start + h.at > at + 40);
      if (hole || (Math.abs(turn) > 40 && land.t > 0.45)) {
        // Down a shaft from hole to hole, or round a bend in the air.
        const far = Math.min(hole ? start + hole.at : Infinity, Math.max(at + speed * 0.4, start + 200));
        const g = along(far, i);
        const part = Math.min(1, Math.max(0, (far - start) / (spans[land.k].from - start)));
        const x = hole ? hole.x * Math.min(1, (far - start) / hole.at) : line ? line.x(0) * part : 0;
        want = yawOf(add(add(g.p, right(g.yaw), x + miss * 0.5 * Math.min(1, land.t)), me.pos, -1));
      }
      const { spin } = pieces[land.k - 1] ?? {};
      if (spin && start + spin.at > at) {
        // Where the bars will not be by then, as near as can be to the straight way.
        const far = start + spin.at;
        const g = along(far, i);
        const t = (far - at) / speed;
        const gate = map.spinners.find((s) => Math.abs(s.p[0] - spin.x * right(g.yaw)[0] - g.p[0]) + Math.abs(s.p[2] - spin.x * right(g.yaw)[2] - g.p[2]) < 60);
        const straight = (line ? line.x(0) : 0) * 0.55;
        const y = me.pos[1] + me.vel[1] * t - 400 * t * t;
        const open = (x, more) => gate && !barAt({ ...gate, room: more }, [g.p[0] + right(g.yaw)[0] * x, y, g.p[2] + right(g.yaw)[2] * x], (game.ticks + t / TICK) * TICK);
        const spots = [...Array(33).keys()].map((n) => straight + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 60);
        const x = spots.find((q) => open(q, 190)) ?? spots.find((q) => open(q, 90)) ?? straight;
        want = yawOf(add(add(g.p, right(g.yaw), x + miss * 0.5 * Math.min(1, t)), me.pos, -1));
      }
      const post = needle && spans[land.k - 1].from + needle.at;
      if (post > at) {
        const g = along(post, i);
        const t = (post - at) / speed;
        const { side = 0 } = pieces[land.k - 1].wind ?? {};
        want = yawOf(add(add(g.p, right(g.yaw), needle.x + miss * 0.5 * Math.min(1, t) - (side * t * t * (1 + fooled)) / 2), me.pos, -1));
      }
    }
    // Looking too far from the way you fly brakes instead of turning.
    const going = yawOf(me.vel);
    const wide = me.ramp && !settled ? 0.3 : 0.7;
    want = going + Math.max(-wide, Math.min(wide, wrap(want - going)));
    if (hand.aim) {
      drift += -drift * (TICK / 0.35) + hand.aim * Math.sqrt((2 * TICK) / 0.35) * bell();
      want += drift;
    }
    if (slipping > 0) slipping -= TICK;
    else if (hand.slip && (rnd() + 1) / 2 < (hand.slip / 60) * TICK) slipping = 0.2;
    const wantRate = slipping > 0 ? 0 : Math.max(-hand.rate, Math.min(hand.rate, wrap(want - game.yaw) * 7));
    rate += (wantRate - rate) * 0.25;
    game.tick({ dyaw: Math.fround(rate * TICK), touching: slipping <= 0 });
    watch?.(game);
  }
  return { finished: game.state === 'finished', time: game.time, falls: game.falls + restarts, top: game.top, stage: game.stage, game };
}

export const EVERY = 20; // ticks between points of the guide line
const LIMIT = 200; // seconds
// Riders with other habits: which side they lean to, and how high they leave.
export const RIDERS = [
  { picky: 0, hand: STEADY },
  { picky: 200, hand: STEADY },
  { picky: -200, hand: { ...STEADY, climb: 0.15 } },
];
// The best line of a few more sets the time to beat.
export const FASTER = [0, 200, -200].flatMap((picky) => [0.05, 0.1, 0.18].flatMap((climb) => [0.3, 0.42].map((look) => ({ picky, look, hand: { ...STEADY, climb } }))));

export const LINES = [...RIDERS, ...FASTER];

/** Rides a map and notes where the rider was and how fast each ramp was left. */
export function ride(map, rider, limit = LIMIT) {
  const steps = [];
  const v = [];
  let on = 0; // the move being ridden
  const lost = []; // the moves that were being flown to at each fall
  const run = playHalls(map, {
    log: (event, _, game) => {
      if (event !== 'fall') return;
      lost.push(on + 1);
    },
    ...rider,
    limit,
    enough: 8,
    watch: (game) => {
      steps.push(game.pos);
      if (game.rampNormal || game.hopping) on = map.pieces[map.nearest(game.pos).piece]?.step ?? on;
      // The speed on reaching the gap before each move.
      const piece = map.pieces[map.nearest(game.pos).piece];
      const move = piece === map.pieces.at(-2) ? map.moves : piece?.move;
      const flowing = game.ticks - game.respawnedAt > 500; // not just put back on a ramp
      if (move != null && !v[move] && flowing) v[move] = Math.round(game.speed);
    },
  });
  return { ...run, rider, clean: run.finished && !run.falls, steps, v, lost };
}
