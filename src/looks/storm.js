// Storm Plains (realistic): gold wheat under a turning sky, and the twister that comes down out of it.
import * as THREE from 'three';
import { AIR, Soup, air, clamp, dice, dress, mix, smooth, v } from './kit.js';
import { besides } from './depth.js';
import { TAU, crowd, drawn, quad, seeds } from './life.js';
import { terrain } from './land.js';
import { BEND, TRI, elevated, legs, load, rampMaterial, stoneMaterial } from './real.js';
import { birds, shapes, specks } from './worlds.js';
import { bolts, heat } from './volcano.js';

const TOP = 12500; // how high the cloud base is over the ground
const eye = { uTw: { value: v(0, 0, -30000) } }; // where the storm turns
// Gusts that run over the fields. The ground and the wheat share them.
const WIND = 'float gust(vec2 p){vec2 q=p/vec2(2300.,1500.)-uTime*vec2(.50,.34);return vnoise(q)*.65+vnoise(q*2.7)*.35;}';

const stormSky = (linear) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...air, ...heat, ...eye },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `${AIR}uniform float uFlash;uniform vec3 uTw;varying vec3 d;
    float heap(vec2 p){return fbm2(p)*.62+fbm2(p*2.7+5.)*.38;}
    void main(){vec3 n=normalize(d);float h=n.y;vec2 cam=${linear ? 'vec2(0.)' : 'cameraPosition.xz'},tw=${linear ? 'vec2(6000.,-16000.)' : 'uTw.xz'};
      // The base of the cloud, wound up round where it turns.
      vec2 q=cam+n.xz/max(h+.015,.012)*${TOP}.-tw;float r=length(q);float a=4.6*exp(-r/15000.)-uTime*.022;mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 p=m*q;
      float k=heap(p/8200.),k2=heap((p+m*normalize(uSun.xz)*1500.)/8200.);
      float ring=sin(r/900.+k*7.)*.5+.5;float wall=smoothstep(15000.,5000.,r),core=smoothstep(5200.,1500.,r);
      float l=clamp(.45+(k-k2)*4.2,0.,1.);
      vec3 dark=vec3(.055,.075,.095),pale=vec3(.30,.35,.38);vec3 c=mix(dark,pale,smoothstep(.25,.72,k)*.75+.25*l);
      c=mix(c,mix(vec3(.05,.085,.09),vec3(.22,.31,.30),ring*.6+.4*l),wall*.75);c=mix(c,vec3(.035,.05,.055),core*.8);
      // Gold comes in underneath from the side of the sun.
      float s=max(0.,dot(normalize(n.xz),normalize(uSun.xz)));float under=smoothstep(.30,.0,h);
      c+=vec3(.85,.50,.18)*(pow(s,3.)*.55+.12)*under*(.35+.9*l)*smoothstep(3000.,30000.,r);
      vec3 gap=mix(vec3(.62,.55,.40),vec3(1.,.74,.38),pow(s,2.));float open=smoothstep(.115+.03*k,.045,h)*(.35+.65*s);c=mix(c,gap,open);
      // Curtains of rain far off.
      vec2 dir=normalize(n.xz);float rain=smoothstep(.50,.75,vnoise(dir*2.4+7.))*smoothstep(.30,.02,h);float str=vnoise(dir*46.+h*vec2(30.,18.));c=mix(c,vec3(.17,.215,.235)*(.8+.4*str),rain*(.75-.35*s));
      c+=vec3(.6,.66,.9)*uFlash*(.25+.75*smoothstep(.35,.7,k))*(.25+.75*smoothstep(26000.,4000.,r))*smoothstep(-.02,.12,h)*.75;
      c=mix(c,airAt(n),.85*smoothstep(.05,-.015,h));
      ${linear ? 'c=pow(c,vec3(2.2))*3.+vec3(.30,.20,.07)*smoothstep(.02,-.4,h);' : 'c+=(hash1(gl_FragCoord.xy)-.5)/255.;'}gl_FragColor=vec4(c,1.);}`,
});

/** Fields in strips: wheat, stubble, green maize and turned earth, with bare bluffs where it is steep. */
const fields = ({ assets: a }) => dress(new THREE.MeshStandardMaterial({ roughness: 0.96 }), {
  key: 'fields',
  head: `${TRI}${WIND}uniform sampler2D tR,nR,tG,nG;vec3 bend;`,
  uniforms: { tR: { value: a.cliff[0] }, nR: { value: a.cliff[1] }, tG: { value: a.grass[0] }, nG: { value: a.grass[1] } },
  body: `vec3 n=normalize(vWN);vec3 c1=vec3(0.),k1=c1,c2,k2;float t=smoothstep(.62,.80,n.y);if(t<1.)side(tR,nR,vW,n,1700.,c1,k1);top(tG,nG,vW,620.,c2,k2);float far=dot(texture2D(tG,vW.xz/5200.).rgb,vec3(.33));
    float l=distance(vW,cameraPosition);vec2 p=mat2(.88,.47,-.47,.88)*vW.xz+260.*(vnoise(vW.xz/4200.)-.5);vec2 u=p/vec2(3400.,7800.);vec2 id=floor(u),f=fract(u);float kind=hash1(id+3.),g=dot(c2,vec3(.33));
    float w=gust(vW.xz);vec3 wheat=vec3(.56,.38,.115)*(.45+2.1*g)*(.72+.65*smoothstep(.35,.72,w));
    vec3 c=wheat;float row=.5+.5*sin(p.x/(kind<.72?26.:44.)*6.283);row=mix(row,.5,smoothstep(2500.,9000.,l));
    if(kind>.86)c=vec3(.21,.145,.085)*(.5+1.7*g)*(.65+.7*row);else if(kind>.72)c=vec3(.13,.20,.055)*(.5+2.2*g)*(.55+.9*row)*(.8+.4*w);else if(kind>.60)c=vec3(.50,.39,.20)*(.55+1.6*g)*(.8+.4*row);
    vec2 e=min(f,1.-f)*vec2(3400.,7800.);float edge=min(e.x,e.y);c=mix(vec3(.36,.29,.18)*(.6+1.5*g),c,smoothstep(50.,95.,edge));c=mix(vec3(.16,.19,.07)*(.6+1.8*g),c,smoothstep(110.,230.,edge+80.*vnoise(vW.xz/130.)));
    c*=.65+1.2*far;float d=dot(c1,vec3(.33));c=mix(mix(vec3(d),c1,.6)*vec3(1.25,.92,.68)*1.15,c,t);bend=mix(k1,k2*.8,t);diffuseColor.rgb=c;`,
  normal: BEND,
});

