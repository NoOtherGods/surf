// Plays the long sets without a break: one section sounds while the next is
// made, and whatever the game does, the music carries on from where it was.
import { BARS, RATE, STEMS, TAIL, sections, timing } from './synth.js';

const PLACE = 'thumbsurf.v1.music'; // where each set had got to
const clamp = (x) => Math.max(0, Math.min(1, x));

/** How loud and how open each stem is. heat: 0 riding slowly to 1 flat out. lifted: 0 to 1. */
export function balance(heat, lifted) {
  return {
    base: { gain: 1, cut: 5000 * 3.5 ** clamp(heat * 1.6) },
    groove: { gain: 0.5 + 0.5 * clamp(heat * 1.4), cut: 3200 * 5 ** clamp(heat * 1.3) },
    glow: { gain: 0.62 + 0.38 * clamp(heat * 1.4), cut: 2400 * 7 ** clamp(heat * 1.3) },
    lift: { gain: 0.95 * lifted, cut: 16000 },
  };
}

export class Music {
  style = 'off';
  world = '';
  now = null; // the section playing: { style, index, world, start, seconds, buffers, fades, sources, again }
  next = null; // the one to follow, already waiting its turn
  asked = null; // the one being made: { id, style, index, world }
  took = 3; // seconds the last one took to make
  id = 0;
  liftFrom = Infinity;
  liftTo = -Infinity;

  constructor(ctx, out, effects) {
    this.ctx = ctx;
    this.out = out;
    this.effects = effects; // lends its noises for the lift
    try {
      this.places = JSON.parse(localStorage.getItem(PLACE)) ?? {};
    } catch {
      this.places = {};
    }
  }

