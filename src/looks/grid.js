// Worlds of nothing but lines: Blueprint, the five Prisms and Afterglow. The idea of one
// colour and one thought at a time in the dark comes from surf_kitsune by Arblarg.
// Almost everything here is a box that knows its own size, so its edges and its grid
// can be drawn crisp from any distance, and thousands of them cost one draw.
import * as THREE from 'three';
import { AIR, RAMP_HEAD, Soup, air, clamp, dice, dress, mix, painted, rgb, v } from './kit.js';
import { inCells } from './scenery.js';
import { levelOf } from '../levels.js';
import { rims } from './rims.js';

const TAU = Math.PI * 2;
const UP = v(0, 1, 0);
const own = new THREE.Quaternion();

// --- One colour for each part of the course ------------------------------------------

/** The colour of a piece, by the part of the map it is in. On other levels the colours go by from start to finish. */
export function hues(map, colours, halves = false) {
  const acts = levelOf(map.id)?.acts;
  const list = colours.map((c) => (Array.isArray(c) ? c.map(rgb) : rgb(c)));
  const count = map.pieces.length;
  return (piece) => {
    const step = map.pieces[piece]?.step ?? 0;
    const k = acts ? acts.findLastIndex((a) => a.from <= step) : Math.floor((piece / count) * list.length);
    const own = list[clamp(k, 0, 99) % list.length];
    if (!Array.isArray(own)) return own;
    if (!halves || !acts) return own[step % own.length]; // its colours take turns, ramp by ramp
    const from = acts[k].from;
    const to = acts[k + 1]?.from ?? map.steps.at(-1) + 1;
    return own[step - from < (to - from) / 2 ? 0 : 1]; // one for each half of the part
  };
}

/** The same by how far along. */
export function hueAlong({ map }, colours, halves) {
  const hue = hues(map, colours, halves);
  const { path } = map;
  return (d) => {
    let [i, top] = [0, path.length - 1];
    while (i < top) {
      const mid = (i + top) >> 1;
      if (path[mid].at < d) i = mid + 1;
      else top = mid;
    }
    return hue(path[i].piece);
  };
}

// --- Surfaces ----------------------------------------------------------------------------

/** Ramps: glass with a grid, edges that shine, and a light that runs along them. */
/** more: GLSL for the sides, which has their colour c, their hue H, the square q2 it is in and how far off that is. */
export function gridRamps(look) {
  const c = (x) => ({ value: rgb(x) });
  return dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: look.more ? `gridramp-${look.name}` : 'gridramp',
    vertex: 'attribute float part;attribute vec3 hue;varying vec2 vR;varying float vP;varying vec3 vH;',
    move: 'vR=uv;vP=part;vH=hue;',
    head: `${RAMP_HEAD}varying vec3 vH;uniform vec3 kF,kF2,kB;uniform float kFill,kGrid,kEdge,kKeel;`,
    uniforms: { kF: c(look.face), kF2: c(look.face2), kB: c(look.boost), kFill: { value: look.fill }, kGrid: { value: look.grid }, kEdge: { value: look.edge }, kKeel: { value: look.keel ?? 0.012 } },
    body: `
      float hop=step(15.,vP),q=vP-20.*hop,boost=step(5.,q);q-=10.*boost;
      vec3 H=pow(vH,vec3(2.2)),B=pow(kB,vec3(2.2)),c;
      float run=fract(vR.x/5200.-uTime*.42);run=exp(-(1.-run)*9.);
      if(q>1.5)c=pow(kF,vec3(2.2))*.6+H*kKeel;
      else if(q>.5)c=H*kEdge*(.8+.35*uBeat);
      else{
        c=mix(pow(kF,vec3(2.2)),pow(kF2,vec3(2.2)),vR.y)+H*kFill*(.35+.9*vR.y*vR.y);
        float rows=hop>.5?2.:4.,w=hop>.5?170.:256.;
        // No line gets fatter than a couple of pixels when the eye is close to it.
        vec2 t=min(vec2(3.5,3.),1.5*vec2(fwidth(vR.x),fwidth(vR.y)*rows*220.));
        float g=max(lineAt((fract(vR.x/w+.5)-.5)*w,t.x),lineAt((fract(vR.y*rows+.5)-.5)*220.,t.y));
        // Far away the lines are thinner than a pixel: their light stays, spread out.
        float px=fwidth(vR.x)/w;g=mix(g,.10,smoothstep(.15,.6,px));
        c+=H*kGrid*g;
        ${look.more ? `vec2 q2=floor(vec2(vR.x/w+.5,vR.y*rows+.5));float off=smoothstep(.15,.6,px);${look.more}` : ''}
        float e=min(vR.y,1.-vR.y),p=fwidth(vR.y);
        float rail=1.-smoothstep(.026,.026+p,e);
        c+=H*(.30*exp(-e*22.)+.55*run*exp(-e*9.));
        if(boost>.5){
          float z=fract((vR.x-uTime*900.)/420.-abs(vR.y-.5)*.9),pz=fwidth(vR.x/420.)+.01;
          float ch=smoothstep(0.,pz,z)*smoothstep(.42+pz,.42,z)*smoothstep(.06,.12,vR.y)*smoothstep(.94,.88,vR.y);
          c+=B*mix(ch,.42,smoothstep(.3,.8,pz))*.8;
        }
        rail=max(rail,uLine*(1.-smoothstep(.016,.016+p,abs(vR.y-.5)))*step(fract(vR.x/480.),.72));
        c=mix(c,H*kEdge*(.85+.3*uBeat+.6*run),rail);
      }
      light+=c;diffuseColor.rgb=vec3(0.);`,
  });
}

