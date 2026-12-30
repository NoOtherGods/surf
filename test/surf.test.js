import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK, airTick, rightOf, dot, trace, makeBrush, add } from '../src/physics.js';
import { buildMap } from '../src/map.js';
import { Game, HOP_SPEED } from '../src/game.js';
import { buildHalls } from '../src/halls.js';
import { AutoStrafe } from '../src/autostrafe.js';
import worker, { judge } from '../worker/index.js';
import { tidyName } from '../worker/names.js';
import { boardOf } from '../src/boards.js';
import { squeeze } from '../src/upload.js';
import { packTrack, unpackTrack } from '../src/ghost.js';
import { d1 } from './d1.js';
import { Recorder, replay, unpack } from '../src/record.js';
import { AutoPitch, predictLanding } from '../src/camera.js';
import { Flick } from '../src/flick.js';
import { HUMAN, LINES, playRun, playHalls, ride } from '../src/bot.js';
import { buildLevel } from '../src/levels.js';
import { readMap, unpackMap } from '../src/bsp.js';
import { gzipSync } from 'node:zlib';
import { Route, routeFor, routes } from '../src/route.js';
import { Hands } from '../src/hands.js';
import { putOn, read } from '../src/looks/hand.js';
import { PLAIN } from '../src/plain.js';
import { KINDS, PATTERNS, isGem, live, patternOf, pulse } from '../src/alive.js';
import { PRICE, add as gain, chances, dressed, found, piles, spare, trade, upgrade } from '../src/inventory.js';
import { ITEMS, MODELS, START, TIERS, earnedBefore, itemOf, openCase, patterned, reel } from '../src/unlocks.js';
import { Music, leadIn, openness, trackOf } from '../src/music.js';
import { DELAY, LAST, RATE, SPARE, TRACKS } from '../src/tracks.js';
import { baked } from '../src/baked.js';
import { LEVELS } from '../src/levels.js';
import { addRun, goalsOf, medal, nextLevel, nextMedal, openLevels, rebuilt, rules, starsBefore, starsOf } from '../src/campaign.js';

const map = buildMap();

rules.allOpen = false; // these tests are about the order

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

/** A run by the bot, recorded the way the game does it. */
function recorded(id, choice = 0, options = {}) {
  const map = buildLevel(id);
  const recorder = new Recorder();
  let packed = null;
  const game = new Game(map, (event, data) => {
    if (event === 'launch') recorder.start(game, { map: id, board: boardOf(id), mode: 'one', rescue: false });
    else if (event === 'finish') {
      recorder.event('finish', data);
      packed = recorder.stop('finished');
    } else if (event === 'fall') recorder.event('fall');
  });
  const inputs = [];
  const { tick } = Game.prototype;
  Game.prototype.tick = function (input) {
    input = { ...input, dyaw: Math.fround(input.dyaw) };
    inputs.push(input);
    tick.call(this, input);
  };
  playHalls(map, { seed: choice + 1, ...options });
  Game.prototype.tick = tick;
  game.launch();
  for (const input of inputs) {
    if (game.state !== 'running') break;
    recorder.tick(input);
    game.tick(input);
    recorder.after(game);
  }
  return packed;
}

const PLAYERS = ['a', 'b', 'c'].map((c) => 'p' + c.repeat(24));
const site = (env = { TRACK_CODE: 'abc123', DB: d1() }) => ({
  env,
  call: (method, path, { player, code, body } = {}) =>
    worker.fetch(new Request('https://x' + path, { method, body, headers: { 'cf-connecting-ip': '1.2.3.4', ...(player && { 'x-player': player }), ...(code && { 'x-track-code': code }) } }), env),
});

test('everyone can send runs, and finished ones are ranked', async () => {
  const { env, call } = site();
  const [ann, bo, cy] = PLAYERS;
  const run = recorded('w3-1');
  // The record check in scripts/runs.mjs relies on this.
  const again = replay(buildLevel('w3-1'), run);
  assert.deepEqual([again.state, again.time], ['finished', run.events.at(-1)[2].time]);
  const send = async (player, change = {}) => call('POST', '/api/runs', { player, body: await squeeze(JSON.stringify({ ...run, id: `run-of-${player}-${Math.random()}`.replace('.', ''), ...change })) });
  const first = await send(ann);
  assert.equal(first.status, 200);
  assert.equal((await first.json()).rank, 1);
  // Somebody faster at the top, by a run that is otherwise the same.
  const finish = run.events.at(-1);
  assert.equal((await (await send(bo)).json()).of, 2);
  await call('PUT', '/api/player', { player: ann, body: '  Ann <b>  ' });
  const view = async (query, player) => (await call('GET', `/api/board?${query}`, { player })).json();
  const board = await view(`board=${boardOf('w3-1')}&kind=time`, ann);
  assert.equal(board.of, 2);
  assert.equal(board.name, 'Ann b');
  assert.deepEqual([board.me.rank, board.me.name, board.me.value], [1, 'Ann b', finish[2].time]);
  assert.ok(!JSON.stringify(board).includes(ann) && !JSON.stringify(board).includes(bo), 'ids stay secret');
  const all = await view('board=all&kind=top', cy);
  assert.equal(all.me, null);
  assert.ok(Math.abs(all.rows[0].value - finish[2].top) < 1);
  // Runs that don't hang together are kept, but not ranked.
  const early = { ...finish[2], time: 31 };
  assert.equal((await send(cy, { events: [...run.events.slice(0, -1), [finish[0], 'finish', early]] })).status, 204);
  assert.equal((await send(cy, { outcome: 'quit' })).status, 204);
  assert.equal((await send(cy, { states: run.states.slice(0, 400) })).status, 204);
  const states = unpack(run).states.map((x, i) => (i % 7 === 2 && i > 700 && i % 70 < 35 ? x + 900 : x));
  assert.equal((await send(cy, { states: Buffer.from(states.buffer).toString('base64') })).status, 204);
  assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM runs').get().n, 6);
  assert.equal((await view(`board=${boardOf('w3-1')}&kind=time`, cy)).of, 2);
  // Hidden players disappear, and anyone can take their own data back.
  env.DB.db.exec(`UPDATE players SET hidden = 1 WHERE id = '${bo}'`);
  assert.equal((await view('board=all&kind=top', cy)).of, 1);
  assert.equal((await call('DELETE', '/api/player', { player: ann })).status, 204);
  assert.equal((await view('board=all&kind=top', cy)).of, 0);
  assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM runs WHERE player = ?').get(ann).n, 0);
});

test('a run that finishes on the very tick of a sample is ranked too', () => {
  const states = (n) => Buffer.from(new Float32Array(n * 7).buffer).toString('base64');
  const run = (ticks, samples) => ({
    outcome: 'finished', ticks, info: { board: 'sunset' }, events: [[ticks, 'finish', { time: ticks / 100, top: 900 }]],
    states: states(samples), flags: Buffer.alloc(ticks).toString('base64'), turns: Buffer.alloc(ticks * 4).toString('base64'),
  });
  assert.ok(judge(run(2000, 199)) && judge(run(2000, 200)) && judge(run(2003, 200)));
  assert.ok(!judge(run(2003, 199)) && !judge(run(2000, 198)));
});

