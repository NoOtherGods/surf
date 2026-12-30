// The realistic places: photo-scanned rock and stone, photographed skies that
// also light the scene, and water. Textures are CC0, see CREDITS.md.
import * as THREE from 'three';
import { AIR, RAMP_HEAD, Soup, air, clamp, dice, dress, fbm, mix, rgb, runsOf, smooth, v } from './kit.js';
import { terrain } from './land.js';
import { shapes, birds, specks } from './worlds.js';
import { gallery } from './life.js';

const loader = new THREE.TextureLoader();
async function image(name, { colour = true, repeat = true, r }) {
  const t = await loader.loadAsync(new URL(`./tex/${name}.webp`, import.meta.url).href);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
  } else {
    t.wrapS = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  return t;
}
export async function load(names, sky, r) {
  const list = await Promise.all([sky && image(sky, { colour: false, repeat: false, r }), ...names.flatMap((n) => [image(n, { r }), image(`${n}-n`, { colour: false, r })])]);
  const out = { sky: list[0], all: list.filter(Boolean) };
  names.forEach((n, i) => (out[n] = [list[1 + i * 2], list[2 + i * 2]]));
  return out;
}

/** Turns a photographed sky so that its sun is where the light comes from. */
const SKY = `
uniform sampler2D tSky;uniform float uSpin;
vec3 skyAt(vec3 n){return texture2D(tSky,vec2(atan(n.z,n.x)/6.2831853+.5+uSpin,asin(clamp(n.y,-1.,1.))/3.1415927+.5)).rgb;}`;
const skyUniforms = ({ assets }, w) => ({ tSky: { value: assets.sky }, uSpin: { value: w.photo.u - (Math.atan2(w.sunAt[2], w.sunAt[0]) / (2 * Math.PI) + 0.5) } });
const skyMaterial = (w, linear) => (kit) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...air, ...skyUniforms(kit, w) },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `${AIR}${SKY}varying vec3 d;void main(){vec3 n=normalize(d);vec3 s=skyAt(vec3(n.x,abs(n.y)+.004,n.z));
    ${linear ? `vec3 c=pow(s,vec3(2.2));float l=dot(c,vec3(.3,.5,.2));c*=1.+3.*smoothstep(.75,1.,l);c=mix(c,pow(uMist,vec3(2.2))*${linear.toFixed(2)},smoothstep(.05,-.1,n.y));gl_FragColor=vec4(c,1.);`
    : 'vec3 c=mix(s,airAt(n),.75*smoothstep(.13,-.01,n.y));gl_FragColor=vec4(c+(hash1(gl_FragCoord.xy)-.5)/255.,1.);'}}`,
});

/** Photo surfaces projected from the sides and from above, bent by their normal maps. */
export const TRI = `
void side(sampler2D t,sampler2D b,vec3 w,vec3 n,float s,out vec3 c,out vec3 k){
  vec2 m=pow(abs(n.zx),vec2(4.));m/=m.x+m.y+1e-4; // x: seen along z, y: seen along x
  // What weighs too little to change a pixel is not looked up.
  vec2 u=w.xy/s,q=w.zy/s;c=k=vec3(0.);
  if(m.x>.003){c=texture2D(t,u).rgb*m.x;vec2 a=texture2D(b,u).xy*2.-1.;k=vec3(a.x,a.y,0.)*m.x;}
  if(m.y>.003){c+=texture2D(t,q).rgb*m.y;vec2 e=texture2D(b,q).xy*2.-1.;k+=vec3(0.,e.y,e.x)*m.y;}}
void top(sampler2D t,sampler2D b,vec3 w,float s,out vec3 c,out vec3 k){vec2 u=vec2(w.x,-w.z)/s;c=texture2D(t,u).rgb;vec2 a=texture2D(b,u).xy*2.-1.;k=vec3(a.x,0.,-a.y);}
`;
export const BEND = 'normal=normalize((viewMatrix*vec4(normalize(normalize(vWN)*faceDirection+bend),0.)).xyz);';

