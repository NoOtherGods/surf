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
