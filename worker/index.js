// Serves the game, stores everyone's runs, and keeps the leaderboards.
// A player is a random id their device made up. It works as their password, so
// it is never sent back out. Whole runs can only be read from the Cloudflare
// account.
import files from './files.js';
import build from './build.js';
import boards from './boards.js';
import { tidyName } from './names.js';

const MAX_BODY = 1_900_000; // a long marathon; a database row holds 2 MB
const MAX_UNPACKED = 8_000_000;
const KEEP = 3000; // whole runs, besides every record and every run sent with the code
const PER_DAY = 600; // runs from one connection
const TOP = 50; // places on show
const MAX_SPEED = 30000; // there is no limit, but nobody gets this far
const PLAYER = /^p[a-z0-9]{20,40}$/;

const reply = (status, text = null) => new Response(text, { status, headers: { 'cache-control': 'no-store' } });
const json = (data) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const bytesOf = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

function allowed(request, env) {
  const given = request.headers.get('x-track-code') ?? '';
  const code = env.TRACK_CODE ?? '';
  if (!code || given.length !== code.length) return false;
  let diff = 0;
  for (let i = 0; i < code.length; i++) diff |= given.charCodeAt(i) ^ code.charCodeAt(i);
  return diff === 0;
}

/** Runs come as JSON, or as "gz:" and gzipped JSON in base64. */
async function open(body) {
  if (!body.startsWith('gz:')) return JSON.parse(body);
  const reader = new Blob([bytesOf(body.slice(3))]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    text += decoder.decode(value, { stream: true });
    if (text.length > MAX_UNPACKED) throw new Error('too big');
  }
}

/** The time and top speed of a finished run, or null if it doesn't hang together. */
export function judge(run) {
  const floor = boards[run.info?.board];
  const [tick, name, data] = run.events?.at(-1) ?? [];
  if (run.info?.begin) return null; // practice, or a run in two halves
  if (floor === undefined || run.outcome !== 'finished' || name !== 'finish') return null;
  const time = Number(data?.time);
  if (!(time >= floor) || Math.abs(time - run.ticks / 100) > 0.05 || Math.abs(tick - run.ticks) > 2) return null;
  const states = new Float32Array(bytesOf(run.states).buffer);
  // A finish on the very tick of a sample comes before that sample is taken.
  const missing = Math.floor(run.ticks / 10) - states.length / 7;
  if (!(missing === 0 || (missing === 1 && run.ticks % 10 === 0)) || bytesOf(run.flags).length !== run.ticks || bytesOf(run.turns).length !== run.ticks * 4) return null;
  // The recorded path has to be one the recorded speeds could have made.
  let top = 0;
  let jumps = 0;
  for (let i = 0; i < states.length; i += 7) {
    const speed = Math.hypot(states[i + 3], states[i + 4], states[i + 5]);
    if (!(speed <= MAX_SPEED)) return null;
    top = Math.max(top, Math.hypot(states[i + 3], states[i + 5]));
    if (i === 0) continue;
    const moved = Math.hypot(states[i] - states[i - 7], states[i + 1] - states[i - 6], states[i + 2] - states[i - 5]);
    const before = Math.hypot(states[i - 4], states[i - 3], states[i - 2]);
    if (moved > Math.max(speed, before) * 0.1 + 60) jumps++;
  }
  const resets = run.events.filter(([, n]) => n === 'fall' || n === 'reset' || n === 'rescue').length;
  if (jumps > resets + 1) return null;
  // Between two samples a player can be a little faster than at either.
  return { time, top: Math.min(Number(data.top) || 0, top + 150) };
}

