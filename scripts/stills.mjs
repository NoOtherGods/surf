// Draws every item a case can hold into src/looks/stills.webp. Needs Playwright.
import { createHash } from 'node:crypto';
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
const url = `http://localhost:${server.address().port}/`;
const ACROSS = 12;
const { ITEMS } = await import(new URL('src/unlocks.js', root));
const rows = Math.ceil(ITEMS.length / ACROSS);

// Without a graphics card this is slow, so four browsers draw a few rows each.
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const TEAM = 4;
const share = Math.ceil(rows / TEAM);
const strips = await Promise.all(Array.from({ length: TEAM }, async (_, k) => {
  const browser = await launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  await page.goto(url);
  const data = await page.evaluate(async ([from, to]) => {
    const [{ pictures, SHEET }, { ITEMS: all }, { gloveUp }, { Hands }, { pulse }] = await Promise.all(['gallery', 'unlocks', 'looks/hand', 'hands', 'alive'].map((name) => import(`/src/${name}.js`)));
    await gloveUp(new Hands(true)); // the full glove, not the simple one
    pulse(0.1);
    const some = all.slice(from, to);
    const canvas = Object.assign(document.createElement('canvas'), { width: SHEET.w * SHEET.across, height: SHEET.h * Math.ceil(some.length / SHEET.across) });
    const pen = canvas.getContext('2d');
    const shots = pictures(some);
    for (const [i, item] of some.entries()) {
      const img = new Image();
      img.src = shots.get(item.id);
      await img.decode();
      pen.drawImage(img, (i % SHEET.across) * SHEET.w, Math.floor(i / SHEET.across) * SHEET.h);
    }
    return canvas.toDataURL();
  }, [k * share * ACROSS, (k + 1) * share * ACROSS]);
  await browser.close();
  return data;
}));

const browser = await launch();
const page = await browser.newPage();
await page.goto(url);
const data = await page.evaluate(async (list) => {
  const all = await Promise.all(list.map(async (src) => {
    const img = Object.assign(new Image(), { src });
    await img.decode();
    return img;
  }));
  const canvas = Object.assign(document.createElement('canvas'), { width: all[0].width, height: all.reduce((sum, img) => sum + img.height, 0) });
  let y = 0;
  for (const img of all) {
    canvas.getContext('2d').drawImage(img, 0, y);
    y += img.height;
  }
  return canvas.toDataURL('image/webp', 0.86);
}, strips);
const file = Buffer.from(data.split(',')[1], 'base64');
writeFileSync(new URL('src/looks/stills.webp', root), file);
const mark = createHash('sha256').update(file).update(ITEMS.map((i) => i.id).join()).digest('hex').slice(0, 12);
const code = new URL('src/gallery.js', root);
writeFileSync(code, readFileSync(code, 'utf8').replace(/STILLS = '\w*'/, `STILLS = '${mark}'`));
await browser.close();
server.close();