/** The ledge, the posts and the gate: the same grid, laid through space. */
export const gridStone = (face, hue) => dress(new THREE.MeshLambertMaterial(), {
  key: 'gridstone',
  head: `${RAMP_HEAD}uniform vec3 kF,kH;`,
  uniforms: { kF: { value: rgb(face) }, kH: { value: rgb(hue) } },
  body: `vec3 a=abs(vWN);vec2 s=a.y>.6?vW.xz:a.x>a.z?vW.zy:vW.xy;s=(fract(s/128.+.5)-.5)*128.;
    float g=max(lineAt(s.x,3.),lineAt(s.y,3.));light+=pow(kF,vec3(2.2))+pow(kH,vec3(2.2))*(.03+.5*g);diffuseColor.rgb=vec3(0.);`,
});

/**
 * Boxes. Each: { p, size, hue, turn, tip, spin, arm, face, cell, fill, at }. spin turns it for
 * ever, arm is how far out it goes round with that ([x, z]),
 * face, that it goes round standing up, from that angle, cell is how wide its grid is (0 for none), fill how much of its colour the
 * faces have, and at, how far along the course it stands, lets a light go by. more: GLSL that may
 * change the colour c of a point, u being where on its face that is, and tools: what it calls.
 */
export function blocks(list, { face, edge = 15, sunny = 0.5, wave = 0.8, base = 0.55, grid = 0.22, tools = '', more: extra = '' }) {
  const n = list.length;
  const [dim, hue, more, arm] = [3, 3, 4, 2].map((k) => new Float32Array(n * k));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
    uniforms: { ...air, kF: { value: rgb(face) } },
    vertexShader: `attribute vec3 dim,hue;attribute vec4 more;attribute vec2 arm;uniform float uTime;varying vec3 l,nn,h,w,hd,wn;varying vec4 k;void main(){
      l=position*dim;nn=normal;hd=dim*.5;h=hue;k=more;float a=more.x*uTime;mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));
      vec3 q=l+vec3(arm.x,0.,arm.y),m=normal;q.xz=r*q.xz;m.xz=r*m.xz;w=(instanceMatrix*vec4(q,1.)).xyz;wn=mat3(instanceMatrix)*m;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}${tools}uniform vec3 kF;varying vec3 l,nn,h,w,hd,wn;varying vec4 k;
      float ln(float x,float t){float p=fwidth(x);return (1.-smoothstep(t,t+p,abs(x)))*clamp(t*2.5/p,0.,1.);}
      void main(){vec3 a=abs(nn);vec2 u=a.x>.5?l.zy:a.y>.5?l.xz:l.xy,s=a.x>.5?hd.zy:a.y>.5?hd.xz:hd.xy;vec2 e=s-abs(u);
        float edge=max(ln(e.x,${edge.toFixed(1)}),ln(e.y,${edge.toFixed(1)}));
        float g=0.;if(k.y>0.){vec2 f=(fract(u/k.y)-.5)*k.y;float px=max(fwidth(u.x),fwidth(u.y))/k.y;g=mix(max(ln(f.x,4.),ln(f.y,4.)),.05,smoothstep(.1,.45,px));}
        float go=exp(-(1.-fract(k.w/12000.-uTime*.22))*7.);
        vec3 c=kF+h*k.z*(1.-${sunny.toFixed(2)}+${sunny.toFixed(2)}*max(0.,dot(normalize(wn),uSun))*1.6);
        c+=h*(${grid.toFixed(2)}*g+edge*(${base.toFixed(2)}+${wave.toFixed(2)}*go+.2*uBeat));
        ${extra}gl_FragColor=vec4(inAir(c,w),1.);}`,
  }), n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = v(1, 1, 1);
  list.forEach((b, i) => {
    dim.set(b.size, i * 3);
    hue.set(b.hue.toArray(), i * 3);
    if (b.arm) arm.set(b.arm, i * 2);
    more.set([b.spin ?? 0, b.cell ?? 0, b.fill ?? 0.06, b.at ?? 0], i * 4);
    q.setFromEuler(new THREE.Euler(b.face == null ? b.tip?.[0] ?? 0 : Math.PI / 2, b.turn ?? 0, b.tip?.[1] ?? 0, 'YXZ'));
    if (b.face != null) q.multiply(own.setFromAxisAngle(UP, b.face));
    mesh.setMatrixAt(i, m.compose(b.p, q, one));
  });
  mesh.geometry.setAttribute('dim', new THREE.InstancedBufferAttribute(dim, 3));
  mesh.geometry.setAttribute('hue', new THREE.InstancedBufferAttribute(hue, 3));
  mesh.geometry.setAttribute('arm', new THREE.InstancedBufferAttribute(arm, 2));
  mesh.geometry.setAttribute('more', new THREE.InstancedBufferAttribute(more, 4));
  return inCells(mesh, 20000, (i) => Math.hypot(...list[i].size) / 2 + Math.hypot(...(list[i].arm ?? [0])));
}