/** Has this connection sent too much today? Only a scrambled address is kept, for a day. */
async function tooMany(request, env) {
  const day = new Date().toISOString().slice(0, 10);
  const text = `${day} ${env.TRACK_CODE} ${request.headers.get('cf-connecting-ip')}`;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const key = [...hash.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const row = await env.DB.prepare('INSERT INTO limits (key, day, n) VALUES (?1, ?2, 1) ON CONFLICT(key) DO UPDATE SET n = n + 1 RETURNING n').bind(key, day).first();
  if (row.n === 1) await env.DB.prepare('DELETE FROM limits WHERE day < ?1').bind(day).run();
  return row.n > PER_DAY;
}

const BETTER = { time: 'MIN', top: 'MAX' };
const newName = () => `Surfer ${1000 + Math.floor(Math.random() * 9000)}`;

/** The players of a board, best first. "all" is the top speed on any course. */
async function ranking(env, board, kind) {
  const where = board === 'all' ? '?1 = ?1' : 's.board = ?1';
  // With MIN or MAX, SQLite takes the other columns from the winning row.
  const { results } = await env.DB.prepare(
    `SELECT s.player, p.name, ${BETTER[kind]}(s.value) AS value, s.board, s.mode, s.created FROM scores s JOIN players p ON p.id = s.player
     WHERE ${where} AND s.kind = ?2 AND p.hidden = 0 GROUP BY s.player ORDER BY value ${kind === 'time' ? 'ASC' : 'DESC'}, s.created ASC LIMIT 5000`,
  ).bind(board, kind).all();
  return results;
}

async function store(request, env) {
  const owner = allowed(request, env);
  const player = request.headers.get('x-player') ?? '';
  const known = PLAYER.test(player);
  if (!owner && !known) return reply(401);
  const body = await request.text();
  if (body.length > MAX_BODY) return reply(413);
  if (!owner && (await tooMany(request, env))) return reply(429);
  let run;
  try {
    run = await open(body);
  } catch {
    return reply(400);
  }
  if (!/^[\w-]{8,64}$/.test(run?.id) || !Number.isInteger(run.ticks)) return reply(400);
  const map = String(run.info?.map ?? '').slice(0, 20);
  if (!owner && boards[run.info?.board] === undefined) return reply(400);
  const now = new Date().toISOString();
  // A run may be sent twice, first unfinished and then complete. Keep the longer.
  await env.DB.prepare(
    `INSERT INTO runs (id, created, build, outcome, ticks, body, player, map, owner) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
     ON CONFLICT(id) DO UPDATE SET outcome = ?4, ticks = ?5, body = ?6 WHERE excluded.ticks >= runs.ticks AND runs.player IS excluded.player`,
  )
    .bind(run.id, now, build, String(run.outcome).slice(0, 20), run.ticks, body, known ? player : null, map, owner ? 1 : 0)
    .run();
  if (Math.random() < 0.02) {
    await env.DB.prepare(
      'DELETE FROM runs WHERE owner = 0 AND id NOT IN (SELECT run FROM scores) AND created < (SELECT created FROM runs WHERE owner = 0 ORDER BY created DESC LIMIT 1 OFFSET ?1)',
    ).bind(KEEP).run();
  }
  let score = null;
  try {
    score = known ? judge(run) : null;
  } catch {} // a finish that can't be read is stored, but not ranked
  if (!score) return reply(204);
  const { board, mode } = run.info;
  await env.DB.prepare('INSERT INTO players (id, name, hidden, created) VALUES (?1, ?2, 0, ?3) ON CONFLICT(id) DO NOTHING').bind(player, newName(), now).run();
  for (const kind of ['time', 'top']) {
    await env.DB.prepare(
      `INSERT INTO scores (player, board, kind, value, run, mode, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(player, board, kind) DO UPDATE SET value = ?4, run = ?5, mode = ?6, created = ?7 WHERE excluded.value ${kind === 'time' ? '<' : '>'} scores.value`,
    )
      .bind(player, board, kind, score[kind], run.id, mode === 'pro' ? 'pro' : 'one', now)
      .run();
  }
  const list = await ranking(env, board, 'time');
  return json({ run: run.id, rank: list.findIndex((r) => r.player === player) + 1, of: list.length });
}

async function board(request, env) {
  const query = new URL(request.url).searchParams;
  const [id, kind] = [query.get('board'), query.get('kind')];
  if (!Object.hasOwn(BETTER, kind) || !(boards[id] !== undefined || (id === 'all' && kind === 'top'))) return reply(400);
  const player = request.headers.get('x-player') ?? '';
  const list = await ranking(env, id, kind);
  const show = (r, i) => ({ rank: i + 1, name: r.name, value: r.value, board: r.board, mode: r.mode, me: r.player === player });
  const mine = list.findIndex((r) => r.player === player);
  const self = PLAYER.test(player) ? await env.DB.prepare('SELECT name FROM players WHERE id = ?1').bind(player).first() : null;
  return json({ of: list.length, rows: list.slice(0, TOP).map(show), me: mine < 0 ? null : show(list[mine], mine), name: self?.name ?? null });
}

async function profile(request, env) {
  const player = request.headers.get('x-player') ?? '';
  if (!PLAYER.test(player)) return reply(401);
  if (request.method === 'DELETE') {
    for (const sql of ['DELETE FROM scores WHERE player = ?1', 'DELETE FROM runs WHERE player = ?1', 'DELETE FROM players WHERE id = ?1']) await env.DB.prepare(sql).bind(player).run();
    return reply(204);
  }
  if (await tooMany(request, env)) return reply(429);
  const name = tidyName((await request.text()).slice(0, 200));
  if (!name) return reply(400);
  await env.DB.prepare('INSERT INTO players (id, name, hidden, created) VALUES (?1, ?2, 0, ?3) ON CONFLICT(id) DO UPDATE SET name = ?2').bind(player, name, new Date().toISOString()).run();
  return json({ name });
}

async function api(request, env, path) {
  const { method } = request;
  if (path === '/api/runs' && method === 'POST') return store(request, env);
  if (path === '/api/board' && method === 'GET') return board(request, env);
  if (path === '/api/player' && (method === 'PUT' || method === 'DELETE')) return profile(request, env);
  if (!allowed(request, env)) return reply(401);
  if (path === '/api/track' && method === 'GET') return reply(204);
  return reply(404);
}

const KINDS = { webp: 'image/webp', bin: 'application/octet-stream', mp3: 'audio/mpeg' };

/** The music and the bigger files of the worlds, which are kept in the database. */
async function asset(env, path, type) {
  const { results } = await env.DB.prepare('SELECT part FROM assets WHERE path = ?1 ORDER BY n').bind(path).all();
  if (!results.length) return reply(404, 'Not found');
  return new Response(bytesOf(results.map((r) => r.part).join('')), {
    headers: { 'content-type': type, 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff' },
  });
}

// A page left open over an update asks for scripts that are gone. It starts again with the new
// ones, unless it has just done so.
const RENEW = `const t = +(sessionStorage.renewed ?? 0);
if (Date.now() - t < 60000) throw new Error('This part of the game is missing');
sessionStorage.renewed = Date.now();
location.reload();
await new Promise(() => {});`;

export default {
  async fetch(request, env) {
    let path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) return api(request, env, path);
    if (path === '/') path = '/index.html';
    if (/^\/src\/(looks|music)\//.test(path)) {
      const kind = KINDS[path.split('.').pop()];
      if (kind) return asset(env, path, kind);
    }
    if (!Object.hasOwn(files, path)) {
      if (!/^\/(app|src)\/[\w/-]+\.js$/.test(path)) return reply(404, 'Not found');
      return new Response(RENEW, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
    }
    const [type, text, encoding] = files[path];
    const body = encoding === 'base64' ? Uint8Array.from(atob(text), (c) => c.charCodeAt(0)) : text;
    // The name of a packed script changes with what is in it, so it is good for ever.
    const cache = path.startsWith('/app/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    return new Response(body, {
      headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff' },
    });
  },
};