test('a run through a whole map can be sent and ranked', async () => {
  const { call } = site();
  const run = recorded('neo-map', 0, { ...LINES.find((line) => ride(buildLevel('neo-map'), line, 450).clean), limit: 450 });
  // A thumb that never rests, on a fast screen.
  run.thumb = Array.from({ length: 60000 }, (_, i) => (i % 3 ? Math.round(i * 7.3 * 10) / 10 : 0));
  const sent = await call('POST', '/api/runs', { player: PLAYERS[0], body: await squeeze(JSON.stringify(run)) });
  assert.equal(sent.status, 200);
  assert.equal((await sent.json()).rank, 1);
});

test('the bigger files of the worlds come out of the database whole', async () => {
  const { env, call } = site();
  const add = env.DB.db.prepare('INSERT INTO assets VALUES (?, ?, ?, ?)');
  const text = shape.toString('base64');
  for (const n of [1, 0]) add.run('/src/looks/hand.bin', n, 'x', text.slice(n * 700000, (n + 1) * 700000));
  const r = await call('GET', '/src/looks/hand.bin');
  assert.equal(r.status, 200);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), shape);
  assert.equal((await call('GET', '/src/looks/tex/none.webp')).status, 404);
});

test('a saved ghost follows the run it came from', () => {
  const track = Array.from({ length: 900 }, (_, i) => Math.round(Math.sin(i / 50) * 9000 - i * (i % 3 === 1 ? 4 : 9)));
  const packed = packTrack(track);
  const { track: back, every } = unpackTrack(packed);
  assert.equal(every, 0.1);
  for (let i = 0; i < back.length / 3; i++) assert.deepEqual(back.slice(i * 3, i * 3 + 3), track.slice(i * 6, i * 6 + 3));
  assert.ok(packed.length < JSON.stringify(track).length / 2);
  assert.deepEqual(unpackTrack(track), { track, every: 0.05 }); // from before
});

test('the site turns away what it should not store', async () => {
  const { env, call } = site();
  const [player] = PLAYERS;
  const good = (map, board) => JSON.stringify({ id: 'abcdefgh-1', ticks: 100, outcome: 'quit', info: { map, board } });
  const send = (body, who) => call('POST', '/api/runs', { body, ...who }).then((r) => r.status);
  assert.equal(await send(good('sunset', 'sunset'), {}), 401);
  assert.equal(await send(good('sunset', 'sunset'), { player: 'me' }), 401);
  assert.equal(await send('{', { player }), 400);
  assert.equal(await send('gz:AAAA', { player }), 400);
  assert.equal(await send('{"id":"x"}', { player }), 400);
  assert.equal(await send('x'.repeat(1_900_001), { player }), 413);
  // surf_utopia needs the code.
  assert.equal(await send(good('utopia', 'utopia'), { player }), 400);
  assert.equal(await send(good('utopia', 'utopia'), { player, code: 'abc124' }), 400);
  assert.equal(await send(good('utopia', 'utopia'), { player, code: 'abc123' }), 204);
  // Nobody can overwrite another player's run.
  assert.equal(await send(good('sunset', 'sunset').replace('100', '900'), { player: PLAYERS[1] }), 204);
  assert.equal(env.DB.db.prepare('SELECT ticks FROM runs').get().ticks, 100);
  for (const q of ['board=nope&kind=time', 'board=all&kind=time', 'board=sunset&kind=name']) assert.equal((await call('GET', `/api/board?${q}`)).status, 400);
  // The code itself, and a site without one.
  assert.equal((await call('GET', '/api/track', { code: 'abc123' })).status, 204);
  assert.equal((await call('GET', '/api/track', { code: 'abc124' })).status, 401);
  const closed = site({ DB: d1() });
  assert.equal((await closed.call('GET', '/api/track', { code: '' })).status, 401);
  // One connection can only send so much in a day.
  env.DB.db.exec('UPDATE limits SET n = 600');
  assert.equal(await send(good('sunset', 'sunset'), { player }), 429);
});

test('leaderboard names are tidied, and rude ones refused', () => {
  assert.equal(tidyName('  Zoë   K. '), 'Zoë K');
  assert.equal(tidyName('a'.repeat(40)), 'a'.repeat(16));
  assert.equal(tidyName('<script>'), 'script');
  for (const bad of ['', 'x', '!!!', 'F u c k', 'N1gg3r', 'sh1t', null, 5]) assert.equal(tidyName(bad), null, String(bad));
  for (const fine of ['Kensington', 'Peacock', 'Spicy', 'Nigel', 'Surfer 1234', 'Grape']) assert.ok(tidyName(fine), fine);
});

// A made-up converted map: a floor of boxes, and a trigger volume.
function fakeMap() {
  const box = (lo, hi) => [0, 1, 2].flatMap((a) => [1, -1].map((s) => {
    const n = [0, 0, 0];
    n[a] = s;
    return [...n, s > 0 ? hi[a] : -lo[a]];
  }));
  const solids = [];
  for (let x = -10; x < 10; x++) for (let z = -10; z < 10; z++) solids.push(box([x * 100, -20, z * 100], [x * 100 + 100, x % 3, z * 100 + 100]));
  const planes = [...solids, box([-50, 0, -900], [50, 50, -800])].flat();
  const parts = {
    planes: new Float32Array(planes.flat()),
    counts: new Uint8Array(solids.length).fill(6),
    sides: new Uint32Array(solids.length * 6).map((_, i) => i),
  };
  const blobs = [];
  const table = {};
  let at = 0;
  for (const [name, a] of Object.entries(parts)) {
    const b = Buffer.concat([Buffer.from(a.buffer), Buffer.alloc(-a.byteLength & 3)]);
    table[name] = [at, a.length];
    at += b.length;
    blobs.push(b);
  }
  const first = solids.length * 6;
  let head = JSON.stringify({ version: 1, parts: table, meshes: [], spots: [], triggers: [{ class: 'trigger_teleport', planes: [0, 1, 2, 3, 4, 5].map((i) => first + i) }] });
  head = head.padEnd(Math.ceil(head.length / 4) * 4);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return { file: Buffer.concat([Buffer.from('SURF'), size, Buffer.from(head), ...blobs]), solids };
}
const bare = { pushes: [], fails: [], ends: [], sections: 1, sectionAt: () => -1 };

