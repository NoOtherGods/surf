// Tunes every campaign level until a bot rides it cleanly, then writes the
// tuning, the bot's time and its line to src/baked.js.
//   node scripts/bake.mjs            all levels
//   node scripts/bake.mjs w1-3 ...   only these
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { Game } from '../src/game.js';
import { baked } from '../src/baked.js';
import { LEVELS, buildLevel } from '../src/levels.js';
import { naturalSides, playHalls } from '../test/bot.js';

const EVERY = 20; // ticks between points of the guide line
const ROUTES = [0, 31, 10, 21]; // which side to take after each curve

const RINGS_EVERY = 7; // seconds
const LIMIT = 200; // seconds

/** Does the course run into itself anywhere? */
export function overlaps({ path, theme }) {
  const high = theme === 'ember' || theme === 'saltwind' ? 1800 : 2900;
  for (const a of path) {
    for (const b of path) {
      if (b.at - a.at < 7000) continue;
      if (Math.abs(a.p[1] - b.p[1]) < high && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < 3600) return true;
    }
  }
  return false;
}

/** Rides a map and notes where the rider was and how fast each ramp was left. */
function ride(map, choice) {
  const sides = naturalSides(map.pieces, choice);
  const steps = [];
  const v = [];
  const { tick } = Game.prototype;
  Game.prototype.tick = function (input) {
    if (this.state !== 'running') return tick.call(this, input);
    tick.call(this, input);
    steps.push({ pos: this.pos, air: this.flight, moving: this.moving });
    // The speed on reaching the gap before each move.
    const piece = map.pieces[map.nearest(this.pos).piece];
    const move = piece === map.pieces.at(-2) ? map.moves : piece?.move;
    if (move != null && !v[move] && !this.falls) v[move] = Math.round(this.speed);
  };
  const run = playHalls(map, { sides, limit: LIMIT });
  Game.prototype.tick = tick;
  return { ...run, clean: run.finished && !run.falls, steps, v };
}

function bake(id) {
  const level = LEVELS.find((l) => l.id === id);
  const moves = level.recipe.split(' ');
  const curves = moves.filter((m) => '<>()'.includes(m[0])).length;
  const build = (tune) => Object.assign(buildLevel(id, tune), { moves: moves.length });
  let best = null;
  let flip = 0;
  const layouts = [];
  for (const [curve, step] of [[200, 220], [120, 220], [280, 260], [200, 160], [60, 190], [-60, 150], [-160, 120], [340, 300]]) for (const share of [1, 0.93, 1.05]) layouts.push({ curve, step, share });
  for (const { curve, step, share } of layouts) {
    let tune = { curve, step, keep: 0.35, v: [], flip };
    // Ride, measure, resize for the real speeds, and ride again.
    for (let round = 0; round < 6; round++) {
      while (overlaps(build(tune)) && tune.flip < 1 << curves) tune = { ...tune, flip: tune.flip + 1 };
      flip = tune.flip;
      if (flip >= 1 << curves) throw new Error(`${id} runs into itself whichever way it turns`);
      const map = build(tune);
      const runs = [];
      let falls = 0;
      for (const choice of ROUTES) {
        const run = ride(map, choice);
        runs.push(run);
        falls += run.finished ? run.falls : 20;
        if (best && falls >= best.falls && runs.length > 1) break;
      }
      if (!best || falls < best.falls) {
        const quick = runs.filter((r) => r.clean).sort((a, b) => a.time - b.time)[0];
        best = { falls, tune, quick };
        if (!falls) break;
      }
      const v = moves.concat('end').map((_, i) => {
        const seen = runs.map((r) => r.v[i]).filter(Boolean);
        return i && seen.length ? Math.round((seen.reduce((s, x) => s + x, 0) / seen.length) * share) : 0;
      });
      if (v.every((x, i) => Math.abs(x - (tune.v[i] ?? 0)) < 25)) break;
      tune = { ...tune, v };
    }
    if (!best.falls) break;
  }
  const { quick, tune, falls } = best;
  if (!quick) return { id, falls, tune, par: null, top: 0, line: [], rings: [] };
  // Rings hang on the bot's line, in mid air where there is a flight to put them in.
  const rings = [];
  const { steps } = quick;
  const count = Math.max(5, Math.min(12, Math.round(quick.time / RINGS_EVERY)));
  for (let k = 0; k < count; k++) {
    const from = Math.round(steps.length * (0.09 + (0.84 * k) / count));
    const part = steps.slice(from, from + Math.round((steps.length * 0.7) / count));
    const still = part.filter((s) => !s.moving);
    const pick = still.reduce((m, s) => (s.air > m.air ? s : m), still[0] ?? part[0]);
    const mid = steps[Math.max(from, steps.indexOf(pick) - (pick.air >> 1))];
    if (!mid.moving) rings.push(mid.pos.map(Math.round));
  }
  return {
    id, falls, tune, rings, par: Math.round(quick.time * 100) / 100, top: Math.round(quick.game.top),
    line: steps.filter((_, i) => i % EVERY === 0).flatMap((s) => s.pos.map(Math.round)),
  };
}

function save(out) {
  const text = LEVELS.filter((l) => out[l.id]).map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(out[id])},\n`).join('');
  writeFileSync(new URL('../src/baked.js', import.meta.url), `// Written by scripts/bake.mjs. Do not edit.\nexport const baked = {\n${text}};\n`);
}

if (process.argv[2] === '--worker') {
  process.on('message', (id) => process.send(bake(id)));
} else {
  const only = process.argv.slice(2);
  const todo = LEVELS.map((l) => l.id).filter((id) => !only.length || only.includes(id));
  const out = { ...baked };
  await Promise.all(
    Array.from({ length: 4 }, () => new Promise((done) => {
      const worker = fork(new URL(import.meta.url), ['--worker']);
      const next = () => {
        const id = todo.shift();
        if (id) worker.send(id);
        else done(worker.kill());
      };
      worker.on('message', ({ id, falls, ...rest }) => {
        console.log(id, 'falls', falls, 'par', rest.par, rest.top, 'rings', rest.rings.length, 'tune', rest.tune.curve, rest.tune.step, 'flip', rest.tune.flip);
        out[id] = rest;
        save(out);
        next();
      });
      next();
    })),
  );
}