/** Rock on what is steep, grass on what is not, wet and bare near the water. */
const groundMaterial = ({ assets: a }, { rock, grass, tint, green, sea = { value: -1e9 }, scale = 1500, line = 0.72 }) => dress(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
  key: `ground${rock}`,
  head: `${TRI}uniform sampler2D tR,nR,tG,nG,tC,nC;uniform vec3 kR,kG;uniform float uSea;vec3 bend;`,
  uniforms: { tR: { value: a[rock][0] }, nR: { value: a[rock][1] }, tG: { value: a[grass][0] }, nG: { value: a[grass][1] }, tC: { value: a.crag[0] }, nC: { value: a.crag[1] }, kR: { value: new THREE.Color(tint) }, kG: { value: new THREE.Color(green) }, uSea: sea },
  body: `vec3 n=normalize(vWN);vec3 c1,k1,c2,k2,c3,k3;float big=vnoise(vW.xz/2100.),mid=vnoise(vW.xz/520.+vW.y/700.);
    side(tR,nR,vW,n,${scale.toFixed(1)},c1,k1);vec3 far=texture2D(tR,(abs(n.x)>abs(n.z)?vW.zy:vW.xy)/${(scale * 5.3).toFixed(1)}).rgb;
    float l=dot(far,vec3(.33));c1=mix(vec3(dot(c1,vec3(.33))),c1,.55)*kR*(.55+l*1.7);
    float up=n.y+(mid-.5)*.22+(dot(c1,vec3(.33))-.25)*.25;
    float g=smoothstep(${line.toFixed(2)},${(line + 0.07).toFixed(2)},up);float s=smoothstep(${(line - 0.2).toFixed(2)},${(line - 0.08).toFixed(2)},up)*(1.-g);
    float wet=smoothstep(uSea+520.+300.*mid,uSea+120.,vW.y);g*=1.-wet;s*=1.-wet;
    // Gravel and grass only where they show: this ground fills half the screen.
    c2=k2=c3=k3=vec3(0.);
    if(s>0.&&g<1.){top(tC,nC,vW,1150.,c3,k3);c3=mix(vec3(dot(c3,vec3(.33))),c3,.7)*mix(kR,kG,.45)*1.15;}
    if(g>0.){top(tG,nG,vW,560.,c2,k2);vec3 g2=texture2D(tG,vec2(vW.x,-vW.z)/3900.).rgb;c2=c2*(.35+2.6*dot(g2,vec3(.33)))*mix(1.,.55,smoothstep(.45,.75,mid))*kG*(.75+.55*big);}
    vec3 c=mix(mix(c1,c3,s),c2,g);c*=1.-.55*wet;bend=mix(mix(k1,k3,s),k2*.7,g)*.9;
    diffuseColor.rgb=c;`,
  rough: 'roughnessFactor=mix(roughnessFactor,.45,wet);',
  normal: BEND,
});

/** Cut stone, concrete or plaster in any tint, for buildings. */
export const stoneMaterial = ({ assets: a }, name, { scale = 620, moss = 0, gain = 1, colour = 1 }) => dress(new THREE.MeshStandardMaterial({ roughness: 0.9 }), {
  key: `stone${name}${moss}${scale}`,
  vertex: 'attribute vec4 tint;varying vec4 vT;',
  move: 'vT=tint;',
  head: `${TRI}varying vec4 vT;uniform sampler2D tR,nR;vec3 bend;`,
  uniforms: { tR: { value: a[name][0] }, nR: { value: a[name][1] } },
  body: `vec3 n=normalize(vWN);vec3 c1=vec3(0.),k1=c1,c2=c1,k2=c1;float t=smoothstep(.55,.8,abs(n.y));
    if(t<1.)side(tR,nR,vW,n,${scale.toFixed(1)},c1,k1);if(t>0.)top(tR,nR,vW,${scale.toFixed(1)},c2,k2);
    vec3 c=mix(c1,c2,t);bend=mix(k1,k2,t)*.9;
    // The same stone once more, far larger, so that big walls never look tiled.
    vec3 g=texture2D(tR,(abs(n.x)>abs(n.z)?vW.zy:vW.xy)/${(scale * 6.7).toFixed(1)}+.37).rgb;float near=smoothstep(26000.,7000.,length(vW-cameraPosition));c=mix(g*1.05,c*(.5+1.35*dot(g,vec3(.33))),.35+.65*near);float m=vnoise(vW.xz/300.+vW.y/420.);
    c=mix(vec3(dot(c,vec3(.33))),c,${colour.toFixed(2)})*${gain.toFixed(2)};c*=pow(vT.rgb,vec3(2.2))*(.78+.45*m);
    ${moss ? `float mo=smoothstep(.35,.95,n.y+(m-.5)*1.1)*${moss.toFixed(2)};c=mix(c,vec3(.075,.10,.035)*(.6+c.g*3.),mo);` : ''}
    light+=pow(vT.rgb,vec3(2.2))*step(.9,vT.a)*3.;diffuseColor.rgb=c*(1.-step(.9,vT.a));`,
  normal: BEND,
});