test('a converted map collides the same with and without the lookup tree', async () => {
  const loaded = readMap(await unpackMap(gzipSync(fakeMap().file).toString('base64')));
  const all = loaded.brushes.brushes;
  let hits = 0;
  for (let i = 0; i < 400; i++) {
    const r = (k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
    const a = [r(1) * 1800 - 900, 5 + r(2) * 60, r(3) * 1800 - 900];
    const b = [a[0] + r(4) * 80 - 40, a[1] - r(5) * 80, a[2] + r(6) * 80 - 40];
    const fast = trace(loaded.brushes, a, b);
    const slow = trace(all, a, b);
    assert.equal(fast.fraction, slow.fraction);
    if (slow.fraction < 1) hits++;
  }
  assert.ok(hits > 50 && hits < 400);
});

test('on a converted map a held thumb walks, and volumes end the run', () => {
  const file = fakeMap().file;
  const { brushes, triggers } = readMap(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  const play = (volumes, touching) => {
    const events = [];
    const game = new Game({ ...bare, id: 'x', brushes, start: { pos: [0, 5, 0], yaw: 0 }, run: 100, ...volumes }, (e) => events.push(e));
    game.launch();
    for (let i = 0; i < 700 && game.state === 'running'; i++) game.tick({ touching });
    return { game, events };
  };
  assert.equal(play({ ends: triggers }, true).game.state, 'finished');
  assert.equal(play({ ends: triggers }, false).game.state, 'running');
  assert.ok(play({ fails: triggers }, true).events.includes('fall'));
});

test('falling again and again comes back faster, from further back', () => {
  const game = new Game({ ...bare, id: 'x', brushes: [], start: { pos: [0, 0, 0], yaw: 0 }, respawnSpeed: 1000 });
  game.launch();
  game.saves = [1, 2, 3].map((x) => ({ pos: [x, 0, 0], vel: [0, 0, -500], yaw: 0, ticks: 0 }));
  const seen = [0, 1, 2, 3].map(() => {
    game.checkpoint();
    return [game.pos[0], Math.round(game.speed)];
  });
  assert.deepEqual(seen, [[3, 1000], [2, 1350], [2, 1700], [1, 2050]]);
});

test('the converted map is only served to devices with the code', async () => {
  const env = {
    TRACK_CODE: 'secret',
    DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [{ part: 'ab' }, { part: 'cd' }] }) }) }) },
  };
  const get = (headers) => worker.fetch(new Request('https://x/api/maps/utopia', { headers }), env);
  assert.equal((await get({})).status, 401);
  assert.equal((await get({ 'x-track-code': 'wrong!' })).status, 401);
  assert.equal(await (await get({ 'x-track-code': 'secret' })).text(), 'abcd');
  assert.equal((await worker.fetch(new Request('https://x/api/maps/kitsune', { headers: {} }), env)).status, 401);
});

test('a map of rooms: a door leads on, and a fall goes back to the start of that room', () => {
  const box = (lo, hi) => ({ planes: [0, 1, 2].flatMap((a) => [1, -1].map((s) => ({ n: [0, 1, 2].map((i) => (i === a ? s : 0)), d: s > 0 ? hi[a] : -lo[a] }))) });
  const map = {
    id: 'rooms', start: { pos: [0, 0, 0], yaw: 0 }, run: 800, bottom: -20000, brushes: [], pushes: [], sections: 2, sectionAt: () => -1,
    rooms: [{ pos: [0, 0, 0], yaw: 0 }, { pos: [5000, -9500, 0], yaw: Math.PI / 2 }],
    doors: [{ ...box([-200, -900, -1200], [200, 900, -1100]), to: 1 }],
    fails: [box([4000, -9900, -9000], [6000, -9800, 9000]), box([-9000, -9900, -9000], [4000, -9800, 9000])],
    ends: [box([3000, -9700, -900], [3900, -9300, 900])],
  };
  const seen = [];
  const game = new Game(map, (e) => seen.push(e));
  game.launch();
  for (let i = 0; i < 200 && game.stage < 1; i++) game.tick();
  assert.equal(game.stage, 1);
  assert.equal(game.falls, 0);
  assert.deepEqual(game.pos, [5000, -9500, 0]);
  assert.ok(game.vel[0] < -790, 'off in the direction of the new room');
  game.pos = [5500, -9790, 0];
  game.vel = [0, -900, 0];
  game.tick();
  game.tick();
  assert.equal(game.falls, 1);
  assert.equal(game.stage, 1);
  game.pos = [3500, -9500, 0];
  game.tick();
  assert.equal(game.state, 'finished');
});

test('the body does not hit what the camera has clearly passed', () => {
  // A block whose top is 45 below the eye, and one 12 to the side of it.
  const block = (lo, hi) => {
    const verts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, 1, 2].map((a) => ((i >> a) & 1 ? hi[a] : lo[a])));
    return makeBrush(verts, [[0, 1, 2], [4, 5, 6], [0, 1, 4], [2, 3, 6], [0, 2, 4], [1, 3, 5]]);
  };
  const eye = 40;
  const pass = (brush) => trace([brush], [0, 0, 100], [0, 0, -100]).fraction;
  assert.equal(pass(block([-50, -100, -10], [50, eye - 45, 10])), 1);
  assert.equal(pass(block([12, -100, -10], [50, 100, 10])), 1);
  assert.ok(pass(block([-50, -100, -10], [50, eye - 30, 10])) < 1);
});

// Fly off ramp 1 and into a wall put in the way.
function crashRun(wantRescue) {
  const ramp = map.ramps[0];
  const course = buildMap();
  const at = add(ramp.at(ramp.len * 0.6), [0, 60, 0]);
  const wall = { kind: 'world', planes: [{ n: [0, 0, 1], d: at[2] - 300 }, { n: [0, 0, -1], d: 340 - at[2] }] };
  course.brushes.push(wall);
  const events = [];
  const game = new Game(course, (e) => events.push([e, game?.ticks]));
  game.wantRescue = wantRescue;
  game.launch();
  game.stage = 0;
  game.pos = at;
  game.vel = [0, 0, -1500];
  for (let i = 0; i < 105; i++) game.tick({ touching: true });
  return { game, events };
}

test('a crash is rescued within a second, but only when asked for', () => {
  const on = crashRun(true);
  const hit = on.events.find(([e]) => e === 'rescue');
  assert.ok(hit && hit[1] <= 105, 'rescued');
  assert.equal(on.game.falls, 1);
  assert.ok(on.game.speed >= 500);
  assert.ok(!crashRun(false).events.some(([e]) => e === 'rescue'));
});

test('stalling is rescued, and the recording says rescue was on', () => {
  const course = { ...bare, id: 'x', brushes: [], respawnSpeed: 0, start: { pos: [0, 0, 0], yaw: 0 } };
  const recorder = new Recorder();
  let rescues = 0;
  const game = new Game(course, (e) => {
    if (e === 'launch') recorder.start(game, { rescue: game.rescue });
    if (e === 'rescue') rescues++;
  });
  game.wantRescue = true;
  game.launch();
  const save = { pos: [5, 0, 0], vel: [0, 0, -100], yaw: 0, ticks: 0 };
  game.saves = [save];
  for (let i = 0; i < 150; i++) {
    if (game.falls === 0) game.vel = [0, 0, 0]; // held still in the air
    const move = { dyaw: 0.001, touching: true, keys: null };
    recorder.tick(move);
    game.tick(move);
    recorder.after(game);
  }
  assert.equal(rescues, 1);
  assert.equal(unpack(recorder.stop('left')).info.rescue, true);
});

test('clean runs are never rescued', () => {
  const real = Game.prototype.isStuck;
  const launch = Game.prototype.launch;
  let stuck = 0;
  Game.prototype.isStuck = function (before) {
    const s = real.call(this, before);
    if (s) stuck++;
    return s;
  };
  Game.prototype.launch = function () {
    this.wantRescue = true;
    return launch.call(this);
  };
  try {
    for (const seed of [1, 2, 3]) assert.ok(playRun(map, { seed, delay: 0.1, wobble: 0.03 }).finished);
  } finally {
    Game.prototype.isStuck = real;
    Game.prototype.launch = launch;
  }
  assert.equal(stuck, 0);
});

