// Three of the worlds. Each has a look (light, air, ramps) and a
// build(kit) that puts up its scenery along the course.
import * as THREE from 'three';
import { Soup, air, clamp, dice, dress, fbm, mix, painted, rgb, smooth, v, AIR } from './kit.js';
import { mergeGeometries } from './merge.js';
import { terrain } from './land.js';
import { gallery } from './life.js';
import { banners } from './depth.js';

const S = 80; // the scenery is modelled at a smaller scale
const TAU = Math.PI * 2;

// --- Shapes, all with their feet at 0 ----------------------------------------
const lathe = (points, n = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** Crisp edges: every point twice, so each band is shaded by itself. */
const turned = (points, n) => {
  const parts = [];
  for (let i = 1; i < points.length; i++) parts.push(lathe([points[i - 1], points[i]], n));
  return merge(parts);
};
function merge(list) {
  return mergeGeometries(list.map((g) => {
    const o = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) o.setAttribute(k, g.attributes[k]);
    if (g.index) o.setIndex(g.index);
    return o;
  }));
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

function archShape(w, h, wide, tall) {
  const s = new THREE.Shape();
  s.moveTo(-wide / 2, 0);
  s.lineTo(-wide / 2, tall);
  s.lineTo(wide / 2, tall);
  s.lineTo(wide / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.absarc(0, h, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  s.closePath();
  return s;
}
const solidOf = (shape, depth, segments = 14) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segments }).translate(0, 0, -depth / 2);

const column = (h, r) => merge([
  turned([[r, r * 0.9], [r * 0.86, h - r * 1.2]], 20),
  turned([[r * 1.25, r * 0.35], [r * 1.25, r * 0.7], [r, r * 0.9]], 20),
  box(r * 2.8, r * 0.35, r * 2.8),
  turned([[r * 0.86, h - r * 1.2], [r * 1.25, h - r * 0.55]], 20),
  box(r * 2.8, r * 0.55, r * 2.8).translate(0, h - r * 0.55, 0),
]);

/** A floating plinth: a flat top, crisp steps under it, and a long point. */
const plinth = (r, depth, n = 48) => turned([
  [0, 0], [r, 0], [r, -r * 0.07], [r * 0.93, -r * 0.07], [r * 0.93, -r * 0.2], [r * 0.8, -r * 0.2], [r * 0.8, -r * 0.36],
  [r * 0.62, -r * 0.36], [r * 0.5, -depth * 0.42], [r * 0.36, -depth * 0.42], [0, -depth],
].map((p) => p).reverse(), n);

const dome = (r, n = 32) => lathe(Array.from({ length: 11 }, (_, i) => [Math.max(0.001, r * Math.cos((i / 10) * Math.PI / 2)), r * Math.sin((i / 10) * Math.PI / 2)]), n);
const cypress = () => lathe([[0.001, 0], [0.62, 0.5], [0.9, 1.6], [0.86, 3], [0.55, 5], [0.2, 6.6], [0.001, 7.2]], 14);
const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

// --- Things that move ---------------------------------------------------------
/** Birds that circle and flap, all in one draw. */
export function birds(places, colour, size = 60) {
  const wing = new THREE.BufferGeometry();
  // x out along the wings, y how much each point flaps
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, -1.1, 0.5, 0, 0, 0, 0.35, 0, 0, -0.5, 0, 0, 0.35, 1.1, 0.5, 0, -1.1, 0.5, 0, -2.1, 1, 0.35, -0.75, 0.35, 0.3, 1.1, 0.5, 0, 0.75, 0.35, 0.3, 2.1, 1, 0.35], 3));
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: `uniform float uTime;varying vec3 w;void main(){vec3 o=(instanceMatrix*vec4(0,0,0,1)).xyz;float r=length(instanceMatrix[0].xyz),k=o.x*.013+o.z*.007;
      float t=uTime*(.22+.06*sin(k))+k;vec3 p=position*${size.toFixed(1)};
      // Long glides on raised wings with a few beats between, the tips behind the rest; they lean into the turn, nose first.
      float beat=smoothstep(.1,.7,sin(uTime*(.7+.2*sin(k*5.))+k*7.));p.y=${size.toFixed(1)}*(position.y*mix(.32,.75*sin(uTime*(5.6+1.2*sin(k*3.))+k*9.-position.y*.7),beat)+position.x*.22);
      float a=t-1.5708;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
      w=o+vec3(sin(t)*r,sin(t*1.7+k)*120.,cos(t)*r)+p;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 c;varying vec3 w;void main(){gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  const mesh = new THREE.InstancedMesh(wing, m, places.length);
  places.forEach(({ p, r }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(p)));
  mesh.frustumCulled = false;
  return mesh;
}

/** Specks in the air round the player: petals, embers or rain. */
export function specks({ count, size, colour, wind, long = 1, glow = 0, reach = 2600, alpha = 0.9 }) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const r = dice(99);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...air, c: { value: rgb(colour) }, wind: { value: v(...wind) } },
    vertexShader: `attribute vec4 seed;uniform float uTime;uniform vec3 wind;varying vec2 q;varying float a;void main(){
      float R=${reach.toFixed(1)};vec3 p=seed.xyz*2.*R+wind*uTime*(.6+.8*seed.w)+vec3(sin(uTime*.9+seed.w*40.),0.,cos(uTime*.7+seed.w*60.))*60.;
      p=mod(p-cameraPosition,2.*R)-R;float l=length(p);
      vec3 V=(viewMatrix*vec4(p+cameraPosition,1.)).xyz;vec3 along=normalize((viewMatrix*vec4(wind,0.)).xyz+1e-4);vec2 y=normalize(along.xy+1e-4);
      float s=${size.toFixed(1)}*(.5+seed.w);float turn=${long > 1 ? '0.' : 'uTime*(seed.w*4.-2.)+seed.x*6.'};
      vec2 k=position.xy;q=k;k=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*k;
      V.xy+=(vec2(y.y,-y.x)*k.x+y*k.y*${long.toFixed(1)})*s;
      a=smoothstep(R,R*.6,l)*smoothstep(60.,260.,l)*(.4+.6*seed.y);gl_Position=projectionMatrix*vec4(V,1.);}`,
    fragmentShader: `uniform vec3 c;varying vec2 q;varying float a;void main(){float d=${long > 1 ? 'abs(q.x)' : 'length(q*vec2(1.,1.6))'};gl_FragColor=vec4(c,a*${alpha.toFixed(2)}*smoothstep(1.,${glow ? '0.' : '.7'},d));}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** A sheet of falling water. */