/** Ramps as they would be built: slabs of stone or concrete, a worn stripe of paint, and a rail. */
export const rampMaterial = ({ assets: a }, name, look) => {
  const c = (x) => ({ value: new THREE.Color(x) });
  return dress(new THREE.MeshStandardMaterial({ roughness: look.rough ?? 0.75, side: THREE.DoubleSide }), {
    key: `realramp${name}${look.fire ?? 0}${look.slab}${look.shade ?? 1}`,
    vertex: 'attribute float part;varying vec2 vR;varying float vP;',
    move: 'vR=uv;vP=part;',
    head: `${RAMP_HEAD}${TRI}uniform sampler2D tR,nR;uniform vec3 kF,kE,kS,kB;vec3 bend;float paint;`,
    uniforms: { tR: { value: a[name][0] }, nR: { value: a[name][1] }, kF: c(look.face), kE: c(look.edge), kS: c(look.stripe), kB: c(look.boost ?? look.stripe) },
    body: `
      float hop=step(15.,vP),q=vP-20.*hop,boost=step(5.,q);q-=10.*boost;vec3 n=normalize(vWN);
      vec3 c,k;vec3 t2,b2;
      if(q<.5&&hop<.5){vec2 u=vec2(vR.x,vR.y*1050.)/${look.scale.toFixed(1)};c=texture2D(tR,u).rgb;vec2 b=texture2D(nR,u).xy*2.-1.;
        vec3 along=normalize(vec3(-n.z,0.,n.x)+1e-5),up=cross(along,n);up*=sign(up.y+1e-5);bend=(along*b.x+up*b.y)*.8;}
      else{c=k=t2=b2=vec3(0.);float t=smoothstep(.5,.8,abs(n.y));if(t<1.)side(tR,nR,vW,n,${look.scale.toFixed(1)},c,k);if(t>0.)top(tR,nR,vW,${look.scale.toFixed(1)},t2,b2);c=mix(c,t2,t);bend=mix(k,b2,t)*.8;}
      float big=vnoise(vec2(vR.x/900.,vR.y*3.)+7.),fine=dot(c,vec3(.33));
      c=mix(vec3(fine),c,${(look.colour ?? 0.8).toFixed(2)})*kF*(.8+.4*big)*${(look.gain ?? 1).toFixed(2)};paint=0.;
      if(q>1.5)c*=.62;
      else if(q>.5){c=mix(c,kE*(.6+.8*fine),.85);paint=.6;}
      else{
        // streaks where riders pass, joints between the slabs
        float rub=vnoise(vec2(vR.x/2600.,vR.y*46.));c*=.86+.2*rub;
        float row=hop>.5?0.:floor(vR.y*3.),px=vR.x/${look.slab.toFixed(1)}+.5*mod(row,2.),tone=hash1(vec2(floor(px),row+1.));
        c*=mix(.84+.32*tone,1.,smoothstep(.12,.5,fwidth(px)));
        float j=lineAt((fract(px+.5)-.5)*${look.slab.toFixed(1)},5.);if(hop<.5)j=max(j,lineAt((fract(vR.y*3.+.5)-.5)*350.,3.5));c*=1.-.6*j;
        ${look.fire ? `light+=vec3(1.5,.30,.04)*j*${look.fire.toFixed(2)}*(.55+.45*sin(uTime*1.7+floor(px)*2.1));` : ''}
        float wear=smoothstep(.12,.42,fine+.35*vnoise(vR*vec2(.012,30.))-.1);
        float rail=max(1.-smoothstep(.026,.026+fwidth(vR.y),vR.y),smoothstep(.974-fwidth(vR.y),.974,vR.y));
        float band=hop>.5?0.:smoothstep(.05,.05+fwidth(vR.y),vR.y)*(1.-smoothstep(.085,.085+fwidth(vR.y),vR.y));
        if(boost>.5){float w=fract(vR.x/420.-abs(vR.y-.5)*.9);band=max(band,step(.5,w)*step(.12,vR.y)*step(vR.y,.9));}
        if(hop>.5)band=step(.5,fract(vR.x/340.))*step(.1,vR.y)*step(vR.y,.9);
        paint=max(rail,band*wear);c=mix(c,kS*(.7+.6*fine),band*wear*.9);c=mix(c,kE*(.65+.7*fine),rail*.95);
      }
      // The side the sun never reaches still has to show the way: light from the sky and off the ground lifts it.
      c*=1.+${((look.shade ?? 1) - 1).toFixed(2)}*(1.-smoothstep(.0,.5,dot(n,uSun)));
      diffuseColor.rgb=c;`,
    rough: 'roughnessFactor=mix(roughnessFactor*(.85+.3*fine),.42,paint);',
    normal: BEND,
  });
};

