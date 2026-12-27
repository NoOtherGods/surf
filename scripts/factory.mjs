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
import { IDEAS, planOf } from '../src/ideas.js';
import { made } from '../src/suitlevels.js';
import { HUMAN, playHalls } from '../test/bot.js';
import { LINES, ride, tuneLevel } from './bake.mjs';

for (const t of Object.values(THEMES)) t.walls = 'open'; // suits have scenery in place of halls

function dice(seed) {
  let s = (seed * 48271 + 11) % 2147483647;
  for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** One recipe round one idea: shown plainly, then in ever harder forms, with a breather now and then. */
export function write(idea, plan, moves, hardAt, r) {
  const out = ['P', 'N'];
  const chapters = idea === 'finale' || !idea ? plan.slice(0, -1) : [idea];
  let heading = 0;
  let last = -1;
  let n = 0;
  // A mirror image is as good as the cell itself.
  const mirror = { '<': '>', '>': '<', '(': ')', ')': '(', '[': ']', ']': '[', l: 'r', r: 'l' };
  const flip = (cell) => cell.replace(/[<>()[\]lr]/g, (c) => mirror[c]);
  const bend = (cell) => [...cell.matchAll(/(^| )([<>])(\d+)/g)].reduce((s, [, , way, by]) => s + (way === '<' ? 1 : -1) * by, 0);
  let left = [...chapters];
  while (out.length < moves - 2) {
    const u = out.length / moves;
    if (!left.length) left = [...chapters];
    // The finale skips about, a marathon goes through the chapters in order.
    const key = idea === 'finale' ? left.splice(Math.floor(r() * left.length), 1)[0] : chapters[Math.min(chapters.length - 1, Math.floor(u * chapters.length))];
    const cells = IDEAS[key][1];
    let k = Math.min(cells.length - 1, Math.floor((idea && idea !== 'finale' ? u * 1.15 : hardAt(u)) * cells.length + r() * 0.8));
    if (k === last && chapters.length === 1) k = (k + 1) % cells.length;
    last = k;
    let cell = cells[k];
    const by = bend(cell);
    if (by ? Math.abs(heading + by) > Math.abs(heading - by) : r() < 0.5) cell = flip(cell);
    heading += bend(cell);
    // Never the same block row, spiral or slide twice without a way out of it.
    if ('H('.includes(out.at(-1).replace(')', '(').replace('m', '')[0]) || (n && n % 3 === 0 && key !== 'norest') || (out.at(-1)[0] === 'B' && cell[0] === 'B')) out.push(key === 'norest' ? 'V' : r() < 0.6 ? 'N' : 'V');
    out.push(...cell.split(' '));
    n++;
  }
  return out.concat('N', 'N').join(' ');
}

const mirrored = { '<': '>', '>': '<', '(': ')', ')': '(', '[': ']', ']': '[', l: 'r', r: 'l' };
/** A finale or a marathon: stretches of the world's own levels, which are known to work, joined up. */
function stitch(levels, finale, moves, r) {
  let pick = [...levels];
  if (finale) {
    while (pick.length > 7) pick.splice(Math.floor(r() * pick.length), 1);
    pick.sort(() => r() - 0.5);
  }
  const out = ['P', 'N'];
  let heading = 0;
  for (const [i, l] of pick.entries()) {
    const list = l.recipe.split(' ').slice(2, -2);
    const size = Math.max(2, Math.round((moves - out.length) / (pick.length - i)) - 1);
    // From one breather to another.
    const starts = list.map((m, k) => k).filter((k) => list[k] !== 'N' && list[k] !== 'V' && (!k || list[k - 1] === 'N' || list[k - 1] === 'V') && k + 2 <= list.length);
    const from = starts.filter((k) => k + size <= list.length + 1);
    const at = (from.length ? from : [starts[0] ?? 0])[Math.floor(r() * (from.length || 1))];
    let end = Math.min(list.length, at + size);
    while (end < list.length && list[end] !== 'N' && list[end] !== 'V' && end < at + size + 3) end++;
    let part = list.slice(at, end);
    const by = part.reduce((sum, m) => sum + [...m.matchAll(/([<>])(\d+)/g)].reduce((q, [, way, d]) => q + (way === '<' ? 1 : -1) * d, 0), 0);
    if (by && Math.abs(heading + by) > Math.abs(heading - by)) part = part.map((m) => m.replace(/[<>()[\]lr]/g, (c) => mirrored[c]));
    heading += Math.abs(heading + by) > Math.abs(heading - by) ? -by : by;
    out.push(...part, 'N');
  }
  return out.concat('N').join(' ');
}

/** Falls a minute that a level should cost, from the first to the last. */
const target = ([low, high], t) => 0.15 + (low + (high - low) * t) ** 1.7 * 4.6;

const ease = (map, seeds, limit) => {
  let [falls, time] = [0, 0];
  for (let seed = 1; seed <= seeds; seed++) {
    const run = playHalls(map, { hand: HUMAN, seed, limit });
    falls += run.falls + (run.finished ? 0 : 5);
    time += run.time;
  }
  return Math.round((falls / time) * 6000) / 100; // falls a minute
};

function make({ place, slot, seed, fails = 0 }) {
  const world = PLACES[place];
  const long = slot[0] === 'm';
  const n = Number(slot.slice(1));
  const r = dice(seed * 1009 + place * 101 + n * 7 + (long ? 5000 : 0));
  const [low, high] = world.hard;
  const plan = planOf(world.key);
  const idea = long ? null : plan[n];
  let hard;
  let moves;
  if (long) {
    const top = Math.max(0.2, low + (high - low) * (0.5 + 0.25 * n) - fails * 0.05);
    hard = [Math.round(Math.max(0, top - 0.4) * 100) / 100, Math.round(top * 100) / 100];
    moves = 62 + n * 6;
  } else {
    hard = Math.round((low + (high - low) * (n / (SHORT - 1)) ** 0.85 + (r() - 0.5) * 0.24) * 100) / 100;
    // Where nobody gets through, a little easier every time.
    hard = Math.round(Math.max(0, Math.min(1, hard - (idea === 'finale' ? 0.12 : 0) - fails * 0.035)) * 100) / 100;
    moves = (idea === 'finale' ? 21 : 13) + Math.round((n / SHORT) * 7 + r() * 2);
  }
  const known = plan.slice(0, -1).map((k, i) => made[world.key]?.[`s${i}`]).filter((l, i) => l?.idea === plan[i]);
  // The second marathon goes its own way through the world, and leaves out what nobody gets through.
  if (long && n) {
    known.sort((a, b) => a.ease - b.ease);
    known.length -= Math.min(4, 1 + fails);
    known.sort((a, b) => a.ease - b.ease + (r() - 0.5) * 1.6);
  }
  let recipe = known.length > 7 && (long || idea === 'finale') ? stitch(known, !long, moves, r) : write(idea, plan, moves, (t) => (long ? hard[0] + (hard[1] - hard[0]) * t : hard), r);
  const id = `try-${seed}`;
  const limit = long ? 420 : 120;
  let map;
  let tune;
  let clean;
  // Where riders fall, an easier ramp takes the place of the one they missed.
  for (let mend = 0; mend < (long ? 24 : idea === 'finale' ? 9 : 6); mend++) {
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
  // An idea that had to be mended away is no idea any more.
  const own = idea && idea !== 'finale' && IDEAS[idea][1].join(' ').match(/[A-Z<>()[\]](?=\d|\s|$|[<>])/g)?.filter((c) => c !== 'N');
  if (own?.length && recipe.split(' ').filter((m) => own.some((c) => m.includes(c) || ('<>()[]'.includes(c) && /[<>()[\]]/.test(m)))).length < 2) return null;
  return { idea: idea ?? 'chapters', recipe, hard, tune: { ...tune, v: tune.v.map(Math.round) }, par: Math.round(clean[0].time * 100) / 100, top: Math.round(clean[0].game.top), ease: ease(map, long ? 3 : 6, limit * 1.5) };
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
  const until = Date.now() + Number(option('--time') ?? 1e6) * 1000;
  const jobs = [];
  PLACES.forEach((w, place) => {
    if (option('--only') && w.key !== option('--only')) return;
    made[w.key] ??= {};
    for (const k of Object.keys(made[w.key])) if (Number(k.slice(1)) >= (k[0] === 's' ? SHORT : LONG)) delete made[w.key][k];
    for (const slot of [...Array.from({ length: SHORT }, (_, i) => `s${i}`), ...Array.from({ length: LONG }, (_, i) => `m${i}`)]) if (!made[w.key][slot] || made[w.key][slot].idea !== (slot[0] === 'm' ? 'chapters' : planOf(w.key)[slot.slice(1)])) jobs.push({ place, slot, seed: 1 + Math.floor(Math.random() * 1e5) });
  });
  if (option('--slot')) jobs.splice(0, jobs.length, ...jobs.filter((j) => option('--slot').split(',').includes(j.slot)));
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
    worker.on('message', ({ job, made: found }) => {
      let level = found;
      tries++;
      // Short levels get a few tries, to come as near as they can to how hard they should be.
      const place = PLACES[job.place];
      const wanted = target(place.hard, Number(job.slot.slice(1)) / (SHORT - 1));
      const off = (l) => Math.abs(Math.log((l.ease + 0.3) / (wanted + 0.3)));
      if (level && job.best && off(job.best) < off(level)) level = job.best;
      const tried = (job.tried ?? 0) + 1;
      if (job.slot[0] === 's' && (level ?? job.best) && off(level ?? job.best) > 0.22 && tried < 7) {
        jobs.unshift({ ...job, tried, best: level ?? job.best, seed: job.seed + 1 });
        return next();
      }
      level ??= job.best;
      if (level) {
        made[place.key][job.slot] = level;
        got++;
        console.log(place.key, job.slot, level.idea, `${level.par}s`, 'falls a minute', level.ease, 'wanted', wanted.toFixed(1), 'tries', tried);
        save();
      } else jobs.push({ ...job, seed: job.seed + 1, fails: (job.fails ?? 0) + 1 }), console.log('  not', place.key, job.slot, `(${(job.fails ?? 0) + 1})`);
      next();
    });
    setTimeout(() => done(worker.kill()), until - Date.now() + 4000).unref();
    next();
  })));
  console.log(`${got} made in ${tries} tries, ${jobs.length} places left`);
  process.exit();
}
