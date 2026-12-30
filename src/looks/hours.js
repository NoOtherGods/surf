// The worlds of tiers 1 and 2 that stand where another one does, at another hour or
// in another season: their own light, sky, colours and weather, and each with one
// thing that only it has.
import * as THREE from 'three';
import { AIR, Soup, air, clamp, dice, dress, mix, painted, rgb, v } from './kit.js';
import { banners, besides } from './depth.js';
import { TAU, drawn, lane, lanterns, quad, seeds } from './life.js';
import { F, brushed, isles, moonwood } from './paint.js';
import { rockets } from './rockets.js';
import { festival } from './festival.js';
import { kingdom } from './kingdom.js';
import { load, rampMaterial, ruins, saltwind } from './real.js';
import { minimal, shapes } from './worlds.js';

const c1 = new THREE.Color();
const hsl = {};
/** Changes every colour: hue turned (or set), more or less of it, and lighter or darker. named: those that become something else. */
const shades = ({ named = {}, turn = 0, sat = 1, light = 1, lift = 0, towards = null, by = 0 }) => {
  const known = new Map(Object.entries(named));
  const to = new THREE.Color(towards ?? '#000000');
  return (hex) => {
    if (!known.has(hex)) {
      c1.set(hex).getHSL(hsl, THREE.SRGBColorSpace);
      c1.setHSL((hsl.h + turn + 1) % 1, clamp(hsl.s * sat), clamp(hsl.l * light + lift), THREE.SRGBColorSpace);
      if (towards) c1.lerp(to, by);
      known.set(hex, `#${c1.getHexString()}`);
    }
    return known.get(hex);
  };
};

// --- What only one of them has ------------------------------------------------------

/** Stars that fall, a few at a time, far off. */
const falling = (count, colour) => drawn(seeds(quad(), count, 4, 41), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air, c: { value: rgb(colour) } },
  vertexShader: `attribute vec4 seed;uniform float uTime;varying vec2 q;varying float a;void main(){float T=5.+7.*seed.z,k=(uTime+seed.w*T)/T,n=floor(k),f=fract(k)*T/1.5;
    float b=fract(seed.x+n*.618)*6.2832,h=.34+.5*fract(seed.y+n*.414);vec3 d=normalize(vec3(sin(b),h,cos(b))),s=normalize(cross(d,vec3(0.,1.,0.))),e=normalize(s*(seed.w>.5?1.:-1.)-vec3(0.,.55,0.));
    vec3 p=d*52000.+e*f*21000.;q=position.xy;a=step(f,1.)*sin(3.1416*min(1.,f));vec3 r=normalize(cross(e,d));p+=e*q.y*5200.+r*q.x*85.;
    gl_Position=(projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.));}`,
  fragmentShader: 'uniform vec3 c;varying vec2 q;varying float a;void main(){float t=q.y*.5+.5;gl_FragColor=vec4(c*a*pow(t,3.)*smoothstep(1.,0.,abs(q.x))*smoothstep(1.,.97,t),1.);}',
}), 3);

