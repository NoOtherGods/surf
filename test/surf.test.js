import test from 'node:test';
import assert from 'node:assert/strict';
import { airTick, rightOf, dot } from '../src/physics.js';
import { buildMap } from '../src/map.js';
import { Game } from '../src/game.js';
import { AutoStrafe } from '../src/autostrafe.js';
import worker from '../worker/index.js';
import { Recorder, replay, unpack } from '../src/record.js';
import { AutoPitch, predictLanding } from '../src/camera.js';
import { Flick } from '../src/flick.js';
import { playRun } from './bot.js';

const map = buildMap();

test('air strafing gains speed at the right turn rate and not when overturning', () => {
  const run = (degPerSec) => {
    const p = { pos: [0, 0, 0], vel: [0, 0, -1000] };
    let yaw = 0;
    for (let i = 0; i < 100; i++) {
      yaw += (degPerSec * Math.PI) / 180 / 100;
      airTick([], p, yaw, -1);
    }
    return Math.hypot(p.vel[0], p.vel[2]);
  };
  assert.ok(run(90) > 1020);
  assert.ok(run(400) < 1000);
  const still = { pos: [0, 0, 0], vel: [0, 0, -1000] };
  for (let i = 0; i < 100; i++) airTick([], still, 0, 0);
  assert.equal(Math.hypot(still.vel[0], still.vel[2]), 1000);
});

test('auto-strafe holds into the ramp whichever way the thumb turns', () => {
  for (const ramp of map.ramps) {
    for (const dyaw of [-0.02, 0, 0.02]) {
      const auto = new AutoStrafe();
      const key = auto.update({ dyaw, touching: true, rampNormal: ramp.normal, vel: [0, 0, -900], yaw: ramp.yaw }, 0.01);
      assert.equal(key, ramp.side);
      assert.ok(dot(rightOf(ramp.yaw), ramp.normal) * key < 0);
    }
  }
});

test('lifting the thumb holds you on a ramp, and lets go in the air', () => {
  const game = new Game(map);
  game.launch();
  for (let i = 0; i < 200; i++) game.tick({ touching: true });
  assert.ok(game.rampNormal);
  for (let i = 0; i < 150; i++) {
    game.tick({ touching: false });
    assert.ok(game.rampNormal, `left the ramp after ${i} ticks`);
  }
  assert.equal(game.falls, 0);

  const auto = new AutoStrafe();
  const air = { rampNormal: null, vel: [0, 0, -900], yaw: 0 };
  for (let i = 0; i < 20; i++) auto.update({ ...air, dyaw: 0.01, touching: true }, 0.01);
  assert.equal(auto.key, -1);
  for (let i = 0; i < 20; i++) auto.update({ ...air, dyaw: 0, touching: false }, 0.01);
  assert.equal(auto.key, 0);
});

test('every ramp is steep enough to surf, and its respawn is rideable', () => {
  for (const ramp of map.ramps) {
    assert.ok(ramp.normal[1] < 0.7);
    const game = new Game(map);
    game.launch();
    game.stage = ramp.index;
    game.checkpoint();
    for (let i = 0; i < 100; i++) game.tick();
    assert.equal(game.falls, 1);
    assert.ok(game.speed > 450, `ramp ${ramp.index}: ${game.speed}`);
  }
});

test('a clean one-thumb run finishes in 12 to 45 seconds without falling', () => {
  const r = playRun(map);
  assert.ok(r.finished);
  assert.equal(r.falls, 0);
  assert.ok(r.time > 12 && r.time < 45, `${r.time}`);
});

test('riding a ramp never freezes: every tick covers the distance its speed says', () => {
  const { tick } = Game.prototype;
  let checked = 0;
  Game.prototype.tick = function (input) {
    const from = this.pos;
    const wasOnRamp = this.rampNormal;
    this.teleported = false;
    tick.call(this, input);
    if (!wasOnRamp || !this.rampNormal || this.teleported) return;
    const moved = Math.hypot(...this.pos.map((c, i) => c - from[i]));
    assert.ok(Math.abs(moved - Math.hypot(...this.vel) * 0.01) < 1, `moved ${moved}`);
    checked++;
  };
  try {
    playRun(map, { delay: 0.1, wobble: 0.03 });
  } finally {
    Game.prototype.tick = tick;
  }
  assert.ok(checked > 1000);
});

test('a run gets going quickly even without steering', () => {
  const game = new Game(map);
  game.launch();
  for (let i = 0; i < 300; i++) game.tick({ touching: true });
  assert.ok(game.speed > 1000, `${game.speed}`);
});

test('late, shaky thumbs still finish', () => {
  for (let seed = 1; seed <= 20; seed++) {
    assert.ok(playRun(map, { delay: 0.2, wobble: 0.1, seed: seed * 977 }).finished);
  }
});

test('falling returns to the current ramp without stopping the clock', () => {
  const game = new Game(map);
  game.launch();
  for (let i = 0; i < 160; i++) game.tick();
  assert.equal(game.stage, 0);
  const t = game.time;
  game.pos = [0, -9000, 0];
  game.rampNormal = null;
  game.tick();
  assert.equal(game.falls, 1);
  assert.ok(game.time > t);
  assert.ok(game.pos[1] > map.ramps[0].killY);
});

