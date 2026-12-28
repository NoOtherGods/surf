// Volcano Night (realistic): down a river of lava towards a mountain that is about to go.
import * as THREE from 'three';
import { AIR, Soup, air, clamp, dice, dress, fbm, mix, rgb, smooth, v } from './kit.js';
import { besides } from './depth.js';
import { TAU, crowd, drawn, fountain, lane, quad, ribbon, seeds } from './life.js';
import { terrain } from './land.js';
import { BEND, TRI, legs, load, rampMaterial, stoneMaterial } from './real.js';
import { shapes, specks } from './worlds.js';

export const heat = { uHeat: { value: 0.4 }, uFlash: { value: 0 }, uPeak: { value: v(0, 1, -1) } };

/** Night, lit from below: ash over the whole sky, glowing where the mountain is. */
const ashSky = (linear) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...air, ...heat },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `${AIR}uniform float uHeat,uFlash;uniform vec3 uPeak;varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;
    vec3 g=normalize(uPeak-cameraPosition*${linear ? '0.' : '1.'});float to=max(0.,dot(normalize(n.xz),normalize(g.xz)));
    vec2 u=n.xz/(abs(h)+.22);float a=fbm2(u*1.3+vec2(uTime*.006,0.)),b=fbm2(u*3.1-a*2.+uTime*.01);float k=a*.65+b*.45;
    vec3 c=mix(vec3(.050,.062,.105),vec3(.012,.016,.035),smoothstep(0.,.8,h));
    vec3 s3=floor(n*170.);c+=step(.988,hash1(s3.xy+s3.z*7.3))*smoothstep(.35,.05,length(fract(n*170.)-.5))*.7*smoothstep(.15,.5,h)*smoothstep(.55,.35,k);
    float cl=smoothstep(.38,.62,k);vec3 ash=mix(vec3(.055,.05,.062),vec3(.17,.12,.12),smoothstep(.45,.8,k-.12*b));
    float glow=pow(to,5.)*exp(-max(h,0.)*3.2)*(.55+1.3*uHeat);ash+=vec3(1.,.30,.07)*glow*(.35+.9*smoothstep(.35,.75,b));
    c=mix(c,ash,cl*.94);c+=vec3(1.,.28,.06)*glow*.35;
    c+=vec3(.55,.6,1.)*uFlash*pow(to,3.)*smoothstep(.3,.75,b)*.9*exp(-abs(h-.3)*3.);
    c=mix(c,airAt(n),.85*smoothstep(.10,-.02,h));
    ${linear ? 'c=pow(c,vec3(2.2))*3.2+vec3(1.,.25,.05)*.5*smoothstep(.0,-.5,h);' : 'c+=(hash1(gl_FragCoord.xy)-.5)/255.;'}gl_FragColor=vec4(c,1.);}`,
});

/** Black rock with fire in the cracks low down, and grey ash where it settles. */
const lavaRock = ({ assets: a }) => dress(new THREE.MeshStandardMaterial({ roughness: 0.92 }), {
  key: 'lavarock',
  head: `${TRI}uniform sampler2D tR,nR,tC,nC;uniform float uHeat;vec3 bend;`,
  uniforms: { ...heat, tR: { value: a.cliff[0] }, nR: { value: a.cliff[1] }, tC: { value: a.crag[0] }, nC: { value: a.crag[1] } },
  body: `vec3 n=normalize(vWN);vec3 c1=vec3(0.),k1=c1,c2=c1,k2=c1;float big=vnoise(vW.xz/2300.),up=vW.y-(uFloor.x+200.),low=smoothstep(2600.,0.,up),t=smoothstep(.55,.8,n.y+(big-.5)*.3);
    if(t<1.||low>0.)side(tR,nR,vW,n,1500.,c1,k1);if(t>0.)top(tC,nC,vW,1250.,c2,k2);
    vec3 far=texture2D(tR,(abs(n.x)>abs(n.z)?vW.zy:vW.xy)/7900.).rgb;
    float g1=dot(c1,vec3(.33))*(.45+1.6*dot(far,vec3(.33))),g2=dot(c2,vec3(.33));
    bend=mix(k1,k2,t);
    vec3 c=mix(vec3(.30,.26,.27)*g1*1.5,vec3(.34,.33,.36)*g2*1.35,t);c=mix(c,vec3(.17,.165,.18)*(.6+g2),smoothstep(.72,.95,n.y)*smoothstep(.35,.7,big)*.8);
    // Cracks: thin lines where two fields of noise meet.
    if(low>.03){float w1=vnoise(vW.xz/900.+vW.y/1100.)+.35*vnoise(vW.xz/260.),line=abs(w1-.66)*(1.+3.*g1);
    float ember=smoothstep(.045,.0,line)*low*low;ember*=.6+.4*sin(uTime*1.3+big*20.);
    light+=vec3(2.6,.42,.05)*ember*(.8+uHeat);}light+=vec3(.9,.16,.03)*c*pow(smoothstep(3400.,-200.,up),2.)*(1.6+1.6*uHeat)*(.55+.45*max(0.,.6-n.y));
    diffuseColor.rgb=c;`,
  normal: BEND,
});

