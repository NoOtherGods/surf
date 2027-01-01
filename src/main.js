import { buildMap } from './map.js';
import { LEVELS, WORLDS, buildLevel, levelOf } from './levels.js';
import { PLACES, PRACTICE, SHORT, SUITS, SUIT_LEVELS, placeOf, sceneOf } from './suits.js';
import { TIERS as TIER } from './maps.js';
import { ALL, ALL_STARS, BIG, CAMPAIGN, addRun, goalsOf, levelsIn, medal, nextLevel, nextMedal, openIn, openLevels, rebuilt, rules, starsBefore, starsOf } from './campaign.js';
import { earnedBefore, newTrails, nextTrail, openCase, trailOf } from './unlocks.js';
import { spin } from './case.js';
import { buildUtopia } from './utopia.js';
import { buildKitsune } from './kitsune.js';
import { unpackMap } from './bsp.js';
import { Game } from './game.js';
import { packTrack, unpackTrack } from './ghost.js';
import { Route, routeFor } from './route.js';
import { TICK } from './physics.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { TRACKS } from './tracks.js';
import { Recorder } from './record.js';
import { Uploader } from './upload.js';
import { View } from './scene.js';
import { CARRIED, packProgress, unpackProgress } from './carry.js';
import { NEWEST, boardOf, layoutOf } from './boards.js';
import { pulse } from './alive.js';
import { Gaze, Pace } from './pace.js';
import { add, chances, dressed, trade, upgrade, whole } from './inventory.js';
import { Locker } from './locker.js';
import { readyPictures } from './gallery.js';
import { covered } from './parade.js';
import { Beat, hit } from './beat.js';
import { found, howMany, lineOf, secretsIn } from './ways.js';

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
    return true;
  } catch {
    return false;
  }
};
const forget = (k) => {
  try {
    localStorage.removeItem(KEY + k);
  } catch {}
};
/** Saves something that must not be lost: ghosts of other levels make room for it. */
function keep(k, v) {
  if (save(k, v)) return;
  for (const name of Object.keys(localStorage).filter((n) => n.startsWith(KEY + 'best3.') && n !== KEY + k)) {
    const best = load(name.slice(KEY.length), null);
    if (!best?.track?.length) continue;
    save(name.slice(KEY.length), { ...best, track: '' });
    if (save(k, v)) return;
  }
}
/** A time as people write it: marathons run into minutes. */
const clock = (t) => (t < 60 ? t.toFixed(2) : `${Math.floor(t / 60)}:${(Math.floor((t % 60) * 100) / 100).toFixed(2).padStart(5, '0')}`);
const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

// Opened from an iPhone's home screen for the first time: take along what was
// played in Safari, which keeps its own memory.
const carried = navigator.standalone && location.hash.match(CARRIED);
if (carried && !load('prefs', null)) {
  try {
    for (const [k, v] of Object.entries(await unpackProgress(carried[1]))) save(k, v);
  } catch {} // a damaged address only means a fresh start
}
if (CARRIED.test(location.hash)) history.replaceState(null, '', location.pathname);

const STYLES = ['mix', ...TRACKS.map((t) => t.id), 'off'];
const prefs = { mode: 'one', sens: 0.22, flick: 2.5, sfx: 70, loud: 80, style: 'mix', wear: {}, ghost: true, hands: true, size: 80, putBack: false, way: null, fps: false, quality: 'balanced', picked: false, seen: false, course: null, code: '', share: true, player: '', name: '', learned: false, ...load('prefs', {}) };
// Who this is on the leaderboard: a random id that says nothing about the player.
prefs.player ||= 'p' + Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 36).toString(36)).join('');
if (prefs.music === false) prefs.style = 'off'; // from when music was only on or off
if (prefs.sound === false) prefs.sfx = 0;
// The guide line is for the tutorial, unless someone asks for it elsewhere or
// turned it off. It used to be on for everyone who had not.
if (prefs.guide === false) prefs.way = false;
delete prefs.guide;
if (!STYLES.includes(prefs.style)) prefs.style = 'mix';
const song = new Beat(prefs.style === 'off' ? prefs.bpm : 0); // theirs, from another app
delete prefs.rescue; // was on for everyone; now nothing but the ground resets a run
delete prefs.music;
delete prefs.sound;
prefs.course ??= prefs.learned ? 'sunset' : 'tutorial';
/** A course that ships with the game. */
const course = (id) => (id === 'sunset' || id === 'tutorial' ? buildMap(id) : buildLevel(id));
// The page went down while it was on the screen, most likely for want of memory. Start
// somewhere light, with simpler graphics: a second crash would make an iPhone give up on it.
const crashed = load('opening', null);
if (!document.hidden) save('opening', 'start');
if (crashed) {
  Object.assign(prefs, { quality: 'smooth', course: 'sunset' });
}
// Sunset needs nothing from the network and little from the phone, drawn plainly.
let plain = !!crashed;
const scene = (id) => (plain && id === 'sunset' ? null : sceneOf(id));
// The worlds come later, over the network. Until then this stays hidden.
let map = course('sunset');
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
  for (const { id } of SUIT_LEVELS) for (let n = 1; n < layoutOf(id); n++) for (const mode of ['one', 'pro']) forget(`best3.${id}.${n}.${mode}`);
  save('layout', NEWEST);
}
most = Math.max(most, starsOf(results));

// What has come out of cases, and how many are still shut. Levels finished
// before there were cases each count for one, and what stars had opened stays.
const loot = upgrade(load('loot', null) ?? { owned: earnedBefore(most), shut: Object.values(results).filter((r) => r.done).length });
save('loot', loot);
if (typeof prefs.wear.knife === 'string' && !prefs.wear.knife.includes('/')) prefs.wear = { ...prefs.wear, knife: `butterfly/${prefs.wear.knife}` };
const sound = new Sound();
const classic = new View($('view'), map); // draws the ported maps, and Sunset when nothing else will do
let worlds = null; // draws everything else, once it is here
let view = classic;
let hold = false; // while a world goes up there is nothing to draw
classic.ready().then(wear).catch(() => {}); // without them the simpler gloves stay on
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
    easeOff();
    showState();
    hint('');
  } else if (event === 'launch') {
    showState();
    view.hands.draw();
    if (map.marks) {
      if (!game.begin) forget(runKey());
    } else if (map.id === 'tutorial') lesson(0);
    else if (levelOf(map.id)?.big) hint('');
    else if (levelOf(map.id)) hint(results[map.id]?.time ? '' : levelOf(map.id).tip ?? levelOf(map.id).about ?? '');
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
  } else if (event === 'mark') {
    markReached(data);
  } else if (event === 'checkpoint') {
    keepRun();
  } else if (event === 'fall') {
    buzz(40);
    sound.fall();
    if (map.id === 'tutorial') lesson(game.stage, true);
    else if (!prefs.learned && map.id === 'sunset') hint(prefs.mode === 'one' ? 'Aim for the painted line.' : 'Hold the key that points into the ramp.');
  } else if (event === 'bar') {
    buzz(30);
    sound.hop();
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
      map: map.id, board: boardOf(map.id), mode: prefs.mode, sens: prefs.sens, flick: prefs.flick, rescue: game.rescue, guide: view.showGuide, begin: game.begin ?? undefined,
      touch: matchMedia('(pointer: coarse)').matches,
      graphics: view === classic ? 'classic' : `${prefs.quality} ${Math.round(view.ratio * 100) / 100}`,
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
  second: goBack,
  release: () => sound.unlock(),
  thumb: (kind, e) => recorder.thumb(kind, e.timeStamp, e.clientX),
});

