// Lantern Festival (painterly): a river city at night, everybody out, the sky full of lanterns.
import * as THREE from 'three';
import { AIR, Soup, air, dice, mix, rgb, v } from './kit.js';
import { banners, besides } from './depth.js';
import { TAU, crowd, fireworks, lane, lanterns, ribbon } from './life.js';
import { F, brushRamps, brushed, paintedSky, strokes, BRUSH } from './paint.js';

/** A tiled roof: a hollow curve up to the ridge, the corners swept up. */
function roof() {
  const [n, m] = [16, 5];
  const [p, idx] = [[], []];
  for (let j = 0; j <= m; j++) {
    const u = j / m;
    const half = mix(0.5, 0.06, u ** 0.8);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const k = 1 / Math.max(Math.abs(c), Math.abs(s));
      const corner = (k - 1) / 0.4142;
      p.push(c * k * half * (1 + 0.06 * corner * (1 - u)), 0.42 * u ** 1.7 + 0.13 * corner ** 3 * (1 - u) ** 2, s * k * half * (1 + 0.06 * corner * (1 - u)));
    }
  }
  const under = p.length / 3;
  for (let i = 0; i <= n; i++) p.push(p[i * 3], p[i * 3 + 1] - 0.035, p[i * 3 + 2]);
  p.push(0, 0, 0);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i;
    idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
  }
  for (let i = 0; i < n; i++) idx.push(under + i, i, under + i + 1, i, i + 1, under + i + 1, under + i, under + i + 1, under + n + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

const river = () => new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { ...air, tB: { value: strokes() }, kD: { value: rgb('#141b46') }, kW: { value: rgb('#ffb457') }, kC: { value: rgb('#5f7fd0') } },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `${AIR}${BRUSH}uniform vec3 kD,kW,kC;varying vec2 u;varying vec3 w;void main(){
    vec3 d=normalize(w-cameraPosition);vec2 q=vec2(u.x-uTime*210.,u.y);vec3 b=texture2D(tB,q/vec2(2600.,900.)).rgb,b2=texture2D(tB,q/vec2(900.,360.)+.4).rgb;
    float f=pow(1.-abs(d.y),3.);vec3 c=mix(kD,kC,.18+.5*f*b.r);
    // Every light in town, drawn out over the ripples.
    vec2 side=normalize(vec2(-d.z,d.x));vec2 g=vec2(dot(w.xz,side)/170.,dot(w.xz,vec2(-side.y,side.x))/2300.);g+=(b.rg-.5)*vec2(1.6,.35);
    float h=hash1(floor(g));vec2 e=abs(fract(g)-.5);float bank=smoothstep(200.,2100.,abs(u.y));
    float glint=step(.62-.25*bank,h)*smoothstep(.5,.05,e.x)*smoothstep(.5,.1,e.y)*smoothstep(.30,.62,b2.r+.15*b.b);
    c+=mix(kW,vec3(1.,.42,.32),step(.88,h))*glint*(.55+.7*bank);c=laid(c,b2,.22);
    gl_FragColor=vec4(inAir(c,w),1.);}`,
});

