// Where a fall puts riders back. scripts/maps.mjs notes how its riders came to a part, but
// they often land late on its first ramp, and whoever starts there has no time to line up the
// next jump. This finds a better way in: out of the air, onto the beginning of the ramp.
//   node scripts/marks.mjs          for every map in src/mapsmade.js, four at a time
//   node scripts/marks.mjs ttp cam  only these
//   node scripts/marks.mjs --short  only where there is hardly any time
//   node scripts/marks.mjs --look   only how much time each gives
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HUMAN, LINES, linesOf, playHalls } from '../src/bot.js';
import { Game } from '../src/game.js';
import { addLevels, buildLevel } from '../src/levels.js';
import { mapOf } from '../src/maps.js';
import { mapsMade } from '../src/mapsmade.js';
import { PLACES } from '../src/suits.js';

const SHORT = 0.8; // seconds
const round = (x, k) => Math.round(x * 10 ** k) / 10 ** k;
const pack = ({ pos, vel, yaw }) => [...pos.map((x) => round(x, 2)), ...vel.map((x) => round(x, 1)), round(yaw, 4)];
const markOf = ([x, y, z, a, b, c, yaw], stage) => ({ pos: [x, y, z], vel: [a, b, c], yaw, stage });

/** The first ramp of a part: its piece, and where it begins and ends along the course. */
function rampOf(map, from) {
  const k = map.pieces.findIndex((p) => p.step === from && p.type !== 'gap' && p.type !== 'start');
  const own = map.path.filter((q) => q.piece === k);
  const first = map.path[map.path.indexOf(own[0]) - 1] ?? own[0];
  return { k, piece: map.pieces[k], from: first.at, to: own.at(-1).at };
}

const along = (map, d) => {
  const i = Math.max(1, map.path.findIndex((q) => q.at >= d));
  const [a, b] = [map.path[i - 1], map.path[i]];
  const t = (d - a.at) / (b.at - a.at || 1);
  return { p: a.p.map((c, j) => c + (b.p[j] - c) * t), yaw: b.yaw };
};
const beside = (s, x) => [s.p[0] + Math.cos(s.yaw) * x, s.p[1], s.p[2] - Math.sin(s.yaw) * x];

/** How high a rider is who touches the ramp here, or null. */
function surface(map, s, x) {
  const game = new Game(map);
  game.launch();
  const [px, y, pz] = beside(s, x);
  Object.assign(game, { pos: [px, y + 700, pz], vel: [0, -900, 0], yaw: s.yaw });
  for (let i = 0; i < 200; i++) {
    game.tick({});
    if (game.falls) return null;
    if (game.rampNormal || game.hopping) return game.pos[1];
  }
  return null;
}

/** Seconds from a mark until its first ramp ends, at the speed it has. */
export function timeAt(map, a, from) {
  const { pos, vel } = map.marks[a];
  const ramp = rampOf(map, from);
  const s = along(map, ramp.to);
  const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)];
  return ((s.p[0] - pos[0]) * f[0] + (s.p[2] - pos[2]) * f[1]) / Math.hypot(vel[0], vel[2]);
}

/** How many of these people get two ramps further from here, or to the end of the part. */
function share(map, level, a, mark, seeds, hand = HUMAN) {
  const stage = map.marks[a].stage;
  const own = map.marks[a];
  map.marks[a] = markOf(mark, stage);
  const { from } = level.acts[a];
  const goal = Math.min(from + 2, level.recipe.split(' ').length - 1);
  let good = 0;
  for (const seed of seeds) {
    let there = false;
    playHalls(map, {
      hand, seed, begin: { mark: a }, limit: 14, enough: 1,
      until: (game) => there || game.falls > 0,
      watch: (game) => {
        if (!game.falls && (game.rampNormal || game.hopping) && (map.pieces[map.nearest(game.pos).piece]?.step ?? 0) >= goal) there = true;
      },
    });
    good += there;
  }
  map.marks[a] = own;
  return good / seeds.length;
}

