// Whale Sky (minimal): whales as big as towns swim through a yellow sky.
import * as THREE from 'three';
import { Soup, dice, dress, mix, smooth, v } from './kit.js';
import { banners, besides } from './depth.js';
import { TAU, crowd, journey } from './life.js';
import { birds, clouds, shapes } from './worlds.js';

const curve = (points) => (t) => {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < t) i++;
  const [a, b] = [points[i - 1], points[i]];
  return mix(a[1], b[1], smooth(a[0], b[0], t));
};
const WIDE = curve([[0, 0.012], [0.04, 0.075], [0.14, 0.135], [0.32, 0.158], [0.52, 0.125], [0.74, 0.058], [0.9, 0.022], [1, 0.014]]);
const TOP = curve([[0, 0.012], [0.05, 0.045], [0.18, 0.092], [0.36, 0.118], [0.56, 0.095], [0.76, 0.05], [0.9, 0.024], [1, 0.008]]);
const LOW = curve([[0, 0.014], [0.05, 0.075], [0.16, 0.138], [0.34, 0.142], [0.54, 0.09], [0.76, 0.042], [0.9, 0.022], [1, 0.008]]);

/** A fin: cross-sections from root to tip, each [x, y, front, back, thick]. */
function fin(rows, mirror = 1) {
  const [p, idx] = [[], []];
  const n = 10;
  for (const [x, y, front, back, thick] of rows) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const c = (1 - Math.cos(a)) / 2;
      p.push(x * mirror, y + Math.sin(a) * thick * (1 - 0.6 * c), mix(front, back, c));
    }
  }
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [(j - 1) * n + i, (j - 1) * n + ((i + 1) % n), j * n + i, j * n + ((i + 1) % n)];
    idx.push(...(mirror > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function body() {
  const [n, m] = [44, 36];
  const [p, idx] = [[], []];
  for (let j = 0; j <= n; j++) {
    const t = (j / n) ** 1.15;
    for (let i = 0; i <= m; i++) {
      const a = (i / m) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const up = c > 0 ? TOP(t) : LOW(t);
      // Flat along the brow, round in the throat.
      p.push(s * WIDE(t) * (1 - 0.1 * Math.max(0, c)), Math.sign(c) * Math.abs(c) ** 0.9 * up - 0.02 * smooth(0.6, 1, t) * 0 + 0.018 * smooth(0.55, 1, t), t - 0.5);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
    const a = j * (m + 1) + i;
    idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The side turned out, whichever way the grid was wound.
  if (g.attributes.normal.getY((m + 1) * 20) < 0) {
    g.index.array.reverse();
    g.computeVertexNormals();
  }
  return g;
}

/** One whale, a unit long, nose to -z. town: with a harbour on its back. */
function whale(town) {
  const soup = new Soup(1e9);
  const G = shapes();
  const o = v(0, 0, 0);
  const [SKIN, BELLY] = ['#fdf9ef', '#c9d5e4'];
  soup.add(body(), o, { colour: (x, y, z) => (y < -0.022 - 0.05 * smooth(-0.1, 0.3, z) && z < 0.28 ? BELLY : SKIN), kind: 0 });
  for (const s of [-1, 1]) {
    soup.add(fin([[0.10, -0.075, -0.25, -0.13, 0.016], [0.17, -0.10, -0.235, -0.11, 0.015], [0.25, -0.125, -0.19, -0.075, 0.011], [0.32, -0.14, -0.13, -0.045, 0.007], [0.355, -0.142, -0.075, -0.04, 0.002]], s), o, { colour: (x, y) => SKIN });
    soup.add(fin([[0, 0.018, 0.44, 0.53, 0.012], [0.05, 0.022, 0.462, 0.545, 0.011], [0.11, 0.032, 0.505, 0.575, 0.008], [0.165, 0.045, 0.56, 0.605, 0.004], [0.19, 0.05, 0.605, 0.618, 0.001]], s), o, { colour: SKIN });
    // Eyes, with a lid.
    soup.add(new THREE.SphereGeometry(1, 14, 10), v(s * 0.121, -0.022, -0.365), { scale: [0.006, 0.0085, 0.0095], colour: '#22305c' });
    soup.add(new THREE.SphereGeometry(1, 8, 6), v(s * 0.1262, -0.019, -0.368), { scale: 0.0022, colour: '#ffffff', kind: 1 });
  }
  soup.add(fin([[0, 0.055, 0.17, 0.24, 0.006], [0.001, 0.075, 0.195, 0.246, 0.004], [0.002, 0.092, 0.225, 0.25, 0.001]]), o, { colour: SKIN });
  if (town) {
    const r = dice(town * 77 + 5);
    const back = (z) => TOP(z + 0.5) + 0.018 * smooth(0.55, 1, z + 0.5);
    for (let i = 0; i < 34; i++) {
      const z = mix(-0.27, 0.10, r());
      const x = (r() - 0.5) * 0.12;
      const y = back(z) * Math.sqrt(Math.max(0, 1 - (x / WIDE(z + 0.5)) ** 2)) ** 0.9 - 0.004;
      const s = mix(0.006, 0.012, r());
      const h = s * mix(1, 2.6, r() ** 2);
      soup.add(G.unit, v(x, y, z), { scale: [s, h, s], turn: r() * 0.6, colour: i % 5 ? '#fffdf6' : '#f2683c' });
      soup.add(i % 3 ? G.dome : G.unit, v(x, y + h, z), { scale: i % 3 ? s * 0.5 : [s * 1.15, s * 0.16, s * 1.15], colour: i % 3 ? '#2b3f86' : '#f2683c' });
      soup.add(G.unit, v(x, y + h * 0.35, z), { scale: [s * 0.28, h * 0.3, s * 1.04], turn: 0, colour: '#ffcf5a', kind: 1 });
    }
    soup.add(G.round, v(0, back(-0.09) - 0.004, -0.09), { scale: [0.006, 0.06, 0.006], colour: '#fffdf6' });
    soup.add(G.dome, v(0, back(-0.09) + 0.056, -0.09), { scale: 0.0085, colour: '#f2683c' });
  }
  const g = new THREE.Group();
  soup.build(null, g);
  return g.children[0].geometry;
}

const skin = () => dress(new THREE.MeshLambertMaterial(), {
  key: 'whale',
  vertex: 'attribute vec4 tint;varying vec4 vT;varying vec3 vO;uniform float uSwim;',
  move: `vT=tint;vO=position;{float k=position.z+.5,t=uTime*uSwim+modelMatrix[0].x*3.;
    float bend=.075*k*k;transformed.y+=sin(t-k*2.6)*bend+.012*sin(t);
    float f=smoothstep(.12,.36,abs(position.x))*(1.-smoothstep(.0,.2,position.z));transformed.y+=sin(t*.8+.6)*.10*f;}`,
  head: 'varying vec4 vT;varying vec3 vO;',
  uniforms: { uSwim: { value: 0.85 } },
  body: `vec3 c=pow(vT.rgb,vec3(2.2));float shine=step(.9,vT.a);float px=fwidth(vO.x)+fwidth(vO.y);
    if(vO.y<-.012&&vO.z<.2&&abs(vO.x)<.15){float a=atan(vO.x,-vO.y+.02)*13.;float w=fwidth(a);float g=smoothstep(.30,.42,abs(fract(a)-.5))*(1.-smoothstep(.3,1.,w))*smoothstep(-.012,-.04,vO.y)*smoothstep(.2,.02,vO.z);c*=1.-.24*g;}
    float jaw=vO.y+.030+.10*(vO.z+.5)*(vO.z+.5)-.02*smoothstep(-.46,-.36,vO.z);c*=1.-.45*step(vO.z,-.30)*smoothstep(.0022+px,.0012,abs(jaw));
    float sp=vnoise(vO.xz*150.)*vnoise(vO.zx*61.+4.);c*=1.-.10*step(.52,sp)*step(0.,vO.y)*step(shine,.5);
    light+=c*shine;diffuseColor.rgb=c*(1.-shine);`,
  glow: 'float e=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=pow(uNear,vec3(2.2))*e*.35;',
});

export const whales = {
  name: 'Whale Sky', css: ['#f7c545', '#27397d'],
  sky: { high: '#f0a63c', mid: '#f9cb62', sunSize: 0.075, sun: '#fffbe6', stars: 0, bands: '#fff3cf' },
  sunAt: [-0.36, 0.62, -0.70], sunColour: '#fff2cf', sunLight: 2.35, hemi: ['#fff0c8', '#8fa0d8', 1.9],
  near: '#fff0bd', far: '#fbd987', mist: '#fff1cd', dens: 0.0000125, floor: [-3600, 1900],
  ramp: { face: '#27397d', face2: '#3a50a0', edge: '#fffdf4', keel: '#1b2860', seam: '#6f86d6', boost: '#ffcf5a', hop: '#f2683c', hop2: '#ff8a5c', seamAmount: 0.4 },
  gate: '#f2683c', theme: 'arcadia', streaks: ['#ffffff'],
  specks: { count: 170, size: 6, colour: '#ffffff', wind: [80, 30, 110], alpha: 0.95 },
  horizon: [
    { far: 38000, high: 7200, up: -2600, kind: 'clouds', size: 1.5, colour: '#fff6dc', haze: 0.12 },
    { far: 85000, high: 24000, up: -4000, kind: 'clouds', size: 1.7, colour: '#ffe7ae', haze: 0.3 },
    { far: 190000, high: 78000, up: -9000, kind: 'clouds', size: 1.5, colour: '#fbcf74', haze: 0.42 },
  ],
  build({ way, group, ticks }) {
    const r = dice(41);
    const soup = new Soup();
    const G = shapes();
    const people = [];
    const flags = [];
    const [WHITE, NAVY, CORAL] = ['#fffdf4', '#27397d', '#f2683c'];
    // Whale-watching harbours: round decks on one tall leg, with a lighthouse and a crowd.
    const taken = [];
    for (let i = 0; i < way.length / 420; i++) {
      const R = mix(420, 1050, r() ** 1.5);
      const s = way.beside(i * 420, (r() < 0.5 ? -1 : 1) * mix(2100, 8500, r()), mix(-1300, 500, r()));
      if (!way.clear(s.p, R, s.p.y - 9000, s.p.y + R * 2, 850) || taken.some((q) => q.p.distanceTo(s.p) < q.R + R + 1500)) continue;
      taken.push({ p: s.p, R });
      const { p } = s;
      const at = (h) => p.clone().add(v(0, h, 0));
      soup.add(G.round, at(-60), { scale: [R, 60, R], colour: WHITE });
      soup.add(G.round, at(-130), { scale: [R * 0.8, 70, R * 0.8], colour: CORAL });
      soup.add(G.round, at(-9000), { scale: [R * 0.13, 8880, R * 0.13], colour: WHITE });
      soup.add(G.dome, at(-130), { scale: [R * 0.6, -R * 0.55, R * 0.6], colour: NAVY });
      const h = R * mix(0.9, 1.7, r());
      if (i % 2) {
        soup.add(G.round, at(0), { scale: [R * 0.17, h, R * 0.17], colour: WHITE });
        soup.add(G.round, at(h * 0.45), { scale: [R * 0.175, h * 0.16, R * 0.175], colour: CORAL });
        soup.add(G.round, at(h), { scale: [R * 0.24, R * 0.05, R * 0.24], colour: NAVY });
        soup.add(G.round, at(h), { scale: [R * 0.12, R * 0.22, R * 0.12], colour: '#ffd45e', kind: 1 });
        soup.add(G.dome, at(h + R * 0.22), { scale: R * 0.17, colour: CORAL });
      } else for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + r();
        const q = p.clone().add(v(Math.cos(a) * R * 0.48, 0, Math.sin(a) * R * 0.48));
        const w = R * mix(0.2, 0.3, r());
        soup.add(G.unit, q, { turn: a, scale: [w, w * 1.2, w], colour: WHITE });
        soup.add(G.dome, q.clone().add(v(0, w * 1.2, 0)), { scale: w * 0.5, colour: k % 2 ? NAVY : CORAL });
        soup.add(G.unit, q.clone().add(v(0, w * 0.2, 0)), { turn: a, scale: [w * 0.3, w * 0.55, w * 1.04], colour: NAVY });
      }
      const n = Math.round(R / 45);
      for (let k = 0; k < n; k++) {
        const a = r() * TAU;
        people.push({ p: p.clone().add(v(Math.cos(a) * R * 0.88, 0, Math.sin(a) * R * 0.88)), yaw: Math.atan2(s.p.x - way.at(i * 420).p.x, s.p.z - way.at(i * 420).p.z) + Math.PI + (r() - 0.5) });
      }
      flags.push({ p: at(i % 2 ? h + R * 0.75 : R * 0.9), turn: 0.6, wide: R * 0.6, tall: R * 0.24 });
      soup.add(G.unit, at(i % 2 ? h + R * 0.3 : 0), { scale: [14, i % 2 ? R * 0.47 : R * 0.92, 14], colour: NAVY });
    }
    group.add(banners(way, soup, G.unit, { colours: [CORAL, WHITE, NAVY], pole: WHITE, every: 1700, wide: 760, tall: 230 }));
    soup.build(dress(new THREE.MeshLambertMaterial(), { key: 'plain', vertex: 'attribute vec4 tint;varying vec4 vT;', move: 'vT=tint;', head: 'varying vec4 vT;', body: 'vec3 c=pow(vT.rgb,vec3(2.2));float s=step(.9,vT.a);light+=c*s;diffuseColor.rgb=c*(1.-s);' }), group);
    group.add(crowd(people, { size: 120, coats: [CORAL, NAVY, '#ffffff', '#3f9fb0'] }));

    // The whales. Each waits far off, then swims past just when a rider gets there.
    const [plain, town, town2] = [whale(0), whale(1), whale(2)];
    const material = skin();
    const swim = (geo, size, from, to, over, options) => {
      const m = new THREE.Mesh(geo, material);
      m.scale.setScalar(size);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      group.add(m);
      const [a, b] = [v(0, 0, 0), v(0, 0, 0)];
      const mid = from.clone().lerp(to, 0.5).add(over);
      const curveAt = (u, out) => out.copy(from).multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(to, u * u);
      journey(ticks, options, (u, dt, t) => {
        curveAt(u, a);
        curveAt(u + 0.004, b);
        m.position.copy(a);
        m.position.y += Math.sin(t * 0.3 + size) * size * 0.015;
        const d = b.sub(a).normalize();
        m.rotation.set(Math.asin(d.y), Math.atan2(-d.x, -d.z), Math.sin(t * 0.23 + size) * 0.09, 'YXZ');
        m.visible = u > 0 ? u < 1 : true;
      });
      return m;
    };
    /** Free for a whale all the way? */
    const open = (from, to, over, size) => {
      const mid = from.clone().lerp(to, 0.5).add(over);
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const p = from.clone().multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(to, u * u);
        if (!way.clear(p, size * 0.5, p.y - size * 0.27, p.y + size * 0.22, 500)) return false;
      }
      return true;
    };
    let kind = 0;
    for (let d = 3500; d < way.length - 4000; d += 6200) {
      for (let k = 0; k < 14; k++) {
        const style = (kind + k) % 3;
        const side = r() < 0.5 ? -1 : 1;
        const size = style === 0 ? mix(9000, 12500, r()) : style === 1 ? mix(4200, 7000, r()) : mix(13000, 19000, r());
        const s = way.at(d + 3500);
        const point = (ahead, right, up) => s.p.clone().addScaledVector(s.ahead, ahead).addScaledVector(s.right, right * side).add(v(0, up, 0));
        // Over the course with its shadow, along beside it, or a giant going down in the distance.
        const [a, b] = style === 0 ? [point(9000, 13000, 5600 + k * 300), point(-1500, -15000, 5200 + k * 300)]
          : style === 1 ? [point(-3000, 3600 + k * 260, 900), point(16000, 4600 + k * 300, 100)]
          : [point(15000, 15000 + k * 400, 1500), point(9000, -4000 - k * 200, 7500 + k * 300)];
        const over = v(0, style === 2 ? 1500 : 0, 0);
        if (!open(a, b, over, size)) continue;
        swim([town, plain, town2][style], size, a, b, over, { at: d + 3500, lead: 9000, seconds: style === 1 ? 15 : 24, wait: 0.12 });
        if (style === 1) swim(plain, size * 0.42, a.clone().add(v(0, size * 0.3, 0)).addScaledVector(s.right, side * size * 0.3), b.clone().add(v(0, size * 0.3, 0)).addScaledVector(s.right, side * size * 0.3), over, { at: d + 3500, lead: 9000, seconds: 16.5, wait: 0.12 });
        kind++;
        break;
      }
    }
    // The great one leaps out of the clouds and over the course.
    const s = way.at(way.length * 0.66);
    const size = 24000;
    const from = s.p.clone().addScaledVector(s.ahead, 17000).addScaledVector(s.right, 21000).add(v(0, -19000, 0));
    const to = s.p.clone().addScaledVector(s.ahead, 9000).addScaledVector(s.right, -23000).add(v(0, -21000, 0));
    let up = 60000;
    while (up < 130000 && !open(from, to, v(0, up, 0), size)) up += 5000;
    swim(town2, size, from, to, v(0, up, 0), { at: way.length * 0.66, lead: 8000, seconds: 15 });
    // And two old ones that are always there, far off.
    const xs = way.path.map((q) => q.p[0]);
    const zs = way.path.map((q) => q.p[2]);
    const heart = v((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2);
    const out = Math.hypot(Math.max(...xs) - heart.x, Math.max(...zs) - heart.z);
    for (const [k, big] of [[0.25, 52000], [0.8, 64000]]) {
      const m = new THREE.Mesh(town, material);
      m.frustumCulled = false;
      group.add(m);
      ticks.push((t, dt, y, pos) => {
        const a = t * 0.012 + k * 9;
        const R = out + big + 14000;
        const [x, z] = [heart.x + Math.cos(a) * R - pos[0], heart.z + Math.sin(a) * R - pos[2]];
        // Drawn nearer and smaller by the same share, so that it looks as far as it is but stays in sight.
        const f = Math.min(1, 62000 / Math.hypot(x, z));
        m.position.set(pos[0] + x * f, y + (11000 + Math.sin(t * 0.1 + k) * 900) * f, pos[2] + z * f);
        m.rotation.y = -a - Math.PI;
        m.scale.setScalar(big * f);
      });
    }
    group.add(clouds(way, '#ffffff', r, { count: Math.round(70 * way.size), up: -2900 }));
    group.add(birds(besides(way, { every: 900, off: [600, 2600], radius: 10, low: 300, high: 1500, seed: 9 }).map((q) => ({ p: q.p.add(v(0, 500 + q.r * 1500, 0)), r: 250 + q.r * 900 })), '#27397d', 60));
  },
};