/** Lava: dark crust in plates that drift, white-hot between them. */
const lava = () => new THREE.ShaderMaterial({
  uniforms: { ...air, ...heat },
  vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `${AIR}uniform float uHeat;varying vec2 u;varying vec3 w;void main(){
    float mid=1.-smoothstep(300.,1500.,abs(u.y));vec2 q=vec2(u.x-uTime*mix(60.,230.,mid),u.y);
    vec2 e=q/1500.;vec2 bend=vec2(vnoise(e)*.56+vnoise(e*2.03+17.)*.36,vnoise(e+9.)*.56+vnoise(e*2.03+26.)*.36)*900.;vec2 p=(q+bend)/vec2(620.,330.);
    vec2 id=floor(p),f=fract(p);float d1=9.,d2=9.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j));vec2 c=o+vec2(hash1(id+o),hash1(id+o+31.))*.9-f;float l=dot(c,c);if(l<d1){d2=d1;d1=l;}else d2=min(d2,l);}
    float gap=sqrt(d2)-sqrt(d1);float px=fwidth(p.x)+fwidth(p.y);float hot=smoothstep(.30+px,.0,gap);hot=mix(hot,.34,smoothstep(.5,1.6,px));
    if(mid>.01)hot=max(hot,smoothstep(.62,.8,fbm2(q/700.+3.))*mid);hot*=.75+.5*uHeat;
    vec3 crust=vec3(.045,.026,.026)*(.6+.9*(px<.5?vnoise(q/60.):.5))+vec3(.30,.035,.0)*.5;
    vec3 c=mix(crust,mix(vec3(.95,.17,.02),vec3(1.,.80,.34),smoothstep(.45,1.1,hot)),smoothstep(.08,.6,hot));
    gl_FragColor=vec4(mix(inAir(c,w),c,.45),1.);}`,
});

