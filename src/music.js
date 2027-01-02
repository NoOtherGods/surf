// Plays the long tracks without a break. Each comes in parts of some 20 seconds, which
// are fetched one ahead. Unpacked, a part would be 9 MB, and every one of those may make the
// browser stop to tidy its memory. So only a slice of two bars is unpacked at a time, and the
// slices are laid end to end; whatever the game does, the music carries on from where it was.
// scripts/music.py makes the parts.
import { DELAY, LAST, RATE, SPARE, TRACKS } from './tracks.js';

const PLACE = 'thumbsurf.v1.music'; // where the music had got to: { at: track, [track]: part }
const JOIN = 0.03; // seconds one part takes to give way to the next, which begins with the same sound
const clamp = (x) => Math.max(0, Math.min(1, x));

export const trackOf = (id) => TRACKS.find((t) => t.id === id);
export const urlOf = (id, part) => `src/music/${id}-${String(part).padStart(2, '0')}.${trackOf(id).version}.mp3`;

/** How open the music is. heat: 0 riding slowly to 1 flat out. */
export const openness = (heat) => ({ gain: 0.88 + 0.12 * clamp(heat * 1.4), cut: 5200 * 3.6 ** clamp(heat * 1.4) });

const FRAME = 1152; // samples in a frame of MP3
const BYTES = 384; // and how long one is in the file
const EARLY = 4; // frames before a slice: what MP3 needs to get going

/** How many slices a part has. */
export const slicesOf = ({ bpm, seconds }) => Math.round((seconds * bpm) / 60 / 8);

/** The frames of a part that hold its slice n: from, to, and where in them the slice begins, in samples. */
export function sliceOf(track, part, n) {
  const last = part === track.parts - 1;
  const count = slicesOf(track);
  const long = (track.seconds * RATE) / count;
  const at = (SPARE * RATE) + n * long;
  const all = (last ? track.wholeLast : track.whole) / FRAME;
  const from = Math.max(0, Math.floor(at / FRAME) - EARLY);
  const to = Math.min(all, Math.ceil((at + long + (last && n === count - 1 ? LAST : SPARE) * RATE + DELAY) / FRAME) + 1);
  return { from, to, begins: at + DELAY - from * FRAME };
}

/**
 * How many samples a browser left out at the start: some cut the silence off that MP3 puts
 * first, some drop the first frame, and some add one.
 */
export function cutOff(duration, frames) {
  const less = Math.round(frames * FRAME - duration * RATE);
  const whole = Math.round(less / FRAME) * FRAME;
  const odd = [0, 529, DELAY, DELAY - FRAME, 529 - FRAME].reduce((a, b) => (Math.abs(less - whole - b) < Math.abs(less - whole - a) ? b : a));
  return Math.abs(less - whole - odd) < 40 ? whole + odd : less;
}

export class Music {
  style = 'off'; // a track, or 'mix' for all of them in turn
  now = null; // the slice playing: { id, part, n, start, seconds, from, buffer, fade, source, again }
  next = null; // the one to follow, already waiting its turn
  asked = null; // the one being fetched
  files = new Map(); // address to the bytes of a part: the one playing and the next
  here = new Set(); // those of them that have come
  later = 0; // no new attempt to fetch ahead before this time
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
    return t < 0 ? null : ((now.part * seconds + now.n * now.seconds + t) * bpm) / 60;
  }

  /** The slice to play next. */
  following() {
    const { now, places } = this;
    if (now && this.fits(now.id)) {
      if (now.n + 1 < slicesOf(trackOf(now.id))) return { id: now.id, part: now.part, n: now.n + 1 };
      // Without a signal the part that is here goes round.
      const after = this.partAfter(now);
      return { ...(this.here.has(urlOf(after.id, after.part)) ? after : { id: now.id, part: now.part }), n: 0 };
    }
    // Pick up where it was left.
    const id = this.style !== 'mix' ? this.style : (trackOf(places.at) ?? TRACKS[0]).id;
    return { id, part: Number.isInteger(places[id]) && places[id] < trackOf(id).parts ? places[id] : 0, n: 0 };
  }

  partAfter({ id, part }) {
    if (part + 1 < trackOf(id).parts) return { id, part: part + 1 };
    return { id: this.style === 'mix' ? TRACKS[(TRACKS.findIndex((t) => t.id === id) + 1) % TRACKS.length].id : id, part: 0 };
  }

  /** The bytes of a part. Those no longer needed are dropped. */
  file({ id, part }) {
    const url = urlOf(id, part);
    if (!this.files.has(url)) {
      const asked = fetch(url).then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.arrayBuffer();
      }).then((bytes) => {
        if (this.files.get(url) === asked) this.here.add(url);
        return bytes;
      });
      asked.catch(() => this.files.get(url) === asked && this.files.delete(url));
      this.files.set(url, asked);
      const { now } = this;
      const wanted = new Set([url, now && urlOf(now.id, now.part), now && urlOf(...Object.values(this.partAfter(now)))]);
      for (const k of this.files.keys()) if (!wanted.has(k)) this.files.delete(k), this.here.delete(k);
    }
    return this.files.get(url);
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
    if (t < this.wait) return;
    // The next part is fetched long before its first slice is due.
    if (now && this.fits(now.id) && t > now.start + 1 && t > this.later) this.file(this.partAfter(now)).catch(() => (this.later = this.ctx.currentTime + 4));
    if (this.next || this.asked) return;
    // The one before is let go first, so there are never more than two in memory.
    if (now && this.fits(now.id) && t < now.start + 0.5) return;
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

  async load({ id, part, n }) {
    const { from, to } = sliceOf(trackOf(id), part, n);
    // The first frame of a file only tells about the others.
    const bytes = (await this.file({ id, part })).slice((from + 1) * BYTES, (to + 1) * BYTES);
    // The old way of asking works in every browser.
    return new Promise((done, fail) => this.ctx.decodeAudioData(bytes, done, fail));
  }

  /** Remembers the place. */
  note() {
    this.places = { ...this.places, at: this.now.id, [this.now.id]: this.now.part };
    if (this.now.n) return; // once a part is enough
    try {
      localStorage.setItem(PLACE, JSON.stringify(this.places));
    } catch {}
  }

  receive({ id, part: index, n }, buffer) {
    const { ctx, now } = this;
    const track = trackOf(id);
    const { from, to, begins } = sliceOf(track, index, n);
    const part = { id, part: index, n, seconds: track.seconds / slicesOf(track), buffer, from: (begins - cutOff(buffer.duration, to - from)) / RATE };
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
