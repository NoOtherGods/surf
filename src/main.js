import { buildMap } from './map.js';
import { LEVELS, WORLDS, buildLevel } from './levels.js';
import { medal, nextLevel, nextMedal, openLevels } from './campaign.js';
import { buildUtopia } from './utopia.js';
import { unpackMap } from './bsp.js';
import { Game, GHOST_EVERY } from './game.js';
import { TICK } from './physics.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Recorder } from './record.js';
import { Uploader } from './upload.js';
import { View } from './scene.js';

const $ = (id) => document.getElementById(id);
const KEY = 'thumbsurf.v1.';
const load = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(KEY + k)) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(KEY + k, JSON.stringify(v));
  } catch {}
};
const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

const prefs = { mode: 'one', sens: 0.22, flick: 2.5, sound: true, ghost: true, hands: true, rescue: true, guide: true, fps: false, course: null, code: '', learned: false, ...load('prefs', {}) };
prefs.course ??= prefs.learned ? 'sunset' : 'tutorial';
/** A course that ships with the game. */
const course = (id) => (id === 'sunset' || id === 'tutorial' ? buildMap(id) : buildLevel(id));
const levelOf = (id) => LEVELS.find((l) => l.id === id);
let map = course(prefs.course) ?? course('sunset');
// Times are kept per course and per control mode.
const bestKey = () => (map.id === 'sunset' ? '' : map.id + '.') + prefs.mode;
const bests = {};
const getBest = () => (bests[bestKey()] ??= load('best3.' + bestKey(), null));
// Every level's best in either control mode, kept apart from the ghosts so the
// level list does not have to read them all.
const times = load('times', {});
for (const mode of ['one', 'pro']) {
  const early = load('best3.arcadia.' + mode, null)?.time; // from before there was a campaign
  if (early && !(times.arcadia <= early)) times.arcadia = early;
}
const sound = new Sound();
const view = new View($('view'), map);
let dots = [];
let splits = [];
let topSpeed = 0;
let paused = false;
let lastContact = -1;
let splitTimer = 0;
let lastEvent = '';

const recorder = new Recorder();
const uploader = new Uploader();
// Only the deployed site can store runs.
const canRecord = /(^|\.)pages\.dev$|^localhost$/.test(location.hostname);

function endRecording(outcome) {
  const run = recorder.stop(outcome);
  if (!run || run.ticks < 50) return;
  uploader.add(run);
  uploader.flush();
}

const game = new Game(map, (event, data) => {
  record(event, data);
  if (event === 'restart') {
    splits = [];
    topSpeed = 0;
    lastContact = -1;
    $('split').textContent = '';
    showState();
    hint('');
  } else if (event === 'launch') {
    showState();
    view.hands.draw();
    if (map.id === 'tutorial') lesson(0);
    else if (levelOf(map.id)) hint(times[map.id] ? '' : levelOf(map.id).tip ?? '');
    else teach(prefs.mode === 'one' ? 'Drag left or right to steer.' : 'Hold D to stick to a ramp on your right.');
  } else if (event === 'ramp') {
    if (game.time - lastContact > 0.3) buzz(12);
    lastContact = game.time;
  } else if (event === 'stage') {
    stage(data);
  } else if (event === 'fall') {
    buzz(40);
    if (map.id === 'tutorial') lesson(game.stage, true);
    else if (!prefs.learned && map.id === 'sunset') hint(prefs.mode === 'one' ? 'Aim for the painted line.' : 'Hold the key that points into the ramp.');
  } else if (event === 'rescue') {
    buzz(40);
    $('split').textContent = 'Rescued';
    splitTimer = 1.5;
  } else if (event === 'finish') {
    finish(data);
  }
});

