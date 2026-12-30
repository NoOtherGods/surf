// Life: crowds, rivers, rising lanterns, fireworks, and huge things that travel.
import * as THREE from 'three';
import { besides, cloth } from './depth.js';
import { AIR, air, clamp, dice, mix, rgb, smooth, v } from './kit.js';
import { still } from './scenery.js';

const TAU = Math.PI * 2;
const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const seeds = (g, count, n, seed = 7) => {
  const r = dice(seed);
  for (let i = 0; i < 20; i++) r();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * n }, r), n));
  g.instanceCount = count;
  return g;
};
const drawn = (g, m, order = 3) => {
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
};

/** People: small, plain and never still. Some wave with both arms. places: { p, yaw }. */
export function crowd(places, { size = 105, coats, skin = '#d9a27c', lit = 0 }) {
  const parts = [];
  const add = (geo, part) => parts.push([geo.index ? geo.toNonIndexed() : geo, part]);
  add(new THREE.CylinderGeometry(0.13, 0.21, 0.62, 7, 1).translate(0, 0.42, 0), 0);
  add(new THREE.SphereGeometry(0.115, 8, 6).translate(0, 0.87, 0), 1);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 5, 1).translate(0, 0.21, 0).rotateZ(-s * 0.35).translate(s * 0.13, 0.66, 0), s > 0 ? 3 : 2);
  const total = parts.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const [p, n, k] = [new Float32Array(total * 3), new Float32Array(total * 3), new Float32Array(total)];
  let o = 0;
  for (const [g, part] of parts) {
    p.set(g.attributes.position.array, o * 3);
    n.set(g.attributes.normal.array, o * 3);
    k.fill(part, o, o + g.attributes.position.count);
    o += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('part', new THREE.BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...air, kS: { value: rgb(skin) }, ...Object.fromEntries(coats.slice(0, 4).map((c, i) => [`k${i}`, { value: rgb(c) }])) },
    vertexShader: `attribute float part;uniform float uTime;varying vec3 w,n;varying vec3 vK;uniform vec3 kS,k0,k1,k2,k3;void main(){
      vec3 o=instanceMatrix[3].xyz;float h=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5),h2=fract(h*91.7);vec3 q=position;
      float t=uTime*(3.+3.*h)+h*40.;float wave=step(.45,h2);
      if(part>1.5){float s=part>2.5?1.:-1.;vec2 c=vec2(s*.13,.66);float a=wave>.5?s*(.25*sin(t*1.7)):s*-2.3+.12*sin(t);vec2 r=q.xy-c;q.xy=c+mat2(cos(a),-sin(a),sin(a),cos(a))*r;}
      q.y+=abs(sin(t))*.10*wave;q.x+=sin(t*.5)*.05;
      vK=part>.5&&part<1.5?kS:h<.25?k0:h<.5?k1:h<.75?k2:k3;
      vec4 z=modelMatrix*instanceMatrix*vec4(q,1.);w=z.xyz;n=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*z;}`,
    fragmentShader: `${AIR}varying vec3 w,n,vK;void main(){float l=.62+.38*dot(normalize(n),uSun)+${lit.toFixed(2)};gl_FragColor=vec4(inAir(vK*l,w),1.);}`,
  });
  // In stretches, so that nobody behind the hill costs anything.
  const cells = new Map();
  for (const q of places) {
    const id = `${Math.round(q.p.x / 9000)} ${Math.round(q.p.z / 9000)}`;
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(q);
  }
  const out = new THREE.Group();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((q, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(q.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), q.yaw ?? 0), v(size, size * (0.85 + 0.3 * ((i * 0.618) % 1)), size))));
    mesh.computeBoundingSphere();
    out.add(still(mesh));
  }
  return out;
}

