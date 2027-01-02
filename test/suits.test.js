// The suits: every level can be built and is in order, and riders get through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, addLevels, buildLevel, levelOf } from '../src/levels.js';
import { ALL, ALL_STARS, BIG, addRun, goalsOf, medal, nextLevel, openIn, openLevels, rules, starsOf } from '../src/campaign.js';
import { boardOf, boards } from '../src/boards.js';
import { MAPS } from '../src/maps.js';
import { WILD } from '../src/wildmaps.js';
import { SHAPES } from '../src/shapes.js';
import { forksOf, found, howMany, lineOf, secretsIn } from '../src/ways.js';
import { WILD_WORLDS } from '../src/looks/wild.js';
import { WILD_BRICKS } from '../src/looks/wildbricks.js';
import { PLACES, PRACTICE, SUITS, SUIT_LEVELS, levelsOf } from '../src/suits.js';
import { IDEAS, planOf } from '../src/ideas.js';
import { BRICKS } from '../src/looks/bricks.js';
import { WORLDS } from '../src/looks/toybox.js';
import { timeAt } from '../scripts/marks.mjs';
import { LINES, playHalls, ride } from '../src/bot.js';
import { Game } from '../src/game.js';
import { slideMove } from '../src/physics.js';
import { Recorder, replay } from '../src/record.js';
import { MOVES } from '../src/moves/index.js';
import { REST, clip, pack, poseAt, sample } from '../src/moves/rig.js';
import { judge } from '../worker/index.js';
import { CARRIED, packProgress, unpackProgress } from '../src/carry.js';


const waiting = PLACES.filter((p) => !MAPS[p.key]); // for their maps, or the campaign

rules.allOpen = false; // these tests are about the order

test('every world has a map, or short levels and marathons', () => {
  assert.deepEqual(SUITS.map((s) => s.key), ['minimal', 'prism', 'toybox', 'wild', 'painterly', 'realistic']);
  assert.deepEqual(PLACES.filter((p) => p.campaign).map((p) => p.key), ['moon']);
  for (const p of PLACES) {
    const all = levelsOf(p);
    assert.ok(p.campaign || p.demo || (p.tier >= 1 && p.tier <= 5), p.key);
    if (MAPS[p.key]) {
      assert.deepEqual(all.map((l) => [l.id, l.tier]), [[`${p.key}-map`, p.demo ? MAPS[p.key].tier : p.tier]]);
      continue;
    }
    assert.equal(all.filter((l) => !l.marathon).length, 14, p.key);
    assert.equal(all.filter((l) => l.marathon && l.par > 100).length, 2, p.key);
  }
});

test('maps are as long and as hard as their tier says', () => {
  const [one, two, three, four, five] = [1, 2, 3, 4, 5].map((n) => BIG.filter((l) => l.tier === n));
  assert.deepEqual([one, two, three, four, five].map((all) => all.length), [10, 24, 16, 5, 3]);
  for (const l of one) assert.ok(l.par > 85 && l.par < 180 && l.ease < 2.1 && Math.max(...l.hards) <= 0.38, `${l.id} ${l.par} ${l.ease}`);
  const sprints = two.filter((l) => l.sprint);
  assert.deepEqual(sprints.map((l) => l.place).sort(), ['gla', 'pia']);
  for (const l of sprints) assert.ok(l.par > 40 && l.par < 95 && l.ease > 0.3 && l.ease < 2 && !l.marks, `${l.id} ${l.par} ${l.ease}`);
  for (const l of two) if (!l.sprint) assert.ok(l.par > (WILD[l.place] ? 75 : 120) && l.par < 215 && l.ease > 0.8 && l.ease < 3.2 && Math.max(...l.hards) <= 0.62, `${l.id} ${l.par} ${l.ease}`);
  for (const l of four) assert.ok(l.par > 200 && l.ease > 3.2 && l.acts.length === 14 && l.marks.length === 14, l.id);
  for (const l of five) assert.ok(l.par > 280 && l.ease > 3.7 && l.acts.length === 18 && l.marks.length === 18, l.id);
  for (const l of three) assert.ok(l.par > (WILD[l.place] ? 115 : 200) && l.par < 330 && l.ease > 1.8 && l.acts.length === (l.place === 'air' ? 3 : 12) && l.marks.length === l.acts.length, `${l.id} ${l.par} ${l.ease}`);
  for (const l of BIG) {
    const map = buildLevel(l.id);
    assert.equal(l.hards.length, l.recipe.split(' ').length);
    assert.equal(map.steps.length, map.sections);
    assert.ok(l.acts.length >= (l.place === 'air' ? 3 : 8) && l.acts.every(({ from }) => map.steps.includes(from)), l.id);
  }
});

