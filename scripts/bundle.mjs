// Packs the game for the web: fewer, smaller script files, whose names change with what is in
// them, so that a browser that has them never asks again. The game also runs from src/ as it is.
//   node scripts/bundle.mjs out   (writes it to a folder, to try it)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, relative } from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = { html: 'text/html', css: 'text/css', webmanifest: 'application/manifest+json' };
const ASSET = /new URL\((['`])\.\/([^'`]*)\1, import\.meta\.url\)/g;

async function pack(entry, names, swap = (code) => code) {
  const { outputFiles, metafile } = await build({
    ...entry, absWorkingDir: root, outdir: 'app', entryNames: names, chunkNames: '[hash]',
    bundle: true, splitting: true, minify: true, format: 'esm', target: 'safari16', write: false, metafile: true,
    alias: { three: './vendor/three.module.js' },
    plugins: [{
      name: 'addresses',
      setup(b) {
        // Pictures and the like stay where they are; only the scripts move.
        b.onLoad({ filter: /\/(src\/.*\.js|index\.html)$/ }, ({ path }) => {
          const code = swap(readFileSync(path, 'utf8'));
          const folder = '/' + relative(root, dirname(path));
          return { loader: 'js', contents: code.replace(ASSET, (_, quote, file) => `new URL(${quote}${folder}/${file}${quote}, location.origin)`) };
        });
      },
    }],
  });
  const main = Object.keys(metafile.outputs).find((o) => o.startsWith(`app/${names.split('-')[0]}-`));
  return { files: outputFiles.map((f) => ['/' + relative(root, f.path), f.text]), main: '/' + main, outputs: metafile.outputs };
}

/** Every file of the site: address to [type, text], and base64 as a third for pictures. */
export async function bundle() {
  const files = {};
  const add = (list) => {
    for (const [path, text] of list) files[path] = ['text/javascript; charset=utf-8', text];
  };
  const way = await pack({ entryPoints: ['src/wayworker.js'] }, 'way-[hash]');
  add(way.files);
  const page = readFileSync(root + 'index.html', 'utf8');
  const script = /<script type="module">([\s\S]*?)<\/script>/;
  const game = await pack(
    { stdin: { contents: page.match(script)[1], resolveDir: root, sourcefile: 'main.js' } }, 'main-[hash]',
    (code) => code.replace("new URL('./wayworker.js', import.meta.url)", `new URL('${way.main}', location.origin)`),
  );
  add(game.files);
  // What the first picture needs is asked for at once, rather than one after the other.
  const first = new Set();
  const visit = (name) => {
    if (first.has('/' + name)) return;
    first.add('/' + name);
    for (const i of game.outputs[name].imports) if (i.kind === 'import-statement') visit(i.path);
  };
  visit(game.main.slice(1));
  visit(game.outputs[game.main.slice(1)].imports.find((i) => i.kind === 'dynamic-import').path);
  const html = page
    .replace(/<script type="importmap">.*<\/script>\n/, () => [...first].map((f) => `<link rel="modulepreload" href="${f}">\n`).join(''))
    .replace(script, () => `<script type="module" src="${game.main}"></script>`);
  for (const f of ['index.html', 'style.css', 'manifest.webmanifest']) {
    files['/' + f] = [`${types[f.split('.').pop()]}; charset=utf-8`, f === 'index.html' ? html : readFileSync(root + f, 'utf8')];
  }
  for (const f of readdirSync(root + 'icons').filter((f) => f.endsWith('.png'))) {
    files['/icons/' + f] = ['image/png', readFileSync(`${root}icons/${f}`, 'base64'), 'base64'];
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? 'dist';
  for (const [path, [, text, encoding]] of Object.entries(await bundle())) {
    mkdirSync(dirname(out + path), { recursive: true });
    writeFileSync(out + path, text, encoding ?? 'utf8');
  }
}