/** Something that flows under the course and goes down with it: a river of water or of lava. */
export function ribbon(way, { width, down, material, step = 260 }) {
  const n = Math.ceil(way.length / step) + 1;
  const spots = Array.from({ length: n + 40 }, (_, i) => {
    const d = (i - 20) * step;
    const s = way.at(clamp(d, 0, way.length));
    return { ...s, p: s.p.clone().addScaledVector(s.ahead, Math.min(0, d) || Math.max(0, d - way.length)), d };
  });
  // Rolling hills of ramps, but an even bed below them.
  const even = (get, reach) => spots.map((_, i) => {
    let [sum, w] = [0, 0];
    for (let k = -reach; k <= reach; k++) if (spots[i + k]) { sum += get(spots[i + k]); w++; }
    return sum / w;
  });
  const [xs, ys, zs] = [even((s) => s.p.x, 6), even((s) => s.p.y, 9), even((s) => s.p.z, 6)];
  const m = 9;
  const [p, uv, parts] = [[], [], []];
  const bed = [];
  spots.forEach((s, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(spots.length - 1, i + 1)];
    const t = v(xs[b] - xs[a], 0, zs[b] - zs[a]).normalize();
    const y = Math.min(ys[i], s.p.y + 300) + down;
    bed.push({ p: v(xs[i], y, zs[i]), ahead: t, right: v(-t.z, 0, t.x), d: s.d });
    for (let j = 0; j < m; j++) {
      const k = (j / (m - 1) - 0.5) * width;
      p.push(xs[i] - t.z * k, y, zs[i] + t.x * k);
      uv.push(s.d, k);
    }
    if (!i) return;
    // Where the course comes by again lower down, the river must not cut through it.
    const crossed = way.around(xs[i], zs[i], width / 2 + 900).some((q) => Math.abs(q.at - s.d) > width + 2500 && Math.hypot(q.p[0] - xs[i], q.p[2] - zs[i]) < width / 2 + 900 && q.p[1] < y + 1300 && q.p[1] > y - 9000);
    bed[i].dry = crossed;
    if (crossed) return;
    const idx = (parts[Math.floor(i / 120)] ??= []);
    for (let j = 0; j < m - 1; j++) {
      const k = i * m + j;
      idx.push(k - m, k - m + 1, k, k, k - m + 1, k + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(parts.flat());
  g.computeVertexNormals();
  // In stretches, drawn in the order they flow, and only those in view.
  const mesh = new THREE.Group();
  const corner = v(0, 0, 0);
  parts.forEach((idx, i) => {
    const part = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a);
    part.setIndex(idx);
    const box = new THREE.Box3();
    for (const k of idx) box.expandByPoint(corner.fromArray(p, k * 3));
    part.boundingBox = box;
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const one = new THREE.Mesh(part, material);
    one.renderOrder = i * 1e-6;
    mesh.add(still(one));
  });
  return { mesh, bed };
}

/** Paper lanterns that go up all round the player, thousands of them for one draw. */
export function lanterns({ count, reach = 9000, tall = 5200, size = 62, colours = ['#ffb04a', '#ff8a3c'], rise = 130 }) {
  const body = new THREE.LatheGeometry([[0.01, -1], [0.62, -1], [0.95, 0.35], [0.72, 1], [0.01, 1.06]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', body.attributes.position);
  g.setIndex(body.index);
  seeds(g, count, 4, 17);
  return drawn(g, new THREE.ShaderMaterial({
    uniforms: { ...air, kA: { value: rgb(colours[0]) }, kB: { value: rgb(colours[1]) } },
    vertexShader: `attribute vec4 seed;uniform float uTime;varying float h,s1;varying vec3 w;void main(){
      vec3 R=vec3(${reach.toFixed(1)},${tall.toFixed(1)},${reach.toFixed(1)});float s=seed.w;
      vec3 p=seed.xyz*2.*R+vec3(sin(uTime*.13+s*30.)*260.+uTime*40.,uTime*${rise.toFixed(1)}*(.6+.8*s),cos(uTime*.11+s*50.)*260.);
      p=mod(p-cameraPosition,2.*R)-R;p.y+=900.;float l=length(p);
      float k=${size.toFixed(1)}*(.7+.7*s)*smoothstep(350.,1100.,l)*smoothstep(R.x,R.x*.8,length(p.xz))*smoothstep(R.y+900.,R.y*.7+900.,p.y);
      float a=sin(uTime*.7+s*70.)*.16;vec3 q=position;q.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xy;h=position.y;s1=s;
      w=p+cameraPosition+q*k;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 kA,kB;varying float h,s1;varying vec3 w;void main(){float f=.86+.14*sin(uTime*9.*(.6+s1)+s1*90.);vec3 c=mix(vec3(1.,.93,.66),mix(kA,kB,s1),smoothstep(-1.,.55,h))*mix(1.,.62,smoothstep(-.2,1.,h))*f;gl_FragColor=vec4(mix(inAir(c,w),c,.55),1.);}`,
  }));
}

/** Rockets that burst into sparks. fire(at, colour, size) sets one off. */
export function fireworks({ shells = 10, sparks = 110 } = {}) {
  const g = seeds(quad(), shells * sparks, 4, 5);
  const which = new Float32Array(shells * sparks).map((_, i) => Math.floor(i / sparks));
  g.setAttribute('shell', new THREE.InstancedBufferAttribute(which, 1));
  const at = Array.from({ length: shells }, () => new THREE.Vector4(0, 0, 0, -99));
  const dye = Array.from({ length: shells }, () => new THREE.Vector4(1, 1, 1, 1));
  const mesh = drawn(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air, uAt: { value: at }, uDye: { value: dye } },
    vertexShader: `attribute vec4 seed;attribute float shell;uniform float uTime;uniform vec4 uAt[${shells}],uDye[${shells}];varying vec2 q;varying vec3 c;varying float a;void main(){
      int i=int(shell+.5);vec4 S=uAt[i],K=uDye[i];float t=uTime-S.w;float up=1.15;q=position.xy;
      float z=seed.x*2.-1.,f=seed.y*6.2831853;vec3 dir=vec3(sqrt(1.-z*z)*vec2(cos(f),sin(f)),z);vec3 p=S.xyz;float s;
      if(t<up){float k=max(0.,t-seed.z*.22)/up;p.y-=(1.-k)*(1.-k)*5200.;p.x+=sin(k*9.+seed.w*9.)*14.;s=16.*(1.-seed.z*.7);a=step(0.,t)*(1.-seed.z)*.8;c=vec3(1.,.8,.5);}
      else{t-=up;float R=K.w*(seed.w>.75?.5:.9+.12*seed.z);p+=dir*R*(1.-exp(-2.6*t))+vec3(0.,-150.*t*t,0.);s=K.w*.022*(.7+.6*seed.z);
        a=smoothstep(2.7+seed.z*.5,.5,t)*(t>1.2?.55+.45*sin(uTime*34.+seed.z*90.):1.);c=mix(vec3(1.),seed.w>.75?K.zxy:K.xyz,smoothstep(0.,.35,t));}
      vec4 V=viewMatrix*vec4(p,1.);V.xy+=q*s*(a>0.?1.:0.)*max(1.,-V.z/9000.);gl_Position=projectionMatrix*V;}`,
    fragmentShader: 'varying vec2 q;varying vec3 c;varying float a;void main(){float d=length(q);gl_FragColor=vec4((c+smoothstep(.45,0.,d))*a*smoothstep(1.,.1,d),1.);}',
  }), 6);
  let next = 0;
  mesh.userData.fire = (p, colour, size, time) => {
    at[next].set(p.x, p.y, p.z, time);
    const c = rgb(colour);
    dye[next].set(c.x, c.y, c.z, size);
    next = (next + 1) % shells;
  };
  return mesh;
}

/** Glowing rock thrown out of a vent, or steam (soft) that hangs above one. vents: [{ p, power }] */
export function fountain(vents, { each = 160, size = 90, speed = 5200, spread = 0.35, fall = 1500, life = 6, soft = null, power = { value: 1 }, order = 4 }) {
  const n = vents.length * each;
  const g = seeds(quad(), n, 4, 23);
  const from = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) from.set([...vents[Math.floor(i / each)].p.toArray(), vents[Math.floor(i / each)].power ?? 1], i * 4);
  g.setAttribute('vent', new THREE.InstancedBufferAttribute(from, 4));
  return drawn(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: soft ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { ...air, uPower: power, kC: { value: rgb(soft ?? '#ff6a1e') } },
    vertexShader: `attribute vec4 seed,vent;uniform float uTime,uPower;varying vec2 q;varying float a,h;varying vec3 w;void main(){
      float T=${life.toFixed(2)}*(.7+.6*seed.w),t=fract(uTime/T+seed.x);float k=t*T,P=vent.w*uPower;float f=seed.y*6.2831853,o=sqrt(seed.z)*${spread.toFixed(2)};
      vec3 V=vec3(cos(f)*o,1.,sin(f)*o)*${speed.toFixed(1)}*(.45+.75*seed.w)*sqrt(P);
      ${soft ? 'w=vent.xyz+V*k+vec3(60.*k*k,0.,20.*k*k);float s=' + size.toFixed(1) + '*(.5+2.8*t)*sqrt(P);a=smoothstep(0.,.12,t)*(1.-t)*.5;' : `w=vent.xyz+V*k-vec3(0.,${fall.toFixed(1)}*k*k,0.);float s=${size.toFixed(1)}*(.35+.9*seed.z)*(1.-.5*t);a=smoothstep(1.,.75,t);`}
      w=(modelMatrix*vec4(w,1.)).xyz;s*=length(modelMatrix[0].xyz);h=t;q=position.xy;vec4 X=viewMatrix*vec4(w,1.);float r=seed.w*20.+t*2.;X.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*q*s*(P>.02?1.:0.);gl_Position=projectionMatrix*X;}`,
    fragmentShader: soft
      ? `${AIR}uniform vec3 kC;varying vec2 q;varying float a,h;varying vec3 w;void main(){float d=length(q);float n=fbm2(q*1.6+h*3.);gl_FragColor=vec4(inAir(kC*(.8+.4*n),w),a*smoothstep(1.,.2,d)*smoothstep(.2,.7,n+.3*(1.-d)));}`
      : 'uniform vec3 kC;varying vec2 q;varying float a,h;void main(){float d=length(q);vec3 c=mix(vec3(1.,.86,.5),kC,smoothstep(.0,.45,h));c=mix(c,vec3(.45,.05,.02),smoothstep(.5,1.,h));gl_FragColor=vec4(c*a*smoothstep(1.,.25,d)*1.5,1.);}',
  }), order);
}

