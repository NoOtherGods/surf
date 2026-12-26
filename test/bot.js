// Plays the map the way a thumb would: it only turns, at a limited rate, with
// optional reaction delay and wobble. It never sees A or D.
import { TICK, yawOf, wrap, add } from '../src/physics.js';
import { Game } from '../src/game.js';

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

/** The same kind of player on Arcadia, following its path. sides: -1 or 1 for each ridge ridden, in order. */
const RIDES = ['ridge', 'lanes', 'valley'];

/** Sides a rider would pick: a ridge is left on the side it was joined, and curves allow a change. */
export function naturalSides(pieces, choice) {
  let side = -1;
  let after = false;
  let n = 0;
  const sides = [];
  for (const p of pieces) {
    if (p.type === 'curve') after = true;
    if (!RIDES.includes(p.type)) continue;
    if (after) side = (choice >> n++ % 5) & 1 ? 1 : -1;
    after = false;
    sides.push(side);
  }
  return sides;
}

export function playHalls(map, { sides = [], limit = 90, delay = 0, wobble = 0, seed = 1, look = 0.42, log, rescue = true } = {}) {
  const { path, pieces } = map;
  const game = new Game(map, (e, d) => log?.(e, d, game));
  game.wantRescue = rescue;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const phase = rnd() * 3;
  const slope = Math.tan((52 * Math.PI) / 180);
  let ridges = 0;
  const lane = pieces.map((p) => {
    if (!RIDES.includes(p.type)) return 0;
    const side = sides[ridges++] ?? -1;
    if (p.type === 'lanes') {
      const k = side > 0 ? 1 : 0;
      return p.lanes[k] - (side * p.face * (p.slim === k ? 0.6 : 1)) / slope / 2;
    }
    return (side * p.face * (1 + (p.taper ?? 1)) * 0.5) / slope / 2;
  });
  const queue = [];
  let rate = 0;
  let top = 0;
  const spot = (i) => {
    const q = path[Math.max(0, Math.min(path.length - 1, i))];
    let k = Math.max(0, q.piece);
    const gap = pieces[k].type === 'gap';
    if (gap) k = Math.min(k + 1, pieces.length - 1);
    // Stay a little wide of a ridge's tip while flying to it.
    return add(q.p, [Math.cos(q.yaw), 0, -Math.sin(q.yaw)], lane[k] + (gap ? Math.sign(lane[k]) * 60 : 0));
  };
  game.launch();
  for (let i = 0; i < limit / TICK && game.state === 'running'; i++) {
    const near = map.nearest(game.pos);
    const at = path.indexOf(near);
    const ahead = Math.max(420, game.speed * look);
    let j = at;
    while (j < path.length - 1 && path[j].at < near.at + ahead) j++;
    const back = path[Math.max(0, j - 1)];
    const t = Math.min(1, Math.max(0, (near.at + ahead - back.at) / Math.max(1, path[j].at - back.at)));
    const a = spot(j - 1);
    let target = add(a, add(spot(j), a, -1), t);
    // Aim for where a moving ramp will be.
    const mover = map.moverAt?.(target, 500);
    if (mover) target = add(target, mover.shift(game.ticks + ahead / Math.max(300, game.speed) / TICK));
    let want = yawOf(add(target, game.pos, -1));
    if (game.rampNormal) {
      // Too low: turn into the ramp to climb.
      const right = [Math.cos(game.yaw), 0, -Math.sin(game.yaw)];
      const into = right[0] * game.rampNormal[0] + right[2] * game.rampNormal[2] < 0 ? 1 : -1;
      want -= into * Math.max(-0.3, Math.min(0.3, (near.p[1] - game.pos[1]) * 0.0009));
    }
    // Looking too far from the way you fly brakes instead of turning.
    const going = yawOf(game.vel);
    want = going + Math.max(-0.7, Math.min(0.7, wrap(want - going)));
    want += wobble * Math.sin(i * TICK * 5 + phase) + wobble * 0.3 * rnd();
    queue.push(want);
    const seen = queue.length > delay / TICK ? queue.shift() : game.yaw;
    const wantRate = Math.max(-3.5, Math.min(3.5, wrap(seen - game.yaw) * 7));
    rate += (wantRate - rate) * 0.25;
    game.tick({ dyaw: Math.fround(rate * TICK), touching: true });
    top = Math.max(top, game.speed);
  }
  return { finished: game.state === 'finished', time: game.time, falls: game.falls, top, stage: game.stage, game };
}
