// The painterly suit. One tile of real brush strokes, made at the start, is laid
// over everything: it breaks up colour, bends the light and frays the clouds.
import * as THREE from 'three';
import { own, setRanges, twoWays } from './lod.js';
import { AIR, Soup, air, clamp, dice, dress, fbm, mix, paintedRamps, rgb, smooth, v } from './kit.js';
import { birds, fall, parade, shapes } from './worlds.js';
import { gallery } from './life.js';
import { banners } from './depth.js';

const TAU = Math.PI * 2;

// --- Brushwork -------------------------------------------------------------------
let tile;
/** red: how light a stroke is. green: warm or cool. blue: bristles. Repeats without a seam. */
export function strokes() {
  if (tile) return tile;
  const n = 512;
  const r = dice(11);
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, n, n);
  g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const t = i / 1500;
    const [x, y] = [r() * n, r() * n];
    const [long, wide] = [mix(90, 26, t) * (0.7 + r() * 0.7), mix(26, 6, t) * (0.7 + r() * 0.6)];
    const a = 0.5 + Math.sin((x / n) * TAU) * 0.35 + Math.cos((y / n) * TAU) * 0.35 + (r() - 0.5) * 0.7;
    const [light, warm] = [70 + r() * 125, 70 + r() * 125];
    const [dx, dy] = [Math.cos(a) * long, Math.sin(a) * long];
    const bend = (r() - 0.5) * long * 0.5;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      const [px, py] = [x + ox, y + oy];
      if (px < -120 || py < -120 || px > n + 120 || py > n + 120) continue;
      // A brush is a row of bristles, each with a little more or less paint.
      const hairs = Math.max(4, Math.round(wide / 2.2));
      for (let k = 0; k < hairs; k++) {
        const o = (k / (hairs - 1) - 0.5) * wide;
        const [nx, ny] = [-Math.sin(a) * o, Math.cos(a) * o];
        const h = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453;
        const f = h - Math.floor(h);
        g.strokeStyle = `rgba(${Math.round(light + (f - 0.5) * 46)},${Math.round(warm)},${Math.round(60 + f * 150)},${0.55 + f * 0.35})`;
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(px + nx, py + ny);
        g.quadraticCurveTo(px + nx + dx / 2 - Math.sin(a) * bend, py + ny + dy / 2 + Math.cos(a) * bend, px + nx + dx * (0.85 + f * 0.25), py + ny + dy * (0.85 + f * 0.25));
        g.stroke();
      }
    }
  }
  tile = new THREE.CanvasTexture(c);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.anisotropy = 4;
  tile.dispose = () => {}; // kept between worlds
  return tile;
}

export const BRUSH = `uniform sampler2D tB;
vec3 brushAt(vec3 w,vec3 n,float s){vec3 m=pow(abs(n),vec3(4.));m/=m.x+m.y+m.z;vec3 c=vec3(0.);
  // What weighs too little to see is not looked up.
  if(m.x>.01)c+=texture2D(tB,w.zy/s).rgb*m.x;if(m.y>.01)c+=texture2D(tB,w.xz/s).rgb*m.y;if(m.z>.01)c+=texture2D(tB,w.xy/s).rgb*m.z;return c;}
vec3 laid(vec3 c,vec3 b,float k){ // warm paint in the light strokes, cool in the dark ones
  float l=(b.r-.5)*2.,h=(b.g-.5)*2.;c*=1.+l*k;c=mix(c,c*vec3(1.16,1.,.80),clamp(h*k*1.6,0.,1.));return mix(c,c*vec3(.80,.94,1.24),clamp(-h*k*1.6,0.,1.));}`;

/**
 * Paint over a colour per vertex. tint.a as in kit.js: above 0.9 it shines; 0.2 is masonry; 0.42 is leaves.
 * A phone cannot skip what lies hidden behind a surface that may have holes, so whatever
 * has no leaves is painted by a twin that never leaves a pixel out (`solid`).
 */
export function brushed({ leaves = true, ...look } = {}) {
  const solid = brush(look, false);
  if (!leaves) return solid;
  const m = brush(look, true);
  m.solid = solid;
  return m;
}