/**
 * Starts something huge when the rider comes near its place, so that it passes at
 * the right moment. go(u, dt) gets how far along it is, 0 to 1.
 */
export function journey(ticks, { at, lead, seconds, wait = 0, again = true }, go) {
  let u = 0;
  let on = false;
  ticks.push((t, dt, y, pos, d) => {
    const ahead = at - d;
    if (!on && ahead < lead && ahead > -lead * 0.3) on = true;
    if (again && Math.abs(ahead) > lead * 1.8) [on, u] = [false, 0];
    u = Math.min(1, u + (dt / seconds) * (on ? 1 : wait * (u < 0.12)));
    go(u, dt, t, ahead);
  });
}

/** Heights over the course that stay free all along it: for what flies with the rider. */
export function lane(way, { up = 2700, radius = 500, step = 900 }) {
  const list = Array.from({ length: Math.ceil(way.length / step) + 1 }, (_, i) => {
    const s = way.at(i * step);
    for (const more of [0, 900, 1800, 3200, 5000]) {
      const y = s.p.y + up + more;
      if (way.around(s.p.x, s.p.z, radius + 600).every(({ p }) => Math.hypot(p[0] - s.p.x, p[2] - s.p.z) > radius + 600 || p[1] + 2000 < y - radius || p[1] - 2200 > y + radius)) return up + more;
    }
    return up + 7000;
  });
  const even = list.map((_, i) => Math.max(...list.slice(Math.max(0, i - 2), i + 3)));
  return (d) => {
    const k = clamp(d / step, 0, even.length - 1.001);
    const i = Math.floor(k);
    return mix(even[i], even[i + 1] ?? even[i], smooth(0, 1, k - i));
  };
}