test('maps of stages say what to do in each, and new maps have no long curves', () => {
  const staged = BIG.filter((l) => l.stages && l.place !== 'air'); // three giant rides
  assert.deepEqual([1, 2].map((n) => staged.filter((l) => l.tier === n).length), [4, 17]);
  for (const l of staged) {
    const map = buildLevel(l.id);
    assert.ok(l.acts.length >= 10 && l.acts.length <= 20 && l.acts.every((a) => a.say), l.id);
    assert.equal(l.marks.length, l.acts.length);
    assert.equal(map.stages.length, l.acts.length - 1);
    assert.ok(map.stages.every((d, i) => d > (map.stages[i - 1] ?? 0)), l.id);
    assert.ok((WILD[l.place] || map.gates.length) && map.gates.every((g) => g.half >= 165), l.id);
  }
  const old = ['sky', 'arc', 'fes', 'neo', 'sal', 'roc', 'kin'];
  for (const l of BIG) if (!old.includes(l.place)) assert.ok(buildLevel(l.id).pieces.every((p) => p.type !== 'curve'), l.id);
});

test('the posts of a gate stop a rider, and between them it is free', () => {
  const map = buildLevel('ros-map');
  const [g] = map.gates;
  const f = [-Math.sin(g.yaw), 0, -Math.cos(g.yaw)];
  const r = [Math.cos(g.yaw), 0, -Math.sin(g.yaw)];
  const through = (x) => {
    const game = new Game(map);
    game.launch();
    Object.assign(game, { pos: g.p.map((c, i) => c - f[i] * 400 + r[i] * x + (i === 1 ? 200 : 0)), vel: f.map((c) => c * 1500), yaw: g.yaw });
    for (let i = 0; i < 60; i++) game.tick({ touching: true });
    return game.pos.reduce((s, c, i) => s + (c - g.p[i]) * f[i], 0);
  };
  assert.ok(through(0) > 200);
  assert.ok(through(g.half + 150) < 0);
});

test('a floor of a shaft stops a rider, and its hole does not', () => {
  addLevels([{ id: 'shaft', recipe: 'P N oN N N', hard: 0.4, tier: 3, theme: 'saltwind', tune: { drop: 0, v: [], flip: 0 } }]);
  const map = buildLevel('shaft');
  const [h] = map.holes;
  const r = [Math.cos(h.yaw), 0, -Math.sin(h.yaw)];
  const under = (x) => {
    const game = new Game(map);
    game.launch();
    let fell = false;
    game.onEvent = (e) => (fell ||= e === 'fall');
    Object.assign(game, { pos: h.p.map((c, i) => c + r[i] * x + (i === 1 ? 150 : 0)), vel: [0, -400, 0], yaw: h.yaw });
    for (let i = 0; i < 60 && !fell; i++) game.tick({ touching: true });
    return !fell && game.pos[1] < h.p[1] - 60;
  };
  assert.ok(under(0) && under(h.half - 30));
  assert.ok(!under(h.half + 60));
  assert.ok(map.holes.every((q) => q.half >= 400));
});

test('levels have no speed limit, and the first Prism keeps the one it had', () => {
  const push = (id) => {
    const map = buildLevel(id);
    const game = new Game(map);
    game.launch();
    Object.assign(game, { pos: map.start.pos.map((c, i) => c + (i === 1 ? 3000 : 0)), vel: [0, 0, -6000], yaw: 0 });
    game.tick({ touching: true });
    return game.speed;
  };
  assert.ok(push('pri-map') <= 3501);
  assert.ok(push('prx-map') > 5990);
  assert.ok(!BIG.some((l) => l.demo) && !ALL.some((l) => l.demo));
});