export const festival = {
  name: 'Lantern Festival', css: ['#2a2560', '#ff9a45'],
  sky: { high: '#14143f', mid: '#3b2f74', light: '#c98a9a', shade: '#33285f', orb: '#ffe9bd', orbSize: 0.07, halo: 0.5, stars: 1, cover: [0.68, 0.84] },
  sunAt: [0.34, 0.42, -0.84], sunColour: '#ffd0a0', sunLight: 1.9, hemi: ['#7a74c8', '#c8644a', 1.55],
  near: '#ffae6a', far: '#4a3a80', mist: '#a85a68', dens: 0.0000195, floor: [-3650, 1500, 0.55],
  ramp: { face: '#a8322f', face2: '#d2523a', edge: '#ffd27a', keel: '#4a1c3a', seam: '#ffb45a', boost: '#ffe9a0', hop: '#3a3480', hop2: '#5a50a8', seamAmount: 0.4, glow: 0.5, self: 0.10 },
  gate: '#ffcf6a', theme: 'nightline', streaks: ['#ffd9a0'], handLight: 0.95,
  specks: { count: 120, size: 5, colour: '#ffb45a', wind: [40, 90, 30], glow: 1, alpha: 0.9 },
  horizon: [
    { far: 26000, high: 6500, up: -2000, kind: 'city', colour: '#3a2a62', haze: 0.22, lights: 0.55 },
    { far: 70000, high: 26000, up: -5000, kind: 'peaks', size: 0.75, colour: '#3f3474', haze: 0.32 },
    { far: 190000, high: 100000, up: -16000, kind: 'peaks', size: 0.6, colour: '#574487', haze: 0.52 },
  ],
  skyMaterial() { return paintedSky(this); },
  rampMaterial() { return brushRamps(this.ramp); },
  build({ way, group, ticks }) {
    const r = dice(31);
    const soup = new Soup();
    const G = F();
    const R = roof();
    const bulb = new THREE.SphereGeometry(1, 7, 4);
    const pane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const pick = (list) => list[(r() * list.length) | 0];
    const WALL = ['#8a4a3e', '#a8604a', '#7a4658', '#b5764f'];
    const TILE = ['#2f3f78', '#3f3a70', '#2a5a70', '#5a2f5a'];
    const GLOW = ['#ffc05a', '#ffd98a', '#ff9a45'];
    const people = [];
    const deep = 5200;

    const lamp = (p, s, c) => {
      soup.add(bulb, p, { scale: [s, s * 1.15, s], colour: c, kind: 1 });
      soup.add(G.disc, p.clone().add(v(0, s * 0.95, 0)), { scale: [s * 0.5, s * 0.3, s * 0.5], colour: '#5a2a30' });
    };
    /** A tower house: floors that step in, paper windows all lit, a roof over each. */
    const house = (p, w, floors, turn, face) => {
      const wall = pick(WALL);
      const tile = pick(TILE);
      const glow = pick(GLOW);
      soup.add(G.unit, p.clone().add(v(0, -deep, 0)), { turn, scale: [w * 1.1, deep, w * 1.1], colour: '#5a3a52', kind: 0.2 });
      let [y, k] = [0, 1];
      const x = v(Math.cos(turn), 0, -Math.sin(turn));
      const z = v(Math.sin(turn), 0, Math.cos(turn));
      for (let i = 0; i < floors; i++) {
        const [s, h] = [w * k, w * 0.52];
        const at = p.clone().add(v(0, y, 0));
        soup.add(G.unit, at, { turn, scale: [s, h, s], colour: wall });
        const n = Math.max(2, Math.round(s / 170));
        for (const [a, b] of [[z, x], [x, z]]) for (const q of [-1, 1]) for (let j = 0; j < n; j++) {
          if (r() < 0.22) continue;
          soup.add(pane, at.clone().addScaledVector(a, q * (s * 0.5 + 5)).addScaledVector(b, ((j + 0.5) / n - 0.5) * s * 0.9).add(v(0, h * 0.2, 0)), { turn: (a === z ? turn : turn + Math.PI / 2) + (q < 0 ? Math.PI : 0), scale: [(s / n) * 0.62, h * 0.55, 1], colour: r() < 0.8 ? glow : '#ff7a4a', kind: 0.93 });
        }
        soup.add(R, at.clone().add(v(0, h * 0.94, 0)), { turn, scale: [s * 1.5, s * (i === floors - 1 ? 1.1 : 0.55), s * 1.5], colour: tile });
        if (i < 2 && face) for (const q of [-1, 1]) for (const e of [-1, 1]) lamp(at.clone().addScaledVector(x, q * s * 0.68).addScaledVector(z, e * s * 0.68).add(v(0, h * 0.72, 0)), w * 0.05, '#ff5a3c');
        y += h * 1.22;
        k *= 0.82;
      }
      // Everybody on the balcony.
      if (face) for (let j = 0; j < 7; j++) people.push({ p: p.clone().addScaledVector(face, w * 0.62).addScaledVector(v(-face.z, 0, face.x), (j / 6 - 0.5) * w * 0.95).add(v(0, 12, 0)), yaw: Math.atan2(face.x, face.z) });
      if (face) {
        soup.add(G.unit, p.clone().addScaledVector(face, w * 0.6).add(v(0, -30, 0)), { turn: Math.atan2(face.x, face.z), scale: [w * 1.1, 40, w * 0.3], colour: '#c0503a' });
        soup.add(G.unit, p.clone().addScaledVector(face, w * 0.74).add(v(0, 52, 0)), { turn: Math.atan2(face.x, face.z), scale: [w * 1.1, 12, 12], colour: '#ffb45a' });
      }
    };
    // Three rows of town on both banks: low by the water, towers behind.
    const taken = [];
    const free = (p, s) => taken.every((q) => Math.hypot(q[0].x - p.x, q[0].z - p.z) > s + q[1]);
    for (const [every, near, far, wide, tall, up] of [[620, 1500, 2100, [420, 640], [1, 3], -2500], [760, 2700, 4600, [620, 980], [2, 5], -2300], [1100, 5200, 10500, [950, 1700], [3, 7], -2500]]) {
      for (let d = 0; d < way.length; d += every) for (const side of [-1, 1]) {
        const w = mix(wide[0], wide[1], r());
        const s = way.beside(d + r() * every * 0.4, side * mix(near, far, r()), up + r() * 500);
        const floors = Math.round(mix(tall[0], tall[1], r()));
        if (!free(s.p, w * 0.62) || !way.clear(s.p, w * 0.85, s.p.y - deep, s.p.y + w * floors * 0.62, 500)) continue;
        taken.push([s.p, w * 0.62]);
        house(s.p, w, floors, s.yaw + (r() - 0.5) * 0.3, near < 3000 ? s.right.clone().multiplyScalar(-side) : null);
      }
    }
    // Great pagodas as landmarks, one of them straight ahead.
    const pagoda = (p, w) => house(p, w, 9, 0.3, null);
    const first = way.at(0);
    pagoda(way.landmark(first, 26000, 900, -3500, 5400, -5000, 16000), 4300);
    const end = way.at(way.length);
    pagoda(end.p.clone().addScaledVector(end.ahead, 11500).add(v(0, -3300, 0)), 2600);

    const { mesh, bed } = ribbon(way, { width: 4600, down: -3550, material: river() });
    group.add(mesh);
    // Red bridges, high over the water and low under the ramps, full of people.
    for (let i = 24; i < bed.length - 24; i += 21) {
      const b = bed[i];
      if (b.dry) continue;
      const wide = 2100;
      const turn = Math.atan2(-b.right.z, b.right.x);
      const bow = (t) => b.p.clone().addScaledVector(b.right, t * wide).add(v(0, 700 + 420 * (1 - t * t), 0));
      if (![-1, -0.6, -0.3, 0, 0.3, 0.6, 1].every((t) => { const q = bow(t); return way.clear(q, 260, q.y - 200, q.y + 260, 100); })) continue;
      for (let k = 0; k < 14; k++) {
        const [q, e] = [bow(-1 + k / 7), bow(-1 + (k + 1) / 7)];
        const tip = Math.atan2(e.y - q.y, wide / 7);
        const c = q.clone().lerp(e, 0.5);
        soup.add(G.unit, c, { turn, tip: [0, tip], scale: [wide / 7 + 8, 60, 330], colour: '#c23f32' });
        for (const s of [-1, 1]) {
          soup.add(G.unit, c.clone().addScaledVector(b.ahead, s * 150).add(v(0, 60, 0)), { turn, tip: [0, tip], scale: [wide / 7 + 8, 90, 16], colour: '#ff7a4a' });
          if (k % 2) lamp(c.clone().addScaledVector(b.ahead, s * 150).add(v(0, 250, 0)), 46, pick(GLOW));
          if (k % 2) soup.add(G.unit, c.clone().addScaledVector(b.ahead, s * 150), { scale: [14, 230, 14], colour: '#5a2a30' });
          people.push({ p: c.clone().addScaledVector(b.ahead, s * 70).addScaledVector(b.right, r() * 120).add(v(0, 60, 0)), yaw: turn + (s > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI / 2 });
        }
      }
      for (const t of [-1, 1]) soup.add(G.unit, bow(t).add(v(0, -1700, 0)), { turn, scale: [300, 1760, 420], colour: '#5a3a52', kind: 0.2 });
    }
    // Lantern strings across the course, on poles close beside it.
    for (let d = 1800; d < way.length - 1500; d += 2300) {
      const [a, b] = [-1, 1].map((s) => way.beside(d, s * 1650, 2350).p);
      const hang = (t) => a.clone().lerp(b, t).add(v(0, -Math.sin(t * Math.PI) * 260, 0));
      const s = way.at(d);
      if (![a, b].every((p) => way.clear(p, 40, p.y - 7000, p.y, 500))) continue;
      if (!Array.from({ length: 9 }, (_, k) => hang(k / 8)).every((x) => way.around(x.x, x.z, 700).every(({ p: o }) => x.y - o[1] > 1700 || x.y - o[1] < -2500))) continue;
      for (const p of [a, b]) soup.add(G.unit, p.clone().add(v(0, -7000, 0)), { scale: [34, 7040, 34], colour: '#7a2f34' });
      let last = a;
      for (let k = 1; k <= 13; k++) {
        const q = hang(k / 13);
        const e = q.clone().sub(last);
        soup.add(G.unit, last, { turn: Math.atan2(e.x, e.z), tip: [Math.PI / 2 - Math.asin(e.y / e.length()), 0], scale: [6, e.length(), 6], colour: '#3a2040' });
        if (k < 13) lamp(q.clone().add(v(0, -70, 0)), 56, pick(['#ff6a42', '#ffc05a', '#ffe0a0']));
        last = q;
      }
    }
    group.add(banners(way, soup, G.unit, { colours: ['#ff5a3c', '#ffc05a', '#7a5ac8'], pole: '#7a2f34', every: 2400, wide: 420, tall: 300, glow: 0.35, seed: 15 }));
    const material = brushed({ size: 700, amount: 0.4, rim: 0.4 });
    soup.build(material, group);
    group.add(crowd(people, { size: 130, coats: ['#ff6a42', '#ffd27a', '#5fb0c0', '#f7f0e0'], lit: 0.25 }));

    // Boats that drift down the river with their lamps lit.
    const hull = new Soup(1e9);
    hull.add(G.unit, v(0, 0, 0), { scale: [0.34, 0.12, 1], colour: '#6a2f34' });
    for (const s of [-1, 1]) hull.add(G.unit, v(0, 0.05, s * 0.52), { tip: [s * -0.5, 0], scale: [0.26, 0.12, 0.3], colour: '#8a3f3c' });
    hull.add(G.unit, v(0, 0.12, 0), { scale: [0.26, 0.2, 0.46], colour: '#ffb95a', kind: 0.93 });
    hull.add(R, v(0, 0.3, 0), { scale: [0.46, 0.4, 0.72], colour: '#2f3f78' });
    for (const s of [-1, 1]) hull.add(G.ball, v(0, 0.3, s * 0.62), { scale: 0.05, colour: '#ff6a42', kind: 1 });
    const one = new THREE.Group();
    hull.build(material, one);
    for (let i = 10; i < bed.length - 30; i += 9) {
      const m = new THREE.Mesh(one.children[0].geometry, material);
      const side = (i % 2 ? 1 : -1) * mix(300, 1500, r());
      m.scale.setScalar(mix(420, 760, r()));
      group.add(m);
      ticks.push((t) => {
        const k = i + ((t * 0.35 + i * 0.37) % 9);
        const j = Math.floor(k);
        const [a, b] = [bed[j], bed[j + 1]];
        m.visible = !a.dry && !b.dry;
        m.position.copy(a.p).lerp(b.p, k - j).addScaledVector(a.right, side);
        m.rotation.set(0, Math.atan2(-a.ahead.x, -a.ahead.z) + Math.sin(t * 0.4 + i) * 0.1, Math.sin(t * 0.9 + i) * 0.05);
      });
    }

    // The parade dragon flies ahead of the rider the whole way.
    const parts = 46;
    const scales = new Soup(1e9);
    scales.add(G.ball, v(0, 0, 0), { scale: [1, 0.92, 0.85], colour: (x, y) => (y < -0.45 ? '#ffe9a8' : '#ff5a34'), kind: 0.93 });
    scales.add(G.cone, v(0, 0.75, 0.1), { tip: [0.5, 0], scale: [0.3, 0.85, 0.5], colour: '#ffd04a', kind: 1 });
    const g1 = new THREE.Group();
    scales.build(material, g1);
    const bodyParts = new THREE.InstancedMesh(g1.children[0].geometry, material, parts);
    bodyParts.frustumCulled = false;
    const h = new Soup(1e9);
    h.add(G.ball, v(0, 0, 0), { scale: [1.15, 1, 1.25], colour: '#ff5a34', kind: 0.93 });
    h.add(G.ball, v(0, -0.2, -1.15), { scale: [0.8, 0.5, 0.95], colour: '#ff7a42', kind: 0.93 });
    h.add(G.unit, v(0, -0.9, -1.0), { tip: [0.22, 0], scale: [1.1, 0.2, 1.7], colour: '#ffd04a', kind: 1 });
    for (const s of [-1, 1]) {
      h.add(G.ball, v(s * 0.62, 0.55, -0.72), { scale: 0.34, colour: '#fffbe0', kind: 1 });
      h.add(G.ball, v(s * 0.7, 0.58, -0.98), { scale: 0.15, colour: '#2a1230' });
      h.add(G.cone, v(s * 0.55, 0.7, 0.1), { tip: [0.9, -s * 0.35], scale: [0.18, 1.9, 0.18], colour: '#ffd04a', kind: 1 });
      h.add(G.cone, v(s * 0.95, 0, 0.3), { tip: [0.6, -s * 1.2], scale: [0.5, 1.5, 0.3], colour: '#ffb03a', kind: 1 });
      h.add(G.cone, v(s * 0.5, -0.2, -1.8), { tip: [-0.7, -s * 1.1], scale: [0.07, 2, 0.07], colour: '#ffe9a8', kind: 1 });
    }
    const g2 = new THREE.Group();
    h.build(material, g2);
    const head = g2.children[0];
    head.frustumCulled = false;
    head.castShadow = false;
    group.add(bodyParts, head);
    const over = lane(way, { up: 2650, radius: 700 });
    let far = null;
    const m4 = new THREE.Matrix4();
    const q4 = new THREE.Quaternion();
    const spot = (d, t) => {
      const e = Math.max(0, d - way.length);
      const s = way.at(d);
      const x = Math.sin(d * 0.00075 + t * 0.35) * 1500;
      return s.p.addScaledVector(s.ahead, e).addScaledVector(s.right, x).add(v(0, over(d) + Math.sin(d * 0.0016 - t * 1.6) * 330 + 250, 0));
    };
    ticks.push((t, dt, y, pos, at) => {
      const want = at + 7200 + Math.sin(t * 0.4) * 900;
      far = far === null || Math.abs(want - far) > 14000 ? want : far + (want - far) * (1 - Math.exp(-dt * 1.4));
      let ahead = spot(far, t);
      const nose = spot(far + 260, t);
      m4.lookAt(nose, ahead, v(0, 1, 0));
      head.position.copy(ahead);
      head.quaternion.setFromRotationMatrix(m4);
      head.rotateY(Math.PI);
      head.scale.setScalar(300);
      for (let i = 0; i < parts; i++) {
        const p = spot(far - 260 - i * 175, t);
        m4.lookAt(ahead, p, v(0, 1, 0));
        q4.setFromRotationMatrix(m4);
        const k = 235 * (1 - 0.72 * (i / parts) ** 1.5) * (1 + 0.05 * Math.sin(t * 5 - i));
        bodyParts.setMatrixAt(i, m4.compose(p, q4, v(k, k, k)));
        ahead = p;
      }
      bodyParts.instanceMatrix.needsUpdate = true;
    });

    group.add(lanterns({ count: 520, reach: 9500, colours: ['#ffb04a', '#ff7f3a'] }));
    group.add(lanterns({ count: 520, reach: 30000, tall: 15000, size: 130, rise: 210, colours: ['#ffbf62', '#ff8a4a'] }));
    // Fireworks now and then, and everything they have for the last stretch.
    const show = fireworks({ shells: 12, sparks: 120 });
    group.add(show);
    let next = 1;
    ticks.push((t, dt, y, pos, at) => {
      if (t < next) return;
      const last = at > way.length * 0.7;
      next = t + (last ? 0.32 + r() * 0.3 : 2.6 + r() * 2.5);
      const d = at + mix(9000, 17000, r());
      const s = way.at(d);
      const p = s.p.clone().addScaledVector(s.ahead, Math.max(0, d - way.length)).addScaledVector(s.right, (r() - 0.5) * 15000).add(v(0, mix(3600, 8000, r()), 0));
      show.userData.fire(p, pick(['#ff5a4a', '#ffd04a', '#6ad0ff', '#c07aff', '#7affb0', '#ff8ad0']), mix(1500, last ? 3300 : 2400, r()), t);
    });
  },
};