/** Legs under the ramps, down to whatever ground there is. */
export function legs({ map, way }, ground, put, every = 2600) {
  for (const run of runsOf(map)) {
    if (run.mover) continue;
    let since = every * 0.6;
    run.list.forEach(({ a, b }) => {
      const [p, q] = [a, b].map((r) => v(...r[0]).add(v(...(r.length === 3 ? r[2] : r[2]))).multiplyScalar(0.5));
      since += p.distanceTo(q);
      if (since < (run.hop ? 0 : every)) return;
      const top = Math.min(a[0][1], a[2][1]) - (run.hop ? 100 : 40);
      const base = ground(p.x, p.z);
      // Not through another stretch further down.
      if (way.path.some(({ p: s }) => Math.hypot(s[0] - p.x, s[2] - p.z) < 1300 && s[1] < top - 1300 && s[1] > base)) return;
      if (top - base > 6500) return;
      since = 0;
      const d = q.clone().sub(p);
      put(p.setY(base - 60), top - base + 60, Math.atan2(-d.x, -d.z));
    });
  }
}

/** A tile of ripples: waves that repeat, as a normal map. */
function ripples() {
  const n = 256;
  const h = new Float32Array(n * n);
  const r = dice(3);
  for (let w = 0; w < 46; w++) {
    const [a, b] = [Math.round((r() - 0.5) * 26), Math.round((r() - 0.35) * 26)];
    const k = Math.hypot(a, b) || 1;
    const [amp, ph] = [1 / k ** 1.25, r() * 6.28];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += amp * Math.sin(((a * x + b * y) / n) * 6.2832 + ph);
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const gx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
    const gy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d.set([128 + clamp(gx * 260, -127, 127), 128 + clamp(gy * 260, -127, 127), 128, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function water(kit, w, height, level, { deep, shallow }) {
  const { way } = kit;
  const xs = way.path.map((s) => s.p[0]);
  const zs = way.path.map((s) => s.p[2]);
  const pad = 24000;
  const [x0, z0] = [Math.min(...xs) - pad, Math.min(...zs) - pad];
  const [sx, sz] = [Math.max(...xs) + pad - x0, Math.max(...zs) + pad - z0];
  // How deep it is everywhere, for its colour and the foam along the shore.
  const n = way.size > 2 ? 384 : 256;
  const d = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = clamp((level(x0 + ((i + 0.5) / n) * sx, z0 + ((j + 0.5) / n) * sz) - height(x0 + ((i + 0.5) / n) * sx, z0 + ((j + 0.5) / n) * sz)) / 1200) * 255;
  const depth = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...air, ...skyUniforms(kit, w), tN: { value: ripples() }, tD: { value: depth }, area: { value: new THREE.Vector4(x0, z0, sx, sz) }, kD: { value: rgb(deep) }, kS: { value: rgb(shallow) }, kL: { value: rgb(w.near) } },
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `${AIR}${SKY}uniform sampler2D tN,tD;uniform vec4 area;uniform vec3 kD,kS,kL;varying vec3 w;
      void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 p=w.xz;
        vec2 a=texture2D(tN,p/2300.+uTime*vec2(.011,.016)).xy+texture2D(tN,p.yx/890.+uTime*vec2(-.021,.017)).xy+.8*texture2D(tN,p/7600.-uTime*.004).xy-1.4;
        float calm=1./(1.+l*.00004);vec3 n=normalize(vec3(a.x*.34*calm,1.,a.y*.34*calm));
        vec2 u=(p-area.xy)/area.zw;float deep=u.x<0.||u.y<0.||u.x>1.||u.y>1.?1.:texture2D(tD,u).r;
        vec3 r=reflect(d,n);r.y=abs(r.y);float f=.02+.98*pow(1.-max(0.,dot(-d,n)),5.);
        vec3 body=mix(kS,kD,smoothstep(0.,.75,deep))*(.85+.3*vnoise(p/5200.));
        vec3 c=mix(body,skyAt(r),clamp(f,0.,.85));
        float g=max(0.,dot(r,uSun));c+=kL*(pow(g,420.)*2.2+pow(g,40.)*.16);
        float edge=smoothstep(.30,.02,deep+.12*sin(uTime*.7+vnoise(p/900.)*9.)*.5);
        float foam=edge*smoothstep(.42,.72,vnoise(p/95.+uTime*.12)*.6+vnoise(p/34.)*.4+edge*.25);
        foam+=.35*smoothstep(.70,.80,vnoise(p/vec2(420.,150.)+uTime*.05)*.62+vnoise(p/61.)*.38)*calm;
        c=mix(c,vec3(.95,.97,.98),clamp(foam,0.,.95));gl_FragColor=vec4(inAir(c,w),1.);}`,
  });
  m.addEventListener('dispose', () => { m.uniforms.tN.value.dispose(); depth.dispose(); });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

export function boulders(kit, height, material, count, seed) {
  const { way } = kit;
  const r = dice(seed);
  const rock = (k) => {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position;
    const q = v(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      const s = 0.62 + 0.75 * fbm(q.x * 1.3 + k * 9, q.y * 1.3 + q.z * 1.7 + 5, 3);
      p.setXYZ(i, q.x * s, Math.max(-0.4, q.y * s * 0.8), q.z * s);
    }
    g.computeVertexNormals();
    // Facets share corners, so that the light rolls over the rock.
    const m = g.attributes.normal;
    const sums = new Map();
    const id = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) sums.set(id(i), (sums.get(id(i)) ?? v(0, 0, 0)).add(q.fromBufferAttribute(m, i)));
    for (let i = 0; i < p.count; i++) m.setXYZ(i, ...q.copy(sums.get(id(i))).normalize());
    return g;
  };
  const out = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const shape = rock(k);
    const cells = new Map(); // by where they are, so that those out of sight are not drawn
    let n = 0;
    for (let i = 0; i < count * 5 && n < count; i++) {
      const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(300, 5200, r()));
      const size = 60 + r() ** 3 * 520;
      const y = height(s.p.x, s.p.z);
      if (!way.clear(s.p, size, y, y + size, 260) && y + size > s.p.y - 1500) continue;
      n++;
      const id = `${Math.round(s.p.x / 6000)} ${Math.round(s.p.z / 6000)}`;
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push(new THREE.Matrix4().compose(v(s.p.x, y, s.p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)), v(size, size, size)));
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(shape, material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.castShadow = mesh.receiveShadow = true;
      out.add(mesh);
    }
  }
  return out;
}