/** Whether a box, on whose long side this looks at a few points, leaves the course free. */
export function free(way, { p, size, turn = 0 }, room = 480) {
  const [w, h, d] = size;
  const along = Math.max(w, d);
  const thick = Math.min(w, d) / 2;
  const [dx, dz] = w > d ? [Math.cos(turn), -Math.sin(turn)] : [Math.sin(turn), Math.cos(turn)];
  const n = Math.max(1, Math.ceil(along / 900));
  for (let i = 0; i <= n; i++) {
    const t = (i / n - 0.5) * along;
    if (!way.clear(v(p.x + dx * t, p.y, p.z + dz * t), thick, p.y - h / 2, p.y + h / 2, room)) return false;
  }
  return true;
}

/** Square frames to fly through, and at the start of each part a wall with a hole in it. */
export function frames(kit, hue, { every = 2600, half = 1900, thick = 46, walls = true, wing = 3400 }) {
  const { way, map } = kit;
  const out = [];
  const put = (s, at, x, y, w, h, d, more) => {
    const b = { p: s.p.clone().addScaledVector(s.right, x).add(v(0, y, 0)), size: [w, h, d], turn: s.yaw, hue: hue(at), at, ...more };
    if (free(way, b, 420)) out.push(b);
  };
  const [low, high] = [-1500, 2150];
  const mid = (low + high) / 2;
  const doors = walls ? (map.stages ?? map.marks?.slice(1).map((m) => map.nearest(m.pos).at) ?? []) : [];
  for (let d = 1800; d < way.length - 1500; d += every) {
    if (doors.some((x) => Math.abs(x - d) < 1500)) continue;
    // Shafts, towers and turns in the air need the view for themselves.
    const { shaft, round, turn = 0 } = map.pieces[map.nearest(way.at(d).p.toArray()).piece] ?? {};
    if (shaft || round || Math.abs(turn) > 40) continue;
    const s = way.at(d);
    for (const side of [-1, 1]) put(s, d, side * half, mid, thick, high - low + thick, thick);
    put(s, d, 0, high, half * 2, thick, thick);
    put(s, d, 0, low, half * 2, thick, thick);
  }
  for (const d of doors) {
    const s = way.at(d);
    const more = { cell: 256, fill: 0.05 };
    for (const side of [-1, 1]) put(s, d, side * (1600 + wing / 2), mid, wing, 6400, 120, more);
    put(s, d, 0, 3550, 3200, 2800, 120, more);
    put(s, d, 0, -2700, 3200, 2400, 120, more);
  }
  return out;
}

/** The floors and towers that are really there, and the light round the holes. */
export function solids({ map }, hue) {
  const own = (b, more) => ({ p: v(...b.p), size: b.size, turn: b.yaw, hue: hue(map.nearest(b.p).at), at: map.nearest(b.p).at, ...more });
  return [
    ...(map.boxes ?? []).map((b) => (b.size[1] > 1000 ? own({ ...b, p: b.p }, { cell: 512, fill: 0.05 }) : own(b, { cell: 128, fill: 0.1 }))),
    ...rims(map.holes ?? []).map((b) => own(b, { fill: 0.9 })),
  ];
}

/** Things beside the course, at a distance that varies, one try for each. */
function beside(way, tries, seed, [near, far], make) {
  const r = dice(seed);
  const out = [];
  for (let i = 0; i < tries; i++) {
    const d = (i / tries) * way.length;
    const off = mix(near, far, r() ** 1.8);
    const s = way.beside(d, (i % 2 ? -1 : 1) * off);
    for (const b of make(s, r, off, d)) if (free(way, b, 620)) out.push(b);
  }
  return out;
}

export const skyOf = (uniforms, body, tools = '') => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...air, ...uniforms },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `${AIR}${tools}uniform vec3 s0,s1,s2;varying vec3 d;float ln(float x,float t){float p=fwidth(x);return 1.-smoothstep(t,t+p,abs(x));}
    void main(){vec3 n=normalize(d);float h=n.y;vec3 c;${body}gl_FragColor=vec4(c+(hash1(gl_FragCoord.xy)-.5)/255.,1.);}`,
});

/** Paper planes: they glide in wide circles, leaning in. */
function planes(places, colour) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.3, -1, 0.12, -1, -0.1, 0, -1, 0, 0, 1.3, 0.1, 0, -1, 1, 0.12, -1, 0, 0, 1.3, -0.1, 0, -1, 0, -0.45, -1, 0, 0, 1.3, 0, -0.45, -1, 0.1, 0, -1], 3));
  g.setAttribute('tone', new THREE.Float32BufferAttribute([1, 1, 1, 0.9, 0.9, 0.9, 0.6, 0.6, 0.6, 0.7, 0.7, 0.7], 1));
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air, c: { value: rgb(colour) } },
    vertexShader: `attribute float tone;uniform float uTime;varying vec3 w;varying float t0;void main(){vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float r=length(instanceMatrix[0].xyz),k=o.x*.013+o.z*.007;
      float t=uTime*420./r+k;vec3 p=position*95.;float b=.42;p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;
      vec3 f=vec3(cos(t),0.,-sin(t)),s=vec3(sin(t),0.,cos(t));w=o+s*r+vec3(0.,sin(t*1.7+k)*160.,0.)+f*p.z+s*p.x+vec3(0.,p.y,0.);t0=tone;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 c;varying vec3 w;varying float t0;void main(){gl_FragColor=vec4(inAir(c*t0,w),1.);}`,
  });
  const mesh = new THREE.InstancedMesh(g, m, places.length);
  places.forEach(({ p, r }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(p)));
  mesh.frustumCulled = false;
  return mesh;
}

