import { TICK, FRICTION, WALKABLE, airTick, forwardOf } from './physics.js';
import { AutoStrafe } from './autostrafe.js';

export const RUN_SPEED = 300;
export const JUMP_SPEED = 302;
export const GHOST_EVERY = 5; // ticks between ghost samples

/** One player, one map, fixed ticks. Emits events through onEvent(name, data). */
export class Game {
  constructor(map, onEvent = () => {}) {
    this.map = map;
    this.onEvent = () => {};
    this.auto = new AutoStrafe();
    this.restart();
    this.onEvent = onEvent;
  }

  restart() {
    this.state = 'ready'; // ready | running | finished
    this.pos = [...this.map.start.pos];
    this.vel = [0, 0, 0];
    this.yaw = this.map.start.yaw;
    this.ticks = 0;
    this.falls = 0;
    this.stage = -1; // last ramp reached
    this.entrySpeed = 0;
    this.rampNormal = null;
    this.key = 0;
    this.gain = 0;
    this.track = [];
    this.teleported = true;
    this.auto.reset();
    this.onEvent('restart');
  }

  get time() {
    return this.ticks * TICK;
  }

  get speed() {
    return Math.hypot(this.vel[0], this.vel[2]);
  }

  /** Run-up and jump off the start platform. Starts the clock. */
  launch() {
    if (this.state !== 'ready') return;
    const f = forwardOf(this.yaw);
    this.vel = [f[0] * RUN_SPEED, JUMP_SPEED, f[2] * RUN_SPEED];
    this.state = 'running';
    this.onEvent('launch');
  }

  /** Back to the start of the current ramp. The clock keeps running. */
  checkpoint() {
    if (this.state !== 'running') return;
    if (this.stage < 0) {
      this.restart();
      return;
    }
    const ramp = this.map.ramps[this.stage];
    this.pos = ramp.at(120);
    this.yaw = ramp.yaw;
    const s = Math.max(500, this.entrySpeed);
    this.vel = ramp.axisDir.map((c) => c * s);
    this.falls++;
    this.rampNormal = null;
    this.teleported = true;
    this.auto.reset();
    this.onEvent('checkpoint');
  }

  /**
   * input.dyaw: radians to turn this tick
   * input.touching: is the steering thumb down
   * input.keys: null for auto-strafe, or -1/0/1 for manual A/D
   */
  tick({ dyaw = 0, touching = false, keys = null } = {}) {
    this.yaw += dyaw;
    if (this.state === 'ready') return;

    if (this.state === 'running') {
      this.ticks++;
      if (this.ticks % GHOST_EVERY === 1) this.track.push(...this.pos.map(Math.round));
    }

    const auto = this.auto.update(
      { dyaw, touching, rampNormal: this.rampNormal, vel: this.vel, yaw: this.yaw },
      TICK,
    );
    this.key = this.state === 'finished' ? 0 : keys ?? auto;

    const before = this.speed;
    const contacts = airTick(this.map.brushes, this, this.yaw, this.key);
    const onGround = contacts.find((c) => c.normal[1] >= WALKABLE);
    const wall = contacts.find((c) => c.normal[1] < WALKABLE && c.normal[1] > 0.05);

    const wasOnRamp = this.rampNormal;
    this.rampNormal = wall ? wall.normal : null;
    if (wall && !wasOnRamp) this.onEvent('ramp', wall.brush);
    const airborne = contacts.length === 0;
    this.gain += ((airborne ? (this.speed - before) / TICK : 0) - this.gain) * 0.08;

    if (onGround) {
      const drop = Math.max(0, 1 - FRICTION * TICK);
      this.vel = [this.vel[0] * drop, this.vel[1], this.vel[2] * drop];
    }
    if (this.state !== 'running') return;

    const hit = contacts.find((c) => c.brush.kind === 'ramp');
    if (hit && hit.brush.index > this.stage) {
      this.stage = hit.brush.index;
      this.entrySpeed = this.speed;
      this.onEvent('stage', { stage: this.stage, time: this.time });
    }
    if (onGround?.brush.kind === 'finish') {
      this.state = 'finished';
      this.track.push(...this.pos.map(Math.round));
      this.onEvent('finish', { time: this.time, falls: this.falls });
      return;
    }
    const killY = this.stage < 0 ? this.map.ramps[0].bottomStart - 250 : this.map.ramps[this.stage].killY;
    if (this.pos[1] < killY) {
      this.onEvent('fall');
      this.checkpoint();
    }
  }
}
