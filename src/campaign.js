// Which levels are open, and what each result is worth. Results are kept as
// { done, time, goals: [two booleans] } under the level's id.
import { LEVELS, levelOf } from './levels.js';
import { baked } from './baked.js';
import { PLACES, PRACTICE, SHORT, SUIT_LEVELS } from './suits.js';
import { layoutOf } from './boards.js';

/** While allOpen is on, anyone can play every level and every part. Turn it off to bring the order back: progress is kept either way. */
export const rules = { allOpen: true };

const OPEN = 2; // unfinished levels on offer at once, so one hard level never blocks the way

/** Every level that counts: the worlds of the suits, then the classics. */
export const ALL = [...SUIT_LEVELS.filter((l) => !l.demo), ...LEVELS];
const inside = new Map(PLACES.map((p) => [p.key, SUIT_LEVELS.filter((l) => l.place === p.key && !l.practice)]));
/** A world's levels in order, marathons last. */
export const levelsIn = (place) => inside.get(place);
/** Maps for trying something out. They count for nothing. */
export const DEMOS = SUIT_LEVELS.filter((l) => l.demo);
/** The big maps, easiest first. */
export const BIG = SUIT_LEVELS.filter((l) => l.big && !l.demo).sort((a, b) => a.tier - b.tier || (a.ease ?? 0) - (b.ease ?? 0));
/** The world whose levels are played from start to finish. */
export const CAMPAIGN = PLACES.find((p) => p.campaign);

/**
 * The open levels of a world. The first always is, and finishing one opens the
 * next two. A marathon opens halfway, and the other one after the finale. In the
 * campaign finishing a level only opens the next. Maps are always open.
 */
export function openIn(place, done) {
  const all = levelsIn(place);
  if (rules.allOpen) return new Set(all.map((l) => l.id));
  if (all[0].big) return new Set([all[0].id]);
  if (place === CAMPAIGN.key) return new Set([...all.filter((l) => done(l.id)), all.find((l) => !done(l.id)) ?? all[0]].map((l) => l.id));
  const short = all.filter((l) => !l.marathon);
  const open = short.filter((l, i) => !i || [i - 1, i - 2].some((k) => k >= 0 && done(short[k].id)));
  const long = all.filter((l) => l.marathon).filter((l, i) => done(short[i ? SHORT - 1 : SHORT / 2 - 1].id));
  return new Set([...open, ...long, ...all.filter((l) => done(l.id))].map((l) => l.id));
}

/** The classics on offer. done(id) says whether a level has been finished. */
export function openLevels(done) {
  if (rules.allOpen) return new Set(LEVELS.map((l) => l.id));
  let left = OPEN;
  return new Set(LEVELS.filter((l) => done(l.id) || left-- > 0).map((l) => l.id));
}

const MEDALS = [['gold', 1.12, 3], ['silver', 1.35, 2], ['bronze', Infinity, 1]];

const medalFor = (par, time) => MEDALS.find(([, limit]) => time <= par * limit)[0];

/** The time and top speed of a steady bot's best run. */
const best = (id) => baked[id] ?? levelOf(id);

export function medal(id, time) {
  if (time == null || !best(id)) return null;
  return medalFor(best(id).par, time);
}

/** The next medal up and the time it takes, or null at gold. */
export function nextMedal(id, time) {
  const at = MEDALS.findIndex(([name]) => name === medal(id, time));
  if (at < 1) return null;
  const [name, limit] = MEDALS[at - 1];
  return { name, time: Math.floor(best(id).par * limit * 100) / 100 };
}

// What there is to play, in the order it is offered: maps, the campaign, the
// worlds that still wait for their map, practice.
const SHELVES = [BIG, levelsIn(CAMPAIGN.key), ...PLACES.map((p) => levelsIn(p.key)).filter((all) => !all[0].big && all[0].place !== CAMPAIGN.key), PRACTICE];
const openOn = (shelf, done) => (shelf === BIG || shelf === PRACTICE ? shelf : shelf.filter((l) => openIn(l.place, done).has(l.id)));

/** The level to offer after this one: the next unfinished one of its kind, or of the kinds after it. */
export function nextLevel(id, done) {
  if (LEVELS.some((l) => l.id === id)) {
    const open = openLevels(done);
    const next = LEVELS[LEVELS.findIndex((l) => l.id === id) + 1];
    return next && open.has(next.id) ? next : LEVELS.find((l) => open.has(l.id) && !done(l.id) && l.id !== id);
  }
  const own = SHELVES.find((shelf) => shelf.some((l) => l.id === id)) ?? BIG; // from the tutorial, the first map
  const from = own.findIndex((l) => l.id === id) + 1;
  const left = (shelf) => openOn(shelf, done).filter((l) => !done(l.id) && l.id !== id);
  return left(own).find((l) => own.indexOf(l) >= from) ?? [own, ...SHELVES].flatMap(left)[0];
}

/** The speed a level asks for. */
export const targetOf = (id) => Math.floor((best(id).top * 0.96) / 50) * 50;

/** Two things to try in a level besides a fast time. */
export function goalsOf(id) {
  const speed = targetOf(id);
  return [
    { text: 'No falls', met: (run) => run.falls === 0 },
    { text: `Reach ${speed} speed`, met: (run) => run.top >= speed },
  ];
}

/** A level's results with one more run added. */
export function addRun(id, old, run) {
  const goals = goalsOf(id).map((g, i) => !!old?.goals?.[i] || g.met(run));
  return { done: true, time: Math.min(old?.time ?? Infinity, run.time), goals };
}

const worth = (r, won) => (won ? MEDALS.find(([name]) => name === won)[2] : 0) + (r?.goals ?? []).slice(0, 2).filter(Boolean).length;
export const starsOf = (results) => ALL.reduce((s, l) => s + worth(results[l.id], medal(l.id, results[l.id]?.time)), 0);
export const ALL_STARS = ALL.length * 5;

// The par times that levels had in their earlier shapes, by layout number.
const PARS = {
  2: [
    48.31, 43.63, 43.82, 54.47, 54.28, 53.06, 50.74, 71.88, 134.52, 38.02, 51.35, 41.36, 41.83, 60.72, 56.77, 50.16, 63.76, 95.24,
    47.53, 52.32, 52.77, 48.22, 36.53, 40.86, 46.7, 57.83, 114.98, 42.62, 40.55, 47.93, 44.01, 42.68, 54.14, 48.2, 60.81, 87.16,
  ],
  3: { 'w1-5': 53.57, 'w4-1': 37.65, 'w4-5': 42.68, 'w4-6': 54.03, 'w4-7': 53.13, 'w4-8': 68.18, 'w4-9': 87.16 }, // the others kept theirs
};
/** What results were worth when they were set, in the levels as of that layout. */
export const starsBefore = (results, layout) =>
  LEVELS.reduce((s, { id }, i) => {
    const time = results[id]?.time;
    const par = layout < 3 ? PARS[2][i] : PARS[3][id] ?? baked[id].par;
    return s + worth(results[id], time != null ? medalFor(par, time) : null);
  }, 0);
/** Results from that layout: levels rebuilt since are still finished, but on courses that are gone. */
export const rebuilt = (results, layout) =>
  Object.fromEntries(Object.entries(results).filter(([, r]) => r?.done).map(([id, r]) => [id, layoutOf(id) > layout ? { done: true } : r]));