function record(event, data) {
  if (event === 'launch' && prefs.code && canRecord) {
    recorder.start(game, {
      map: map.id, mode: prefs.mode, sens: prefs.sens, flick: prefs.flick, rescue: game.rescue, guide: prefs.guide,
      touch: matchMedia('(pointer: coarse)').matches,
      screen: [innerWidth, innerHeight, devicePixelRatio],
    });
  } else if (event === 'restart') {
    endRecording(lastEvent === 'fall' ? 'fell' : 'quit');
  } else if (event === 'finish') {
    recorder.event('finish', data);
    endRecording('finished');
  } else if (event === 'checkpoint') {
    // A fall resets inside a tick; a second finger does it between ticks.
    if (lastEvent !== 'fall' && lastEvent !== 'rescue') recorder.event('reset');
  } else if (event !== 'launch') {
    recorder.event(event, event === 'ramp' ? data.index ?? data.kind : data);
  }
  lastEvent = event;
}

const input = new Input($('view'), {
  ready: () => game.state === 'ready',
  press: () => 'loading' in document.body.dataset || game.launch(),
  second: () => game.checkpoint(),
  release: () => sound.unlock(),
  thumb: (kind, e) => recorder.thumb(kind, e.timeStamp, e.clientX),
});

function showState() {
  document.body.dataset.state = game.state;
  $('result').hidden = game.state !== 'finished';
  if (game.state !== 'ready') return;
  const best = getBest();
  const level = levelOf(map.id);
  $('level-name').textContent = level ? `${WORLDS[level.world].name} ${level.n}: ${level.name}` : '';
  $('prompt').textContent = 'loading' in document.body.dataset ? 'Loading…' : matchMedia('(pointer: coarse)').matches ? 'Tap to jump in' : 'Click to jump in, move the mouse to steer';
  $('best').textContent = [best && `Best ${best.time.toFixed(2)}`, prefs.code && canRecord && 'recording runs'].filter(Boolean).join(', ');
}

function hint(text, title) {
  $('hint').replaceChildren();
  if (!text) return;
  const s = document.createElement('span');
  if (title) s.append(Object.assign(document.createElement('b'), { textContent: title }));
  s.append(text);
  $('hint').append(s);
}
const teach = (text) => hint(prefs.learned || map.id !== 'sunset' ? '' : text);