/** Does somebody steady get through the whole part from here? As test/suits.test.js asks. */
function rideable(map, level, a, mark) {
  const own = map.marks[a];
  map.marks[a] = markOf(mark, own.stage);
  const ok = LINES.some((line) => {
    let done = false;
    const run = playHalls(map, { ...line, begin: { mark: a }, enough: 1, limit: 120, until: (game) => (done ||= game.mark > a) || game.falls > 0 });
    return !run.game.falls && (done || run.finished);
  });
  map.marks[a] = own;
  return ok;
}

/** Ways to drop onto the beginning of a part's first ramp, at the speed riders come with. */
function ways(map, a, from, more) {
  const mark = map.marks[a];
  const { piece, from: start, to } = rampOf(map, from);
  if (piece.moves || piece.blocks?.some((b) => b.sways)) return []; // it may be anywhere by then
  const own = Math.hypot(mark.vel[0], mark.vel[2]);
  const out = [];
  const hops = piece.type === 'hops';
  const half = (piece.face ?? 0) / Math.tan((52 * Math.PI) / 180);
  const xs = hops ? [0] : [...new Set(linesOf(piece).flatMap((l) => { const x = l.x(0.1); const w = half * 0.16; return [x - w, x, x + w]; }).map(Math.round))];
  const spots = [[0.12, 160], ...(more ? [[0.12, 480], [0.24, 300], [0.36, 300]] : [])];
  for (const speed of [own, own * 0.94, own * 1.06]) for (const x of xs) for (const [far, on] of spots) {
    const d = start + Math.min((to - start) * far, more ? Infinity : 220);
    const [s, further] = [along(map, d), along(map, d + on)];
    const [y, y2] = [surface(map, s, x), surface(map, further, x)];
    if (y == null || y2 == null) continue;
    const f = [-Math.sin(s.yaw), 0, -Math.cos(s.yaw)];
    const sink = ((y2 - y) / on) * speed - 90; // along the ramp, and a little into it
    const p = beside(s, x);
    for (const t of [0.7, 0.5, 0.3]) {
      const pos = [p[0] - f[0] * speed * t, y + 14 - sink * t - 400 * t * t, p[2] - f[2] * speed * t];
      const vel = [f[0] * speed, sink + 800 * t, f[2] * speed];
      // Nothing may be in the way, and it has to end on this ramp.
      const game = new Game(map);
      game.launch();
      Object.assign(game, { pos: [...pos], vel: [...vel], yaw: s.yaw, stage: mark.stage - 1 });
      let hit = 0;
      for (let i = 1; i <= t * 100 + 60 && !hit && !game.falls; i++) {
        game.tick({});
        if (game.rampNormal || game.hopping) hit = i;
      }
      if (hit < t * 100 - 12 || Math.hypot(...game.vel) < speed * 0.9 || game.falls) continue;
      out.push({ mark: pack({ pos, vel, yaw: s.yaw }), time: t + (to - d) / speed });
      break; // the longest that works
    }
  }
  return out;
}

/** How riders fly in from the ramp before: where they were just after they left it. */
function flights(map, level, a) {
  const { from } = level.acts[a];
  const out = [];
  const begin = a > 1 ? { mark: a - 1 } : null;
  const hands = [...LINES.slice(0, 8), ...Array.from({ length: 16 }, (_, i) => ({ hand: HUMAN, seed: i + 1 }))];
  for (const rider of hands) {
    let left = null; // the start of the flight they are on
    let steady = 0;
    playHalls(map, {
      ...rider, begin, limit: 60, enough: 1, until: (game) => steady >= 20 || game.falls > 0,
      watch: (game) => {
        if (game.falls) return;
        const on = game.rampNormal || game.hopping;
        const step = map.pieces[map.nearest(game.pos).piece]?.step ?? 0;
        if (on && step >= from) steady++;
        else if (on) left = null;
        else if (!steady && game.flight === 8) left = { mark: pack(game), at: game.ticks };
        if (steady === 1 && left) left.air = (game.ticks - left.at) / 100;
        if (steady === 20 && left?.air) out.push(left.mark);
      },
    });
  }
  return out.map((mark) => {
    const own = map.marks[a];
    map.marks[a] = markOf(mark, own.stage);
    const time = timeAt(map, a, from);
    map.marks[a] = own;
    return { mark, time };
  });
}

