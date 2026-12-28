// The leaderboards: one for every course that ships with the game.
import { LEVELS } from './levels.js';
import { baked } from './baked.js';
import { SUIT_LEVELS } from './suits.js';

// How many times each level has changed shape: raise a level's number when its
// ramps move, so that old times are not ranked or raced against new ones, and
// LAYOUT when all of them do. src/campaign.js then needs the pars from before,
// to keep the stars they were worth, and src/main.js drops the old times.
const LAYOUT = 3;
const NEWER = { 'w1-5': 4, 'w4-1': 4, 'w4-5': 4, 'w4-6': 4, 'w4-8': 4, 'w4-9': 4 };
const suits = new Set(SUIT_LEVELS.map((l) => l.id));
// The same for levels of the suits, which start at 1. A rebuilt one gets a number above
// every NEWEST so far, so that players' old times for it are dropped.
const SUITS = Object.fromEntries(['sky', 'arc', 'sta', 'amb', 'fir', 'neo', 'nit', 'fes', 'ree', 'sal', 'blu', 'snw', 'blp', 'emb', 'sto', 'vol', 'pr0'].map((k) => [`${k}-map`, 7]));
SUITS['pr2-map'] = 6; // two more rooms
export const layoutOf = (id) => (suits.has(id) ? SUITS[id] ?? 1 : NEWER[id] ?? LAYOUT);
/** What a player's saved results are brought up to. */
export const NEWEST = Math.max(LAYOUT, ...Object.values(NEWER), ...Object.values(SUITS));
const isLevel = new Set([...suits, ...LEVELS.map((l) => l.id)]);

export const boardOf = (id) => (isLevel.has(id) ? `${id}.${layoutOf(id)}` : id);

/** The boards of courses without a speed limit. Their speeds are not compared with others. */
export const freeBoards = SUIT_LEVELS.filter((l) => l.free).map((l) => boardOf(l.id));

/** Every board, with a time in seconds that nobody could honestly beat. Without a speed limit people can beat the bots by far. */
export const boards = {
  sunset: 9,
  tutorial: 13,
  ...Object.fromEntries([...LEVELS, ...SUIT_LEVELS].map((l) => [boardOf(l.id), Math.round((baked[l.id] ?? l).par * (l.free ? 30 : 60)) / 100])),
};