// --- Blueprint: a city that is still only a drawing ------------------------------------------
const INK = '#e6f1ff';
export const blueprint = {
  name: 'Blueprint', style: 'Minimal', about: 'A city that is still only a drawing',
  sunAt: [0.4, 0.5, -0.77], sunColour: '#ffffff', sunLight: 1.6, hemi: ['#cfe2ff', '#4a78c8', 1.6],
  near: '#4a86dc', far: '#2f69c2', mist: '#255bb0', dens: 0.000034, floor: [-2600, 2600],
  gate: '#ffffff', theme: 'arcadia', streaks: ['#ffffff'],
  hue: (map) => hues(map, ['#eef5ff']),
  specks: { count: 120, size: 5, colour: '#ffffff', wind: [30, -30, 20], alpha: 0.5 },
  rampMaterial: () => gridRamps({ face: '#123f8c', face2: '#3f7cd8', boost: '#ff9a5c', fill: 0.06, grid: 0.6, edge: 0.95 }),
  stoneMaterial: () => gridStone('#1c52a8', INK),
  skyMaterial: () => skyOf({ s0: { value: rgb('#1a4c9e') }, s1: { value: rgb('#2f69c2') }, s2: { value: rgb('#e6f1ff') } }, `
    c=mix(airAt(n),s0,smoothstep(0.,.7,h));
    // Drawing paper: a fine grid with every fifth line stronger.
    vec2 g=vec2(atan(n.x,-n.z)*28.6479,h*30.);vec2 f=fract(g+.5)-.5,F=fract(g/5.+.5)-.5;
    float on=smoothstep(.02,.12,abs(h))*smoothstep(.95,.6,abs(h));c+=s2*on*(.045*max(ln(f.x,.012),ln(f.y,.012))+.08*max(ln(F.x*5.,.02),ln(F.y*5.,.02)));
    // Circles that a compass draws, holds, and rubs out again.
    for(int i=0;i<4;i++){float k=float(i),T=uTime/18.+k*.31,id=floor(T),t=fract(T);vec3 o=normalize(vec3(sin(k*1.7+id*2.4),.28+.3*hash1(vec2(id,k)),-cos(k*1.7+id*2.4)));
      vec3 x=normalize(cross(o,vec3(0.,1.,0.))),y=cross(x,o);vec2 p=vec2(dot(n,x),dot(n,y));if(dot(n,o)<0.)continue;float r=length(p),a=atan(p.y,p.x)/6.2832+.5,R=.12+.16*hash1(vec2(k,id));
      float pen=smoothstep(0.,.45,t),out1=smoothstep(1.,.85,t);float arc=ln(r-R,.0016)*step(a,pen)+.6*ln(r-R*.62,.001)*step(1.-a,pen);
      arc+=.7*(ln(p.x,.0008)+ln(p.y,.0008))*step(r,R*1.25*pen);arc+=.8*step(r,R*1.07)*step(R,r)*step(.86,fract(a*48.))*step(a,pen);c+=s2*arc*out1*.5;}`),
  build(kit) {
    const { way, group } = kit;
    const ink = rgb(INK);
    const list = beside(way, Math.round(330 * way.size), 21, [2300, 17000], (s, r, off) => {
      const w = mix(500, 1300, r());
      const d = w * mix(0.7, 1.4, r());
      const top = mix(-900, 1500, r()) + off * 0.17 * r();
      const deep = 7000;
      const turn = r() < 0.75 ? 0 : 0.5;
      const at = (y, q) => ({ ...q, p: s.p.clone().add(v(0, y, 0)), turn, hue: ink, cell: 200, fill: 0.02 });
      const out = [at(top - deep / 2, { size: [w, deep, d] })];
      const kind = r();
      if (kind < 0.35) out.push(at(top + 300, { size: [w * 0.7, 600, d * 0.7] }), at(top + 800, { size: [w * 0.4, 400, d * 0.4] }));
      else if (kind < 0.55) out.push(at(top + 900, { size: [40, 1800, 40], cell: 0 }), at(top + 1700, { size: [w * 1.7, 50, 50], cell: 0 }));
      else if (kind < 0.7) out.push({ ...at(top + 700, { size: [w * 0.5, w * 0.5, w * 0.5] }), spin: 0.25, tip: [0.6, 0.6] });
      return out;
    });
    // Dimension lines beside the course: a long bar with a tick at each end.
    for (let d = 3000; d < way.length - 4000; d += 5200) {
      const side = (d / 5200) & 1 ? 1 : -1;
      const s = way.beside(d, side * 1750, 260);
      for (const [z, size] of [[0, [14, 14, 2200]], [-1100, [14, 320, 14]], [1100, [14, 320, 14]]]) {
        const b = { p: s.p.clone().addScaledVector(s.ahead, z), size, turn: s.yaw, hue: ink, fill: 0.7 };
        if (free(way, b, 420)) list.push(b);
      }
    }
    // The tower all of this is for, at the end of the way.
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 11000);
    [[4200, 9000, -3500], [3300, 2600, 2300], [2500, 2400, 4800], [1700, 2200, 7100], [900, 3000, 9700], [90, 3600, 13000]].forEach(([w, h, y], i) => list.push({ p: p.clone().add(v(0, y, 0)), size: [w, h, w], turn: end.yaw + i * 0.12, hue: ink, cell: 300, fill: 0.03 }));
    group.add(blocks(list, { face: '#2058b2', edge: 11, base: 0.75, wave: 0.2, grid: 0.2, sunny: 0.9 }));
    const r = dice(4);
    group.add(planes(Array.from({ length: Math.round(46 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 5200, 700 + r() * 1300); return { p: s.p, r: 700 + r() * 1500 }; }), '#ffffff'));
    group.add(circles(way, 9000, INK, 0.85));
  },
};

