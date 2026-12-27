// Draws an animation as numbered frames in one picture, as seen on a phone:
// node scripts/filmstrip.cjs <knife> <draw|0|1...> <out.png> [frames=24] [from] [to]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const [, , knife = 'butterfly', which = 'draw', out = 'strip.png', frames = '24', from = '', to = ''] = process.argv;
const page = `<!DOCTYPE html><body style="margin:0;background:#222"><script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>
<script type="module">
import * as THREE from 'three';
import { Hands } from '/src/hands.js';
import { MOVES } from '/src/moves/index.js';
import { FINISHES } from '/src/unlocks.js';
const n = ${+frames}, W = 262, H = 340, across = 8, rows = Math.ceil(n / across);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W * across, H * rows); r.autoClear = false; r.setScissorTest(true); r.setClearColor('#b98a6c');
document.body.append(r.domElement);
const h = new Hands(false);
h.resize(393 / 852); h.size = 0.8; h.wear({ ...FINISHES[0], model: '${knife}' });
const c = '${which}' === 'draw' ? MOVES['${knife}'].draw : MOVES['${knife}'].inspects[+'${which}'];
const a = +('${from}' || 0), b = +('${to}' || c.length);
h.play(c); h.blend = 1;
const game = { rampNormal: [1, 0, 0], vel: [0, 0, 0], state: 'running' };
let t = 0;
const label = (i, text) => { const d = document.createElement('div'); d.textContent = text; d.style = 'position:absolute;font:bold 18px sans-serif;color:#fff;left:' + ((i % across) * W + 6) + 'px;top:' + (Math.floor(i / across) * H + 4) + 'px'; document.body.append(d); };
for (let i = 0; i < n; i++) {
  const goal = a + ((b - a) * i) / (n - 1);
  while (t < goal - 1e-6) { const d = Math.min(0.01, goal - t); h.update(game, 0, d); t += d; }
  if (t === 0) h.update(game, 0, 1e-4);
  const x = (i % across) * W, y = (rows - 1 - Math.floor(i / across)) * H;
  r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.clear();
  // The lower six tenths of the screen.
  h.camera.setViewOffset(393, 852, 0, 852 - 510, 393, 510);
  r.render(h.scene, h.camera);
  label(i, goal.toFixed(2));
}
window.done = true;
</script>`;
const server = http.createServer((q, a) => {
  if (q.url === '/') return a.setHeader('content-type', 'text/html').end(page);
  fs.readFile(path.join(root, q.url), (e, d) => {
    a.statusCode = e ? 404 : 200;
    a.setHeader('content-type', 'text/javascript');
    a.end(d);
  });
});
server.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 262 * 8, height: 340 * Math.ceil(+frames / 8) } });
  p.on('pageerror', (e) => console.error(e.message));
  p.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await p.goto(`http://localhost:${server.address().port}/`);
  await p.waitForFunction(() => window.done, null, { timeout: 50000 });
  await p.screenshot({ path: out });
  await b.close();
  server.close();
});