export { TAU, seeds, quad, drawn };

/** Decks close beside the course where people stand and cheer, each with a flag. */
export function gallery(way, soup, { unit, deck, trim, coats, flags, every = 4200, kind = 0, seed = 8, deep = 9000, lit = 0, glow = 0, ground = null }) {
  const r = dice(seed + 90);
  const [people, cloths] = [[], []];
  for (const s of besides(way, { every, off: [1400, 2100], radius: 430, low: -deep, high: 1100, room: 520, seed })) {
    const p = s.p.clone().add(v(0, -250 - s.r * 500, 0));
    const face = s.right.clone().multiplyScalar(-s.side);
    const turn = Math.atan2(face.x, face.z);
    const wide = v(face.z, 0, -face.x);
    const at = (x, y, z) => p.clone().addScaledVector(wide, x).addScaledVector(face, z).add(v(0, y, 0));
    const foot = ground ? Math.min(deep, Math.max(200, p.y - ground(p.x, p.z) + 100)) : deep;
    soup.add(unit, at(0, -50, 0), { turn, scale: [820, 50, 420], colour: deck, kind });
    soup.add(unit, at(0, -90, 0), { turn, scale: [700, 40, 300], colour: trim, kind });
    soup.add(unit, at(0, -foot, 0), { turn, scale: [110, foot - 90, 110], colour: deck, kind });
    soup.add(unit, at(0, 75, 200), { turn, scale: [820, 12, 12], colour: trim });
    for (let k = -4; k <= 4; k++) soup.add(unit, at(k * 100, 0, 200), { turn, scale: [10, 78, 10], colour: trim });
    soup.add(unit, at(-370, 0, -150), { scale: [16, 760, 16], colour: trim });
    cloths.push({ p: at(-370, 750, -150), turn: 0.6 });
    for (let k = 0; k < 13; k++) people.push({ p: at((k / 12 - 0.5) * 740, 0, k % 3 ? 130 : 20 - r() * 100), yaw: turn + (r() - 0.5) * 0.6 });
  }
  const out = new THREE.Group();
  if (people.length) out.add(crowd(people, { size: 120, coats, lit }), cloth(cloths, flags, { wide: 460, tall: 170, glow }));
  return out;
}
