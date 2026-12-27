// The suits: every level can be built and is in order, and riders get through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../src/halls.js';
import { LEVELS, buildLevel } from '../src/levels.js';
import { PLACES, SUITS, SUIT_LEVELS, levelsOf } from '../src/suits.js';
import { LINES, ride } from '../scripts/bake.mjs';

for (const t of Object.values(THEMES)) t.walls = 'open'; // as the suits are played

test('every suit has worlds, and every world has short levels and marathons', () => {
  assert.deepEqual(SUITS.map((s) => s.key), ['minimal', 'painterly', 'realistic']);
  for (const p of PLACES) {
    const all = levelsOf(p);
    assert.ok(all.filter((l) => !l.marathon).length >= 20, p.key);
    assert.ok(all.filter((l) => l.marathon && l.par > 100).length >= 1, p.key);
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
    assert.ok(mean(falls.slice(-8)) > 2 * mean(falls.slice(0, 8)), p.key);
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
