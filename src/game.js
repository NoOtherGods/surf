import { TICK, FRICTION, WALKABLE, WISH_SPEED, airTick, forwardOf, dot, add } from './physics.js';
import { inside } from './bsp.js';
import { AutoStrafe } from './autostrafe.js';

export const RUN_SPEED = 600;
export const JUMP_SPEED = 220;
const WALK_ACCEL = 5;
const SAVE_AFTER = 25; // ticks on a ramp before it is worth respawning on
const SAVE_EVERY = 300; // ticks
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

  setMap(map) {
    this.map = map;
    this.restart();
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
    this.saves = []; // recent good moments, on maps without fixed respawns
    this.riding = 0;
    this.retries = 0;
    this.respawnedAt = -Infinity;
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
    this.vel = f.map((c) => c * (this.map.run ?? RUN_SPEED));
    this.vel[1] = JUMP_SPEED;
    this.state = 'running';
    this.onEvent('launch');
  }

  /** Back to the start of the current ramp. The clock keeps running. */
  checkpoint() {
    if (this.state !== 'running') return;
    if (!this.map.ramps) {
      this.loadSave();
      return;
    }
    if (this.stage < 0) {
      this.restart();
      return;
    }
    const ramp = this.map.ramps[this.stage];
    this.pos = ramp.at(120);
    this.yaw = ramp.yaw;
    const s = Math.max(500, this.entrySpeed);
    this.vel = ramp.axisDir.map((c) => c * s);
    this.respawned();
  }

  /**
   * Back to the last good moment. Falling again soon after comes back faster
   * each time, since some gaps need speed, and every second time further back.
   */
  loadSave() {
    this.retries = this.ticks - this.respawnedAt < 800 ? this.retries + 1 : 0;
    if (this.retries % 2 === 1 && this.saves.length > 1) this.saves.pop();
    const save = this.saves.at(-1);
    if (!save) {
      this.restart();
      return;
    }
    const least = Math.min(3000, (this.map.respawnSpeed ?? 0) + 350 * this.retries);
    const boost = Math.max(1, least / Math.hypot(...save.vel));
    this.pos = [...save.pos];
    this.vel = save.vel.map((c) => c * boost);
    this.yaw = save.yaw;
    this.respawnedAt = this.ticks;
    this.riding = 0;
    this.respawned();
  }

  respawned() {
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
      if (!this.map.ramps && touching && this.state === 'running') {
        // Nothing presses W for a thumb, so walk where it points.
        const f = forwardOf(this.yaw);
        const room = WISH_SPEED - dot(this.vel, f);
        if (room > 0) this.vel = add(this.vel, f, Math.min(WALK_ACCEL * WISH_SPEED * TICK, room));
      }
    }
    if (this.state !== 'running') return;
    if (!this.map.ramps) {
      this.follow();
      return;
    }

    const hit = contacts.find((c) => c.brush.kind === 'ramp');
    if (hit && hit.brush.index > this.stage) {
      this.stage = hit.brush.index;
      this.entrySpeed = this.speed;
      this.onEvent('stage', { stage: this.stage, time: this.time });
    }
    if (onGround?.brush.kind === 'finish') {
      this.finish();
      return;
    }
    const killY = this.stage < 0 ? this.map.ramps[0].bottomStart - 250 : this.map.ramps[this.stage].killY;
    if (this.pos[1] < killY) {
      this.onEvent('fall');
      this.checkpoint();
    }
  }

  finish() {
    this.state = 'finished';
    this.track.push(...this.pos.map(Math.round));
    this.onEvent('finish', { time: this.time, falls: this.falls });
  }

  /** Progress, falls and the finish on maps that mark them with volumes. */
  follow() {
    const { map } = this;
    for (const push of map.pushes) {
      const room = push.speed - dot(this.vel, push.dir);
      if (room > 0 && inside(push, this.pos)) this.vel = add(this.vel, push.dir, Math.min(room, push.rate ?? room));
    }
    if (map.ends.some((t) => inside(t, this.pos))) {
      this.finish();
      return;
    }
    if (this.pos[1] < -9000 || map.fails.some((t) => inside(t, this.pos))) {
      this.onEvent('fall');
      this.checkpoint();
      return;
    }
    const section = map.sectionAt(this.pos);
    if (section > this.stage) {
      this.stage = section;
      this.onEvent('stage', { stage: section, time: this.time });
    }
    this.riding = this.rampNormal ? this.riding + 1 : 0;
    const since = this.ticks - (this.saves.at(-1)?.ticks ?? -Infinity);
    if (this.riding >= SAVE_AFTER && since >= SAVE_EVERY && this.ticks - this.respawnedAt > 100 && this.speed > 300) {
      this.saves.push({ pos: this.pos, vel: this.vel, yaw: this.yaw, ticks: this.ticks });
      if (this.saves.length > 8) this.saves.shift();
    }
  }
}
