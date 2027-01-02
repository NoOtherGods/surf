// When a frame is shown is steadier than when the page hears of it. Phones tell the
// time in whole milliseconds, and late when they are busy; at 5000 units a second every
// millisecond of that would be a jerk of 5 units.
const SCREENS = [120, 90, 60, 30].map((hz) => 1000 / hz);
const LAST = 31; // frames that say how fast the screen goes
const LONGEST = 100; // ms

export class Pace {
  last = null; // what the page was told
  shown = 0; // when that frame really was, as far as can be told
  each = 1000 / 60;
  gaps = [];
  order = []; // the same by size

  /** How much time to let pass in the frame of this moment, in ms. */
  step(now) {
    const real = this.last === null ? 0 : now - this.last;
    this.last = now;
    if (real <= 0 || real > LONGEST) {
      this.shown = now;
      return Math.max(0, Math.min(LONGEST, real));
    }
    const { gaps } = this;
    gaps.push(real);
    if (gaps.length > LAST) gaps.shift();
    if (gaps.length < 8) {
      this.shown = now;
      return real;
    }
    const { order } = this;
    order.length = gaps.length;
    for (let i = 0; i < gaps.length; i++) {
      let k = i;
      for (; k > 0 && order[k - 1] > gaps[i]; k--) order[k] = order[k - 1];
      order[k] = gaps[i];
    }
    const typical = order[gaps.length >> 1];
    this.each = SCREENS.find((s) => Math.abs(typical - s) < s * 0.06) ?? typical;
    // Whole turns of the screen, drawn gently towards the clock so that the two never part.
    const turns = Math.max(1, Math.round((now - this.shown) / this.each - 0.1));
    const off = now - this.shown - turns * this.each;
    const dt = turns * this.each + Math.max(-1, Math.min(1, off * 0.04));
    this.shown += dt;
    return dt;
  }
}

const SLOWEST = 0.03; // seconds the view takes to follow the slowest turns
const QUICK = 0.5; // radians a second, from where on it hardly waits at all

/** The way the view faces. A thumb is told in whole pixels, so slow turns come in steps: those are evened out, quick ones are not held up. */
export class Gaze {
  yaw = null;
  rate = 0;

  follow(yaw, dt, jump = false) {
    if (this.yaw === null || jump || Math.abs(yaw - this.yaw) > 1.5) {
      this.rate = 0;
      return (this.yaw = yaw);
    }
    const gap = yaw - this.yaw;
    if (!(dt > 0)) return this.yaw;
    this.rate += (Math.abs(gap) / dt - this.rate) * (1 - Math.exp(-dt / 0.05));
    const wait = SLOWEST / (1 + (this.rate / QUICK) ** 2);
    return (this.yaw += gap * (1 - Math.exp(-dt / wait)));
  }
}
