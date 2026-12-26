// Plays the real page in a phone-sized browser with synthetic drags, and takes
// screenshots. Usage: node scripts/play.cjs <output dir> [portrait|landscape]
const { chromium, devices } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const [out = '.', orient = 'portrait'] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  if (!fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const device = devices[orient === 'landscape' ? 'iPhone 13 landscape' : 'iPhone 13'];
  const ctx = await browser.newContext({ ...device, defaultBrowserType: undefined, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/cdn.jsdelivr.net/**', (r) =>
    r.fulfill({ contentType: 'text/javascript', path: path.join(root, 'node_modules/three/build', path.basename(r.request().url())) }));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.surf);
  await page.waitForTimeout(800);
  const shot = (n) => page.screenshot({ path: path.join(out, `${orient}-${n}.png`) });
  await shot('0-ready');
  await page.touchscreen.tap(200, 300);
  await page.evaluate(() => {
    // The bot from test/bot.js, but its only output is pointermove events.
    const { game, map, input } = window.surf;
    const el = document.getElementById('view');
    const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', clientX: x, clientY: 400 }));
    let x = 200;
    fire('pointerdown', x);
    const steer = () => {
      if (game.state === 'finished') return fire('pointerup', x);
      let k = Math.max(0, game.stage);
      if (game.stage >= 0 && map.ramps[k].along(game.pos) > map.ramps[k].len - 60) k++;
      const r = map.ramps[k];
      let t = r ? r.at(Math.max(250, r.along(game.pos) + Math.max(350, game.speed * 0.5))) : map.finish.centre;
      if (r && game.rampNormal) {
        const lift = (r.at(r.along(game.pos))[1] - game.pos[1]) * 0.3;
        t = t.map((c, i) => c + r.into[i] * lift);
      }
      const want = Math.atan2(-(t[0] - game.pos[0]), -(t[2] - game.pos[2]));
      const err = Math.atan2(Math.sin(want - game.yaw), Math.cos(want - game.yaw));
      x -= (Math.max(-0.1, Math.min(0.1, err * 0.3)) * 180) / Math.PI / input.sens;
      fire('pointermove', x);
      requestAnimationFrame(steer);
    };
    steer();
  });
  let n = 1;
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const s = await page.evaluate(() => ({ t: surf.game.time, state: surf.game.state, stage: surf.game.stage, ramp: !!surf.game.rampNormal }));
    if (s.state === 'finished') break;
    const id = s.stage + (s.ramp ? 'r' : 'a');
    if (!seen.has(id)) { seen.add(id); await shot(`${n++}-stage${id}`); }
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(500);
  await shot('finish');
  console.log(await page.evaluate(() => ({ state: surf.game.state, time: surf.game.time, falls: surf.game.falls, saved: localStorage.length, overflow: document.documentElement.scrollWidth - innerWidth })));
  await page.tap('#again');
  await page.tap('#settings');
  await page.waitForTimeout(300);
  await shot('settings');
  await page.tap('label:has(#mode-pro)');
  await page.tap('#close');
  await page.touchscreen.tap(300, 300);
  const cdp = await ctx.newCDPSession(page);
  const box = await page.locator('#padD').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 30, y: box.y + 40, id: 1 }, { x: 330, y: 300, id: 2 }] });
  await page.waitForTimeout(400);
  console.log('pro', await page.evaluate(() => ({ keys: surf.input.keys, touching: surf.input.touching, state: surf.game.state })));
  await shot('pro');
  console.log('errors', errors);
  await browser.close();
  server.close();
})();
