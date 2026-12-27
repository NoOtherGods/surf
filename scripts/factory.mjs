// Makes levels for the suits. Recipes are written by dice, but nothing gets in
// that a steady bot can't ride cleanly from start to end. A second bot with a
// human's delays and slips then rides each one, and its falls set the order.
//   node scripts/factory.mjs               fill every place that is still empty
//   node scripts/factory.mjs --only sky    one world
//   node scripts/factory.mjs --time 55     stop after so many seconds
// Results go to src/suitlevels.js after every level, so it can be stopped and
// started again.
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/halls.js';
import { addLevels, buildLevel } from '../src/levels.js';
import { PLACES, SHORT, LONG } from '../src/suits.js';
import { HUMAN, playHalls } from '../test/bot.js';
import { LINES, ride, tuneLevel } from './bake.mjs';

for (const t of Object.values(THEMES)) t.walls = 'open'; // suits have scenery in place of halls

function dice(seed) {
  let s = (seed * 48271 + 11) % 2147483647;
  for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** One recipe. taste: how often a world uses each kind of ramp. */
export function write(taste, moves, hardAt, r) {
  const out = ['P', 'N'];
  let heading = 0;
  let side = r() < 0.5 ? 'l' : 'r';
  let last = 'N';
  let before = 'P';
  let boosts = 0;
  const bag = Object.entries(taste);
  while (out.length < moves - 2) {
    const hard = hardAt(out.length / moves);
    // What needs skill comes in as levels get harder.
    const from = { H: 0.12, W: 0.3, M: 0.35, D: 0.3, S: 0.25, F: 0.15, '[': 0.3, '(': 0.25 };
    const open = bag.map(([k, w]) => [k, (k === last && 'HDFM(BT'.includes(k)) || (k === last && k === before) || hard < (from[k] ?? 0) ? 0 : w * (k === last ? 0.3 : k === before ? 0.7 : 1)]);
    let at = r() * open.reduce((s, [, w]) => s + w, 0);
    const [kind] = open.find(([, w]) => (at -= w) <= 0) ?? ['N'];
    if (last === 'H' && 'HS('.includes(kind)) continue;
    const other = side === 'l' ? 'r' : 'l';
    const aside = r() < 0.2 + hard * 0.7 ? other : '';
    if (kind === '<') {
      // Never turns back on itself for long.
      const way = Math.abs(heading) > 60 ? -Math.sign(heading) : r() < 0.5 ? 1 : -1;
      const by = Math.round((50 + r() * 70) / 10) * 10;
      heading += way * by;
      out.push(`${way > 0 ? '<' : '>'}${by}`);
    } else if (kind === '(') out.push(r() < 0.5 ? '(360' : ')360');
    else if (kind === '[') {
      out.push(side === 'l' ? ']' : '[');
      side = other;
    } else if (kind === 'H') out.push(`H${3 + Math.floor(r() * (1.4 + hard * 1.8))}`);
    else if (kind === 'S') {
      out.push('hS', `${aside}S`);
      if (aside) side = other;
    } else if (kind === 'B') {
      if (boosts++ > moves / 7) continue;
      out.push('B');
    } else {
      const far = hard > 0.6 && 'NW'.includes(kind) && r() < 0.18 ? 'f' : '';
      const bent = hard > 0.45 && kind === 'N' && r() < 0.25 ? `${r() < 0.5 ? '<' : '>'}${15 + Math.round(r() * 2) * 5}` : '';
      out.push(`${far || (kind === 'V' ? '' : aside)}${kind}${bent}`);
      if (aside && !far && kind !== 'V') side = other;
    }
    [before, last] = [last, kind];
  }
  return out.concat('N', 'N').join(' ');
}

const ease = (map, seeds, limit) => {
  let [falls, time] = [0, 0];
  for (let seed = 1; seed <= seeds; seed++) {
    const run = playHalls(map, { hand: HUMAN, seed, limit });
    falls += run.falls + (run.finished ? 0 : 5);
    time += run.time;
  }
  return Math.round((falls / time) * 6000) / 100; // falls a minute
};

function make({ place, slot, seed }) {
  const world = PLACES[place];
  const long = slot[0] === 'm';
  const n = Number(slot.slice(1));
  const r = dice(seed * 1009 + place * 101 + n * 7 + (long ? 5000 : 0));
  const [low, high] = world.hard;
  let hard;
  let moves;
  if (long) {
    const top = low + (high - low) * ((n + 1) / LONG);
    hard = [Math.round(Math.max(0, top - 0.4) * 100) / 100, Math.round(top * 100) / 100];
    moves = 62 + n * 14;
  } else {
    hard = Math.round((low + (high - low) * (n / (SHORT - 1)) ** 0.85) * 100) / 100;
    moves = 13 + Math.round((n / SHORT) * 9 + r() * 3);
  }
  let recipe = write(world.taste, moves, (t) => (long ? hard[0] + (hard[1] - hard[0]) * t : hard), r);
  const id = `try-${seed}`;
  const limit = long ? 420 : 120;
  let map;
  let tune;
  let clean;
  // Where riders fall, an easier ramp takes the place of the one they missed.
  for (let mend = 0; mend < (long ? 24 : 5); mend++) {
    addLevels([{ id, recipe, hard, theme: 'saltwind', place: world.key }]);
    let best;
    try {
      best = tuneLevel(id, undefined, { limit, flips: long ? 1 : 16, ...(long ? { drops: [0], shares: [0.87] } : { drops: [0, -50, 50] }) });
    } catch {
      return null;
    }
    if (!best) return null;
    ({ tune } = best);
    map = buildLevel(id, tune);
    const runs = best.runs.concat(best.falls > (long ? 4 : 3) ? [] : LINES.slice(3, long ? 9 : 15).map((line) => ride(map, line, limit)));
    clean = runs.filter((x) => x.clean).sort((a, b) => a.time - b.time);
    if (clean.length && best.falls < (long ? 5 : 3)) break;
    clean = [];
    const count = new Map();
    for (const x of runs) for (const k of x.lost) count.set(k, (count.get(k) ?? 0) + 1);
    if (process.env.LOUD) console.log(mend, best.falls, runs.map((x) => (x.finished ? x.falls : `stuck ${x.lost.at(-1)}`)).join(), [...count].slice(0, 8).join(' | '));
    const worst = [...count].sort((a, b) => b[1] - a[1]).slice(0, long ? 3 : 1).map(([k]) => k);
    if (!worst.length) return null;
    const list = recipe.split(' ');
    for (const k of worst) {
      const at = Math.min(list.length - 3, Math.max(1, k));
      if (list[at] === 'N') list[at - 1] = at > 3 ? 'N' : list[at - 1];
      list[at] = list[at] === 'N' ? 'V' : 'N';
    }
    if (list.join(' ') === recipe) return null;
    recipe = list.join(' ');
  }
  if (!clean.length || (long && clean[0].time < 100)) return null;
  return { recipe, hard, tune: { ...tune, v: tune.v.map(Math.round) }, par: Math.round(clean[0].time * 100) / 100, top: Math.round(clean[0].game.top), ease: ease(map, long ? 3 : 6, limit * 1.5) };
}

if (process.argv[2] === '--worker') process.on('message', (job) => {
  let level = null;
  try {
    level = make(job);
  } catch {} // a rider who overshoots everything: try another recipe
  process.send({ job, made: level });
});
else {
  const args = process.argv.slice(2);
  const option = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
  const { made } = await import('../src/suitlevels.js');
  const until = Date.now() + Number(option('--time') ?? 1e6) * 1000;
  const jobs = [];
  PLACES.forEach((w, place) => {
    if (option('--only') && w.key !== option('--only')) return;
    made[w.key] ??= {};
    for (const slot of [...Array.from({ length: SHORT }, (_, i) => `s${i}`), ...Array.from({ length: LONG }, (_, i) => `m${i}`)]) if (!made[w.key][slot]) jobs.push({ place, slot, seed: 1 + Math.floor(Math.random() * 1e5) });
  });
  if (option('--kind')) jobs.splice(0, jobs.length, ...jobs.filter((j) => j.slot[0] === option('--kind')));
  jobs.sort((a, b) => (a.slot[0] === 'm') - (b.slot[0] === 'm') || Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  let [tries, got] = [0, 0];
  const save = () => {
    const text = PLACES.filter((w) => made[w.key]).map((w) => `  ${w.key}: {\n${Object.entries(made[w.key]).map(([k, l]) => `    ${k}: ${JSON.stringify(l)},\n`).join('')}  },\n`).join('');
    writeFileSync(new URL('../src/suitlevels.js', import.meta.url), `// Written by scripts/factory.mjs. Do not edit.\nexport const made = {\n${text}};\n`);
  };
  await Promise.all(Array.from({ length: Number(option('--workers') ?? 4) }, () => new Promise((done) => {
    const worker = fork(fileURLToPath(import.meta.url), ['--worker']);
    const next = () => {
      const job = Date.now() < until && jobs.shift();
      if (job) worker.send(job);
      else done(worker.kill());
    };
    worker.on('message', ({ job, made: level }) => {
      tries++;
      if (level) {
        made[PLACES[job.place].key][job.slot] = level;
        got++;
        console.log(PLACES[job.place].key, job.slot, `${level.par}s`, 'falls a minute', level.ease);
        save();
      } else jobs.push({ ...job, seed: job.seed + 1 });
      next();
    });
    setTimeout(() => done(worker.kill()), until - Date.now() + 4000).unref();
    next();
  })));
  console.log(`${got} made in ${tries} tries, ${jobs.length} places left`);
  process.exit();
}