test('fast swipes turn further, slow drags stay 1:1', () => {
  const swipe = (pxPerSec, boost = 2.5, hz = 60) => {
    const flick = new Flick();
    flick.boost = boost;
    let out = 0;
    const steps = Math.round((200 / pxPerSec) * hz);
    for (let i = 0; i < steps; i++) out += flick.apply(200 / steps, 1 / hz);
    return out / 200;
  };
  assert.ok(Math.abs(swipe(200) - 1) < 1e-9);
  assert.ok(swipe(800) > 1.2 && swipe(800) < swipe(1500));
  assert.ok(swipe(2000) > 1.8 && swipe(2000) <= 2.5);
  assert.ok(Math.abs(swipe(2000, 1) - 1) < 1e-9);
  // 120 Hz screens should feel the same as 60 Hz ones.
  assert.ok(Math.abs(swipe(1500, 2.5, 120) - swipe(1500)) < 0.2);
});

test('landing on a ramp does not jolt the camera', () => {
  const { tick } = Game.prototype;
  const camera = new AutoPitch();
  const views = [];
  Game.prototype.tick = function (input) {
    tick.call(this, input);
    const flying = this.state === 'running' && !this.rampNormal;
    const land = flying ? predictLanding(map.brushes, this.pos, this.vel) : null;
    views.push({ pitch: camera.update({ state: this.state, pos: this.pos, vel: this.vel, land, flying }, 0.01), ramp: !!this.rampNormal });
  };
  try {
    playRun(map);
  } finally {
    Game.prototype.tick = tick;
  }
  const deg = (r) => (r * 180) / Math.PI;
  let landings = 0;
  for (let i = 1; i < views.length - 10; i++) {
    if (views[i - 1].ramp || !views[i].ramp) continue;
    landings++;
    const moved = Math.abs(deg(views[i + 10].pitch - views[i].pitch));
    assert.ok(moved < 1.5, `view moved ${moved} degrees in 0.1 s after landing`);
  }
  assert.ok(landings >= 5);
  for (let i = 1; i < views.length; i++) {
    assert.ok(Math.abs(deg(views[i].pitch - views[i - 1].pitch)) / 0.01 < 25);
  }
});

test('releasing upwards keeps the view up until the peak', () => {
  const ramp = map.ramps[1];
  const pos = ramp.at(ramp.len + 40);
  const camera = new AutoPitch();
  camera.pitch = 0;
  let vel = [ramp.axisDir[0] * 950, 480, ramp.axisDir[2] * 950];
  let p = pos;
  let last = camera.pitch;
  while (vel[1] > 0) {
    const land = predictLanding(map.brushes, p, vel);
    const pitch = camera.update({ state: 'running', pos: p, vel, land, flying: true }, 0.01);
    assert.ok(pitch >= last - 1e-9);
    last = pitch;
    p = p.map((c, i) => c + vel[i] * 0.01);
    vel = [vel[0], vel[1] - 8, vel[2]];
  }
  assert.ok(last > 0.08, `only looked up ${last}`);
});

test('a recorded run replays exactly, falls and manual resets included', () => {
  const recorder = new Recorder();
  let last = '';
  const game = new Game(map, (event) => {
    if (event === 'checkpoint' && last !== 'fall') recorder.event('reset');
    last = event;
  });
  game.launch();
  recorder.start(game, {});
  for (let i = 0; i < 2500 && game.state === 'running'; i++) {
    if (i === 400) game.checkpoint();
    const ramp = map.ramps[Math.max(0, game.stage)];
    // Turn away for a while so the player falls.
    const away = i > 600 && i < 900 ? ramp.side * 0.8 : 0;
    const move = { dyaw: Math.fround((ramp.yaw + away - game.yaw) * 0.05 + Math.sin(i / 20) * 0.002), touching: i % 100 < 80, keys: null };
    recorder.tick(move);
    game.tick(move);
    recorder.after(game);
  }
  const packed = JSON.parse(JSON.stringify(recorder.pack('quit')));
  assert.ok(game.falls >= 2);
  const again = replay(map, packed);
  assert.deepEqual(again.pos, game.pos);
  assert.equal(again.falls, game.falls);
  assert.equal(unpack(packed).states.length, Math.floor(packed.ticks / 10) * 7);
});

test('the site only stores runs sent with the code', async () => {
  const rows = [];
  const DB = { prepare: () => ({ bind: (...a) => ({ run: async () => rows.push(a) }) }) };
  const env = { TRACK_CODE: 'abc123', DB };
  const send = (body, code, method = 'POST', path = '/api/runs') =>
    worker.fetch(new Request('https://x' + path, { method, headers: code ? { 'x-track-code': code } : {}, body }), env);
  const good = JSON.stringify({ id: 'abcdefgh-1', ticks: 100, outcome: 'finished' });
  assert.equal((await send(good)).status, 401);
  assert.equal((await send(good, 'abc124')).status, 401);
  assert.equal((await send('{', 'abc123')).status, 400);
  assert.equal((await send('{"id":"x"}', 'abc123')).status, 400);
  assert.equal(rows.length, 0);
  assert.equal((await send(good, 'abc123')).status, 204);
  assert.equal(rows.length, 1);
  assert.equal((await send(undefined, 'abc123', 'GET')).status, 404);
  // No code configured means nobody gets in.
  const open = await worker.fetch(new Request('https://x/api/track', { headers: { 'x-track-code': '' } }), { DB });
  assert.equal(open.status, 401);
});
