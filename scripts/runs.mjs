// Reads recorded runs from Cloudflare and reports on them. See README.md.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// A run only replays on the course and physics it was played on, so load the
// game's source from the commit that was live at the time.
const root = new URL('../', import.meta.url);
const versions = new Map();
let utopia = null;
async function version(build, course = 'sunset') {
  const key = `${build} ${course}`;
  if (versions.has(key)) return versions.get(key);
  let base = root;
  if (/^[0-9a-f]{7,40}$/.test(build)) {
    try {
      const tar = execFileSync('git', ['archive', build, 'src', 'package.json'], { cwd: root, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] });
      const dir = mkdtempSync(join(tmpdir(), 'thumb-surf-'));
      writeFileSync(join(dir, 'src.tar'), tar);
      execFileSync('tar', ['-xf', 'src.tar'], { cwd: dir });
      base = pathToFileURL(dir + '/');
    } catch {
      console.warn(`Build ${build} is not in this clone, using the current course.`);
    }
  }
  const record = await import(new URL('src/record.js', base));
  let map;
  if (course === 'utopia') {
    // The map's data is only in the database. See CREDITS.md.
    const { unpackMap } = await import(new URL('src/bsp.js', base));
    const { buildUtopia } = await import(new URL('src/utopia.js', base));
    utopia ??= (await query('SELECT part FROM maps WHERE name = ? ORDER BY n', ['utopia'])).map((r) => r.part).join('');
    map = buildUtopia(await unpackMap(utopia));
  } else if (existsSync(new URL('src/levels.js', base)) && !['sunset', 'tutorial'].includes(course)) {
    map = (await import(new URL('src/levels.js', base))).buildLevel(course);
  } else if (course === 'arcadia') {
    map = (await import(new URL('src/arcadia.js', base))).buildArcadia();
  } else {
    map = (await import(new URL('src/map.js', base))).buildMap(course);
  }
  const loaded = { map, replay: record.replay, unpack: record.unpack };
  versions.set(key, loaded);
  return loaded;
}

