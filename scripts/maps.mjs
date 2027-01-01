// Sizes the big maps of src/maps.js for the speed they are ridden at, proves that
// each can be ridden without a fall, counts how often a person would fall where,
// and writes src/mapsmade.js.
//   node scripts/maps.mjs            all of them, side by side
//   node scripts/maps.mjs sky neo    only these
//   node scripts/maps.mjs --look sky   only where people fall, on the map as it is
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { HUMAN, LINES, playHalls, ride } from '../src/bot.js';
import { addLevels, buildLevel } from '../src/levels.js';
import { MAPS, mapOf } from '../src/maps.js';
import { mapsMade } from '../src/mapsmade.js';
import { PLACES } from '../src/suits.js';
import { overlaps, tuneLevel } from './bake.mjs';
import { betterMarks } from './marks.mjs';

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

// --- Maps with checkpoints: part by part ---------------------------------------

const NEEDED = 5; // of these riders have to get through a part without a fall
const needed = (part) => (MAPS[part.place].flows ? 7 : NEEDED); // where nothing is saved, whole runs have to be clean
const TEAM = [0, 1, 2, 3, 5, 7, 9, 11].map((i) => LINES[i]);
// How hard a ramp may get where people are still learning: riders made of numbers
// think little of a narrow ramp, thumbs do not.
const MOST = { 1: 0.38, 2: 0.62 };
const SLOW = 1000; // slower than this nobody starts a part
const FULL = 25; // resizings of one part before it counts as impossible

/** One rider on one part: clean or not, how long, how fast at every ramp, and how they came to the next one. */
function ridePart(map, level, a, rider, limit = 120, from = null) {
  if (from) map.marks[a] = { ...map.marks[a], pos: from.slice(0, 3), vel: from.slice(3, 6), yaw: from[6] };
  const next = level.acts[a + 1];
  const v = [];
  let mark = null;
  let steady = 0;
  let on = level.acts[a].from;
  const run = playHalls(map, {
    ...rider, limit, begin: a ? { mark: a } : null, enough: 1,
    until: (game) => !!mark || game.falls > 0,
    watch: (game) => {
      if (game.falls) return;
      const piece = map.pieces[map.nearest(game.pos).piece];
      if (game.rampNormal || game.hopping) on = piece?.step ?? on;
      const move = piece === map.pieces.at(-2) ? level.recipe.split(' ').length : piece?.move;
      if (move != null && !v[move]) v[move] = Math.round(game.speed);
      // A little after landing, once the ride is steady.
      if (next && game.rampNormal && piece?.step === next.from && ++steady >= 12) {
        const near = (list, k) => list.map((x) => Math.round(x * 10 ** k) / 10 ** k);
        mark = [...near(game.pos, 2), ...near(game.vel, 1), ...near([game.yaw], 4)];
      }
    },
  });
  // Whoever hit something on the way in and hardly moves is no use to the next part.
  if (mark && Math.hypot(...mark.slice(3, 6)) < SLOW) mark = null;
  return { clean: !run.game.falls && (next ? !!mark : run.finished), time: run.time, top: run.top, v, mark, lost: on + 1 };
}

/** How many ways there are through one part. */
const waysIn = (map, from, to) => Math.max(1, ...map.pieces.filter((p) => p.routes && p.step >= from && p.step < to).map((p) => p.routes.length));

