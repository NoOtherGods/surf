// Wind that rises with speed, and a scrape while touching a ramp.
export class Sound {
  enabled = true;

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.wind = this.channel(buf, 'lowpass', 300, 0.6);
      this.scrape = this.channel(buf, 'bandpass', 900, 2.5);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  channel(buffer, type, frequency, q) {
    const src = new AudioBufferSourceNode(this.ctx, { buffer, loop: true });
    const filter = new BiquadFilterNode(this.ctx, { type, frequency, Q: q });
    const gain = new GainNode(this.ctx, { gain: 0 });
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start();
    return { filter, gain };
  }

  update(speed, onRamp) {
    if (!this.ctx) return;
    const s = this.enabled ? Math.min(1, speed / 2000) : 0;
    const now = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(s * s * 0.35, now, 0.08);
    this.wind.filter.frequency.setTargetAtTime(250 + s * 1500, now, 0.08);
    this.scrape.gain.gain.setTargetAtTime(onRamp ? s * 0.12 : 0, now, 0.03);
    this.scrape.filter.frequency.setTargetAtTime(600 + s * 1400, now, 0.05);
  }
}
