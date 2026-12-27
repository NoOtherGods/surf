// Creatures of the deep: whales, rays, turtles, fish, jellyfish, and arms that
// should not be there. All of them move in the shader.
import * as THREE from 'three';
import { AIR, Soup, air, dress, mix, rgb, smooth, v } from './kit.js';
import { TAU, drawn, seeds } from './life.js';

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

/** One whale, a unit long, nose to -z. */
export function whale(soup, { skin = '#fdf9ef', belly = '#c9d5e4', eye = '#22305c' } = {}) {
  const o = v(0, 0, 0);
  soup.add(body(), o, { colour: (x, y, z) => (y < -0.022 - 0.05 * smooth(-0.1, 0.3, z) && z < 0.28 ? belly : skin) });
  for (const s of [-1, 1]) {
    soup.add(fin([[0.10, -0.075, -0.25, -0.13, 0.016], [0.17, -0.10, -0.235, -0.11, 0.015], [0.25, -0.125, -0.19, -0.075, 0.011], [0.32, -0.14, -0.13, -0.045, 0.007], [0.355, -0.142, -0.075, -0.04, 0.002]], s), o, { colour: skin });
    soup.add(fin([[0, 0.018, 0.44, 0.53, 0.012], [0.05, 0.022, 0.462, 0.545, 0.011], [0.11, 0.032, 0.505, 0.575, 0.008], [0.165, 0.045, 0.56, 0.605, 0.004], [0.19, 0.05, 0.605, 0.618, 0.001]], s), o, { colour: skin });
    soup.add(new THREE.SphereGeometry(1, 14, 10), v(s * 0.121, -0.022, -0.365), { scale: [0.006, 0.0085, 0.0095], colour: eye });
    soup.add(new THREE.SphereGeometry(1, 8, 6), v(s * 0.1262, -0.019, -0.368), { scale: 0.0022, colour: '#ffffff', kind: 1 });
  }
  soup.add(fin([[0, 0.055, 0.17, 0.24, 0.006], [0.001, 0.075, 0.195, 0.246, 0.004], [0.002, 0.092, 0.225, 0.25, 0.001]]), o, { colour: skin });
  return one(soup);
}
const one = (soup) => {
  const g = new THREE.Group();
  soup.build(null, g);
  return g.children[0].geometry;
};