/** Better marks for a map as it was made: { marks, notes }. Those that give `enough` seconds stay. */
export function betterMarks(level, enough = Infinity) {
  const map = buildLevel(level.id);
  const seeds = (n, from) => Array.from({ length: n }, (_, i) => i + from);
  const notes = [];
  const marks = level.marks.map((old, a) => {
    const { from } = level.acts[a];
    const before = { mark: old, time: timeAt(map, a, from) };
    if (before.time >= enough) return old;
    const short = enough < Infinity;
    const found = [...ways(map, a, from, short), ...(short && a ? flights(map, level, a) : [])].map((w) => ({ ...w, good: share(map, level, a, w.mark, seeds(10, 40)) })).sort((x, y) => y.good - x.good);
    const best = found.slice(0, 8).map((w) => ({ ...w, good: share(map, level, a, w.mark, seeds(40, 100)) })).sort((x, y) => y.good + Math.min(1.4, y.time) * 0.15 - x.good - Math.min(1.4, x.time) * 0.15);
    before.good = share(map, level, a, old, seeds(40, 100));
    // More time to look is worth a little even where the riders made of numbers do not need it.
    const pick = best.find((w) => (w.good >= before.good - 0.05 || (before.time < 0.7 && w.good >= before.good - 0.15)) && w.time > before.time && rideable(map, level, a, w.mark)) ?? before;
    notes.push(`    ${String(a + 1).padStart(2)} ${level.acts[a].name.padEnd(22)} ${before.time.toFixed(2)}s to ${pick.time.toFixed(2)}s, ${Math.round(before.good * 100)}% to ${Math.round(pick.good * 100)}%${pick === before ? '  as it was' : ''}`);
    return pick.mark;
  });
  return { marks, notes };
}

const levelFor = (key) => mapOf(PLACES.find((p) => p.key === key));

const main = process.argv[1] === fileURLToPath(import.meta.url); // and not one of maps.mjs
if (main && process.argv[2] === '--worker') {
  process.on('message', ({ key, enough }) => {
    const level = levelFor(key);
    addLevels([level]);
    process.send({ key, ...betterMarks(level, enough) });
  });
} else if (main) {
  const keys = Object.keys(mapsMade).filter((k) => mapsMade[k].marks);
  if (process.argv[2] === '--look') {
    for (const key of keys) {
      const level = levelFor(key);
      const map = buildLevel(level.id);
      console.log(key.padEnd(5), level.acts.map((act, a) => timeAt(map, a, act.from).toFixed(1)).join(' '));
    }
  } else {
    const wanted = process.argv.slice(2).filter((x) => x !== '--short');
    const enough = process.argv.includes('--short') ? SHORT : undefined;
    const queue = keys.filter((k) => !wanted.length || wanted.includes(k));
    const all = { ...mapsMade };
    let left = queue.length;
    for (let i = 0; i < Math.min(4, left); i++) {
      const worker = fork(fileURLToPath(import.meta.url), ['--worker']);
      const next = () => (queue.length ? worker.send({ key: queue.shift(), enough }) : worker.kill());
      worker.on('message', ({ key, marks, notes }) => {
        all[key] = { ...all[key], marks };
        console.log(`${key}\n${notes.join('\n')}`);
        writeMade(all);
        if (!--left) console.log('done');
        next();
      });
      next();
    }
  }
}

export function writeMade(all) {
  writeFileSync(new URL('../src/mapsmade.js', import.meta.url), `// Written by scripts/maps.mjs. Do not edit.\nexport const mapsMade = {\n${Object.entries(all).map(([k, m]) => `  ${k}: ${JSON.stringify(m)},\n`).join('')}};\n`);
}
