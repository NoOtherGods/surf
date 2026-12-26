// Which levels are open, and what each result is worth. Results are kept as
// { done, time, goals: [three booleans] } under the level's id.
import { LEVELS } from './levels.js';
import { baked } from './baked.js';

const OPEN = 2; // unfinished levels on offer at once, so one hard level never blocks the way

/** done(id) says whether a level has been finished. */
export function openLevels(done) {
  let left = OPEN;
  return new Set(LEVELS.filter((l) => done(l.id) || left-- > 0).map((l) => l.id));
}

const MEDALS = [['gold', 1.12, 3], ['silver', 1.35, 2], ['bronze', Infinity, 1]];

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

/** Three things to try in a level besides a fast time. */
export function goalsOf(id) {
  const { top, rings } = baked[id];
  const speed = Math.floor((top * 0.96) / 50) * 50;
  return [
    { text: 'No falls', met: (run) => run.falls === 0 },
    { text: `Reach ${speed} speed`, met: (run) => run.top >= speed },
    { text: `All ${rings.length} rings`, met: (run) => run.rings >= rings.length },
  ];
}

/** A level's results with one more run added. */
export function addRun(id, old, run) {
  const goals = goalsOf(id).map((g, i) => !!old?.goals?.[i] || g.met(run));
  return { done: true, time: Math.min(old?.time ?? Infinity, run.time), goals };
}

const worth = (id, r) => (r?.time != null ? MEDALS.find(([name]) => name === medal(id, r.time))[2] : 0) + (r?.goals ?? []).filter(Boolean).length;
export const starsOf = (results) => LEVELS.reduce((s, l) => s + worth(l.id, results[l.id]), 0);
export const ALL_STARS = LEVELS.length * 6;