/** The mountain: gullies down its sides, half of them running with lava. */
function mountain({ assets: a }, seed, power) {
  const [n, m] = [150, 60];
  const g = new THREE.CylinderGeometry(1, 1, 1, n, m, true);
  const p = g.attributes.position;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const ang = ((i % n) / n) * TAU;
    const t = j / m;
    const [c, s] = [Math.cos(ang), Math.sin(ang)];
    // Steeper towards the top, with a rim and a throat inside it.
    const inside = t < 0.06;
    const u = inside ? 0 : (t - 0.06) / 0.94;
    const y = inside ? mix(0.80, 1, t / 0.06) : (1 - u) ** 1.9;
    const ribs = Math.abs(fbm(c * 5 + seed, s * 5 + u * 0.6, 4) - 0.47) * 2;
    const r = inside ? mix(0.03, 0.10, t / 0.06) : 0.10 + 0.9 * u * (0.86 + 0.30 * fbm(c * 1.7 + seed, s * 1.7, 3)) - ribs * 0.10 * smooth(0, 0.25, u);
    const notch = 0.06 * smooth(0.55, 0.75, fbm(c * 1.4 + 3, s * 1.4 + seed, 2));
    p.setXYZ(j * (n + 1) + i, c * r, y - (t < 0.12 ? notch : 0), s * r);
  }
  g.computeVertexNormals();
  const [N, seam] = [g.attributes.normal, m + 1];
  for (let j = 0; j < seam; j++) N.setXYZ(j * (n + 1) + n, N.getX(j * (n + 1)), N.getY(j * (n + 1)), N.getZ(j * (n + 1)));
  if (N.getY(30 * (n + 1)) < 0) {
    for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    g.index.array.reverse();
  }
  return new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'mountain',
    vertex: 'varying vec3 vO;', move: 'vO=position;',
    head: `${TRI}varying vec3 vO;uniform sampler2D tR,nR;uniform float uHeat,uPower;vec3 bend;`,
    uniforms: { ...heat, uPower: power, tR: { value: a.cliff[0] }, nR: { value: a.cliff[1] } },
    body: `vec3 n=normalize(vWN);vec3 c1,k1;side(tR,nR,vO*26000.,n,5200.,c1,k1);bend=k1*.8;vec3 c=vec3(.26,.23,.25)*dot(c1,vec3(.33))*(.6+.8*vnoise(vO.xz*9.));
      float r=length(vO.xz),a=atan(vO.z,vO.x);float down=clamp((1.-vO.y),0.,1.);
      // Streams: they start at the rim, wander and split on the way down.
      float path=a*7.+(fbm2(vec2(a*3.,down*5.))-.5)*3.4*smoothstep(0.,.5,down);float id=floor(path),f=abs(fract(path)-.5);float on=step(.42,hash1(vec2(id,4.)));
      float len=mix(.35,1.05,hash1(vec2(id,8.)))*mix(.75,1.,uPower);float wide=mix(.16,.055,smoothstep(0.,.8,down));
      float run=vnoise(vec2(path*9.,down*46.-uTime*.55))*.5+vnoise(vec2(path*21.,down*110.-uTime*1.1))*.5;
      float s=on*smoothstep(wide,wide*.25,f+.05*(run-.5))*smoothstep(len,len*.72,down);
      float rim=smoothstep(.10,.0,abs(vO.y-.985))*smoothstep(.2,.12,r);float throat=smoothstep(.10,.085,r);
      light+=mix(vec3(1.7,.20,.02),vec3(3.4,1.35,.28),run*s)*s*(.55+.9*uHeat);light+=vec3(2.4,.45,.06)*(rim*.35+throat*2.)*(.6+uHeat);
      float near=on*smoothstep(wide*4.,wide,f)*smoothstep(len,len*.6,down);light+=vec3(.75,.10,.015)*near*.22*(.6+uHeat);diffuseColor.rgb=c;`,
    normal: BEND,
  }));
}

/** The column of ash: hundreds of slow heaps, lit red from the crater and white by lightning. */
function plume(at, k, power) {
  const n = 130;
  // The same heaps twice: with fewer corners for a cloud on the horizon.
  const [g, plain] = [4, 1].map((detail) => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.IcosahedronGeometry(1, detail).attributes.position);
    seeds(geo, n, 4, 61);
    geo.boundingSphere = new THREE.Sphere(at.clone().add(v(k * 0.3, k, 0)), k * 1.9);
    return geo;
  });
  const mesh = drawn(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...heat, uPower: power, uAt: { value: at }, uK: { value: k } },
    vertexShader: `${'uniform float uTime,uPower,uK;uniform vec3 uAt;'}attribute vec4 seed;varying vec3 w,n;varying float h,s1;
      float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5);}
      float nz(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){float t=fract(uTime*.010+seed.x);h=t;s1=seed.w;float up=pow(t,.72);float a=seed.y*6.2831853+t*2.;
        float wide=mix(.10,.62,pow(t,1.35))+.40*smoothstep(.62,1.,t);vec3 c=uAt+vec3(cos(a)*wide*sqrt(seed.z)*.75+t*t*.55,up*2.05*mix(.55,1.,uPower),sin(a)*wide*sqrt(seed.z)*.75)*uK;
        float s=uK*mix(.085,.34,pow(t,.8))*(.7+.6*seed.w)*smoothstep(0.,.05,t)*smoothstep(1.,.86,t);
        vec3 q=position;float b=nz(q*1.9+seed.w*40.+vec3(0.,-uTime*.10,0.))+.5*nz(q*4.3+seed.w*20.);q*=.66+.52*b;n=normalize(position);w=(modelMatrix*vec4(c+q*s,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform float uHeat,uFlash,uK;uniform vec3 uAt;varying vec3 w,n;varying float h,s1;void main(){
      vec3 m=normalize(cross(dFdx(w),dFdy(w)));vec3 e=normalize(cameraPosition-w);if(dot(m,e)<0.)m=-m;m=normalize(m+n*1.4);
      float d=fbm2(n.xy*3.+s1*40.+n.z*2.);float low=max(0.,.45-m.y*.75)*exp(-h*3.4);
      vec3 c=vec3(.085,.075,.085)*(.55+.9*d)*(.75+.5*m.y);c+=vec3(1.,.27,.05)*low*(1.1+2.2*uHeat)*(.5+d);
      float fl=smoothstep(.35,.0,abs(h-.33-.2*sin(floor(uTime*3.)*7.)));c+=vec3(.62,.66,1.)*uFlash*fl*(.25+.9*d);
      vec3 z=mix(inAir(c,w),c,.35);gl_FragColor=vec4(z,1.);}`,
  }), 0);
  mesh.frustumCulled = true;
  mesh.userData.near = (near) => { mesh.geometry = near ? g : plain; };
  return mesh;
}