export const elevated = (azimuth, elevation) => {
  const [a, e] = [azimuth, elevation].map((d) => (d * Math.PI) / 180);
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
};

// --- Saltwind: a limestone coast at midday ---------------------------------------
export const saltwind = {
  level: 'w2-1', name: 'Saltwind', style: 'Realistic', about: 'Limestone cliffs over a blue sea',
  photo: { u: 0.5918 }, sunAt: elevated(26, 38), sunColour: '#fff1da', sunLight: 3.9, hemi: ['#bcd8ff', '#8a7d62', 0.35], environment: 0.75,
  near: '#dfe6ea', far: '#a9bccf', mist: '#8fa6b8', dens: 0.0000125, floor: [-6000, 100, 0],
  tone: THREE.ACESFilmicToneMapping, exposure: 0.92,
  ramp: { keel: '#888888', face2: '#dddddd' }, gate: '#ff6a3c', theme: 'saltwind',
  streaks: ['#ffffff'], handEnv: 0.9, handLight: 1.1,
  load: ({ renderer }) => load(['cliff', 'crag', 'grass', 'concrete'], 'day', renderer),
  skyMaterial(kit) { return skyMaterial(this)(kit); },
  envMaterial(kit) { return skyMaterial(this, 0.8)(kit); },
  rampMaterial: (kit) => rampMaterial(kit, 'concrete', { face: '#ffffff', gain: 1.7, edge: '#e4562e', stripe: '#1f6f96', scale: 900, slab: 640, colour: 0.25, rough: 0.7, shade: 2.3 }),
  stoneMaterial: (kit) => stoneMaterial(kit, 'concrete', { scale: 900, gain: 2.6, colour: 0.2 }),
  build(kit) {
    const { way, group, map } = kit;
    const sea = way.low - 2100;
    const [dx, dz] = [0.71, -0.71]; // which way the open water is
    const first = way.at(0);
    const spot = way.landmark(first, 25500, 1500, -2500, 2600, -2000, 12000);
    const rockAt = way.near(spot.x, spot.z).y - 1500;
    // On a long way down the sea keeps its distance below, and sinks with it.
    const seaAt = (y) => Math.max(sea, y - 19000);
    const levels = { value: seaAt(0) };
    const land = terrain(way, {
      seed: 8, low: -1650, wide: 1300, steep: 1.25, crest: 3600, rough: 2300, fine: 32, close: 9500, reach: 30000,
      material: groundMaterial(kit, { rock: 'cliff', grass: 'grass', tint: '#f3ead9', green: '#8fa05a', sea: levels }),
      shape(x, z, h, { side, y }) {
        const out = side[0] * dx + side[1] * dz + 1500 * (fbm(x / 5200, z / 5200, 3) - 0.5) * 2;
        const t = smooth(-300, 2600, out);
        const stack = smooth(0.60, 0.66, fbm(x / 3600 + 31, z / 3600, 3)) * smooth(3600, 6000, out) * (2600 + 1800 * fbm(x / 2000, z / 2000, 2));
        const rock = rockAt + 500 * fbm(x / 900, z / 900, 3);
        const head = smooth(4200, 1500, Math.hypot(x - spot.x, z - spot.z) * (0.75 + 0.5 * fbm(x / 1700, z / 1700, 3)));
        return mix(mix(h, seaAt(y) - 900 + stack, t), rock, head);
      },
    });
    const surface = water(kit, this, land.height, (x, z) => seaAt(way.near(x, z).y), this.water ?? { deep: '#0b4a6e', shallow: '#2f9fae' });
    group.add(land.group, surface);
    kit.sea = levels;
    kit.ticks.push((t, dt, y, pos) => {
      levels.value = seaAt(y);
      surface.position.set(pos[0], levels.value, pos[2]); // no course outruns it
    });
    const soup = new Soup();
    const G = shapes();
    legs(kit, land.height, (p, h, turn) => {
      soup.add(G.unit, p, { turn, scale: [150, h, 260], colour: '#d9d6cf' });
      soup.add(G.unit, p.clone().add(v(0, h - 110, 0)), { turn, scale: [520, 110, 300], colour: '#d9d6cf' });
    });
    // The lighthouse on its headland, facing the way in.
    const lighthouse = (p, k) => {
      const y = land.height(p.x, p.z) - 200;
      const at = (h) => v(p.x, y + h * k, p.z);
      soup.add(G.round, at(0), { scale: [900 * k, 500 * k, 900 * k], colour: '#cfc9bd' });
      const rows = 8;
      for (let i = 0; i < rows; i++) {
        const [a, b] = [mix(560, 340, i / rows), mix(560, 340, (i + 1) / rows)];
        soup.add(new THREE.CylinderGeometry(b, a, 700, 40, 1, true), at(500 + 350 + i * 700), { scale: k, colour: i % 2 ? '#c8412f' : '#fbf8f0' });
      }
      soup.add(G.round, at(6100), { scale: [520 * k, 90 * k, 520 * k], colour: '#3a3f45' });
      soup.add(G.round, at(6190), { scale: [250 * k, 420 * k, 250 * k], colour: '#fff0c8', kind: 1 });
      for (let i = 0; i < 12; i++) soup.add(G.unit, at(6190).add(v(Math.cos(i * 0.5236) * 270 * k, 0, Math.sin(i * 0.5236) * 270 * k)), { scale: [18 * k, 420 * k, 18 * k], colour: '#2f3338' });
      soup.add(G.dome, at(6610), { scale: [340 * k, 260 * k, 340 * k], colour: '#a8362a' });
    };
    lighthouse(spot, 1.7);
    const end = way.at(way.length);
    lighthouse(end.p.clone().addScaledVector(end.ahead, 7000).addScaledVector(end.right, 1500), 0.9);
    group.add(gallery(way, soup, { unit: G.unit, deck: '#d9d6cf', trim: '#e4562e', coats: ['#e4562e', '#1f6f96', '#f4f0e6', '#e8c040'], flags: ['#e4562e', '#ffffff', '#1f6f96'], ground: land.height }));
    soup.build(stoneMaterial(kit, 'concrete', { scale: 900, gain: 2.6, colour: 0.2 }), group);
    group.add(boulders(kit, land.height, groundMaterial(kit, { rock: 'cliff', grass: 'grass', tint: '#efe5d3', green: '#8fa05a', sea: levels, scale: 700, line: 0.86 }), Math.round(130 * way.size), 5));
    const r = dice(9);
    group.add(birds(Array.from({ length: Math.round(70 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 6000, 200 + r() * 1500); return { p: s.p, r: 300 + r() * 900 }; }), '#f4f4f0', 42));
    return land;
  },
};

