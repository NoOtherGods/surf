import { buildMap } from './map.js';
import { LEVELS, WORLDS, buildLevel } from './levels.js';
import { ALL_STARS, addRun, goalsOf, medal, nextLevel, nextMedal, openLevels, rebuilt, starsBefore, starsOf, targetOf } from './campaign.js';
import { ITEMS, TIERS, TRAILS, earnedBefore, itemOf, newTrails, nextTrail, openCase, trailOf, worn } from './unlocks.js';
import { spin } from './case.js';
import { buildUtopia } from './utopia.js';
import { unpackMap } from './bsp.js';
import { Game, GHOST_EVERY } from './game.js';
import { TICK } from './physics.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Recorder } from './record.js';
import { Uploader } from './upload.js';
import { View } from './scene.js';
import { NEWEST, boardOf, layoutOf } from './boards.js';
import { pictures } from './gallery.js';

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
const forget = (k) => {
  try {
    localStorage.removeItem(KEY + k);
  } catch {}
};
const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

const prefs = { mode: 'one', sens: 0.22, flick: 2.5, sfx: 70, loud: 80, style: 'synthwave', wear: {}, ghost: true, hands: true, size: 80, putBack: false, way: null, fps: false, course: null, code: '', share: true, player: '', name: '', learned: false, ...load('prefs', {}) };
// Who this is on the leaderboard: a random id that says nothing about the player.
prefs.player ||= 'p' + Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 36).toString(36)).join('');
if (prefs.music === false) prefs.style = 'off'; // from when music was only on or off
if (prefs.sound === false) prefs.sfx = 0;
// The guide line is for the tutorial, unless someone asks for it elsewhere or
// turned it off. It used to be on for everyone who had not.
if (prefs.guide === false) prefs.way = false;
delete prefs.guide;
if (!['synthwave', 'trance', 'off'].includes(prefs.style)) prefs.style = 'synthwave';
delete prefs.rescue; // was on for everyone; now nothing but the ground resets a run
delete prefs.music;
delete prefs.sound;
prefs.course ??= prefs.learned ? 'sunset' : 'tutorial';
/** A course that ships with the game. */
const course = (id) => (id === 'sunset' || id === 'tutorial' ? buildMap(id) : buildLevel(id));
const levelOf = (id) => LEVELS.find((l) => l.id === id);
let map = course(prefs.course) ?? course('sunset');
// Times are kept per course and per control mode.
// Some levels have been rebuilt, so their older ghosts no longer fit.
const bestKey = () => (map.id === 'sunset' ? '' : map.id + (levelOf(map.id) ? `.${layoutOf(map.id)}.` : '.')) + prefs.mode;
const bests = {};
const getBest = () => (bests[bestKey()] ??= load('best3.' + bestKey(), null));
// What has been achieved in every level, in either control mode.
let results = load('results', null) ?? Object.fromEntries(Object.keys(load('times', {})).map((id) => [id, { done: true }]));
if (load('best3.arcadia.one', null) || load('best3.arcadia.pro', null)) results.arcadia ??= { done: true };
// The most stars there have ever been. Streaks go by this, so what is open stays open.
let most = load('stars', 0);
const layout = load('layout', 2);
if (layout < NEWEST) {
  // Levels were rebuilt: what is finished stays finished, but their old times and medals go.
  most = Math.max(most, starsBefore(results, layout));
  save('stars', most);
  results = rebuilt(results, layout);
  save('results', results);
  for (const { id } of LEVELS) for (let n = 2; n < layoutOf(id); n++) for (const mode of ['one', 'pro']) forget(`best3.${id}.${n}.${mode}`);
  save('layout', NEWEST);
}
most = Math.max(most, starsOf(results));

// What has come out of cases, and how many are still shut. Levels finished
// before there were cases each count for one, and what stars had opened stays.
const loot = load('loot', null) ?? { owned: earnedBefore(most), shut: Object.values(results).filter((r) => r.done).length };
// Something no longer made turns back into a case.
const kept = loot.owned.filter(itemOf);
loot.shut += loot.owned.length - kept.length;
if (kept.length < loot.owned.length) save('loot', Object.assign(loot, { owned: kept }));
if (prefs.wear.knife && !itemOf(prefs.wear.knife) && !prefs.wear.knife.includes('/')) prefs.wear = { ...prefs.wear, knife: `butterfly/${prefs.wear.knife}` };
const sound = new Sound();
const view = new View($('view'), map);
let dots = [];
let splits = [];
let paused = false;
let lastContact = -1;
let splitTimer = 0;
let hintTimer = 0;
let lastEvent = '';