// --- Maps with checkpoints ----------------------------------------------------

/** What a course calls its parts. */
const partWord = (level) => (level.stages ? 'Stage' : 'Part');
const partText = (n) => `${partWord(levelOf(map.id))} ${n + 1} of ${map.marks.length}`;
/** What to do in a stage. It is said before a run starts and in the list, never on the way. */
const sayOf = (n) => (map.stages ? map.acts[n].say : '');
/** Where a run that is not finished waits. */
const runKey = (id = map.id) => `run.${boardOf(id)}.${prefs.mode}`;
const keptRun = (id) => (levelOf(id)?.marks ? load(runKey(id), null) : null);
/** The furthest part ever reached: all up to it are open for practice. */
const reached = (id) => (results[id]?.done ? levelOf(id).marks.length - 1 : load('reached', {})[id] ?? 0);
const isPractice = () => !!game.begin && !game.begin.ticks;

/** Saves how far this run is, so that closing the game loses only the part. */
function keepRun() {
  if (!map.marks || game.state !== 'running' || isPractice() || !game.mark) return;
  save(runKey(), { mark: game.mark, ticks: game.ticks, falls: game.falls, top: Math.round(game.top), ways: game.ways, splits });
}

function markReached(n) {
  if (n > reached(map.id)) save('reached', { ...load('reached', {}), [map.id]: n });
  keepRun();
  sound.hop();
  passing(n, map.acts[n].name);
}

/** A second finger: back to the last ramp, or the start of the part. A part is too much to lose to a stray touch. */
function goBack() {
  if (map.marks && !game.lost && game.speed > 500) return;
  game.checkpoint();
}

let sure = 0; // until when another press starts a long run over
/** The restart button. A run with parts behind it needs two presses. */
function startOver() {
  if (map.marks && !isPractice() && game.mark && game.state !== 'finished' && performance.now() > sure) {
    sure = performance.now() + 3000;
    hint(`Press again to start over from ${partWord(levelOf(map.id)).toLowerCase()} 1.`);
    return;
  }
  sure = 0;
  if (map.marks && !isPractice()) forget(runKey());
  restart(isPractice() ? game.begin : null);
}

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
  $('level-name').textContent = level ? titleOf(level) : '';
  tapped();
  $('prompt').textContent = 'loading' in document.body.dataset ? (document.body.dataset.loading ? 'Building the world…' : 'Loading…') : matchMedia('(pointer: coarse)').matches ? 'Tap to jump in' : 'Click to jump in, move the mouse to steer';
  if (game.begin) {
    $('level-name').textContent = `${map.acts[game.mark].name}, ${partText(game.mark).toLowerCase()}`;
    $('best').textContent = isPractice() ? 'Practice. It does not count as a run.' : `Your run so far: ${clock(game.time)}, ${fallsText(game.falls)}`;
  } else $('best').textContent = [best && `Best ${clock(best.time)}`, prefs.code && canRecord && 'private code on'].filter(Boolean).join(', ');
  if (sayOf(game.mark)) $('best').textContent = `${sayOf(game.mark)} ${$('best').textContent}`;
}

/** A level's place and name. */
function titleOf(level) {
  const place = placeOf(level.id);
  if (!place) return `${WORLDS[level.world].name} ${level.n}: ${level.name}`;
  if (level.big) return `${place.name}, tier ${level.tier}`;
  if (level.practice) return `Practice: ${level.name}`;
  return `${place.name}, ${numberOf(level)}: ${level.name}`;
}
const fallsText = (n) => (n === 0 ? 'no falls' : n === 1 ? '1 fall' : `${n} falls`);
const numberOf = (level) => (level.marathon && level.place !== CAMPAIGN.key ? `marathon ${level.n - SHORT}` : `level ${level.n}`);

const NEWS = 12; // raised when there is something new to say to everyone
let news = crashed ? 'The last level was too much for this phone, so graphics are now on Smooth.' : '';
/** Says what there is to know before a run, such as that runs are shared, until one has been. */
function showNotice() {
  if (news) $('notice').textContent = news;
  else if (prefs.seen !== NEWS && prefs.learned) $('notice').textContent = 'New: the Wildcards. 21 maps with forks, hills, half-pipes and secret ways, and no two alike.';
  else $('notice').textContent = canRecord && prefs.share && !prefs.told ? 'Your runs are saved for the leaderboard. You can turn that off in settings.' : '';
}

/** The name of the stage or part just reached: one small line at the top, gone in a second. */
function passing(n, name) {
  hint(`${n + 1}. ${name}`);
  $('hint').firstChild.classList.add('passing');
  hintTimer = 1;
}