export const whaleSkin = () => dress(new THREE.MeshLambertMaterial(), {
  key: 'whale',
  vertex: 'attribute vec4 tint;varying vec4 vT;varying vec3 vO;uniform float uSwim;',
  move: `vT=tint;vO=position;{float k=position.z+.5,t=uTime*uSwim+length(modelMatrix[0].xyz)*3.;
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


/** A manta, two units from tip to tip, nose to -z. */
export function manta() {
  const soup = new Soup(1e9);
  const paint = { colour: (x, y, z, nx, ny) => (ny > 0.2 ? '#d8eee6' : Math.abs(x) > 0.75 || (Math.abs(Math.abs(x) - 0.26) < 0.09 && z < -0.02 && z > -0.2) ? '#8fd6d0' : '#274d78') };
  for (const s of [-1, 1]) {
    soup.add(fin([[0, 0, -0.42, 0.34, 0.085], [0.16, 0, -0.40, 0.33, 0.075], [0.4, 0.01, -0.29, 0.22, 0.045], [0.7, 0.03, -0.08, 0.14, 0.018], [1, 0.08, 0.16, 0.2, 0.003]], s), v(0, 0, 0), paint);
    soup.add(fin([[0.1, 0, -0.42, -0.36, 0.02], [0.14, -0.03, -0.55, -0.49, 0.012], [0.12, -0.05, -0.62, -0.6, 0.003]], s), v(0, 0, 0), paint);
  }
  soup.add(new THREE.CylinderGeometry(0.003, 0.018, 0.8, 6).rotateX(Math.PI / 2), v(0, 0, 0.7), { colour: '#274d78' });
  return one(soup);
}

/** A turtle about two units long. */
export function turtle() {
  const soup = new Soup(1e9);
  const ball = new THREE.SphereGeometry(1, 16, 9);
  soup.add(ball, v(0, 0, 0), { scale: [0.62, 0.3, 0.78], colour: (x, y, z) => (y < -0.1 ? '#e8d9a0' : (Math.floor(Math.atan2(z, x) * 2.6) + Math.floor(y * 3.2)) % 2 ? '#3f7a52' : '#5c9a58') });
  soup.add(ball, v(0, 0.02, -0.98), { scale: [0.19, 0.17, 0.27], colour: '#8fb870' });
  for (const s of [-1, 1]) {
    soup.add(ball, v(s * 0.15, 0.08, -1.08), { scale: 0.045, colour: '#16242e' });
    soup.add(fin([[0.4, 0, -0.62, -0.3, 0.05], [0.75, 0, -0.55, -0.2, 0.04], [1.1, 0, -0.28, 0.02, 0.025], [1.35, 0, 0.02, 0.12, 0.005]], s), v(0, 0, 0), { colour: '#8fb870' });
    soup.add(fin([[0.3, 0, 0.5, 0.72, 0.04], [0.52, 0, 0.66, 0.92, 0.03], [0.62, 0, 0.84, 0.98, 0.005]], s), v(0, 0, 0), { colour: '#8fb870' });
  }
  return one(soup);
}

/** Paint for a swimmer. `move` bends it; how it beats must not hang on where it faces, only on its size. */
const swimmer = (key, move) => dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
  key,
  vertex: 'attribute vec4 tint;varying vec4 vT;',
  move: `vT=tint;{float own=length(modelMatrix[0].xyz)*.37,far=abs(position.x),side=sign(position.x);${move}}`,
  head: 'varying vec4 vT;',
  body: 'vec3 c=pow(vT.rgb,vec3(2.2));diffuseColor.rgb=c;',
  glow: 'float e=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=pow(uNear,vec3(2.2))*e*.3;',
});

/** A manta: one slow wave runs back through the wings and out to the tips, then it glides. */
export const mantaSkin = () => swimmer('manta', `
  float t=uTime*1.35+own,go=.22+.78*smoothstep(-.5,.6,sin(uTime*.21+own*3.)),bend=sin(t-position.z*1.7-far*1.25)*go+.10;
  transformed.y+=bend*far*far*.34;transformed.x-=side*bend*bend*far*far*.07;
  float back=max(0.,position.z-.35);transformed.x+=sin(t*.5-back*2.)*.14*back*step(far,.05);
  transformed.y-=sin(t-.5)*.02*go;
  vec3 lean=normal;lean.x-=side*bend*far*.68*normal.y;vNormal=normalize(normalMatrix*lean);`);

/** A turtle: long strokes of the front flippers, a push and a rest; the shell stays still. */
export const turtleSkin = () => swimmer('turtle', `
  float t=uTime*1.15+own,p=t+.55*sin(t),k=max(0.,far-.42),front=1.-step(.3,position.z);
  float up=sin(p-k*1.1);transformed.y+=front*k*(up*.62+.08);transformed.z+=front*k*(cos(p-k*.6)*.42+.12);transformed.x-=side*front*k*abs(up)*.12;
  transformed.y+=(1.-front)*k*sin(t*.5+side)*.2;transformed.y-=sin(p)*.025;`);

/**
 * Sends a mesh, nose to -z, round a wide oval: always nose first, leaning into the turn.
 * o: { p, ahead, right } the middle and how it lies; long, wide; seconds a lap; way round 1 or -1; bob.
 */
export function cruise(ticks, m, { p, ahead, right, long, wide, seconds, round = 1, start = 0, bob = 80, lean = 0.22, reach = 40000 }) {
  ticks.push((t, dt, y, pos) => {
    m.visible = Math.hypot(p.x - pos[0], p.y - pos[1], p.z - pos[2]) < reach;
    if (!m.visible) return;
    const a = start + (round * t * TAU) / seconds;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [fx, fz] = [-s * long * round * ahead.x + c * wide * round * right.x, -s * long * round * ahead.z + c * wide * round * right.z];
    const swell = t * 0.33 + start * 5;
    m.position.set(p.x + c * long * ahead.x + s * wide * right.x, p.y + Math.sin(swell) * bob, p.z + c * long * ahead.z + s * wide * right.z);
    const speed = (Math.hypot(fx, fz) * TAU) / seconds;
    // The turn is tightest at the two ends of the oval.
    const tight = Math.min(1, (long * wide * wide) / Math.hypot(fx, fz) ** 3 * long);
    m.rotation.set(Math.atan2(Math.cos(swell) * bob * 0.33, speed) * 0.7, Math.atan2(-fx, -fz), round * lean * (0.35 + 0.65 * tight), 'YXZ');
  });
}

/** Schools of fish, each going round its own place. places: { p, r, dye }, neighbours next to each other. */
export function schools(places, { each = 70, size = 60 } = {}) {
  const s = new THREE.BufferGeometry();
  // A body of eight sides that thins out, and a tail.
  const [p, k] = [[], []];
  const ring = [[-1, 0.02, 0.02], [-0.55, 0.16, 0.30], [0, 0.17, 0.36], [0.5, 0.08, 0.16], [0.75, 0.03, 0.07]];
  for (let i = 1; i < ring.length; i++) for (let j = 0; j < 6; j++) {
    const at = (q, w) => { const a = (w / 6) * TAU; p.push(Math.cos(a) * ring[q][1], Math.sin(a) * ring[q][2], ring[q][0]); k.push(Math.sin(a)); };
    at(i - 1, j); at(i, j); at(i - 1, j + 1); at(i - 1, j + 1); at(i, j); at(i, j + 1);
  }
  for (const q of [[0, 0, 0.68], [0, 0.42, 1.2], [0, 0, 1], [0, 0, 0.68], [0, 0, 1], [0, -0.42, 1.2]]) { p.push(...q); k.push(0); }
  s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  s.setAttribute('high', new THREE.Float32BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air },
    vertexShader: `attribute vec4 seed,home;attribute vec3 dye;attribute float high;uniform float uTime;varying vec3 w,c;void main(){
      float d=distance(home.xyz,cameraPosition);float k=home.x*.0013+home.z*.0007;float a=k+uTime*(.42+.05*sin(k*3.))+(seed.x-.5)*1.9;
      float R=home.w*(.75+.5*seed.y);vec3 o=vec3(cos(a)*R,(seed.z-.5)*home.w*.75+sin(a*2.+k)*home.w*.18,sin(a)*R);
      float s=${size.toFixed(1)}*(.7+.6*seed.w);vec3 q=position;q.x+=sin(uTime*(9.+4.*seed.w)+seed.y*30.-q.z*3.)*.16*(q.z+1.);
      vec3 f=vec3(sin(a),0.,-cos(a)),r=vec3(-f.z,0.,f.x);vec3 z=o+(r*q.x+vec3(0.,q.y,0.)+f*q.z)*s*step(d,46000.);w=home.xyz+z;
      c=dye*(.72+.34*high)+vec3(.22)*pow(max(0.,sin(a*7.+seed.y*20.+uTime*2.)),8.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}varying vec3 w,c;void main(){gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  // A few schools at a time, so that those out of sight cost nothing.
  const out = new THREE.Group();
  for (let from = 0; from < places.length; from += 4) {
    const some = places.slice(from, from + 4);
    const n = some.length * each;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', s.attributes.position);
    g.setAttribute('high', s.attributes.high);
    seeds(g, n, 4, 37 + from);
    const [home, dye] = [new Float32Array(n * 4), new Float32Array(n * 3)];
    for (let i = 0; i < n; i++) {
      const q = some[Math.floor(i / each)];
      home.set([q.p.x, q.p.y, q.p.z, q.r], i * 4);
      dye.set(rgb(q.dye).toArray(), i * 3);
    }
    g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 4));
    g.setAttribute('dye', new THREE.InstancedBufferAttribute(dye, 3));
    g.boundingSphere = new THREE.Box3().setFromPoints(some.map((q) => q.p)).getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += Math.max(...some.map((q) => q.r)) * 1.5 + size * 3;
    const mesh = drawn(g, m, 0);
    mesh.frustumCulled = true;
    out.add(mesh);
  }
  return out;
}

/** Jellyfish that pulse and drift up all round the rider, glowing by themselves. */
export function jellies({ count = 90, reach = 9000, tall = 4600, size = 130, colours = ['#ff9ad0', '#7ff0e0'] } = {}) {
  const parts = [];
  const bell = new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI * 0.56);
  parts.push(...bell.toNonIndexed().attributes.position.array);
  for (let i = 0; i < 9; i++) { // tentacles: thin ribbons
    const a = (i / 9) * TAU;
    const [x, z, dx, dz] = [Math.cos(a) * (i % 3 ? 0.75 : 0.25), Math.sin(a) * (i % 3 ? 0.75 : 0.25), -Math.sin(a) * (i % 3 ? 0.035 : 0.12), Math.cos(a) * (i % 3 ? 0.035 : 0.12)];
    const long = i % 3 ? 3.2 : 2;
    for (let j = 0; j < 7; j++) {
      const [y, e, t, u] = [-j / 7 * long - 0.05, -(j + 1) / 7 * long - 0.05, 1 - j / 7, 1 - (j + 1) / 7];
      parts.push(x - dx * t, y, z - dz * t, x + dx * t, y, z + dz * t, x + dx * u, e, z + dz * u, x - dx * t, y, z - dz * t, x + dx * u, e, z + dz * u, x - dx * u, e, z - dz * u);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3));
  seeds(g, count, 4, 47);
  return drawn(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...air, kA: { value: rgb(colours[0]) }, kB: { value: rgb(colours[1]) } },
    vertexShader: `attribute vec4 seed;uniform float uTime;varying float h,s1,e;varying vec3 w;void main(){
      vec3 R=vec3(${reach.toFixed(1)},${tall.toFixed(1)},${reach.toFixed(1)});float s=seed.w,t=uTime*(1.1+.6*s)+s*40.;
      vec3 p=seed.xyz*2.*R+vec3(sin(uTime*.07+s*30.)*300.,uTime*70.*(.6+.8*s)+sin(t)*26.,cos(uTime*.06+s*50.)*300.);
      p=mod(p-cameraPosition,2.*R)-R;p.y+=600.;float l=length(p);
      float k=${size.toFixed(1)}*(.5+1.1*s*s)*smoothstep(800.,1900.,l)*smoothstep(R.x,R.x*.8,length(p.xz))*smoothstep(R.y+600.,R.y*.7+600.,abs(p.y));
      vec3 q=position;float pulse=sin(t-min(0.,q.y)*.0)*.5+.5;q.xz*=q.y>-.2?mix(.78,1.12,pulse):mix(.8,1.,pulse);q.y*=q.y>0.?mix(1.15,.8,pulse):1.;
      q.x+=sin(t*1.1+q.y*1.8)*.18*max(0.,-q.y);q.z+=cos(t*.9+q.y*1.5)*.16*max(0.,-q.y);h=position.y;s1=s;
      w=p+cameraPosition+q*k;e=length(position.xz);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 kA,kB;varying float h,s1,e;varying vec3 w;void main(){vec3 c=mix(kA,kB,step(.5,s1));float a=h>-.18?.30+.55*smoothstep(.45,1.05,e):.5*(1.+h*.28);c=mix(c,vec3(1.),h>-.18?.35*smoothstep(.75,1.05,e):.1);gl_FragColor=vec4(mix(inAir(c,w),c,.6),a);}`,
  }), 4);
}