/** Great rings round the course. */
function circles(way, every, colour, size = 1) {
  const soup = new Soup(9000);
  const g = new THREE.TorusGeometry(2300 * size, 12, 6, 72);
  const group = new THREE.Group();
  for (let d = 6000; d < way.length - 5000; d += every) {
    const s = way.at(d);
    soup.add(g, s.p.clone().add(v(0, 200, 0)), { turn: s.yaw, colour, kind: 1 });
  }
  soup.build(painted({ key: 'ring' }), group);
  return group;
}

// --- Prism: one colour, one room, one idea ------------------------------------------------------
const ROOMS = ['#ff2a3c', '#ff6a1a', '#ffab14', '#ffe22a', '#a8f01e', '#22e05a', '#16e0b0', '#1fd0ff', '#2f7dff', '#5a4bff', '#9a3cff', '#ff34d0', '#f4f4ff'];
export const prism = {
  name: 'Prism', style: 'Minimal', about: 'Rooms of light in the dark, one colour each',
  sky: { high: '#000000', mid: '#020205', sunSize: 0, sun: '#000000', stars: 0.35, bands: '#050508' },
  sunAt: [0.35, 0.6, -0.72], sunColour: '#ffffff', sunLight: 1.5, hemi: ['#c4c8e0', '#5a5a78', 1.4],
  near: '#07070c', far: '#030306', mist: '#020204', dens: 0.000036, floor: [-3200, 2600],
  gate: '#ffffff', theme: 'nightline', streaks: ['#ffffff'],
  hue: (map) => hues(map, ROOMS),
  rampMaterial: () => gridRamps({ face: '#060608', face2: '#0c0c12', boost: '#ffffff', fill: 0.09, grid: 0.62, edge: 1 }),
  stoneMaterial: () => gridStone('#08080c', '#c8c8dc'),
  build(kit) {
    const { way, group } = kit;
    const hue = hueAlong(kit, ROOMS);
    const list = frames(kit, hue, { every: 3000 });
    list.push(...beside(way, Math.round(210 * way.size), 33, [2700, 13000], (s, r, off, d) => {
      const h = mix(1200, 5200, r() * r());
      const w = mix(300, 900, r());
      if (r() < 0.16) return [{ p: s.p.clone().add(v(0, mix(-600, 2600, r()), 0)), size: [w, w, w], hue: hue(d), at: d, tip: [0.62, 0.78], turn: r() * TAU, spin: r() < 0.5 ? 0.3 : -0.22, cell: 0, fill: 0.08 }];
      return [{ p: s.p.clone().add(v(0, mix(-2600, 900, r()), 0)), size: [w, h, w], turn: s.yaw, hue: hue(d), at: d, cell: 256, fill: 0.035 }];
    }));
    // Where it ends: a cube as big as a hill, on its point, with every colour in turn.
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 12000).add(v(0, 1500, 0));
    [5200, 7400, 9800].forEach((w, i) => {
      for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        for (const size of [[w, 60, 60], [60, w, 60]]) {
          const q = size[0] > 60 ? v(0, (y * w) / 2, 0) : v((x * w) / 2, 0, 0);
          if (size[0] > 60 && x > 0) continue;
          if (size[1] > 60 && y > 0) continue;
          list.push({ p: p.clone().addScaledVector(end.ahead, i * 1500).addScaledVector(end.right, q.x).add(v(0, q.y, 0)), size, turn: end.yaw, hue: rgb(ROOMS[(i * 4 + 1) % 12]), fill: 0.8 });
        }
      }
    });
    group.add(blocks(list, { face: '#050507', edge: 14, base: 0.5, wave: 0.9, grid: 0.3, sunny: 0.2 }));
  },
};

// --- Prism Unlimited: the same, for speeds without a limit --------------------------------------------
export const prismx = {
  ...prism, name: 'Prism Unlimited', about: 'Prism, stretched out for speed',
  dens: 0.000018, // the next ramp is further off
  build(kit) {
    const { way, group, map } = kit;
    const hue = hueAlong(kit, ROOMS);
    // Everything here stands further apart the faster its ramps are, so that it goes by at a steady beat.
    const pace = (d) => clamp((map.pieces[map.nearest(way.at(d).p.toArray()).piece]?.pace ?? 2000) / 2400, 0.8, 5);
    const list = frames(kit, hue, { every: 6500 });
    const r = dice(33);
    for (let d = 1500; d < way.length; d += 520 * pace(d)) {
      const k = pace(d);
      const s = way.beside(d, (r() < 0.5 ? -1 : 1) * mix(2700, 13000, r() ** 1.8));
      const w = mix(300, 900, r()) * Math.sqrt(k);
      const h = mix(1200, 5200, r() * r());
      const b = r() < 0.16
        ? { p: s.p.clone().add(v(0, mix(-600, 2600, r()), 0)), size: [w, w, w], hue: hue(d), at: d, tip: [0.62, 0.78], turn: r() * TAU, spin: 0.3, fill: 0.08 }
        : { p: s.p.clone().add(v(0, mix(-2600, 900, r()), 0)), size: [w, h, w * k], turn: s.yaw, hue: hue(d), at: d, cell: 256, fill: 0.035 };
      if (free(way, b, 620)) list.push(b);
    }
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 14000).add(v(0, 1500, 0));
    ROOMS.forEach((c, i) => list.push({ p: p.clone().addScaledVector(end.ahead, i * 900), size: [9600 - i * 620, 9600 - i * 620, 90], turn: end.yaw, tip: [0, i * 0.12], hue: rgb(c), fill: 0.02 }));
    group.add(blocks(list, { face: '#050507', edge: 14, base: 0.5, wave: 0.9, grid: 0.3, sunny: 0.2 }));
  },
};