function brush({ size = 900, amount = 0.42, key = 'brushed', rim = 0.5, head = '', more = '', ...rest }, leaves) {
  return dress(new THREE.MeshLambertMaterial(rest), {
    key: `${key}${size}${amount}${rim}${leaves ? '' : 'solid'}`,
    vertex: 'attribute vec4 tint;varying vec4 vT;',
    move: 'vT=tint;',
    head: `varying vec4 vT;${BRUSH}${head}vec3 bs;`,
    uniforms: { tB: { value: strokes() } },
    body: `vec3 bn=normalize(vWN);bs=brushAt(vW,bn,${size.toFixed(1)});
      ${leaves ? `float leafy=step(.35,vT.a)*step(vT.a,.5);if(leafy>.5){ // leaves: dabs of paint, thinning out at the edge
        bs=mix(bs,brushAt(vW*1.7,bn,${(size * 0.62).toFixed(1)}),.65);float turned=abs(dot(bn,normalize(vW-cameraPosition)));
        if(turned<.62*smoothstep(.36,.68,bs.r*.55+bs.b*.45)+.05)discard;}` : 'const float leafy=0.;'}vec3 big=brushAt(vW+300.,bn,${(size * 4.3).toFixed(1)});
      vec3 c=pow(vT.rgb,vec3(2.2));float shine=step(.9,vT.a);
      if(vT.a>.1&&vT.a<.3&&abs(bn.y)<.6){ // carved blocks, their joints drawn by hand
        vec2 q=vec2(dot(vW.xz,normalize(vec2(-bn.z,bn.x)+1e-4)),vW.y)/vec2(270.,135.)+(bs.rg-.5)*.10;q.x+=.5*mod(floor(q.y),2.);
        vec2 f=abs(fract(q)-.5);float px=max(fwidth(q.x),fwidth(q.y));float j=max(smoothstep(.465,.49,f.x),smoothstep(.43,.48,f.y))*(1.-smoothstep(.1,.35,px));
        c*=(.86+.28*hash1(floor(q)))*(1.-.42*j);}
      c=laid(laid(c,big,${(amount * 0.8).toFixed(2)}),bs,${amount.toFixed(2)}+.45*leafy);
      ${more}light+=c*shine*1.25;diffuseColor.rgb=c*(1.-shine);`,
    normal: `normal=normalize(normal+(viewMatrix*vec4((bs.rbg-.5)*(.55+1.3*leafy),0.)).xyz);`,
    glow: `float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5);float to=pow(max(0.,dot(normalize(vW-cameraPosition),uSun)),2.);outgoingLight+=pow(uNear,vec3(2.2))*edge*(.12+to)*${rim.toFixed(2)}*(1.-step(.9,vT.a));`,
  });
}