test('an airlock slows riders down and turns nobody', () => {
  addLevels([{ id: 'lock', recipe: 'P N N kN N N', hard: 0.2, tier: 1, theme: 'saltwind', tune: { drop: 0, v: [], flip: 0 } }]);
  const map = buildLevel('lock');
  const lock = map.pushes.find((p) => p.most);
  const { p, to, yaw } = map.locks[0];
  const f = [-Math.sin(yaw), 0, -Math.cos(yaw)];
  const through = (speed) => {
    const game = new Game(map);
    game.launch();
    Object.assign(game, { pos: p.map((c, i) => c - f[i] * 60 + (i === 1 ? 700 : 0)), vel: f.map((c) => c * speed), yaw });
    const long = Math.hypot(to[0] - p[0], to[2] - p[2]) + 100;
    for (let i = 0; i < 200 && Math.hypot(game.pos[0] - p[0], game.pos[2] - p[2]) < long; i++) game.tick({ touching: true });
    const way = Math.hypot(game.vel[0], game.vel[2]);
    assert.ok((game.vel[0] * f[0] + game.vel[2] * f[2]) / way > 0.999);
    return way;
  };
  assert.ok(through(3200) < lock.most * 1.12 && through(3200) > lock.most * 0.9);
  assert.ok(through(1200) > 1190, 'slow riders keep what they have');
});

test('rebuilt maps have boards of their own', () => {
  assert.deepEqual(['sky-map', 'vol-map', 'pri-map', 'pr2-map'].map(boardOf), ['sky-map.8', 'vol-map.8', 'pri-map.1', 'pr2-map.8']);
});

test('no map has wind, airlocks, shafts or towers', () => {
  for (const l of ALL) {
    const map = buildLevel(l.id);
    assert.ok(!map.windAt && !map.locks?.length && !map.holes?.length, l.id);
    if (l.big) assert.ok(!/C[<>]/.test(l.recipe), l.id);
  }
});

