// Sizes the big maps of src/maps.js for the speed they are ridden at, proves that
// each can be ridden without a fall, counts how often a person would fall where,
// and writes src/mapsmade.js.
//   node scripts/maps.mjs            all of them, side by side
//   node scripts/maps.mjs sky neo    only these
//   node scripts/maps.mjs --look sky   only where people fall, on the map as it is
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HUMAN, LINES, playHalls, ride } from '../src/bot.js';
import { addLevels, buildLevel } from '../src/levels.js';
import { MAPS, mapOf } from '../src/maps.js';
import { mapsMade } from '../src/mapsmade.js';
import { PLACES } from '../src/suits.js';
import { tuneLevel } from './bake.mjs';

const LIMIT = 500; // seconds
const PEOPLE = 12;

/** Falls a minute for a person, and act by act where they come from. */
function people(map, level) {
  const [falls, times] = [[], []];
  const spots = new Map();
  for (let seed = 1; seed <= PEOPLE; seed++) {
    let on = 0;
    const run = playHalls(map, {
      hand: HUMAN, seed, limit: LIMIT * 2,
      // The ramp after the last one that was touched is the one that was missed.
      watch: (game) => (game.rampNormal || game.hopping) && !game.lost && (on = map.pieces[map.nearest(game.pos).piece]?.step ?? on),
      log: (event) => event === 'fall' && spots.set(on + 1, (spots.get(on + 1) ?? 0) + 1),
    });
    falls.push(run.falls + (run.finished ? 0 : 50));
    times.push(run.time);
  }
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const recipe = level.recipe.split(' ');
  const acts = level.acts.map(({ name, from }, a) => {
    const to = level.acts[a + 1]?.from ?? recipe.length;
    const own = [...spots].filter(([k]) => k >= from && k < to).sort((x, y) => y[1] - x[1]);
    return `    ${name.padEnd(22)} ${(sum(own.map(([, n]) => n)) / PEOPLE).toFixed(1)} falls  ${own.slice(0, 4).map(([k, n]) => `${recipe[k]} at ${k}: ${(n / PEOPLE).toFixed(1)}`).join(', ')}`;
  });
  falls.sort((a, b) => a - b);
  return { ease: Math.round((sum(falls) / sum(times)) * 6000) / 100, text: `falls ${falls.join(' ')}, about ${Math.round(sum(times) / PEOPLE)}s\n${acts.join('\n')}` };
}

function make(key, onlyLook) {
  const level = mapOf(PLACES.find((p) => p.key === key));
  addLevels([level]);
  if (onlyLook) return { text: people(buildLevel(level.id), level).text };
  const { tune, falls, runs } = tuneLevel(level.id, undefined, { limit: LIMIT, flips: 1, drops: [0, -50, 50], shares: [0.87, 0.93] });
  const map = buildLevel(level.id, tune);
  const all = runs.concat(LINES.slice(3).map((line) => ride(map, line, LIMIT)));
  const clean = all.filter((r) => r.clean).sort((a, b) => a.time - b.time);
  const lost = new Map();
  for (const r of all) for (const k of r.lost) lost.set(k, (lost.get(k) ?? 0) + 1);
  const human = people(map, level);
  const text = `steady falls ${falls}, clean ${clean.length} of ${all.length}, lost at ${[...lost].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${level.recipe.split(' ')[k]} at ${k}: ${n}`).join(', ')}\n    falls a minute ${human.ease}, ${human.text}`;
  if (!clean.length) return { text: `NOT CLEAN ${text}` };
  return {
    text: `par ${clean[0].time.toFixed(1)}s, top ${Math.round(clean[0].game.top)}, ${text}`,
    made: { tune: { ...tune, v: tune.v.map(Math.round) }, par: Math.round(clean[0].time * 100) / 100, top: Math.round(clean[0].game.top), ease: human.ease },
  };
}

if (process.argv[2] === '--worker') {
  process.on('message', ({ key, look }) => {
    let out;
    try {
      out = make(key, look);
    } catch (e) {
      out = { text: `FAILED ${e.message}` };
    }
    process.send(out);
  });
} else {
  const args = process.argv.slice(2);
  const look = args.includes('--look');
  const keys = args.filter((a) => a !== '--look');
  const todo = Object.keys(MAPS).filter((k) => !keys.length || keys.includes(k));
  await Promise.all(todo.map((key) => new Promise((done) => {
    const worker = fork(fileURLToPath(import.meta.url), ['--worker']);
    worker.on('message', ({ made, text }) => {
      console.log(`${key} ${text}`);
      if (made) {
        mapsMade[key] = made;
        writeFileSync(new URL('../src/mapsmade.js', import.meta.url), `// Written by scripts/maps.mjs. Do not edit.\nexport const mapsMade = {\n${Object.keys(MAPS).filter((k) => mapsMade[k]).map((k) => `  ${k}: ${JSON.stringify(mapsMade[k])},\n`).join('')}};\n`);
      }
      done(worker.kill());
    });
    worker.send({ key, look });
  })));
}