test('the guide points onward from wherever the player is, on their side', () => {
  const points = Array.from({ length: 60 }, (_, i) => [500, 0, -i * 400]);
  const route = new Route(points, true);
  assert.deepEqual(route.ahead([480, 10, -810], 2), [[500, 0, -1200], [500, 0, -1600], [500, 0, -2000]]);
  assert.deepEqual(route.ahead([-490, 0, -1190], 1), [[-500, 0, -1600], [-500, 0, -2000]]);
  assert.deepEqual(route.ahead([-500, 0, -20000], 1), [[-500, 0, -20400], [-500, 0, -20800]]);
  assert.deepEqual(route.ahead([-500, 0, 0], 1), [[-500, 0, -400], [-500, 0, -800]]);
});

test('a recorded run with a rescue in it replays exactly', () => {
  const course = buildMap();
  const block = course.ramps[1].at(900)[2];
  course.brushes.push({ kind: 'world', planes: [{ n: [0, 0, 1], d: block }, { n: [0, 0, -1], d: 40 - block }] });
  const recorder = new Recorder();
  let rescues = 0;
  const game = new Game(course, (e) => {
    if (e === 'launch') recorder.start(game, { rescue: game.rescue });
    if (e === 'rescue') rescues++;
  });
  game.wantRescue = true;
  game.launch();
  for (let i = 0; i < 1200; i++) {
    const move = { dyaw: Math.fround(Math.sin(i / 40) * 0.002), touching: true, keys: null };
    recorder.tick(move);
    game.tick(move);
    recorder.after(game);
  }
  const again = replay(course, recorder.stop('left'));
  assert.ok(rescues > 0, `${rescues} rescues`);
  assert.deepEqual(again.pos, game.pos);
  assert.equal(again.falls, game.falls);
});

const tutorial = buildMap('tutorial');

test('the tutorial has ten stages, each with a lesson, and can be finished', () => {
  assert.equal(tutorial.ramps.length, 10);
  for (const r of tutorial.ramps) assert.ok(r.lesson.title && r.lesson.text && r.lesson.tip);
  const clean = playRun(tutorial);
  assert.ok(clean.finished);
  assert.equal(clean.falls, 0);
  for (const seed of [1, 2, 3]) assert.ok(playRun(tutorial, { delay: 0.2, wobble: 0.2, seed: seed * 977 }).finished);
});

// Start on ramp k at a given speed. Does the bot reach the next one?
function jumpFrom(k, speed, clumsy = {}) {
  const launch = Game.prototype.launch;
  let made = false;
  Game.prototype.launch = function () {
    launch.call(this);
    this.stage = k;
    this.entrySpeed = speed;
    this.checkpoint();
    const tell = this.onEvent;
    this.onEvent = (e, d) => {
      if (e === 'stage' || e === 'finish') made = true;
      if (e === 'stage' || e === 'fall') this.state = 'finished';
      tell(e, d);
    };
  };
  try {
    playRun(tutorial, { limit: 12, ...clumsy });
  } finally {
    Game.prototype.launch = launch;
  }
  return made;
}

test('every tutorial jump can be made even after a slow respawn', () => {
  for (let k = 0; k < 10; k++) assert.ok(jumpFrom(k, 500), `from stage ${k + 1}`);
});

test('the tutorial gets harder: clumsy players miss more as it goes on', () => {
  const missed = [];
  for (let k = 0; k < 9; k++) {
    let n = 0;
    for (const [delay, wobble] of [[0.2, 0.5], [0.5, 0.6], [0.6, 0.9]]) {
      for (let i = 1; i <= 10; i++) if (!jumpFrom(k, 700 + k * 70, { delay, wobble, seed: i * 977 + k })) n++;
    }
    missed.push(n / 30);
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const [early, middle, late] = [missed.slice(0, 3), missed.slice(3, 6), missed.slice(6)].map(mean);
  assert.ok(early < 0.05, `early ${missed}`);
  assert.ok(middle >= early && late > middle + 0.15, `${missed}`);
});

test('the guide line passes over every ramp of its course', () => {
  for (const id of ['sunset', 'tutorial']) {
    for (const r of buildMap(id).ramps) {
      const middle = r.at(r.len / 2);
      const near = Math.min(...routes[id][0].map((p) => Math.hypot(...add(p, middle, -1))));
      assert.ok(near < 400, `${id} ramp ${r.index + 1}: ${near}`);
    }
  }
});


// Every level, by the bake's rider with the best line in it.
for (const level of LEVELS) {
  test(`${level.id} ${level.name} can be finished, and its halls keep apart`, () => {
    const map = buildLevel(level.id);
    const run = playHalls(map, { ...LINES[baked[level.id].by], limit: 250 });
    assert.ok(run.finished && !run.falls, `finished ${run.finished}, falls ${run.falls}`);
    assert.ok(baked[level.id].par > 25);
    // Somebody has to be able to meet every goal at once: the bot on its best line.
    const { top } = baked[level.id];
    assert.ok(goalsOf(level.id).every((g) => g.met({ falls: 0, top })));
    assert.ok(routeFor(level.id)[0].length > 50);
    for (const a of map.path) {
      for (const b of map.path) {
        if (b.at - a.at < 7000) continue;
        const apart = Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) > 3600 || Math.abs(a.p[1] - b.p[1]) > (level.theme === 'ember' || level.theme === 'saltwind' ? 1800 : 2900);
        assert.ok(apart, `${a.at | 0} and ${b.at | 0}`);
      }
    }
  });
}

test('levels open two at a time and medals follow the par time', () => {
  const finished = new Set();
  const done = (id) => finished.has(id);
  assert.deepEqual([...openLevels(done)], ['w3-1', 'w3-2']);
  finished.add('w3-1');
  assert.equal(nextLevel('w3-1', done).id, 'w3-2');
  finished.add('arcadia'); // finished before there was a campaign
  assert.equal(nextLevel('arcadia', done).id, 'w3-2');
  for (const l of LEVELS) finished.add(l.id);
  assert.equal(nextLevel(LEVELS.at(-1).id, done), undefined);
  const { par } = baked['w3-1'];
  assert.equal(medal('w3-1', par), 'gold');
  assert.equal(nextMedal('w3-1', par), null);
  const up = nextMedal('w3-1', par * 3);
  assert.equal(up.name, 'silver');
  assert.equal(medal('w3-1', up.time), 'silver');
  assert.equal(medal('w3-1', null), null);
});

test('a shaky player still gets through Arcadia, and its replay matches', () => {
  const arcadia = buildLevel('arcadia');
  assert.ok(playHalls(arcadia, { hand: HUMAN, seed: 977, limit: 400 }).finished);
  assert.deepEqual(playHalls(buildLevel('arcadia')).game.pos, playHalls(arcadia).game.pos);
});

