import test from 'node:test';
import assert from 'node:assert/strict';
import { Gaze, Pace } from '../src/pace.js';

let s = 7;
const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
const spread = (list, right) => Math.sqrt(list.reduce((sum, x) => sum + (x - right) ** 2, 0) / list.length);

for (const hz of [60, 120, 30, 48]) {
  test(`frames told late and in whole milliseconds move evenly at ${hz} Hz`, () => {
    const pace = new Pace();
    const each = 1000 / hz;
    const [told, given] = [[], []];
    let [before, sum, first] = [null, 0, 0];
    for (let i = 0; i < 2000; i++) {
      const now = Math.round(i * each + (random() < 0.3 ? random() * each * 0.3 : 0));
      const dt = pace.step(now);
      if (before !== null && i > 60) {
        told.push(now - before);
        given.push(dt);
        sum += dt;
      } else first = now;
      before = now;
    }
    assert.ok(spread(given, each) < spread(told, each) / 4, `${spread(told, each)} to ${spread(given, each)}`);
    assert.ok(Math.abs(first + sum - before) < 8, 'keeps the time');
  });
}

test('a frame that was skipped counts, and a long wait is not made up for', () => {
  const pace = new Pace();
  let now = 0;
  for (let i = 0; i < 100; i++) pace.step((now += 1000 / 60));
  assert.ok(Math.abs(pace.step((now += 1000 / 30)) - 1000 / 30) < 1.1);
  assert.equal(pace.step((now += 5000)), 100);
  assert.ok(Math.abs(pace.step((now += 1000 / 60)) - 1000 / 60) < 1);
});

test('slow turns told in steps look even, and quick ones are not held up', () => {
  const step = (0.22 * Math.PI) / 180;
  const turn = (pixels) => {
    const gaze = new Gaze();
    const moves = [];
    let [yaw, was, late] = [0, 0, 0];
    for (let i = 0; i < 300; i++) {
      yaw = Math.round(i * pixels) * step;
      const seen = gaze.follow(yaw, 1 / 60);
      if (i > 60) moves.push(seen - was);
      [was, late] = [seen, i * pixels * step - seen];
    }
    return { uneven: spread(moves, pixels * step) / (pixels * step), late };
  };
  const slow = turn(1.5);
  assert.ok(slow.uneven < 0.2, `${slow.uneven}`); // 0.33 as told
  const quick = turn(30);
  assert.ok(quick.late < step * 3, `${quick.late / step} pixels`);
});