// --- Prism II: two colours, two ideas -----------------------------------------------------------
const PAIRS = [['#ff2a3c', '#ffb020'], ['#ff6a1a', '#2f7dff'], ['#ffd21f', '#9a3cff'], ['#a8f01e', '#ff34a0'], ['#22e05a', '#ff3040'], ['#16e0c0', '#ff7a1a'], ['#1fd0ff', '#ffe22a'], ['#2f6dff', '#a8f01e'], ['#5a4bff', '#ffc030'], ['#a03cff', '#3cffb0'], ['#ff34d0', '#1fd0ff'], ['#ffab14', '#2f9dff'], ['#ff4a7a', '#1fe08a'], ['#ffffff', '#a4a4bc']];
export const prism2 = {
  ...prism, name: 'Prism II', about: 'Shafts, towers and turns in the dark, two colours each',
  hue: (map) => hues(map, PAIRS),
  ownBoxes: true, // drawn with the rest, by solids()
  build(kit) {
    const { way, group } = kit;
    const hue = hueAlong(kit, PAIRS);
    const list = frames(kit, hue, { every: 3000 });
    list.push(...solids(kit, hue));
    // Great slabs that hang about the shafts at every angle, and rings of cubes that turn.
    list.push(...beside(way, Math.round(230 * way.size), 71, [2900, 14000], (s, r, off, d) => {
      const w = mix(260, 820, r());
      const p = s.p.clone().add(v(0, mix(-2600, 2200, r()), 0));
      if (r() < 0.3) return [{ p, size: [w, w, w], hue: hue(d), at: d, tip: [0.62, 0.78], turn: r() * TAU, spin: r() < 0.5 ? 0.3 : -0.22, fill: 0.08 }];
      if (r() < 0.35) return [{ p, size: [w * 3.4, 90, w * 3.4], hue: hue(d), at: d, turn: s.yaw, cell: 256, fill: 0.05 }];
      return [{ p, size: [w, mix(1400, 6000, r()), w], turn: s.yaw, hue: hue(d), at: d, cell: 256, fill: 0.035 }];
    }));
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 13000).add(v(0, 1200, 0));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      list.push({ p: p.clone().addScaledVector(end.right, Math.cos(a) * 5200).add(v(0, Math.sin(a) * 5200, 0)), size: [720, 720, 720], turn: end.yaw, tip: [0, a], spin: 0.4, hue: rgb(PAIRS[i % 11][i % 2]), fill: 0.2 });
    }
    group.add(blocks(list, { face: '#050507', edge: 14, base: 0.55, wave: 0.9, grid: 0.34, sunny: 0.2 }));
  },
};

// --- Prism Zero: solid colours, before the lines take over ------------------------------------------
const SWEETS = ['#ff7a9c', '#ff8a6a', '#ffb648', '#ffe25a', '#7aeb9a', '#48dcd0', '#5ab4ff', '#b08aff', '#ff7ad0', '#fff0d0'];
export const prism0 = {
  ...prism, name: 'Prism Zero', about: 'Solid colours and simple shapes, one room at a time',
  sky: { high: '#0d0a24', mid: '#1d1840', sunSize: 0, sun: '#000000', stars: 0.5, bands: '#241d4c' },
  near: '#241e4a', far: '#17122f', mist: '#120e28', dens: 0.00003,
  hue: (map) => hues(map, SWEETS),
  ownBoxes: true,
  rampMaterial: () => gridRamps({ face: '#1c1738', face2: '#2c2450', boost: '#ffffff', fill: 0.34, grid: 0.3, edge: 1 }),
  stoneMaterial: () => gridStone('#1b1638', '#d8d0ff'),
  build(kit) {
    const { way, group } = kit;
    const hue = hueAlong(kit, SWEETS);
    const list = frames(kit, hue, { every: 6400, thick: 90 });
    list.push(...solids(kit, hue));
    // Few things, but big and whole: cubes, bars that lie across, and stacks like toys.
    list.push(...beside(way, Math.round(120 * way.size), 19, [3000, 15000], (s, r, off, d) => {
      const w = mix(500, 1500, r());
      const p = s.p.clone().add(v(0, mix(-2200, 1900, r()), 0));
      const more = { hue: hue(d), at: d, fill: 0.36 };
      if (r() < 0.4) return [{ p, size: [w, w, w], tip: [0.62, 0.78], turn: r() * TAU, spin: r() < 0.5 ? 0.16 : -0.12, ...more }];
      if (r() < 0.5) return [{ p, size: [w * 2.6, w * 0.4, w * 0.4], turn: r() * TAU, tip: [0, 0.4], ...more }];
      return [1, 0.72, 0.46].map((k, i) => ({ p: p.clone().add(v(0, w * [0, 0.62, 1.12][i], 0)), size: [w * k, w * 0.5, w * k], turn: s.yaw + i * 0.35, ...more }));
    }));
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 12000).add(v(0, 1200, 0));
    SWEETS.forEach((c, i) => list.push({ p: p.clone().add(v(0, (i - 4.5) * 900, 0)), size: [6200 - i * 520, 800, 6200 - i * 520], turn: end.yaw + i * 0.16, spin: 0.05, hue: rgb(c), fill: 0.4 }));
    group.add(blocks(list, { face: '#120e28', edge: 10, base: 0.4, wave: 0.5, grid: 0.12, sunny: 0.75 }));
  },
};