test('goals add up over several runs and earn stars', () => {
  const { par, top } = baked['w3-1'];
  const clean = addRun('w3-1', undefined, { time: par * 2, falls: 0, top: 10 });
  assert.deepEqual(clean.goals, [true, false]);
  assert.equal(starsOf({ 'w3-1': clean }), 2);
  const fast = addRun('w3-1', clean, { time: par, falls: 3, top });
  assert.deepEqual(fast.goals, [true, true]);
  assert.equal(starsOf({ 'w3-1': fast }), 5);
  assert.equal(starsOf({ arcadia: { done: true } }), 0);
});

test('levels finished before they were rebuilt stay finished, and their stars are remembered', () => {
  const old = { 'w3-1': { done: true, time: 50, goals: [true, true] }, 'w3-2': { done: true, time: 1000, goals: [true, false] }, arcadia: { done: true } };
  assert.equal(starsBefore(old, 2), 5 + 2);
  const now = rebuilt(old, 2);
  assert.deepEqual(now, { 'w3-1': { done: true }, 'w3-2': { done: true }, arcadia: { done: true } });
  assert.equal(starsOf(now), 0);
  assert.ok(openLevels((id) => !!now[id]?.done).has('w3-3'));
  assert.equal(starsBefore(now, 2), 0);
  assert.notEqual(boardOf('w3-1'), 'w3-1.2');
});

test('rebuilding a few levels leaves the results of the others alone', () => {
  const old = { 'w3-1': { done: true, time: 34, goals: [true, true] }, 'w4-5': { done: true, time: 45, goals: [true, false] }, 'w4-8': { done: true, time: 300, goals: [false, true] } };
  assert.equal(starsBefore(old, 3), 5 + 4 + 2);
  const now = rebuilt(old, 3);
  assert.deepEqual(now, { 'w3-1': old['w3-1'], 'w4-5': { done: true }, 'w4-8': { done: true } });
  assert.equal(starsOf(now), 5);
  assert.deepEqual([boardOf('w3-1'), boardOf('w4-5'), boardOf('sunset')], ['w3-1.3', 'w4-5.4', 'sunset']);
});

// Four blocks in a row, each a little lower than the last.
const blocks = [0, 1, 2, 3].map((k) => ({ from: k * 1700, to: k * 1700 + 1500, x: 0, half: 300, down: k * 60 }));
const hopCourse = () => buildHalls({ id: 'x', pieces: [{ type: 'gap', len: 500, drop: 260 }, { type: 'hops', name: 'Blocks', len: 6600, fall: 180, blocks }, { type: 'gap', len: 800, drop: 400 }, { type: 'end', len: 1600 }] });

test('blocks bounce a rider on by themselves, without costing speed', () => {
  const events = [];
  const game = new Game(hopCourse(), (e) => events.push(e));
  game.wantRescue = true;
  game.launch();
  game.pos = [0, 100, -600];
  game.vel = [0, -500, -1800];
  let least = Infinity;
  // Nobody touches the screen.
  while (game.state === 'running' && game.time < 8) {
    game.tick({ dyaw: 0, touching: false });
    least = Math.min(least, game.speed);
    if (game.hopping) assert.ok(game.pos[1] > -900);
  }
  assert.equal(game.state, 'finished');
  assert.equal(game.falls, 0);
  assert.ok(events.filter((e) => e === 'hop').length >= 4, `${events}`);
  assert.ok(!events.includes('ramp') && !events.includes('rescue'));
  assert.ok(least > 1799, `down to ${least}`);
});

test('only the ground ends a fall, in the classics and on the first courses', () => {
  for (const id of ['w1-1', 'w3-1', 'w4-1', 'w2-1', 'w2-9', 'sunset', 'tutorial']) {
    const map = buildLevel(id) ?? buildMap(id);
    for (const at of [0.3, 0.6]) {
      let falls = 0;
      let before;
      const game = new Game(map, (e) => {
        if (e === 'fall') falls++;
        assert.notEqual(e, 'rescue');
      });
      game.launch();
      const [r, s] = map.ramps ? [map.ramps[2], null] : [null, map.path[Math.floor(map.path.length * at)]];
      game.stage = map.ramps ? 2 : map.reached(s.p);
      game.saves = [{ pos: [...map.start.pos], vel: [0, 0, -600], yaw: 0, ticks: 0 }];
      game.pos = r ? [r.entry[0] + 9000, r.entry[1], r.entry[2]] : add(s.p, [0, -900, 0]);
      for (let i = 0; i < 1500 && !falls; i++) {
        before = { pos: game.pos, vel: game.vel };
        game.tick({ dyaw: 0, touching: false });
      }
      assert.equal(falls, 1, id);
      const next = before.pos[1] + before.vel[1] * TICK * 2;
      // Falls used to end 920 below the ramps.
      assert.ok(next < (map.ramps ? map.sea + 200 : map.nearest(before.pos).p[1] - 2500), `${id} at ${next | 0}`);
    }
  }
});

test('a ramp can be caught again from far below, but a fall skips nothing', () => {
  const map = buildLevel('w2-7');
  const k = map.pieces.findIndex((p, i) => p.type === 'ridge' && i > 8);
  const some = map.path.filter((q) => q.piece === k);
  const s = some[some.length >> 1];
  const section = map.reached(s.p);
  // Lost since the given section, and coming down on the side of a later ridge.
  const from = (stage) => {
    const events = [];
    const game = new Game(map, (e) => events.push(e));
    game.launch();
    game.stage = stage;
    game.lost = true;
    game.saves = [{ pos: [...map.start.pos], vel: [0, 0, -600], yaw: 0, ticks: 0 }];
    game.pos = add(add(s.p, [Math.cos(s.yaw), 0, -Math.sin(s.yaw)], (map.pieces[k].off ?? 0) + 120), [0, 250, 0]);
    game.yaw = s.yaw;
    game.vel = [-Math.sin(s.yaw) * 300, -400, -Math.cos(s.yaw) * 300];
    for (let i = 0; i < 200 && game.lost; i++) game.tick();
    return { events, stage: game.stage };
  };
  const caught = from(section - 1);
  assert.ok(caught.events.includes('ramp') && !caught.events.includes('fall'), `${caught.events}`);
  assert.equal(caught.stage, section);
  assert.ok(from(section - 3).events.includes('fall'));
});

test('a player wedged at the bottom of a tunnel is not stranded', () => {
  const map = buildLevel('w3-1');
  const k = map.pieces.findIndex((p) => p.type === 'valley');
  const some = map.path.filter((q) => q.piece === k);
  const s = some[some.length >> 1];
  let fell = null;
  const game = new Game(map, (e) => (fell ??= e === 'fall' ? game.ticks : null));
  game.launch();
  game.stage = map.reached(s.p);
  game.saves = [{ pos: [...map.start.pos], vel: [0, 0, -600], yaw: 0, ticks: 0 }];
  game.pos = add(s.p, [0, -100, 0]);
  game.vel = [0, 0, 0];
  const spots = [];
  for (let i = 0; i < 3000 && !fell; i++) {
    spots.push(game.pos);
    game.vel = [game.vel[0] * 0.5, game.vel[1], game.vel[2] * 0.5]; // nothing carries them out
    game.tick();
  }
  assert.ok(fell, 'put back');
  // Only after two seconds in one place.
  const last = spots.at(-1);
  assert.ok(spots.slice(-199).every((p) => Math.hypot(...add(p, last, -1)) < 240));
  assert.ok(spots.length >= 199);
});