let lastRun = null;
const recorder = new Recorder();
const uploader = new Uploader();
// Only the deployed site can store runs.
const canRecord = /(^|\.)pages\.dev$|^localhost$/.test(location.hostname);

function endRecording(outcome) {
  const run = recorder.stop(outcome);
  lastRun = run?.id;
  if (!run || run.ticks < 50) return;
  uploader.add(run);
  uploader.flush();
}

const game = new Game(map, (event, data) => {
  record(event, data);
  if (event === 'restart') {
    splits = [];
    lastContact = -1;
    $('split').textContent = '';
    showState();
    hint('');
  } else if (event === 'launch') {
    showState();
    view.hands.draw();
    if (map.id === 'tutorial') lesson(0);
    else if (levelOf(map.id)) hint(results[map.id]?.time ? '' : levelOf(map.id).tip ?? '');
    else teach(prefs.mode === 'one' ? 'Drag left or right to steer.' : 'Hold D to stick to a ramp on your right.');
  } else if (event === 'ramp') {
    if (game.time - lastContact > 0.3) buzz(12);
    lastContact = game.time;
    sound.land(game.landed.flight, game.landed.lost);
    if (game.landed.flight > 0.5) buzz(25);
  } else if (event === 'hop') {
    buzz(8);
    sound.hop();
  } else if (event === 'stage') {
    stage(data);
  } else if (event === 'fall') {
    buzz(40);
    sound.fall();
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
  if (event === 'launch' && canRecord && (prefs.share || prefs.code)) {
    recorder.start(game, {
      map: map.id, board: boardOf(map.id), mode: prefs.mode, sens: prefs.sens, flick: prefs.flick, rescue: game.rescue, guide: view.showGuide,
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
  } else if (event !== 'launch' && event !== 'hop') {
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
  if (game.state !== 'finished') {
    stopCase?.();
    stopCase = null;
  }
  if (game.state !== 'ready') return;
  const best = getBest();
  const level = levelOf(map.id);
  $('level-name').textContent = level ? `${WORLDS[level.world].name} ${level.n}: ${level.name}` : '';
  $('prompt').textContent = 'loading' in document.body.dataset ? 'Loading…' : matchMedia('(pointer: coarse)').matches ? 'Tap to jump in' : 'Click to jump in, move the mouse to steer';
  $('best').textContent = [best && `Best ${best.time.toFixed(2)}`, prefs.code && canRecord && 'private code on'].filter(Boolean).join(', ');
}

/** Says up front that runs are shared, until a run or two have been. */
function showNotice() {
  $('notice').textContent = canRecord && prefs.share && !prefs.told ? 'Your runs are saved for the leaderboard. You can turn that off in settings.' : '';
}

function hint(text, title) {
  $('hint').replaceChildren();
  if (!text) return;
  const s = document.createElement('span');
  if (title) s.append(Object.assign(document.createElement('b'), { textContent: title }));
  s.append(text);
  $('hint').append(s);
  // Long enough to read once, then out of the way.
  hintTimer = Math.min(2.8, 1 + `${title ?? ''} ${text}`.split(/\s+/).length * 0.15);
}
// Nothing but the ground resets a run, so on a long fall say how to go back sooner.
let falling = 0;
function helpBack(dt) {
  if (game.state !== 'running' || !game.lost || game.vel[1] > 0) {
    falling = 0;
    return;
  }
  const before = falling;
  falling += dt;
  if (before < 1.2 && falling >= 1.2) {
    if (!matchMedia('(pointer: coarse)').matches) hint('Press E to go back.');
    else if (prefs.mode === 'one') hint('Tap with a second finger to go back.');
  }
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

function finish({ time, falls, top }) {
  const old = getBest();
  const record = !old || time < old.time;
  if (record) {
    bests[bestKey()] = { time, splits, track: game.track };
    save('best3.' + bestKey(), bests[bestKey()]);
  }
  const level = levelOf(map.id);
  $('won').replaceChildren();
  $('goals').replaceChildren();
  $('earned').textContent = $('rank').textContent = '';
  $('see-board').hidden = !canRecord || map.id === 'utopia';
  prefs.told = true;
  showNotice();
  if (level) {
    const before = starsOf(results);
    const had = results[map.id];
    results[map.id] = addRun(map.id, had, { time, falls, top });
    save('results', results);
    const after = starsOf(results);
    $('goals').replaceChildren(...goalsOf(map.id).map((g, i) => {
      const li = document.createElement('li');
      li.className = results[map.id].goals[i] ? 'met' : '';
      li.textContent = g.text + (g.met({ time, falls, top }) && !had?.goals?.[i] ? ', done!' : '');
      return li;
    }));
    const opened = newTrails(most, after);
    most = Math.max(most, after);
    save('stars', most);
    const ahead = nextTrail(most);
    $('earned').textContent = opened.length
      ? `New speed streaks: ${opened.map((i) => i.name).join(', ')}. Find them in the locker.`
      : `${after > before ? `+${after - before} stars. ` : ''}${ahead ? `${ahead.stars - after} more for ${ahead.name} streaks.` : ''}`;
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
  $('detail').textContent = `Top speed ${Math.round(top)} u/s, ${falls === 0 ? 'no falls' : falls === 1 ? '1 fall' : falls + ' falls'}`;
  $('next').hidden = !following();
  document.exitPointerLock?.();
  sound.finish(level ? medal(map.id, time) === 'gold' : record);
  buzz([20, 40, 60]);
  showState();
  $('result').scrollTop = 0;
  loot.shut++;
  save('loot', loot);
  offerCase();
}

let stopCase = null;

/** Puts a shut case on the finish screen, to open with a tap. Left alone, it waits in the locker. */
function offerCase() {
  if (!openCase(loot.owned)) return;
  const box = $('case');
  const button = document.createElement('button');
  button.className = 'shut';
  button.id = 'case-open';
  button.innerHTML = '<svg viewBox="0 0 120 84" aria-hidden="true"><path d="M45 18v-8h30v8" fill="none" stroke="#ffd24a" stroke-width="6"/><rect x="6" y="18" width="108" height="60" rx="8" fill="#5a3a6c"/><path d="M6 44h108" stroke="#1d1024" stroke-width="4"/><path d="M24 18v60M96 18v60" stroke="#472c56" stroke-width="8"/><rect x="50" y="36" width="20" height="20" rx="4" fill="#ffd24a"/></svg><b>Tap to open your case</b>';
  button.addEventListener('click', () => unbox(box));
  box.replaceChildren(button);
  box.hidden = false;
  stopCase = () => {
    box.hidden = true;
    box.replaceChildren();
  };
}

/** Opens the next shut case. It is owned at once; the strip is for show. */
function unbox(box, after = () => {}) {
  stopCase?.();
  stopCase = null;
  const item = loot.shut > 0 ? openCase(loot.owned) : null;
  loot.shut = item ? loot.shut - 1 : 0;
  if (item) loot.owned = [...loot.owned, item.id];
  save('loot', loot);
  if (!item) return after();
  stopCase = spin(box, item, {
    tick: () => sound.tick(),
    won: () => {
      sound.prize(item.tier);
      buzz(item.tier === 4 ? [40, 50, 40, 50, 120] : 40);
      after();
    },
    use: () => {
      prefs.wear = { ...prefs.wear, [item.slot]: item.id };
      save('prefs', prefs);
      wear();
      after();
    },
  });
}


function badge(name) {
  const dot = document.createElement('i');
  dot.className = `medal ${name}`;
  return dot;
}

const done = (id) => !!results[id]?.done;
const following = () => nextLevel(map.id, done);

function showLevels(open) {
  paused = open;
  $('levels').hidden = !open;
  input.clear();
  if (!open) return;
  document.exitPointerLock?.();
  $('panel').hidden = true;
  const playable = openLevels(done);
  $('tally').textContent = `${LEVELS.filter((l) => done(l.id)).length} of ${LEVELS.length} finished, ${starsOf(results)} of ${ALL_STARS} stars`;
  $('worlds').replaceChildren(
    ...WORLDS.map((world, w) => {
      const box = document.createElement('div');
      box.dataset.world = world.theme;
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const level of LEVELS.filter((l) => l.world === w)) {
        const { time, goals } = results[level.id] ?? {};
        const button = document.createElement('button');
        button.id = 'map-' + level.id;
        button.disabled = !playable.has(level.id);
        const name = document.createElement('span');
        name.textContent = `${level.n}. ${level.name}`;
        const state = document.createElement('small');
        state.textContent = time != null ? time.toFixed(2) : button.disabled ? 'Locked' : done(level.id) ? 'Rebuilt' : 'New';
        button.append(name, state);
        if (goals) {
          const pips = document.createElement('span');
          pips.className = 'pips';
          for (const met of goals.slice(0, 2)) pips.append(Object.assign(document.createElement('i'), { className: met ? 'met' : '' }));
          button.append(pips);
        }
        const won = medal(level.id, time);
        if (won) {
          button.append(badge(won));
          button.setAttribute('aria-label', `${level.name}, ${time.toFixed(2)}, ${won} medal, ${goals.slice(0, 2).filter(Boolean).length} of 2 goals`);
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

/** Dresses the hands and the streaks in whatever is chosen. */
function wear() {
  view.hands.wear({ ...worn('knife', prefs.wear.knife, loot.owned), ...worn('gloves', prefs.wear.gloves, loot.owned) });
  view.effects.setColours(trailOf(prefs.wear.trail, most).colours);
}

function showLocker(open) {
  paused = open;
  $('locker').hidden = !open;
  input.clear();
  stopCase?.();
  stopCase = null;
  if (!open) return;
  $('odds').textContent = 'Every level you finish gives a case. No repeats.';
  fillLocker();
}

function fillLocker() {
  $('open-case').hidden = !loot.shut;
  $('open-case').disabled = false;
  $('open-case').textContent = `Open a case (${loot.shut} left)`;
  const stars = starsOf(results);
  const ahead = nextTrail(most);
  const owned = ITEMS.filter((i) => loot.owned.includes(i.id)).sort((a, b) => b.tier - a.tier);
  const shots = pictures(owned);
  const at = $('locker').scrollTop;

  const shelf = (title, about, slot, items, wearing) => {
    const box = document.createElement('div');
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const item of items) {
      const button = document.createElement('button');
      button.className = `item${item === wearing ? ' here' : ''}`;
      button.id = `wear-${item.id}`;
      button.disabled = item.stars > most;
      const picture = document.createElement(item.colours ? 'i' : 'img');
      const small = document.createElement('small');
      if (item.colours) {
        picture.className = 'swatch';
        picture.style.background = item.colours.length > 1 ? `linear-gradient(90deg,${item.colours.join()})` : item.colours[0];
        small.textContent = button.disabled ? `${item.stars} stars` : item === wearing ? 'In use' : 'Use';
      } else {
        Object.assign(picture, { alt: '', src: shots.get(item.id) });
        button.style.setProperty('--tier', TIERS[item.tier].colour);
        small.textContent = item === wearing ? 'In use' : item.slot === 'knife' ? item.name : TIERS[item.tier].name;
      }
      button.append(picture, Object.assign(document.createElement('span'), { textContent: item.finish ?? item.name }), small);
      button.addEventListener('click', () => {
        prefs.wear = { ...prefs.wear, [slot]: item.id };
        save('prefs', prefs);
        wear();
        fillLocker();
      });
      grid.append(button);
    }
    box.append(Object.assign(document.createElement('h3'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: about }), grid);
    return box;
  };
  const kept = (slot) => {
    const mine = owned.filter((i) => i.slot === slot);
    return [`${mine.length} of ${ITEMS.filter((i) => i.slot === slot).length} found`, slot, mine, worn(slot, prefs.wear[slot], loot.owned)];
  };
  $('slots').replaceChildren(
    shelf('Knives', ...kept('knife')),
    shelf('Gloves', ...kept('gloves')),
    shelf('Speed streaks', `${stars} stars${ahead ? `, ${ahead.stars - stars} more for ${ahead.name}` : ''}`, 'trail', TRAILS, trailOf(prefs.wear.trail, most)),
  );
  $('locker').scrollTop = at;
}
$('open-case').addEventListener('click', () => {
  $('open-case').disabled = true;
  unbox($('case-box'), fillLocker);
});

let asked = 0; // which question to the server is the latest

async function showBoard(open, level, kind) {
  paused = open;
  $('board').hidden = !open;
  input.clear();
  if (!open) return;
  document.exitPointerLock?.();
  $('panel').hidden = true;
  const list = $('board-level');
  if (!list.children.length) {
    const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });
    list.append(option('all', 'All levels'));
    for (const [w, { name }] of WORLDS.entries()) {
      const group = Object.assign(document.createElement('optgroup'), { label: name });
      group.append(...LEVELS.filter((l) => l.world === w).map((l) => option(l.id, `${l.n}. ${l.name}`)));
      list.append(group);
    }
    list.append(option('tutorial', 'Tutorial'), option('sunset', 'Sunset'));
  }
  if (level) list.value = level;
  if (kind) $('kind-' + kind).checked = true;
  // Times on different levels can't be compared.
  if (list.value === 'all') $('kind-top').checked = true;
  $('kind-time').disabled = list.value === 'all';
  $('kind-time').parentElement.style.opacity = list.value === 'all' ? 0.45 : 1;
  const by = $('kind-time').checked ? 'time' : 'top';
  const mine = ++asked;
  $('places').replaceChildren();
  $('board-status').textContent = 'Loading…';
  let data;
  try {
    data = await uploader.board(list.value === 'all' ? 'all' : boardOf(list.value), by);
  } catch {
    if (mine === asked) $('board-status').textContent = 'Could not reach the leaderboard. Try again in a moment.';
    return;
  }
  if (mine !== asked) return; // they have already picked something else
  if (data.name) prefs.name = data.name;
  if (document.activeElement !== $('name')) $('name').value = prefs.name;
  const rows = data.me && data.me.rank > data.rows.length ? [...data.rows, data.me] : data.rows;
  $('places').replaceChildren(...rows.map((row) => {
    const li = document.createElement('li');
    li.className = row.me ? 'me' : '';
    const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    const who = el('span', row.name);
    const where = list.value === 'all' ? levelOf(row.board.split('.')[0])?.name ?? (row.board === 'sunset' ? 'Sunset' : 'Tutorial') : '';
    const note = [row.me && 'You', where, row.mode === 'pro' && 'Pro controls'].filter(Boolean).join(', ');
    if (note) who.append(el('small', note));
    li.append(el('b', row.rank), who, el('b', by === 'time' ? row.value.toFixed(2) : Math.round(row.value)));
    return li;
  }));
  $('board-status').textContent = !rows.length
    ? 'Nobody has finished this one yet. Be the first.'
    : !prefs.share && !prefs.code
      ? 'Your runs are not shared, so they do not count here. Turn on sharing in settings.'
      : data.me ? '' : 'Finish a level to get on the board.';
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
  sound.effects = prefs.sfx / 100;
  sound.loud = prefs.loud / 100;
  sound.mix();
  view.hands.size = prefs.size / 100;
  $('size').value = prefs.size;
  $('size-out').textContent = `${prefs.size}%`;
  for (const k of ['sfx', 'loud']) {
    $(k).value = prefs[k];
    $(k + '-out').textContent = prefs[k] ? `${prefs[k]}%` : 'Off';
  }
  sound.style = prefs.style;
  $('style-' + prefs.style).checked = true;
  $('mode-' + prefs.mode).checked = true;
  $('sens').value = prefs.sens;
  $('sens-out').textContent = `${Math.round(prefs.sens * 100)}° per 100 px`;
  $('ghost').checked = prefs.ghost;
  $('hands').checked = view.showHands = prefs.hands;
  $('rescue').checked = game.wantRescue = prefs.putBack; // from the next run
  showWay();
  $('fps').checked = prefs.fps;
  $('meter').hidden = !prefs.fps;
  save('prefs', prefs);
}

/** The guide line: on in the tutorial, elsewhere only when asked for. */
function showWay() {
  $('guide').checked = view.showGuide = prefs.way ?? map.id === 'tutorial';
}

function showCourse() {
  showWay();
  $('dots').innerHTML = '<i></i>'.repeat(Math.min(14, map.sections));
  dots = [...$('dots').children];
  document.body.dataset.map = map.id;
  document.body.dataset.theme = sound.theme = map.theme ?? '';
  sound.target = levelOf(map.id) ? targetOf(map.id) : map.id === 'utopia' ? 2800 : 1500;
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

function showSharing(message) {
  uploader.share = canRecord && prefs.share;
  uploader.code = canRecord ? prefs.code : '';
  uploader.player = prefs.player;
  // surf_utopia may not be shared publicly, so only the code opens it.
  $('utopia').hidden = !canRecord || !prefs.code;
  $('open-board').hidden = $('share-row').hidden = $('share-status').hidden = $('code-row').hidden = !canRecord;
  $('share').checked = prefs.share;
  $('share-status').textContent = message ?? (prefs.share
    ? 'Sends how you steered, your times, your screen size and frame rate, under the name you pick. Nothing else about you.'
    : prefs.code ? 'Off, but the private code still sends your runs.' : 'Off. Nothing is sent.');
  $('code-form').hidden = !!prefs.code;
  $('code-off').hidden = !prefs.code;
  $('code-status').textContent = prefs.code ? 'On. surf_utopia is in Levels, and every run is sent.' : '';
  showNotice();
}

async function useCode(code) {
  const result = await uploader.check(code);
  if (result === 'ok') {
    prefs.code = code;
    save('prefs', prefs);
    showSharing();
    showState();
    uploader.flush();
    if (prefs.course !== map.id) chooseCourse(prefs.course);
  } else {
    $('code-status').textContent = result === 'wrong' ? 'That code is not right.' : 'Could not reach the site. Try again.';
  }
}

$('share').addEventListener('change', (e) => {
  prefs.share = e.target.checked;
  if (!prefs.share && !prefs.code) uploader.clear();
  save('prefs', prefs);
  showSharing();
  if (prefs.share) return;
  // Turning it off can also take back what was sent.
  const erase = Object.assign(document.createElement('button'), { className: 'plain', id: 'erase', textContent: 'Also delete my name, times and runs' });
  erase.addEventListener('click', async () => {
    erase.disabled = true;
    try {
      await uploader.forget();
      prefs.name = '';
      save('prefs', prefs);
      showSharing('Deleted. Nothing is sent.');
    } catch {
      showSharing('Could not reach the site, so nothing was deleted. Turn sharing on and off to try again.');
    }
  });
  $('share-status').append(erase);
});
$('code-off').addEventListener('click', () => {
  prefs.code = '';
  uploader.clear();
  if (map.id === 'utopia' || wanted === 'utopia') chooseCourse('sunset');
  loaded = null;
  save('prefs', prefs);
  showSharing();
  showState();
});
$('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  useCode($('code').value.trim().toLowerCase());
});
uploader.onStatus = (waiting) => {
  if (waiting) showSharing(`${waiting} ${waiting === 1 ? 'run' : 'runs'} waiting to send.`);
};
uploader.onRank = ({ run, rank, of }) => {
  if (run !== lastRun || game.state !== 'finished' || !rank) return;
  $('rank').textContent = `Your best is number ${rank} of ${of} in the world`;
};
$('open-board').addEventListener('click', () => showBoard(true, 'all', 'top'));
$('see-board').addEventListener('click', () => showBoard(true, map.id, 'time'));
$('board-close').addEventListener('click', () => showBoard(false));
for (const id of ['board-level', 'kind-top', 'kind-time']) $(id).addEventListener('change', () => showBoard(true));
$('name-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('name').blur();
  $('name-status').textContent = 'Saving…';
  try {
    const name = await uploader.rename($('name').value);
    $('name-status').textContent = name ? 'Saved' : 'Pick another name, 2 to 16 letters or numbers.';
    if (!name) return;
    prefs.name = name;
    save('prefs', prefs);
    showBoard(true);
  } catch {
    $('name-status').textContent = 'Could not reach the site. Try again.';
  }
});
// If the page goes away mid-run, keep what there is. A longer copy replaces it.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  const partial = recorder.pack('left');
  if (partial?.ticks >= 50) uploader.add(partial);
});

function openPanel(open) {
  paused = open;
  $('levels').hidden = $('locker').hidden = $('board').hidden = true;
  $('panel').hidden = !open;
  if (open) document.exitPointerLock?.();
  input.clear();
}

$('restart').addEventListener('click', restart);
$('again').addEventListener('click', restart);
$('next').addEventListener('click', () => chooseCourse(following().id));
$('open-levels').addEventListener('click', () => showLevels(true));
$('all-levels').addEventListener('click', () => showLevels(true));
$('open-locker').addEventListener('click', () => showLocker(true));
$('locker-close').addEventListener('click', () => showLocker(false));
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
for (const style of ['synthwave', 'trance', 'off']) {
  $('style-' + style).addEventListener('change', () => {
    prefs.style = style;
    applyPrefs();
    sound.unlock();
  });
}
$('size').addEventListener('input', (e) => {
  prefs.size = Number(e.target.value);
  applyPrefs();
});
for (const k of ['sfx', 'loud']) {
  $(k).addEventListener('input', (e) => {
    prefs[k] = Number(e.target.value);
    applyPrefs();
    sound.unlock();
  });
}
$('sfx').addEventListener('change', () => sound.land(0.8, 0)); // hear what it changed
for (const k of ['ghost', 'hands', 'rescue', 'guide', 'fps']) {
  $(k).addEventListener('change', (e) => {
    prefs[{ guide: 'way', rescue: 'putBack' }[k] ?? k] = e.target.checked;
    applyPrefs();
    sound.unlock();
  });
}
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' && paused) !$('levels').hidden ? showLevels(false) : !$('locker').hidden ? showLocker(false) : !$('board').hidden ? showBoard(false) : openPanel(false);
  if (paused || e.target.closest?.('button,input,select')) return;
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
    }
  }

  helpBack(paused ? 0 : dt);

  if (game.teleported) previous = game.pos;
  const a = bank / TICK;
  const pos = game.pos.map((c, i) => previous[i] + (c - previous[i]) * a);
  view.render(game, pos, game.yaw + input.turn, ghostAt(game.time), dt || 0.001);

  if (hintTimer > 0 && !paused && (hintTimer -= dt) <= 0) $('hint').firstChild?.classList.add('gone');
  if (splitTimer > 0 && (splitTimer -= dt) <= 0) $('split').textContent = '';
  $('padA').classList.toggle('on', input.keys === -1);
  $('padD').classList.toggle('on', input.keys === 1);
  if (++frames % 4) return; // the rest is readable at 15 Hz
  sound.update(paused || game.state !== 'running' ? 0 : game.speed, !!game.rampNormal, !paused && game.state === 'running');
  if (!$('panel').hidden) put('music-status', prefs.style === 'off' || !prefs.loud ? 'No music.' : !sound.tune || sound.tune.loading ? 'Making the music…' : `Playing: ${sound.tune.title}`);
  put('time', game.time.toFixed(2));
  put('speed', Math.round(game.speed));
  $('speedo').classList.toggle('gain', game.state === 'running' && game.gain > 15);
  dots.forEach((d, i) => d.classList.toggle('on', (i + 1) / dots.length <= (game.stage + 1) / map.sections));
  if (prefs.fps) put('meter', `${view.fps} fps, ${view.canvas.width} × ${view.canvas.height}`);
}

applyPrefs();
wear();
showCourse();
showSharing();
showState();
uploader.flush();
window.surf = { game, map, input }; // for tests and the console
save('prefs', prefs); // keeps a new player the same player
requestAnimationFrame(frame);

if (prefs.code && canRecord && prefs.course === 'utopia') chooseCourse('utopia');

const linked = location.hash.match(/^#track-([a-z0-9]+)$/);
if (linked && canRecord) {
  // Drop the code from the address so sharing the page doesn't share it. But an
  // iPhone's home screen app only knows the address it was added from, so in
  // Safari the code stays, and the manifest, which would override it, goes.
  if (navigator.standalone === false) document.querySelector('link[rel=manifest]').remove();
  else history.replaceState(null, '', location.pathname);
  useCode(linked[1]);
}