// --- Prism Mirror: everything twice -------------------------------------------------------------------
const TWINS = [['#ff2a3c', '#14e0d0'], ['#ff6a1a', '#1f9dff'], ['#ffab14', '#3f5cff'], ['#ffe22a', '#7a3cff'], ['#a8f01e', '#c83cff'], ['#22e05a', '#ff34b0'], ['#16e0b0', '#ff3a5c'], ['#1fd0ff', '#ff7a1a'], ['#2f7dff', '#ffc02a'], ['#6a4bff', '#c8f02a'], ['#b03cff', '#4af07a'], ['#ffffff', '#ff34d0']];
export const prism3 = {
  ...prism, name: 'Prism Mirror', about: 'Every room twice, once in each colour',
  sky: { high: '#04050a', mid: '#07090f', sunSize: 0, sun: '#000000', stars: 0.2, bands: '#0c1018' },
  hue: (map) => hues(map, TWINS, true),
  ownBoxes: true,
  build(kit) {
    const { way, group, map } = kit;
    const hue = hueAlong(kit, TWINS, true);
    const list = frames(kit, hue, { every: 3400 });
    list.push(...solids(kit, hue));
    // Whatever stands on one side stands on the other, and hangs upside down below.
    const r = dice(83);
    const tries = Math.round(75 * way.size);
    for (let i = 0; i < tries; i++) {
      const d = ((i + 0.5) / tries) * way.length;
      const off = mix(2700, 10000, r() ** 1.7);
      const w = mix(300, 900, r());
      const h = mix(700, 4200, r() * r());
      const cube = r() < 0.25;
      const twins = [-1, 1].flatMap((side) => {
        const s = way.beside(d, side * off);
        return [1, -1].map((up) => ({ p: s.p.clone().add(v(0, -500 + up * (cube ? 1500 : h / 2 + 90), 0)), size: cube ? [w, w, w] : [w, h, w], turn: s.yaw, hue: hue(d), at: d, cell: cube ? 0 : 256, fill: up > 0 ? 0.06 : 0.02, spin: cube ? 0.25 * side * up : 0, tip: cube ? [0.62, 0.78] : undefined }));
      });
      if (twins.every((b) => free(way, b, 620))) list.push(...twins);
    }
    // The mirror itself: a white frame half way through every room.
    const { acts } = levelOf(map.id) ?? {};
    acts?.forEach(({ from }, a) => {
      const to = acts[a + 1]?.from ?? map.steps.at(-1) + 1;
      const at = map.path.find((q) => (map.pieces[q.piece]?.step ?? 0) >= from + (to - from) / 2)?.at;
      if (at == null) return;
      const s = way.at(at);
      for (const [x, y, size] of [[-2000, 300, [110, 4100, 110]], [2000, 300, [110, 4100, 110]], [0, 2350, [4110, 110, 110]], [0, -1750, [4110, 110, 110]]]) {
        const b = { p: s.p.clone().addScaledVector(s.right, x).add(v(0, y, 0)), size, turn: s.yaw, hue: rgb('#ffffff'), at, fill: 0.5 };
        if (free(way, b, 420)) list.push(b);
      }
    });
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 12500).add(v(0, 900, 0));
    for (let i = 0; i < 12; i++) for (const side of [-1, 1]) list.push({ p: p.clone().addScaledVector(end.right, side * (900 + i * 620)), size: [420, 8600 - i * 620, 420], turn: end.yaw, hue: rgb(TWINS[i][side < 0 ? 0 : 1]), fill: 0.12, cell: 256 });
    group.add(blocks(list, { face: '#05060a', edge: 14, base: 0.5, wave: 0.8, grid: 0.3, sunny: 0.2 }));
  },
};