test('a long way down still counts as falling again soon after', () => {
  const game = new Game(buildLevel('w2-7'));
  game.launch();
  game.saves = [1, 2, 3].map((x) => ({ pos: [x, 0, 0], vel: [0, 0, -1500], yaw: 0, ticks: 0 }));
  game.checkpoint();
  game.ticks += 300;
  game.lose();
  game.ticks += 900;
  game.checkpoint();
  assert.equal(game.retries, 1);
  assert.ok(game.speed > 1500);
});

test('missing a block is a fall', () => {
  let falls = 0;
  const game = new Game(hopCourse(), (e) => (falls += e === 'fall'));
  game.launch();
  game.pos = [700, 100, -600];
  game.vel = [0, -500, -1800];
  for (let i = 0; i < 300 && !falls; i++) game.tick({ dyaw: 0, touching: false });
  assert.equal(falls, 1);
});

test('every block can be reached by slow riders and by fast ones', () => {
  for (const level of LEVELS) {
    for (const piece of buildLevel(level.id).pieces.filter((p) => p.type === 'hops')) {
      const v = piece.speed;
      for (const [i, block] of piece.blocks.entries()) {
        const next = piece.blocks[i + 1];
        if (!next) continue;
        const wide = next.from - block.to;
        // From the edge, on the way down from a bounce, before sinking past the top of the next.
        for (const speed of [v * 0.7, v, 3400]) {
          const t = wide / speed;
          assert.ok(HOP_SPEED * t + 400 * t * t <= next.down - block.down + 1, `${level.id}: ${wide} at ${speed}`);
        }
      }
    }
  }
});

test('a moving ramp carries its rider and never swallows them', () => {
  const map = buildLevel('w3-7');
  let on = 0;
  const { tick } = Game.prototype;
  Game.prototype.tick = function (input) {
    tick.call(this, input);
    if (this.moving && this.rampNormal) on++;
  };
  const run = playHalls(map);
  Game.prototype.tick = tick;
  assert.ok(run.finished);
  assert.ok(on > 100, `${on} ticks on the moving ramp`);
});

test('the knife flourish starts in the air, survives landings and fills about a fifth of the time', () => {
  const hands = new Hands(false);
  hands.resize(0.6);
  const step = (flying, seconds) => {
    for (let i = 0; i < Math.round(seconds * 50); i++) hands.update({ rampNormal: flying ? null : [1, 0, 0], vel: [0, 0, 0], state: 'running' }, 0, 0.02);
  };
  const busy = () => hands.clip !== null;
  hands.random = () => 0;
  step(false, 3);
  assert.ok(!busy(), 'not on a ramp');
  step(true, 0.3);
  assert.ok(busy(), 'starts in the air');
  step(false, 3);
  assert.ok(busy(), 'landing does not stop it');
  step(false, 3);
  assert.ok(!busy(), 'and it ends by itself');
  let seed = 7;
  hands.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let on = 0;
  for (let i = 0; i < 4000; i++) {
    step(true, 0.7);
    on += busy();
    step(false, 2);
    on += busy();
  }
  const share = on / 8000;
  assert.ok(share > 0.12 && share < 0.28, `${share}`);
});

// Boxes round the parts that move: [sideways], [up], depth. The blade, then the handle.
const BLADE = [[-0.9, 0.9], [1, 17], 0.1];
const HOOK = [[-3.6, 1], [2, 8.5], 0.14]; // the karambit's curved blade
const HANDLE = [[-0.7, 0.7], [-7.5, -0.5], 0.36];
const CURVED = [[-0.2, 2.6], [-8, -0.5], 0.36]; // the karambit's handle, beside its ring
test('a case is gold one time in ten, and can hold the same thing twice', () => {
  assert.equal(TIERS.reduce((sum, t) => sum + t.odds, 0), 100);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const count = TIERS.map(() => 0);
  const got = new Set();
  for (let i = 0; i < 20000; i++) {
    const item = openCase(random);
    count[item.tier]++;
    got.add(item.id);
  }
  count.forEach((n, i) => assert.ok(Math.abs(n / 200 - TIERS[i].odds) < 1.2, `${TIERS[i].name} ${n / 200}%`));
  assert.equal(got.size, ITEMS.length);
  assert.equal(reel(ITEMS[3], 40, 34)[34], ITEMS[3]);
  assert.ok(earnedBefore(999).every(itemOf));
});

test('a few patterns of case hardened are blue gems, on every knife and the gloves', () => {
  const hard = ITEMS.filter((i) => i.hard);
  assert.equal(hard.length, 8);
  assert.ok(hard.every(patterned));
  const gems = Array.from({ length: PATTERNS }, (_, seed) => seed).filter((seed) => isGem({ hard: true, seed }));
  assert.equal(gems.length, 11);
  for (const seed of gems) for (const { id } of hard) assert.ok(patternOf(seed, id.split('/')[0]).w > 1, `${id} ${seed}`);
  assert.ok(patternOf(5, 'm9').w < 1 && !isGem({ seed: gems[0] }));
});

