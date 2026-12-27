// Sizes every campaign level for the speed it is ridden at until a steady bot
// rides it cleanly, then writes the tuning, the bot's time and its line to
// src/baked.js.
//   node scripts/bake.mjs            all levels
//   node scripts/bake.mjs w1-3 ...   only these
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { baked } from '../src/baked.js';
import { LEVELS, buildLevel, levelOf } from '../src/levels.js';
import { STEADY, playHalls } from '../test/bot.js';

const EVERY = 20; // ticks between points of the guide line
const LIMIT = 200; // seconds
// Riders with other habits: which side they lean to, and how high they leave.
const RIDERS = [
  { picky: 0, hand: STEADY },
  { picky: 200, hand: STEADY },
  { picky: -200, hand: { ...STEADY, climb: 0.15 } },
];
// The best line of a few more sets the time to beat.
const FASTER = [0, 200, -200].flatMap((picky) => [0.05, 0.1, 0.18].flatMap((climb) => [0.3, 0.42].map((look) => ({ picky, look, hand: { ...STEADY, climb } }))));

export const LINES = [...RIDERS, ...FASTER];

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
      if (game.rampNormal || game.hopping) on = map.pieces[map.nearest(game.pos).piece]?.move ?? on;
      // The speed on reaching the gap before each move.
      const piece = map.pieces[map.nearest(game.pos).piece];
      const move = piece === map.pieces.at(-2) ? map.moves : piece?.move;
      const flowing = game.ticks - game.respawnedAt > 500; // not just put back on a ramp
      if (move != null && !v[move] && flowing) v[move] = Math.round(game.speed);
    },
  });
  return { ...run, rider, clean: run.finished && !run.falls, steps, v, lost };
}

/** The best tuning for a level, at its own difficulty or another. */
export function tuneLevel(id, hard, { limit, flips = Infinity, drops = [0, -50, 50, -90, 100], shares = [0.87, 0.93, 0.8] } = {}) {
  const moves = levelOf(id).recipe.split(' ');
  const curves = moves.filter((m) => /[<>()]\d/.test(m[0] + m[1])).length;
  const build = (tune) => Object.assign(buildLevel(id, tune, hard), { moves: moves.length });
  let best = null;
  let flip = 0;
  for (const drop of drops) {
    if (best?.falls === 1) break; // good enough: the bake still asks for a clean line
    for (const share of shares) { // people are a little slower than the bot
      let tune = { drop, v: [], flip };
      // Ride, measure, resize for the real speeds, and ride again.
      for (let round = 0; round < 6; round++) {
        while (tune.flip < Math.min(flips, 2 ** curves) && overlaps(build(tune))) tune = { ...tune, flip: tune.flip + 1 };
        flip = tune.flip;
        if (flip >= Math.min(flips, 2 ** curves)) throw new Error(`${id} runs into itself whichever way it turns`);
        const map = build(tune);
        const runs = [];
        let falls = 0;
        for (const rider of RIDERS) {
          const run = ride(map, rider, limit);
          runs.push(run);
          falls += run.finished ? run.falls : 20;
          if (best && falls >= best.falls && runs.length > 1) break;
        }
        const settled = tune.v.length > 0;
        if (settled && (!best || falls < best.falls)) {
          best = { falls, tune, runs };
          if (!falls) return best;
        }
        const v = moves.concat('end').map((_, i) => {
          const seen = runs.map((r) => r.v[i]).filter(Boolean);
          return i && seen.length ? Math.round((seen.reduce((s, x) => s + x, 0) / seen.length) * share) : 0;
        });
        if (v.every((x, i) => Math.abs(x - (tune.v[i] ?? 0)) < 25)) break;
        tune = { ...tune, v };
      }
    }
  }
  return best;
}

export function bake(id, hard) {
  const { falls, tune, runs } = tuneLevel(id, hard);
  const map = buildLevel(id, tune, hard);
  const clean = [...runs, ...FASTER.map((rider) => ride(map, rider))].filter((r) => r.clean).sort((a, b) => a.time - b.time);
  const [quick] = clean;
  if (!quick) return { id, falls, tune, by: null, par: null, top: 0, line: [] };
  return {
    id, falls, clean: clean.length, tune, by: LINES.indexOf(quick.rider), par: Math.round(quick.time * 100) / 100, top: Math.round(quick.game.top),
    line: quick.steps.filter((_, i) => i % EVERY === 0).flatMap((s) => s.map(Math.round)),
  };
}

function save(out) {
  const text = LEVELS.filter((l) => out[l.id]).map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(out[id])},\n`).join('');
  writeFileSync(new URL('../src/baked.js', import.meta.url), `// Written by scripts/bake.mjs. Do not edit.\nexport const baked = {\n${text}};\n`);
}

if (process.argv[2] === '--bake-worker') {
  process.on('message', (id) => process.send(bake(id)));
} else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const only = process.argv.slice(2);
  const todo = LEVELS.map((l) => l.id).filter((id) => !only.length || only.includes(id)).reverse(); // the longest first
  const out = { ...baked };
  await Promise.all(
    Array.from({ length: 4 }, () => new Promise((done) => {
      const worker = fork(new URL(import.meta.url), ['--bake-worker']);
      const next = () => {
        const id = todo.shift();
        if (id) worker.send(id);
        else done(worker.kill());
      };
      worker.on('message', ({ id, falls, clean, ...rest }) => {
        console.log(id.padEnd(8), 'falls', falls, 'clean lines', clean ?? 0, 'par', rest.par, 'top', rest.top, 'drop', rest.tune.drop, 'flip', rest.tune.flip);
        out[id] = rest;
        save(out);
        next();
      });
      next();
    })),
  );
}
