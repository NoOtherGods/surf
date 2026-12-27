// The suits: every level can be built and is in order, and riders get through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, buildLevel } from '../src/levels.js';
import { ALL, ALL_STARS, addRun, goalsOf, medal, nextLevel, openIn, openLevels, starsOf } from '../src/campaign.js';
import { boardOf, boards } from '../src/boards.js';
import { PLACES, SUITS, SUIT_LEVELS, levelsOf } from '../src/suits.js';
import { IDEAS, planOf } from '../src/ideas.js';
import { LINES, ride } from '../src/bot.js';
import { CARRIED, packProgress, unpackProgress } from '../src/carry.js';


test('every suit has worlds, and every world has short levels and marathons', () => {
  assert.deepEqual(SUITS.map((s) => s.key), ['minimal', 'painterly', 'realistic']);
  for (const p of PLACES) {
    const all = levelsOf(p);
    assert.equal(all.filter((l) => !l.marathon).length, 14, p.key);
    assert.equal(all.filter((l) => l.marathon && l.par > 100).length, 2, p.key);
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
  for (const p of PLACES) {
    const falls = levelsOf(p).filter((l) => !l.marathon).map((l) => l.ease);
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
    assert.ok(mean(falls.slice(-5)) > 2 * mean(falls.slice(0, 5)), p.key);
    assert.ok(falls[0] < 1, p.key);
  }
});

test('every level of a world is about something else, and the finale comes last', () => {
  for (const p of PLACES) {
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

test('every world is open from the start, and finishing a level opens the next two', () => {
  const finished = new Set();
  const done = (id) => finished.has(id);
  for (const p of PLACES) {
    const all = levelsOf(p);
    const open = () => [...openIn(p.key, done)].sort((a, b) => all.findIndex((l) => l.id === a) - all.findIndex((l) => l.id === b));
    assert.deepEqual(open(), [all[0].id]);
    finished.add(all[0].id);
    assert.deepEqual(open(), all.slice(0, 3).map((l) => l.id));
    assert.equal(nextLevel(all[0].id, done).id, all[1].id);
    finished.add(all[6].id);
    assert.ok(open().includes(all[14].id) && !open().includes(all[15].id));
    for (const l of all.slice(0, 14)) finished.add(l.id);
    assert.equal(open().length, 16);
    assert.equal(nextLevel(all[13].id, done).id, all[14].id);
    for (const l of all) finished.add(l.id);
    const next = nextLevel(all[15].id, done);
    assert.equal(next?.place, PLACES[PLACES.indexOf(p) + 1]?.key);
  }
  assert.equal(nextLevel('tutorial', () => false).id, levelsOf(PLACES[0])[0].id);
  assert.deepEqual([...openLevels(() => false)], ['w3-1', 'w3-2'], 'the classics open as they always did');
});

test('new levels have medals, goals, stars and a leaderboard each', () => {
  assert.equal(ALL.length, 228);
  const results = {};
  for (const l of SUIT_LEVELS) {
    assert.equal(medal(l.id, l.par), 'gold');
    assert.ok(goalsOf(l.id).every((g) => g.met({ falls: 0, top: l.top })), l.id);
    results[l.id] = addRun(l.id, undefined, { time: l.par, falls: 0, top: l.top });
    assert.ok(boards[boardOf(l.id)] > 5 && boards[boardOf(l.id)] < l.par, l.id);
  }
  assert.equal(starsOf(results), SUIT_LEVELS.length * 5);
  assert.equal(ALL_STARS, 228 * 5);
  assert.equal(Object.keys(boards).length, 230);
});

test('every world has a look', () => {
  const looks = readFileSync(new URL('../src/looks/index.js', import.meta.url), 'utf8');
  for (const p of PLACES) {
    assert.ok(looks.includes(`  ${p.look}: async`), p.look);
    assert.equal(p.css.length, 2);
  }
});

// All of them, in parts so that they can run side by side.
for (let part = 0; part < 4; part++) {
  test(`somebody rides every suit level without a fall (${part + 1} of 4)`, () => {
    for (const { id } of SUIT_LEVELS.filter((_, i) => i % 4 === part)) {
      const map = buildLevel(id);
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
