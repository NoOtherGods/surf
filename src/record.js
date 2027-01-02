// Records a whole run: every tick's input (enough to replay it exactly), the
// player's state ten times a second, and the raw thumb movement.
import { Game } from './game.js';

export const STATE_EVERY = 10; // ticks
const SLOW = 45; // ms; a picture that took longer is noted by itself
const AUTO = 3; // stored key when auto-strafe was deciding

const toBase64 = (typed) => {
  const bytes = new Uint8Array(typed.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
const bytesOf = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export class Recorder {
  run = null;

  start(game, info) {
    this.run = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`,
      info, yaw: game.yaw, turns: [], flags: [], states: [], thumb: [], events: [], frames: [], work: {},
    };
  }

  /** Call before game.tick with the same input. */
  tick({ dyaw, touching, keys }) {
    if (!this.run) return;
    this.run.turns.push(dyaw);
    this.run.flags.push((touching ? 1 : 0) | ((keys == null ? AUTO : keys + 1) << 1));
  }

  /** Call after game.tick. */
  after(game) {
    if (this.run && this.run.turns.length % STATE_EVERY === 0) this.run.states.push(...game.pos, ...game.vel, game.yaw);
  }

  event(name, value = null) {
    this.run?.events.push([this.run.turns.length, name, value]);
  }

  /** kind: 1 down, 0 move, -1 up. */
  thumb(kind, ms, x) {
    // Enough for some minutes. After that the turns alone tell the story.
    if (this.run?.thumb.length < 60000) this.run.thumb.push(kind, Math.round(ms), Math.round(x * 10) / 10);
  }

  /** ms: since the picture before. work: how much of it the game itself was busy, to tell its own pauses from the browser's. */
  frame(ms, work = 0) {
    if (!this.run) return;
    if (ms > SLOW) this.run.work[this.run.frames.length] = Math.round(work);
    this.run.frames.push(ms);
  }

  /** The run so far, ready to send. */
  pack(outcome) {
    const r = this.run;
    if (!r) return null;
    const long = r.turns.length > 60000;
    const frames = [...r.frames].sort((a, b) => a - b);
    const at = (q) => Math.round((frames[Math.floor((frames.length - 1) * q)] ?? 0) * 10) / 10;
    // Where in the run it was slow: the typical frame of every five seconds, and the longest single ones.
    const [each, late] = [[], []];
    let [t, part] = [0, []];
    r.frames.forEach((ms, i) => {
      t += ms;
      part.push(ms);
      if (ms > SLOW) late.push([Math.round(t / 100) / 10, Math.round(ms), r.work[i]]);
      if (t < (each.length + 1) * 5000 && i < r.frames.length - 1) return;
      each.push(Math.round(part.sort((a, b) => a - b)[part.length >> 1]));
      part = [];
    });
    late.sort((a, b) => b[1] - a[1]).splice(40);
    return {
      v: 1, id: r.id, outcome, ticks: r.turns.length, info: r.info, yaw: r.yaw,
      turns: toBase64(new Float32Array(r.turns)),
      flags: toBase64(new Uint8Array(r.flags)),
      // Of a long run, whole units do: it has to fit in one row of the database.
      states: toBase64(new Float32Array(long ? r.states.map((x, i) => (i % 7 === 6 ? Math.round(x * 64) / 64 : Math.round(x / 4) * 4)) : r.states)),
      thumb: long ? [] : r.thumb, events: r.events,
      frames: { count: frames.length, median: at(0.5), p95: at(0.95), worst: at(1), skipped: r.frames.filter((ms) => ms > 25).length, uneven: Math.round(r.frames.reduce((s, ms) => s + Math.abs(ms - at(0.5)), 0) / (frames.length || 1) * 10) / 10, each: each.slice(0, 400), late },
    };
  }

  stop(outcome) {
    const packed = this.pack(outcome);
    this.run = null;
    return packed;
  }
}

export function unpack(run) {
  return {
    ...run,
    turns: new Float32Array(bytesOf(run.turns).buffer),
    flags: bytesOf(run.flags),
    states: new Float32Array(bytesOf(run.states).buffer),
  };
}

/** Play a recorded run again. onTick(game, tickIndex) is called after each tick. */
export function replay(map, packed, onTick = () => {}) {
  const run = unpack(packed);
  const game = new Game(map);
  if (run.info?.begin) game.restart(run.info.begin);
  game.yaw = run.yaw;
  game.wantRescue = !!run.info?.rescue;
  game.launch();
  const resets = new Set(run.events.filter(([, name]) => name === 'reset').map(([tick]) => tick));
  for (let i = 0; i < run.ticks; i++) {
    if (resets.has(i)) game.checkpoint();
    const key = run.flags[i] >> 1;
    game.tick({ dyaw: run.turns[i], touching: !!(run.flags[i] & 1), keys: key === AUTO ? null : key - 1 });
    onTick(game, i);
  }
  return game;
}