/** Forks of lightning in the ash. Each is a jagged line that flares up now and then. */
export function bolts(at, k) {
  const r = dice(77);
  const p = [];
  const id = [];
  for (let b = 0; b < 7; b++) {
    const a = r() * TAU;
    let q = v(Math.cos(a) * 0.22, 0.75 + r() * 0.75, Math.sin(a) * 0.22);
    const limb = (from, steps, w) => {
      let c = from.clone();
      const dir = v((r() - 0.5) * 0.9, -1, (r() - 0.5) * 0.9).normalize();
      for (let i = 0; i < steps; i++) {
        const e = c.clone().addScaledVector(dir, 0.05).add(v((r() - 0.5) * 0.075, 0, (r() - 0.5) * 0.075));
        const ww = w * (1 - i / steps / 1.4);
        for (const [x, s] of [[c, -1], [c, 1], [e, 1], [c, -1], [e, 1], [e, -1]]) { p.push(x.x + s * ww, x.y, x.z + s * ww); id.push(b); }
        if (w > 0.002 && r() < 0.35) limb(e, Math.round(steps * 0.5), w * 0.5);
        c = e;
      }
    };
    limb(q, 9, 0.0042);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('id', new THREE.Float32BufferAttribute(id, 1));
  const on = { value: -1 };
  const mesh = drawn(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { ...heat, uOn: on },
    vertexShader: 'attribute float id;uniform float uOn;varying float a;void main(){a=step(abs(id-uOn),.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(a>.5?1.:0.),1.);}',
    fragmentShader: 'uniform float uFlash;varying float a;void main(){gl_FragColor=vec4(vec3(.85,.88,1.)*uFlash*1.6*a,1.);}',
  }), 5);
  mesh.position.copy(at);
  mesh.scale.setScalar(k);
  return { mesh, on };
}

/** Where mountains stand in view the most, each next one for the stretches that see none yet. */
export function inSight(way, k, count, matters = () => 1, apart = k * 1.7) {
  const looks = Array.from({ length: Math.ceil(way.length / 1500) }, (_, i) => way.at(i * 1500));
  const seen = looks.map(() => 0);
  const out = [];
  const spots = [];
  for (let i = 0; i < looks.length; i += 3) for (let a = 0; a < 24; a++) for (const d of [46000, 60000]) {
    const at = looks[i].p.clone().add(v(Math.cos((a / 24) * TAU) * d, 0, Math.sin((a / 24) * TAU) * d));
    if (way.clear(at, k * 1.02, -1e9, 1e9, 1500)) spots.push(at);
  }
  for (let n = 0; n < count && spots.length; n++) {
    let [best, most, by] = [null, -1, null];
    for (const at of spots) {
      if (out.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < apart)) continue;
      const sees = looks.map((s) => {
        const [x, z] = [at.x - s.p.x, at.z - s.p.z];
        const d = Math.hypot(x, z);
        return clamp(1.6 - Math.acos(clamp((x * s.ahead.x + z * s.ahead.z) / d, -1, 1)) / 0.36) * clamp(1.5 - d / 160000, 0.15, 1);
      });
      const sum = sees.reduce((t, x, i) => t + Math.max(0, x - seen[i]) * matters(i / looks.length), 0);
      if (sum > most) [best, most, by] = [at, sum, sees];
    }
    if (!best) break;
    out.push(best);
    by.forEach((x, i) => (seen[i] = Math.max(seen[i], x)));
  }
  return out.length ? out : [way.at(way.length).p.clone().addScaledVector(way.at(way.length).ahead, 60000)];
}

