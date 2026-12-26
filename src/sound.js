// Everything heard is made here: wind, ramps, landings, chimes, and music that
// gains layers as the player gains speed.
const TEMPO = 132;
const STEP = 60 / TEMPO / 4; // a sixteenth
const LOOKAHEAD = 0.18; // seconds of notes to keep queued

// Each world's four chords, as semitones above its root, and its colour.
const TUNES = {
  nightline: { root: 45, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], wave: 'sawtooth' },
  arcadia: { root: 48, chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, -1, 2, 7]], wave: 'triangle' },
  saltwind: { root: 50, chords: [[0, 4, 7, 14], [-5, -1, 2, 7], [-3, 0, 4, 9], [-7, -3, 0, 4]], wave: 'triangle' },
  ember: { root: 43, chords: [[0, 3, 7, 12], [1, 5, 8, 12], [-2, 2, 5, 10], [-4, 0, 3, 8]], wave: 'sawtooth' },
};
const ARP = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 2, 3];
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const clamp = (x) => Math.max(0, Math.min(1, x));

export class Sound {
  enabled = true;
  music = true;
  theme = '';
  heat = 0; // 0 to 1, follows speed slowly so the music does not flicker

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.enabled && !this.music) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      const { ctx } = this;
      this.out = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6 });
      this.out.connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.wind = this.channel('lowpass', 300, 0.6);
      this.rush = this.channel('bandpass', 2600, 0.8);
      this.scrape = this.channel('bandpass', 900, 2.5);
      this.band = {};
      for (const k of ['pad', 'bass', 'drums', 'arp']) {
        this.band[k] = new GainNode(ctx, { gain: 0 });
        this.band[k].connect(this.out);
      }
      this.step = 0;
      this.next = ctx.currentTime + 0.1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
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
    const s = this.enabled ? clamp(speed / 2000) : 0;
    const fast = this.enabled ? clamp((speed - 1500) / 1500) : 0;
    const now = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(s * s * 0.3, now, 0.08);
    this.wind.filter.frequency.setTargetAtTime(250 + s * 1500, now, 0.08);
    this.rush.gain.gain.setTargetAtTime(fast * 0.16, now, 0.12);
    this.rush.filter.frequency.setTargetAtTime(2200 + fast * 2600, now, 0.12);
    this.scrape.gain.gain.setTargetAtTime(onRamp ? s * 0.12 : 0, now, 0.03);
    this.scrape.filter.frequency.setTargetAtTime(600 + s * 1400, now, 0.05);
    this.play(playing ? clamp((speed - 500) / 1900) : 0, playing, now);
  }

  /** Queues the next few notes and sets how loud each layer is. */
  play(heat, playing, now) {
    const tune = TUNES[this.theme] ?? TUNES.arcadia;
    this.heat += (heat - this.heat) * (heat > this.heat ? 0.03 : 0.012);
    const on = this.music && playing ? 1 : 0;
    const h = this.heat;
    const level = { pad: 0.5, bass: clamp(h * 5), drums: clamp((h - 0.22) * 4), arp: clamp((h - 0.45) * 3) };
    for (const k in level) this.band[k].gain.setTargetAtTime(on * level[k], now, 0.25);
    if (this.next < now) this.next = now + 0.05; // the page was asleep
    while (this.next < now + LOOKAHEAD) {
      if (on) this.beat(tune, this.step, this.next, level);
      this.step = (this.step + 1) % 256;
      this.next += STEP;
    }
  }

  beat({ root, chords, wave }, step, t, level) {
    const chord = chords[(step >> 5) % chords.length];
    const s = step % 16;
    if (step % 32 === 0) for (const n of chord) this.note('pad', 'triangle', root + 12 + n, t, STEP * 32, 0.05, 900, 0.5);
    if (level.bass > 0 && (s % 4 === 2 || s === 0 || s === 11)) this.note('bass', wave, root - 12 + chord[0], t, STEP * 1.7, 0.16, 420, 0.005);
    if (level.drums > 0) {
      if (s % 4 === 0) this.thump(this.band.drums, t, 130, 0.45, 0.16);
      if (s % 8 === 4) this.hiss(this.band.drums, t, 1700, 0.16, 0.12);
      if (s % 2 === 0) this.hiss(this.band.drums, t, 8000, s % 4 === 2 ? 0.1 : 0.04, 0.035);
    }
    if (level.arp > 0) this.note('arp', wave, root + 24 + chord[ARP[s]], t, STEP * 0.9, 0.045, 2600, 0.004);
  }

  note(layer, type, note, t, long, loud, cutoff, attack) {
    const { ctx } = this;
    const osc = new OscillatorNode(ctx, { type, frequency: hz(note), detune: Math.random() * 8 - 4 });
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cutoff });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loud, t + attack);
    gain.gain.setTargetAtTime(0, t + Math.max(attack, long * 0.6), long * 0.2);
    osc.connect(filter).connect(gain).connect(typeof layer === 'string' ? this.band[layer] : layer);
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
    return this.enabled && this.ctx?.state === 'running';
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

  /** The nth ring plays the nth note up a scale. */
  ring(n) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const note = 72 + [0, 2, 4, 7, 9][(n - 1) % 5] + 12 * Math.floor((n - 1) / 5);
    for (const [i, up] of [0, 12, 19].entries()) this.note(this.out, 'sine', note + up, t + i * 0.05, 0.4, 0.16 / (i + 1), 9000, 0.004);
  }

  fall() {
    if (this.ready) this.thump(this.out, this.ctx.currentTime, 320, 0.4, 0.4);
  }

  finish(gold) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const run = gold ? [0, 4, 7, 12, 16, 19, 24] : [0, 4, 7, 12];
    run.forEach((n, i) => this.note(this.out, 'triangle', 64 + n, t + i * 0.09, 0.7, 0.18, 6000, 0.005));
  }
}