function hint(text, title) {
  $('hint').replaceChildren();
  if (!text) return;
  const s = document.createElement('span');
  if (title) s.append(Object.assign(document.createElement('b'), { textContent: title }));
  s.append(text);
  $('hint').append(s);
  // Long enough to read once, then out of the way.
  hintTimer = Math.min(2.4, 0.9 + `${title ?? ''} ${text}`.split(/\s+/).length * 0.15);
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

/** Which part of a big map a section belongs to. */
const actAt = (n) => (n < 0 ? 0 : levelOf(map.id).acts.filter((a) => a.from <= map.steps[n]).length - 1);

function stage({ stage: n, time }) {
  splits[n] = time;
  const best = getBest()?.splits?.[n];
  if (best != null) {
    const d = time - best;
    $('split').textContent = `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;
    splitTimer = 2;
  }
  if (map.id === 'tutorial') lesson(n);
  else if (map.marks) return; // markReached says it
  else if (levelOf(map.id)?.big) {
    const act = actAt(n);
    if (act !== actAt(n - 1)) passing(act, levelOf(map.id).acts[act].name);
  } else if (levelOf(map.id)) {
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

/** The end of a practice run: no medals, no cases, nothing saved. */
function finishPractice({ time, falls, top }) {
  for (const id of ['won', 'goals']) $(id).replaceChildren();
  $('earned').textContent = $('rank').textContent = '';
  $('see-board').hidden = true;
  $('verdict').textContent = `Practice from ${partWord(levelOf(map.id)).toLowerCase()} ${game.begin.mark + 1}`;
  $('final').textContent = clock(time);
  $('detail').textContent = `Top speed ${Math.round(top)} u/s, ${fallsText(falls)}`;
  $('next').hidden = false;
  $('next').textContent = keptRun(map.id) ? 'Continue your run' : 'Play the whole map';
  hint('');
  document.exitPointerLock?.();
  sound.finish(false);
  showState();
  $('result').scrollTop = 0;
}

function finish({ time, falls, top }) {
  if (map.marks) {
    if (isPractice()) return finishPractice({ time, falls, top });
    forget(runKey());
  }
  const old = getBest();
  const record = !old || time < old.time;
  if (record) {
    bests[bestKey()] = { time, splits, track: game.begin ? '' : packTrack(game.track) };
    ghost = null;
    keep('best3.' + bestKey(), bests[bestKey()]);
  }
  const level = levelOf(map.id);
  $('won').replaceChildren();
  $('goals').replaceChildren();
  $('earned').textContent = $('rank').textContent = '';
  $('see-board').hidden = !canRecord || !!PORTS[map.id];
  if (game.begin && canRecord) $('rank').textContent = 'Only runs played in one go are ranked on the leaderboard.';
  prefs.told = true;
  showNotice();
  if (level) {
    const waits = level.place && !level.big && !level.practice && level.place !== CAMPAIGN.key;
    const shut = waits && levelsIn(level.place).filter((l) => l.marathon && !openIn(level.place, done).has(l.id));
    const before = starsOf(results);
    const had = results[map.id];
    const secrets = secretsIn(level);
    const bits = found(map, game.ways, had?.found);
    results[map.id] = { ...addRun(map.id, had, { time, falls, top }), ...(bits && { found: bits }) };
    keep('results', results);
    const after = starsOf(results);
    $('goals').replaceChildren(...goalsOf(map.id).map((g, i) => {
      const li = document.createElement('li');
      li.className = results[map.id].goals[i] ? 'met' : '';
      li.textContent = g.text + (g.met({ time, falls, top }) && !had?.goals?.[i] ? ', done!' : '');
      return li;
    }));
    if (secrets) {
      const li = make('li', howMany(bits) === secrets ? 'met' : '', `${howMany(bits)} of ${secrets} secret ways found${bits !== (had?.found ?? 0) ? `, ${howMany(bits) - howMany(had?.found)} new` : ''}`);
      $('goals').append(li);
    }
    const line = lineOf(map, game.ways);
    if (line) {
      const li = make('li', line.medal === 'gold' ? 'met' : '', `Your line: ${line.text} `);
      li.append(badge(line.medal));
      $('goals').append(li);
    }
    const opened = newTrails(most, after);
    most = Math.max(most, after);
    save('stars', most);
    const ahead = nextTrail(most);
    $('earned').textContent = opened.length
      ? `New speed streaks: ${opened.map((i) => i.name).join(', ')}. Find them in the locker.`
      : `${after > before ? `+${after - before} stars. ` : ''}${ahead ? `${ahead.stars - after} more for ${ahead.name} streaks.` : ''}`;
    const marathon = shut && shut.find((l) => openIn(level.place, done).has(l.id));
    if (marathon) $('earned').textContent = `A marathon is open: ${marathon.name}. ${$('earned').textContent}`;
    const won = medal(map.id, time);
    const up = nextMedal(map.id, time);
    $('won').append(badge(won), `${won[0].toUpperCase()}${won.slice(1)} medal${up ? `, ${up.name} at ${clock(up.time)}` : ''}`);
  }
  prefs.learned = true;
  save('prefs', prefs);
  hint('');
  $('verdict').textContent = !old
    ? 'First finish'
    : record
      ? `New best, by ${(old.time - time).toFixed(2)} s`
      : `${(time - old.time).toFixed(2)} s off your best`;
  $('final').textContent = clock(time);
  $('detail').textContent = `Top speed ${Math.round(top)} u/s, ${fallsText(falls)}`;
  const next = following();
  $('next').hidden = !next;
  if (next) $('next').textContent = next.practice ? `Practice: ${next.name}` : next.place === level?.place && !level?.practice ? 'Next level' : `On to ${placeOf(next.id)?.name ?? WORLDS[next.world].name}`;
  document.exitPointerLock?.();
  sound.finish(level ? medal(map.id, time) === 'gold' : record);
  buzz([20, 40, 60]);
  showState();
  $('result').scrollTop = 0;
  loot.shut++;
  keep('loot', loot);
  offerCase();
  if (canRecord && prefs.share && !named()) askName(true);
}

let stopCase = null;

/** Puts a shut case on the finish screen, to open with a tap. Left alone, it waits in the locker. */
function offerCase() {
  readyPictures();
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
  if (loot.shut <= 0) return after();
  loot.shut--;
  reveal(box, add(loot, openCase().id), null, after);
}

/** Trades five for one better. As with a case, it is done at once and the strip is for show. */
function tradeUp(keys) {
  const could = chances(loot.copies.filter((c) => keys.includes(c.key))).flat().map((i) => ({ ...i }));
  const copy = trade(loot, keys, wornKeys());
  if (!copy) return fillLocker();
  stopCase?.();
  $('open-case').disabled = true;
  reveal($('case-box'), copy, could, fillLocker);
  $('locker').scrollTop = 0;
}

/** The numbers of the copies in use. */
const wornKeys = () => ['knife', 'gloves'].map((slot) => dressed(slot, prefs.wear[slot], loot, everySkin()).key);

/** Spins to a copy the player has just been given. */
function reveal(box, copy, from, after) {
  copy.fresh = true;
  const item = whole(copy);
  keep('loot', loot);
  stopCase = spin(box, item, {
    tick: () => sound.tick(),
    won: () => {
      sound.prize(item.tier);
      buzz(item.tier >= 4 ? [40, 50, 40, 50, 120] : 40);
      after();
    },
    use: () => {
      choose(item.slot, copy.key);
      seen([copy.key]);
      after();
    },
  }, from);
}


function badge(name) {
  const dot = document.createElement('i');
  dot.className = `medal ${name}`;
  return dot;
}

const done = (id) => !!results[id]?.done;
const following = () => nextLevel(map.id, done);

const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
let tab = null; // what the levels screen shows: maps, campaign, practice or classics, and a world whose map is not built yet

function showLevels(open) {
  paused = open;
  $('levels').hidden = !open;
  input.clear();
  if (!open) return;
  document.exitPointerLock?.();
  $('panel').hidden = true;
  if (prefs.seen !== NEWS) {
    prefs.seen = NEWS;
    save('prefs', prefs);
    showNotice();
  }
  // Opens where the player is.
  const level = levelOf(map.id);
  const kind = !level ? 'maps' : level.demo ? 'demo' : level.practice ? 'practice' : !level.place ? (prefs.last === 'classics' ? 'classics' : 'maps') : level.place === CAMPAIGN.key ? 'campaign' : 'maps';
  tab = { suit: kind, place: ['maps', 'demo'].includes(kind) && level?.place && (!level.big || level.marks) ? level.place : null };
  fillLevels();
  $('levels').querySelector('.here')?.scrollIntoView({ block: 'center' });
}

function fillLevels() {
  $('tally').textContent = `${ALL.filter((l) => done(l.id)).length} of ${ALL.length} finished, ${starsOf(results)} of ${ALL_STARS} stars`;
  $('suits').replaceChildren(...Object.keys(SHELVES).map((key) => {
    const button = make('button', '', key[0].toUpperCase() + key.slice(1));
    button.id = 'suit-' + key;
    button.setAttribute('aria-pressed', key === tab.suit);
    button.addEventListener('click', () => {
      prefs.last = tab.suit = key;
      fillLevels();
    });
    return button;
  }));
  $('worlds').replaceChildren(...SHELVES[tab.suit]());
  for (const b of $('levels').querySelectorAll('[id^=map-]')) b.classList.toggle('here', b.id === 'map-' + map.id);
}

/** What a button for a level says about how it went. */
function scoreOf(level, open) {
  const { time, goals } = results[level.id] ?? {};
  const won = medal(level.id, time);
  const parts = [make('small', '', time != null ? clock(time) : !open ? 'Locked' : done(level.id) ? 'Rebuilt' : 'New')];
  if (goals) {
    const pips = make('span', 'pips');
    pips.append(...goals.slice(0, 2).map((met) => make('i', met ? 'met' : '')));
    parts.push(pips);
  }
  if (won) parts.push(badge(won));
  return { parts, label: won ? `${level.name}, ${clock(time)}, ${won} medal, ${goals.slice(0, 2).filter(Boolean).length} of 2 goals` : null };
}

function levelButton(level, open, className, inside) {
  const button = make('button', className);
  button.id = 'map-' + level.id;
  button.disabled = !open;
  const { parts, label } = scoreOf(level, open);
  button.append(...inside, ...parts);
  if (label) button.setAttribute('aria-label', label);
  button.addEventListener('click', () => {
    prefs.last = tab.suit;
    pick(level.id);
  });
  return button;
}

const styleOf = (place) => SUITS.find((s) => s.places.includes(place)).name;
const minutes = (level) => `${Math.max(1, Math.round(level.par / 30) / 2)} min`.replace('.5', '½').replace('0½', '½');

/** A card with a world's colours. */
function worldCard(p, lines) {
  const card = make('button');
  card.style.background = `linear-gradient(${lines.length > 1 ? '#0005' : '#0000'},#000b),linear-gradient(135deg,${p.css[0]} 52%,${p.css[1]} 52%)`;
  card.append(make('b', '', p.name), ...lines);
  return card;
}

/** The card of a world with one big map. */
function bigCard(p, shelf = 'maps') {
  const [level] = levelsIn(p.key);
  const { time } = results[level.id] ?? {};
  const score = make('span', '', time != null ? `Best ${clock(time)}` : level.marks ? `${styleOf(p)}, ${level.acts.length} ${partWord(level).toLowerCase()}s` : `${styleOf(p)}, ${minutes(level)}`);
  if (time != null) score.append(badge(medal(level.id, time)));
  const card = worldCard(p, [make('span', 'about', level.about), ...(level.style ? [make('span', 'style', `${level.style}${secretsIn(level) ? `, ${howMany(results[level.id]?.found)} of ${secretsIn(level)} secrets` : ''}`)] : []), score]);
  card.id = 'map-' + level.id;
  card.className = 'big';
  if (level.marks) card.setAttribute('aria-expanded', p.key === tab.place);
  card.addEventListener('click', () => {
    prefs.last = shelf;
    if (!level.marks) return pick(level.id);
    tab.place = tab.place === p.key ? null : p.key;
    fillLevels();
  });
  return card;
}

/** Every world by tier: its map, or the levels it has until its map is built. */
function mapShelf() {
  return TIER.flatMap(({ n, about }) => {
    const cards = make('div', 'cards');
    const here = PLACES.filter((p) => p.tier === n).sort((a, b) => BIG.indexOf(levelsIn(a.key)[0]) - BIG.indexOf(levelsIn(b.key)[0]));
    for (const p of here) {
      const all = levelsIn(p.key);
      const [level] = all;
      if (level.big) {
        cards.append(bigCard(p));
      } else {
        const card = worldCard(p, [make('span', '', `Map to come. ${all.filter((l) => done(l.id)).length} of ${all.length} levels`)]);
        card.id = 'place-' + p.key;
        card.setAttribute('aria-expanded', p.key === tab.place);
        card.addEventListener('click', () => {
          tab.place = tab.place === p.key ? null : p.key;
          fillLevels();
        });
        cards.append(card);
      }
    }
    const open = here.find((p) => p.key === tab.place);
    return [make('h3', '', `Tier ${n}`), make('p', '', about), cards, ...(open ? [levelsIn(open.key)[0].marks ? partList(levelsIn(open.key)[0]) : levelList(open.key)] : [])];
  });
}

/** What there is to do on a map with checkpoints: go on, start, or practice a part. */
function partList(level) {
  const list = make('div', 'list');
  const row = (id, n, title, about, begin, open = true) => {
    const button = make('button', 'level');
    button.id = id;
    button.disabled = !open;
    const text = make('span', 'what');
    text.append(make('b', '', title), make('small', '', about));
    button.append(make('i', 'n', n), text);
    button.addEventListener('click', () => {
      prefs.last = level.demo ? 'demo' : 'maps';
      pick(level.id, begin);
    });
    list.append(button);
  };
  const kept = keptRun(level.id);
  const word = partWord(level).toLowerCase();
  if (kept) row('go-on', '▸', 'Continue your run', `${partWord(level)} ${kept.mark + 1} of ${level.acts.length}, ${clock(kept.ticks * TICK)}, ${fallsText(kept.falls)}`, kept);
  row('go-start', '1', kept ? 'Start over' : 'Play from the start', kept ? 'Your saved run goes when you jump in' : `${level.acts.length} ${word}s. A fall takes you back to the start of the ${word}`, null);
  list.append(make('h3', '', `Practice a ${word}`));
  const far = rules.allOpen ? level.acts.length : reached(level.id);
  level.acts.forEach(({ name, say }, i) => i && row(`part-${i + 1}`, i + 1, name, i <= far ? say ?? 'Open' : 'Opens when you reach it', { mark: i }, i <= far));
  return list;
}

/** The short levels and marathons of a world. */
function levelList(key) {
  const open = openIn(key, done);
  const list = make('div', 'list');
  const campaign = key === CAMPAIGN.key;
  for (const level of levelsIn(key)) {
    if (level.n === SHORT + 1 && !campaign) list.append(make('h3', '', 'Marathons'));
    const { n, marathon } = level;
    const wait = campaign ? n - 1 : marathon ? (n > SHORT + 1 ? SHORT : SHORT / 2) : Math.max(1, n - 2);
    const text = make('span', 'what');
    text.append(make('b', '', level.name), make('small', '', open.has(level.id) ? level.about + (marathon ? `, about ${Math.max(2, Math.round(level.par / 60))} minutes` : '') : `Opens after level ${wait}`));
    list.append(levelButton(level, open.has(level.id), 'level', [make('i', 'n', marathon && !campaign ? 'M' + (n - SHORT) : n), text]));
  }
  return list;
}

function campaignShelf() {
  const all = levelsIn(CAMPAIGN.key);
  return [
    make('h3', '', CAMPAIGN.name),
    make('p', '', `${all.length} levels, from start to finish. Each one opens the next, and the last two are marathons.`),
    levelList(CAMPAIGN.key),
  ];
}

function practiceShelf() {
  const list = make('div', 'list');
  for (const level of PRACTICE) {
    const text = make('span', 'what');
    text.append(make('b', '', level.name), make('small', '', level.about));
    list.append(levelButton(level, true, 'level', [make('i', 'n', level.n), text]));
  }
  return [make('p', '', 'One skill at a time, easiest first. All of them are open.'), list];
}

function classicShelf() {
  const playable = openLevels(done);
  return [make('p', '', 'The first 36 levels. Short, and soon hard.'), ...WORLDS.map((world, w) => {
    const box = make('div');
    box.dataset.world = world.theme;
    const grid = make('div', 'grid');
    grid.append(...LEVELS.filter((l) => l.world === w).map((l) => levelButton(l, playable.has(l.id), '', [make('span', '', `${l.n}. ${l.name}`)])));
    box.append(make('h3', '', world.name), make('p', '', world.about), grid);
    return box;
  })];
}

/** Maps to try something out on. */
function demoShelf() {
  const here = PLACES.filter((p) => p.demo);
  const cards = make('div', 'cards');
  cards.append(...here.map((p) => bigCard(p, 'demo')));
  const open = here.find((p) => p.key === tab.place);
  return [make('p', '', 'Experiments. They have a leaderboard, but no stars.'), cards, ...(open ? [partList(levelsIn(open.key)[0])] : [])];
}

const SHELVES = { maps: mapShelf, demo: demoShelf, campaign: campaignShelf, practice: practiceShelf, classics: classicShelf };

/** Dresses the hands and the streaks in whatever is chosen. */
function wear() {
  const trail = trailOf(prefs.wear.trail, most);
  const [knife, gloves] = ['knife', 'gloves'].map((slot) => dressed(slot, prefs.wear[slot], loot, everySkin()));
  for (const v of worlds ? [classic, worlds] : [classic]) {
    v.hands.wear({ ...gloves, ...knife, weave: gloves.seed });
    // Plain streaks take on the colour of the air they are in.
    v.effects.setColours((!trail.stars && v.look?.streaks) || trail.colours);
  }
  // A new skin is made ready now, or the next run would freeze as it starts.
  if (view === worlds && !hold) view.handsOver();
}

function showLocker(open) {
  paused = open;
  $('locker').hidden = !open;
  input.clear();
  stopCase?.();
  stopCase = null;
  locker.close();
  if (!open) return;
  readyPictures();
  $('odds').textContent = 'Every level you finish gives a case.';
  fillLocker();
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whoever has the private code can use every skin, for now. */
function everySkin() {
  return !!prefs.code;
}

function choose(slot, what) {
  prefs.wear = { ...prefs.wear, [slot]: what };
  save('prefs', prefs);
  wear();
}

/** Takes the "New" off these copies. */
function seen(keys) {
  loot.copies.filter((c) => keys.includes(c.key)).forEach((c) => delete c.fresh);
  keep('loot', loot);
}

const locker = new Locker($('slots'), { have: () => loot, wear: () => prefs.wear, open: everySkin, stars: () => starsOf(results), most: () => most, choose, seen, worn: wornKeys, trade: tradeUp });

function fillLocker() {
  $('open-case').hidden = !loot.shut;
  $('open-case').disabled = false;
  $('open-case').textContent = `Open a case (${loot.shut} left)`;
  const at = $('locker').scrollTop;
  locker.fill();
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
    list.append(option('tutorial', 'Tutorial'), option('sunset', 'Sunset'));
    const shelf = (label, levels, text) => {
      const group = Object.assign(document.createElement('optgroup'), { label });
      group.append(...levels.map((l) => option(l.id, text(l))));
      list.append(group);
    };
    shelf('Maps', BIG, titleOf);
    const numbered = (l) => `${placeOf(l.id).name} ${l.marathon && l.place !== CAMPAIGN.key ? 'M' + (l.n - SHORT) : l.n}. ${l.name}`;
    shelf('Campaign', levelsIn(CAMPAIGN.key), numbered);
    for (const p of PLACES) if (p !== CAMPAIGN && !levelsIn(p.key)[0].big) shelf(p.name, levelsIn(p.key), numbered);
    shelf('Practice', PRACTICE, (l) => l.name);
    for (const [w, { name }] of WORLDS.entries()) {
      const group = Object.assign(document.createElement('optgroup'), { label: `Classics: ${name}` });
      group.append(...LEVELS.filter((l) => l.world === w).map((l) => option(l.id, `${l.n}. ${l.name}`)));
      list.append(group);
    }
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
    const on = levelOf(row.board.split('.')[0]);
    const where = list.value !== 'all' ? '' : on ? titleOf(on) : { sunset: 'Sunset', tutorial: 'Tutorial' }[row.board] ?? 'A level that is gone';
    const note = [row.me && 'You', where, row.mode === 'pro' && 'Pro controls'].filter(Boolean).join(', ');
    if (note) who.append(el('small', note));
    li.append(el('b', row.rank), who, el('b', by === 'time' ? clock(row.value) : Math.round(row.value)));
    return li;
  }));
  $('board-status').textContent = !rows.length
    ? 'Nobody has finished this one yet. Be the first.'
    : !prefs.share && !prefs.code
      ? 'Your runs are not shared, so they do not count here. Turn on sharing in settings.'
      : data.me ? '' : 'Finish a level to get on the board.';
}

function pick(id, begin) {
  if (!PORTS[id] || ports.has(id)) showLevels(false);
  chooseCourse(id, begin);
}

function restart(begin = null) {
  input.clear();
  game.restart(begin);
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
  classic.hands.size = prefs.size / 100;
  classic.showHands = prefs.hands;
  if (worlds) {
    worlds.hands.size = prefs.size / 100;
    worlds.showHands = prefs.hands;
    if (worlds.quality !== prefs.quality) worlds.setQuality(prefs.quality);
  }
  $('quality-' + prefs.quality).checked = true;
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
  $('hands').checked = prefs.hands;
  $('rescue').checked = game.wantRescue = prefs.putBack; // from the next run
  showWay();
  $('fps').checked = prefs.fps;
  $('meter').hidden = !prefs.fps;
  save('prefs', prefs);
}

/** Says what the wind does, the first time anyone flies through it. */
function windy([x, up, z]) {
  const kind = up ? 'lift' : 'gust';
  if (prefs[kind]) return;
  prefs[kind] = true;
  save('prefs', prefs);
  if (up) hint('Rising air holds you up. Fly further than you think.', 'Hot air');
  else hint('It pushes you sideways the whole way across. Aim off, against it.', 'Crosswind');
}

/** The guide line: on in the tutorial, elsewhere only when asked for. */
function showWay() {
  $('guide').checked = view.showGuide = prefs.way ?? map.id === 'tutorial';
  if (view === worlds && !hold && view.showGuide && !view.marks.route) findWay();
}

let scout = null;
/** Asks for a line through this level. It takes a moment, so the game goes on meanwhile. */
function findWay() {
  if (!placeOf(map.id)) {
    view.marks.route = new Route(...routeFor(map.id));
    return;
  }
  scout ??= new Worker(new URL('./wayworker.js', import.meta.url), { type: 'module' });
  scout.onmessage = ({ data: { id, points } }) => {
    if (id === map.id && view === worlds) view.marks.route = new Route(points, false);
  };
  scout.postMessage(map.id);
}

/** Some phones can't keep up with a world: from the next run on it gets simpler graphics. */
const light = () => prefs.quality === 'smooth' || prefs.quality === 'ultra';
function easeOff() {
  if (view !== worlds) return;
  if (!view.struggling || light() || prefs.picked) return view.again();
  prefs.quality = 'smooth';
  news = 'Graphics are now on Smooth, to keep the game fast. You can change that in settings.';
  applyPrefs();
  showNotice();
}

function showCourse() {
  showWay();
  $('dots').innerHTML = '<i></i>'.repeat(levelOf(map.id)?.acts?.length ?? Math.min(14, map.sections));
  dots = [...$('dots').children];
  document.body.dataset.map = map.id;
  document.body.dataset.theme = view === worlds ? 'suit' : map.theme ?? '';
}

/** Puts the same course up again in its other look. A run goes on from its last checkpoint. */
function restyle() {
  openPanel(false);
  chooseCourse(map.id, isPractice() ? game.begin : undefined, true);
}

// Maps by other people, only for whoever has the private code. See CREDITS.md.
const PORTS = { utopia: buildUtopia, kitsune: buildKitsune };
const ports = new Map(); // those fetched so far
let wanted = 'sunset';

/** begin: which part of a map with checkpoints to start at. Left out, a run that waits there goes on. */
async function chooseCourse(id, begin, anew = false) {
  keepRun();
  if (begin === undefined) begin = keptRun(id); // null: from the start
  wanted = id;
  if (PORTS[id] && !ports.has(id)) {
    $('map-status').textContent = `Loading surf_${id}…`;
    document.body.dataset.loading = '';
    showState();
    try {
      const r = await fetch(`/api/maps/${id}`, { headers: { 'x-track-code': prefs.code } });
      if (!r.ok) throw new Error(r.status);
      ports.set(id, PORTS[id](await unpackMap(await r.text())));
    } catch {
      $('map-status').textContent = `surf_${id} did not load. Try again.`;
      if (wanted === id) showCourse();
      return;
    } finally {
      delete document.body.dataset.loading;
      showState();
    }
    if (wanted !== id) return; // changed their mind while it loaded
  }
  if (PORTS[id] && !$('levels').hidden) showLevels(false);
  if (id === map.id && view === worlds && !hold && !anew) {
    // It is still standing.
    restart(begin);
    splits = begin?.splits ?? [];
    return;
  }
  const place = scene(id);
  if (place || levelOf(id)) {
    // A big level takes a moment to build on a phone, so say so first.
    document.body.dataset.loading = place ? 'world' : '';
    if (place) {
      hold = true;
      document.body.style.setProperty('--world', `linear-gradient(160deg,${place.css.join()})`);
    }
    showState();
    await new Promise((r) => setTimeout(r, 50));
  }
  // One at a time: whoever picks another level meanwhile gets that one next.
  const mine = building.then(() => wanted === id && open(id, place, begin));
  building = mine.catch(() => {});
  try {
    await mine;
  } catch (e) {
    console.error(e);
    if (wanted !== id) return;
    plain = true;
    news = `${placeOf(id)?.name ?? 'That level'} did not load. Check your connection and pick it again.`;
    chooseCourse('sunset');
  }
}

let building = Promise.resolve();

/** Puts up a course and hands it to the player. */
async function open(id, place, begin = null) {
  input.clear();
  keepRun();
  game.restart(); // ends a recording under the old course
  const next = course(id) ?? ports.get(id);
  if (place) {
    hold = true;
    const looks = await import('./looks/index.js');
    const world = await looks.lookOf(place.look, prefs.quality);
    if (!worlds) {
      worlds = new looks.View(classic.renderer);
      await worlds.ready().catch(() => {});
    }
    if (view === classic) classic.leave();
    view = worlds;
    applyPrefs();
    await view.show(world, next);
    // Falling ends in the mist, or on the ground where a world has any.
    const { underground } = next;
    const { ground } = view;
    if (ground) next.underground = (pos) => underground(pos) || pos[1] < ground(pos[0], pos[2]);
    if (wanted !== id) return;
  } else {
    if (view === worlds) worlds.leave();
    view = classic;
    view.setMap(next);
  }
  prefs.course = id;
  save('prefs', prefs);
  wear();
  view.handOver?.();
  map = next;
  map.acts = levelOf(id)?.acts;
  game.setMap(map, begin);
  splits = begin?.splits ?? [];
  window.surf.map = map;
  $('map-status').textContent = '';
  delete document.body.dataset.loading;
  hold = false;
  showCourse();
  showNotice();
  news = '';
  showState();
}
// Closing the page is not a crash, nor is the phone clearing it away while nobody looks.
addEventListener('pagehide', () => forget('opening'));
addEventListener('pageshow', () => save('opening', 'start'));
document.addEventListener('visibilitychange', () => (document.hidden ? forget('opening') : save('opening', 'start')));
// The phone took the graphics away and gave them back empty. The course has to be put up anew.
$('view').addEventListener('webglcontextrestored', () => location.reload());

function showSharing(message) {
  uploader.share = canRecord && prefs.share;
  uploader.code = canRecord ? prefs.code : '';
  uploader.player = prefs.player;
  // The ports may not be shared publicly, so only the code opens them.
  $('ports').hidden = !canRecord || !prefs.code;
  $('open-board').hidden = $('share-row').hidden = $('share-status').hidden = $('code-row').hidden = !canRecord;
  $('share').checked = prefs.share;
  $('share-status').textContent = message ?? (prefs.share
    ? 'Sends how you steered, your times, your screen size, graphics setting and frame rate, under the name you pick. Nothing else about you.'
    : prefs.code ? 'Off, but the private code still sends your runs.' : 'Off. Nothing is sent.');
  $('code-form').hidden = !!prefs.code;
  $('code-off').hidden = !prefs.code;
  $('code-status').textContent = prefs.code ? 'On. Every skin is open in the Locker, surf_utopia and surf_kitsune are in Levels, and every run is sent.' : '';
  showNotice();
}

async function useCode(code) {
  const result = await uploader.check(code);
  if (result === 'ok') {
    prefs.code = code;
    save('prefs', prefs);
    wear();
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
  if (PORTS[map.id] || PORTS[wanted]) chooseCourse('sunset');
  ports.clear();
  save('prefs', prefs);
  wear(); // back to what is in the locker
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
/** Saves a name for the leaderboard and says how that went: 'saved', 'refused' or 'offline'. */
async function rename(field, status) {
  field.blur();
  status.textContent = 'Saving…';
  try {
    const name = await uploader.rename(field.value);
    status.textContent = name ? 'Saved' : 'Pick another name, 2 to 16 letters or numbers.';
    if (!name) return 'refused';
    Object.assign(prefs, { name, named: true });
    save('prefs', prefs);
    return 'saved';
  } catch {
    status.textContent = 'Could not reach the site. Try again.';
    return 'offline';
  }
}
$('name-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ((await rename($('name'), $('name-status'))) !== 'saved') return;
  if (installable()) showInstall(true);
  else showBoard(true);
});

// Everyone on the leaderboard picks a name once: after the tutorial, or after
// the first level they finish without one. Until then the server calls them
// Surfer and a number, which does not count as picked.
const named = () => prefs.named || (prefs.name && !/^Surfer \d+$/.test(prefs.name));
function askName(open) {
  paused = open;
  input.clear();
  $('naming').hidden = !open;
  $('naming-skip').hidden = true;
  $('naming-status').textContent = '';
}
$('naming-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('naming-save').disabled = true;
  const how = await rename($('naming-name'), $('naming-status'));
  $('naming-save').disabled = false;
  $('naming-skip').hidden = how !== 'offline'; // nobody is stuck here without a connection
  if (how !== 'saved') return;
  askName(false);
  if (installable()) showInstall(true);
});
$('naming-skip').addEventListener('click', () => askName(false));

// --- The app on the home screen ---------------------------------------------

const phone = navigator.standalone === false && navigator.maxTouchPoints > 1 ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : null;
const installable = () => !!phone && !matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
let offer = null; // Android's own question, when it lets a page ask it
let address = null; // what the address was before it carried the progress
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e;
  $('install-now').hidden = false;
});

