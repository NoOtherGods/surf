// Plays the long tracks without a break. Each comes in parts of a few bars, which
// are fetched one ahead and laid end to end; whatever the game does, the music
// carries on from where it was. scripts/music.py makes the parts.
import { DELAY, LAST, RATE, SPARE, TRACKS } from './tracks.js';

const PLACE = 'thumbsurf.v1.music'; // where the music had got to: { at: track, [track]: part }
const JOIN = 0.03; // seconds one part takes to give way to the next, which begins with the same sound
const clamp = (x) => Math.max(0, Math.min(1, x));

export const trackOf = (id) => TRACKS.find((t) => t.id === id);
export const urlOf = (id, part) => `src/music/${id}-${String(part).padStart(2, '0')}.${trackOf(id).version}.mp3`;

/** How open the music is. heat: 0 riding slowly to 1 flat out. */
export const openness = (heat) => ({ gain: 0.88 + 0.12 * clamp(heat * 1.4), cut: 5200 * 3.6 ** clamp(heat * 1.4) });

/**
 * Where the sound begins in a decoded file, in seconds. MP3 puts a little silence first, and most
 * browsers cut it off again. Where one leaves it in, the file is as long as all its frames, `whole`.
 */
export const leadIn = (duration, whole) => {
  const over = Math.round(duration * RATE) - whole;
  return Math.abs(over) < 64 ? DELAY / RATE : Math.abs(over - 1152) < 64 ? (DELAY + 1152) / RATE : 0;
};