/** Standing wheat close to the course, bowing in the gusts. */
function wheat(way, height, count) {
  const r = dice(88);
  const [p, h, idx] = [[], [], []];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const [x, z, dx, dz] = [Math.cos(a) * 0.55 * Math.sqrt(i / 7), Math.sin(a) * 0.55 * Math.sqrt(i / 7), Math.cos(a * 1.7) * 0.055, Math.sin(a * 1.7) * 0.055];
    const top = 0.8 + 0.3 * ((i * 0.618) % 1);
    const b = p.length / 3;
    p.push(x - dx * 0.5, 0, z - dz * 0.5, x + dx * 0.5, 0, z + dz * 0.5, x - dx * 1.6, top * 0.72, z - dz * 1.6, x + dx * 1.6, top * 0.72, z + dz * 1.6, x + Math.cos(a) * 0.1, top, z + Math.sin(a) * 0.1);
    h.push(0, 0, 0.72, 0.72, 1);
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('up', new THREE.Float32BufferAttribute(h, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air, ...heat },
    vertexShader: `${AIR}${WIND}attribute float up;varying vec3 w;varying float h,s,g1;void main(){vec3 o=instanceMatrix[3].xyz;w=(instanceMatrix*vec4(position,1.)).xyz;h=up;s=hash1(o.xz);g1=gust(o.xz);
      float f=up*up*length(instanceMatrix[1].xyz);w.xz+=vec2(.8,.55)*f*(.12+.75*g1+.10*sin(uTime*7.+s*20.));w.y-=f*g1*.25;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform float uFlash;varying vec3 w;varying float h,s,g1;void main(){vec3 c=mix(vec3(.34,.23,.08),mix(vec3(.90,.66,.27),vec3(1.,.82,.46),s),h);c*=.62+.55*g1;c+=vec3(.2)*uFlash;gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  const cells = new Map();
  for (let i = 0; i < count; i++) {
    const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(80, 3300, r() ** 0.8));
    const y = height(s.p.x, s.p.z);
    if (Math.abs(height(s.p.x + 160, s.p.z) - y) > 110 || Math.abs(height(s.p.x, s.p.z + 160) - y) > 110) continue;
    const id = `${Math.round(s.p.x / 6500)} ${Math.round(s.p.z / 6500)}`;
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push([v(s.p.x, y - 8, s.p.z), mix(170, 260, r()), r() * TAU]);
  }
  const out = new THREE.Group();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(g, m, list.length);
    list.forEach(([q, size, turn], i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn), v(size, size, size))));
    mesh.computeBoundingSphere();
    out.add(mesh);
  }
  return out;
}

/** The funnel: from the ground up into the cloud, bent, and turning fast. */
function twister(grow) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 56, 90, true).translate(0, 0.5, 0);
  const shape = `float bend(float h){return h*h*.9;}
    vec3 funnel(float h,float a){float r=mix(.026,.045,uGrow)+.055*uGrow*smoothstep(0.,.5,h)+.30*pow(h,3.2);r*=1.+.10*sin(h*17.-uTime*3.+a)+.05*sin(h*31.-uTime*6.+a*2.);
      vec2 o=vec2(sin(h*3.1-uTime*.5)*.085+.10*bend(h),cos(h*2.6-uTime*.41)*.075)*smoothstep(0.,.3,h);return vec3(cos(a)*r+o.x,h,sin(a)*r+o.y);}`;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...air, ...heat, uGrow: grow },
    vertexShader: `uniform float uTime,uGrow;${shape}varying vec3 w,n;varying float h,a;void main(){h=position.y;a=atan(position.z,position.x);vec3 p=funnel(h,a);n=normalize(vec3(position.x,-.25,position.z));w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform float uFlash,uGrow;varying vec3 w,n;varying float h,a;void main(){vec3 e=normalize(cameraPosition-w);vec3 m=normalize(n);float f=abs(dot(m,e));
      float t=uTime*3.4-h*9.;vec2 q=mat2(cos(t),sin(t),-sin(t),cos(t))*normalize(vec2(m.x,m.z));float k=fbm2(q*2.6+vec2(h*9.,-h*7.)),k2=fbm2(q*5.+vec2(h*19.-uTime,3.+h*11.));
      float l=clamp(dot(m,uSun)*.55+.5,0.,1.);vec3 c=mix(vec3(.085,.095,.10),vec3(.50,.45,.38),l*(.45+.8*k));c=mix(c,vec3(.34,.24,.14),smoothstep(.28,.0,h)*.75);c*=.7+.55*k2;
      c+=vec3(1.,.62,.25)*pow(max(0.,dot(-e,uSun)),4.)*.4*(1.-f);c+=vec3(.55,.6,.8)*uFlash*(.3+.5*k);
      float al=smoothstep(.02,.45,f+(k-.5)*.35)*smoothstep(1.,.80,h)*(.80+.3*k)*smoothstep(0.,.25,uGrow);gl_FragColor=vec4(inAir(c,w),clamp(al,0.,1.));}`,
  });
  return drawn(g, m, 3.4);
}

/** Whatever the funnel has picked up goes round and round it. geo has a tint. */
function orbit(geo, count, { size, near, far, high, seed, dust = false, grow }) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'tint']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
  if (geo.index) g.setIndex(geo.index);
  seeds(g, count, 4, seed);
  const path = `float R=mix(${near.toFixed(3)},${far.toFixed(3)},seed.x)*(.35+.65*uGrow);float spin=uTime*(1.9-1.1*seed.x)+seed.y*6.2831853;float rise=fract(uTime*(.03+.07*seed.z)+seed.w);float y=rise*${high.toFixed(3)}*(.3+.7*seed.z);
    vec3 o=vec3(cos(spin)*R*(1.+rise*.7),y,sin(spin)*R*(1.+rise*.7));float live=smoothstep(0.,.08,rise)*smoothstep(1.,.85,rise)*smoothstep(.15,.6,uGrow);`;
  return drawn(g, new THREE.ShaderMaterial(dust ? {
    transparent: true, depthWrite: false, uniforms: { ...air, uGrow: grow },
    vertexShader: `attribute vec4 seed;uniform float uTime,uGrow;varying vec2 q;varying float a,s1;varying vec3 w;void main(){${path}q=position.xy;s1=seed.w;a=live*(1.-rise*.6);w=(modelMatrix*vec4(o,1.)).xyz;vec4 V=viewMatrix*vec4(w,1.);float s=length(modelMatrix[0].xyz)*${size.toFixed(4)}*(.6+1.5*rise);float r=seed.y*9.+uTime*.8;V.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*q*s;gl_Position=projectionMatrix*V;}`,
    fragmentShader: `${AIR}varying vec2 q;varying float a,s1;varying vec3 w;void main(){float d=length(q);float n=fbm2(q*1.9+s1*20.);float al=a*.55*smoothstep(1.,.15,d)*smoothstep(.2,.62,n+.35*(1.-d));gl_FragColor=vec4(inAir(mix(vec3(.23,.16,.10),vec3(.62,.46,.29),n*.8+.25*q.y),w),al);}`,
  } : {
    uniforms: { ...air, uGrow: grow },
    vertexShader: `attribute vec4 seed,tint;uniform float uTime,uGrow;varying vec3 w,n,c;mat3 rot(vec3 u,float a){float s=sin(a),c=cos(a),k=1.-c;return mat3(c+u.x*u.x*k,u.x*u.y*k+u.z*s,u.x*u.z*k-u.y*s,u.y*u.x*k-u.z*s,c+u.y*u.y*k,u.y*u.z*k+u.x*s,u.z*u.x*k+u.y*s,u.z*u.y*k-u.x*s,c+u.z*u.z*k);}
      void main(){${path}mat3 T=rot(normalize(seed.xyz-.5+.01),uTime*(1.5+4.*seed.w)+seed.x*30.);n=T*normal;c=tint.rgb;w=(modelMatrix*vec4(o,1.)).xyz+T*position*${size.toFixed(1)}*(.6+.8*seed.y)*live;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}varying vec3 w,n,c;void main(){gl_FragColor=vec4(inAir(c*(.42+.65*max(0.,dot(normalize(n),uSun))),w),1.);}`,
  }), dust ? 3.6 : 0);
}

const one = (soup, material) => {
  const g = new THREE.Group();
  soup.build(material, g);
  return g.children[0].geometry;
};
const [RED, CREAM, TIN, WOOD, DARK] = ['#8f2c22', '#efe8d8', '#aeb4b6', '#7a5c40', '#2c2f33'];

function cow(G) {
  const ball = new THREE.SphereGeometry(1, 12, 9);
  const s = new Soup(1e9);
  const hide = (x, y, z) => (Math.sin(x * 5 + 1) * Math.sin(y * 4) + Math.sin(z * 6) > 0.35 ? '#2a211c' : '#efe9df');
  s.add(ball, v(0, 0.98, 0), { scale: [0.36, 0.40, 0.78], colour: hide });
  s.add(ball, v(0, 1.22, -0.86), { scale: [0.17, 0.19, 0.31], colour: hide });
  s.add(ball, v(0, 1.13, -1.1), { scale: [0.11, 0.10, 0.10], colour: '#d9a79a' });
  for (const x of [-0.2, 0.2]) for (const z of [-0.5, 0.5]) s.add(G.unit, v(x, 0, z), { scale: [0.11, 0.8, 0.12], colour: '#efe9df' });
  for (const x of [-1, 1]) s.add(G.unit, v(x * 0.2, 1.33, -0.75), { scale: [0.17, 0.06, 0.08], colour: '#2a211c' });
  s.add(G.unit, v(0, 0.55, 0.78), { scale: [0.04, 0.6, 0.04], colour: '#2a211c' });
  return one(s);
}

/** A storm chaser's truck, a unit about a metre: lights on the bar, dishes on the roof. */
function truck(G, paint, material) {
  const s = new Soup(1e9);
  s.add(G.unit, v(0, 0.55, 0), { scale: [1.9, 0.62, 4.9], colour: paint });
  s.add(G.unit, v(0, 1.15, -0.35), { scale: [1.75, 0.68, 2], colour: '#141a20' });
  s.add(G.unit, v(0, 1.8, -0.35), { scale: [1.7, 0.09, 1.95], colour: paint });
  s.add(G.unit, v(0, 1.17, 1.6), { scale: [1.9, 0.3, 1.6], colour: paint });
  for (const x of [-0.9, 0.9]) for (const z of [-1.55, 1.5]) s.add(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 14).rotateZ(Math.PI / 2), v(x, 0.44, z), { colour: '#101214' });
  for (const x of [-0.65, 0.65]) {
    s.add(G.unit, v(x, 0.85, -2.46), { scale: [0.36, 0.2, 0.06], colour: '#fff3d0', kind: 1 });
    s.add(G.unit, v(x, 0.88, 2.46), { scale: [0.3, 0.18, 0.06], colour: '#ff3a24', kind: 1 });
  }
  for (let i = -2; i <= 2; i++) s.add(G.unit, v(i * 0.32, 1.9, -1.1), { scale: [0.22, 0.14, 0.1], colour: '#ffd070', kind: 1 });
  s.add(G.dome, v(0.3, 1.9, 0.2), { scale: 0.38, colour: '#ffffff' });
  s.add(G.unit, v(-0.6, 1.9, 0.4), { scale: [0.05, 1.3, 0.05], colour: DARK });
  return one(s, material);
}

export const storm = {
  name: 'Storm Plains',
  sunAt: elevated(-62, 17), sunColour: '#ffd08a', sunLight: 4.4, hemi: ['#8fa4b4', '#8a6a35', 0.75], environment: 0.65,
  near: '#e8b878', far: '#6f7d80', mist: '#8a8468', dens: 0.0000135, floor: [-9000, 100, 0],
  tone: THREE.ACESFilmicToneMapping, exposure: 1.05,
  ramp: { keel: '#777777', face2: '#cccccc' }, gate: '#ffd070', theme: 'saltwind',
  streaks: ['#e8f0f4'], handEnv: 1, handLight: 1,
  specks: { count: 330, size: 3.2, colour: '#d4e2ea', wind: [900, -2600, 620], long: 13, alpha: 0.5 },
  horizon: [
    { far: 30000, high: 2300, up: -2600, kind: 'hills', size: 1.3, colour: '#6a5a34', haze: 0.35 },
    { far: 90000, high: 7500, up: -4200, kind: 'hills', size: 0.9, colour: '#4a5250', haze: 0.55 },
  ],
  load: ({ renderer }) => load(['cliff', 'grass', 'concrete'], null, renderer),
  skyMaterial: () => stormSky(false),
  envMaterial: () => stormSky(true),
  rampMaterial: (kit) => rampMaterial(kit, 'concrete', { face: '#eceae4', gain: 1.8, edge: '#d8402c', stripe: '#f2b233', scale: 900, slab: 640, colour: 0.25, rough: 0.42, shade: 2.6 }),
  stoneMaterial: (kit) => stoneMaterial(kit, 'concrete', { scale: 700, gain: 2.3, colour: 0.2 }),
  build(kit) {
    const { way, group, ticks, view } = kit;
    const r = dice(91);
    const land = terrain(way, { seed: 14, low: -1750, wide: 2600, steep: 0.62, crest: 500, rough: 750, fine: 26, close: 9500, reach: 30000, material: fields(kit) });
    group.add(land.group);
    const ground = (p) => land.height(p.x, p.z);
    const soup = new Soup();
    const G = shapes();
    const material = stoneMaterial(kit, 'concrete', { scale: 700, gain: 2.3, colour: 0.2 });
    legs(kit, land.height, (p, h, turn) => {
      soup.add(G.unit, p, { turn, scale: [130, h, 220], colour: '#c9c4b8' });
      soup.add(G.unit, p.clone().add(v(0, h - 100, 0)), { turn, scale: [520, 100, 260], colour: '#c9c4b8' });
    });
    const level = (p, w) => Math.max(...[[w, w], [-w, w], [w, -w], [-w, -w]].map(([x, z]) => Math.abs(land.height(p.x + x, p.z + z) - ground(p))));
    const seat = (s, radius, high, room = 700, flat = 150) => {
      const y = ground(s.p);
      return way.clear(s.p, radius, y - 200, y + high, room) && level(s.p, radius * 0.7) < flat ? v(s.p.x, y, s.p.z) : null;
    };
    const roofShape = new THREE.Shape();
    [[-0.56, 0.5], [-0.42, 0.82], [0, 1.08], [0.42, 0.82], [0.56, 0.5]].forEach(([x, y], i) => (i ? roofShape.lineTo(x, y) : roofShape.moveTo(x, y)));
    const gambrel = new THREE.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    const barn = (p, w, turn, put = soup) => {
      const f = v(Math.sin(turn), 0, Math.cos(turn));
      put.add(G.unit, p.clone().add(v(0, -120, 0)), { turn, scale: [w, w * 0.52 + 120, w * 1.5], colour: RED });
      put.add(gambrel, p, { turn, scale: [w, w * 0.98, w * 1.58], colour: TIN });
      put.add(gambrel, p, { turn, scale: [w * 0.9, w * 0.93, w * 1.51], colour: RED });
      for (const s of [-1, 1]) {
        const q = p.clone().addScaledVector(f, s * w * 0.757);
        put.add(G.unit, q, { turn, scale: [w * 0.42, w * 0.42, 14], colour: CREAM });
        put.add(G.unit, q.clone().add(v(0, 12, 0)), { turn, scale: [w * 0.37, w * 0.37, 20], colour: '#6f2019' });
        for (const k of [-1, 1]) put.add(G.unit, q.clone().add(v(0, w * 0.19, 0)).addScaledVector(v(f.z, 0, -f.x), 0), { turn, tip: [0, k * 0.78], scale: [12, w * 0.24, 24], colour: CREAM });
        put.add(G.unit, q.clone().add(v(0, w * 0.6, 0)), { turn, scale: [w * 0.16, w * 0.18, 18], colour: CREAM });
      }
    };
    const silo = (p, w, h) => {
      soup.add(G.round, p.clone().add(v(0, -120, 0)), { scale: [w, h + 120, w], colour: TIN });
      for (let k = 1; k < 6; k++) soup.add(G.round, p.clone().add(v(0, (h * k) / 6, 0)), { scale: [w * 1.03, 14, w * 1.03], colour: '#8a9092' });
      soup.add(G.dome, p.clone().add(v(0, h, 0)), { scale: [w, w * 0.6, w], colour: '#c4cacc' });
    };
    const house = (p, w, turn) => {
      soup.add(G.unit, p.clone().add(v(0, -120, 0)), { turn, scale: [w, w * 0.55 + 120, w * 0.8], colour: CREAM });
      soup.add(new THREE.CylinderGeometry(0.001, 0.74, 0.5, 4).rotateY(Math.PI / 4).translate(0, 0.25, 0), p.clone().add(v(0, w * 0.55, 0)), { turn, scale: [w, w * 0.8, w * 0.85], colour: '#4a4f55' });
      for (const x of [-0.28, 0, 0.28]) for (const s of [-1, 1]) soup.add(G.unit, p.clone().add(v(Math.cos(turn) * x * w, w * 0.2, -Math.sin(turn) * x * w)), { turn, scale: [w * 0.1, w * 0.17, w * 0.81 * Math.abs(s)], colour: '#ffd98a', kind: 1 });
    };
    const spins = [];
    const blade = new THREE.BufferGeometry().copy(new THREE.CylinderGeometry(0.012, 0.045, 1, 6).scale(1, 1, 0.35).translate(0, 0.5, 0));
    const pump = (p, h) => {
      for (let k = 0; k < 4; k++) soup.add(G.unit, p.clone().add(v([-1, 1, 1, -1][k] * h * 0.11, -60, [-1, -1, 1, 1][k] * h * 0.11)), { tip: [[1, 1, -1, -1][k] * 0.1, [-1, 1, 1, -1][k] * 0.1], scale: [16, h + 60, 16], colour: WOOD });
      for (let k = 1; k < 5; k++) soup.add(G.unit, p.clone().add(v(0, (h * k) / 5, 0)), { turn: 0, scale: [h * 0.22 * (1 - k * 0.19) + 16, 12, h * 0.22 * (1 - k * 0.19) + 16], colour: WOOD });
      spins.push({ p: p.clone().add(v(0, h, 0)), s: h * 0.24, fan: true, rate: 7 });
    };
    // Farms, near enough to read and far enough to miss.
    const taken = [];
    const free = (p, R) => taken.every((q) => Math.hypot(q[0].x - p.x, q[0].z - p.z) > R + q[1]);
    const herd = [];
    const people = [];
    for (let i = 0; i < way.length / 900; i++) {
      const s = way.beside(i * 900, (r() < 0.5 ? -1 : 1) * mix(1700, 9500, r() ** 1.3));
      const p = seat(s, 1200, 1900, 500, 420);
      if (!p || !free(p, 1700)) continue;
      taken.push([p, 1700]);
      const turn = r() * TAU;
      const at = (x, z) => { const q = p.clone().add(v(Math.cos(turn) * x + Math.sin(turn) * z, 0, -Math.sin(turn) * x + Math.cos(turn) * z)); return q.setY(ground(q)); };
      barn(at(0, 0), mix(520, 700, r()), turn);
      silo(at(650, 150), 150, mix(800, 1250, r()));
      if (r() < 0.6) silo(at(960, 180), 130, mix(600, 950, r()));
      house(at(-900, 250), 420, turn + 0.2);
      pump(at(-450, -650), mix(900, 1300, r()));
      for (let k = 0; k < 7; k++) soup.add(new THREE.CylinderGeometry(75, 75, 130, 14).rotateZ(Math.PI / 2).translate(0, 70, 0), at(mix(-300, 1100, r()), mix(-1100, -650, r())), { turn: r() * 3, colour: '#d9b25a' });
      for (let k = 0; k < 9; k++) herd.push({ p: at(mix(-1300, -300, r()), mix(650, 1500, r())), turn: r() * TAU });
      for (let k = 0; k < 4; k++) people.push({ p: at(-700 + k * 60, -80 - r() * 90), yaw: r() * TAU });
    }
    // Poles and wires that go along with the course.
    for (const side of [-1, 1]) {
      let last = null;
      for (let d = 800; d < way.length; d += 1150) {
        const s = way.beside(d, side * (side > 0 ? 1950 : 2700));
        const y = ground(s.p);
        const p = v(s.p.x, y, s.p.z);
        if (!way.clear(p, 60, y, y + 1250, 640)) { last = null; continue; }
        soup.add(G.unit, p.clone().add(v(0, -60, 0)), { turn: s.yaw, tip: [0, (r() - 0.5) * 0.06], scale: [34, 1200, 34], colour: WOOD });
        for (const h of [1080, 930]) soup.add(G.unit, p.clone().add(v(0, h, 0)), { turn: s.yaw, scale: [380, 24, 24], colour: WOOD });
        const now = [-170, 0, 170].map((x) => p.clone().addScaledVector(s.right, x).add(v(0, 1110, 0)));
        if (last) now.forEach((b, k) => {
          let a = last[k];
          for (let j = 1; j <= 5; j++) {
            const q = last[k].clone().lerp(b, j / 5).add(v(0, -Math.sin((j / 5) * Math.PI) * 130, 0));
            const e = q.clone().sub(a);
            soup.add(G.unit, a, { turn: Math.atan2(e.x, e.z), tip: [Math.PI / 2 - Math.asin(e.y / e.length()), 0], scale: [6, e.length(), 6], colour: '#1c1e20' });
            a = q;
          }
        });
        last = now;
      }
    }
    // Wind turbines, tall as towers, all facing the storm.
    for (let i = 0; i < way.length / 5200; i++) {
      const s = way.beside(i * 5200 + r() * 3000, (r() < 0.5 ? -1 : 1) * mix(3600, 12000, r()));
      const h = mix(4200, 6000, r());
      const y = ground(s.p);
      if (!way.clear(s.p, h * 0.62, y, y + h * 1.65, 600) || !free(s.p, 900)) continue;
      taken.push([s.p, 900]);
      const p = v(s.p.x, y - 100, s.p.z);
      soup.add(new THREE.CylinderGeometry(0.013, 0.026, 1, 18, 1, true).translate(0, 0.5, 0), p, { scale: h, colour: '#f1f3f2' });
      const [turn] = [0.7];
      soup.add(G.unit, p.clone().add(v(0, h * 0.99, 0)), { turn, scale: [h * 0.034, h * 0.036, h * 0.11], colour: '#f1f3f2' });
      soup.add(new THREE.SphereGeometry(1, 8, 6), p.clone().add(v(0, h * 1.035, 0)), { scale: h * 0.006, colour: '#ff3a2a', kind: 1 });
      spins.push({ p: p.clone().add(v(Math.sin(turn) * h * 0.066, h * 1.005, Math.cos(turn) * h * 0.066)), s: h * 0.52, rate: 1.9 + r() * 0.5, turn });
    }
    soup.build(material, group);
    const three = new Soup(1e9);
    for (let k = 0; k < 3; k++) three.add(blade, v(0, 0, 0), { tip: [0, (k * TAU) / 3], colour: '#f4f5f3' });
    three.add(new THREE.SphereGeometry(1, 12, 8), v(0, 0, 0), { scale: 0.045, colour: '#f4f5f3' });
    const fan = new Soup(1e9);
    for (let k = 0; k < 14; k++) fan.add(G.unit, v(0, 0, 0), { tip: [0, (k * TAU) / 14], scale: [0.13, 1, 0.02], colour: k % 7 ? TIN : RED });
    const [rotor, wheel] = [one(three, material), one(fan, material)];
    for (const s of spins) {
      const m = new THREE.Mesh(s.fan ? wheel : rotor, material);
      m.position.copy(s.p);
      m.scale.setScalar(s.s);
      m.castShadow = true;
      group.add(m);
      ticks.push((t) => m.rotation.set(0, s.turn ?? 0.7, -t * s.rate - s.p.x, 'YXZ'));
    }
    const beast = cow(G);
    // One herd per stretch of land, so that only cows near enough to be seen are drawn.
    const herds = new Map();
    for (const c of herd) {
      const id = `${Math.floor(c.p.x / 9000)},${Math.floor(c.p.z / 9000)}`;
      if (!herds.has(id)) herds.set(id, []);
      herds.get(id).push(c);
    }
    for (const list of herds.values()) {
      const cows = new THREE.InstancedMesh(beast, material, list.length);
      list.forEach((c, i) => cows.setMatrixAt(i, new THREE.Matrix4().compose(c.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), c.turn), v(95, 95, 95))));
      cows.castShadow = true;
      cows.computeBoundingSphere();
      group.add(cows);
      const { x, z } = cows.boundingSphere.center;
      ticks.push((t, dt, y, pos) => { cows.visible = Math.hypot(x - pos[0], z - pos[2]) < 26000 + cows.boundingSphere.radius; });
    }
    group.add(wheat(way, land.height, Math.round(15000 * Math.min(way.size, 5))));

    // The chasers race along beside the course with their lights on.
    const cars = ['#e8b62c', '#d8dde0', '#b8321f', '#2b5f8a', '#d8dde0'].map((c, i) => {
      const m = new THREE.Group();
      const body = new THREE.Mesh(truck(G, c, material), material);
      body.castShadow = true;
      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 17, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0.9, -11), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float h;varying vec3 n,e;void main(){h=clamp((-position.z-2.5)/17.,0.,1.);vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
        fragmentShader: 'varying float h;varying vec3 n,e;void main(){gl_FragColor=vec4(vec3(1.,.93,.75)*pow(abs(dot(normalize(n),normalize(e))),1.5)*pow(1.-h,2.)*.6,1.);}',
      }));
      beam.renderOrder = 5;
      m.add(body, beam);
      m.scale.setScalar(98);
      group.add(m);
      let far = null;
      // The road is worked out once, a stretch at a time.
      const EACH = 110;
      const road = new Float32Array(Math.ceil(way.length / EACH) + 2).fill(NaN);
      const beside = (d) => way.beside(d, 1500 + Math.sin(d / 5200 + i) * 160 + (i % 2) * 330).p;
      const high = (k) => {
        if (Number.isNaN(road[k])) {
          const p = beside(Math.min(k * EACH, way.length));
          road[k] = land.height(p.x, p.z);
        }
        return road[k];
      };
      const spot = (want) => {
        const d = clamp(want, 0, way.length);
        const k = Math.floor(d / EACH);
        return beside(d).setY(mix(high(k), high(k + 1), d / EACH - k));
      };
      ticks.push((t, dt, y, pos, at) => {
        const want = at + 2600 + i * 1500 + Math.sin(t * 0.3 + i * 2) * 900;
        far = far === null || Math.abs(want - far) > 14000 ? want : far + (want - far) * (1 - Math.exp(-dt * 0.9));
        const [a, b] = [spot(far - 220), spot(far + 220)];
        m.visible = far < way.length - 300 && Math.abs(b.y - a.y) < 420;
        m.position.copy(a).lerp(b, 0.5).add(v(0, 6 + Math.abs(Math.sin(t * 9 + i)) * 7, 0));
        const d = b.sub(a);
        m.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), Math.sin(t * 5 + i) * 0.02, 'YXZ');
      });
      return m;
    });
    // Others have pulled over to look.
    for (const s of besides(way, { every: 5200, off: [1250, 1750], radius: 330, low: -2600, high: 200, room: 420, seed: 5 })) {
      const p = seat(s, 320, 300, 350, 260);
      if (!p) continue;
      const m = new THREE.Mesh(cars[Math.floor(s.r * 5)].children[0].geometry, material);
      m.position.copy(p);
      m.scale.setScalar(98);
      m.rotation.y = s.yaw + 0.8;
      m.castShadow = true;
      group.add(m);
      for (let k = 0; k < 6; k++) { const q = p.clone().addScaledVector(s.ahead, 260 + r() * 120).addScaledVector(s.right, (k - 2.5) * 80); people.push({ p: q.setY(ground(q)), yaw: s.yaw + Math.PI + (r() - 0.5) }); }
    }
    group.add(crowd(people, { size: 118, coats: ['#e8b62c', '#c8402c', '#dfe6ea', '#3a6f9a'], lit: 0.05 }));

    // The twister: far off at first, then down across the course and right past the rider.
    const grow = { value: 0.2 };
    const big = new THREE.Group();
    const planks = new Soup(1e9);
    planks.add(G.unit, v(0, 0, 0), { scale: [0.22, 1.7, 0.05], colour: '#6b4a34' });
    const sheet = new Soup(1e9);
    sheet.add(G.unit, v(0, 0, 0), { scale: [1.2, 1.5, 0.04], colour: '#9aa2a6' });
    const bale = new Soup(1e9);
    bale.add(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 12), v(0, 0, 0), { colour: '#d9b25a' });
    const van = truck(G, '#d8dde0', material);
    big.add(twister(grow),
      orbit(quad(), 130, { size: 0.085, near: 0.05, far: 0.24, high: 0.20, seed: 3, dust: true, grow }),
      orbit(one(planks), 150, { size: 120, near: 0.07, far: 0.26, high: 0.75, seed: 11, grow }),
      orbit(one(sheet), 60, { size: 150, near: 0.07, far: 0.25, high: 0.7, seed: 13, grow }),
      orbit(one(bale), 16, { size: 110, near: 0.08, far: 0.2, high: 0.4, seed: 17, grow }),
      orbit(beast, 7, { size: 120, near: 0.1, far: 0.22, high: 0.45, seed: 19, grow }),
      orbit(van, 3, { size: 100, near: 0.1, far: 0.2, high: 0.35, seed: 29, grow }));
    big.scale.setScalar(TOP);
    group.add(big);
    let at0 = null;
    const home = v(0, 0, 0);
    ticks.push((t, dt, y, pos, at) => {
      const u = (at / way.length) * Math.max(1, Math.round(way.size / 4)) % 1; // marathons meet it more than once
      const near = smooth(0.34, 0.56, u) * (1 - smooth(0.86, 0.98, u));
      const side = mix(5200, -4600, smooth(0.46, 0.76, u)) + Math.sin(t * 0.33) * 700;
      const ahead = mix(26000, mix(12500, 7000, smooth(0.64, 0.8, u)), near);
      const d = at + ahead;
      const s = way.at(Math.min(d, way.length));
      const want = s.p.addScaledVector(s.ahead, Math.max(0, d - way.length)).addScaledVector(s.right, side);
      // It never touches a rider.
      const [x, z] = [want.x - pos[0], want.z - pos[2]];
      const l = Math.hypot(x, z) || 1;
      if (l < 4000) { want.x = pos[0] + (x / l) * 4000; want.z = pos[2] + (z / l) * 4000; }
      if (!at0 || home.distanceTo(want) > 45000) home.copy(at0 = want);
      home.lerp(want, 1 - Math.exp(-dt * 0.55));
      home.y = land.height(home.x, home.z);
      // Where the ground falls away, as low as the course is there.
      home.y = clamp(home.y, y - 6500, y + 500);
      big.position.copy(home);
      eye.uTw.value.copy(home);
      grow.value += (mix(0.42, 1, near) - grow.value) * (1 - Math.exp(-dt * 0.8));
    });
    // Barns in its way are torn apart, board by board.
    const boards = new Soup(1e9);
    boards.add(G.unit, v(0, 0, 0), { colour: RED });
    const board = one(boards);
    const m4 = new THREE.Matrix4();
    for (const s of besides(way, { every: 9000, from: way.length * 0.5, off: [1700, 2600], radius: 500, low: -2600, high: 300, room: 520, seed: 77 }).filter((q) => q.d < way.length * 0.86)) {
      const p = seat(s, 480, 900, 480, 420);
      if (!p) continue;
      const w = 560;
      const parts = [];
      for (let k = 0; k < 120; k++) {
        const wall = k % 4;
        const j = (Math.floor(k / 4) + 0.5) / 30 - 0.5;
        const roof = k % 8 > 5;
        const q = roof ? v(((k % 2) - 0.5) * w * 0.55, w * 0.68, j * w * 1.5) : wall < 2 ? v((wall - 0.5) * w, 0, j * w * 1.5) : v(j * w, 0, (wall - 2.5) * w * 1.5);
        parts.push({ q, size: roof ? v(w * 0.68, 14, w * 0.11) : wall < 2 ? v(14, w * 0.55, w * 0.055) : v(w * 0.04, w * (0.55 + 0.4 * (0.5 - Math.abs(j))), 14), lean: roof ? (k % 2 ? -0.75 : 0.75) : 0, a: r() * TAU, b: r(), c: r() });
      }
      const mesh = new THREE.InstancedMesh(board, material, parts.length);
      mesh.position.copy(p);
      mesh.rotation.y = s.yaw;
      mesh.userData.free = mesh.userData.whole = true;
      mesh.castShadow = true;
      group.add(mesh);
      const [e, q4] = [new THREE.Euler(), new THREE.Quaternion()];
      const lay = (T) => parts.forEach((b, k) => {
        const f = Math.max(0, T - b.b * 1.1);
        const go = f * f * 160 + f * 260;
        const turn = b.a + f * 1.5;
        q4.setFromEuler(e.set(f * (2 + 5 * b.c), f * 3 * b.b, b.lean + f * 2));
        mesh.setMatrixAt(k, m4.compose(v(b.q.x + Math.cos(turn) * go * 0.45 + s.side * go * 1.1, b.q.y + f * f * (120 + 260 * b.c), b.q.z + Math.sin(turn) * go * 0.7), q4, b.size));
      });
      lay(0);
      mesh.computeBoundingSphere();
      let T = 0;
      ticks.push((t, dt, y, pos, at) => {
        const gone = s.d - at;
        if (gone > 9000) { if (T) { T = 0; lay(0); mesh.instanceMatrix.needsUpdate = true; mesh.visible = mesh.frustumCulled = true; } return; }
        if (T > 9 || gone < -9000) { mesh.visible = T < 9 && mesh.visible; return; }
        if (gone < 5600) { T += dt; lay(T); mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; }
      });
    }
    // Lightning, and the light that goes as the storm comes over.
    const fork = bolts(v(0, 0, 0), 15000);
    group.add(fork.mesh);
    let next = 1.2;
    const [sun, hemi] = [view.sun.intensity, view.hemi.intensity];
    let gloom = 0;
    ticks.push((t, dt, y, pos, at) => {
      heat.uFlash.value *= Math.exp(-dt * 8);
      const u = at / way.length;
      gloom += (smooth(0.35, 0.6, u) * (1 - smooth(0.88, 1, u)) - gloom) * (1 - Math.exp(-dt));
      if (t > next) {
        next = t + (r() < 0.4 ? 0.13 : mix(5, 1.6, gloom) * (0.5 + r()));
        if (!view.calm) heat.uFlash.value = 0.6 + r() * 0.6;
        fork.on.value = Math.floor(r() * 7);
        const s = way.at(at);
        const a = s.yaw + (r() - 0.5) * 1.5;
        fork.mesh.position.set(pos[0] - Math.sin(a) * 24000, y - 4500, pos[2] - Math.cos(a) * 24000);
      }
      view.sun.intensity = sun * (1 - 0.5 * gloom);
      view.hemi.intensity = hemi * (1 + 1.6 * heat.uFlash.value);
    });
    group.add(birds(Array.from({ length: Math.round(46 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 6000, 200 + r() * 1500); return { p: s.p, r: 300 + r() * 900 }; }), '#14181a', 46));
    group.add(specks({ count: 150, size: 7, colour: '#d8b060', wind: [1300, 60, 900], alpha: 0.8 }));
    return land;
  },
};
