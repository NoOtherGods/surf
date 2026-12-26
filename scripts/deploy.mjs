// Deploys the game to Cloudflare Pages. The files travel inside a small worker,
// which avoids the separate asset upload and its short-lived token.
//   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/deploy.mjs
import { readFileSync, readdirSync } from 'node:fs';

const PROJECT = 'thumb-surf';
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
const base = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects`;
const root = new URL('../', import.meta.url);
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' };

const files = {};
const list = (d) => readdirSync(new URL(d, root)).filter((f) => f.endsWith('.js')).map((f) => d + f);
for (const f of ['index.html', 'style.css', ...list('src/'), ...list('vendor/')]) {
  files['/' + f] = [`${types[f.split('.').pop()]}; charset=utf-8`, readFileSync(new URL(f, root), 'utf8')];
}
const worker = `const files = ${JSON.stringify(files)};
export default { fetch(request) {
  let path = new URL(request.url).pathname;
  if (path === '/') path = '/index.html';
  if (!Object.hasOwn(files, path)) return new Response('Not found', { status: 404 });
  const [type, body] = files[path];
  const cache = path.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache';
  return new Response(body, { headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
} };`;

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

const inner = new FormData();
inner.set('metadata', JSON.stringify({ main_module: 'index.js', compatibility_date: '2026-12-01' }));
inner.set('index.js', new File([worker], 'index.js', { type: 'application/javascript+module' }));
const packed = new Response(inner);
const form = new FormData();
form.set('manifest', '{}');
form.set('branch', 'main');
form.set('_worker.bundle', new File([await packed.arrayBuffer()], '_worker.bundle', { type: packed.headers.get('content-type') }));
const deployment = await api(`${base}/${PROJECT}/deployments`, { method: 'POST', body: form });
const project = await api(`${base}/${PROJECT}`);
console.log(`Deployed ${deployment.id} to https://${project.subdomain}`);