/** Resizes one part until most riders get through it from its checkpoint. */
function sizePart(level, part, a, v, mark, marks, tries = FULL) {
  const from = level.acts[a].from;
  const to = level.acts[a + 1]?.from ?? level.recipe.split(' ').length;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // On a map that flows every rider comes in their own way, and mark has one for each.
  const each = Array.isArray(mark?.[0]) ? mark : null;
  part.marks = a ? [...marks.slice(0, a), each ? each[0] : mark] : [];
  addLevels([part]);
  let own = Array(to - from).fill(0); // 0: as levels.js guesses
  let best = null;
  for (let n = 0; n < tries && !(best?.clean >= needed(part)); n++) {
    const map = buildLevel(part.id, { drop: 0, v: [...v, ...own], flip: 0 });
    // They spread over the ways there are, so that what comes after a fork fits all of them.
    const many = waysIn(map, from, to);
    const runs = TEAM.map((rider, i) => ridePart(map, part, a, { ...rider, route: i % many }, 120, each?.[i]));
    const good = runs.filter((r) => r.clean);
    const reach = runs.reduce((sum, r) => sum + (r.clean ? to + 1 : r.lost), 0);
    if (!best || good.length > best.clean || (good.length === best.clean && reach > best.reach)) best = { clean: good.length, reach, own, runs, good, mark };
    if (process.env.WAYS && !best.clean) console.error(`  ${part.place} ${a + 1}, try ${n}: lost at ${runs.map((r) => `${r.lost}${part.recipe.split(' ')[r.lost - 1]}`).join(' ')}, times ${runs.map((r) => Math.round(r.time))}, speeds ${runs[0].v.slice(from)}`);
    if (n > 7 && !best.clean) break;
    // Resize for the speeds they had; where they fell, try something else.
    const spots = best.runs.filter((r) => !r.clean).map((r) => r.lost);
    own = Array.from({ length: to - from }, (_, i) => {
      const at = from + 1 + i;
      const seen = best.runs.map((r) => r.v[at]).filter(Boolean);
      const share = [0.9, 0.87, 0.93, 0.84, 0.97][n % 5];
      const measured = seen.length ? (seen.reduce((s, x) => s + x, 0) / seen.length) * share : 0;
      const kept = best.own[i] ?? 0;
      if (n < 5) return Math.round(measured);
      return Math.round((kept || measured) * (spots.includes(at) || spots.includes(at + 1) ? 0.78 + rnd() * 0.44 : 1));
    });
  }
  return best;
}

/**
 * Sizes a map with checkpoints from its first part to its last. Each is made as
 * hard as it takes for a person to need about as many tries as it should.
 */