// --- Arcadia at dusk: the ruins as they would really stand --------------------------
export const ruins = {
  level: 'w1-2', name: 'Old Arcadia', style: 'Realistic', about: 'Sandstone ruins as the sun goes down',
  photo: { u: 0.6426 }, sunAt: elevated(-14, 9.5), sunColour: '#ffb067', sunLight: 5.2, hemi: ['#8f97c8', '#7a5a48', 0.75], environment: 0.95,
  near: '#ffd9a0', far: '#7f7a92', mist: '#a58f94', dens: 0.0000215, floor: [-2050, 1000, 0.85],
  tone: THREE.ACESFilmicToneMapping, exposure: 1.18,
  ramp: { keel: '#888888', face2: '#dddddd' }, gate: '#ffcf80', theme: 'arcadia',
  horizon: [
    { far: 60000, high: 22000, up: -5000, kind: 'peaks', size: 0.95, colour: '#6e6478', haze: 0.42 },
    { far: 170000, high: 82000, up: -13000, kind: 'peaks', size: 0.65, colour: '#80788f', haze: 0.66 },
  ],
  streaks: ['#ffe2b0'], handEnv: 0.9, handLight: 1.1,
  specks: { count: 170, size: 3.2, colour: '#ffdf9e', wind: [40, 14, 50], glow: 1, alpha: 0.55 },
  load: ({ renderer }) => load(['crag', 'grass', 'blocks', 'cliff'], 'dusk', renderer),
  skyMaterial(kit) { return skyMaterial(this)(kit); },
  envMaterial(kit) { return skyMaterial(this, 0.7)(kit); },
  rampMaterial: (kit) => rampMaterial(kit, 'blocks', { face: '#f6ead2', edge: '#d9a24a', stripe: '#8a3b2a', scale: 760, slab: 760, colour: 0.75, rough: 0.8, shade: 2.8 }),
  stoneMaterial: (kit) => stoneMaterial(kit, 'blocks', { scale: 760, moss: 0.75 }),
  build(kit) {
    const { way, group } = kit;
    const land = terrain(way, {
      seed: 3, low: -1700, wide: 1700, steep: 1.05, crest: 4600, rough: 3000, fine: 32, close: 9500, reach: 30000,
      material: groundMaterial(kit, { rock: 'cliff', grass: 'grass', tint: '#b9a894', green: '#71803f', line: 0.66 }),
    });
    group.add(land.group);
    const soup = new Soup();
    const G = shapes();
    const S = 80;
    const STONE = '#efe2c8';
    const DARK = '#cdbd9f';
    legs(kit, land.height, (p, h, turn) => {
      soup.add(G.unit, p, { turn, scale: [240, h, 340], colour: DARK });
      soup.add(G.unit, p.clone().add(v(0, h - 150, 0)), { turn, scale: [560, 150, 420], colour: STONE });
      soup.add(G.unit, p, { turn, scale: [380, 260, 480], colour: STONE });
    });
    let side = -1;
    for (let d = 1200; d < way.length; d += 12500, side = -side) {
      for (let i = 0; i < 11; i++) {
        const s = way.beside(d + i * 12.3 * S, side * 2150);
        if ([3, 8].includes(i) || !way.clear(s.p, 520, s.p.y - 9000, s.p.y + 700, 700)) continue;
        const turn = s.yaw + Math.PI / 2;
        const y = s.p.y - 26 * S;
        const at = (h, k = 0) => v(s.p.x, y + h * S, s.p.z).addScaledVector(s.ahead, k * S);
        soup.add(G.arch, at(0), { turn, scale: S, colour: STONE });
        if (i % 5 !== 2) soup.add(G.cornice, at(24), { turn, scale: S, colour: DARK });
        for (const k of [-5.2, 5.2]) soup.add(G.unit, at(-50, k), { turn, scale: [3.6 * S, 50.2 * S, 3.8 * S], colour: DARK });
      }
      for (let i = 0; i < 5; i++) {
        const s = way.beside(d + 2600 + i * 2100, -side * 2900);
        const g = land.height(s.p.x, s.p.z);
        if (!way.clear(s.p, 300, g, g + 3300, 700)) continue;
        const broken = i % 3 === 1;
        soup.add(broken ? G.stump : G.tall, v(s.p.x, g - 60, s.p.z), { scale: S * 1.15, colour: STONE });
        if (broken) soup.add(G.drum, v(s.p.x + 420, g + 90, s.p.z + 200), { scale: S * 1.15, turn: i, tip: [0.1, Math.PI / 2], colour: STONE });
        else if (i % 3 === 0) soup.add(G.unit, v(s.p.x, g - 60 + 34 * 92, s.p.z), { scale: [700, 260, 420], turn: s.yaw, colour: DARK });
      }
    }
    // The gate of the giants, astride the valley, and the temple past the end.
    const colossus = (p, turn, k) => {
      soup.add(G.gate, p, { turn, scale: k, colour: STONE });
      const x = v(1, 0, 0).applyAxisAngle(v(0, 1, 0), turn);
      for (const s of [-1, 1]) for (const h of [0.31, 0.62]) soup.add(G.unit, p.clone().addScaledVector(x, s * 7.1 * k).add(v(0, h * 25 * k, 0)), { turn, scale: [5.9 * k, 0.7 * k, 6.4 * k], colour: DARK });
      soup.add(G.unit, p.clone().add(v(0, 25 * k, 0)), { turn, scale: [21 * k, 1.1 * k, 7 * k], colour: DARK });
      for (let i = 0; i < 9; i++) if (i !== 3 && i !== 6) soup.add(G.unit, p.clone().addScaledVector(x, (i - 4) * 2.25 * k).add(v(0, 26 * k, 0)), { turn, scale: [1.2 * k, (i % 2 ? 1.6 : 2.2) * k, 5 * k], colour: STONE });
    };
    const first = way.at(0);
    const far = way.landmark(first, 26000, -1500, -9000, 7200, -3000, 15500);
    // It stands on the ground, however far down that is, so look again from there.
    const stand = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7].map((k) => far.clone().addScaledVector(first.right, k * 3000)).map((p) => p.setY(land.height(p.x, p.z) - 900)).find((p) => way.clear(p, 6000, p.y, p.y + 16000, 700));
    if (stand) colossus(stand, 0.12, 560);
    const end = way.at(way.length);
    // Where the course winds down over its own end, further out.
    const goal = [6500, 9000, 12000, 15000, 18000, 22000].map((d) => end.p.clone().addScaledVector(end.ahead, d).setY(end.p.y - 3000)).find((p) => way.clear(p, 3150, p.y, p.y + 8600, 700));
    if (goal) colossus(goal, end.yaw, 300);
    group.add(gallery(way, soup, { unit: G.unit, deck: STONE, trim: DARK, coats: ['#a03a2a', '#d9a24a', '#e8dcc4', '#4a5a7a'], flags: ['#a03a2a', '#d9a24a'], ground: land.height }));
    soup.build(stoneMaterial(kit, 'blocks', { scale: 760, moss: 0.75 }), group);
    group.add(boulders(kit, land.height, groundMaterial(kit, { rock: 'cliff', grass: 'grass', tint: '#b9a894', green: '#71803f', scale: 700, line: 0.8 }), Math.round(120 * way.size), 7));
    const r = dice(5);
    group.add(birds(Array.from({ length: Math.round(50 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 5000, 700 + r() * 1500); return { p: s.p, r: 400 + r() * 900 }; }), '#2b2530', 50));
    return land;
  },
};
