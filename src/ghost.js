// Best runs as they are saved: where the rider was, ten times a second, as
// three characters for every step in every direction. Hundreds of levels have to
// fit in the few megabytes a browser keeps.
import { TICK } from './physics.js';
import { GHOST_EVERY } from './game.js';

const SKIP = 2; // of the samples the game makes, keep every second one
const ZERO = 23328; // half of what three characters can hold

export function packTrack(track) {
  let text = '';
  const at = [0, 0, 0];
  for (let i = 0; i + 2 < track.length; i += 3 * SKIP) {
    for (let k = 0; k < 3; k++) {
      // Too far for one step, after a long fall: the next ones catch up.
      const step = Math.max(-ZERO, Math.min(ZERO - 1, track[i + k] - at[k]));
      at[k] += step;
      text += (step + ZERO).toString(36).padStart(3, '0');
    }
  }
  return text;
}

/** A saved run as { track, every }, seconds between places. Older ones are plain lists. */
export function unpackTrack(saved) {
  if (typeof saved !== 'string') return { track: saved ?? [], every: TICK * GHOST_EVERY };
  const track = [];
  const at = [0, 0, 0];
  for (let i = 0; i + 8 < saved.length; i += 9) {
    for (let k = 0; k < 3; k++) track.push((at[k] += parseInt(saved.slice(i + k * 3, i + k * 3 + 3), 36) - ZERO));
  }
  return { track, every: TICK * GHOST_EVERY * SKIP };
}
