// Stores a converted map where only devices with the recording code can load it.
//   node scripts/upload_map.mjs utopia map.bin   (same Cloudflare variables as deploy.mjs)
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const [name, file] = process.argv.slice(2);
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
const database = (await api(`${cloud}?name=thumb-surf-runs`)).find((d) => d.name === 'thumb-surf-runs');
const query = (sql, params = []) => api(`${cloud}/${database.uuid}/query`, { sql, params });

const text = gzipSync(readFileSync(file), { level: 9 }).toString('base64');
await query('CREATE TABLE IF NOT EXISTS maps (name TEXT NOT NULL, n INTEGER NOT NULL, part TEXT NOT NULL, PRIMARY KEY (name, n))');
await query('DELETE FROM maps WHERE name = ?', [name]);
const SIZE = 700000; // a database row holds at most 2 MB
for (let n = 0; n * SIZE < text.length; n++) {
  await query('INSERT INTO maps (name, n, part) VALUES (?, ?, ?)', [name, n, text.slice(n * SIZE, (n + 1) * SIZE)]);
}
console.log(`${name}: ${text.length} characters stored`);
