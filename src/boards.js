// The leaderboards: one for every course that ships with the game.
import { LEVELS } from './levels.js';
import { baked } from './baked.js';

// How many times each level has changed shape: raise a level's number when its
// ramps move, so that old times are not ranked or raced against new ones, and
// LAYOUT when all of them do. src/campaign.js then needs the pars from before,
// to keep the stars they were worth, and src/main.js drops the old times.
const LAYOUT = 3;
const NEWER = { 'w1-5': 4, 'w4-1': 4, 'w4-5': 4, 'w4-6': 4, 'w4-8': 4, 'w4-9': 4 };
export const layoutOf = (id) => NEWER[id] ?? LAYOUT;
/** What a player's saved results are brought up to. */
export const NEWEST = Math.max(LAYOUT, ...Object.values(NEWER));
const isLevel = new Set(LEVELS.map((l) => l.id));

export const boardOf = (id) => (isLevel.has(id) ? `${id}.${layoutOf(id)}` : id);

/** Every board, with a time in seconds that nobody could honestly beat. */
export const boards = {
  sunset: 9,
  tutorial: 13,
  ...Object.fromEntries(LEVELS.map((l) => [boardOf(l.id), Math.round(baked[l.id].par * 60) / 100])),
};
