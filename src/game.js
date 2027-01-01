import { TICK, FRICTION, WALKABLE, WISH_SPEED, airTick, forwardOf, dot, add } from './physics.js';
import { inside } from './bsp.js';
import { AutoStrafe } from './autostrafe.js';

export const RUN_SPEED = 600;
export const JUMP_SPEED = 220;
export const HOP_SPEED = Math.sqrt(2 * 800 * 57); // 301.99, a jump in Counter-Strike
const WALK_ACCEL = 5;
// The optional rescue: what counts as a crash, and when to step in.
const CRASH_LOSS = 0.4; // share of speed lost to impacts
const CRASH_WINDOW = 30; // ticks those impacts may be spread over
const CRASH_WAIT = 80; // ticks to recover by yourself
const STALL_SPEED = 250;
const STALL_WAIT = 100;
// Wedged at the bottom of a tunnel there is no ground to hit and no way out.
const WEDGED_WAIT = 200; // ticks
const WEDGED_REACH = 120; // units, within which a player counts as not moving
const SAVE_AFTER = 25; // ticks on a ramp before it is worth respawning on
const SAVE_EVERY = 300; // ticks
export const GHOST_EVERY = 5; // ticks between ghost samples

/** Is a bar of a turning gate in the way of someone who passes it here at this time? */
export function barAt({ p, yaw, r, wide, bars, period, room = 34 }, pos, time) {
  const x = (pos[0] - p[0]) * Math.cos(yaw) - (pos[2] - p[2]) * Math.sin(yaw);
  const y = pos[1] - p[1];
  const far = Math.hypot(x, y);
  if (far > r + room) return false;
  const turn = (time * 2 * Math.PI) / period;
  for (let k = 0; k < bars; k++) {
    const a = turn + (k * 2 * Math.PI) / bars;
    const along = x * Math.cos(a) + y * Math.sin(a);
    if (along > -wide / 2 && Math.abs(y * Math.cos(a) - x * Math.sin(a)) < wide / 2 + room) return true;
  }
  return false;
}

/** One player, one map, fixed ticks. Emits events through onEvent(name, data). */
export class Game {
  constructor(map, onEvent = () => {}) {
    this.wantRescue = false; // the player's setting
    this.map = map;
    this.onEvent = () => {};
    this.auto = new AutoStrafe();
    this.restart();
    this.onEvent = onEvent;
  }

  setMap(map, begin = null) {
    this.map = map;
    this.restart(begin);
  }

  /**
   * begin: on a map with checkpoints, { mark } to start at one, with ticks,
   * falls and top to go on with a run from before.
   */
  restart(begin = null) {
    const from = begin && this.map.marks?.[begin.mark];
    this.begin = from ? begin : null;
    this.state = 'ready'; // ready | running | finished
    this.pos = [...(from?.pos ?? this.map.start.pos)];
    this.vel = [0, 0, 0];
    this.yaw = from?.yaw ?? this.map.start.yaw;
    this.ticks = (from && begin.ticks) || 0;
    this.falls = (from && begin.falls) || 0;
    this.mark = from ? begin.mark : 0; // last checkpoint reached
    this.stage = from ? from.stage - 1 : -1; // last ramp reached
    this.entrySpeed = 0;
    this.rampNormal = null;
    this.key = 0;
    this.gain = 0;
    this.track = [];
    this.top = (from && begin.top) || 0; // best speed so far
    this.flight = 0; // ticks since touching anything
    this.wind = null; // the wind the player is flying through
    this.moving = false;
    this.hopping = false; // bouncing over blocks, until the next ramp
    this.ways = { ...(from && begin.ways) }; // piece: the way last taken through it, where there are several
    this.saves = []; // recent good moments, on maps without fixed respawns
    this.riding = 0;
    this.lost = false; // fallen below the course, but not down yet
    this.lostAt = 0;
    this.still = null; // where and since when the player has not got away from
    this.retries = 0;
    this.respawnedAt = -Infinity;
    this.crash = null;
    this.slow = 0;
    this.teleported = true;
    this.auto.reset();
    this.onEvent('restart');
  }