test('the inventory keeps every copy, and everything from before it', () => {
  // As it was saved when nobody could have two of a kind.
  const old = upgrade({ owned: [...START, 'karambit/lava', 'm9/mint', 'spoon/gold'], patterns: { 'karambit/lava': 412 }, shut: 2 });
  assert.deepEqual(old.copies.map((c) => c.id), [...START, 'karambit/lava', 'm9/mint']);
  assert.equal(old.shut, 3); // what is no longer made turns back into a case
  assert.equal(dressed('knife', 'karambit/lava', old).seed, 412);
  assert.equal(dressed('gloves', undefined, old).id, 'plum');
  const twin = gain(old, 'karambit/lava', () => 0.5);
  gain(old, 'm9/mint');
  const have = upgrade(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(have, old); // nothing changes the second time
  assert.equal(new Set(have.copies.map((c) => c.key)).size, have.copies.length);
  assert.equal(dressed('knife', twin.key, have).seed, 500);
  // Two patterns are two things; two plain ones lie in a pile.
  const shelf = piles('knife', have);
  assert.deepEqual(shelf.map((p) => [p.id, p.count]), [['karambit/lava', 1], ['karambit/lava', 1], ['m9/mint', 2], ['butterfly/steel', 1]].sort((a, b) => itemOf(b[0]).tier - itemOf(a[0]).tier || ITEMS.indexOf(itemOf(a[0])) - ITEMS.indexOf(itemOf(b[0]))));
  assert.equal(piles('knife', have, 'new')[0].id, 'm9/mint');
  assert.deepEqual(found('knife', have), [3, ITEMS.filter((i) => i.slot === 'knife').length]);
  // Only with every skin open can something not owned be worn.
  assert.equal(dressed('knife', 'prism/gold#9', have).id, START[0]);
  assert.equal(dressed('knife', 'prism/gold#9', have, true).seed, 9);
  assert.equal(upgrade({}).copies.length, 2);
});

test('five of a tier trade for one of the next, of a kind that went in', () => {
  const have = upgrade({});
  const worn = have.copies.map((c) => c.key);
  const give = (...ids) => ids.map((id) => gain(have, id).key);
  const five = give(...Array(5).fill('karambit/mint'));
  assert.equal(trade(have, five.slice(1), worn), null);
  assert.equal(trade(have, [five[0], five[0], five[0], five[0], five[0]], worn), null);
  assert.equal(trade(have, [...five.slice(1), ...give('karambit/lava')], worn), null); // mixed tiers
  assert.equal(trade(have, five, [five[2]]), null); // one of them is worn
  assert.equal(have.copies.length, 8);
  const got = trade(have, five, worn);
  assert.equal(itemOf(got.id).model, 'karambit');
  assert.equal(itemOf(got.id).tier, 1);
  assert.equal(have.copies.length, 4);
  // The first knife and gloves can never go, only more of the same.
  const plain = give('butterfly/steel');
  assert.deepEqual(spare(have, []).filter((c) => c.id === START[0]).map((c) => c.key), plain);
  // Gold gloves become some Unreal knife, with a pattern; and there it ends.
  const best = trade(have, give(...Array(5).fill('midas')), worn);
  assert.equal(itemOf(best.id).tier, 5);
  assert.ok(best.seed >= 0);
  assert.equal(trade(have, give(...Array(5).fill('fin/space')), worn), null);
  for (const { id } of ITEMS.filter((i) => i.tier < 5)) assert.ok(chances(Array(PRICE).fill({ id })).every((c) => c.length && c.every((i) => i.tier === itemOf(id).tier + 1)));
});

test('every red, gold and better moves, and nothing plainer does', () => {
  for (const item of ITEMS) {
    assert.equal(patterned(item), item.tier >= 3, item.id);
    if (item.slot === 'knife' && item.alive) assert.ok(KINDS[item.alive], item.id);
    if (item.still) assert.ok(PLAIN[item.still], item.id);
  }
  assert.deepEqual(patternOf(412), patternOf(412));
  assert.notDeepEqual(patternOf(412), patternOf(413));
  const run = (speed) => {
    const from = live.uT.value;
    for (let i = 0; i < 300; i++) pulse(1 / 60, speed);
    return live.uT.value - from;
  };
  const slow = run(0);
  assert.ok(Math.abs(slow - 5) < 0.01 && run(3000) > slow * 1.8);
});

const shape = readFileSync(new URL('../src/looks/hand.bin', import.meta.url));
const detailed = read(shape.buffer.slice(shape.byteOffset, shape.byteOffset + shape.length));
for (const [model, gloved] of MODELS.flatMap(({ id }) => [[id, false], [id, true]])) {
  test(`the ${model} never cuts through the ${gloved ? 'detailed' : 'simple'} hand`, () => {
    const hands = new Hands(false);
    if (gloved) putOn(hands, detailed);
    hands.resize(0.6);
    hands.wear({ model });
    hands.random = () => 0;
    let glove;
    if (gloved) glove = hands.gloves[0];
    else hands.right.traverse((o) => (glove = o.isSkinnedMesh ? o : glove));
    const p = new THREE.Vector3();
    const inverse = new THREE.Matrix4();
    const { group, flips, bite, floats, trick } = hands.knife;
    const parts = trick === 'flip' ? [[flips, BLADE], [bite, [[-0.5, 0.5], [-11.2, 0.5], 0.38]]] : trick === 'float' ? [[floats, [[-1, 1], [1.5, 11], 0.4]]] : model === 'karambit' ? [[group, HOOK], [group, CURVED]] : [[group, BLADE], [group, HANDLE]];
    const watch = (seconds) => {
      for (let t = 0; t < seconds; t += 0.08) {
        for (let i = 0; i < 4; i++) hands.update({ rampNormal: t > 0.2 ? [1, 0, 0] : null, vel: [0, 0, 0], state: 'running' }, 0, 0.02);
        const moving = ['blade', 'bite', 'flip'].some((k) => Math.abs(hands.pose[k] - Math.round(hands.pose[k])) > 0.05) || hands.pose.rise > 1 || hands.pose.hook > 0.05;
        hands.scene.updateMatrixWorld(true);
        glove.skeleton.update();
        for (const [part, [x, y, z]] of parts) {
          inverse.copy(part.matrixWorld).invert();
          let deep = 0;
          for (let i = 0; i < glove.geometry.attributes.position.count; i += gloved ? 7 : 3) {
            glove.getVertexPosition(i, p).applyMatrix4(glove.matrixWorld).applyMatrix4(inverse);
            deep = Math.max(deep, Math.min(p.x - x[0], x[1] - p.x, p.y - y[0], y[1] - p.y, z - Math.abs(p.z)));
          }
          // Held tight, the soft fingers may press in a little.
          assert.ok(deep < (moving ? 0.1 : 0.4), `${deep.toFixed(2)} cm deep at ${t.toFixed(2)} s`);
        }
      }
    };
    hands.draw();
    watch(1.5);
    hands.clip = null;
    hands.air = 0;
    watch(6);
    assert.equal(hands.clip, null);
  });
}

test('every track is about ten minutes, in parts a phone can hold', () => {
  assert.equal(TRACKS.length, 4);
  for (const { id, parts, seconds, whole, wholeLast } of TRACKS) {
    assert.ok(parts * seconds >= 570 && parts * seconds <= 660, id);
    // Two at a time, two channels of four-byte samples each.
    assert.ok((seconds * 2 + LAST + SPARE * 3) * RATE * 4 * 2 < 24e6, id);
    assert.ok(seconds > LAST * 2, id);
    // The files hold what they should, whether the browser cuts the silence off or not.
    for (const [w, more] of [[whole, SPARE], [wholeLast, LAST]]) {
      const want = Math.round((SPARE + seconds + more) * RATE);
      assert.ok(w - want >= DELAY && w - want < DELAY + 2400, `${id} ${w - want}`);
      assert.equal(leadIn(want / RATE, w), 0);
      assert.equal(leadIn(w / RATE, w), DELAY / RATE);
    }
  }
  assert.ok(openness(0).cut > 4000 && openness(1).cut > 16000 && openness(0).gain > 0.8);
});

/** Music on a pretend audio clock, over a pretend network that takes `session.slow` seconds, or fails at Infinity. */
function session(slow, places = {}) {
  const ctx = { currentTime: 0, decodeAudioData: (b, done) => done(b) };
  const jobs = [];
  const sources = [];
  const node = () => ({ connect: (to) => to, disconnect() {} });
  /** Keeps what was booked, to tell how loud it is at any time. */
  const param = (value) => {
    let list = [{ t: -1, v: value }];
    const add = (t, v, ramp) => { list.push({ t, v, ramp }); list.sort((a, b) => a.t - b.t); };
    return {
      setValueAtTime: (v, t) => add(t, v), linearRampToValueAtTime: (v, t) => add(t, v, true), setTargetAtTime: (v, t) => add(t, v),
      cancelScheduledValues: (t) => (list = list.filter((e) => e.t < t)),
      at(t) {
        const i = list.findLastIndex((e) => e.t <= t);
        const [a, b] = [list[i], list[i + 1]];
        return b?.ramp ? a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t) : a.v;
      },
    };
  };
  const fakes = {
    GainNode: class { constructor(_, o) { Object.assign(this, node()); this.gain = param(o.gain); } },
    BiquadFilterNode: class { frequency = param(1); constructor() { Object.assign(this, node()); } },
    AudioBufferSourceNode: class {
      constructor(_, o) { Object.assign(this, node(), o, { connect: (to) => (this.fade = to) }); sources.push(this); }
      start(t, from) { this.from = t; this.to = this.loop ? Infinity : t + this.buffer.duration - from; }
      stop(t) { this.to = Math.max(t, ctx.currentTime); }
    },
    fetch: (url) => new Promise((done, fail) => jobs.push({ url, done, fail, at: ctx.currentTime + (session.slow === Infinity ? 1 : session.slow), lost: session.slow === Infinity })),
    setInterval: () => 0,
    localStorage: { getItem: () => JSON.stringify(places), setItem: (_, v) => (music.saved = JSON.parse(v)) },
  };
  const real = Object.fromEntries(Object.keys(fakes).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k in fakes) Object.defineProperty(globalThis, k, { value: fakes[k], configurable: true, writable: true });
  session.slow = slow;
  const music = new Music(ctx, node());
  const heard = [];
  let most = 0;
  /** Lets time pass; hidden: the page itself is asleep, though its sound plays. */
  const pass = async (seconds, hidden = false) => {
    for (const end = ctx.currentTime + seconds; ctx.currentTime < end; ) {
      ctx.currentTime += 0.05;
      const t = ctx.currentTime;
      while (!hidden && jobs[0]?.at <= t) {
        const { url, done, fail, lost } = jobs.shift();
        const [, id, n] = url.match(/music\/(\w+)-(\d+)\./);
        const { seconds: long, parts } = trackOf(id);
        assert.ok(Number(n) < parts, url);
        if (lost) fail(new Error('no signal'));
        else done({ ok: true, arrayBuffer: async () => ({ duration: SPARE + long + (Number(n) === parts - 1 ? LAST : SPARE) }) });
        for (let i = 0; i < 8; i++) await null;
      }
      if (!hidden) for (const s of sources) if (s.to <= t && !s.done) (s.done = true), s.onended?.();
      if (!hidden) music.update(0.5);
      const sum = sources.reduce((a, s) => a + (s.from <= t && s.to > t ? s.fade.gain.at(t) : 0), 0);
      if (t > session.from) assert.ok(sum > 0.65 && sum < 2.01, `${sum.toFixed(2)} at ${t.toFixed(2)}`);
      most = Math.max(most, new Set([music.now, music.next].filter((x) => x?.buffer)).size);
      if (music.now && heard.at(-1)?.part !== music.now) heard.push({ part: music.now, t: music.now.start });
    }
    return { heard, most };
  };
  session.from = slow + 3;
  return { music, pass, ctx, done: () => Object.entries(real).forEach(([k, d]) => (d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k])) };
}