async function showInstall(open) {
  paused = open;
  input.clear();
  $('install').hidden = !open;
  if (open) {
    for (const id of ['board', 'panel']) $(id).hidden = true;
    $('install').dataset.phone = phone;
    $('install').scrollTop = 0;
    if (phone !== 'iphone') return;
    // The new app only gets the address it was added from, so for as long as
    // these steps are up it holds the player's progress. The part after # is
    // never sent to a server. A manifest would override the address.
    const pack = await packProgress(localStorage, KEY);
    if ($('install').hidden) return;
    address ??= location.hash;
    document.querySelector('link[rel=manifest]')?.remove();
    history.replaceState(null, '', `${location.pathname}#me-${pack}`);
  } else if (address !== null) {
    history.replaceState(null, '', location.pathname + address);
    address = null;
  }
}
$('install-close').addEventListener('click', () => showInstall(false));
$('open-install').addEventListener('click', () => showInstall(true));
$('open-install').hidden = !installable();
$('install-now').addEventListener('click', async () => {
  const ask = offer;
  offer = null;
  $('install-now').hidden = true;
  ask?.prompt();
  if ((await ask?.userChoice)?.outcome === 'accepted') showInstall(false);
});

// If the page goes away mid-run, keep what there is. A longer copy replaces it.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  keepRun();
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