function stage({ stage: n, time }) {
  splits[n] = time;
  const best = getBest()?.splits?.[n];
  if (best != null) {
    const d = time - best;
    $('split').textContent = `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;
    splitTimer = 2;
  }
  if (map.id === 'tutorial') lesson(n);
  else if (levelOf(map.id)) {
    if (n > 0) hint('');
  } else if (prefs.mode === 'one') {
    teach(['Steer into the ramp to climb, away to drop and speed up.', 'Fly to the next painted line.', 'Smooth turns in the air build speed.'][n] ?? '');
  } else {
    teach(['Ride off the end, then switch to A.', 'Turn left with A, right with D.'][n] ?? '');
  }
}

// The keys to hold, for players who press them themselves.
const keyFor = (n) => (map.ramps[n].side > 0 ? 'D' : 'A');

/** What this stage of the tutorial teaches, or a tip after falling. */
function lesson(n, fell = false) {
  const { title, text, tip } = map.ramps[Math.max(0, n)].lesson;
  const next = map.ramps[n + 1]?.lesson;
  // After a fall the trouble was the jump to the next ramp, so help with that.
  const words = fell ? next?.tip ?? tip : text;
  hint(prefs.mode === 'pro' ? `${words} Hold ${keyFor(Math.max(0, n))}.` : words, `${Math.max(0, n) + 1}. ${title}`);
}

function finish({ time, falls }) {
  const old = getBest();
  const record = !old || time < old.time;
  if (record) {
    bests[bestKey()] = { time, splits, track: game.track };
    save('best3.' + bestKey(), bests[bestKey()]);
  }
  const level = levelOf(map.id);
  $('won').replaceChildren();
  if (level) {
    if (!(times[map.id] <= time)) times[map.id] = time;
    save('times', times);
    const won = medal(map.id, time);
    const up = nextMedal(map.id, time);
    $('won').append(badge(won), `${won[0].toUpperCase()}${won.slice(1)} medal${up ? `, ${up.name} at ${up.time.toFixed(2)}` : ''}`);
  }
  prefs.learned = true;
  save('prefs', prefs);
  hint('');
  $('verdict').textContent = !old
    ? 'First finish'
    : record
      ? `New best, by ${(old.time - time).toFixed(2)} s`
      : `${(time - old.time).toFixed(2)} s off your best`;
  $('final').textContent = time.toFixed(2);
  $('detail').textContent = `Top speed ${Math.round(topSpeed)} u/s, ${falls === 0 ? 'no falls' : falls === 1 ? '1 fall' : falls + ' falls'}`;
  $('next').hidden = !following();
  document.exitPointerLock?.();
  buzz([20, 40, 60]);
  showState();
}

function badge(name) {
  const dot = document.createElement('i');
  dot.className = `medal ${name}`;
  return dot;
}

const done = (id) => times[id] != null;
const following = () => nextLevel(map.id, done);

function showLevels(open) {
  paused = open;
  $('levels').hidden = !open;
  input.clear();
  if (!open) return;
  document.exitPointerLock?.();
  $('panel').hidden = true;
  const playable = openLevels(done);
  const golds = LEVELS.filter((l) => medal(l.id, times[l.id]) === 'gold').length;
  $('tally').textContent = `${LEVELS.filter((l) => times[l.id] != null).length} of ${LEVELS.length} finished, ${golds} gold`;
  $('worlds').replaceChildren(
    ...WORLDS.map((world, w) => {
      const box = document.createElement('div');
      box.dataset.world = world.theme;
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const level of LEVELS.filter((l) => l.world === w)) {
        const time = times[level.id];
        const button = document.createElement('button');
        button.id = 'map-' + level.id;
        button.disabled = !playable.has(level.id);
        const name = document.createElement('span');
        name.textContent = `${level.n}. ${level.name}`;
        const state = document.createElement('small');
        state.textContent = time != null ? time.toFixed(2) : button.disabled ? 'Locked' : 'New';
        button.append(name, state);
        const won = medal(level.id, time);
        if (won) {
          button.append(badge(won));
          button.setAttribute('aria-label', `${level.name}, ${time.toFixed(2)}, ${won} medal`);
        }
        button.addEventListener('click', () => pick(level.id));
        grid.append(button);
      }
      const title = document.createElement('h3');
      title.textContent = world.name;
      const about = document.createElement('p');
      about.textContent = world.about;
      box.append(title, about, grid);
      return box;
    }),
  );
  for (const b of $('levels').querySelectorAll('[id^=map-]')) b.classList.toggle('here', b.id === 'map-' + map.id);
  $('levels').querySelector('.here')?.scrollIntoView({ block: 'center' });
}

function pick(id) {
  if (id !== 'utopia' || loaded) showLevels(false);
  chooseCourse(id);
}

function restart() {
  input.clear();
  game.restart();
}

function applyPrefs() {
  document.body.dataset.mode = input.mode = prefs.mode;
  input.sens = prefs.sens;
  input.flick.boost = prefs.flick;
  $('flick').value = prefs.flick;
  $('flick-out').textContent = prefs.flick > 1 ? `up to ${prefs.flick}×` : 'Off';
  sound.enabled = prefs.sound;
  $('mode-' + prefs.mode).checked = true;
  $('sens').value = prefs.sens;
  $('sens-out').textContent = `${Math.round(prefs.sens * 100)}° per 100 px`;
  $('sound').checked = prefs.sound;
  $('ghost').checked = prefs.ghost;
  $('hands').checked = view.showHands = prefs.hands;
  $('rescue').checked = game.wantRescue = prefs.rescue; // from the next run
  $('guide').checked = view.showGuide = prefs.guide;
  $('fps').checked = prefs.fps;
  $('meter').hidden = !prefs.fps;
  save('prefs', prefs);
}

function showCourse() {
  $('dots').innerHTML = '<i></i>'.repeat(map.sections);
  dots = [...$('dots').children];
  document.body.dataset.map = map.id;
  document.body.dataset.theme = map.theme ?? '';
}

let loaded = null; // the converted utopia, once fetched
let wanted = 'sunset';

async function chooseCourse(id) {
  wanted = id;
  if (id === 'utopia' && !loaded) {
    $('map-status').textContent = 'Loading surf_utopia…';
    document.body.dataset.loading = '';
    showState();
    try {
      const r = await fetch('/api/maps/utopia', { headers: { 'x-track-code': prefs.code } });
      if (!r.ok) throw new Error(r.status);
      loaded = buildUtopia(await unpackMap(await r.text()));
    } catch {
      $('map-status').textContent = 'surf_utopia did not load. Try again.';
      if (wanted === id) showCourse();
      return;
    } finally {
      delete document.body.dataset.loading;
      showState();
    }
    if (wanted !== id) return; // changed their mind while it loaded
  }
  if (id === 'utopia' && !$('levels').hidden) showLevels(false);
  if (levelOf(id)) {
    // A big level takes a moment to build on a phone, so say so first.
    document.body.dataset.loading = '';
    showState();
    await new Promise((r) => setTimeout(r, 50));
    delete document.body.dataset.loading;
    if (wanted !== id) return;
  }
  $('map-status').textContent = '';
  prefs.course = id;
  save('prefs', prefs);
  input.clear();
  game.restart(); // ends a recording under the old course
  map = course(id) ?? loaded;
  view.setMap(map);
  game.setMap(map);
  window.surf.map = map;
  showCourse();
  showState();
}

function showRecording(message) {
  // surf_utopia may not be shared publicly, so only the code opens it.
  $('utopia').hidden = !canRecord || !prefs.code;
  $('record-row').hidden = $('record-status').hidden = !canRecord;
  $('record').checked = !!prefs.code;
  $('code-form').hidden = true;
  $('record-status').textContent = message ?? (prefs.code ? 'Every run on this device is saved for analysis.' : '');
}

async function useCode(code) {
  const result = await uploader.check(code);
  if (result === 'ok') {
    prefs.code = uploader.code = code;
    save('prefs', prefs);
    showRecording();
    showState();
    uploader.flush();
    if (prefs.course !== map.id) chooseCourse(prefs.course);
  } else {
    $('record-status').textContent = result === 'wrong' ? 'That code is not right.' : 'Could not reach the site. Try again.';
  }
}

$('record').addEventListener('change', (e) => {
  if (e.target.checked) {
    $('code-form').hidden = false;
    $('record-status').textContent = '';
    $('code').focus();
    return;
  }
  prefs.code = uploader.code = '';
  recorder.stop();
  uploader.clear();
  if (map.id === 'utopia' || wanted === 'utopia') chooseCourse('sunset');
  loaded = null;
  save('prefs', prefs);
  showRecording();
  showState();
});
$('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  useCode($('code').value.trim().toLowerCase());
});
uploader.onStatus = (waiting) => {
  if (prefs.code) showRecording(waiting ? `${waiting} ${waiting === 1 ? 'run' : 'runs'} waiting to send.` : undefined);
};
// If the page goes away mid-run, keep what there is. A longer copy replaces it.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  const partial = recorder.pack('left');
  if (partial?.ticks >= 50) uploader.add(partial);
});

function openPanel(open) {
  paused = open;
  $('levels').hidden = true;
  $('panel').hidden = !open;
  if (open) document.exitPointerLock?.();
  input.clear();
}

$('restart').addEventListener('click', restart);
$('again').addEventListener('click', restart);
$('next').addEventListener('click', () => chooseCourse(following().id));
$('open-levels').addEventListener('click', () => showLevels(true));
$('all-levels').addEventListener('click', () => showLevels(true));
$('levels-close').addEventListener('click', () => showLevels(false));
$('settings').addEventListener('click', () => openPanel($('panel').hidden));
$('close').addEventListener('click', () => openPanel(false));
for (const mode of ['one', 'pro']) {
  $('mode-' + mode).addEventListener('change', () => {
    prefs.mode = mode;
    applyPrefs();
    restart(); // a run belongs to one mode only
  });
}
for (const id of ['tutorial', 'sunset', 'utopia']) $('map-' + id).addEventListener('click', () => pick(id));
$('sens').addEventListener('input', (e) => {
  prefs.sens = Number(e.target.value);
  applyPrefs();
});
$('flick').addEventListener('input', (e) => {
  prefs.flick = Number(e.target.value);
  applyPrefs();
});
for (const k of ['sound', 'ghost', 'hands', 'rescue', 'guide', 'fps']) {
  $(k).addEventListener('change', (e) => {
    prefs[k] = e.target.checked;
    applyPrefs();
    sound.unlock();
  });
}
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && paused) $('levels').hidden ? openPanel(false) : showLevels(false);
  if (paused || e.target.closest?.('button')) return;
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyE') game.checkpoint();
  if (e.code === 'Space' && !('loading' in document.body.dataset)) game.launch();
});

function ghostAt(time) {
  const track = prefs.ghost && game.state === 'running' ? getBest()?.track : null;
  if (!track) return null;
  const f = time / (TICK * GHOST_EVERY);
  const i = Math.floor(f) * 3;
  if (i + 5 >= track.length) return null;
  const t = f % 1;
  return [0, 1, 2].map((k) => track[i + k] + (track[i + 3 + k] - track[i + k]) * t);
}

let last = performance.now();
let bank = 0;
let previous = game.pos;
let frames = 0;

// Only touch the page when something changed; layout is not free on a phone.
const shown = {};
function put(id, value) {
  if (shown[id] === value) return;
  shown[id] = value;
  $(id).textContent = value;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;

  if (!paused) {
    bank += dt;
    const ticks = Math.floor(bank / TICK);
    if (ticks > 0) {
      bank -= ticks * TICK;
      // Spread the thumb's movement over the ticks it covers, so air strafing
      // is as smooth at 60 fps as at 120.
      // Rounded to what the recording stores, so replays match exactly.
      const dyaw = Math.fround(input.takeTurn() / ticks);
      if (game.state === 'running') recorder.frame(dt * 1000);
      for (let i = 0; i < ticks; i++) {
        previous = game.pos;
        game.teleported = false;
        const move = { dyaw, touching: input.touching, keys: input.keys };
        if (game.state === 'running') recorder.tick(move);
        game.tick(move);
        recorder.after(game);
        if (game.teleported) previous = game.pos;
      }
      if (game.state === 'running') topSpeed = Math.max(topSpeed, game.speed);
    }
  }

  if (game.teleported) previous = game.pos;
  const a = bank / TICK;
  const pos = game.pos.map((c, i) => previous[i] + (c - previous[i]) * a);
  view.render(game, pos, game.yaw + input.turn, ghostAt(game.time), dt || 0.001);

  if (splitTimer > 0 && (splitTimer -= dt) <= 0) $('split').textContent = '';
  $('padA').classList.toggle('on', input.keys === -1);
  $('padD').classList.toggle('on', input.keys === 1);
  if (++frames % 4) return; // the rest is readable at 15 Hz
  sound.update(paused || game.state !== 'running' ? 0 : game.speed, !!game.rampNormal);
  put('time', game.time.toFixed(2));
  put('speed', Math.round(game.speed));
  $('speedo').classList.toggle('gain', game.state === 'running' && game.gain > 15);
  dots.forEach((d, i) => d.classList.toggle('on', i <= game.stage));
  if (prefs.fps) put('meter', `${view.fps} fps, ${view.canvas.width} × ${view.canvas.height}`);
}

applyPrefs();
showCourse();
showRecording();
showState();
uploader.code = prefs.code;
uploader.flush();
window.surf = { game, map, input }; // for tests and the console
requestAnimationFrame(frame);

if (prefs.code && canRecord && prefs.course === 'utopia') chooseCourse('utopia');

const linked = location.hash.match(/^#track-([a-z0-9]+)$/);
if (linked && canRecord) {
  // Drop the code from the address so sharing the page doesn't share it.
  history.replaceState(null, '', location.pathname);
  useCode(linked[1]);
}