test('the music plays on without a gap, round one track or through them all', async () => {
  for (const style of ['mix', 'undertow']) {
    const s = session(2, { at: 'undertow', undertow: 30 });
    try {
      s.music.choose(style);
      assert.ok(s.music.loading);
      const { heard, most } = await s.pass(120);
      assert.ok(most <= 2 && !s.music.loading);
      assert.deepEqual(heard.slice(0, 4).map((h) => `${h.part.id} ${h.part.index}`), ['undertow 30', 'undertow 31', ...(style === 'mix' ? ['lowtide 0', 'lowtide 1'] : ['undertow 0', 'undertow 1'])]);
      // Each begins exactly where the one before ends.
      for (let i = 1; i < heard.length; i++) assert.ok(Math.abs(heard[i].t - heard[i - 1].t - heard[i - 1].part.seconds) < 1e-6, `part ${i}`);
      assert.deepEqual([s.music.saved.at, s.music.saved[s.music.now.id]], [s.music.now.id, s.music.now.index]);
    } finally {
      s.done();
    }
  }
});

test('a slow network, no network, a hidden tab and a new choice never silence the music', async () => {
  const s = session(2);
  try {
    const { music, pass, ctx } = s;
    music.choose('mix');
    const { heard } = await pass(60);
    assert.equal(heard[0].part.id, TRACKS[0].id);
    for (const slow of [40, Infinity, 1]) {
      session.slow = slow; // longer to come than to play: each is heard again until the next is there
      await pass(130);
    }
    for (let i = 1; i < heard.length; i++) {
      const turns = (heard[i].t - heard[i - 1].t) / heard[i - 1].part.seconds;
      assert.ok(turns > 0.5 && Math.abs(turns - Math.round(turns)) < 1e-6, `${turns}`);
    }
    assert.ok(heard.length > 8);
    await pass(100, true);
    await pass(60);
    for (let i = 0; i < 12; i++) {
      music.choose(TRACKS[i % 4].id);
      await pass(0.6);
    }
    session.from = ctx.currentTime + 4;
    music.choose('orbit');
    await pass(60);
    assert.equal(music.now.id, 'orbit');
    assert.equal(music.title, 'Slow orbit');
    music.choose('off');
    assert.equal(music.now, null);
  } finally {
    s.done();
  }
});

// A name used without its import only fails when that line runs, which may be at the finish line.
test('nothing is called that a file has not imported or made', () => {
  const dir = new URL('../src/', import.meta.url);
  const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  const code = new Map(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<![:'"])\/\/.*$/gm, '')]));
  const exported = new Set([...code.values()].flatMap((c) => [...c.matchAll(/export (?:async )?(?:const|let|class|function\*?) (\w+)/g)].map((m) => m[1])));
  for (const [file, text] of code) {
    if (text.includes('vec3')) continue; // shader code has names of its own
    const called = new Set([...text.matchAll(/(?<![.\w$'"-])(\w+)\(/g)].map((m) => m[1]).filter((n) => exported.has(n)));
    // Anything imported or made is also written somewhere without being called.
    for (const name of called) assert.match(text, new RegExp(`(?<![.\\w])${name}\\b(?!\\()|function\\*? ${name}\\(|^ +(?:async )?${name}\\(.*\\) \\{$`, 'm'), `${file} calls ${name}`);
  }
});

test('there is a ready picture of every item', () => {
  // Lossy or lossless with alpha, the size is in the VP8X part of the file.
  const file = readFileSync(new URL('../src/looks/stills.webp', import.meta.url));
  const [w, h] = [24, 27].map((at) => 1 + file.readUIntLE(at, 3));
  assert.deepEqual([w, h], [240 * 12, 150 * Math.ceil(ITEMS.length / 12)]);
  // A phone that kept an older picture must not take it for this one. If this fails, run scripts/stills.mjs.
  const mark = createHash('sha256').update(file).update(ITEMS.map((i) => i.id).join()).digest('hex').slice(0, 12);
  assert.match(readFileSync(new URL('../src/gallery.js', import.meta.url), 'utf8'), new RegExp(`STILLS = '${mark}'`));
});