function byParts(level) {
  const moves = level.recipe.split(' ');
  // ways: how riders came to this part, the best one first
  let done = { hards: [], v: [0], marks: [], ways: [null], par: 0, top: 0, notes: [] };
  const before = []; // the same, before each part
  const again = level.acts.map(() => 0); // how often a part was made anew
  for (let a = 0; a < level.acts.length; a++) {
    before[a] = structuredClone(done);
    const { hards, v, marks, ways, notes } = done;
    const from = level.acts[a].from;
    const to = level.acts[a + 1]?.from ?? moves.length;
    // The way in after the last ramp is the next part's, so build that one too.
    const end = level.acts[a + 2]?.from ?? moves.length;
    const goal = MAPS[level.place].tries[0] + ((MAPS[level.place].tries[1] - MAPS[level.place].tries[0]) * a) / (level.acts.length - 1);
    const plan = level.hards.slice(from, to);
    let best = null;
    let shift = 0.04 * again[a] * (again[a] % 2 ? -1 : 1);
    for (let round = 0, step = 0.1; round < 7; round++) {
      // The first ramp of the next part ends this one, and is as hard as it.
      const at = (i) => Math.round(Math.min(MOST[level.tier] ?? 1.1, Math.max(0, plan[Math.min(i, plan.length - 1)] + shift)) * 1000) / 1000;
      const tried = [...hards];
      for (let i = a ? from + 1 : 0; i < end; i++) tried[i] = at(i - from);
      const part = { ...level, id: `${level.id}-part`, recipe: moves.slice(0, end).join(' '), hards: tried, acts: level.acts.slice(0, end < moves.length ? a + 2 : level.acts.length) };
      let sized = null;
      for (const way of ways.slice(0, 3)) {
        const one = sizePart(level, part, a, v, way, marks);
        if (!sized || one.clean > sized.clean) sized = one;
        if (sized.clean >= needed(level)) break;
      }
      if (sized.clean) {
        const each = Array.isArray(sized.mark?.[0]) ? sized.mark : null;
        part.marks = a ? [...marks.slice(0, a), each ? each[0] : sized.mark] : [];
        addLevels([part]);
        const map = buildLevel(part.id, { drop: 0, v: [...v, ...sized.own], flip: 0 });
        // Where there are several ways through, each of them has to be one that riders get through.
        const many = waysIn(map, from, to);
        let shut = 0;
        for (let route = 1; route < many; route++) {
          const tried = TEAM.map((rider, i) => ridePart(map, part, a, { ...rider, route }, 120, each?.[i]));
          if (process.env.WAYS) console.error(`  way ${route}: ${tried.filter((r) => r.clean).length} of 8, lost at ${tried.filter((r) => !r.clean).map((r) => r.lost)}, hard ${at(0)}`);
          if (tried.filter((r) => r.clean).length < 2) shut++;
        }
        const people = Array.from({ length: PEOPLE * (goal > 8 ? 25 : 9) }, (_, k) => ridePart(map, part, a, { hand: HUMAN, seed: k + 100, route: k % many }, 120, each?.[k % each.length]));
        const need = people.length / Math.max(0.5, people.filter((r) => r.clean).length);
        // One jump that most people miss is no fun: the falls should come from all over.
        const falls = people.filter((r) => !r.clean).map((r) => r.lost);
        const worst = Math.max(0, ...falls.map((k) => falls.filter((q) => q === k).length));
        const off = (falls.length > 40 ? Math.max(0, worst / falls.length - 0.5) * 2 : 0) + Math.abs(Math.log((need + 0.5) / (goal + 0.5))) + (sized.clean < 3 || need > goal * 2.5 ? 2 : 0) + shut * (many > 3 ? 0.3 : 1);
        if (!best || off < best.off) best = { ...sized, off, need, shift, part, hards: tried.slice(0, to + 1) };
        if (off < 0.22) break;
        if (need > goal !== step < 0) step = -step / 2;
      } else if (step > 0) step = -step / 2;
      shift += step;
    }
    if (!best || best.off > 0.9) {
      // Often it is how the part before ends: make that one another way.
      if (a && ++again[a - 1] < 5) {
        done = before[a - 1];
        a -= 2;
        continue;
      }
      if (!best) return { bad: [...notes, `${level.acts[a].name}: nobody gets through`].join('\n    ') };
    }
    console.error(`${level.place} ${a + 1} ${level.acts[a].name}: ${best.clean} of 8, ${best.need.toFixed(1)} tries for ${goal.toFixed(1)}`);
    notes.push(`${level.acts[a].name}: ${best.clean} of 8 steady riders, ${best.need.toFixed(1)} tries for ${goal.toFixed(1)}, hard ${best.hards[from + 1].toFixed(2)} to ${best.hards.at(-1).toFixed(2)}`);
    v.push(...best.own);
    hards.length = 0;
    hards.push(...best.hards);
    if (a) marks[a] = Array.isArray(best.mark[0]) ? best.mark[0] : best.mark;
    const tune = { drop: 0, v, flip: 0 };
    const sorted = [...best.good].sort((x, y) => x.time - y.time);
    done.par += sorted[0].time;
    done.top = Math.max(done.top, ...best.good.map((r) => r.top));
    // Part 1 starts over on its first ramp.
    if (!a) marks[0] = firstRamp(buildLevel(best.part.id, tune));
    if (a + 1 < level.acts.length && MAPS[level.place].flows) {
      // Who fell goes on the way somebody else came.
      done.ways = [best.runs.map((r, i) => r.mark ?? best.good[i % best.good.length].mark)];
    } else if (a + 1 < level.acts.length) done.ways = bestMarks(best.part, tune, marks, sorted.map((q) => q.mark));
  }
  const { hards, v, marks, par, top, notes } = done;
  return { tune: { drop: 0, v, flip: 0 }, hards: hards.slice(0, moves.length), marks, par, top, notes: notes.join('\n    ') };
}