/** Curtains of light over the north. */
function aurora(colours) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true, 0, TAU);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { ...air, a0: { value: rgb(colours[0]) }, a1: { value: rgb(colours[1]) } },
    vertexShader: 'varying vec3 d;void main(){d=vec3(position.x,position.y+.5,position.z);gl_Position=(projectionMatrix*viewMatrix*vec4(vec3(d.x*60000.,d.y*52000.+5000.,d.z*60000.)+cameraPosition,1.)).xyww;gl_Position.z*=.99999;}',
    fragmentShader: `${AIR}uniform vec3 a0,a1;varying vec3 d;float band(float g,float y,float k){float w=vnoise(vec2(g*2.1+k*9.,uTime*.05+k))*.9+.35*vnoise(vec2(g*6.+k*5.,uTime*.09));float b=.10+.34*w;
      float ray=.45+.55*vnoise(vec2(g*46.+k*7.,uTime*.35))*(.6+.8*vnoise(vec2(g*17.,uTime*.2+k)));return smoothstep(b-.035,b+.02,y)*exp(-(y-b)*(5.+3.*k))*ray*smoothstep(.28,.62,vnoise(vec2(g*1.1+k*3.,uTime*.03+4.)));}
      void main(){float g=atan(d.z,d.x);g=abs(g)*2.;float y=d.y;float x=band(g,y,.2),z=band(g+3.,y,1.1);
      vec3 c=mix(a0,a1,smoothstep(.1,.75,y))*(x+z*.8);gl_FragColor=vec4(c*.85*smoothstep(1.,.7,y),1.);}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.2;
  return mesh;
}

/** Fireflies that dance round their own places. */
function fireflies(way, colour, { every = 900, each = 26, seed = 12 } = {}) {
  const spots = besides(way, { every, off: [900, 2300], radius: 60, low: -700, high: 900, room: 300, seed });
  const count = spots.length * each;
  const g = seeds(quad(), count, 4, 19);
  const home = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) spots[(i / each) | 0].p.toArray(home, i * 3);
  g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
  return drawn(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: `attribute vec4 seed;attribute vec3 home;uniform float uTime;varying vec2 q;varying float a;void main(){float t=uTime*(.25+.35*seed.w)+seed.x*40.;
      vec3 p=home+vec3(sin(t)*(200.+500.*seed.y),(seed.z-.35)*1100.+140.*sin(t*1.7+seed.y*9.),cos(t*.83)*(200.+500.*seed.w));float l=distance(p,cameraPosition);
      q=position.xy;a=(.25+.75*pow(.5+.5*sin(uTime*(1.4+seed.z)+seed.x*50.),2.))*smoothstep(17000.,9000.,l)*smoothstep(60.,240.,l);
      vec4 V=viewMatrix*vec4(p,1.);V.xy+=q*(16.+18.*seed.y+l*.0018);gl_Position=a>.01?projectionMatrix*V:vec4(2.,2.,2.,1.);}`,
    fragmentShader: 'uniform vec3 c;varying vec2 q;varying float a;void main(){float d=length(q);gl_FragColor=vec4((c*smoothstep(1.,0.,d)*.7+vec3(1.,.95,.8)*smoothstep(.3,.1,d))*a,1.);}',
  }), 5);
}

/** Searchlights that sweep the sky from their places. */
function searchlights(way, colour, every = 5200) {
  const spots = besides(way, { every, off: [2400, 5200], radius: 200, low: -4000, high: 9000, room: 500, seed: 27 });
  const cone = new THREE.CylinderGeometry(1, 0.035, 1, 20, 1, true).translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: `uniform float uTime;varying float y;varying vec3 n,w;void main(){vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float k=o.x*.01+o.z*.013;float a=.32*sin(uTime*.23+k),b=.32*cos(uTime*.19+k*1.7);
      vec3 p=vec3(position.x*820.,position.y*15000.,position.z*820.);y=position.y;p.x+=p.y*a;p.z+=p.y*b;n=vec3(normal.x,0.,normal.z);w=o+p;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'uniform vec3 c;varying float y;varying vec3 n,w;void main(){float e=abs(dot(normalize(n),normalize(vec3(w.x-cameraPosition.x,0.,w.z-cameraPosition.z))));gl_FragColor=vec4(c*.34*pow(e,2.)*pow(1.-y,1.6),1.);}',
  });
  const mesh = new THREE.InstancedMesh(cone, m, spots.length);
  spots.forEach((s, i) => mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(s.p.x, s.p.y - 2600, s.p.z)));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** Steam that stands over hot springs, lit from below. */