$('restart').addEventListener('click', startOver);
$('again').addEventListener('click', startOver);
$('next').addEventListener('click', () => (isPractice() ? chooseCourse(map.id) : chooseCourse(following().id)));
$('open-levels').addEventListener('click', () => showLevels(true));
$('all-levels').addEventListener('click', () => showLevels(true));
$('open-locker').addEventListener('click', () => showLocker(true));
$('locker-close').addEventListener('click', () => showLocker(false));
$('levels-close').addEventListener('click', () => showLevels(false));
$('settings').addEventListener('click', () => openPanel($('panel').hidden));
$('close').addEventListener('click', () => openPanel(false));
for (const mode of ['one', 'pro']) {
  $('mode-' + mode).addEventListener('change', () => {
    keepRun();
    prefs.mode = mode;
    applyPrefs();
    const begin = isPractice() ? game.begin : keptRun(map.id); // a run belongs to one mode only
    restart(begin);
    splits = begin?.splits ?? [];
  });
}
for (const id of ['tutorial', 'sunset', ...Object.keys(PORTS)]) $('map-' + id).addEventListener('click', () => pick(id));
$('sens').addEventListener('input', (e) => {
  prefs.sens = Number(e.target.value);
  applyPrefs();
});
$('flick').addEventListener('input', (e) => {
  prefs.flick = Number(e.target.value);
  applyPrefs();
});
for (const q of ['ultra', 'smooth', 'balanced', 'max']) {
  $('quality-' + q).addEventListener('change', () => {
    const other = (q === 'ultra') !== (prefs.quality === 'ultra');
    prefs.quality = q;
    prefs.picked = true; // their choice, so leave it
    applyPrefs();
    if (other && view === worlds) restyle();
  });
}
for (const style of STYLES) {
  $('style-' + style).addEventListener('change', () => {
    prefs.style = style;
    // The game's own music brings its own beat.
    if (style !== 'off') song.forget();
    prefs.bpm = song.bpm;
    applyPrefs();
    sound.unlock();
    tapped();
  });
}

