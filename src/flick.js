// Turns thumb travel into turn, with a boost for fast swipes. Slow drags are
// always 1:1, so ramp lines and air strafes stay predictable.
const SLOW = 300; // px/s, boost starts here
const FAST = 1500; // px/s, full boost from here
const SMOOTHING = 0.025; // seconds; touch events arrive unevenly

export class Flick {
  boost = 2.5; // multiplier for the fastest swipes, 1 turns it off
  speed = 0;

  reset() {
    this.speed = 0;
  }

  /** dx in CSS pixels over dt seconds. Returns the distance to turn by. */
  apply(dx, dt) {
    const step = Math.min(0.1, Math.max(0.004, dt));
    this.speed += (Math.abs(dx) / step - this.speed) * (1 - Math.exp(-step / SMOOTHING));
    const t = Math.min(1, Math.max(0, (this.speed - SLOW) / (FAST - SLOW)));
    return dx * (1 + (this.boost - 1) * t);
  }
}
