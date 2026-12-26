// Serves the game, and stores recorded runs for whoever holds the code.
// Runs can only be written here. Reading them needs the Cloudflare account.
import files from './files.js';
import build from './build.js';

const MAX_BODY = 1_000_000;
const reply = (status, text = null) => new Response(text, { status, headers: { 'cache-control': 'no-store' } });

function allowed(request, env) {
  const given = request.headers.get('x-track-code') ?? '';
  const code = env.TRACK_CODE ?? '';
  if (!code || given.length !== code.length) return false;
  let diff = 0;
  for (let i = 0; i < code.length; i++) diff |= given.charCodeAt(i) ^ code.charCodeAt(i);
  return diff === 0;
}

async function api(request, env, path) {
  if (!allowed(request, env)) return reply(401);
  if (path === '/api/track' && request.method === 'GET') return reply(204);
  if (path === '/api/maps/utopia' && request.method === 'GET') {
    // Licensed to share only with permission, so this stays behind the code.
    const { results } = await env.DB.prepare('SELECT part FROM maps WHERE name = ?1 ORDER BY n').bind('utopia').all();
    if (!results.length) return reply(404);
    return new Response(results.map((r) => r.part).join(''), { headers: { 'content-type': 'text/plain', 'cache-control': 'private, no-store' } });
  }
  if (path !== '/api/runs' || request.method !== 'POST') return reply(404);
  const body = await request.text();
  if (body.length > MAX_BODY) return reply(413);
  let run;
  try {
    run = JSON.parse(body);
  } catch {
    return reply(400);
  }
  if (!/^[\w-]{8,64}$/.test(run?.id) || !Number.isInteger(run.ticks)) return reply(400);
  // A run may be sent twice, first unfinished and then complete. Keep the longer.
  await env.DB.prepare(
    `INSERT INTO runs (id, created, build, outcome, ticks, body) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT(id) DO UPDATE SET outcome = ?4, ticks = ?5, body = ?6 WHERE excluded.ticks >= runs.ticks`,
  )
    .bind(run.id, new Date().toISOString(), build, String(run.outcome).slice(0, 20), run.ticks, body)
    .run();
  return reply(204);
}

export default {
  async fetch(request, env) {
    let path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) return api(request, env, path);
    if (path === '/') path = '/index.html';
    if (!Object.hasOwn(files, path)) return reply(404, 'Not found');
    const [type, text, encoding] = files[path];
    const body = encoding === 'base64' ? Uint8Array.from(atob(text), (c) => c.charCodeAt(0)) : text;
    const cache = path.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache';
    return new Response(body, {
      headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff' },
    });
  },
};