/** Of the ways riders came to a part, the one that others can take over best: well up the ramp and staying on it. */
function bestMarks(part, tune, marks, found) {
  const score = (mark) => {
    addLevels([{ ...part, marks: [...marks, mark] }]);
    const map = buildLevel(part.id, tune);
    let on = 0;
    for (const hand of [TEAM[0].hand, HUMAN, HUMAN, HUMAN]) playHalls(map, { hand, seed: ++on, limit: 0.8, begin: { mark: marks.length }, enough: 1, watch: (game) => game.rampNormal && on++ });
    const [x, y, z] = mark;
    const near = map.nearest([x, y, z]);
    const { face = 800 } = map.pieces[near.piece];
    return on - Math.abs((near.p[1] - y) / face - 0.45) * 200;
  };
  return found.map((mark) => [score(mark), mark]).sort((x, y) => y[0] - x[0]).map(([, mark]) => mark);
}

/** The ride a little after landing on the plunge. */
function firstRamp(map) {
  let mark = null;
  let steady = 0;
  playHalls(map, { until: () => !!mark, limit: 10, watch: (game) => {
    if (game.rampNormal && ++steady === 12) mark = [...game.pos, ...game.vel, game.yaw].map((x) => Math.round(x * 1000) / 1000);
  } });
  return mark;
}

