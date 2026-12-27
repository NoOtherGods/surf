// Wind, ramps, landings and chimes, all made here, and when the music plays.
import { Music } from './music.js';

const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const clamp = (x) => Math.max(0, Math.min(1, x));

export class Sound {
  effects = 0.7; // volumes, 0 to 1
  loud = 0.8;
  style = 'liquid';
  target = Infinity; // the speed that sets off the drop
  sample = -1;
  theme = '';
  heat = 0; // 0 to 1, follows speed slowly so the music does not flicker

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      const { ctx } = this;
      // Two separate paths, so turning one up never pushes the other down.
      const path = (threshold) => {
        const gain = new GainNode(ctx, { gain: 0 });
        gain.connect(new DynamicsCompressorNode(ctx, { threshold, ratio: 8, attack: 0.003, release: 0.15 })).connect(ctx.destination);
        return gain;
      };
      this.out = path(-12);
      this.stage = path(-5);
      this.mix();
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.wind = this.channel('lowpass', 300, 0.6);
      this.rush = this.channel('bandpass', 2600, 0.8);
      this.scrape = this.channel('bandpass', 900, 2.5);
      this.tune = new Music(ctx, this.stage, this);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Sets both volumes. Squared, so the sliders feel even. */
  mix() {
    if (!this.ctx) return;
    this.out.gain.setTargetAtTime(this.effects ** 2 * 1.9, this.ctx.currentTime, 0.03);
    this.stage.gain.setTargetAtTime(this.loud ** 2 * 1.45, this.ctx.currentTime, 0.03);
  }

  channel(type, frequency, q) {
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(this.ctx, { type, frequency, Q: q });
    const gain = new GainNode(this.ctx, { gain: 0 });
    src.connect(filter).connect(gain).connect(this.out);
    src.start();
    return { filter, gain };
  }

  update(speed, onRamp, playing) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const s = clamp(speed / 2000);
    const fast = clamp((speed - 1500) / 1500);
    const now = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(s * s * 0.3, now, 0.08);
    this.wind.filter.frequency.setTargetAtTime(250 + s * 1500, now, 0.08);
    this.rush.gain.gain.setTargetAtTime(fast * 0.16, now, 0.12);
    this.rush.filter.frequency.setTargetAtTime(2200 + fast * 2600, now, 0.12);
    this.scrape.gain.gain.setTargetAtTime(onRamp ? s * 0.12 : 0, now, 0.03);
    this.scrape.filter.frequency.setTargetAtTime(600 + s * 1400, now, 0.05);
    this.play(this.loud > 0 ? speed : 0, playing);
  }

  /** Plays the chosen style from quiet to full, drop and all, for the settings. */
  preview(on) {
    this.sample = on ? 0 : -1;
    this.sampled = false;
    if (this.tune) this.tune.dropAt = this.tune.dropEnd = -1;
  }

  play(speed, playing) {
    const { tune } = this;
    // As soon as a course is picked, so the music is ready before the run.
    tune.choose(this.style, this.theme || 'arcadia');
    if (this.sample >= 0) {
      const now = this.ctx.currentTime;
      if (this.sample === 0 && !tune.loading) this.sample = now;
      const t = this.sample ? now - this.sample : 0;
      tune.update(clamp(t / 7), this.sample > 0);
      if (t > 8 && !this.sampled) tune.drop();
      this.sampled = t > 8;
      return;
    }
    if (playing && !this.was) this.dropped = false;
    this.was = playing;
    const heat = playing ? clamp((speed - 500) / 1900) : 0;
    // Slowly, so a small loss of speed doesn't strip the music.
    this.heat += (heat - this.heat) * (heat > this.heat ? 0.05 : 0.015);
    tune.update(this.heat, playing);
    if (playing && speed >= this.target && !this.dropped) {
      this.dropped = true;
      tune.drop();
    }
  }

  /** Noise that climbs until the drop. */
  rise(to, t, end) {
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: 500, Q: 1.2 });
    const gain = new GainNode(this.ctx, { gain: 0 });
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.exponentialRampToValueAtTime(7000, end);
    gain.gain.setValueAtTime(0.02, t);
    gain.gain.exponentialRampToValueAtTime(0.4, end - 0.03);
    gain.gain.linearRampToValueAtTime(0, end);
    src.connect(filter).connect(gain).connect(to);
    src.start(t);
    src.stop(end + 0.05);
  }

  note(to, type, note, t, long, loud, cutoff, attack) {
    const { ctx } = this;
    const osc = new OscillatorNode(ctx, { type, frequency: hz(note), detune: Math.random() * 8 - 4 });
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cutoff });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loud, t + attack);
    gain.gain.setTargetAtTime(0, t + Math.max(attack, long * 0.6), long * 0.2);
    osc.connect(filter).connect(gain).connect(to);
    osc.start(t);
    osc.stop(t + long * 2 + attack);
  }

  thump(to, t, from, loud, long) {
    const osc = new OscillatorNode(this.ctx, { type: 'sine', frequency: from });
    const gain = new GainNode(this.ctx, { gain: loud });
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + long);
    gain.gain.setValueAtTime(loud, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + long * 1.6);
    osc.connect(gain).connect(to);
    osc.start(t);
    osc.stop(t + long * 1.7);
  }

  hiss(to, t, frequency, loud, long) {
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.noise });
    const filter = new BiquadFilterNode(this.ctx, { type: frequency > 4000 ? 'highpass' : 'bandpass', frequency, Q: 0.8 });
    const gain = new GainNode(this.ctx, { gain: loud });
    gain.gain.setValueAtTime(loud, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + long);
    src.connect(filter).connect(gain).connect(to);
    src.start(t, Math.random());
    src.stop(t + long);
  }

  get ready() {
    return this.effects > 0 && this.ctx?.state === 'running';
  }

  /** A landing: heavier after a long flight, and harsher when it cost speed. */
  land(flight, lost) {
    if (!this.ready || flight < 0.12) return;
    const t = this.ctx.currentTime;
    const weight = clamp(flight / 1.1);
    this.thump(this.out, t, 90 + weight * 60, 0.25 + weight * 0.5, 0.12 + weight * 0.1);
    this.hiss(this.out, t, 900 + weight * 700, 0.12 + weight * 0.2, 0.1 + weight * 0.12);
    if (lost > 350) this.hiss(this.out, t, 420, 0.5, 0.28);
  }

  /** The bounce off a block. */
  hop() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.thump(this.out, t, 190, 0.22, 0.07);
    this.hiss(this.out, t, 2600, 0.07, 0.05);
  }

  fall() {
    if (this.ready) this.thump(this.out, this.ctx.currentTime, 320, 0.4, 0.4);
  }

  /** A tile of a case going by. */
  tick() {
    if (this.ready) this.note(this.out, 'square', 84, this.ctx.currentTime, 0.03, 0.05, 3000, 0.001);
  }

  /** What was in the case: more notes for a better tier, 0 to 4. */
  prize(tier) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [0, 7, 12, 16, 19, 24, 28, 31].slice(0, 2 + Math.round(tier * 1.5)).forEach((n, i) => this.note(this.out, 'triangle', 60 + n, t + i * 0.07, 0.9, 0.2, 7000, 0.004));
    if (tier === 4) this.hiss(this.out, t, 6000, 0.12, 0.9);
  }

  finish(gold) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const run = gold ? [0, 4, 7, 12, 16, 19, 24] : [0, 4, 7, 12];
    run.forEach((n, i) => this.note(this.out, 'triangle', 64 + n, t + i * 0.09, 0.7, 0.18, 6000, 0.005));
  }
}
