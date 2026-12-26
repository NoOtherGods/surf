import { rightOf, yawOf, wrap, dot } from './physics.js';

const RATE_SMOOTHING = 0.04; // seconds
const TURN_DEADZONE = 0.07; // rad/s
const LOOK_DEADZONE = 0.035; // rad between where you look and where you fly
const REGRIP = 0.15; // strafe survives this long after the thumb lifts
const RAMP_MEMORY = 0.06; // ignore brief separation from a ramp

/**
 * Presses A and D for a one-thumb player.
 *   on a ramp:  hold into it
 *   in the air: strafe the way the thumb is turning
 */
export class AutoStrafe {
  reset() {
    this.rate = 0;
    this.sinceTouch = 0;
    this.sinceRamp = Infinity;
    this.normal = null;
    this.freshSpawn = true; // hold the ramp until the player first touches
    this.key = 0;
  }

  constructor() {
    this.reset();
  }

  update({ dyaw, touching, rampNormal, vel, yaw }, dt) {
    this.rate += (dyaw / dt - this.rate) * (1 - Math.exp(-dt / RATE_SMOOTHING));
    if (touching) this.freshSpawn = false;
    this.sinceTouch = touching ? 0 : this.sinceTouch + dt;
    if (rampNormal) {
      this.normal = rampNormal;
      this.sinceRamp = 0;
    } else {
      this.sinceRamp += dt;
    }

    const onRamp = this.sinceRamp <= RAMP_MEMORY;
    if (onRamp && (this.freshSpawn || this.sinceTouch <= REGRIP)) {
      this.key = dot(rightOf(yaw), this.normal) < 0 ? 1 : -1;
    } else if (touching) {
      const off = Math.hypot(vel[0], vel[2]) > 50 ? wrap(yaw - yawOf(vel)) : 0;
      if (Math.abs(off) > LOOK_DEADZONE) this.key = off > 0 ? -1 : 1;
      else if (Math.abs(this.rate) > TURN_DEADZONE) this.key = this.rate > 0 ? -1 : 1;
      else this.key = 0;
    } else if (this.sinceTouch > REGRIP) {
      this.key = 0;
    }
    return this.key;
  }
}