const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
const cloud = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database`;
async function api(url, body) {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const d = await r.json();
  if (!d.success) throw new Error(JSON.stringify(d.errors));
  return d.result;
}

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
const num = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-');

function analyse(run, { map, replay, unpack }) {
  const ramps = Array.from({ length: map.sections ?? map.ramps.length }, () => null);
  const falls = [];
  const resets = run.events.filter((e) => e[1] === 'reset').length;
  const air = { ticks: 0, turning: 0, gain: 0, tooFast: 0 };
  let loose = 0;
  let previous = null;
  let top = 0;
  const { states, turns } = unpack(run);
  let drift = 0;
  replay(map, run, (g, i) => {
    const s = { stage: g.stage, ramp: !!g.rampNormal, speed: g.speed, pos: g.pos, vy: g.vel[1], falls: g.falls };
    top = Math.max(top, g.speed);
    if ((i + 1) % 10 === 0) {
      const k = ((i + 1) / 10 - 1) * 7;
      if (k + 2 < states.length) drift = Math.max(drift, Math.hypot(...g.pos.map((c, j) => c - states[k + j])));
    }
    if (g.stage >= 0) {
      const r = map.ramps?.[g.stage];
      const along = r ? r.along(g.pos) : NaN;
      ramps[g.stage] ??= { at: (i + 1) / 100, in: g.speed, landed: along, falls: 0, height: [] };
      const here = ramps[g.stage];
      if (s.ramp) {
        here.out = g.speed;
        here.release = g.vel[1];
        here.left = along;
        if (r) here.height.push(g.pos[1] - r.at(along)[1]);
        if (g.key === 0) loose++;
      }
    }
    if (previous && s.falls > previous.falls && !run.events.some(([t, n]) => n === 'reset' && t === i)) {
      const from = map.ramps?.[Math.max(0, previous.stage)];
      falls.push({ ramp: previous.stage + 1, at: (i + 1) / 100, pos: previous.pos, along: from ? from.along(previous.pos) / from.len : NaN });
      if (ramps[previous.stage]) ramps[previous.stage].falls++;
    }
    if (previous && !s.ramp && !previous.ramp && s.falls === previous.falls) {
      air.ticks++;
      air.gain += s.speed - previous.speed;
      if (Math.abs(turns[i]) > 0.0007) air.turning++;
      if (s.speed < previous.speed - 0.5) air.tooFast++;
    }
    previous = s;
  });

  // Thumb: swipe speeds, lifts, and how often it reached the screen's edge.
  const speeds = [];
  let lifts = 0;
  let edge = 0;
  let last = null;
  for (let i = 0; i < run.thumb.length; i += 3) {
    const [kind, t, x] = run.thumb.slice(i, i + 3);
    if (kind === -1) lifts++;
    if (kind === 0 && last && t > last.t) speeds.push(Math.abs(x - last.x) / ((t - last.t) / 1000));
    if (kind === 0 && (x < 12 || x > run.info.screen[0] - 12)) edge++;
    last = kind === -1 ? null : { t, x };
  }
  return { ramps, falls, resets, air, loose, top, drift, thumb: { moves: speeds.length, speeds, lifts, edge } };
}

async function detail(row, run) {
  const game = await version(row.build, run.info.map);
  const { map } = game;
  const a = analyse(run, game);
  const { info } = run;
  console.log(`${row.id}  ${row.created}  build ${row.build}`);
  console.log(`${run.info.map ?? 'sunset'}, ${run.outcome} after ${run.ticks / 100} s, ${info.mode}, turn speed ${info.sens}, flick ${info.flick}, screen ${info.screen.join(' x ')}`);
  console.log(`frames: median ${run.frames.median} ms, p95 ${run.frames.p95} ms, worst ${run.frames.worst} ms`);
  console.log(`top speed ${num(a.top)}, manual resets ${a.resets}, replay drift ${num(a.drift, 3)} units\n`);
  console.log('ramp  reached  speed in  landed at  avg height off line  speed out  release up  left at  falls');
  a.ramps.forEach((r, i) => {
    if (!r) return;
    const cells = [i + 1, num(r.at, 2), num(r.in), num(r.landed), num(mean(r.height)), num(r.out), num(r.release), map.ramps ? `${num(r.left)}/${map.ramps[i].len}` : '-', r.falls];
    const widths = [4, 9, 10, 11, 21, 11, 12, 11, 7];
    console.log(cells.map((c, j) => String(c).padStart(widths[j])).join(''));
  });
  for (const f of a.falls) console.log(!map.ramps ? `fell after section ${f.ramp} at ${num(f.at, 2)} s, at ${f.pos.map(Math.round).join(', ')}` : `fell from ramp ${f.ramp} at ${num(f.at, 2)} s, ${num(f.along * 100)}% of the way along`);
  const { air, thumb } = a;
  console.log(`\nair: ${num(air.ticks / 100, 1)} s, turning ${num((100 * air.turning) / air.ticks)}% of it, net speed ${num(air.gain)}, losing speed ${num((100 * air.tooFast) / air.ticks)}% of it`);
  console.log(`on a ramp with nothing held: ${num(a.loose / 100, 2)} s`);
  console.log(`thumb: ${thumb.lifts} lifts, swipe speed median ${num(quantile(thumb.speeds, 0.5))}, p95 ${num(quantile(thumb.speeds, 0.95))} px/s, ${thumb.edge} moves at the screen edge`);
}

const database = (await api(`${cloud}?name=thumb-surf-runs`)).find((d) => d.name === 'thumb-surf-runs');
if (!database) throw new Error('No recorded runs database yet. Deploy first.');
const query = async (sql, params = []) => (await api(`${cloud}/${database.uuid}/query`, { sql, params }))[0].results;
const id = process.argv[2];

if (id) {
  const [row] = await query('SELECT * FROM runs WHERE id = ?', [id]);
  if (!row) throw new Error(`No run ${id}`);
  await detail(row, JSON.parse(row.body));
} else {
  const rows = await query('SELECT * FROM runs ORDER BY created DESC LIMIT 100');
  console.log(`${rows.length} runs${rows.length === 100 ? ' (latest 100)' : ''}`);
  const all = [];
  for (const row of rows) {
    const run = JSON.parse(row.body);
    const a = analyse(run, await version(row.build, run.info.map));
    all.push({ run, a, build: `${row.build} ${run.info.map ?? 'sunset'}` });
    console.log(`${row.id}  ${row.created.slice(0, 16)}  ${row.build}  ${run.info.map ?? 'sunset'}  ${run.info.mode}  ${run.outcome.padEnd(8)} ${num(run.ticks / 100, 2).padStart(6)} s  ramp ${a.ramps.filter(Boolean).length}  falls ${a.falls.length}  top ${num(a.top)}  frame ${run.frames.median}/${run.frames.p95} ms${a.drift > 1 ? `  drift ${num(a.drift, 1)} (played on other physics or browser)` : ''}`);
  }
  for (const build of new Set(all.map((x) => x.build))) {
    const { map } = await version(...build.split(' '));
    console.log(`\nbuild ${build}\nramp  runs  falls  avg speed in  avg speed out`);
    Array.from({ length: map.sections ?? map.ramps.length }).forEach((_, i) => {
      const seen = all.filter((x) => x.build === build).map((x) => x.a.ramps[i]).filter(Boolean);
      const cells = [i + 1, seen.length, seen.reduce((s, r) => s + r.falls, 0), num(mean(seen.map((r) => r.in))), num(mean(seen.map((r) => r.out).filter(Boolean)))];
      console.log(cells.map((c, j) => String(c).padStart([4, 6, 7, 14, 15][j])).join(''));
    });
  }
}