export function helicopter(material) {
  const G = shapes();
  const soup = new Soup(1e9);
  const [HULL, DARK] = ['#d8dce0', '#30343a'];
  const ball = new THREE.SphereGeometry(1, 20, 14);
  soup.add(ball, v(0, 0, 0), { scale: [0.17, 0.19, 0.42], colour: '#c8402c' });
  soup.add(ball, v(0, 0.02, -0.17), { scale: [0.155, 0.15, 0.29], colour: '#1b2530' });
  soup.add(new THREE.CylinderGeometry(0.035, 0.085, 0.9, 12).rotateX(Math.PI / 2), v(0, 0.07, 0.72), { colour: HULL });
  soup.add(G.unit, v(0, 0.05, 1.13), { tip: [0.35, 0], scale: [0.025, 0.36, 0.13], colour: '#c8402c' });
  soup.add(G.unit, v(0, 0.12, 0.05), { scale: [0.17, 0.13, 0.4], colour: DARK });
  soup.add(G.unit, v(0, 0.22, 0), { scale: [0.035, 0.1, 0.035], colour: DARK });
  for (const s of [-1, 1]) {
    soup.add(G.unit, v(s * 0.17, -0.3, -0.02), { scale: [0.022, 0.022, 0.85], colour: DARK });
    for (const z of [-0.2, 0.18]) soup.add(G.unit, v(s * 0.13, -0.3, z), { tip: [0, s * 0.35], scale: [0.018, 0.2, 0.018], colour: DARK });
  }
  soup.add(ball, v(0, -0.17, -0.22), { scale: 0.035, colour: '#ffffff', kind: 1 });
  const g = new THREE.Group();
  soup.build(material, g);
  const blades = new Soup(1e9);
  for (let i = 0; i < 4; i++) blades.add(G.unit, v(0, 0, 0), { turn: i * Math.PI / 2, scale: [1.9, 0.008, 0.055], colour: '#3a3f46' });
  const rotor = new THREE.Group();
  blades.build(material, rotor);
  rotor.position.y = 0.31;
  // The searchlight, a cone of lit ash.
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 24, 1, true).translate(0, -3.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...air },
    vertexShader: 'varying float h;varying vec3 n,e;void main(){h=-position.y/7.;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float h;varying vec3 n,e;void main(){float a=pow(abs(dot(normalize(n),normalize(e))),1.6)*pow(1.-h,1.5);gl_FragColor=vec4(vec3(.75,.85,1.)*a*.38,1.);}',
  }));
  cone.position.set(0, -0.17, -0.22);
  cone.renderOrder = 5;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3020' }));
  lamp.position.set(0, -0.22, 0.25);
  g.add(rotor, cone, lamp);
  return { g, rotor, cone, lamp };
}

