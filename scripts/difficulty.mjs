// How hard is each level for a person? A bot with a human's delays and slips
// (HUMAN in test/bot.js) rides each one many times and its falls are counted.
// It was matched to real recorded runs: on the levels they were played on, it
// takes about as long, falls about as often and holds its line about as well.
//   node scripts/difficulty.mjs                  all levels, 40 runs each
//   node scripts/difficulty.mjs w1-3 w2-5        only these
//   node scripts/difficulty.mjs --runs 200       more runs
//   node scripts/difficulty.mjs --hard 0.4,0.5 w1-3   the level at other difficulties
//   node scripts/difficulty.mjs --build 473e57e  the levels of an earlier commit
import { execFileSync, fork } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HUMAN, playHalls } from '../test/bot.js';

const LIMIT = 500; // seconds before a run counts as given up

async function measure({ id, from, to, hard, base }) {
  const { buildLevel } = await import(new URL('src/levels.js', base));
  const tune = hard == null ? undefined : (await import('./bake.mjs')).tuneLevel(id, hard).tune;
  const map = buildLevel(id, tune, hard);
  const runs = [];
  for (let seed = from; seed < to; seed++) {
    const spots = [];
    const run = playHalls(map, {
      hand: HUMAN, seed, limit: LIMIT,
      log: (event, _, game) => {
        if (event === 'checkpoint') spots.push(game.missed ?? 0);
        // The ramp being ridden or flown to when it went wrong.
        if (event === 'fall' || event === 'rescue') {
          let k = Math.max(0, map.nearest(game.pos).piece);
          if (map.pieces[k].type === 'gap') k++;
          game.missed = k;
        }
      },
    });
    runs.push({ time: run.time, falls: run.falls, finished: run.finished, spots });
  }
  return { runs, names: map.pieces.map((p) => p.name ?? p.type) };
}

if (process.argv[2] === '--worker') {
  process.on('message', async (job) => process.send(await measure(job)));
} else {
  const args = process.argv.slice(2);
  const option = (name) => {
    const i = args.indexOf(name);
    return i < 0 ? null : args.splice(i, 2)[1];
  };
  const runs = Number(option('--runs') ?? 40);
  const hards = option('--hard')?.split(',').map(Number) ?? [null];
  const build = option('--build');
  let base = new URL('../', import.meta.url).href;
  if (build) {
    const dir = mkdtempSync(join(tmpdir(), 'thumb-surf-'));
    writeFileSync(join(dir, 'src.tar'), execFileSync('git', ['archive', build, 'src', 'package.json'], { cwd: new URL('../', import.meta.url), maxBuffer: 1e8 }));
    execFileSync('tar', ['-xf', 'src.tar'], { cwd: dir });
    base = pathToFileURL(dir + '/').href;
  }
  const { LEVELS } = await import(new URL('src/levels.js', base));
  const rows = LEVELS.filter((l) => !args.length || args.includes(l.id)).flatMap((l) => hards.map((hard) => ({ level: l, hard, runs: [], left: 0 })));
  const jobs = rows.flatMap((row) => {
    const share = hards[0] == null ? 10 : runs; // tuning again for every share would be slow
    const parts = [];
    for (let from = 1; from <= runs; from += share) parts.push({ row, id: row.level.id, hard: row.hard, from, to: Math.min(runs + 1, from + share), base });
    row.left = parts.length;
    return parts;
  });
  const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
  const print = ({ level, hard, runs, names }) => {
    const falls = runs.map((r) => r.falls);
    const mean = falls.reduce((a, b) => a + b, 0) / runs.length;
    const spots = new Map();
    for (const r of runs) for (const k of r.spots) spots.set(k, (spots.get(k) ?? 0) + 1);
    const worst = [...spots].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${names[k]} ${(n / runs.length).toFixed(1)}`);
    console.log([
      level.id.padEnd(8), level.name.padEnd(15), String(hard ?? level.hard.toFixed(2)).padStart(5),
      mean.toFixed(1).padStart(6), `${quantile(falls, 0.1)}-${quantile(falls, 0.9)}`.padStart(8),
      `${Math.round((100 * falls.filter((f) => !f).length) / runs.length)}%`.padStart(6),
      `${Math.round((100 * runs.filter((r) => r.finished).length) / runs.length)}%`.padStart(9),
      quantile(runs.map((r) => r.time), 0.5).toFixed(0).padStart(6), ` ${worst.join(', ')}`,
    ].join(' '));
  };
  console.log('level    name             hard  falls   10-90%  clean  finished  time  where most falls are, per run');
  const waiting = [...rows];
  await Promise.all(Array.from({ length: 4 }, () => new Promise((done) => {
    const worker = fork(fileURLToPath(import.meta.url), ['--worker']);
    let job;
    const next = () => {
      job = jobs.shift();
      if (!job) return done(worker.kill());
      const { row, ...rest } = job;
      worker.send(rest);
    };
    worker.on('message', ({ runs, names }) => {
      const { row } = job;
      row.runs.push(...runs);
      row.names = names;
      row.left--;
      while (waiting[0] && !waiting[0].left) print(waiting.shift());
      next();
    });
    next();
  })));
}
