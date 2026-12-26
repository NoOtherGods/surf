// Which levels are open and what each time is worth.
import { LEVELS } from './levels.js';
import { baked } from './baked.js';

const OPEN = 2; // unfinished levels on offer at once, so one hard level never blocks the way

/** done(id) says whether a level has been finished. */
export function openLevels(done) {
  let left = OPEN;
  return new Set(LEVELS.filter((l) => done(l.id) || left-- > 0).map((l) => l.id));
}

const MEDALS = [['gold', 1.1], ['silver', 1.3], ['bronze', Infinity]];

export function medal(id, time) {
  if (time == null || !baked[id]) return null;
  return MEDALS.find(([, limit]) => time <= baked[id].par * limit)[0];
}

/** The next medal up and the time it takes, or null at gold. */
export function nextMedal(id, time) {
  const at = MEDALS.findIndex(([name]) => name === medal(id, time));
  if (at < 1) return null;
  const [name, limit] = MEDALS[at - 1];
  return { name, time: Math.floor(baked[id].par * limit * 100) / 100 };
}

/** The level to offer after this one: the next in line, or the first that is open and unfinished. */
export function nextLevel(id, done) {
  const open = openLevels(done);
  const next = LEVELS[LEVELS.findIndex((l) => l.id === id) + 1];
  return next && open.has(next.id) ? next : LEVELS.find((l) => open.has(l.id) && !done(l.id) && l.id !== id);
}
