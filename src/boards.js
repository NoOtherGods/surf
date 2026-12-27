// The leaderboards: one for every course that ships with the game.
import { LEVELS } from './levels.js';
import { baked } from './baked.js';

// Raise this whenever the campaign's levels change shape, so that old times
// are not ranked or raced against new ones. src/campaign.js then needs the pars
// it had until now, to keep the stars they were worth.
export const LAYOUT = 3;
const isLevel = new Set(LEVELS.map((l) => l.id));

export const boardOf = (id) => (isLevel.has(id) ? `${id}.${LAYOUT}` : id);

/** Every board, with a time in seconds that nobody could honestly beat. */
export const boards = {
  sunset: 9,
  tutorial: 13,
  ...Object.fromEntries(LEVELS.map((l) => [boardOf(l.id), Math.round(baked[l.id].par * 60) / 100])),
};
