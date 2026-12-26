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

function bake(id) {
  const tunes = [{}];
  for (const keep of [0.35, 0.25, 0.45, 0.6]) {
    for (const curve of [200, 100, 300, 20]) for (const step of [220, 300, 150]) tunes.push({ curve, step, keep });
  }
  let best = null;
  for (const tune of id === 'arcadia' ? [{}] : tunes) {
    const map = buildLevel(id, tune);
    let falls = 0;
    let quick = null;
    for (const choice of ROUTES) {
      const sides = naturalSides(map.pieces, choice);
      const run = playHalls(map, { sides, limit: 120 });
      falls += run.finished ? run.falls : 20;
      if (run.finished && !run.falls && !(quick?.time <= run.time)) quick = { time: run.time, sides };
      if (best && falls >= best.falls) break;
    }
    if (best && falls >= best.falls) continue;
    best = { falls, tune, quick };
    if (!falls) break;
  }
  const map = buildLevel(id, best.tune);
  const line = [];
  const { tick } = Game.prototype;
  Game.prototype.tick = function (input) {
    if (this.state === 'running' && this.ticks % EVERY === 0) line.push(...this.pos.map(Math.round));
    return tick.call(this, input);
  };
  if (best.quick) playHalls(map, { sides: best.quick.sides });
  Game.prototype.tick = tick;
  return { id, falls: best.falls, tune: best.tune, par: best.quick && Math.round(best.quick.time * 100) / 100, line };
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
        console.log(id, 'falls', falls, 'par', rest.par, JSON.stringify(rest.tune));
        out[id] = rest;
        next();
      });
      next();
    })),
  );
  const text = LEVELS.filter((l) => out[l.id]).map(({ id }) => `  ${JSON.stringify(id)}: ${JSON.stringify(out[id])},\n`).join('');
  writeFileSync(new URL('../src/baked.js', import.meta.url), `// Written by scripts/bake.mjs. Do not edit.\nexport const baked = {\n${text}};\n`);
}