  /** The stems' own volumes and filters, which follow the player for as long as the game is open. */
  wire() {
    const { ctx } = this;
    this.stems = Object.fromEntries(STEMS.map((name) => {
      const { gain, cut } = balance(0, 0)[name];
      const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: -3 });
      const volume = new GainNode(ctx, { gain });
      filter.connect(volume).connect(this.out);
      return [name, { filter, volume }];
    }));
    // Sources waking the page as they end keep this going in a hidden tab, too.
    setInterval(() => this.tend(), 700);
  }

  /** Sets the music and the world it should sound like. Call as often as you like. */
  choose(style, world) {
    if (style === this.style && world === this.world) return;
    if (style !== 'off' && !this.stems) this.wire();
    this.style = style;
    this.world = world;
    if (style === 'off') {
      this.quiet(this.now, 0.4);
      this.quiet(this.next, 0);
      this.now = this.next = this.asked = null;
      this.worker?.terminate();
      this.worker = null;
      return;
    }
    // What is waiting is in the wrong key: make it again, if there is time before its turn.
    const { next } = this;
    if (next && (next.style !== style || next.start - this.ctx.currentTime > this.took * 1.6 + 0.6)) {
      this.quiet(next, 0);
      this.next = null;
      this.repeat(this.now);
    }
    this.tend();
  }

  /** Whether nothing of the chosen set can be heard yet. */
  get loading() {
    return this.style !== 'off' && !this.failed && this.now?.style !== this.style;
  }

  /** What is playing, such as "Chrome". */
  get title() {
    return this.now ? sections(this.now.style)[this.now.index].name : '';
  }

  /** Where to pick up a set: where it was left, or for a new listener the start of any chapter. */
  place(style) {
    const list = sections(style);
    const at = this.places[style];
    if (Number.isInteger(at) && list[at]) return at;
    const starts = list.flatMap((s, i) => (s.first ? [i] : []));
    return starts[Math.floor(Math.random() * starts.length)];
  }

  /** Keeps a section ready ahead of the one playing. Safe to call at any time. */
  tend() {
    if (this.style === 'off') return;
    const t = this.ctx.currentTime;
    if (this.next && this.next.start <= t) {
      this.now = this.next;
      this.next = null;
      this.places[this.now.style] = this.now.index;
      try {
        localStorage.setItem(PLACE, JSON.stringify(this.places));
      } catch {}
    }
    const { now } = this;
    if (this.next || this.failed) return;
    const same = now?.style === this.style;
    // The one before is let go first, so there are never more than two in memory.
    if (same && t < now.start + TAIL) return;
    const { asked } = this;
    // A set not heard before starts somewhere at random: choose once, then stay with it.
    const index = same ? (now.index + 1) % sections(this.style).length : asked?.style === this.style ? asked.index : this.place(this.style);
    if (asked && asked.style === this.style && asked.index === index && asked.world === this.world) return;
    if (asked && same && asked.style === this.style && now.start + now.seconds - t < this.took * 2.4 + 0.6) return; // too late to change its key
    this.asked = { id: ++this.id, style: this.style, index, world: this.world };
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('./musicworker.js', import.meta.url), { type: 'module' });
      } catch {
        this.failed = true; // an old browser: the game is fine without music
        return;
      }
      this.worker.onerror = () => {
        // Try afresh a little later; what is playing goes on meanwhile.
        this.worker?.terminate();
        this.worker = this.asked = null;
        this.failed = true;
        this.tries = (this.tries ?? 0) + 1;
        if (this.tries < 5) setTimeout(() => (this.failed = false), 4000);
      };
      this.worker.onmessage = ({ data }) => this.receive(data);
    }
    this.worker.postMessage(this.asked);
  }

  receive({ id, stems, took }) {
    if (id !== this.asked?.id) return; // no longer wanted
    const { style, index, world } = this.asked;
    this.asked = null;
    this.took = took;
    const { ctx, now } = this;
    const buffers = {};
    for (const name of STEMS) {
      const channels = stems[name];
      const buffer = ctx.createBuffer(channels.length, channels[0].length, RATE);
      channels.forEach((c, i) => buffer.copyToChannel(c, i));
      buffers[name] = buffer;
      delete stems[name];
    }
    const section = { style, index, world, seconds: timing(style).section, buffers };
    const t = ctx.currentTime;
    if (now?.style === style) {
      // At the end of the one playing; or if that has passed, at the end of its repeat.
      const turns = Math.max(1, Math.ceil((t + 0.12 - now.start) / now.seconds));
      this.next = section;
      this.play(section, now.start + turns * now.seconds, turns > 1 ? 0.02 : 0);
      this.end(now, section.start);
    } else {
      // Another set: fade from one into the other.
      this.quiet(now, 0.8);
      this.now = section;
      this.play(section, t + 0.1, 2.5);
    }
    this.repeat(section);
  }

  play(section, at, rise) {
    const { ctx } = this;
    section.start = at;
    section.fades = STEMS.map((name) => {
      const fade = new GainNode(ctx, { gain: rise ? 0 : 1 });
      if (rise) {
        fade.gain.setValueAtTime(0, at);
        fade.gain.linearRampToValueAtTime(1, at + rise);
      }
      fade.connect(this.stems[name].filter);
      return fade;
    });
    section.sources = STEMS.map((name, i) => {
      const source = new AudioBufferSourceNode(ctx, { buffer: section.buffers[name] });
      source.connect(section.fades[i]);
      source.start(at);
      return source;
    });
    section.sources[0].onended = () => {
      this.tend();
      if (section !== this.now && section !== this.next) this.free(section);
    };
  }

  /** Books the section again after itself, round and round, in case the next is not made in time. */
  repeat(section) {
    if (!section || section.again) return;
    const { ctx } = this;
    const at = section.start + section.seconds;
    section.again = STEMS.map((name) => {
      const source = new AudioBufferSourceNode(ctx, { buffer: section.buffers[name], loop: true, loopStart: 0, loopEnd: section.seconds });
      const fade = new GainNode(ctx, { gain: 1 });
      source.connect(fade).connect(this.stems[name].filter);
      source.start(at);
      return { source, fade };
    });
  }

  /** The repeat is not needed after `at`. */
  end(section, at) {
    const { currentTime } = this.ctx;
    for (const { source, fade } of section.again ?? []) {
      if (at > section.start + section.seconds + 0.01) {
        // It has been sounding: let it go in a moment, under the first beat of the next.
        fade.gain.setValueAtTime(1, Math.max(currentTime, at));
        fade.gain.linearRampToValueAtTime(0, at + 0.06);
        source.stop(at + 0.08);
      } else source.stop(0);
      source.onended = () => fade.disconnect();
    }
    section.again = null;
  }

  /** Fades a section out and drops it. */
  quiet(section, time) {
    if (!section) return;
    const t = this.ctx.currentTime;
    for (const f of [...section.fades, ...(section.again ?? []).map((a) => a.fade)]) {
      f.gain.cancelScheduledValues(t);
      f.gain.setTargetAtTime(0, t, Math.max(0.01, time / 2));
    }
    for (const s of [...section.sources, ...(section.again ?? []).map((a) => a.source)]) s.stop(t + time * 3 + 0.05);
    section.sources[0].onended = () => this.free(section);
  }

  free(section) {
    for (const f of section.fades) f.disconnect();
    section.buffers = section.sources = null;
  }

  /** heat: 0 when slow to 1 when fast. Call often. */
  update(heat) {
    if (!this.stems) return;
    this.tend();
    const t = this.ctx.currentTime;
    const on = t > this.liftFrom && t < this.liftTo;
    const to = balance(on ? Math.max(heat, 0.9) : heat, on ? 1 : 0);
    for (const name of STEMS) {
      const { filter, volume } = this.stems[name];
      volume.gain.setTargetAtTime(to[name].gain, t, name === 'lift' && !on ? 3 : 0.5);
      filter.frequency.setTargetAtTime(to[name].cut, t, on ? 0.3 : 0.8);
    }
  }

  /** At the top speed: on the next phrase line the high voices join in and everything opens. */
  lift() {
    const { now, ctx } = this;
    const t = ctx.currentTime;
    if (!now || t < this.liftTo) return;
    const { bar } = timing(now.style);
    // Four bars make a phrase; when that is far off, two will do.
    const line = (bars) => now.start + Math.ceil((t + 1 - now.start) / (bar * bars)) * bar * bars;
    const at = line(4) - t < 5 ? line(4) : line(2);
    this.liftFrom = at - 0.4;
    this.liftTo = at + bar * BARS * 2;
    const soft = new GainNode(ctx, { gain: 0.16 });
    soft.connect(this.out);
    this.effects.rise(soft, Math.max(t, at - bar * 2), at);
    this.effects.hiss(soft, at, 5000, 0.7, 2.2);
    setTimeout(() => soft.disconnect(), (at - t + 6) * 1000);
  }
}