  /** The levels have no speed limit: then this is Infinity. */
  get cap() {
    return this.map.cap;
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
    if (this.begin) this.vel = [...this.map.marks[this.mark].vel];
    this.state = 'running';
    this.rescue = this.wantRescue; // fixed for the run, so recordings replay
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
   * each time, since some gaps need speed, and every second time further back,
   * by more and more.
   */
  loadSave() {
    const part = this.map.marks?.[this.mark];
    if (part) {
      // Where there are checkpoints, a fall costs the whole part.
      const { pos, vel, yaw, stage } = part;
      Object.assign(this, { pos: [...pos], vel: [...vel], yaw, stage: stage - 1, respawnedAt: this.ticks, riding: 0, hopping: false });
      this.respawned();
      return;
    }
    if (this.map.rooms) {
      this.enter(Math.max(0, this.stage));
      this.respawned();
      return;
    }
    const since = (this.lost ? this.lostAt : this.ticks) - this.respawnedAt;
    this.retries = since < 1200 ? this.retries + 1 : 0;
    if (this.retries % 2 === 1) for (let n = 1 + (this.retries >> 2); n > 0 && this.saves.length > 1; n--) this.saves.pop();
    const save = this.saves.at(-1);
    if (!save) {
      this.restart();
      return;
    }
    // Never slower than the ramp was made for, or the next gap could not be crossed.
    const pace = this.map.pieces?.[this.map.nearest?.(save.pos)?.piece]?.pace ?? 0;
    const least = Math.min(this.map.cap ? 3000 : 6000, Math.max(this.map.respawnSpeed ?? 0, pace) + 350 * this.retries);
    const boost = Math.max(1, least / Math.hypot(...save.vel));
    this.pos = [...save.pos];
    this.vel = save.vel.map((c, i) => (save.hop && i === 1 ? c : c * boost));
    this.yaw = save.yaw;
    this.respawnedAt = this.ticks;
    this.riding = 0;
    this.hopping = !!save.hop;
    this.respawned();
  }

  /** To the start of a room, with the same run-up and jump as at the start of a map. */
  enter(n) {
    const { pos, yaw } = this.map.rooms[n];
    const vel = forwardOf(yaw).map((c) => c * (this.map.run ?? RUN_SPEED));
    vel[1] = JUMP_SPEED;
    Object.assign(this, { pos: [...pos], vel, yaw, stage: n, rampNormal: null, teleported: true });
  }

  respawned() {
    this.lost = false;
    this.still = null;
    this.crash = null;
    this.slow = 0;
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
    const wasFast = Math.hypot(...this.vel);
    const contacts = this.move();
    const block = contacts.some((c) => c.brush.kind === 'hop' && c.normal[1] >= WALKABLE);
    const onGround = !block && contacts.find((c) => c.normal[1] >= WALKABLE);
    const wall = contacts.find((c) => c.normal[1] < WALKABLE && c.normal[1] > 0.05);

    const wasOnRamp = this.rampNormal;
    this.rampNormal = wall ? wall.normal : null;
    if (wall) this.hopping = false;
    if (wall && !wasOnRamp) {
      this.landed = { flight: this.flight * TICK, lost: wasFast - Math.hypot(...this.vel) };
      this.onEvent('ramp', wall.brush);
    }
    this.flight = contacts.length ? 0 : this.flight + 1;
    const way = contacts.find((c) => c.brush.way)?.brush.way;
    if (way) this.ways[way.piece] = way;
    if (this.state === 'running') this.top = Math.max(this.top, this.speed);
    const airborne = contacts.length === 0;
    this.gain += ((airborne ? (this.speed - before) / TICK : 0) - this.gain) * 0.08;

    if (block) {
      // Blocks jump for you, in the tick they are touched, so nothing slows down.
      this.vel = [this.vel[0], HOP_SPEED, this.vel[2]];
      this.hopping = true;
      this.crash = null;
      this.onEvent('hop');
    }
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
    // Asked every tick: no moment after a crash is worth going back to.
    const stuck = this.isStuck(wasFast);
    if (this.rescue && stuck) {
      this.onEvent('rescue');
      this.checkpoint();
      return;
    }
    if (this.isWedged()) {
      this.fall();
      return;
    }
    if (!this.map.ramps) {
      this.follow(block, contacts);
      return;
    }

    // Only the sea ends a fall. Until then any ramp in reach may still be caught,
    // but not one that a fall would skip others to get to.
    const { ramps } = this.map;
    if (this.pos[1] < (this.stage < 0 ? ramps[0].bottomStart - 250 : ramps[this.stage].killY)) this.lose();
    const hit = contacts.find((c) => c.brush.kind === 'ramp');
    const reached = hit ? hit.brush.index : onGround?.brush.kind === 'finish' ? ramps.length : null;
    if (this.pos[1] < this.map.sea || (this.lost && reached > this.stage + 1)) {
      this.fall();
      return;
    }
    if (reached != null) this.lost = false;
    if (hit && hit.brush.index > this.stage) {
      this.stage = hit.brush.index;
      this.entrySpeed = this.speed;
      this.onEvent('stage', { stage: this.stage, time: this.time });
    }
    if (onGround?.brush.kind === 'finish') {
      this.finish();
    }
  }

  /** Below the course now. How long the way down is should not matter to loadSave. */
  lose() {
    if (!this.lost) this.lostAt = this.ticks;
    this.lost = true;
  }

  fall() {
    this.onEvent('fall');
    this.checkpoint();
  }

  /** One tick of physics. A moving ramp is ridden in its own frame, where it stands still. */
  move() {
    const mover = this.state === 'running' ? this.map.moverAt?.(this.pos) : null;
    this.moving = !!mover;
    // Only someone in the air is carried off.
    this.wind = (this.state === 'running' && this.flight > 0 && this.map.windAt?.(this.pos)) || null;
    if (this.wind) this.vel = add(this.vel, this.wind, TICK);
    if (!mover) {
      const before = this.pos;
      const contacts = airTick(this.map.brushes, this, this.yaw, this.key);
      if (this.map.spinners?.length) this.meetSpinner(before);
      return contacts;
    }
    const from = mover.shift(this.ticks - 1);
    const to = mover.shift(this.ticks);
    const drift = add(to, from, -1).map((c) => c / TICK);
    this.pos = add(this.pos, from, -1);
    this.vel = add(this.vel, drift, -1);
    const contacts = airTick(mover.brushes, this, this.yaw, this.key);
    this.pos = add(this.pos, to);
    this.vel = add(this.vel, drift);
    return contacts;
  }

  /** Bars that turn in mid-air stop whoever flies into one, and let them fall. */
  meetSpinner(before) {
    for (const s of this.map.spinners) {
      const f = forwardOf(s.yaw);
      const [z0, z1] = [before, this.pos].map((p) => dot(add(p, s.p, -1), f));
      if (z0 > 0 || z1 <= 0) continue;
      if (!barAt(s, this.pos, this.ticks * TICK)) continue;
      this.pos = add(before, f, Math.min(0, -2 - z0));
      this.vel = add(this.vel, f, -1.2 * dot(this.vel, f));
      this.onEvent('bar');
    }
  }

  /** Has the player come to a dead stop? Converted maps have places to stand. */
  isWedged() {
    if (!this.map.ramps && !this.map.tooLow) return false;
    if (!this.still || Math.hypot(...add(this.pos, this.still.pos, -1)) > WEDGED_REACH) this.still = { pos: this.pos, ticks: this.ticks };
    return this.ticks - this.still.ticks >= WEDGED_WAIT;
  }

  /** Has the player crashed or run out of speed, with a ramp to go back to? */
  isStuck(before) {
    if (this.map.ramps ? this.stage < 0 : !this.saves.length && !this.map.marks) return false;
    const now = Math.hypot(...this.vel);
    this.slow = now < STALL_SPEED ? this.slow + 1 : 0;
    if (this.slow >= STALL_WAIT) return true;

    // An impact takes more in one tick than climbing or friction can.
    if (before - now > 40) {
      if (!this.crash || (!this.crash.bad && this.ticks - this.crash.at > CRASH_WINDOW)) this.crash = { at: this.ticks, speed: before };
      if (now < this.crash.speed * (1 - CRASH_LOSS)) this.crash.bad = true;
    }
    if (!this.crash) return false;
    const waited = this.ticks - this.crash.at;
    if (!this.crash.bad ? waited > CRASH_WINDOW : now > this.crash.speed * 0.75) this.crash = null;
    return !!this.crash?.bad && waited >= CRASH_WAIT;
  }

  finish() {
    this.state = 'finished';
    this.track.push(...this.pos.map(Math.round));
    this.onEvent('finish', { time: this.time, falls: this.falls, top: this.top });
  }

  /** Progress, falls and the finish on maps that mark them with volumes. */
  follow(hopped = false, contacts = []) {
    const { map } = this;
    for (const push of map.pushes) {
      if (push.most) {
        // An airlock: a soft brake that never turns anyone.
        if (this.speed > push.most && inside(push, this.pos)) {
          const k = Math.max(push.most / this.speed, 0.92);
          this.vel = [this.vel[0] * k, this.vel[1], this.vel[2] * k];
        }
        continue;
      }
      const room = push.speed - dot(this.vel, push.dir);
      if (room > 0 && inside(push, this.pos)) this.vel = add(this.vel, push.dir, Math.min(room, push.rate ?? room));
    }
    if (map.tooLow?.(this.pos)) this.lose();
    if ((!this.lost || this.stage >= map.sections - 1) && map.ends.some((t) => inside(t, this.pos))) {
      this.finish();
      return;
    }
    // Only the ground ends a fall. Until then any ramp in reach may still be
    // caught, but not one that a fall would skip others to get to.
    const down = map.tooLow ? contacts.some((c) => c.brush.kind === 'floor') || map.underground(this.pos) : this.pos[1] < (map.bottom ?? -9000);
    const caught = this.lost && (hopped || this.rampNormal);
    if (down || (caught && map.reached(this.pos) > this.stage + 1) || map.fails.some((t) => inside(t, this.pos))) {
      this.fall();
      return;
    }
    if (caught) this.lost = false;
    if (this.lost) return;
    const door = map.doors?.find((t) => t.to > this.stage && inside(t, this.pos));
    if (door) {
      this.enter(door.to);
      this.auto.reset();
      this.onEvent('stage', { stage: door.to, time: this.time });
      return;
    }
    const section = map.sectionAt(this.pos);
    if (section > this.stage) {
      this.stage = section;
      this.onEvent('stage', { stage: section, time: this.time });
    }
    // A part counts as reached once its first ramp has been touched.
    const next = map.marks?.[this.mark + 1];
    if (next && this.stage >= next.stage && (this.rampNormal || hopped)) {
      this.mark++;
      this.onEvent('mark', this.mark);
    }
    this.riding = this.rampNormal ? this.riding + 1 : 0;
    const since = this.ticks - (this.saves.at(-1)?.ticks ?? -Infinity);
    if ((this.riding >= SAVE_AFTER || hopped) && !this.moving && !this.crash && since >= SAVE_EVERY && this.ticks - this.respawnedAt > 100 && this.speed > 300) {
      this.saves.push({ pos: this.pos, vel: this.vel, yaw: this.yaw, ticks: this.ticks, hop: hopped });
      if (this.saves.length > 8) this.saves.shift();
    }
  }
}