test('suit levels have their own ids and names', () => {
  const ids = SUIT_LEVELS.map((l) => l.id).concat(LEVELS.map((l) => l.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(SUIT_LEVELS.every((l) => l.name));
  const names = SUIT_LEVELS.map((l) => l.name);
  assert.equal(new Set(names).size, names.length);
});

test('worlds get harder as they go', () => {
  for (const p of waiting) {
    const falls = levelsOf(p).filter((l) => !l.marathon).map((l) => l.ease);
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
    assert.ok(mean(falls.slice(-5)) > 2 * mean(falls.slice(0, 5)), p.key);
    assert.ok(falls[0] < 1, p.key);
  }
});

test('every level of a world is about something else, and the finale comes last', () => {
  for (const p of waiting) {
    const plan = planOf(p.key);
    assert.equal(plan.length, 14, p.key);
    assert.equal(new Set(plan).size, 14, p.key);
    assert.ok(plan.every((k) => IDEAS[k]), p.key);
    const short = levelsOf(p).filter((l) => !l.marathon);
    assert.deepEqual(short.map((l) => l.idea).sort(), [...plan].sort(), p.key);
    assert.equal(short.at(-1).idea, 'finale', p.key);
    assert.ok(levelsOf(p).every((l) => l.about), p.key);
  }
});

test('worlds that wait for their map open two levels at a time', () => {
  const finished = new Set();
  const done = (id) => finished.has(id);
  for (const p of waiting.filter((q) => !q.campaign)) {
    const all = levelsOf(p);
    const open = () => all.filter((l) => openIn(p.key, done).has(l.id)).map((l) => l.id);
    assert.deepEqual(open(), [all[0].id]);
    finished.add(all[0].id);
    assert.deepEqual(open(), all.slice(0, 3).map((l) => l.id));
    assert.equal(nextLevel(all[0].id, done).id, all[1].id);
    finished.add(all[6].id);
    assert.ok(open().includes(all[14].id) && !open().includes(all[15].id));
    for (const l of all.slice(0, 14)) finished.add(l.id);
    assert.equal(open().length, 16);
    assert.equal(nextLevel(all[13].id, done).id, all[14].id);
  }
  assert.deepEqual([...openLevels(() => false)], ['w3-1', 'w3-2'], 'the classics open as they always did');
});

test('the campaign goes from start to finish, one level at a time', () => {
  const finished = new Set();
  const done = (id) => finished.has(id);
  const all = levelsOf(PLACES.find((p) => p.campaign));
  all.forEach((l, i) => {
    assert.deepEqual([...openIn('moon', done)].sort(), all.slice(0, i + 1).map((q) => q.id).sort());
    finished.add(l.id);
    assert.equal(nextLevel(l.id, done).id, all[i + 1]?.id ?? BIG[0].id);
  });
  // Whoever had skipped ahead keeps that, and goes on where the first gap is.
  finished.delete(all[3].id);
  assert.equal(openIn('moon', done).size, 16);
  assert.equal(nextLevel(all[9].id, done).id, all[3].id);
});

test('maps follow each other by tier, and practice is always open', () => {
  const finished = new Set();
  const done = (id) => finished.has(id);
  assert.equal(nextLevel('tutorial', done).id, BIG[0].id);
  for (const [i, l] of BIG.entries()) {
    assert.ok(openIn(l.place, done).has(l.id));
    finished.add(l.id);
    assert.equal(nextLevel(l.id, done).id, BIG[i + 1]?.id ?? 'moon-s1');
  }
  assert.equal(PRACTICE.length, 28);
  assert.ok(PRACTICE.every((l) => MAPS[l.place] && l.about));
  assert.equal(nextLevel(PRACTICE[0].id, done).id, PRACTICE[1].id);
  for (const l of ALL) finished.add(l.id);
  assert.equal(nextLevel('sky-map', done), undefined);
});

test('new levels have medals, goals, stars and a leaderboard each', () => {
  assert.equal(ALL.length, 7 + 23 + 21 + 14 + 28 + 45);
  const results = {};
  for (const l of SUIT_LEVELS) {
    assert.equal(medal(l.id, l.par), 'gold');
    assert.ok(goalsOf(l.id).every((g) => g.met({ falls: 0, top: l.top })), l.id);
    results[l.id] = addRun(l.id, undefined, { time: l.par, falls: 0, top: l.top });
    assert.ok(boards[boardOf(l.id)] > 5 && boards[boardOf(l.id)] < l.par, l.id);
  }
  assert.equal(starsOf(results), SUIT_LEVELS.filter((l) => !l.demo).length * 5);
  assert.equal(ALL_STARS, ALL.length * 5);
  assert.equal(Object.keys(boards).length, ALL.length + SUIT_LEVELS.filter((l) => l.demo).length + 2);
});

test('every world has a look', () => {
  const looks = readFileSync(new URL('../src/looks/index.js', import.meta.url), 'utf8');
  for (const p of PLACES) {
    assert.ok(looks.includes(`  ${p.look}: async`), p.look);
    assert.equal(p.css.length, 2);
  }
});

test('the Toybox has a room for every part of its maps, and knows everything that stands there', () => {
  const all = [...SUITS.find((s) => s.key === 'toybox').places.map((p) => [p, WORLDS, BRICKS]), ...SUITS.find((s) => s.key === 'wild').places.map((p) => [p, WILD_WORLDS, WILD_BRICKS])];
  for (const [{ key, look }, worlds, bricks] of all) {
    const { rooms, far, end } = worlds[look];
    assert.equal(rooms.length, MAPS[key].acts.length / (key === 'doo' ? 2 : 1), key); // twenty doors, ten kinds of room
    for (const name of [...rooms.flatMap(([, big, small]) => [...big, ...small]), ...far, end[0]]) assert.ok(bricks[name], `${key} ${name}`);
  }
  for (const [name, make] of Object.entries(WILD_BRICKS)) {
    let seed = 7;
    const boxes = make(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    assert.ok(boxes.length && boxes.every((b) => b.length === 7 && b.slice(0, 6).every(Number.isFinite) && /^#[0-9a-f]{6}$/.test(b[6].colour ?? '#000000')), name);
  }
});

test('on maps with checkpoints a fall costs the part, and runs go on from where they were', () => {
  const map = buildLevel('roc-map');
  const seen = [];
  const game = new Game(map, (e, d) => seen.push([e, d]));
  assert.equal(game.mark, 0);
  game.restart({ mark: 2 });
  assert.deepEqual([game.state, game.mark, game.ticks, game.falls], ['ready', 2, 0, 0]);
  game.launch();
  assert.deepEqual(game.vel, map.marks[2].vel);
  // Touching the first ramp of the next part reaches it, after dropping in.
  Object.assign(game, { pos: [...map.marks[3].pos], vel: [...map.marks[3].vel], yaw: map.marks[3].yaw });
  for (let i = 0; i < 160 && game.mark < 3; i++) game.tick({ touching: true });
  assert.equal(game.mark, 3);
  assert.ok(seen.some(([e, d]) => e === 'mark' && d === 3));
  for (let i = 0; i < 50; i++) game.tick();
  const { ticks } = game;
  game.fall();
  assert.deepEqual([game.pos, game.mark, game.falls, game.ticks], [map.marks[3].pos, 3, 1, ticks]);
  // Going on after the game was closed.
  game.restart({ mark: 3, ticks, falls: 1, top: 3000 });
  assert.deepEqual([game.mark, game.ticks, game.falls, game.top], [3, ticks, 1, 3000]);
  game.restart();
  assert.deepEqual([game.mark, game.ticks, game.pos], [0, 0, map.start.pos]);
  // Other maps know nothing of this.
  const easy = new Game(buildLevel('sky-map'));
  easy.restart({ mark: 2 });
  assert.equal(easy.begin, null);
});

test('practice runs replay the same, and are never ranked', () => {
  const map = buildLevel('kin-map');
  const begin = { mark: 4 };
  const game = new Game(map);
  game.restart(begin);
  const recorder = new Recorder();
  recorder.start(game, { map: 'kin-map', board: boardOf('kin-map'), mode: 'one', begin });
  game.launch();
  for (let i = 0; i < 1500; i++) {
    const move = { dyaw: Math.fround(Math.sin(i / 40) * 0.01), touching: true, keys: null };
    recorder.tick(move);
    game.tick(move);
    recorder.after(game);
  }
  const run = JSON.parse(JSON.stringify(recorder.pack('left')));
  const again = replay(map, run);
  assert.deepEqual([again.pos, again.falls, again.mark], [game.pos, game.falls, game.mark]);
  assert.equal(judge({ ...run, outcome: 'finished', events: [[run.ticks, 'finish', { time: 400, top: 3000 }]] }), null);
});

// All of them, in parts so that they can run side by side.
for (let part = 0; part < 8; part++) {
  test(`somebody rides every suit level without a fall (${part + 1} of 8)`, () => {
    for (const { id } of SUIT_LEVELS.filter((_, i) => i % 8 === part)) {
      const map = buildLevel(id);
      if (map.marks) {
        // Falls cost a part there, so every part has to be possible from its checkpoint.
        map.marks.forEach((_, mark) => assert.ok(LINES.some((line) => {
          const run = playHalls(map, { ...line, limit: 120, begin: mark ? { mark } : null, enough: 1, until: (game) => game.mark > mark });
          return !run.game.falls && (run.finished || run.game.mark > mark);
        }), `${id} part ${mark + 1}`));
        continue;
      }
      assert.ok(LINES.some((line) => ride(map, line, 450).clean), id);
    }
  });
}

test('progress travels to the home screen app, without the ghosts', async () => {
  const saved = { 'x.prefs': { name: 'Zoë', player: 'a1' }, 'x.stars': 12, 'x.best3.sunset.one': { time: 30.5, track: 'long' }, 'x.queue': ['a run'], 'x.opening': 'sal-s1', other: 1 };
  const store = Object.defineProperty(Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)])), 'getItem', { value(k) { return this[k]; } });
  const text = await packProgress(store, 'x.');
  const found = `#me-${text}`.match(CARRIED);
  assert.deepEqual(await unpackProgress(found[1]), { prefs: { name: 'Zoë', player: 'a1' }, stars: 12, 'best3.sunset.one': { time: 30.5, track: '' } });
  await assert.rejects(unpackProgress('nonsense'));
});

test('with everything open, any level can be picked and the next one follows it', () => {
  rules.allOpen = true;
  try {
    const none = () => false;
    assert.equal(openIn('moon', none).size, 16);
    assert.equal(openLevels(none).size, 36);
    assert.equal(nextLevel('moon-s5', none).id, 'moon-s6');
  } finally {
    rules.allOpen = false;
  }
});

test('a fall puts riders back with time to line up the next jump', () => {
  for (const l of ALL) {
    const map = buildLevel(l.id);
    map.marks?.forEach((_, a) => assert.ok(timeAt(map, a, l.acts[a].from) > 0.65, `${l.id} ${l.acts[a].name} ${timeAt(map, a, l.acts[a].from)}`));
  }
});

test('the Wildcards are 12 maps of tier 2 and 9 of tier 3, and no two are built alike', () => {
  const all = BIG.filter((l) => WILD[l.place]);
  assert.deepEqual([2, 3].map((n) => all.filter((l) => l.tier === n).length), [12, 9]);
  const letters = (l) => l.recipe.replace(/[<>*.\d]/g, '').split(' ').map((x) => x.at(-1));
  const share = (l) => ['N', 'P', 'V'].reduce((s, k) => s + letters(l).filter((x) => x === k).length, 0) / letters(l).length;
  const mean = (maps) => maps.reduce((s, l) => s + share(l), 0) / maps.length;
  assert.ok(mean(all) < mean(BIG.filter((l) => !WILD[l.place])) - 0.05, 'fewer ridges than the maps before');
  for (const k of Object.keys(SHAPES)) assert.ok(all.some((l) => letters(l).includes(k)), k);
  for (const l of all) assert.ok(['Full speed', 'Technical'].includes(l.style) && l.about, l.id);
});

test('where a map forks every way leads on, and ends where the others do', () => {
  let forks = 0;
  for (const { id } of BIG.filter((l) => WILD[l.place])) {
    const map = buildLevel(id);
    map.pieces.forEach((p, i) => {
      if (!p.routes) return;
      forks++;
      assert.ok(p.routes.length > 1 && p.routes.every((r) => r.tag && r.legs.length), `${id} ${i}`);
      assert.equal(new Set(p.routes.map(({ legs }) => [legs.at(-1).from, legs.at(-1).len, legs.at(-1).at].join())).size, 1, `${id} ${i}`);
      const brushes = map.shapes.filter((b) => b.way?.piece === i);
      for (const r of p.routes) assert.ok(brushes.some((b) => b.way.tag === r.tag), `${id} ${i} ${r.tag}`);
    });
  }
  assert.ok(forks >= 40, `${forks}`);
});

test('the lanes of a run earn a medal, and hidden ways stay found', () => {
  const thr = buildLevel('thr-map');
  const lines = forksOf(thr).filter((f) => f.kind === 'line');
  assert.ok(lines.length >= 5);
  const all = (tag) => Object.fromEntries(lines.map(({ piece }) => [piece, { piece, tag }]));
  assert.deepEqual(['expert', 'fast', 'safe'].map((tag) => lineOf(thr, all(tag)).medal), ['gold', 'silver', 'bronze']);
  assert.equal(lineOf(thr, all('expert')).text, `${lines.length} red`);
  assert.equal(lineOf(buildLevel('ros-map'), {}), null);
  const hei = buildLevel('hei-map');
  const hidden = forksOf(hei).filter((f) => f.kind === 'secret');
  assert.equal(hidden.length, 6);
  for (const l of BIG) assert.equal(secretsIn(l), forksOf(buildLevel(l.id)).filter((f) => f.kind === 'secret').length, l.id);
  const tag = (i) => ({ [hidden[i].piece]: { tag: hei.pieces[hidden[i].piece].routes.at(-1).tag } });
  const bits = found(hei, tag(0));
  assert.deepEqual([howMany(found(hei, {})), howMany(bits), howMany(found(hei, tag(3), bits)), howMany(found(hei, tag(0), bits))], [0, 1, 2, 1]);
});

test('bars that turn in mid-air stop whoever meets one, and let others by', () => {
  const map = buildLevel('clk-map');
  assert.ok(map.spinners.length >= 4);
  const [s] = map.spinners;
  const f = [-Math.sin(s.yaw), 0, -Math.cos(s.yaw)];
  const through = (turn, up) => {
    const game = new Game(map);
    const seen = [];
    game.launch();
    game.onEvent = (e) => seen.push(e);
    const ticks = Math.round((turn * s.period) / (2 * Math.PI) / 0.01);
    Object.assign(game, { ticks, pos: s.p.map((c, i) => c - f[i] * 12 + (i === 1 ? up : 0)), vel: f.map((c) => c * 1500), yaw: s.yaw });
    game.tick({ touching: true });
    return seen.includes('bar');
  };
  const hits = Array.from({ length: 24 }, (_, i) => through((i * Math.PI) / 12, s.r * 0.6)).filter(Boolean).length;
  assert.ok(hits > 1 && hits < 20, `${hits} of 24`);
  assert.ok(!through(0, s.r + 300));
});

test('where there is land close below, it is under every ramp', () => {
  for (const { id } of BIG.filter((l) => WILD[l.place]?.ground)) {
    const map = buildLevel(id);
    for (const p of map.pieces) for (const { at: [x, y, z] } of p.at ? [p] : []) assert.ok(map.landAt(x, z) < y, id);
  }
});

test('nothing on hills, snakes and forks stops a rider', () => {
  // Slow and fast riders over two of each: once on it they keep their speed.
  for (const kind of ['R', 'Z', 'Y2']) for (const lead of ['P N N', 'P B N B N B N B N B N']) {
    const id = `smooth-${kind}-${lead.length}`;
    addLevels([{ id, recipe: `${lead} ${kind} N ${kind} N`, hard: 0.35, tier: 2, free: true, theme: 'saltwind' }]);
    const map = buildLevel(id);
    const recipe = `${lead} ${kind} N ${kind} N`.split(' ');
    for (const line of LINES.slice(0, 6)) {
      let [speed, riding] = [0, 0];
      playHalls(map, { ...line, route: 1, limit: 60, enough: 1, watch: (game) => {
        const own = recipe[map.pieces[map.nearest(game.pos).piece]?.step] === kind;
        if (own && game.rampNormal && riding > 8) assert.ok(game.speed > speed * 0.85, `${kind}: from ${speed} to ${game.speed}`);
        riding = own && game.rampNormal ? riding + 1 : 0;
        speed = game.speed;
      } });
    }
  }
});

test('touching three stretches of a tunnel at once is no dead stop', () => {
  const wall = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  // Left and right wall, twice each, how far off, and how the rider comes: the code from before stopped all of these.
  for (const [slopes, off, vel] of [
    [[-0.052, -0.124, -0.056, -0.136], [0, 0, -0.012, 0.033], [-262.635, -691.13, -3000]],
    [[-0.124, -0.096, -0.003, -0.043], [0, 0, 0.007, 0.039], [316.134, -683.18, -3000]],
    [[-0.078, -0.091, -0.073, -0.03], [0, 0, 0.041, 0.016], [170.551, -565.602, -3000]],
  ]) {
    const p = { pos: [0, 0.1, 0], vel };
    slideMove(slopes.map((z, i) => ({ planes: [{ n: wall(i % 2 ? 0.78 : -0.78, 0.61, z), d: off[i] }] })), p, 0.01);
    assert.ok(Math.hypot(...p.vel) > 2900, `${p.vel}`);
  }
});

test('the hills of Patchwork do not throw steady riders off', () => {
  // Bots still finish when a crest throws them into the air, so this counts how often it does.
  // It was more than once a hill; in the air for over 0.06 s, a rider loses their hold on it.
  const map = buildLevel('pat-map');
  const moves = levelOf('pat-map').recipe.split(' ');
  const path = Map.groupBy(map.path, (q) => q.piece);
  let [hills, thrown] = [0, 0];
  for (const line of LINES.slice(0, 2)) {
    let [on, left, away] = [null, 0, 0];
    playHalls(map, { ...line, limit: 200, enough: 1, watch: (game) => {
      const i = map.nearest(game.pos).piece;
      const piece = map.pieces[i];
      if (!/^[a-z]*R/.test(moves[piece?.step] ?? '') || piece.type === 'gap') return void (on = null);
      if (i !== on) [on, left, away, hills] = [i, 0, 0, hills + 1];
      away++;
      if (!game.rampNormal) return;
      // Past the first third: before it they are still landing.
      if (left > 0.3 && away > 7) thrown++;
      const far = path.get(i).map(({ p }) => Math.hypot(p[0] - game.pos[0], p[2] - game.pos[2]));
      [left, away] = [far.indexOf(Math.min(...far)) / far.length, 0];
    } });
  }
  assert.ok(hills >= 20, `${hills} hills`);
  assert.ok(thrown <= hills * 0.15, `thrown off ${thrown} times on ${hills} hills`);
});

test('the knives move the same out of plain rows of numbers, which is all that is kept', () => {
  const made = clip([[0, { x: 2, flip: 1 }], [0.3, { x: -4, tip: 0.2 }, 'hit'], [0.7, { x: -5, tip: 0.5 }], [1, {}]]);
  const small = pack(made);
  assert.deepEqual([...small.moving].sort(), ['flip', 'tip', 'x']);
  for (let t = -0.1; t < 1.1; t += 0.013) assert.deepEqual(poseAt(small, t), sample(made, t));
  for (const [id, { draw, inspects }] of Object.entries(MOVES)) {
    for (const c of [draw, ...inspects]) {
      assert.ok(c.table instanceof Float64Array && !c.poses, id);
      assert.deepEqual(Object.keys(poseAt(c, c.length / 2)), Object.keys(REST));
    }
  }
});

test('a picture that came late says how much of it the game itself took', () => {
  const r = new Recorder();
  r.start(new Game(buildLevel('sto-map')), {});
  for (const [ms, work] of [[17, 2], [70, 4.4], [16, 1], [52, 48]]) r.frame(ms, work);
  assert.deepEqual(r.pack('left').frames.late.map(([, ms, work]) => [ms, work]), [[70, 4], [52, 48]]);
});

test('a run that is sent never holds the page up to be written down, and one that is not is kept', async () => {
  const kept = {};
  const fakes = {
    localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; writes++; }, removeItem: (k) => delete kept[k] },
    fetch: async () => { if (!online) throw new Error('no signal'); sent++; return { ok: true, status: 204 }; },
  };
  let [writes, sent, online] = [0, 0, true];
  const real = Object.keys(fakes).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k in fakes) Object.defineProperty(globalThis, k, { value: fakes[k], configurable: true, writable: true });
  try {
    const { Uploader, keepQueue } = await import('../src/upload.js');
    const up = new Uploader();
    up.share = true;
    up.add({ id: 'one', ticks: 100 });
    await up.flush();
    assert.deepEqual([writes, sent, up.waiting().length], [0, 1, 0]);
    online = false;
    up.add({ id: 'two', ticks: 100 });
    up.add({ id: 'two', ticks: 200 });
    await up.flush();
    assert.deepEqual(JSON.parse(kept['thumbsurf.v1.queue']).map((r) => [r.id, r.ticks, r.shared]), [['two', 200, true]]);
    online = true;
    await up.flush();
    assert.deepEqual([sent, kept['thumbsurf.v1.queue']], [2, undefined]);
    up.add({ id: 'three', ticks: 5 });
    keepQueue(); // the page closes
    assert.equal(JSON.parse(kept['thumbsurf.v1.queue'])[0].id, 'three');
    up.clear();
    assert.equal(kept['thumbsurf.v1.queue'], undefined);
  } finally {
    for (const [k, d] of real) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
});