function steam(way, colour, land) {
  const spots = besides(way, { every: 2100, off: [1500, 3200], radius: 250, low: -2000, high: 2600, room: 450, seed: 33 });
  const each = 16;
  const g = seeds(quad(), spots.length * each, 4, 71);
  const home = new Float32Array(spots.length * each * 3);
  for (let i = 0; i < spots.length * each; i++) {
    const { p } = spots[(i / each) | 0];
    v(p.x, land(p.x, p.z), p.z).toArray(home, i * 3);
  }
  g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
  return { spots, mesh: drawn(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: `attribute vec4 seed;attribute vec3 home;uniform float uTime;varying vec2 q;varying float a,f;varying vec3 w;void main(){f=fract(uTime*(.05+.03*seed.w)+seed.x);vec3 p=home+vec3((seed.y-.5)*260.+sin(uTime*.4+seed.z*30.)*170.*f+f*300.,f*2900.,(seed.z-.5)*260.);
      float l=distance(p,cameraPosition);q=position.xy;a=smoothstep(0.,.12,f)*pow(1.-f,1.4)*smoothstep(30000.,18000.,l)*smoothstep(300.,1100.,l);w=p;vec4 V=viewMatrix*vec4(p,1.);float t=seed.w*6.+uTime*.1;V.xy+=mat2(cos(t),-sin(t),sin(t),cos(t))*q*(190.+620.*f);gl_Position=a>.01?projectionMatrix*V:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `${AIR}uniform vec3 c;varying vec2 q;varying float a,f;varying vec3 w;void main(){float d=length(q);float n=vnoise(q*2.3+w.xz/900.)*.7+.5;gl_FragColor=vec4(inAir(mix(c*1.25,uMist*1.3+.1,smoothstep(0.,.6,f)),w),a*.42*n*smoothstep(1.,.1,d));}`,
  }), 4) };
}

/** A train on a rail that hangs over the course: it overtakes, and comes again. */
function monorail({ way, group, ticks }, { rail, coach, trim, light }) {
  const over = lane(way, { up: 1500, radius: 420 });
  const off = 980;
  const step = 1300;
  // Its own line: the course with the bumps taken out.
  const raw = Array.from({ length: Math.floor(way.length / step) + 1 }, (_, i) => way.beside(i * step, off, over(i * step)).p);
  const line = raw.map((_, i) => raw.slice(Math.max(0, i - 4), i + 5).reduce((s, p) => s.add(p), v(0, 0, 0)).divideScalar(Math.min(raw.length, i + 5) - Math.max(0, i - 4)))
    .map((p, i) => p.setY(Math.max(p.y, raw[i].y)));
  const at = (d) => {
    const k = clamp(d / step, 0, line.length - 1.001);
    const i = Math.floor(k);
    const [a, b] = [line[i], line[i + 1]];
    return { p: a.clone().lerp(b, k - i), e: b.clone().sub(a).normalize() };
  };
  const soup = new Soup();
  const G = shapes();
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const e = b.clone().sub(a);
    const l = e.length();
    soup.add(G.unit, a, { turn: Math.atan2(e.x, e.z), tip: [Math.PI / 2 - Math.asin(clamp(e.y / l, -1, 1)), 0], scale: [70, l + 20, 110], colour: rail });
    if (i % 3) continue;
    // Arms from tall masts well outside.
    const s = way.beside(i * step, off + 1500);
    const top = a.y + 260;
    if (!way.clear(s.p, 120, top - 11000, top, 500)) continue;
    soup.add(G.unit, v(s.p.x, top - 11000, s.p.z), { turn: s.yaw, scale: [120, 11000, 120], colour: rail });
    soup.add(G.unit, v(s.p.x, top - 60, s.p.z).lerp(v(a.x, top - 60, a.z), 0.5), { turn: s.yaw, scale: [1500, 90, 90], colour: rail });
    soup.add(G.unit, v(a.x, top - 230, a.z), { turn: s.yaw, scale: [60, 200, 60], colour: rail });
  }
  const material = painted({ key: 'train', rim: 0.25 });
  soup.build(material, group);
  const one = new Soup(1e9);
  one.add(G.unit, v(0, -330, 0), { scale: [250, 260, 930], colour: coach });
  one.add(G.unit, v(0, -352, 0), { scale: [236, 24, 900], colour: trim });
  one.add(G.unit, v(0, -72, 0), { scale: [200, 26, 880], colour: trim });
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) one.add(G.unit, v(s * 126, -235, (k - 2.5) * 145), { scale: [4, 96, 112], colour: light, kind: 1 });
  for (const s of [-1, 1]) one.add(G.unit, v(s * 128, -290, 0), { scale: [4, 16, 920], colour: trim, kind: 1 });
  for (const z of [-250, 250]) one.add(G.unit, v(0, -70, z), { scale: [60, 80, 120], colour: rail });
  const holder = new THREE.Group();
  one.build(material, holder);
  const geo = holder.children[0].geometry;
  const TRAINS = 3;
  const LONG = 9;
  const cars = new THREE.InstancedMesh(geo, material, TRAINS * LONG);
  cars.frustumCulled = false;
  group.add(cars);
  const gap = 24000;
  const [m, q, eye] = [new THREE.Matrix4(), new THREE.Quaternion(), v(0, 0, 0)];
  const [Y, one1] = [v(0, 1, 0), v(1, 1, 1)];
  let head = null;
  ticks.push((t, dt, y, pos, d) => {
    // They go a little faster than most riders do.
    head = head === null ? d + 6000 : head + 2350 * dt;
    if (head - d > 34000 || d - head > 34000) head = d - 5000;
    for (let j = 0; j < TRAINS; j++) for (let i = 0; i < LONG; i++) {
      const s = head + (j - 1) * gap - i * 985;
      const k = j * LONG + i;
      if (s < 0 || s > way.length - step) {
        cars.setMatrixAt(k, m.makeScale(0, 0, 0));
        continue;
      }
      const { p, e } = at(s);
      m.lookAt(eye.set(0, 0, 0), e, Y);
      cars.setMatrixAt(k, m.compose(p, q.setFromRotationMatrix(m), one1));
    }
    cars.instanceMatrix.needsUpdate = true;
  });
}

/** Trees in flower beside the course, on rocks that float. */
function blossom({ way, group }, { petals, bark, stone }) {
  const r = dice(77);
  const soup = new Soup();
  const G = F();
  for (const s of besides(way, { every: 1500, off: [1450, 2600], radius: 620, low: -1500, high: 1500, room: 420, seed: 52 })) {
    const k = mix(420, 760, s.r);
    const p = s.p.clone().add(v(0, -500 - 500 * r(), 0));
    soup.add(G.isle[(s.r * 4) | 0], p, { turn: r() * TAU, scale: [k * 0.95, k * 0.7, k * 0.95], colour: stone });
    soup.add(G.trunk[(r() * 3) | 0], p, { turn: r() * TAU, scale: [k * 0.13, k * 1.25, k * 0.13], colour: bark });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + r();
      const far = i ? 0.42 + 0.35 * r() : 0;
      const g = k * mix(0.34, 0.55, r());
      soup.add(G.leaf[i % 3], p.clone().add(v(Math.cos(a) * far * k, k * (1.28 + (i ? r() * 0.35 - 0.12 : 0.3)), Math.sin(a) * far * k)), { turn: a, scale: [g, g * 0.72, g], colour: petals[(r() * petals.length) | 0] });
    }
  }
  soup.build(painted({ key: 'blossom', rim: 0.3 }), group);
}

/** Bows of coral that the course swims through. */
function bows({ way, group, map }, colours) {
  const r = dice(61);
  const soup = new Soup();
  const G = F();
  const bow = new THREE.TorusGeometry(1, 0.085, 9, 34, Math.PI);
  for (let d = 5000; d < way.length - 4000; d += 8200) {
    const s = way.at(d);
    if (map.pieces[map.nearest(s.p.toArray()).piece]?.type === 'gap') continue;
    const R = mix(2000, 2500, r());
    const at = s.p.clone().add(v(0, -500, 0));
    if (way.around(s.p.x, s.p.z, R + 900).some(({ p, at: far }) => Math.abs(far - d) < 1500 && (p[1] - at.y > R * 0.55 || at.y - p[1] > R))) continue;
    const colour = colours[(r() * colours.length) | 0];
    soup.add(bow, at, { turn: s.yaw, scale: [R, R * 1.05, R * 1.7], colour });
    for (const e of [-1, 1]) soup.add(G.stem, at.clone().addScaledVector(s.right, e * R).add(v(0, -6000, 0)), { scale: [R * 0.24, 6100, R * 0.24], colour });
    for (let k = 0; k < 26; k++) {
      const a = (k + r()) * (Math.PI / 26);
      const g = R * mix(0.05, 0.13, r());
      soup.add(G.leaf[k % 3], at.clone().addScaledVector(s.right, Math.cos(a) * R * 1.05).addScaledVector(s.ahead, (r() - 0.5) * R * 0.2).add(v(0, Math.sin(a) * R * 1.12, 0)), { turn: a, scale: [g, g * 0.8, g], colour: colours[(r() * colours.length) | 0] });
    }
  }
  soup.build(brushed({ key: 'bows', size: 700, amount: 0.4, rim: 0.5 }), group);
}

/** A fleet that comes home, every sail with the sun behind it. */
function fleet({ way, group, ticks, sea }, height, colours) {
  const r = dice(19);
  const sail = new THREE.Shape();
  sail.moveTo(0, 0); sail.quadraticCurveTo(0.42, 0.35, 0.03, 1.5); sail.lineTo(0, 0);
  const jib = new THREE.Shape();
  jib.moveTo(0, 0.05); jib.quadraticCurveTo(-0.22, 0.4, 0, 1.25); jib.lineTo(-0.5, 0.02); jib.closePath();
  const flat = (s, colour, tip) => ({ geo: new THREE.ShapeGeometry(s, 10), colour, tip });
  const boats = [];
  for (let i = 0; i < way.length / 700 && boats.length < 150; i++) {
    const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(2600, 15000, r()));
    if (height(s.p.x, s.p.z) < way.near(s.p.x, s.p.z).y - 2400 && way.near(s.p.x, s.p.z).d > 2200) boats.push({ p: s.p, size: mix(620, 1250, r()), turn: -0.9 + r() * 0.7, k: r() });
  }
  const parts = [flat(sail), flat(jib)];
  const cloth = dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'sails', body: 'light+=diffuseColor.rgb*pow(uNear,vec3(2.2))*(.35+.9*pow(max(0.,dot(normalize(vW-cameraPosition),uSun)),3.));',
  });
  const wood = dress(new THREE.MeshLambertMaterial({ color: '#4a342c' }), { key: 'hulls' });
  const hull = new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(0.62, 0.2, 0.2).translate(-0.05, 0.12, 0);
  const mast = new THREE.BoxGeometry(0.018, 1.6, 0.018).translate(0, 0.8, 0);
  const sets = [...parts.map((q) => [q.geo.translate(0, 0.14, 0), cloth]), [hull, wood], [mast, wood]].map(([g, m], n) => {
    const mesh = new THREE.InstancedMesh(g, m, boats.length);
    if (n < 2) boats.forEach((b, i) => mesh.setColorAt(i, new THREE.Color(colours[(b.k * colours.length) | 0])));
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  ticks.push((t) => {
    boats.forEach((b, i) => {
      const far = Math.sin(t * 0.02 + b.k * 9) * 1200;
      m.compose(v(b.p.x + Math.cos(b.turn) * far, sea.value + Math.sin(t * 0.9 + b.k * 20) * 10, b.p.z - Math.sin(b.turn) * far), q.setFromEuler(new THREE.Euler(Math.sin(t * 0.7 + b.k * 30) * 0.06 + 0.1, b.turn, 0, 'YXZ')), v(b.size, b.size, b.size));
      for (const s of sets) s.setMatrixAt(i, m);
    });
    for (const s of sets) s.instanceMatrix.needsUpdate = true;
  });
}

/** Tall crystals beside the course that shine by themselves. */
function crystals({ way, group }, land, colours) {
  const r = dice(43);
  const soup = new Soup();
  const gem = new THREE.CylinderGeometry(0, 0.5, 0.35, 6).translate(0, 1.175, 0);
  const shaft = new THREE.CylinderGeometry(0.5, 0.38, 1, 6).translate(0, 0.5, 0);
  for (const s of besides(way, { every: 1100, off: [1250, 3000], radius: 260, low: -2600, high: 900, room: 420, seed: 37 })) {
    const y = land(s.p.x, s.p.z);
    const c = colours[(s.r * colours.length) | 0];
    for (let k = 0; k < 5; k++) {
      const a = k * 1.9 + r();
      const h = mix(320, 1100, r()) * (k ? 0.6 : 1);
      const at = v(s.p.x + (k ? Math.cos(a) * 170 : 0), y - 60, s.p.z + (k ? Math.sin(a) * 170 : 0));
      const o = { turn: a, tip: [k ? Math.sin(a) * 0.4 : 0, k ? -Math.cos(a) * 0.4 : 0.05], scale: [h * 0.24, h, h * 0.24], colour: c, kind: k % 2 ? 0 : 1 };
      soup.add(shaft, at, o);
      soup.add(gem, at, { ...o, kind: 1 });
    }
  }
  soup.build(painted({ key: 'crystal', rim: 0.6 }), group);
}

// --- Tier 1 ----------------------------------------------------------------------------

/** The Golden Isles after dark. */
export const starlit = {
  ...isles, name: 'Starlit Isles', about: 'The same meadows by night, under falling stars',
  sky: { high: '#0a1240', mid: '#27408a', light: '#8fa8dc', shade: '#2a3a78', orb: '#fff8e0', orbSize: 0.075, halo: 0.4, stars: 1, cover: [0.7, 0.86] },
  sunAt: [-0.34, 0.42, -0.84], sunColour: '#b8ccff', sunLight: 2.5, hemi: ['#6f8ae0', '#4a3f86', 1.6],
  near: '#93a9ec', far: '#2b3c80', mist: '#4a5fa8', dens: 0.000021,
  ramp: { face: '#e8b45c', face2: '#ffd48a', edge: '#fff4d0', keel: '#5a4a86', seam: '#a8743f', boost: '#a0fff0', hop: '#4f7fd0', hop2: '#84a8ec', seamAmount: 0.4, self: 0.16, glow: 0.4 },
  gate: '#ffe39a', theme: 'nightline', handLight: 0.9, streaks: ['#dfe8ff'],
  specks: { count: 170, size: 6, colour: '#ffe7a8', wind: [30, 40, 26], glow: 1, alpha: 0.9 },
  horizon: [
    { far: 36000, high: 9000, up: -2600, kind: 'clouds', size: 1.4, colour: '#4a62a8', haze: 0.2 },
    { far: 90000, high: 34000, up: -6000, kind: 'peaks', size: 0.8, colour: '#2a3a7c', haze: 0.36 },
    { far: 200000, high: 105000, up: -16000, kind: 'peaks', size: 0.6, colour: '#34478c', haze: 0.55 },
  ],
  dye: shades({ sat: 0.85, named: { '#e8a23a': '#3f8f8a', '#d9772f': '#2f6f94', '#f0c04e': '#6fb8a0', '#a9a23c': '#3a7f78', '#c65a3c': '#4a5fa8', '#a8a848': '#3f8a78', '#d0b34e': '#5aa88a', '#b8a94a': '#3f8a78', '#ffdf8a': '#ffdf8a', '#fff1d0': '#8fa6e0', '#b19bc4': '#2c3d80', '#fff2df': '#bcd4ff', '#5b3b52': '#101a48' } }),
  extra({ group }) {
    group.add(falling(14, '#fff4d8'), lanterns({ count: 160, colours: ['#ffc46b', '#ffe0a0'], size: 52, rise: 80 }));
  },
};

/** Saltwind when the day is over. */
export const ambercoast = {
  ...saltwind, name: 'Amber Coast', about: 'The cliffs at sundown, and the fleet coming home',
  water: { deep: '#33405e', shallow: '#8a7f8c' },
  photo: ruins.photo, sunAt: ruins.sunAt, sunColour: '#ffb067', sunLight: 5.4, hemi: ['#9aa4d8', '#86604a', 0.7], environment: 0.95,
  near: '#ffd09a', far: '#8b86a4', mist: '#b98f86', dens: 0.0000145, exposure: 1.12,
  gate: '#ffcf80', streaks: ['#ffe2b0'],
  specks: { count: 140, size: 3, colour: '#ffdf9e', wind: [60, 10, 50], glow: 1, alpha: 0.5 },
  load: ({ renderer }) => load(['cliff', 'crag', 'grass', 'concrete'], 'dusk', renderer),
  rampMaterial: (kit) => rampMaterial(kit, 'concrete', { face: '#fbe6cf', gain: 1.75, edge: '#f0803c', stripe: '#8a3b5a', scale: 900, slab: 640, colour: 0.25, rough: 0.6, shade: 2.6 }),
  extra(kit, land) {
    fleet(kit, land.height, ['#fff0d8', '#ffb46a', '#e8604a', '#fbe0b0', '#f7f2ea']);
  },
};

/** Moonwood in a warm summer dusk. */
export const firefly = {
  ...moonwood, name: 'Firefly Hollow', about: 'The old wood on a warm evening, full of fireflies',
  sky: { high: '#1c3a4a', mid: '#4f7f5a', light: '#ffe2a0', shade: '#3f6a54', orb: '#fff0b8', orbSize: 0.1, halo: 0.75, stars: 1, cover: [0.68, 0.84] },
  sunAt: [0.3, 0.27, -0.91], sunColour: '#ffdc94', sunLight: 2.7, hemi: ['#8fc08a', '#5a5a34', 1.5],
  near: '#e8d07a', far: '#2f5648', mist: '#6f8a4e', dens: 0.000027,
  ramp: { face: '#8a5a3a', face2: '#b8824e', edge: '#ffe08a', keel: '#4a3424', seam: '#5e3a26', boost: '#c8ff8a', hop: '#4f8a4a', hop2: '#84b85e', seamAmount: 0.45, glow: 0.4, self: 0.26 },
  gate: '#ffe08a', streaks: ['#fff0b8'],
  specks: { count: 220, size: 6, colour: '#ffe070', wind: [16, 18, 14], glow: 1, alpha: 0.95 },
  horizon: [
    { far: 30000, high: 11000, up: -2200, kind: 'hills', size: 1.7, colour: '#2f5a44', haze: 0.22 },
    { far: 90000, high: 38000, up: -6000, kind: 'peaks', size: 0.8, colour: '#3f6a58', haze: 0.45 },
  ],
  dye: shades({ named: { '#2f8583': '#4f8a3f', '#3f9c86': '#6fa048', '#33709c': '#3f7a4a', '#5468b4': '#8a9a3c', '#58b08a': '#a8b04a', '#4a4378': '#6a4a34', '#37477c': '#54442f', '#8fc3cf': '#e0d08a', '#2c5876': '#4f7048', '#6ff0d0': '#c8f070', '#8fd0ff': '#ffe08a', '#0f1636': '#1c2a1c', '#1b2148': '#2a2418' } }),
  extra({ way, group }) {
    group.add(fireflies(way, '#ffd23c'));
  },
};

/** Arcadia in spring, early. */
export const rosewater = {
  ...minimal.arcadia, name: 'Rosewater', about: 'White halls among cherry trees in flower',
  sky: { high: '#8f9fd8', mid: '#f3bcc8', sunSize: 0.06, sun: '#fff2e0', stars: 0, bands: '#fff0ea' },
  sunAt: [-0.45, 0.4, -0.8], sunColour: '#ffe2cc', sunLight: 2.5, hemi: ['#f3e4ff', '#f0a8b0', 1.75],
  near: '#ffe4d2', far: '#e6bccf', mist: '#fbe3e4', dens: 0.000021,
  ramp: { face: '#b8506e', face2: '#d87890', edge: '#fff6f0', keel: '#7f3a5c', seam: '#ffdfe4', boost: '#ffe08a', hop: '#5a7fb0', hop2: '#86a4cc', seamAmount: 0.3 },
  gate: '#ffffff', streaks: ['#ffffff'],
  specks: { count: 420, size: 9, colour: '#ffc4d2', wind: [110, -70, 80] },
  horizon: [
    { far: 30000, high: 6000, up: -1900, kind: 'clouds', size: 1.6, colour: '#fff0f0', haze: 0.12 },
    { far: 80000, high: 25000, up: -5000, kind: 'peaks', size: 0.9, colour: '#b09ac8', haze: 0.32 },
    { far: 190000, high: 90000, up: -12000, kind: 'peaks', size: 0.6, colour: '#c8a8cc', haze: 0.55 },
  ],
  dye: shades({ named: { '#2c8c86': '#f08aa4', '#3aa79b': '#ffb0c0', '#247a78': '#e87494', '#ff8264': '#4a6a9c', '#ff7a5c': '#4a6a9c', '#8fcabd': '#b8cf9a', '#d9b9a4': '#7a5058' } }),
  extra(kit) {
    blossom(kit, { petals: ['#ffb4c6', '#ff9ab4', '#ffd0d8', '#f7849f'], bark: '#6a434c', stone: (x, y, z, nx, ny) => (ny > 0.5 && y > -0.1 ? '#b8cf9a' : '#efe0dc') });
  },
};

/** Nightline when the night is over. */
export const firsttrain = {
  ...minimal.nightline, name: 'First Train', about: 'The city at daybreak, under the hanging railway',
  sky: { high: '#4a62a8', mid: '#f0a890', sunSize: 0.09, sun: '#fff0c8', stars: 0, bands: '#ffd0b0' },
  sunAt: [0.3, 0.2, -0.93], sunColour: '#ffc898', sunLight: 2.6, hemi: ['#a8b4e8', '#d88a86', 1.5],
  near: '#ffc49a', far: '#8a90c4', mist: '#e8a89c', dens: 0.000032,
  ramp: { face: '#f4ece6', face2: '#fffaf2', edge: '#ff6a4a', keel: '#6a6aa0', seam: '#c0a8b0', boost: '#ff8a4a', hop: '#5a78b8', hop2: '#86a0d4', seamAmount: 0.35 },
  gate: '#ff6a4a', theme: 'arcadia', streaks: ['#ffffff'],
  specks: { count: 90, size: 5, colour: '#fff0d8', wind: [70, 20, 40], glow: 1, alpha: 0.6 },
  horizon: [
    { far: 26000, high: 8500, up: -2200, kind: 'city', colour: '#7a7fb8', haze: 0.3, lights: 0.18 },
    { far: 70000, high: 24000, up: -5000, kind: 'city', colour: '#9a94c4', haze: 0.55, lights: 0.1 },
  ],
  dye: shades({ named: { '#3a2f80': '#8a94c8', '#2e2770': '#a89cc4', '#453791': '#c8a8b8', '#352a7a': '#7488c0', '#6a58c0': '#e8c0b0', '#7a68d0': '#f4e4dc', '#5a4ab0': '#b890a8', '#ff5fc0': '#ff7a4a', '#ff6fc4': '#ff8a5a', '#7fe9ff': '#fff0c8', '#40348c': '#7a84c0', '#8a78e0': '#d0c0dc', '#3a2c80': '#8088bc' } }),
  extra(kit) {
    monorail(kit, { rail: '#5f6796', coach: '#fff6ee', trim: '#ff5a3c', light: '#ffe2a0' });
  },
};

// --- Tier 2 ----------------------------------------------------------------------------

/** Rocket Coast in the small hours. */
export const nightlaunch = {
  ...rockets, name: 'Night Launch', about: 'The spaceport by floodlight, with a sky full of stars',
  sky: { high: '#060d24', mid: '#123a52', sunSize: 0.05, sun: '#e8f4ff', stars: 1, bands: '#2a6a7c' },
  sunAt: [0.40, 0.46, -0.79], sunColour: '#b8d4f0', sunLight: 1.8, hemi: ['#4a78a0', '#8a5a3c', 1.35],
  near: '#4a90a0', far: '#123048', mist: '#1f5a68', dens: 0.0000135,
  ramp: { face: '#e8892f', face2: '#ffb21f', edge: '#fff4d8', keel: '#5a3428', seam: '#ffe0a0', boost: '#ff5a3c', hop: '#2f7f94', hop2: '#54aebc', seamAmount: 0.45, self: 0.3, glow: 0.5 },
  gate: '#ffb21f', theme: 'nightline', streaks: ['#cfe8f4'], handLight: 0.85,
  specks: { count: 160, size: 4, colour: '#ffc46a', wind: [90, 60, 60], glow: 1, alpha: 0.7 },
  horizon: [
    { far: 42000, high: 6500, up: -6500, kind: 'hills', size: 1.1, colour: '#0f2c3c', haze: 0.25 },
    { far: 95000, high: 26000, up: -9000, kind: 'clouds', size: 1.6, colour: '#1f4a60', haze: 0.35 },
  ],
  dye: shades({ sat: 0.95, light: 0.86, named: { '#fff8ea': '#274a5e', '#ffffff': '#a8c4d4' } }),
  extra({ way, group }) {
    group.add(searchlights(way, '#bfe4ff'));
  },
};

/** The Sunken Kingdom's garden, just under the waves. */
export const reef = {
  ...kingdom, name: 'Bright Reef', about: 'Shallow water at midday, and coral you can swim through',
  water: ['#b8fbf0', '#1a7f94'], bed: ['#fbeec4', '#5fa8a4', '#8a86b8', '#ff8a7a'],
  sunAt: [0.2, 0.84, -0.5], sunColour: '#fffbe4', sunLight: 2.9, hemi: ['#d0fff2', '#b8a88a', 1.9],
  near: '#e0fff2', far: '#4cc4cc', mist: '#37a4b4', dens: 0.0000255,
  ramp: { face: '#ff8a4a', face2: '#ffb066', edge: '#fffbe8', keel: '#b8506a', seam: '#e06a40', boost: '#fff6a0', hop: '#2f6fb0', hop2: '#5a9ad4', seamAmount: 0.4, self: 0.34, glow: 0.2 },
  gate: '#fff2a0', streaks: ['#ffffff'], handLight: 1.05,
  horizon: [
    { far: 17000, high: 5200, up: -3400, kind: 'hills', size: 1.4, colour: '#3aa0ac', haze: 0.4 },
    { far: 38000, high: 14000, up: -5000, kind: 'peaks', size: 0.9, colour: '#4cb0bc', haze: 0.6 },
  ],
  dye: shades({ light: 1.06, named: { '#e9dcc0': '#fff2d8', '#b9c6b4': '#f7d8c0', '#3fa0a8': '#ff8a6a', '#5a6fc0': '#38b0b4', '#2f8a5a': '#5ab85a', '#8fb04a': '#c8d05a' } }),
  extra(kit) {
    bows(kit, ['#ff7a8a', '#ffb04a', '#d878d8', '#ffe06a', '#ff8f5a']);
  },
};

/** Ember by moonlight, where the springs are hot. */
export const bluecanyon = {
  ...minimal.ember, name: 'Blue Canyon', about: 'The canyon by moonlight, with hot springs and crystals that shine',
  sky: { high: '#080c30', mid: '#2a4a94', sunSize: 0, sun: '#dfe8ff', stars: 1, bands: '#5a8ad0' },
  sunAt: [-0.42, 0.36, -0.83], sunColour: '#c4d8ff', sunLight: 2.5, hemi: ['#6a8ae8', '#2a2a6a', 1.45],
  near: '#86b8ec', far: '#22357c', mist: '#3a6ab0', dens: 0.000038,
  strata: ['#3f5aa8', '#33478f', '#5a80c8', '#2c3a7c', '#8ab4e4'],
  ramp: { face: '#d8d4ee', face2: '#f4f2ff', edge: '#6ff0e8', keel: '#2c3270', seam: '#7f8ad0', boost: '#6ff0e8', hop: '#5a4aa8', hop2: '#8a7ad4', glow: 0.7, seamAmount: 0.4, self: 0.14 },
  gate: '#6ff0e8', theme: 'nightline', streaks: ['#d8f0ff'], handLight: 0.9,
  specks: { count: 180, size: 4, colour: '#a8f0ff', wind: [40, 60, 30], glow: 1, alpha: 0.8 },
  horizon: [
    { far: 34000, high: 12500, up: -2600, kind: 'mesa', size: 1.3, colour: '#2f468f', haze: 0.22 },
    { far: 90000, high: 36000, up: -6000, kind: 'mesa', size: 0.9, colour: '#38549c', haze: 0.42 },
    { far: 200000, high: 80000, up: -12000, kind: 'peaks', size: 0.6, colour: '#4664a8', haze: 0.6 },
  ],
  dye: shades({ turn: -0.38, sat: 0.75, named: { '#ffc46a': '#6ff0e8', '#3b1c46': '#18204c', '#5a2b58': '#3a4488' } }),
  extra(kit, land) {
    crystals(kit, land.height, ['#6ff0e8', '#8ac4ff', '#c4a0ff']);
    kit.group.add(steam(kit.way, '#9ad8f0', land.height).mesh);
  },
};

/** The Lantern Festival, half a year later. */
export const snowmarket = {
  ...festival, name: 'Snow Market', about: 'The river town in deep winter, under the northern lights',
  sky: { high: '#0a1638', mid: '#2f4a7c', light: '#a8b8dc', shade: '#2f416e', orb: '#f4f8ff', orbSize: 0.05, halo: 0.35, stars: 1, cover: [0.72, 0.88] },
  sunColour: '#d0dcff', sunLight: 2.1, hemi: ['#8aa4e0', '#8a6a7c', 1.6],
  near: '#c4c8e8', far: '#37508a', mist: '#7f94c4', dens: 0.000023, floor: [-3650, 1500, 0.6],
  ramp: { face: '#2f6f8a', face2: '#4f98ac', edge: '#ffffff', keel: '#24365c', seam: '#bfe4f0', boost: '#ffd98a', hop: '#b8463c', hop2: '#dc6a54', seamAmount: 0.4, glow: 0.3, self: 0.12 },
  gate: '#ffd98a', streaks: ['#ffffff'],
  specks: { count: 520, size: 8, colour: '#ffffff', wind: [140, -260, 90], alpha: 0.95 },
  horizon: [
    { far: 26000, high: 6500, up: -2000, kind: 'city', colour: '#3a4a7c', haze: 0.25, lights: 0.5 },
    { far: 70000, high: 26000, up: -5000, kind: 'peaks', size: 0.75, colour: '#c0cce8', haze: 0.35 },
    { far: 190000, high: 100000, up: -16000, kind: 'peaks', size: 0.6, colour: '#94a6d4', haze: 0.52 },
  ],
  dye: shades({ named: { '#2f3f78': '#f0f5ff', '#3f3a70': '#e2eaff', '#2a5a70': '#f8faff', '#5a2f5a': '#d8e2fa', '#8a4a3e': '#6a4a50', '#a8604a': '#8a5a50', '#7a4658': '#5a4a64', '#b5764f': '#94685a', '#5a3a52': '#46507c', '#c23f32': '#e8eefc', '#c0503a': '#dfe8fa' } }),
  extra({ group }) {
    group.add(aurora(['#4affb0', '#8a6aff']));
  },
};

/** Old Arcadia with the sun straight overhead. */
export const highnoon = {
  ...ruins, name: 'High Noon', about: 'The old road in full daylight, with the legions’ colours up',
  photo: saltwind.photo, sunAt: saltwind.sunAt, sunColour: '#fff3dc', sunLight: 4.3, hemi: ['#b8d4ff', '#a08a60', 0.45], environment: 0.8,
  near: '#eae6da', far: '#a4bcd4', mist: '#b4c0c4', dens: 0.000014, floor: [-2400, 1200, 0.5], exposure: 0.98,
  gate: '#e8402c', streaks: ['#ffffff'],
  specks: { count: 90, size: 4, colour: '#fff6dc', wind: [70, 20, 60], glow: 1, alpha: 0.35 },
  horizon: [
    { far: 60000, high: 20000, up: -5000, kind: 'peaks', size: 0.95, colour: '#7c94a4', haze: 0.45 },
    { far: 170000, high: 78000, up: -13000, kind: 'peaks', size: 0.65, colour: '#a0b4c8', haze: 0.66 },
  ],
  load: ({ renderer }) => load(['crag', 'grass', 'blocks', 'cliff'], 'day', renderer),
  rampMaterial: (kit) => rampMaterial(kit, 'blocks', { face: '#fff8ec', gain: 1.75, edge: '#b8342a', stripe: '#c8963c', scale: 760, slab: 760, colour: 0.3, rough: 0.8, shade: 1.9 }),
  dye: shades({ named: { '#efe2c8': '#ffffff', '#cdbd9f': '#f6ead6' } }),
  extra({ way, group }) {
    const soup = new Soup();
    const G = shapes();
    group.add(banners(way, soup, G.unit, { colours: ['#b8261c', '#d8a030', '#b8261c'], pole: '#6a4a30', every: 1900, wide: 620, tall: 330, high: 1100 }));
    soup.build(painted({ key: 'poles' }), group);
  },
};