// --- Prism Black: nothing but light and dark -----------------------------------------------------------
// Seventeen rooms without colour, and the last one has them all.
const NONE = [...Array(17).fill('#dcdce8'), ROOMS.slice(0, 12)];
export const prism5 = {
  ...prism, name: 'Prism Black', about: 'White lines, black rooms, and the colour at the end',
  sky: { high: '#000000', mid: '#000000', sunSize: 0, sun: '#000000', stars: 0, bands: '#000000' },
  near: '#030304', far: '#000000', mist: '#000000', dens: 0.00005,
  hue: (map) => hues(map, NONE),
  ownBoxes: true,
  rampMaterial: () => gridRamps({ face: '#030304', face2: '#0a0a0c', boost: '#ffffff', fill: 0.05, grid: 0.34, edge: 1.05 }),
  stoneMaterial: () => gridStone('#040405', '#ffffff'),
  build(kit) {
    const { way, group } = kit;
    const hue = hueAlong(kit, NONE);
    // What is solid is always lit. The rest only shows when the light goes by.
    group.add(blocks([...frames(kit, hue, { every: 5200, thick: 30 }), ...solids(kit, hue)], { face: '#020203', edge: 13, base: 0.6, wave: 0.6, grid: 0.3, sunny: 0 }));
    const list = beside(way, Math.round(210 * way.size), 97, [3000, 15000], (s, r, off, d) => {
      const w = mix(500, 2000, r());
      const h = mix(3000, 11000, r());
      return [{ p: s.p.clone().add(v(0, mix(-3000, 1500, r()), 0)), size: [w, h, w * mix(0.12, 1, r())], turn: s.yaw + (r() < 0.2 ? 0.785 : 0), hue: hue(d), at: d, cell: 512, fill: 0.004 }];
    });
    const end = way.at(way.length);
    const p = end.p.clone().addScaledVector(end.ahead, 12000).add(v(0, 1200, 0));
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      list.push({ p: p.clone().addScaledVector(end.right, Math.cos(a) * 5600).add(v(0, Math.sin(a) * 5600, 0)), size: [240, 2600, 240], turn: end.yaw, tip: [0, a - Math.PI / 2], hue: rgb(ROOMS[i % 12]), fill: 0.7 });
    }
    group.add(blocks(list, { face: '#000000', edge: 12, base: 0.07, wave: 1.5, grid: 0.3, sunny: 0 }));
  },
};

// --- Afterglow: the last light goes out as you ride ---------------------------------------------
const GLOW = ['#fff0d0', '#ffd27a', '#ffae4e', '#ff8a30', '#ff6428', '#ff4038', '#ff3a6c', '#e63aa0', '#a848e0', '#6c50f0', '#3f74ff', '#5fb4ff'];
export const afterglow = {
  name: 'Afterglow', style: 'Minimal', about: 'Black stone in the last light of an eclipse',
  sunAt: [0.12, 0.2, -0.97], sunColour: '#ffb070', sunLight: 1.9, hemi: ['#c08a90', '#4a3a66', 1.3],
  near: '#7a2c1c', far: '#120a1c', mist: '#1c0c1a', dens: 0.000031, floor: [-2900, 2600],
  gate: '#ffd9a0', theme: 'nightline', streaks: ['#ffd9b0'],
  hue: (map) => hues(map, GLOW),
  specks: { count: 200, size: 5, colour: '#ff9a5a', wind: [40, 34, 60], glow: 1, alpha: 0.8 },
  rampMaterial: () => gridRamps({ face: '#0b070d', face2: '#171018', boost: '#fff0d0', fill: 0.13, grid: 0.3, edge: 1 }),
  stoneMaterial: () => gridStone('#120b12', '#ffb070'),
  skyMaterial: () => skyOf({ s0: { value: rgb('#07050e') }, s1: { value: rgb('#ff8a4a') }, s2: { value: rgb('#fff2dc') } }, `
    float r=acos(clamp(dot(n,uSun),-1.,1.));c=mix(airAt(n)*.8,s0,smoothstep(-.02,.5,h));
    vec3 g=n*150.,id=floor(g);c+=.7*step(.987,hash1(id.xy+id.z*7.3))*smoothstep(.3,.04,length(fract(g)-.5))*smoothstep(.15,.5,h);
    // The black sun, and the light that gets past it in long soft rays.
    vec3 x=normalize(cross(uSun,vec3(0.,1.,0.))),y=cross(x,uSun);vec2 p=vec2(dot(n,x),dot(n,y));float a=atan(p.y,p.x),R=.17;
    float ray=.55+.45*vnoise(vec2(cos(a),sin(a))*5.+uTime*.03)+.35*vnoise(vec2(a*9.,uTime*.05));float e=max(0.,r-R);
    c+=s1*(ray*.62*exp(-e*5.5)+.35*exp(-e*2.2));c+=s2*(.95+.25*uBeat)*exp(-e*70.)*step(R,r);
    float px=fwidth(r);c=mix(c,vec3(.012,.007,.016),smoothstep(R+px,R,r));
    c=mix(c,uMist,smoothstep(0.,-.2,h));`),
  build(kit) {
    const { way, group } = kit;
    const hue = hueAlong(kit, GLOW);
    const list = frames(kit, hue, { every: 7800, half: 2000, thick: 60 });
    // Standing stones, taller the further away, their sunny sides lit.
    list.push(...beside(way, Math.round(300 * way.size), 57, [2300, 19000], (s, r, off, d) => {
      const w = mix(260, 900, r());
      const top = mix(-500, 2300, r()) + off * 0.32 * r();
      const stone = { p: s.p.clone().add(v(0, top - 4500, 0)), size: [w, 9000, w * mix(0.35, 1, r())], turn: r() * 0.6 - 0.3, hue: hue(d), at: d, fill: 0.16 };
      // Some have come apart, and the pieces hang there.
      if (r() < 0.3) return [stone, { ...stone, p: s.p.clone().add(v(w * 0.2, top + 500 + w, 0)), size: [w * 0.9, w * 1.6, stone.size[2]], tip: [0.12, 0.2], spin: 0.05 }];
      return [stone];
    }));
    group.add(blocks(list, { face: '#0a0610', edge: 9, base: 0.32, wave: 1, sunny: 0.85 }));
  },
};
