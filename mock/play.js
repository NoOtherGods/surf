// The playable mock: the game's own physics and controls in the new looks.
import { THEMES } from '../src/halls.js';
import { buildLevel } from '../src/levels.js';
import { Game } from '../src/game.js';
import { TICK } from '../src/physics.js';
import { Input } from '../src/input.js';
import { Sound } from '../src/sound.js';
import { View } from './view.js';
import { minimal } from './worlds.js';
import { ruins, saltwind } from './real.js';

const WORLDS = [minimal.arcadia, saltwind, minimal.nightline, ruins, minimal.ember];

const $ = (id) => document.getElementById(id);
const KEY = 'thumbsurf.mock.';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } };
const save = (k, x) => { try { localStorage.setItem(KEY + k, JSON.stringify(x)); } catch {} };

// Out in the open: scenery takes the place of the halls' walls and floors.
for (const t of Object.values(THEMES)) t.walls = 'open';

const view = new View($('view'));
const sound = new Sound();
let world = null;
let game = null;
let paused = true;
let busy = false;
let meter = null;

function courseOf(w) {
  const map = buildLevel(w.level);
  // Falling ends in the mist or on the ground, whichever a world has.
  map.underground = (pos) => pos[1] < Math.max(map.nearest(pos).p[1] - 3400, view.ground?.(pos[0], pos[2]) ?? -Infinity);
  return map;
}

function onEvent(event, data) {
  if (event === 'launch') {
    document.body.dataset.state = 'running';
    view.hands.draw();
  } else if (event === 'restart') document.body.dataset.state = 'ready';
  else if (event === 'ramp') sound.land(game.landed.flight, game.landed.lost);
  else if (event === 'hop') sound.hop();
  else if (event === 'fall') sound.fall();
  else if (event === 'finish') {
    document.body.dataset.state = 'finished';
    sound.finish(false);
    document.exitPointerLock?.();
    $('final').textContent = data.time.toFixed(2);
    $('detail').textContent = `Top speed ${Math.round(data.top)}, ${data.falls === 1 ? '1 fall' : `${data.falls} falls`}`;
  }
}

const input = new Input($('view'), {
  ready: () => game?.state === 'ready',
  press: () => busy || game?.launch(),
  second: () => game?.checkpoint(),
  release: () => sound.unlock(),
  thumb: () => {},
});

async function choose(i) {
  if (busy) return;
  busy = paused = true;
  world = WORLDS[i];
  save('world', i);
  document.body.dataset.state = 'loading';
  $('name').textContent = world.name;
  $('about').textContent = world.about;
  [...$('worlds').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  await new Promise((r) => setTimeout(r, 60)); // let the page show it first
  try {
    view.ground = null;
    const map = courseOf(world);
    game = new Game(map, onEvent);
    previous = game.pos;
    sound.theme = world.theme;
    await view.show(world, map);
    document.body.dataset.state = 'ready';
    paused = false;
  } catch (e) {
    $('about').textContent = `This world didn't load (${e.message}). Try another one.`;
    console.error(e);
  }
  busy = false;
}

WORLDS.forEach((w, i) => {
  const b = document.createElement('button');
  b.style.background = `linear-gradient(135deg, ${w.css[0]} 52%, ${w.css[1]} 52%)`;
  const [name, style] = [document.createElement('b'), document.createElement('span')];
  name.textContent = w.name;
  style.textContent = w.style;
  b.append(name, style);
  b.addEventListener('click', () => choose(i));
  $('worlds').append(b);
});
for (const b of document.querySelectorAll('[data-quality]')) {
  b.addEventListener('click', () => setQuality(b.dataset.quality));
}
function setQuality(q) {
  view.setQuality(q);
  save('quality', q);
  for (const b of document.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', b.dataset.quality === q);
}
$('restart').addEventListener('click', () => { input.clear(); game?.restart(); });
$('again').addEventListener('click', () => { input.clear(); game?.restart(); });
$('next').addEventListener('click', () => { input.clear(); choose((WORLDS.indexOf(world) + 1) % WORLDS.length); });
$('mute').addEventListener('click', () => {
  sound.loud = sound.loud ? 0 : 0.8;
  sound.effects = sound.loud ? 0.7 : 0;
  sound.unlock();
  sound.mix();
  $('mute').setAttribute('aria-pressed', !sound.loud);
});
addEventListener('keydown', (e) => {
  if (e.repeat || e.target.closest?.('button')) return;
  if (e.code === 'KeyR') game?.restart();
  if (e.code === 'KeyE') game?.checkpoint();
  if (e.code === 'Space' && !busy) game?.launch();
});

/** How hard the kick is hitting right now, 0 to 1. */
function beatNow() {
  if (!sound.stage || !sound.loud) return 0;
  if (!meter) {
    const node = new AnalyserNode(sound.ctx, { fftSize: 512, smoothingTimeConstant: 0.3 });
    sound.stage.connect(node);
    meter = { node, bins: new Uint8Array(node.frequencyBinCount), low: 0 };
  }
  meter.node.getByteFrequencyData(meter.bins);
  const now = (meter.bins[0] + meter.bins[1]) / 510;
  meter.low += (now - meter.low) * 0.03;
  return Math.max(0, Math.min(1, (now - meter.low) * 5));
}

let last = performance.now();
let bank = 0;
let previous = [0, 0, 0];
let frames = 0;
function step(dt) {
  bank += dt;
  const ticks = Math.floor(bank / TICK);
  if (ticks > 0) {
    bank -= ticks * TICK;
    const dyaw = input.takeTurn() / ticks;
    for (let i = 0; i < ticks; i++) {
      previous = game.pos;
      game.teleported = false;
      game.tick({ dyaw, touching: input.touching, keys: input.keys });
      if (game.teleported) previous = game.pos;
    }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (paused || !game) return;
  step(dt);
  if (game.teleported) previous = game.pos;
  const a = bank / TICK;
  view.render(game, game.pos.map((c, i) => previous[i] + (c - previous[i]) * a), game.yaw + input.turn, dt || 0.001, beatNow());
  if (++frames % 4) return;
  sound.update(game.state === 'running' ? game.speed : 0, !!game.rampNormal, game.state === 'running');
  $('time').textContent = game.time.toFixed(2);
  $('speed').textContent = Math.round(game.speed);
}

window.mock = { view, choose, WORLDS, input, sound, get game() { return game; }, hold: (on) => (paused = on) };
await view.ready();
setQuality(load('quality', 'balanced'));
await choose(Math.min(WORLDS.length - 1, load('world', 0)));
requestAnimationFrame(frame);