export class Music {
  style = 'off'; // a track, or 'mix' for all of them in turn
  now = null; // the part playing: { id, index, start, seconds, from, buffer, fade, source, again }
  next = null; // the one to follow, already waiting its turn
  asked = null; // the one being fetched
  tries = 0;
  wait = 0; // no new attempt before this time

  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    try {
      this.places = JSON.parse(localStorage.getItem(PLACE)) ?? {};
    } catch {
      this.places = {};
    }
  }

  /** The filter and volume, which follow the player for as long as the game is open. */
  wire() {
    const { gain, cut } = openness(0);
    this.filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: cut, Q: -3 });
    this.volume = new GainNode(this.ctx, { gain });
    this.filter.connect(this.volume).connect(this.out);
    // Sources waking the page as they end keep this going in a hidden tab, too.
    setInterval(() => this.tend(), 700);
  }

  /** Sets the music. Call as often as you like. */
  choose(style) {
    if (style === this.style) return;
    if (style !== 'off' && !this.filter) this.wire();
    this.style = style;
    this.asked = null;
    this.wait = 0;
    if (style === 'off') {
      this.quiet(this.now, 0.4);
      this.quiet(this.next, 0);
      this.now = this.next = null;
      return;
    }
    // What is waiting may be of another track.
    if (this.next && !this.fits(this.next.id)) {
      this.quiet(this.next, 0);
      this.next = null;
      this.repeat(this.now);
    }
    this.tend();
  }

  fits(id) {
    return this.style === 'mix' || this.style === id;
  }

  /** Whether nothing of what was chosen can be heard yet. */
  get loading() {
    return this.style !== 'off' && !(this.now && this.fits(this.now.id));
  }

  /** What is playing, such as "Undertow". */
  get title() {
    return this.now ? trackOf(this.now.id).name : '';
  }

  /** How many beats have been heard, or null when nothing plays. */
  get count() {
    const { now, ctx } = this;
    if (!now || ctx.state !== 'running') return null;
    const { bpm, seconds } = trackOf(now.id);
    const t = ctx.currentTime - (ctx.outputLatency || 0) - now.start; // over headphones it is heard later
    return t < 0 ? null : ((now.index * seconds + t) * bpm) / 60;
  }

  /** The part to play next. */
  following() {
    const { now, places } = this;
    if (now && this.fits(now.id)) {
      const last = now.index + 1 >= trackOf(now.id).parts;
      const id = last && this.style === 'mix' ? TRACKS[(TRACKS.findIndex((t) => t.id === now.id) + 1) % TRACKS.length].id : now.id;
      return { id, index: last ? 0 : now.index + 1 };
    }
    // Pick up where it was left.
    const id = this.style !== 'mix' ? this.style : (trackOf(places.at) ?? TRACKS[0]).id;
    return { id, index: Number.isInteger(places[id]) && places[id] < trackOf(id).parts ? places[id] : 0 };
  }

  /** Keeps a part ready ahead of the one playing. Safe to call at any time. */
  tend() {
    if (this.style === 'off') return;
    const t = this.ctx.currentTime;
    if (this.next && this.next.start <= t) {
      this.now = this.next;
      this.next = null;
      this.note();
    }
    const { now } = this;
    if (this.next || this.asked || t < this.wait) return;
    // The one before is let go first, so there are never more than two in memory.
    if (now && this.fits(now.id) && t < now.start + LAST) return;
    const asked = (this.asked = this.following());
    this.load(asked).then(
      (buffer) => {
        if (asked !== this.asked) return; // no longer wanted
        this.asked = null;
        this.tries = 0;
        this.receive(asked, buffer);
      },
      () => {
        if (asked !== this.asked) return;
        // No signal: what is playing goes round until there is some.
        this.asked = null;
        this.wait = this.ctx.currentTime + Math.min(30, 2 * 2 ** this.tries++);
      },
    );
  }

  async load({ id, index }) {
    const r = await fetch(urlOf(id, index));
    if (!r.ok) throw new Error(`${r.status}`);
    const bytes = await r.arrayBuffer();
    // The old way of asking works in every browser.
    return new Promise((done, fail) => this.ctx.decodeAudioData(bytes, done, fail));
  }

  /** Remembers the place. */
  note() {
    this.places = { ...this.places, at: this.now.id, [this.now.id]: this.now.index };
    try {
      localStorage.setItem(PLACE, JSON.stringify(this.places));
    } catch {}
  }

  receive({ id, index }, buffer) {
    const { ctx, now } = this;
    const { seconds, parts, whole, wholeLast } = trackOf(id);
    const part = { id, index, seconds, buffer, from: leadIn(buffer.duration, index === parts - 1 ? wholeLast : whole) + SPARE };
    const t = ctx.currentTime;
    if (now && this.fits(now.id)) {
      // At the end of the one playing; or if that has passed, at the end of its repeat.
      const turns = Math.max(1, Math.ceil((t + 0.12 - now.start) / now.seconds));
      this.next = part;
      const other = now.id !== id;
      this.play(part, now.start + turns * now.seconds, other ? 1.5 : JOIN);
      this.end(now, part.start, other && turns === 1 ? LAST - 0.1 : JOIN);
    } else {
      // Something else was on: fade from one into the other.
      this.quiet(now, 0.8);
      this.now = part;
      this.play(part, t + 0.1, 2);
      this.note();
    }
    this.repeat(part);
  }

  play(part, at, rise) {
    const { ctx } = this;
    part.start = at;
    part.fade = new GainNode(ctx, { gain: 0 });
    part.fade.gain.setValueAtTime(0, at);
    part.fade.gain.linearRampToValueAtTime(1, at + rise);
    part.fade.connect(this.filter);
    part.source = new AudioBufferSourceNode(ctx, { buffer: part.buffer });
    part.source.connect(part.fade);
    part.source.start(at, part.from);
    part.source.onended = () => {
      this.tend();
      if (part !== this.now && part !== this.next) this.free(part);
    };
  }

  /** Books the part again after itself, round and round, in case the next does not come in time. */
  repeat(part) {
    if (!part || part.again) return;
    const { ctx } = this;
    const at = part.start + part.seconds;
    const source = new AudioBufferSourceNode(ctx, { buffer: part.buffer, loop: true, loopStart: part.from, loopEnd: part.from + part.seconds });
    const fade = new GainNode(ctx, { gain: 0 });
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + JOIN);
    source.connect(fade).connect(this.filter);
    source.start(at, part.from);
    part.again = { source, fade };
    this.leave(part.fade, at, JOIN);
  }

  /** Down to nothing from `at` on. */
  leave(fade, at, time) {
    fade.gain.cancelScheduledValues(at - 0.001);
    fade.gain.setValueAtTime(1, at);
    fade.gain.linearRampToValueAtTime(0, at + time);
  }

  /** The next part takes over at `at`; the repeat is not needed after that. */
  end(part, at, time) {
    const { again } = part;
    part.again = null;
    if (at > part.start + part.seconds + 0.01) {
      // It has been sounding: let it go under the first beat of the next.
      this.leave(again.fade, at, time);
      again.source.stop(at + time + 0.05);
    } else {
      again?.source.stop(0);
      this.leave(part.fade, at, time);
    }
    if (again) again.source.onended = () => again.fade.disconnect();
  }

  /** Fades a part out and drops it. */
  quiet(part, time) {
    if (!part) return;
    const t = this.ctx.currentTime;
    for (const { source, fade } of [part, part.again].filter(Boolean)) {
      fade.gain.cancelScheduledValues(t);
      fade.gain.setTargetAtTime(0, t, Math.max(0.01, time / 2));
      source.stop(t + time * 3 + 0.05);
    }
    part.source.onended = () => this.free(part);
  }

  free(part) {
    part.fade.disconnect();
    part.buffer = null;
  }

  /** heat: 0 when slow to 1 when fast. Call often. */
  update(heat) {
    if (!this.filter) return;
    this.tend();
    const t = this.ctx.currentTime;
    const { gain, cut } = openness(heat);
    this.volume.gain.setTargetAtTime(gain, t, 0.8);
    this.filter.frequency.setTargetAtTime(cut, t, 1);
  }
}
