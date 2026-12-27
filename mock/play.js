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
import { isles, moonwood } from './paint.js';
import { festival } from './festival.js';
import { rockets } from './rockets.js';
import { kingdom } from './kingdom.js';
import { storm } from './storm.js';
import { volcano } from './volcano.js';
import { PLACES, SUITS, SUIT_LEVELS } from '../src/suits.js';

const LOOKS = { ...minimal, saltwind, ruins, isles, moonwood, festival, volcano, rockets, kingdom, storm };
const LEVELS = SUIT_LEVELS;
const byId = new Map(LEVELS.map((l) => [l.id, l]));

const $ = (id) => document.getElementById(id);
const KEY = 'thumbsurf.mock.';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } };
const save = (k, x) => { try { localStorage.setItem(KEY + k, JSON.stringify(x)); } catch {} };

// Out in the open: scenery takes the place of the halls' walls and floors.
for (const t of Object.values(THEMES)) t.walls = 'open';

const view = new View($('view'));
const sound = new Sound();
let world = null;
let level = null;
const best = load('best', {});
let game = null;
let paused = true;
let busy = false;
let meter = null;

function courseOf() {
  const map = buildLevel(level.id);
  // Falling ends in the mist, or on the ground where a world has any.
  const { underground } = map;
  map.underground = (pos) => underground(pos) || (!!view.ground && pos[1] < view.ground(pos[0], pos[2]));
  return map;
}

function onEvent(event, data) {
  if (event === 'launch') {
    document.body.dataset.state = 'running';
    view.hands.draw();
  } else if (event === 'restart') {
    document.body.dataset.state = 'ready';
    menu();
  }
  else if (event === 'ramp') sound.land(game.landed.flight, game.landed.lost);
  else if (event === 'hop') sound.hop();
  else if (event === 'fall') sound.fall();
  else if (event === 'finish') {
    document.body.dataset.state = 'finished';
    sound.finish(false);
    document.exitPointerLock?.();
    const old = best[level.id];
    if (!old || data.time < old) best[level.id] = Math.round(data.time * 100) / 100;
    save('best', best);
    $('final').textContent = clock(data.time);
    $('verdict').textContent = `${level.name}${!old ? '' : data.time < old ? `, ${(old - data.time).toFixed(2)} faster than your best` : `, your best is ${clock(old)}`}`;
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

const clock = (t) => (t < 60 ? t.toFixed(2) : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
const long = (t) => (t < 100 ? `${Math.round(t / 5) * 5} seconds` : `${Math.round(t / 30) / 2} minutes`);

async function choose(id) {
  if (busy) return;
  busy = paused = true;
  level = byId.get(id) ?? LEVELS[0];
  const place = PLACES.find((p) => p.key === level.place);
  world = LOOKS[place.look];
  save('level', level.id);
  document.body.dataset.state = 'loading';
  menu();
  await new Promise((r) => setTimeout(r, 60)); // let the page show it first
  try {
    view.ground = null;
    const map = courseOf();
    game = new Game(map, onEvent);
    previous = game.pos;
    sound.theme = world.theme;
    await view.show(world, map);
    document.body.dataset.state = 'ready';
    paused = false;
  } catch (e) {
    $('about').textContent = `This level didn't load (${e.message}). Try another one.`;
    console.error(e);
  }
  busy = false;
}

function button(text, on, press, name) {
  const b = document.createElement('button');
  b.append(...[text].flat());
  b.setAttribute('aria-pressed', on);
  if (name) b.setAttribute('aria-label', name);
  b.addEventListener('click', press);
  return b;
}
/** The suits, the worlds of the one that is open, and that world's levels. */
function menu() {
  const place = PLACES.find((p) => p.key === level.place);
  const suit = SUITS.find((s) => s.places.includes(place));
  const inside = (key) => LEVELS.filter((l) => l.place === key);
  // Every world opens where you left it: at the first level you haven't finished.
  const enter = (key) => choose((inside(key).find((l) => !best[l.id]) ?? inside(key)[0])?.id);
  $('name').textContent = level.name;
  $('about').textContent = `${level.about}\n${level.marathon ? 'Marathon' : `Level ${level.n}`}, about ${long(level.par)}${best[level.id] ? `. Your best is ${clock(best[level.id])}` : ''}`;
  $('suits').replaceChildren(...SUITS.map((s) => button(s.name, s === suit, () => s !== suit && enter(s.places[0].key))));
  $('worlds').replaceChildren(...suit.places.map((p) => {
    const all = inside(p.key);
    const [name, count] = [document.createElement('b'), document.createElement('span')];
    name.textContent = p.name;
    count.textContent = `${all.filter((l) => best[l.id]).length} of ${all.length}`;
    const b = button([name, count], p === place, () => p !== place && enter(p.key));
    const [c1, c2] = LOOKS[p.look].css;
    b.style.background = `linear-gradient(135deg, ${c1} 52%, ${c2} 52%)`;
    return b;
  }));
  const at = $('levels').scrollLeft;
  const same = $('levels').dataset.place === place.key;
  $('levels').dataset.place = place.key;
  $('levels').replaceChildren(...inside(place.key).map((l) => {
    const b = button(l.marathon ? `Marathon ${l.n - inside(place.key).filter((x) => !x.marathon).length}` : String(l.n), l === level, () => l !== level && choose(l.id), `${l.marathon ? 'Marathon' : `Level ${l.n}`}, ${l.name}`);
    b.classList.toggle('done', !!best[l.id]);
    return b;
  }));
  $('worlds').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (same) $('levels').scrollLeft = at;
  $('levels').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: same ? 'nearest' : 'center', block: 'nearest' });
}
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
$('next').addEventListener('click', () => { input.clear(); const next = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]; choose(next.id); });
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
  $('time').textContent = clock(game.time);
  $('speed').textContent = Math.round(game.speed);
}

window.mock = { view, choose, LEVELS, best, input, sound, get game() { return game; }, get level() { return level; }, hold: (on) => (paused = on) };
await view.ready();
setQuality(load('quality', 'balanced'));
await choose(load('level', LEVELS[0].id));
requestAnimationFrame(frame);