/** Kelp: long ribbons that sway with the current. places: { p, tall } */
export function kelp(places, colours = ['#2f8a5a', '#8fb04a']) {
  const n = 11;
  const [p, idx] = [[], []];
  for (const [turn, off] of [[0, 0], [1.9, 0.35], [3.9, 0.3]]) for (let j = 0; j <= n; j++) {
    const base = p.length / 3;
    for (const s of [-1, 1]) p.push(Math.cos(turn) * s + Math.cos(turn + 1.57) * off * 3, j / n, Math.sin(turn) * s + Math.sin(turn + 1.57) * off * 3);
    if (j) idx.push(base - 2, base - 1, base, base, base - 1, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air, kA: { value: rgb(colours[0]) }, kB: { value: rgb(colours[1]) } },
    vertexShader: `uniform float uTime;varying vec3 w;varying float h,s;void main(){vec3 o=instanceMatrix[3].xyz;float k=o.x*.003+o.z*.0021;h=position.y;s=position.x+position.z;vec3 q=position;
      q.xz*=(.55+.45*sin(h*40.+k))*smoothstep(1.02,.8,h);w=(instanceMatrix*vec4(q,1.)).xyz;float f=h*h*length(instanceMatrix[1].xyz);
      w.x+=(sin(uTime*.55+k-h*3.)*.10+sin(uTime*1.3+k*2.-h*7.)*.025)*f;w.z+=cos(uTime*.45+k*1.7-h*2.6)*.08*f;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 kA,kB;varying vec3 w;varying float h,s;void main(){vec3 c=mix(kA*.55,kB,smoothstep(.0,1.,h));c*=.82+.3*vnoise(vec2(s*3.,h*60.));c+=uNear*.18*smoothstep(.6,1.,h);gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  const cells = new Map();
  for (const q of places) {
    const id = `${Math.round(q.p.x / 11000)} ${Math.round(q.p.z / 11000)}`;
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(q);
  }
  const out = new THREE.Group();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((q, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(q.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), i * 2.4), v(q.tall * 0.022, q.tall, q.tall * 0.022))));
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 2500;
    out.add(mesh);
  }
  return out;
}

/** One arm of something enormous: a unit long, up from 0, that uncurls. userData.up: 0 hidden to 1 out. */
export function arm(material) {
  const [n, m] = [90, 18];
  const [p, side, idx] = [[], [], []];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) {
    const a = (i / m) * TAU;
    p.push(Math.sin(a), j / n, Math.cos(a));
    side.push(a);
    if (j && i) { const k = j * (m + 1) + i; idx.push(k - m - 2, k - m - 1, k - 1, k - 1, k - m - 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material());
  mesh.frustumCulled = false;
  return mesh;
}
export const armSkin = (tex) => {
  const up = { value: 0 };
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air, uUp: up, tB: { value: tex }, kA: { value: rgb('#7a2f5c') }, kB: { value: rgb('#d2608a') }, kC: { value: rgb('#ffd0b0') } },
    // The middle line bends towards +z the further along it is, worked out by adding up small steps.
    vertexShader: `uniform float uTime,uUp;varying vec3 w,n;varying vec2 u;void main(){float s=position.y,k=modelMatrix[3].x*.001;vec2 c=vec2(0.);float a=0.;vec2 d=vec2(0.,1.);
      for(int i=0;i<24;i++){float t=(float(i)+.5)/24.;float on=step(t,s);float bend=mix(9.,2.1,uUp)*t*t+.55*sin(uTime*.8+k-t*5.)*t+3.6*smoothstep(.72,1.,t)*(.7+.3*sin(uTime*.6+k));a=bend*.62;d=vec2(sin(a),cos(a));float e=clamp(s*24.-float(i),0.,1.);c+=d*e/24.;if(e<1.)break;}
      float r=.062*pow(1.-s*.93,.85)*(1.+.03*sin(s*140.));vec3 side=vec3(1.,0.,0.),front=vec3(0.,-d.x,d.y);vec3 q=vec3(0.,c.y,c.x)+(side*position.x+front*position.z)*r;q.x+=sin(uTime*.5+k+s*3.)*.05*s;q.y-=(1.-uUp)*1.05;
      n=normalize(mat3(modelMatrix)*(side*position.x+front*position.z));u=vec2(position.z,s);w=(modelMatrix*vec4(q,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform sampler2D tB;uniform vec3 kA,kB,kC;varying vec3 w,n;varying vec2 u;void main(){vec3 m=normalize(n);if(!gl_FrontFacing)m=m;float l=dot(m,uSun)*.5+.5;vec3 b=texture2D(tB,vec2(u.x*.5+m.x*.4,u.y*7.)).rgb;
      vec3 c=mix(kA,kB,smoothstep(.2,.9,l+(b.r-.5)*.5));float in1=smoothstep(.25,.55,u.x);c=mix(c,kC*(.65+.5*l),in1*.8);
      // Suckers in two rows down the inside.
      vec2 q=vec2(m.x*2.6,u.y*34.*(1.+u.y));q.x=abs(q.x)-.85;q.y=fract(q.y)-.5;float d=length(q*vec2(1.,1.1));c=mix(c,kA*.7,in1*smoothstep(.45,.38,d)*smoothstep(.2,.27,d));c=mix(c,vec3(1.,.86,.74),in1*smoothstep(.24,.18,d));
      float e=pow(1.-abs(dot(m,normalize(w-cameraPosition))),3.);c+=uNear*e*.35;c*=.85+.4*b.b;gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  m.userData = { up };
  return m;
};
