// Plays the loops: fades layers with the player's speed, and sets off the drop.
import { LAYERS, RATE, timing } from './synth.js';

const LOUD = 1; // the volume slider sets the rest
const clamp = (x) => Math.max(0, Math.min(1, x));

export class Music {
  key = '';
  loading = false;
  playing = false;
  loop = null; // { start, seconds, bar, step, buffers, sources, gains, bus }
  dropAt = -1;
  dropEnd = -1;

  constructor(ctx, out, effects) {
    this.ctx = ctx;
    this.out = out;
    this.effects = effects; // lends its noises for the build-up
  }

  /** Has the loop for this piece (one of STYLES) and world made, in the background. */
  choose(style, world) {
    const key = `${style} ${world}`;
    if (key === this.key) return;
    this.key = key;
    this.worker?.terminate(); // whatever it was making is no longer wanted
    this.worker = null;
    this.loading = style !== 'off';
    if (style === 'off') return this.stop();
    try {
      this.worker = new Worker(new URL('./musicworker.js', import.meta.url), { type: 'module' });
    } catch {
      this.loading = false; // an old browser: the game is fine without music
      return;
    }
    this.worker.onerror = () => (this.loading = false);
    this.worker.onmessage = ({ data }) => {
      this.loading = false;
      this.worker.terminate();
      this.worker = null;
      this.start(style, data.layers);
    };
    this.worker.postMessage({ style, world });
  }

  start(style, layers) {
    this.stop();
    const { ctx } = this;
    const bus = new GainNode(ctx, { gain: 0 });
    bus.connect(this.out);
    const loop = { ...timing(style), buffers: {}, gains: {}, bus };
    for (const name of LAYERS) {
      const channels = layers[name];
      const buffer = ctx.createBuffer(channels.length, channels[0].length, RATE);
      channels.forEach((c, i) => buffer.copyToChannel(c, i));
      const gain = new GainNode(ctx, { gain: 0 });
      gain.connect(bus);
      loop.buffers[name] = buffer;
      loop.gains[name] = gain;
    }
    this.loop = loop;
    this.from(ctx.currentTime + 0.1);
    this.dropAt = this.dropEnd = -1;
  }

  /** Plays the loop from its first bar at a set time, in place of wherever it was. */
  from(at) {
    const { loop } = this;
    for (const s of loop.sources ?? []) s.stop(at);
    loop.start = at;
    loop.sources = LAYERS.map((name) => {
      const source = new AudioBufferSourceNode(this.ctx, { buffer: loop.buffers[name], loop: true });
      source.connect(loop.gains[name]);
      source.start(at);
      return source;
    });
  }

  stop() {
    const old = this.loop;
    this.loop = null;
    if (!old) return;
    const now = this.ctx.currentTime;
    old.bus.gain.setTargetAtTime(0, now, 0.15);
    for (const s of old.sources) s.stop(now + 1);
    old.sources[0].onended = () => old.bus.disconnect();
  }

  /** heat: 0 when slow to 1 when fast. Call often. */
  update(heat, playing) {
    const { loop } = this;
    if (!loop) return;
    const now = this.ctx.currentTime;
    loop.bus.gain.setTargetAtTime(playing ? LOUD : 0, now, playing ? 0.12 : 0.25);
    if (!playing) {
      if (this.playing) this.dropEnd = -1;
      this.playing = false;
      return;
    }
    this.playing = true;
    if (now < this.dropAt + 0.05) return; // the build-up has it all planned
    const dropped = now < this.dropEnd;
    const levels = this.levels(dropped ? 1 : heat, dropped);
    for (const k of LAYERS) loop.gains[k].gain.setTargetAtTime(levels[k], now, 0.25);
  }

  levels(heat, dropped) {
    const drums = clamp((heat - 0.3) * 5);
    return {
      pad: 0.9,
      beat: clamp(heat * 7) * (1 - drums),
      bass: clamp((heat - 0.12) * 6),
      drums,
      keys: clamp((heat - 0.48) * 5),
      lead: dropped ? 1 : 0,
    };
  }

  /** Pulls the drums and bass away, and brings everything back on a bar line, with the tune on top. */
  drop() {
    const { loop } = this;
    const now = this.ctx.currentTime;
    if (!loop || !this.playing || now < this.dropEnd) return;
    const at = loop.start + Math.ceil((now + 0.8 - loop.start) / loop.bar) * loop.bar;
    this.from(at); // from the top, so the tune starts with its first phrase
    this.dropAt = at;
    this.dropEnd = at + loop.seconds;
    const full = this.levels(1, true);
    for (const k of LAYERS) {
      const { gain: g } = loop.gains[k];
      g.cancelScheduledValues(now);
      g.setTargetAtTime(k === 'pad' || k === 'keys' ? 0.8 : 0, now, 0.05);
      g.setTargetAtTime(full[k], at, 0.004);
    }
    const { effects } = this;
    effects.rise(loop.bus, now, at);
    for (let t = at - loop.step; t > now + 0.05; t -= loop.step * (at - t < loop.bar / 2 ? 1 : 2)) effects.hiss(loop.bus, t, 1900, 0.3 * (1 - (at - t) / (loop.bar * 2)), 0.06);
    effects.thump(loop.bus, at, 120, 0.9, 0.35);
    effects.hiss(loop.bus, at, 5200, 0.4, 1.6);
  }
}
