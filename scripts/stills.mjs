// Draws every item a case can hold into src/looks/stills.webp. Needs Playwright.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
  try {
    const body = readFileSync(new URL(path, root));
    res.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((go) => server.listen(0, go));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/`);
const data = await page.evaluate(async () => {
  const [{ pictures, SHEET }, { ITEMS }, { gloveUp }, { Hands }, { pulse }] = await Promise.all(['gallery', 'unlocks', 'looks/hand', 'hands', 'alive'].map((f) => import(`/src/${f}.js`)));
  await gloveUp(new Hands(true)); // the full glove, not the simple one
  pulse(0.1);
  const canvas = Object.assign(document.createElement('canvas'), { width: SHEET.w * SHEET.across, height: SHEET.h * Math.ceil(ITEMS.length / SHEET.across) });
  const pen = canvas.getContext('2d');
  const shots = pictures(ITEMS);
  for (const [i, item] of ITEMS.entries()) {
    const img = new Image();
    img.src = shots.get(item.id);
    await img.decode();
    pen.drawImage(img, (i % SHEET.across) * SHEET.w, Math.floor(i / SHEET.across) * SHEET.h);
  }
  return canvas.toDataURL('image/webp', 0.86);
});
writeFileSync(new URL('src/looks/stills.webp', root), Buffer.from(data.split(',')[1], 'base64'));
await browser.close();
server.close();