// Tapping along to a song from another app, in the settings or before a run in Mirrorball.
let more = 0; // taps still needed
function tapped() {
  const say = more ? (song.taps.length > 1 ? `Keep going… ${more}` : 'Keep tapping') : song.bpm ? `${song.bpm} BPM. Tap to line it up` : 'Playing your own song? Tap its beat';
  for (const id of ['tap', 'tap-here']) $(id).textContent = say;
  $('tap-here').hidden = sceneOf(map.id)?.look !== 'disco';
}
for (const id of ['tap', 'tap-here']) {
  // When the finger lands, not when it leaves.
  $(id).addEventListener('pointerdown', () => {
    more = song.tap(Date.now());
    if (!more) {
      prefs.bpm = song.bpm;
      prefs.style = 'off'; // two songs at once are none
      applyPrefs();
    }
    $(id).classList.remove('hit');
    void $(id).offsetWidth;
    $(id).classList.add('hit');
    tapped();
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
  if (e.code === 'Escape' && paused && $('naming').hidden) !$('levels').hidden ? showLevels(false) : !$('locker').hidden ? showLocker(false) : !$('board').hidden ? showBoard(false) : !$('install').hidden ? showInstall(false) : openPanel(false);
  if (paused || e.target.closest?.('button,input,select')) return;
  if (e.code === 'KeyR') startOver();
  if (e.code === 'KeyE') game.checkpoint();
  if (e.code === 'Space' && !('loading' in document.body.dataset)) game.launch();
});

let ghost = null; // the best run on this course, ready to show
function ghostAt(time) {
  if (!prefs.ghost || game.state !== 'running') return null;
  if (ghost?.key !== bestKey()) ghost = { key: bestKey(), ...unpackTrack(getBest()?.track) };
  const { track, every } = ghost;
  const f = time / every;
  const i = Math.floor(f) * 3;
  if (i + 5 >= track.length) return null;
  const t = f % 1;
  return [0, 1, 2].map((k) => track[i + k] + (track[i + 3 + k] - track[i + k]) * t);
}

let last = performance.now();
const pace = new Pace();
const gaze = new Gaze();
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
  const real = Math.max(0, now - last);
  const dt = pace.step(now) / 1000;
  last = now;
  if (hold) return;

  if (!paused) {
    bank += dt;
    const ticks = Math.floor(bank / TICK);
    if (ticks > 0) {
      bank -= ticks * TICK;
      // Spread the thumb's movement over the ticks it covers, so air strafing
      // is as smooth at 60 fps as at 120.
      // Rounded to what the recording stores, so replays match exactly.
      const dyaw = Math.fround(input.takeTurn() / ticks);
      if (game.state === 'running') recorder.frame(real);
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
  // Their own song goes first: whoever taps along has the game's music off.
  const count = song.count(Date.now()) ?? sound.count;
  const beat = song.bpm ? hit(count) : sound.beat();
  pulse(calm ? 0 : dt, !paused && game.state === 'running' ? game.speed : 0, beat);
  game.part = a;
  view.real = Math.min(0.1, real / 1000);
  if (!covered()) view.render(game, pos, gaze.follow(game.yaw + input.turn, dt, game.teleported), ghostAt(Math.max(0, game.time - (1 - a) * TICK)), dt || 0.001, view === worlds ? beat : 0, count);

  if (hintTimer > 0 && !paused && (hintTimer -= dt) <= 0) $('hint').firstChild?.classList.add('gone');
  if (splitTimer > 0 && (splitTimer -= dt) <= 0) $('split').textContent = '';
  if (input.keys !== shown.keys) {
    shown.keys = input.keys;
    $('padA').classList.toggle('on', input.keys === -1);
    $('padD').classList.toggle('on', input.keys === 1);
  }
  if (++frames % 4) return; // the rest is readable at 15 Hz
  sound.update(paused || game.state !== 'running' ? 0 : game.speed, !!game.rampNormal, !paused && game.state === 'running', game.wind ? Math.min(1, Math.hypot(...game.wind) / 600) : 0);
  if (game.wind && !paused) windy(game.wind);
  if (!$('panel').hidden) put('music-status', prefs.style === 'off' || !prefs.loud ? (song.bpm ? `The lights keep to your song: ${song.bpm} beats a minute.` : 'No music.') : !sound.tune || sound.tune.loading ? 'Loading the music…' : `Playing: ${sound.tune.title}`);
  put('time', clock(game.time));
  put('speed', Math.round(game.speed));
  $('speedo').classList.toggle('gain', game.state === 'running' && game.gain > 15);
  const act = levelOf(map.id)?.big ? (game.state === 'finished' ? dots.length : game.stage < 0 ? 0 : (map.marks ? game.mark : actAt(game.stage)) + 1) : null;
  dots.forEach((d, i) => d.classList.toggle('on', act == null ? (i + 1) / dots.length <= (game.stage + 1) / map.sections : i < act));
  if (prefs.fps) put('meter', `${view.fps} fps, ${view.canvas.width} × ${view.canvas.height}`);
}

applyPrefs();
wear();
showCourse();
showSharing();
showState();
uploader.flush();
window.surf = { game, map, input, sound, chooseCourse, get view() { return view; } }; // for tests and the console
save('prefs', prefs); // keeps a new player the same player
requestAnimationFrame(frame);

if (scene(prefs.course) || (prefs.code && canRecord && PORTS[prefs.course])) chooseCourse(prefs.course);

const linked = location.hash.match(/^#track-([a-z0-9]+)$/);
if (linked && canRecord) {
  // Drop the code from the address so sharing the page doesn't share it. But an
  // iPhone's home screen app only knows the address it was added from, so in
  // Safari the code stays, and the manifest, which would override it, goes.
  if (navigator.standalone === false) document.querySelector('link[rel=manifest]').remove();
  else history.replaceState(null, '', location.pathname);
  useCode(linked[1]);
}