export function fall(w, h, colour, glow = 1) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec3 p=position;float d=1.-uv.y;p.z+=d*d*180.;p.x*=1.+d*.6;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `${AIR}uniform vec3 c;varying vec2 u;varying vec3 w;void main(){float n=vnoise(vec2(u.x*16.,u.y*7.+uTime*1.6))*.6+vnoise(vec2(u.x*34.,u.y*15.+uTime*2.6))*.4;
      float a=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x)*smoothstep(0.,.4,u.y)*smoothstep(.12,.5,n+u.y*.25);gl_FragColor=vec4(inAir(c*(${(0.86 * glow).toFixed(2)}+.2*n),w),a*.92);}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 16).translate(0, -h / 2, 0), m);
  mesh.renderOrder = 3;
  return mesh;
}

/** Soft banks of cloud lying in the mist: smooth heaps, not sprites. */
export function clouds(way, colour, r, { count = 90, near = 2600, far = 15000, up = -1500, whole = false } = {}) {
  const heap = merge([[0, 0, 0, 1], [0.95, -0.12, 0.1, 0.72], [-0.9, -0.15, 0.05, 0.68], [1.6, -0.3, 0, 0.42], [-1.55, -0.3, 0.1, 0.4], [0.35, -0.1, 0.55, 0.7], [-0.4, -0.12, -0.5, 0.66]]
    .map(([x, y, z, s]) => new THREE.SphereGeometry(s, 14, whole ? 10 : 7, 0, TAU, 0, Math.PI * (whole ? 1 : 0.62)).scale(1, 0.62, 1).translate(x, y * 0.6, z)));
  const material = dress(new THREE.MeshLambertMaterial({ color: colour }), {
    key: 'cloud',
    glow: 'float e=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);outgoingLight=mix(outgoingLight,pow(airAt(normalize(vW-cameraPosition)),vec3(2.2)),.25+.5*e);',
  });
  const cells = new Map();
  const m = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < count * 6 && n < count; i++) {
    const s = 500 + r() ** 2 * 1700;
    const at = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(near + s * 1.6, far, r() ** 1.4), up + r() * 700);
    if (!way.clear(at.p, s * 2.7, at.p.y - s, at.p.y + s)) continue;
    m.compose(at.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), at.yaw + (r() - 0.5)), v(s * 1.3, s, s));
    n++;
    const id = `${Math.round(at.p.x / 9000)} ${Math.round(at.p.z / 9000)}`;
    cells.set(id, [...(cells.get(id) ?? []), m.clone()]);
  }
  // In stretches, so that those behind the player cost nothing.
  const out = new THREE.Group();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(heap, material, list.length);
    list.forEach((q, i) => mesh.setMatrixAt(i, q));
    mesh.computeBoundingSphere();
    out.add(mesh);
  }
  return out;
}

/** Marches along the course on one side, calling put(spot, i) every step while it stays clear. */
export function parade(way, { from, to, side, off, step, radius, up = 0, high = 2500 }, put) {
  let i = 0;
  for (let d = from; d < to; d += step, i++) {
    const s = way.beside(d, side * off, up);
    if (way.clear(s.p, radius, s.p.y - 9000, s.p.y + high, 700)) put(s, i);
  }
}

// --- Arcadia: white ruins above the clouds -------------------------------------
const PALE = '#fbf3ea';
const arcadia = {
  level: 'w1-1', name: 'Arcadia', style: 'Minimal', about: 'White ruins above the clouds',
  sky: { high: '#5fb4cf', mid: '#a8d8dc', sunSize: 0.045, sun: '#fff4dc', stars: 0, bands: '#ffffff' },
  sunAt: [-0.5, 0.52, -0.62], sunColour: '#fff0da', sunLight: 2.5, hemi: ['#e6f2ff', '#ffc9b8', 1.75],
  near: '#ffeeda', far: '#c6e4e6', mist: '#eef3ef', dens: 0.000021, floor: [-2000, 1300],
  ramp: { face: '#ff7a5c', face2: '#ff9474', edge: '#fff8ee', keel: '#e2604a', seam: '#ffffff', boost: '#ffe08a', hop: '#ff7a5c', hop2: '#ff9a7c', seamAmount: 0.3 },
  specks: { count: 160, size: 7, colour: '#ffffff', wind: [60, -40, 90] },
  gate: '#ff7a5c', theme: 'arcadia',
  horizon: [
    { far: 30000, high: 6000, up: -1900, kind: 'clouds', size: 1.6, colour: '#ffffff', haze: 0.12 },
    { far: 80000, high: 25000, up: -5000, kind: 'peaks', size: 0.9, colour: '#8fc4cc', haze: 0.30 },
    { far: 190000, high: 90000, up: -12000, kind: 'peaks', size: 0.6, colour: '#a9d4d8', haze: 0.55 },
  ],
  build({ way, group, map }) {
    const r = dice(4);
    const soup = new Soup();
    const stone = painted({ key: 'pale', rim: 0.12 });
    const G = {
      arch: solidOf(archShape(8.6, 17, 12, 24), 3.4), cor: box(12.6, 0.8, 4.4), pier: box(3.4, 60, 3.4).translate(0, -60, 0),
      col: column(15, 0.8), tall: column(34, 1.9), cyp: cypress(), ball: ball(1), dome: dome(8.6), step: box(1, 1, 1),
      ring: turned([[9.6, 0], [9.6, 1.8], [8.7, 1.8]], 48), base: turned([[10.6, 0], [10.6, 0.6], [9.9, 0.6], [9.9, 1.2], [9.2, 1.2], [9.2, 1.8], [0, 1.8]], 48),
      roof: (() => { const s = new THREE.Shape(); s.moveTo(-18, 0); s.lineTo(18, 0); s.lineTo(0, 7); s.closePath(); return solidOf(s, 22); })(),
    };
    const TEAL = ['#2c8c86', '#3aa79b', '#247a78'];
    const tree = (p, s) => {
      const tall = r() < 0.6;
      if (tall) soup.add(G.cyp, p, { scale: [s * 0.85, s, s * 0.85], colour: TEAL[(r() * 3) | 0] });
      else {
        soup.add(G.step, p.clone().add(v(0, s * 1.2, 0)), { scale: [s * 0.26, s * 2.6, s * 0.26], colour: '#d9b9a4' });
        soup.add(G.ball, p.clone().add(v(0, s * 3.6, 0)), { scale: s * 1.9, colour: TEAL[(r() * 3) | 0] });
      }
    };
    const rotunda = (p, s, roofed = true) => {
      soup.add(G.base, p, { scale: s, colour: PALE });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        if (!roofed && i > 5 && i < 9) continue;
        soup.add(G.col, p.clone().add(v(Math.cos(a) * 8 * s, 1.8 * s, Math.sin(a) * 8 * s)), { scale: s * (roofed || i % 3 ? 1 : 0.55), turn: -a, colour: PALE });
      }
      if (!roofed) return;
      soup.add(G.ring, p.clone().add(v(0, 16.8 * s, 0)), { scale: s, colour: PALE });
      soup.add(G.dome, p.clone().add(v(0, 18.6 * s, 0)), { scale: s, colour: '#ff8264' });
      soup.add(G.ball, p.clone().add(v(0, 27.4 * s, 0)), { scale: 0.7 * s, colour: '#ffd27a' });
    };
    const temple = (p, s, turn) => {
      const put = (geo, x, y, z, o) => soup.add(geo, p.clone().add(v(x * s, y * s, z * s).applyAxisAngle(v(0, 1, 0), turn)), { turn, ...o });
      for (let i = 0; i < 5; i++) put(G.step, 0, 0.8 + i * 1.6, 0, { scale: [(56 - i * 4.4) * s, 1.6 * s, (34 - i * 3) * s], colour: PALE });
      for (let i = 0; i < 8; i++) for (const z of [-9, 9]) put(G.col, -14 + i * 4, 8, z, { scale: [1.5 * s, 1.25 * s, 1.5 * s], colour: PALE });
      put(G.step, 0, 28.4, 0, { scale: [34 * s, 3 * s, 22 * s], colour: PALE });
      put(G.roof, 0, 29.9, 0, { scale: s, colour: '#ff8264' });
    };
    // A broken arcade that follows the course, first on one side, then the other.
    let side = -1;
    for (let d = 1500; d < way.length; d += 13500, side = -side) {
      parade(way, { from: d, to: d + 11500, side, off: 2100, step: 12.3 * S, radius: 500, up: -26 * S, high: 700 }, (s, i) => {
        if (i === 4 || i === 9) return;
        const turn = s.yaw + Math.PI / 2;
        soup.add(G.arch, s.p, { turn, scale: S, colour: PALE });
        soup.add(G.cor, s.p.clone().add(v(0, 24 * S, 0)), { turn, scale: S, colour: '#ffe2d2' });
        for (const k of [-5.2, 5.2]) soup.add(G.pier, s.p.clone().addScaledVector(s.ahead, k * S), { turn, scale: S, colour: PALE });
        if (i % 4 === 1) soup.add(G.ball, s.p.clone().add(v(0, 25.2 * S, 0)), { scale: [2.6 * S, 1.3 * S, 1.6 * S], turn, colour: TEAL[i % 3] });
      });
      // Tall columns standing alone across from it.
      parade(way, { from: d + 3000, to: d + 10500, side: -side, off: 3100, step: 1900, radius: 300, up: -2300, high: 3000 }, (s, i) => {
        if (i % 4 === 2) return;
        soup.add(G.tall, s.p, { scale: S * (i % 3 === 1 ? 0.8 : 1.12), colour: PALE });
      });
    }
    // Floating gardens.
    const falls = [];
    for (let i = 0, n = 0; i < 400 * way.size && n < 34 * way.size; i++) {
      const size = mix(900, 2600, r() ** 1.6);
      const s = way.beside(i * 112, (r() < 0.5 ? -1 : 1) * mix(3400, 13000, r()), mix(-1300, 1300, r()));
      if (!way.clear(s.p, size * 1.15, s.p.y - size, s.p.y + size * 2.4)) continue;
      if (falls.concat(group.userData.isles ?? []).some((q) => q.p.distanceTo(s.p) < size + q.size + 800)) continue;
      n++;
      (group.userData.isles ??= []).push({ p: s.p, size });
      soup.add(plinth(1, 1.9), s.p, { scale: size, colour: (x, y, z, nx, ny) => (ny > 0.9 && y > -0.01 ? '#8fcabd' : y > -0.08 ? '#ffffff' : ny < -0.5 ? '#f0cfc4' : PALE) });
      const kind = r();
      if (kind < 0.4) rotunda(s.p, (size / 10.6) * 0.62, r() < 0.7);
      else if (kind < 0.6) temple(s.p, (size / 30) * 0.8, s.yaw + (r() - 0.5));
      for (let k = 0; k < 7; k++) {
        const a = r() * TAU;
        tree(s.p.clone().add(v(Math.cos(a) * size * 0.82, 0, Math.sin(a) * size * 0.82)), mix(70, 130, r()));
      }
      if (n % 2) {
        const a = Math.atan2(way.at(i * 112).p.x - s.p.x, way.at(i * 112).p.z - s.p.z);
        const w = fall(size * 0.34, size * 2.6, '#ffffff');
        w.position.copy(s.p).add(v(Math.sin(a) * size * 1.002, -4, Math.cos(a) * size * 1.002));
        w.rotation.y = a;
        group.add(w);
        falls.push({ p: s.p, size });
      }
    }
    // The great broken ring, ahead of the start and again past the end.
    const ring = (p, turn, R) => {
      const T = R * 0.11;
      const s = new THREE.Shape();
      for (const [k, [x, y]] of [[-1, -0.8], [1, -0.8], [1, -0.45], [0.74, -0.45], [0.74, 0.45], [1, 0.45], [1, 0.8], [-1, 0.8]].entries()) k ? s.lineTo(x * T, y * T) : s.moveTo(x * T, y * T);
      s.closePath();
      for (const [a, b, dx, dy] of [[-1.25, 1.02, 0, 0], [1.1, 1.3, 0.05, 0.09], [1.5, 4.35, 0, 0]]) {
        const c = new THREE.Curve();
        c.getPoint = (t) => v(Math.cos(a + (b - a) * t) * R, Math.sin(a + (b - a) * t) * R, 0);
        const g = new THREE.ExtrudeGeometry(s, { steps: Math.ceil((b - a) * 22), extrudePath: c, bevelEnabled: false });
        soup.add(g, p.clone().add(v(dx * R, dy * R, 0).applyAxisAngle(v(0, 1, 0), turn)), { turn, colour: PALE });
      }
    };
    const first = way.at(0);
    ring(way.landmark(first, 47000, 6500, -6500, 12500, -10000, 12500), 0, 11000);
    const end = way.at(way.length);
    const goal = end.p.clone().addScaledVector(end.ahead, 9000).add(v(0, 300, 0));
    ring(goal, end.yaw, 6500);
    soup.add(plinth(1, 1.9), goal.clone().add(v(0, -3200, 0)), { scale: 4200, colour: PALE });
    temple(goal.clone().add(v(0, -3200, 0)), 110, end.yaw);
    group.add(gallery(way, soup, { unit: box(1, 1, 1), deck: PALE, trim: '#ff8264', coats: ['#ff7a5c', '#2c8c86', '#ffffff', '#ffd27a'], flags: ['#ff7a5c', '#2c8c86'] }));
    group.add(banners(way, soup, box(1, 1, 1), { colours: ['#ff7a5c', '#ffffff', '#3aa79b'], pole: PALE, every: 2600, wide: 560, tall: 170 }));
    soup.build(stone, group);
    group.add(clouds(way, '#ffffff', r, { count: Math.round(90 * way.size) }));
    group.add(birds(Array.from({ length: Math.round(60 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 5000, 500 + r() * 1400); return { p: s.p, r: 300 + r() * 700 }; }), '#5b6f78'));
  },
};

// --- Nightline: a quiet city at night --------------------------------------------
const nightline = {
  level: 'w3-2', name: 'Nightline', style: 'Minimal', about: 'A city that wakes with the music',
  sky: { high: '#0b0d33', mid: '#241c5e', sunSize: 0.12, sun: '#fbeee6', stars: 1, bands: '#5a3f96' },
  sunAt: [0.34, 0.36, -0.87], sunColour: '#c9c2ff', sunLight: 1.7, hemi: ['#6a64d8', '#7a2f86', 1.5],
  near: '#8a5cc0', far: '#3b2a7c', mist: '#6a3f9a', dens: 0.00004, floor: [-2100, 1700],
  horizon: [
    { far: 26000, high: 8500, up: -2200, kind: 'city', colour: '#2c2068', haze: 0.22, lights: 0.5 },
    { far: 70000, high: 24000, up: -5000, kind: 'city', colour: '#37297c', haze: 0.5, lights: 0.25 },
  ],
  ramp: { face: '#d9cff6', face2: '#f6f0ff', edge: '#ff5fc0', keel: '#4b3a94', seam: '#8a7ad0', boost: '#ff5fc0', hop: '#d9cff6', hop2: '#b7a8ea', glow: 0.9, self: 0.28, seamAmount: 0.35 },
  specks: { count: 260, size: 1.6, colour: '#c8bcff', wind: [40, -1500, 60], long: 26, alpha: 0.35 },
  gate: '#ff5fc0', theme: 'nightline',
  build({ way, group, ticks }) {
    const r = dice(11);
    const soup = new Soup(9000);
    const wall = painted({ key: 'city', rim: 0.35, windows: ['#ffcf8f', '#8fe6ff'] });
    const WALLS = ['#3a2f80', '#2e2770', '#453791', '#352a7a'];
    const G = {
      box: box(1, 1, 1), round: turned([[1, 0], [1, 1]], 28), cap: turned([[1, 0], [1, 0.02], [0, 0.02]], 28), dome: dome(1, 28),
      wedge: (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.35); s.lineTo(-0.5, 1); s.closePath(); return solidOf(s, 1); })(),
      halo: new THREE.TorusGeometry(1, 0.035, 8, 64), fin: turned([[0.05, 0], [0.012, 1]], 8),
    };
    const DEEP = 9000;
    const tower = (p, turn, w, d, h) => {
      const at = p.clone().add(v(0, -DEEP, 0));
      const c = WALLS[(r() * 4) | 0];
      const kind = r();
      const tall = DEEP + h;
      if (kind < 0.3) {
        soup.add(G.round, at, { scale: [w * 0.55, tall, w * 0.55], colour: c, kind: 0.5 });
        soup.add(r() < 0.5 ? G.dome : G.cap, p.clone().add(v(0, h, 0)), { scale: [w * 0.55, w * 0.55, w * 0.55], colour: '#6a58c0' });
      } else if (kind < 0.75) {
        soup.add(G.box, at, { turn, scale: [w, tall, d], colour: c, kind: 0.5 });
        soup.add(G.box, p.clone().add(v(0, h, 0)), { turn, scale: [w * 0.7, h * 0.18 + 260, d * 0.7], colour: c, kind: 0.5 });
        soup.add(G.box, p.clone().add(v(0, h, 0)), { turn, scale: [w * 1.03, 36, d * 1.03], colour: r() < 0.25 ? '#ff5fc0' : '#7a68d0', kind: r() < 0.25 ? 1 : 0 });
      } else {
        soup.add(G.box, at, { turn, scale: [w, tall, d], colour: c, kind: 0.5 });
        soup.add(G.wedge, p.clone().add(v(0, h, 0)), { turn, scale: [w, w * 0.9, d], colour: '#5a4ab0' });
      }
      if (h > 2200 && r() < 0.5) {
        soup.add(G.fin, p.clone().add(v(0, h + w * 0.4, 0)), { scale: [w, 1500, w], colour: '#7a68d0' });
        soup.add(G.dome, p.clone().add(v(0, h + w * 0.4 + 1490, 0)), { scale: 26, colour: '#ff6a6a', kind: 1 });
      }
    };
    const taken = [];
    for (let i = 0; i < 2600 * way.size && taken.length < 520 * way.size; i++) {
      const off = mix(1900, 17000, r() ** 1.7);
      const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * off);
      const w = mix(620, 1500, r());
      const d = w * mix(0.7, 1.3, r());
      const reach = Math.hypot(w, d) / 2;
      const near = off < 3600;
      const h = near ? mix(-900, 1900, r() ** 1.4) : mix(-600, 4600, r() ** 2) + off * 0.06;
      if (taken.some((t) => Math.hypot(t.p.x - s.p.x, t.p.z - s.p.z) < t.reach + reach + 90)) continue;
      // Where the course comes by again lower down, it needs room there as well.
      if (!way.around(s.p.x, s.p.z, reach + 1150).every(({ p }) => Math.hypot(p[0] - s.p.x, p[2] - s.p.z) > reach + 1150 || p[1] - 1300 > s.p.y + h + 700)) continue;
      taken.push({ p: s.p, reach });
      tower(s.p, s.yaw + (r() < 0.2 ? 0.6 : 0), w, d, h);
    }
    // Gates of light over the course.
    for (let d = 7000; d < way.length - 6000; d += 11000) {
      const s = way.at(d);
      soup.add(G.halo, s.p.clone().add(v(0, 250, 0)), { turn: s.yaw, scale: [1900, 1900, 1900], colour: '#ff6fc4', kind: 1 });
    }
    // The spire: rings round a needle, seen from everywhere.
    const first = way.at(0);
    const spire = (p, k) => {
      soup.add(G.round, p.clone().add(v(0, -16000 * k, 0)), { scale: [900 * k, 26000 * k, 900 * k], colour: '#40348c', kind: 0.5 });
      soup.add(G.fin, p.clone().add(v(0, 10000 * k, 0)), { scale: [18000 * k, 12000 * k, 18000 * k], colour: '#8a78e0' });
      [[2000, 3600], [5200, 2900], [8000, 2200], [11200, 1400]].forEach(([y, R], i) => {
        soup.add(G.halo, p.clone().add(v(0, y * k, 0)), { scale: R * k, tip: [Math.PI / 2 - 0.12, 0.1 * (i % 2 ? 1 : -1)], colour: i % 2 ? '#7fe9ff' : '#ff6fc4', kind: 1 });
        soup.add(G.cap, p.clone().add(v(0, y * k, 0)), { scale: [R * 0.6 * k, 4000 * k, R * 0.6 * k], colour: '#6a58c0' });
      });
    };
    spire(way.landmark(first, 40000, -9000, -9000, 4700, -20000, 22000), 1.25);
    const end = way.at(way.length);
    spire(end.p.clone().addScaledVector(end.ahead, 9500).add(v(0, -2500, 0)), 0.7);
    group.add(gallery(way, soup, { unit: box(1, 1, 1), deck: '#3a2c80', trim: '#ff6fc4', kind: 0, coats: ['#ff6fc4', '#7fe9ff', '#f6f0ff', '#ffcf8f'], flags: ['#ff5fc0', '#7fe9ff'], lit: 0.35, glow: 0.5 }));
    soup.build(wall, group);
    // Traffic: lanes of lights beside the course.
    const cars = new THREE.InstancedMesh(box(46, 26, 150).translate(0, -13, 0), new THREE.MeshBasicMaterial(), Math.round(150 * way.size));
    const lamps = ['#ffe6b0', '#ff5f7a', '#8fe6ff'].map((c) => new THREE.Color(c));
    const list = Array.from({ length: cars.count }, (_, i) => {
      const lane = i % 4;
      cars.setColorAt(i, lamps[lane === 3 ? 2 : lane % 2]);
      return { at: r() * way.length, off: [-1500, 1500, -2150, 2300][lane], up: [420, 620, -260, 1000][lane] + r() * 60, v: lane % 2 ? 900 + r() * 300 : -700 - r() * 300 };
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    cars.frustumCulled = false;
    let turn = 0;
    ticks.push((t, dt) => {
      // A third of them each frame is plenty at that distance.
      turn = (turn + 1) % 3;
      list.forEach((c, i) => {
        c.at = (c.at + c.v * dt + way.length) % way.length;
        if (i % 3 !== turn) return;
        const s = way.beside(c.at, c.off, c.up);
        cars.setMatrixAt(i, m.compose(s.p, q.setFromAxisAngle(v(0, 1, 0), s.yaw), v(1, 1, 1)));
      });
      cars.instanceMatrix.needsUpdate = true;
    });
    group.add(cars);
  },
};

// --- Ember: a burning canyon in a dream -------------------------------------------
const ember = {
  level: 'w3-3', name: 'Ember', style: 'Minimal', about: 'A canyon under a cracked moon',
  sky: { high: '#3a1a4a', mid: '#c2453f', sunSize: 0, sun: '#ffd9a0', stars: 0.5, bands: '#ff9a5a' },
  sunAt: [-0.42, 0.3, -0.86], sunColour: '#ffc98a', sunLight: 2.7, hemi: ['#ff9a8a', '#6a2350', 1.35],
  near: '#ffbe6e', far: '#d8584a', mist: '#ff9a58', dens: 0.000042, floor: [-2600, 1300],
  ramp: { face: '#8a3d6e', face2: '#b8587a', edge: '#ffd07a', keel: '#4a1f4e', seam: '#ff9a62', boost: '#ffd07a', hop: '#6a3064', hop2: '#a04c78', glow: 0.75, seamAmount: 0.45, self: 0.12 },
  specks: { count: 260, size: 5, colour: '#ffb24a', wind: [120, 170, 60], glow: 1 },
  gate: '#ffc46a', theme: 'ember',
  horizon: [
    { far: 34000, high: 12500, up: -2600, kind: 'mesa', size: 1.3, colour: '#a63a48', haze: 0.22 },
    { far: 90000, high: 36000, up: -6000, kind: 'mesa', size: 0.9, colour: '#b8434a', haze: 0.42 },
    { far: 200000, high: 80000, up: -12000, kind: 'peaks', size: 0.6, colour: '#c2504a', haze: 0.62 },
  ],
  build({ way, group, ticks, map }) {
    const r = dice(23);
    const land = terrain(way, {
      seed: 5, low: -1750, wide: 1500, steep: 1.5, crest: 3300, rough: 1300, step: 620,
      material: dress(new THREE.MeshLambertMaterial(), {
        key: 'strata',
        head: 'uniform vec3 b0,b1,b2,b3,b4;',
        uniforms: Object.fromEntries((this.strata ?? ['#e2674a', '#c94a42', '#f2935a', '#a63a48', '#ffc083']).map((c, i) => [`b${i}`, { value: new THREE.Color(c) }])),
        body: `float h=vW.y+260.*(vnoise(vW.xz/2600.)-.5)+60.*(vnoise(vW.xz/500.)-.5);float k=h/310.;float id=floor(k),f=fract(k),e=fwidth(k);
          float a=hash1(vec2(id,3.)),z=hash1(vec2(id+1.,3.));vec3 c1=a<.25?b0:a<.5?b1:a<.7?b2:a<.9?b3:b4;vec3 c2=z<.25?b0:z<.5?b1:z<.7?b2:z<.9?b3:b4;
          vec3 c=mix(c1,c2,smoothstep(1.-e,1.,f));c=mix(c,(b0+b1+b2+b3)/4.,smoothstep(.35,1.1,e));c=mix(c,b2,smoothstep(.75,.92,vWN.y)*.8);diffuseColor.rgb=c;`,
      }),
    });
    group.add(land.group);
    const soup = new Soup();
    const rock = painted({ key: 'ember', rim: 0.2 });
    const span = (wide, tall) => {
      // A natural arch: thick feet, thin at the top.
      const s = new THREE.Shape();
      s.moveTo(-wide, 0);
      s.bezierCurveTo(-wide * 0.95, tall * 0.9, -wide * 0.5, tall, 0, tall);
      s.bezierCurveTo(wide * 0.55, tall, wide * 0.9, tall * 0.85, wide * 1.05, 0);
      s.lineTo(wide * 0.72, 0);
      s.bezierCurveTo(wide * 0.66, tall * 0.62, wide * 0.4, tall * 0.8, 0, tall * 0.8);
      s.bezierCurveTo(-wide * 0.42, tall * 0.8, -wide * 0.62, tall * 0.62, -wide * 0.66, 0);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 520, bevelEnabled: true, bevelSize: 90, bevelThickness: 130, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -260);
    };
    const bands = ['#e2674a', '#c94a42', '#f2935a', '#a63a48'];
    for (let d = 9000; d < way.length - 7000; d += 15500) {
      // Where the course flies high or passes twice, an arch would be in the way.
      const s = way.at(d);
      const over = way.around(s.p.x, s.p.z, 5200).some(({ p, at }) => (Math.abs(at - d) > 4200 && Math.hypot(p[0] - s.p.x, p[2] - s.p.z) < 4600) || (Math.abs(at - d) < 900 && Math.abs(p[1] - s.p.y) > 700));
      const flies = map.pieces[map.nearest(s.p.toArray()).piece]?.type === 'gap';
      if (over || flies) continue;
      const g = span(3100, 5000);
      soup.add(g, s.p.clone().add(v(0, -2500, 0)), { turn: s.yaw, colour: bands[((d / 15500) | 0) % 2 ? 1 : 0] });
    }
    // Needles of dark glass standing in the canyon.
    const needle = turned([[0.5, 0], [0.42, 0.55], [0.16, 0.86], [0, 1]].map((p) => p), 6);
    for (let i = 0, n = 0; i < 900 * way.size && n < 90 * way.size; i++) {
      const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(1700, 5200, r()));
      const h = mix(700, 2600, r() ** 2);
      const y = land.height(s.p.x, s.p.z);
      if (!way.clear(s.p, 330, y - 200, y + h, 700)) continue;
      n++;
      soup.add(needle, v(s.p.x, y - 120, s.p.z), { scale: [h * 0.24, h, h * 0.24], turn: r() * 6, tip: [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3], colour: '#3b1c46' });
    }
    group.add(gallery(way, soup, { unit: box(1, 1, 1), deck: '#5a2b58', trim: '#ffc46a', every: 6000, coats: ['#ffc46a', '#ff8a5a', '#f6e0c8', '#7a3a70'], flags: ['#ffc46a', '#ff6a4a'], ground: land.height }));
    soup.build(rock, group);
    // The moon: a dark shell, split, with fire inside.
    const moon = (p, R) => {
      const half = new THREE.IcosahedronGeometry(1, 16);
      const count = half.attributes.position.count;
      const g = merge([half, half.clone()]);
      g.setAttribute('side2', new THREE.BufferAttribute(new Float32Array(count * 2).map((_, i) => (i < count ? -1 : 1)), 1));
      const shell = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...air }, side: THREE.DoubleSide,
        vertexShader: `attribute float side2;varying float s;varying vec3 q,w,n;void main(){q=position;s=side2;vec3 p=position+side2*vec3(.1,.07,0.);n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
        fragmentShader: `${AIR}varying float s;varying vec3 q,w,n;void main(){float d=q.x*.8+q.y*.55+.18*sin(q.y*6.)+.1*sin(q.z*11.);if(d*s<.02)discard;
          float c=smoothstep(.03,.0,abs(vnoise(q.xy*7.+q.z*5.)-.5)*.16+.012*abs(d)*6.);float l=max(0.,dot(normalize(n),normalize(vec3(-.8,.5,.35))));
          vec3 k=mix(vec3(.23,.09,.24),vec3(.62,.24,.30),l*.8+.15);float hot=smoothstep(.16,.02,abs(d));k=mix(k,vec3(1.,.62,.26),max(hot,c*.55)*(.75+.25*uBeat));
          if(!gl_FrontFacing)k=vec3(1.,.55,.2);vec3 a=inAir(k,w);gl_FragColor=vec4(mix(a,k,.55),1.);}`,
      }));
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 32), new THREE.ShaderMaterial({ uniforms: air, vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uBeat;varying vec3 n;void main(){gl_FragColor=vec4(mix(vec3(1.,.5,.16),vec3(1.,.93,.7),n.z*(.8+.3*uBeat)),1.);}' }));
      for (const m of [shell, core]) {
        m.position.copy(p);
        m.scale.setScalar(R);
        group.add(m);
      }
      ticks.push((t) => {
        for (const m of [shell, core]) m.position.y = p.y + Math.sin(t * 0.25) * R * 0.02;
        shell.rotation.y = Math.sin(t * 0.05) * 0.1;
      });
    };
    const first = way.at(0);
    moon(first.p.clone().addScaledVector(first.ahead, 46000).add(v(-9500, 9500, 0)), 9500);
    const end = way.at(way.length);
    moon(end.p.clone().addScaledVector(end.ahead, 15000).add(v(0, 3600, 0)), 3600);
    group.add(birds(Array.from({ length: Math.round(36 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 4000, 900 + r() * 1500); return { p: s.p, r: 400 + r() * 700 }; }), '#4a1a3a', 80));
    return land;
  },
};

export const minimal = { arcadia, nightline, ember };

/** Shapes for buildings, made once. */
let made;
export function shapes() {
  return (made ??= {
    unit: box(1, 1, 1), round: turned([[1, 0], [1, 1], [0, 1]], 40), dome: dome(1, 32),
    arch: solidOf(archShape(8.6, 17, 12, 24), 3.4, 16), cornice: box(12.6, 1.1, 4.6),
    gate: solidOf(archShape(9, 14, 20, 25), 6, 32),
    tall: column(34, 1.9), stump: turned([[1.9, 0], [1.75, 13], [1.2, 14.2], [0, 13.4]], 20), drum: turned([[0, 0], [1.8, 0], [1.75, 6], [0, 6]], 20),
  });
}