/** Clouds you could paint: light on the side of the sun, cool shade below, frayed all over. */
function cloudMaterial(light, shade) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, tB: { value: strokes() }, kL: { value: rgb(light) }, kS: { value: rgb(shade) } },
    vertexShader: `varying vec3 w,n;void main(){vec4 p=vec4(position,1.);vec3 m=normal;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;m=mat3(instanceMatrix)*m;
      #endif
      p=modelMatrix*p;w=p.xyz;n=normalize(mat3(modelMatrix)*m);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `${AIR}${BRUSH}uniform vec3 kL,kS;varying vec3 w,n;void main(){
      vec3 m=normalize(n);vec3 b=brushAt(w,m,2600.),b2=brushAt(w,m,900.);vec3 d=normalize(w-cameraPosition);
      m=normalize(m+(b-.5)*1.1+(b2-.5)*.5);float l=dot(m,uSun)*.5+.5;l=smoothstep(.25,.82,l+.18*m.y);
      vec3 c=mix(kS,kL,l);float e=pow(1.-abs(dot(normalize(n),d)),2.);c=mix(c,uNear,e*(.25+.6*pow(max(0.,dot(d,uSun)),3.)));
      gl_FragColor=vec4(inAir(laid(c,b2,.12),w),1.);}`,
  });
}

export const paintedSky = (w) => {
  const c = (x) => ({ value: rgb(x) });
  const s = w.sky;
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...air, tB: { value: strokes() }, kH: c(s.high), kM: c(s.mid), kL: c(s.light), kD: c(s.shade), kO: c(s.orb) },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader: `${AIR}${BRUSH}uniform vec3 kH,kM,kL,kD,kO;varying vec3 d;
      float puff(vec2 p){return fbm2(p)+.35*fbm2(p*2.9+7.);}
      void main(){vec3 n=normalize(d);float h=n.y;vec2 u=n.xz/(abs(h)+.28);vec3 b=texture2D(tB,u*.55).rgb,b2=texture2D(tB,u*1.7+.3).rgb;
        float hh=h+(b.r-.5)*.09;vec3 a=airAt(n);vec3 c=mix(a,kM,smoothstep(.0,.30,hh));c=mix(c,kH,smoothstep(.22,.8,hh));
        float s=dot(n,uSun),r=acos(clamp(s,-1.,1.))+(b.r-.5)*.03;
        c=mix(c,uNear,${(s.halo ?? 0.5).toFixed(2)}*exp(-r*2.2));
        ${s.stars ? `vec3 g=n*95.,id=floor(g);float st=step(.984,hash1(id.xy+id.z*7.3))*smoothstep(.42,.05,length(fract(g)-.5))*smoothstep(.1,.4,h);c+=st*.8*(.6+.4*sin(uTime*1.5+id.x));` : ''}
        c=laid(c,b,.07);
        ${s.orbSize ? `float e=fwidth(r)+.002;float o=smoothstep(${s.orbSize.toFixed(3)}+e,${s.orbSize.toFixed(3)},r);vec2 mq=(n-uSun).xy*9.;c=mix(c,kO*(.84+.2*fbm2(mq*3.)+.12*(b2.r-.5)),o);` : ''}
        // Heaps of cloud, lit from where the light is.
        vec2 q=u*vec2(1.25,1.25)+(b.rg-.5)*.16+(b2.rg-.5)*.06+uTime*.0035;if(h>-.02){float k=puff(q);vec2 to=normalize(uSun.xz-n.xz*.3+1e-3)*.16;
        float cover=smoothstep(${s.cover[0].toFixed(2)},${s.cover[1].toFixed(2)},k)*smoothstep(-.02,.10,h);
        if(cover>0.){float k2=puff(q+to);float l=clamp((k-k2)*2.6+.52+.4*s,0.,1.);vec3 cl=mix(kD,kL,smoothstep(.15,.85,l));cl=mix(cl,uNear,.45*pow(max(0.,s),6.));
        c=mix(c,laid(mix(a,cl,smoothstep(.0,.22,h)*.75+.25),b2,.13),cover);}}
        vec2 m=cameraPosition.xz+n.xz/max(.04,-h)*3200.;vec3 lb=texture2D(tB,m/9000.).rgb;if(h<0.){float heap=fbm2(m/2600.+vec2(uTime*.012,0.));
        vec3 low=laid(mix(kD,mix(uMist,kL,.5),smoothstep(.25,.7,heap+(lb.r-.5)*.4)),lb,.15);
        c=mix(c,mix(a,low,smoothstep(.02,-.3,h)),smoothstep(.0,-.12,h)*uFloor.w);}
        gl_FragColor=vec4(c+(hash1(gl_FragCoord.xy)-.5)/255.,1.);}`,
  });
};

export const brushRamps = (look, more = { head: '', body: '' }) => paintedRamps(look, 640, {
  key: `brush${more.key ?? ''}`, head: BRUSH + more.head, uniforms: { tB: { value: strokes() } },
  body: `if(q<1.5){vec2 bu=hop>.5?vW.xz/520.:vec2(vR.x/980.,vR.y*1.1);vec3 b=texture2D(tB,bu).rgb,b1=texture2D(tB,bu*.27+.4).rgb;c=laid(laid(c,b1,.30),b,.34);light*=.75+.5*b.r;}else c=laid(c,brushAt(vW,normalize(vWN),700.),.4);${more.body}`,
});

// --- Shapes ------------------------------------------------------------------------
function smoothed(g) {
  g.computeVertexNormals();
  const [p, m] = [g.attributes.position, g.attributes.normal];
  const id = (i) => `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`;
  const sums = new Map();
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(id(i)) ?? [0, 0, 0];
    sums.set(id(i), [s[0] + m.getX(i), s[1] + m.getY(i), s[2] + m.getZ(i)]);
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(id(i));
    const l = Math.hypot(...s) || 1;
    m.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  return g;
}
/** A soft uneven ball: treetops, bushes and clouds. */
const lump = (k, detail = 3, rough = 0.5) => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const s = 1 - rough / 2 + rough * 1.3 * fbm(x * 1.6 + k * 9 + z, y * 1.6 + z * 1.2 + 5, 3);
    p.setXYZ(i, x * s, y * s, z * s);
  }
  return smoothed(g);
};
/** A piece of land torn out of the ground: meadow on top, hanging rock below. */
const isle = (k) => {
  const [n, m] = [40, 15];
  const g = new THREE.CylinderGeometry(1, 1, 1, n, m, true);
  const p = g.attributes.position;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * TAU;
    const t = j / m;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wob = 0.72 + 0.56 * fbm(c * 1.5 + k * 7, s * 1.5 + 3, 3);
    let [r, y] = [0, 0];
    if (t < 0.34) {
      r = (t / 0.34) ** 0.8 * wob;
      y = 0.07 * (1 - (t / 0.34) ** 2) + 0.05 * (fbm(c * r * 3 + k, s * r * 3, 3) - 0.5);
    } else {
      const u = (t - 0.34) / 0.66;
      const jag = 0.7 + 0.7 * fbm(c * 3 + u * 2.2 + k * 3, s * 3 + u * 1.5, 3);
      r = wob * (1 - u) ** 0.75 * mix(1.03, jag, smooth(0, 0.25, u));
      y = -0.03 - 1.45 * u ** 1.15 * (0.8 + 0.4 * fbm(c * 2 + k, s * 2, 2));
    }
    p.setXYZ(j * (n + 1) + i, c * r, y, s * r);
  }
  const out = smoothed(g);
  // Whichever way the grid was wound, the meadow faces up.
  if (out.attributes.normal.getY((n + 1) * 2) < 0) {
    const q = out.attributes.normal;
    for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i));
    out.index.array.reverse();
  }
  return out;
};
const trunk = (k) => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 22, 16, true).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const root = Math.max(0, 1 - y / 0.22) ** 2;
    const r = (0.62 + 0.38 * (1 - y)) * (1 + 0.16 * Math.sin(a * 5 + k + y * 5) + 0.09 * Math.sin(a * 9 - y * 7)) + root * (0.7 + 0.7 * Math.max(0, Math.sin(a * 5 + k)));
    const lean = Math.sin(y * 3 + k) * 0.5;
    p.setXYZ(i, x * r + lean, y, z * r + Math.cos(y * 2.4 + k) * 0.4);
  }
  return smoothed(g);
};

let forms;
export const F = () => (forms ??= {
  ...shapes(), isle: [0, 1, 2, 3].map(isle), leaf: [0, 1, 2].map((k) => lump(k, 2, 0.6)), cloud: [4, 5, 6].map((k) => lump(k, 4, 0.75)), puff: [4, 5, 6].map((k) => twoWays(lump(k, 4, 0.75), lump(k, 2, 0.75), 3)), trunk: [0, 2, 4].map(trunk),
  stem: new THREE.CylinderGeometry(0.6, 1, 1, 8, 1, true).translate(0, 0.5, 0), cone: new THREE.ConeGeometry(1, 1, 20).translate(0, 0.5, 0), ball: new THREE.SphereGeometry(1, 10, 7), cap: new THREE.SphereGeometry(1, 16, 5, 0, TAU, 0, Math.PI / 2), disc: new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, 0.5, 0),
  balloon: new THREE.LatheGeometry([[0.001, -1.25], [0.22, -1.22], [0.42, -0.95], [0.82, -0.45], [1, 0.05], [0.92, 0.5], [0.62, 0.84], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 32),
});

/** Banks of cloud beside and below the course, instanced. */
function banks(way, material, { every = 420, near = 3400, far = 17000, low = -2400, high = -500, size = [900, 2600], seed = 3, flat = 0.55 }) {
  const r = dice(seed);
  const out = new THREE.Group();
  const list = [];
  for (let d = 0; d < way.length; d += every) {
    const s = way.beside(d + r() * every, (r() < 0.5 ? -1 : 1) * mix(near, far, r() ** 1.4), mix(low, high, r()));
    const big = mix(size[0], size[1], r());
    if (!way.clear(s.p, big * 1.5, s.p.y - big, s.p.y + big * 1.2, 1300)) continue;
    for (let k = 0; k < 3; k++) {
      const a = r() * TAU;
      const g = big * (k ? 0.45 + r() * 0.4 : 1);
      list.push([s.p.clone().add(v(Math.cos(a) * big * (k ? 1 : 0), -g * 0.1 * k, Math.sin(a) * big * (k ? 1 : 0))), g, r() * TAU]);
    }
  }
  // In stretches, so that what is far behind is never drawn.
  const cells = new Map();
  for (const q of list) {
    const id = `${Math.round(q[0].x / 10000)} ${Math.round(q[0].z / 10000)}`;
    cells.set(id, [...(cells.get(id) ?? []), q]);
  }
  for (const [i, cell] of [...cells.values()].entries()) {
    const { geo, ranges } = F().puff[i % 3];
    const m = new THREE.InstancedMesh(own(geo), material, cell.length);
    setRanges(m, ranges);
    cell.forEach(([p, g, turn], k) => m.setMatrixAt(k, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn), v(g * 1.25, g * flat, g))));
    m.computeBoundingSphere();
    out.add(m);
  }
  return out;
}

const pick = (list, r) => list[(r() * list.length) | 0];

// --- Golden Isles ----------------------------------------------------------------------
export const isles = {
  level: 'w1-1', name: 'Golden Isles', style: 'Painterly', about: 'Floating meadows in the last warm light',
  sky: { high: '#3f6fc0', mid: '#86a9d8', light: '#fff3d2', shade: '#a78fb8', orb: '#fff6d6', orbSize: 0.05, halo: 0.75, cover: [0.62, 0.74] },
  sunAt: [-0.42, 0.30, -0.86], sunColour: '#ffd08a', sunLight: 3.3, hemi: ['#a9b8f0', '#c98f8a', 1.5],
  near: '#ffd79a', far: '#c3b4d6', mist: '#e9cfc4', dens: 0.0000185, floor: [-2500, 1500, 0.9],
  ramp: { face: '#f0a35c', face2: '#ffc584', edge: '#fff0cf', keel: '#a65f5c', seam: '#b8654a', boost: '#fff2b0', hop: '#4f9c9a', hop2: '#74bdb0', seamAmount: 0.45 },
  gate: '#ffd37a', theme: 'arcadia',
  horizon: [
    { far: 36000, high: 9000, up: -2600, kind: 'clouds', size: 1.4, colour: '#f3cfc0', haze: 0.18 },
    { far: 90000, high: 34000, up: -6000, kind: 'peaks', size: 0.8, colour: '#8f7fb4', haze: 0.34 },
    { far: 200000, high: 105000, up: -16000, kind: 'peaks', size: 0.6, colour: '#a493c4', haze: 0.55 },
  ], streaks: ['#fff1cf'],
  specks: { count: 130, size: 6, colour: '#ffe7a8', wind: [70, -25, 60], glow: 1, alpha: 0.8 },
  skyMaterial() { return paintedSky(this); },
  rampMaterial() { return brushRamps(this.ramp); },
  build({ way, group, ticks }) {
    const r = dice(21);
    const soup = new Soup();
    const G = F();
    const GOLD = ['#e8a23a', '#d9772f', '#f0c04e', '#a9a23c', '#c65a3c'];
    const [STONE, ROOF] = ['#f3d9b1', '#c8553d'];
    const tree = (p, s) => {
      const c = pick(GOLD, r);
      soup.add(G.stem, p, { scale: [s * 0.16, s * 1.5, s * 0.16], colour: '#6b4238' });
      for (let k = 0; k < 4; k++) {
        const a = k * 2.2 + r();
        const q = k ? 0.5 : 0;
        soup.add(pick(G.leaf, r), p.clone().add(v(Math.cos(a) * s * q, s * (1.7 + (k ? r() * 0.4 : 0.55)), Math.sin(a) * s * q)), { turn: a, scale: s * (k ? 0.62 : 0.8), colour: k % 3 === 2 ? pick(GOLD, r) : c, kind: 0.42 });
      }
    };
    const sails = [];
    const windmill = (p, s, turn) => {
      soup.add(G.stem, p, { scale: [s * 0.55, s * 2, s * 0.55], colour: STONE, kind: 0.2 });
      soup.add(G.cone, p.clone().add(v(0, s * 2, 0)), { scale: [s * 0.46, s * 0.7, s * 0.46], colour: ROOF });
      sails.push({ p: p.clone().add(v(Math.sin(turn) * s * 0.55, s * 1.95, Math.cos(turn) * s * 0.55)), s, turn });
    };
    const house = (p, s, turn) => {
      soup.add(G.unit, p, { turn, scale: [s, s * 0.8, s * 0.8], colour: STONE, kind: 0.2 });
      soup.add(G.cone, p.clone().add(v(0, s * 0.78, 0)), { turn: turn + Math.PI / 4, scale: [s * 0.85, s * 0.65, s * 0.75], colour: ROOF });
      soup.add(G.unit, p.clone().add(v(Math.sin(turn) * s * 0.39, s * 0.3, Math.cos(turn) * s * 0.39)), { turn, scale: [s * 0.16, s * 0.22, s * 0.06], colour: '#ffdf8a', kind: 1 });
    };
    const taken = [];
    const land = (p, size, k) => {
      const shape = G.isle[k % 4];
      const turn = r() * TAU;
      soup.add(shape, p, { turn, scale: [size, size * 0.85, size], colour: (x, y, z, nx, ny) => (ny > 0.55 && y > -0.09 ? (fbm(x * 4 + k, z * 4, 2) > 0.42 ? '#a8a848' : '#d0b34e') : y > -0.14 ? '#b98a58' : ny > 0.3 ? '#a9785e' : y < -0.8 ? '#7d5a78' : '#94685f') });
      const spots = [];
      const put = (q, f) => {
        const a = r() * TAU;
        const s = p.clone().add(v(Math.cos(a) * size * q, size * 0.03 * (1 - q), Math.sin(a) * size * q));
        if (spots.some((o) => o.distanceTo(s) < size * 0.2)) return;
        spots.push(s);
        f(s, a);
      };
      if (k % 3 === 0) put(0.15, (s) => windmill(s, size * 0.27, 0.3));
      if (k % 3 === 1) for (let i = 0; i < 4; i++) put(0.2 + r() * 0.3, (s, a) => house(s, size * 0.13, a));
      for (let i = 0; i < 9; i++) put(0.25 + r() * 0.42, (s) => tree(s, size * mix(0.07, 0.15, r())));
    };
    for (let i = 0, n = 0; i < way.length / 230; i++) {
      const size = mix(700, 2700, r() ** 1.7);
      const s = way.beside(i * 230, (r() < 0.5 ? -1 : 1) * mix(2600, 12500, r()), mix(-1500, 900, r()));
      if (!way.clear(s.p, size * 1.25, s.p.y - size * 1.5, s.p.y + size * 1.1) || taken.some((q) => q.p.distanceTo(s.p) < (size + q.size) * 1.35 + 900)) continue;
      taken.push({ p: s.p, size });
      land(s.p, size, n);
      if (n++ % 3 === 0) {
        const at = way.at(i * 230).p;
        const a = Math.atan2(at.x - s.p.x, at.z - s.p.z);
        const w = fall(size * 0.22, size * 2.4, '#fff2df');
        w.position.copy(s.p).add(v(Math.sin(a) * size * 0.98, -size * 0.02, Math.cos(a) * size * 0.98));
        w.rotation.y = a;
        group.add(w);
      }
    }
    // An old arcade comes and goes beside the course.
    let side = 1;
    for (let d = 5000; d < way.length; d += 21000, side = -side) {
      parade(way, { from: d, to: d + 8500, side, off: 2150, step: 984, radius: 520, up: -2080, high: 700 }, (s, i) => {
        if (i === 3) return;
        const turn = s.yaw + Math.PI / 2;
        soup.add(G.arch, s.p, { turn, scale: 80, colour: STONE, kind: 0.2 });
        for (const k of [-416, 416]) soup.add(G.unit, s.p.clone().addScaledVector(s.ahead, k).add(v(0, -3000, 0)), { turn, scale: [272, 3010, 272], colour: '#e2bd97', kind: 0.2 });
        if (i % 3 === 1) soup.add(pick(G.leaf, r), s.p.clone().add(v(0, 1980, 0)), { scale: [260, 120, 170], turn, colour: pick(GOLD, r), kind: 0.42 });
      });
    }
    // The great isle ahead, with its tree. The same again past the end.
    const giant = (p, s) => {
      soup.add(G.isle[1], p, { scale: [s, s, s], colour: (x, y, z, nx, ny) => (ny > 0.55 && y > -0.09 ? '#b8a94a' : y > -0.14 ? '#b98a58' : y < -0.8 ? '#7d5a78' : '#94685f') });
      soup.add(G.trunk[1], p.clone().add(v(0, -s * 0.02, 0)), { scale: [s * 0.13, s * 1.05, s * 0.13], colour: '#7a4c40' });
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4;
        const q = k ? 0.22 + 0.3 * ((k * 0.618) % 1) : 0;
        soup.add(G.cloud[k % 3], p.clone().add(v(Math.cos(a) * q * s, s * (1.05 + 0.35 * (1 - q * 1.6)), Math.sin(a) * q * s)), { turn: a, scale: [s * 0.3, s * 0.24, s * 0.3], colour: GOLD[k % 3], kind: 0.42 });
      }
      for (const a of [0.4, 2.1, 4.4]) house(p.clone().add(v(Math.cos(a) * s * 0.5, s * 0.03, Math.sin(a) * s * 0.5)), s * 0.07, a);
    };
    const first = way.at(0);
    giant(way.landmark(first, 30000, 1500, -2500, 6500, -9500, 9500), 6200);
    const end = way.at(way.length);
    giant(end.p.clone().addScaledVector(end.ahead, 9000).add(v(0, -1700, 0)), 2600);
    group.add(gallery(way, soup, { unit: G.unit, deck: '#b9835c', trim: '#fff0d2', coats: ['#d2573f', '#fbe3b6', '#3f8f95', '#7a5aa0'], flags: ['#d2573f', '#f0c04e', '#3f8f95'] }));
    group.add(banners(way, soup, G.unit, { colours: ['#d2573f', '#fbe3b6', '#3f8f95'], pole: '#8a5a48', every: 2600, wide: 560, tall: 190 }));
    const material = brushed({});
    soup.build(material, group);
    // Sails that turn and balloons that drift.
    const blades = new Soup(1e9);
    for (let k = 0; k < 4; k++) blades.add(G.unit, v(0, 0, 0), { tip: [0, (k * Math.PI) / 2], scale: [0.17, 1.15, 0.02], colour: k % 2 ? '#fff0d2' : '#f6d9a8' });
    const sail = new THREE.Group();
    blades.build(material, sail);
    for (const { p, s, turn } of sails) {
      const m = new THREE.Mesh(sail.children[0].geometry, material);
      m.position.copy(p);
      m.scale.setScalar(s);
      m.rotation.set(0, turn, 0, 'YXZ');
      m.castShadow = true;
      group.add(m);
      ticks.push((t) => (m.rotation.z = t * 0.5 + p.x));
    }
    const STRIPES = [['#d2573f', '#fbe3b6'], ['#3f8f95', '#f7e6bd'], ['#7a5aa0', '#ffd08a']];
    const bags = STRIPES.map(([a, b]) => {
      const one = new Soup(1e9);
      one.add(G.balloon, v(0, 0, 0), { colour: (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 12 + 0.01) % 2 ? a : b) });
      one.add(G.unit, v(0, -1.75, 0), { scale: [0.3, 0.22, 0.3], colour: '#7a4a34' });
      for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) one.add(G.unit, v(x, -1.55, z), { scale: [0.012, 0.4, 0.012], colour: '#5a3a30' });
      const g = new THREE.Group();
      one.build(material, g);
      return g.children[0].geometry;
    });
    for (let d = 3000, i = 0; d < way.length; d += 3600, i++) {
      const size = mix(260, 620, r());
      const s = way.beside(d, (r() < 0.5 ? -1 : 1) * mix(1900, 6000, r()), mix(300, 1900, r()));
      if (!way.clear(s.p, size * 1.2, s.p.y - size * 2, s.p.y + size)) continue;
      const m = new THREE.Mesh(bags[i % 3], material);
      m.scale.setScalar(size);
      m.position.copy(s.p);
      m.castShadow = true;
      group.add(m);
      ticks.push((t) => m.position.set(s.p.x + Math.sin(t * 0.09 + i) * 160, s.p.y + Math.sin(t * 0.21 + i * 2) * 90, s.p.z));
    }
    group.add(banks(way, cloudMaterial('#fff1d0', '#b19bc4'), {}));
    group.add(birds(Array.from({ length: Math.round(way.length / 1100) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 6000, 300 + r() * 1500); return { p: s.p, r: 300 + r() * 900 }; }), '#5b3b52', 55));
  },
};

// --- Moonwood -----------------------------------------------------------------------------
export const moonwood = {
  level: 'w3-3', name: 'Moonwood', style: 'Painterly', about: 'Giant trees and lanterns under a huge moon',
  sky: { high: '#0f1f4a', mid: '#23477c', light: '#7fa6c9', shade: '#243b68', orb: '#fff3cf', orbSize: 0.17, halo: 0.42, stars: 1, cover: [0.70, 0.86] },
  sunAt: [0.22, 0.36, -0.9], sunColour: '#b9d2ff', sunLight: 2.3, hemi: ['#5a83c8', '#2c5a62', 1.55],
  near: '#8fc0d6', far: '#2a4a78', mist: '#3f7f8f', dens: 0.0000285, floor: [-2100, 1500, 0.95],
  ramp: { face: '#5c55a6', face2: '#8478cc', edge: '#ffd48a', keel: '#2b2c5e', seam: '#2f2f6c', boost: '#7ff0d8', hop: '#c9763f', hop2: '#f0a45c', seamAmount: 0.4, glow: 0.35, self: 0.1 },
  gate: '#ffd48a', theme: 'nightline',
  horizon: [
    { far: 30000, high: 11000, up: -2200, kind: 'hills', size: 1.7, colour: '#1f4668', haze: 0.2 },
    { far: 90000, high: 38000, up: -6000, kind: 'peaks', size: 0.8, colour: '#2a507c', haze: 0.42 },
  ], streaks: ['#bfe6ff'], handLight: 0.85,
  specks: { count: 190, size: 7, colour: '#ffe08a', wind: [22, 16, 18], glow: 1, alpha: 0.95 },
  skyMaterial() { return paintedSky(this); },
  rampMaterial() { return brushRamps(this.ramp); },
  build({ way, group }) {
    const r = dice(5);
    const soup = new Soup();
    const G = F();
    const LEAF = ['#2f8583', '#3f9c86', '#33709c', '#5468b4', '#58b08a'];
    const taken = [];
    const free = (p, size) => taken.every((q) => Math.hypot(q[0].x - p.x, q[0].z - p.z) > size + q[1] || Math.abs(q[0].y - p.y) > 9000);
    const caps = (p, size, n, up) => {
      for (let k = 0; k < n; k++) {
        const a = r() * TAU;
        const s = size * mix(0.35, 0.8, r());
        const at = p.clone().add(v(Math.cos(a) * size * 0.75, up + (r() - 0.35) * 2600, Math.sin(a) * size * 0.75));
        const lit = r() < 0.55;
        soup.add(G.cap, at, { scale: [s, s * 0.42, s], colour: lit ? pick(['#6ff0d0', '#ffb765', '#8fd0ff'], r) : '#d06a5a', kind: lit ? 1 : 0 });
        soup.add(G.disc, at.clone().add(v(0, -s * 0.07, 0)), { scale: [s * 0.96, s * 0.07, s * 0.96], colour: '#f3e2c4' });
      }
    };
    const giants = [];
    for (let i = 0; i < way.length / 330; i++) {
      const near = r() < 0.45;
      const size = near ? mix(230, 420, r()) : mix(420, 1050, r());
      const s = way.beside(i * 330, (r() < 0.5 ? -1 : 1) * (near ? mix(1750, 3000, r()) : mix(3600, 13000, r())));
      const base = s.p.y - 5200;
      const high = near ? 7600 + r() * 1800 : 9200 + r() * 4200;
      if (!way.clear(s.p, size * 1.9, base, base + high, 900) || !free(s.p, size * 1.4)) continue;
      taken.push([s.p, size * 1.4]);
      const foot = s.p.clone().setY(base);
      soup.add(G.trunk[i % 3], foot, { turn: r() * TAU, scale: [size, high, size], colour: near ? '#4a4378' : '#37477c' });
      caps(s.p, size, near ? 4 : 2, 0);
      for (let k = 0; k < 8; k++) {
        const a = r() * TAU;
        const q = size * mix(1, 3.4, r());
        const g = size * mix(1.1, 2.1, r());
        const at = foot.clone().add(v(Math.cos(a) * q, high * mix(0.78, 1.08, r()), Math.sin(a) * q));
        // The crowns stay out of the riders' way and leave the moon to be seen.
        if (way.clear(at, g, at.y - g, at.y + g, 700)) soup.add(pick(G.leaf, r), at, { turn: a, scale: [g, g * 0.6, g], colour: pick(LEAF, r), kind: 0.42 });
      }
      if (near) giants.push({ p: s.p, d: i * 330, size });
    }
    // Strings of lanterns from tree to tree, high over the course.
    for (let i = 1; i < giants.length; i++) {
      const [a, b] = [giants[i - 1], giants[i]];
      const [p, q] = [a.p.clone().add(v(0, 2300, 0)), b.p.clone().add(v(0, 2300, 0))];
      const far = p.distanceTo(q);
      if (far > 5200 || far < 900) continue;
      const n = Math.round(far / 260);
      const hangs = (t) => p.clone().lerp(q, t).add(v(0, -Math.sin(t * Math.PI) * 330, 0));
      if (!Array.from({ length: 13 }, (_, k) => hangs(k / 12)).every((x) => way.around(x.x, x.z, 600).every(({ p: o }) => x.y - o[1] > 1500 || x.y - o[1] < -2500))) continue;
      let last = p;
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const at = hangs(t);
        const d = at.clone().sub(last);
        soup.add(G.unit, last, { turn: Math.atan2(d.x, d.z), tip: [Math.PI / 2 - Math.asin(d.y / d.length()), 0], scale: [7, d.length(), 7], colour: '#1b2148' });
        if (k < n) {
          soup.add(G.ball, at.clone().add(v(0, -62, 0)), { scale: [44, 56, 44], colour: pick(['#ffc46b', '#ffdf9a', '#ff9d62'], r), kind: 1 });
          soup.add(G.disc, at.clone().add(v(0, -14, 0)), { scale: [26, 14, 26], colour: '#2a2450' });
        }
        last = at;
      }
    }
    // Ferns and lit toadstools on hummocks that rise out of the mist.
    for (let i = 0; i < way.length / 520; i++) {
      const size = mix(500, 1500, r());
      const s = way.beside(i * 520, (r() < 0.5 ? -1 : 1) * mix(1500, 7000, r()), -2300 - r() * 500);
      if (!way.clear(s.p, size, s.p.y - size, s.p.y + size * 0.8, 500)) continue;
      soup.add(G.cloud[i % 3], s.p, { scale: [size, size * 0.42, size], colour: pick(LEAF, r) });
      for (let k = 0; k < 4; k++) {
        const a = r() * TAU;
        const at = s.p.clone().add(v(Math.cos(a) * size * 0.5, size * 0.3, Math.sin(a) * size * 0.5));
        const h = mix(140, 420, r());
        soup.add(G.stem, at, { scale: [h * 0.14, h, h * 0.14], colour: '#e9dcc8' });
        soup.add(G.cap, at.clone().add(v(0, h * 0.94, 0)), { scale: [h * 0.55, h * 0.42, h * 0.55], colour: pick(['#ff7f5c', '#6ff0d0', '#ffb765'], r), kind: k % 2 });
      }
    }
    group.add(gallery(way, soup, { unit: G.unit, deck: '#4a4378', trim: '#ffc46b', coats: ['#ffc46b', '#6ff0d0', '#d06a5a', '#d8d0f0'], flags: ['#ffc46b', '#6ff0d0'], lit: 0.25, glow: 0.3 }));
    soup.build(brushed({ size: 1000, amount: 0.5, rim: 0.6 }), group);
    group.add(banks(way, cloudMaterial('#8fc3cf', '#2c5876'), { low: -2900, high: -2100, size: [900, 2200], near: 1500, far: 12000, flat: 0.32, every: 520, seed: 8 }));
    group.add(birds(Array.from({ length: Math.round(way.length / 2200) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 4000, 500 + r() * 1300); return { p: s.p, r: 300 + r() * 700 }; }), '#0f1636', 60));
  },
};