/** How many tries a person needs for each part, starting from its checkpoint. */
function tries(level, map) {
  return level.acts.map(({ name }, a) => {
    let [clean, time, all] = [0, 0, 0];
    const lost = new Map();
    for (let seed = 1; seed <= PEOPLE * 5; seed++) {
      const run = ridePart(map, level, a, { hand: HUMAN, seed });
      all += run.time;
      if (run.clean) [clean, time] = [clean + 1, time + run.time];
      else lost.set(run.lost, (lost.get(run.lost) ?? 0) + 1);
    }
    const spots = [...lost].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${level.recipe.split(' ')[k]}(${k}) ${n}`).join(', ');
    const once = Math.max(0.5, clean);
    return { name, tries: (PEOPLE * 5) / once, time: time / once, all: all / once, spots };
  });
}

const describe = (all) => `${all.map((a, i) => `    ${String(i + 1).padStart(2)} ${a.name.padEnd(20)} ${a.tries.toFixed(1)} tries, ${a.time.toFixed(0)}s   ${a.spots}`).join('\n')}\n    about ${Math.round(all.reduce((s, a) => s + a.tries, 0) - all.length)} falls in ${Math.round(all.reduce((s, a) => s + a.all, 0) / 60)} minutes`;

function makeStaged(level, onlyLook) {
  if (onlyLook) {
    addLevels([level]);
    return { text: describe(tries(level, buildLevel(level.id))) };
  }
  const { marks: old, tune: gone, ...fresh } = mapOf(PLACES.find((p) => p.key === level.place), true);
  const { bad, tune, hards, marks, par, top, notes } = byParts(fresh);
  if (bad) return { text: `NOT CLEAN\n    ${bad}` };
  const own = { ...fresh, tune, hards, marks };
  addLevels([own]);
  const map = buildLevel(own.id);
  if (overlaps(map)) return { text: 'RUNS INTO ITSELF' };
  // How riders came is not how a fall should put them back.
  const back = betterMarks(own).marks;
  const all = tries(own, map);
  const ease = Math.round((all.reduce((s, a) => s + a.tries - 1, 0) / all.reduce((s, a) => s + a.all, 0)) * 6000) / 100;
  return {
    text: `par ${par.toFixed(1)}s, top ${Math.round(top)}, falls a minute ${ease}\n    ${notes}\n${describe(all)}`,
    made: { tune, hards, par: Math.round(par * 100) / 100, top: Math.round(top), ease, marks: back },
  };
}

/**
 * Parts are sized for one way of coming to them. In a whole run riders come in many
 * ways, so this resizes the ramps where steady riders still fall, for all of them.
 */
function settle(level) {
  const count = level.recipe.split(' ').length;
  const riders = TEAM.slice(0, 5);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const look = (v) => {
    level.tune = { ...level.tune, v };
    const map = Object.assign(buildLevel(level.id), { moves: count });
    const falls = (list) => list.reduce((s, r) => s + r.lost.length + (r.finished ? 0 : 8), 0);
    const steady = riders.map((rider) => ride(map, rider, LIMIT));
    const people = [1, 2, 3, 4, 5, 6].map((seed) => ride(map, { hand: HUMAN, seed }, LIMIT));
    const clean = steady.filter((r) => r.clean).length;
    // Somebody has to get through without a fall, or there is no time to beat.
    return { v, runs: [...steady, ...people], falls: falls(steady) + falls(people) + (clean ? 0 : 6), clean };
  };
  let best = look([...level.tune.v]);
  const first = best.falls;
  for (let n = 0; n < 40 && best.falls > 2; n++) {
    const spots = new Set(best.runs.flatMap((r) => r.lost));
    const v = best.v.slice();
    for (const k of spots) {
      if (spots.size > 2 && rnd() < 0.4) continue;
      for (const i of [k, k + 1]) {
        const seen = best.runs.map((r) => r.v[i]).filter(Boolean);
        if (!seen.length || !i || i > count) continue;
        const mean = seen.reduce((s, x) => s + x, 0) / seen.length;
        v[i] = Math.round(mean * (0.78 + rnd() * 0.24));
      }
    }
    const now = look(v);
    if (now.falls < best.falls || (now.falls === best.falls && now.clean >= best.clean)) best = now;
  }
  console.error(`${level.place} as a whole: ${first} falls, then ${best.falls}, ${best.clean} of ${riders.length} clean`);
  return { ...level.tune, v: best.v };
}

/** A map without checkpoints: sized part by part all the same, then ridden as a whole. */
function makeFlowing(level) {
  const { marks: old, tune: gone, ...fresh } = mapOf(PLACES.find((p) => p.key === level.place), true);
  const { bad, tune, hards, notes } = byParts(fresh);
  if (bad) return { text: `NOT CLEAN\n    ${bad}` };
  const own = { ...fresh, tune, hards };
  addLevels([own]);
  if (overlaps(buildLevel(own.id))) return { text: 'RUNS INTO ITSELF' };
  own.tune = settle(own);
  const map = buildLevel(own.id);
  if (overlaps(map)) return { text: 'RUNS INTO ITSELF' };
  const all = LINES.map((line) => ride(map, line, LIMIT));
  const clean = all.filter((r) => r.clean).sort((a, b) => a.time - b.time);
  const human = people(map, own);
  const text = `clean ${clean.length} of ${all.length}, falls a minute ${human.ease}, ${human.text}\n    ${notes}`;
  if (!clean.length) return { text: `NOT CLEAN ${text}` };
  return { text, made: { tune: own.tune, hards, par: Math.round(clean[0].time * 100) / 100, top: Math.round(clean[0].game.top), ease: human.ease } };
}

function make(key, onlyLook) {
  const level = mapOf(PLACES.find((p) => p.key === key));
  if (MAPS[key].flows && !onlyLook) return makeFlowing(level);
  if (MAPS[key].tries && !MAPS[key].flows) return makeStaged(level, onlyLook);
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
      out = { text: `FAILED ${e.stack}` };
    }
    process.send(out);
  });
} else {
  const args = process.argv.slice(2);
  const look = args.includes('--look');
  const keys = args.filter((a) => a !== '--look');
  const todo = Object.keys(MAPS).filter((k) => !keys.length || keys.includes(k));
  // A few at a time: as many as there are processors.
  const next = () => todo.length && work(todo.shift()).then(next);
  const work = (key) => new Promise((done) => {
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
  });
  await Promise.all(Array.from({ length: availableParallelism() }, next));
}