export const volcano = {
  name: 'Volcano Night',
  sunAt: [-0.5, 0.75, 0.45], sunColour: '#8fa4d8', sunLight: 1.5, hemi: ['#4a5478', '#c2481c', 0.95], environment: 0.8,
  near: '#a8462a', far: '#2c2832', mist: '#5c2418', dens: 0.0000145, floor: [-2450, 1400, 0.42],
  tone: THREE.ACESFilmicToneMapping, exposure: 1.12,
  ramp: { keel: '#555555', face2: '#999999' }, gate: '#ff8a3c', theme: 'ember',
  streaks: ['#ffb47a'], handEnv: 1.1, handLight: 0.8,
  specks: { count: 260, size: 5, colour: '#ff8a3a', wind: [90, 60, 140], glow: 1, alpha: 0.95 },
  horizon: [
    { far: 34000, high: 10500, up: -3000, kind: 'peaks', size: 1.1, colour: '#241d22', haze: 0.18 },
    { far: 95000, high: 33000, up: -7000, kind: 'peaks', size: 0.8, colour: '#2a232b', haze: 0.45 },
  ],
  load: ({ renderer }) => load(['cliff', 'crag', 'concrete'], null, renderer),
  skyMaterial: () => ashSky(false),
  envMaterial: () => ashSky(true),
  rampMaterial: (kit) => rampMaterial(kit, 'concrete', { face: '#c2bcc2', gain: 3.1, edge: '#ff7a30', stripe: '#ffa64a', scale: 900, slab: 640, colour: 0.15, rough: 0.55, fire: 0.8 }),
  stoneMaterial: (kit) => stoneMaterial(kit, 'concrete', { scale: 700, gain: 1.9, colour: 0.25 }),
  build(kit) {
    const { way, group, ticks, view } = kit;
    const r = dice(19);
    const land = terrain(way, { seed: 12, low: -2350, wide: 1500, steep: 1.15, crest: 3400, rough: 3100, fine: 30, close: 9500, reach: 30000, material: lavaRock(kit) });
    group.add(land.group);
    const { mesh, bed } = ribbon(way, { width: 3800, down: -2120, material: lava() });
    group.add(mesh);
    const soup = new Soup();
    const G = shapes();
    const [STEEL, DARK, AMBER] = ['#b9bcc4', '#5a5d66', '#ffb45a'];
    legs(kit, land.height, (p, h, turn) => {
      for (const s of [-1, 1]) soup.add(G.unit, p.clone().add(v(Math.cos(turn) * s * 150, 0, -Math.sin(turn) * s * 150)), { turn, tip: [0, s * 0.03], scale: [54, h, 54], colour: DARK });
      for (let y = 260; y < h - 200; y += 420) soup.add(G.unit, p.clone().add(v(0, y, 0)), { turn, tip: [0, (Math.round(y / 420) % 2 ? 1 : -1) * 0.9], scale: [26, 330, 26], colour: DARK });
      soup.add(G.unit, p.clone().add(v(0, h - 100, 0)), { turn, scale: [560, 90, 260], colour: STEEL });
    });
    // Spires of basalt close to the course, and warning lights on masts.
    for (const s of besides(way, { every: 1050, off: [1500, 2600], radius: 500, low: -8000, high: 1500, room: 560, seed: 12 })) {
      const g = land.height(s.p.x, s.p.z);
      if (s.p.y - g > 4600) continue; // the course may pass again far below
      if (s.r < 0.3) {
        const top = s.p.y + 700;
        soup.add(G.unit, v(s.p.x, g - 100, s.p.z), { scale: [36, top - g + 100, 36], colour: DARK });
        soup.add(new THREE.SphereGeometry(34, 10, 8), v(s.p.x, top + 30, s.p.z), { colour: '#ff4a30', kind: 1 });
        for (let y = g + 300; y < top - 100; y += 500) soup.add(G.unit, v(s.p.x, y, s.p.z), { scale: [120, 14, 14], colour: STEEL });
        continue;
      }
      // A bundle of six-sided pillars.
      const n = 6 + Math.floor(s.r * 8);
      const w = mix(75, 125, r());
      for (let k = 0; k < n; k++) {
        const a = k * 2.4;
        const q = w * 1.02 * Math.sqrt(k);
        const h = (s.p.y - g) * mix(1.1, 0.35, k / n) * (0.8 + r() * 0.35) + 300;
        soup.add(new THREE.CylinderGeometry(1, 1.06, 1, 6).translate(0, 0.5, 0), v(s.p.x + Math.cos(a) * q, g - 150, s.p.z + Math.sin(a) * q), { turn: 0.4, tip: [0.02, 0.03], scale: [w, h, w], colour: '#4a474e' });
      }
    }
    // The scientists' camps on the slopes: huts, dishes, floodlights and people.
    const people = [];
    for (let d = 2600, side = 1; d < way.length; d += 5200, side = -side) {
      for (let k = 0; k < 6; k++) {
        const s = way.beside(d + k * 300, side * mix(2300, 4600, k / 6));
        const g = land.height(s.p.x, s.p.z);
        const slope = Math.max(...[[500, 0], [-500, 0], [0, 500], [0, -500]].map(([x, z]) => Math.abs(land.height(s.p.x + x, s.p.z + z) - g)));
        const p = v(s.p.x, g + slope * 0.7 + 60, s.p.z);
        if (slope > 900 || !way.clear(p, 800, g, p.y + 900, 500)) continue;
        soup.add(G.unit, v(p.x, p.y - 60, p.z), { turn: s.yaw, scale: [1300, 60, 900], colour: STEEL });
        for (const [x, z] of [[-560, -380], [560, -380], [-560, 380], [560, 380]]) soup.add(G.unit, v(p.x + x * Math.cos(s.yaw), p.y - 60 - slope * 1.8, p.z - x * Math.sin(s.yaw) + z), { scale: [40, slope * 1.8, 40], colour: DARK });
        const place = (x, z) => p.clone().addScaledVector(s.right, x).addScaledVector(s.ahead, z);
        for (const x of [-330, 120]) {
          soup.add(G.unit, place(x, 180), { turn: s.yaw, scale: [360, 210, 260], colour: '#e6e2d8' });
          soup.add(G.unit, place(x, 180).add(v(0, 70, 0)), { turn: s.yaw, scale: [300, 80, 268], colour: '#ffd08a', kind: 0.93 });
          soup.add(G.unit, place(x, 180).add(v(0, 210, 0)), { turn: s.yaw, scale: [390, 24, 290], colour: '#c8402c' });
        }
        soup.add(G.dome, place(480, 230).add(v(0, 260, 0)), { tip: [0.9, 0.4], scale: 130, colour: '#e6e2d8' });
        soup.add(G.unit, place(480, 230), { scale: [30, 260, 30], colour: DARK });
        for (const x of [-600, 600]) {
          soup.add(G.unit, place(x, -380), { scale: [22, 560, 22], colour: DARK });
          soup.add(G.unit, place(x, -380).add(v(0, 540, 0)), { turn: s.yaw, scale: [130, 60, 30], colour: '#fff6e0', kind: 1 });
        }
        for (let j = 0; j < 9; j++) people.push({ p: place((r() - 0.5) * 1100, -250 + (r() - 0.5) * 260), yaw: r() * TAU });
        break;
      }
    }
    // The mountain, right ahead and still there at the end.
    const power = { value: 0.35 };
    const k = 34000;
    const cones = inSight(way, k, Math.max(2, Math.round(way.length / 170000)), undefined, 170000);
    const peak = cones[0];
    heat.uPeak.value.copy(peak);
    const flares = [];
    for (const [i, p] of cones.entries()) {
      const size = i ? k * 0.92 : k;
      const tall = 1.4;
      const m = mountain(kit, i * 3 + 2, power);
      const base = p.clone().setY(way.near(p.x, p.z).y + 1500); // the course comes down to it, and has to see it over the valley
      m.position.copy(base);
      m.scale.set(size * 1.1, size * tall, size * 1.1);
      // Drawn nearer and smaller by the same share: it looks just as big, but is never beyond sight.
      const far = new THREE.Group();
      ticks.push((t, dt, y, pos) => {
        const d = Math.hypot(base.x - pos[0], base.z - pos[2]);
        const f = Math.min(1, 52000 / d);
        far.visible = d < 420000;
        ash.userData.near(d < 130000);
        far.scale.setScalar(f);
        far.position.set(...pos).multiplyScalar(1 - f);
      });
      group.add(far);
      far.add(m);
      const top = base.clone().add(v(0, size * tall * 0.9, 0));
      far.add(fountain([{ p: top }], { each: i ? 200 : 420, size: 330, speed: 7600, spread: 0.38, fall: 1150, life: 8, power }));
      const ash = plume(top.clone().add(v(0, size * 0.02, 0)), size * 0.85, power);
      far.add(ash);
      flares.push(bolts(top, size * 0.85));
      far.add(flares.at(-1).mesh);
    }
    // Lava bursts up beside the course, and steam hangs over the cracks.
    const near = besides(way, { every: 3600, off: [1300, 2100], radius: 150, low: -2600, high: 200, room: 420, seed: 31 }).map((s) => ({ p: v(s.p.x, land.height(s.p.x, s.p.z) - 40, s.p.z), power: 0.5 + s.r * 0.5 }));
    if (near.length) {
      group.add(fountain(near, { each: 46, size: 42, speed: 1900, spread: 0.28, fall: 620, life: 3.2 }));
      group.add(fountain(near, { each: 9, size: 420, speed: 420, spread: 0.3, life: 9, soft: '#6b5a5a', order: 3 }));
    }
    const material = stoneMaterial(kit, 'concrete', { scale: 700, gain: 1.9, colour: 0.25 });
    soup.build(material, group);
    group.add(crowd(people, { size: 125, coats: ['#ff7a24', '#ffd23c', '#e8e8e8', '#ff7a24'], lit: 0.15 }));
    // Helicopters ride along, searching with their lights.
    const over = lane(way, { up: 2500, radius: 500 });
    for (let i = 0; i < 2; i++) {
      const h = helicopter(material);
      h.g.scale.setScalar(470);
      h.g.traverse((o) => (o.frustumCulled = false));
      group.add(h.g);
      let far = null;
      const last = v(0, 0, 0);
      ticks.push((t, dt, y, pos, at) => {
        const want = at + (i ? 9500 : 5200) + Math.sin(t * 0.23 + i * 2) * 2200;
        far = far === null || Math.abs(want - far) > 14000 ? want : far + (want - far) * (1 - Math.exp(-dt * 0.9));
        const s = way.at(far);
        s.p.addScaledVector(s.ahead, Math.max(0, far - way.length)).addScaledVector(s.right, (i ? -1 : 1) * (1500 + 500 * Math.sin(t * 0.31 + i))).add(v(0, over(clamp(far, 0, way.length)) + Math.sin(t * 0.7 + i) * 120 + i * 600, 0));
        h.g.position.copy(s.p);
        h.g.rotation.set(-0.16, s.yaw + Math.sin(t * 0.3 + i) * 0.25, Math.sin(t * 0.5 + i) * 0.1, 'YXZ');
        h.rotor.rotation.y = t * 31;
        h.cone.rotation.set(0.35 + Math.sin(t * 0.6 + i) * 0.35, 0, Math.sin(t * 0.43 + i * 2) * 0.5);
        h.lamp.visible = (t * 1.4 + i * 0.5) % 1 < 0.18;
        last.copy(s.p);
      });
    }
    // It wakes up as you ride, and goes off for the last third.
    let next = 1.5;
    const glow = view.hemi.intensity;
    ticks.push((t, dt, y, pos, at) => {
      const u = at / way.length;
      const want = u < 0.5 ? 0.3 + 0.25 * u : 1.15;
      power.value += (want - power.value) * (1 - Math.exp(-dt * (want > power.value ? 0.9 : 3)));
      heat.uHeat.value = power.value * (0.85 + 0.15 * Math.sin(t * 5.3) * Math.sin(t * 3.1));
      heat.uFlash.value *= Math.exp(-dt * 9);
      if (t > next) {
        next = t + (u > 0.5 ? 0.7 + r() * 1.6 : 3 + r() * 4) * (r() < 0.35 ? 0.12 : 1);
        if (!view.calm) heat.uFlash.value = 0.7 + r() * 0.6;
        for (const f of flares) f.on.value = Math.floor(r() * 7);
      }
      view.hemi.intensity = glow * (0.8 + 0.45 * heat.uHeat.value + 0.7 * heat.uFlash.value);
    });
    group.add(specks({ count: 150, size: 9, colour: '#8a8088', wind: [70, -130, 60], alpha: 0.7 }));
    return { height: (x, z) => land.height(x, z) };
  },
};
