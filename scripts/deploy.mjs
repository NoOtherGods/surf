// Deploys the game to Cloudflare Pages. The files travel inside a small worker,
// which avoids the separate asset upload and its short-lived token.
//   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/deploy.mjs
// Add TRACK_CODE=... to set or change the private code, which opens surf_utopia.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { boards, freeBoards } from '../src/boards.js';
import { COLUMNS, INDEXES, TABLES } from '../worker/schema.js';

const PROJECT = 'thumb-surf';
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
const cloud = `https://api.cloudflare.com/client/v4/accounts/${account}`;
const base = `${cloud}/pages/projects`;
const root = new URL('../', import.meta.url);
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', webmanifest: 'application/manifest+json' };

const files = {};
const list = (d) => readdirSync(new URL(d, root), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => d + f);
for (const f of ['index.html', 'style.css', 'manifest.webmanifest', ...list('src/'), ...list('vendor/')]) {
  files['/' + f] = [`${types[f.split('.').pop()]}; charset=utf-8`, readFileSync(new URL(f, root), 'utf8')];
}
for (const f of readdirSync(new URL('icons/', root)).filter((f) => f.endsWith('.png'))) {
  files['/icons/' + f] = ['image/png', readFileSync(new URL('icons/' + f, root), 'base64'), 'base64'];
}
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const build = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') ? '-dirty' : '');
const modules = {
  'index.js': readFileSync(new URL('worker/index.js', root), 'utf8'),
  'files.js': `export default ${JSON.stringify(files)};`,
  'names.js': readFileSync(new URL('worker/names.js', root), 'utf8'),
  'boards.js': `export default ${JSON.stringify(boards)};\nexport const free = ${JSON.stringify(freeBoards)};`,
  'build.js': `export default ${JSON.stringify(build)};`,
};

async function api(url, options = {}) {
  const r = await fetch(url, { ...options, headers: { authorization: `Bearer ${token}`, ...options.headers } });
  const body = await r.json();
  if (!body.success) throw new Error(`${r.status} ${JSON.stringify(body.errors)}`);
  return body.result;
}

const projects = await api(base);
if (!projects.some((p) => p.name === PROJECT)) {
  await api(base, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: PROJECT, production_branch: 'main' }),
  });
}

// Recorded runs and leaderboards live in a D1 database.
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const DATABASE = 'thumb-surf-runs';
let database = (await api(`${cloud}/d1/database?name=${DATABASE}`)).find((d) => d.name === DATABASE);
database ??= await api(`${cloud}/d1/database`, json('POST', { name: DATABASE }));
const query = async (sql) => (await api(`${cloud}/d1/database/${database.uuid}/query`, json('POST', { sql })))[0].results;
for (const sql of TABLES) await query(sql);
const has = new Set((await query("SELECT name FROM pragma_table_info('runs')")).map((c) => c.name));
for (const [name, type] of Object.entries(COLUMNS)) if (!has.has(name)) await query(`ALTER TABLE runs ADD COLUMN ${name} ${type}`);
for (const sql of INDEXES) await query(sql);

// The music and the pictures of the worlds are too big for the worker, so they go in the
// database too. Only those that changed are sent. Browsers keep
// them for a week, so give a file that changes a new name.
const PART = 700000; // a row holds at most 2 MB
const stored = new Map((await query('SELECT path, hash FROM assets WHERE n = 0')).map((r) => [r.path, r.hash]));
for (const f of readdirSync(new URL('src/', root), { recursive: true }).filter((f) => /^(looks|music)\/.*\.(webp|bin|mp3)$/.test(f))) {
  const path = '/src/' + f;
  const bytes = readFileSync(new URL(path.slice(1), root));
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (stored.get(path) === hash) continue;
  const text = bytes.toString('base64');
  const send = (sql, params) => api(`${cloud}/d1/database/${database.uuid}/query`, json('POST', { sql, params }));
  await send('DELETE FROM assets WHERE path = ?1', [path]);
  // The first part goes last: it says that the file is complete.
  for (let n = Math.ceil(text.length / PART) - 1; n >= 0; n--) {
    await send('INSERT INTO assets (path, n, hash, part) VALUES (?1, ?2, ?3, ?4)', [path, n, hash, text.slice(n * PART, (n + 1) * PART)]);
  }
  console.log(`Stored ${path}`);
}
const production = { d1_databases: { DB: { id: database.uuid } } };
if (process.env.TRACK_CODE) production.env_vars = { TRACK_CODE: { type: 'secret_text', value: process.env.TRACK_CODE } };
await api(`${base}/${PROJECT}`, json('PATCH', { deployment_configs: { production } }));

const inner = new FormData();
inner.set('metadata', JSON.stringify({ main_module: 'index.js', compatibility_date: '2026-12-01' }));
for (const [name, source] of Object.entries(modules)) {
  inner.set(name, new File([source], name, { type: 'application/javascript+module' }));
}
const packed = new Response(inner);
const form = new FormData();
form.set('manifest', '{}');
form.set('branch', 'main');
form.set('_worker.bundle', new File([await packed.arrayBuffer()], '_worker.bundle', { type: packed.headers.get('content-type') }));
const deployment = await api(`${base}/${PROJECT}/deployments`, { method: 'POST', body: form });
const project = await api(`${base}/${PROJECT}`);
console.log(`Deployed ${build}, ${deployment.id}, to https://${project.subdomain}`);
