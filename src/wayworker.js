// Finds a clean way through a level for the guide line, off to the side so that
// the game never waits: a steady bot rides it until it gets through without a fall.
import './suits.js';
import { EVERY, LINES, ride } from './bot.js';
import { buildLevel } from './levels.js';

onmessage = ({ data: id }) => {
  const map = buildLevel(id);
  for (const line of LINES) {
    const run = ride(map, line, 450);
    if (run.clean) return postMessage({ id, points: run.steps.filter((_, i) => i % EVERY === 0) });
  }
};
