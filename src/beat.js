// The beat that lights keep to. A web page cannot hear or ask what the Music app is playing,
// so there are two ways to know it: the game's own tracks say theirs (sound.js), and to a
// song from anywhere else the player taps along.

const LEAST = 4; // taps before there is a tempo
const PAUSE = 2200; // ms without a tap: the next one begins anew

/** The tempo of a few taps, in ms, and when a beat falls: { bpm, zero }, or null if they are no beat. */
export function tempoOf(taps) {
  const n = taps.length;
  if (n < LEAST) return null;
  // A line through all of them: one sloppy tap does not matter much.
  const [mi, mt] = [(n - 1) / 2, taps.reduce((s, t) => s + (t - taps[0]), 0) / n];
  let [top, low] = [0, 0];
  taps.forEach((t, i) => {
    top += (i - mi) * (t - taps[0] - mt);
    low += (i - mi) ** 2;
  });
  const gap = top / low;
  if (taps.some((t, i) => i && Math.abs(t - taps[i - 1] - gap) > gap * 0.4)) return null;
  let bpm = 60000 / gap;
  // Songs are nearly always a whole number, and a finger is not that exact.
  bpm = Math.round(bpm);
  // Lights at twice the beat would flicker, and at half of it nod off.
  while (bpm > 175) bpm /= 2;
  while (bpm < 60) bpm *= 2;
  return { bpm, zero: taps[0] + mt - mi * gap };
}

export class Beat {
  taps = [];
  bpm = 0; // 0: nobody has tapped
  zero = 0; // when one of the beats fell, in ms

  constructor(bpm = 0) {
    if (bpm >= 60 && bpm <= 175) this.bpm = bpm;
  }

  /** A tap. A single one lines the beat up again; four or more set the tempo. Returns how many more it takes. */
  tap(now) {
    if (now - (this.taps.at(-1) ?? -1e9) > PAUSE) this.taps = [];
    this.taps.push(now);
    if (this.taps.length > 24) this.taps.shift();
    const found = tempoOf(this.taps);
    if (found) Object.assign(this, found);
    else if (this.bpm && this.taps.length === 1) this.zero = now;
    return this.bpm && (found || this.taps.length === 1) ? 0 : Math.max(1, LEAST - this.taps.length);
  }

  forget() {
    this.taps = [];
    this.bpm = 0;
  }

  /** How many beats have gone by, or null. */
  count(now) {
    return this.bpm ? ((now - this.zero) * this.bpm) / 60000 : null;
  }
}

/** How hard a beat hits this far after it, 0 to 1. */
export const hit = (count) => (1 - (count - Math.floor(count))) ** 3;
