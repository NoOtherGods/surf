// Rocket Coast (minimal): launch pads out at sea, and something is always taking off.
import * as THREE from 'three';
import { AIR, Soup, air, clamp, dice, mix, painted, rgb, smooth, v } from './kit.js';
import { banners, besides } from './depth.js';
import { TAU, crowd, drawn, gallery, lane, quad, seeds } from './life.js';
import { birds, clouds, shapes } from './worlds.js';
import { inSight } from './volcano.js';

const [WHITE, CORAL, INK, TEAL, SUN] = ['#fffaf0', '#f2603f', '#173a4a', '#2f8f98', '#ffc857'];

/** A flat sea in three blues, with the sun broken up on it. */
const sea = () => new THREE.ShaderMaterial({
  uniforms: { ...air, kD: { value: rgb('#1f7f8e') }, kS: { value: rgb('#38a3a8') }, kF: { value: rgb('#fff6e0') } },
  vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `${AIR}uniform vec3 kD,kS,kF;varying vec3 w;void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 p=w.xz;
    float far=smoothstep(9000.,60000.,l);float a=fbm2(p/5200.+uTime*.012);vec3 c=mix(kD,kS,smoothstep(.40,.46,a)*.8+.2*smoothstep(.55,.6,a));
    vec2 q=p/vec2(900.,240.)+vec2(uTime*.10,0.);float n=vnoise(q)*.6+vnoise(q*2.7+uTime*.2)*.4;float e=fwidth(n);c=mix(c,kF,smoothstep(.735,.735+e+.01,n)*.7*(1.-far));
    float to=pow(max(0.,dot(normalize(vec2(d.x,d.z)),normalize(uSun.xz))),14.);float g=vnoise(p/vec2(1300.,330.)+vec2(uTime*.5,uTime*.23));c=mix(c,kF,to*smoothstep(.62-.25*far,.66+.1*far,g)*.95);
    gl_FragColor=vec4(inAir(c,w),1.);}`,
});

/** One rocket, a unit tall, feet at 0. boosters: how many smaller ones are strapped on. */
function rocket(G, { band = CORAL, boosters = 0, slim = 0.052 }) {
  const soup = new Soup(1e9);
  const o = (x, y, z) => v(x, y, z);
  const tube = (x, z, r, tall, y0 = 0.045) => {
    soup.add(G.round, o(x, y0, z), { scale: [r, tall, r], colour: WHITE });
    const nose = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2(Math.max(0.0001, r * Math.cos((i / 12) * Math.PI / 2) ** 0.75), (i / 12) * r * 3.2)), 28);
    soup.add(nose, o(x, y0 + tall, z), { colour: band });
    soup.add(G.round, o(x, y0 + tall * 0.30, z), { scale: [r * 1.012, tall * 0.045, r * 1.012], colour: INK });
    soup.add(G.round, o(x, y0 + tall * 0.66, z), { scale: [r * 1.012, tall * 0.10, r * 1.012], colour: band });
    soup.add(new THREE.CylinderGeometry(r * 0.45, r * 0.85, 0.045, 20, 1, false), o(x, y0 - 0.02, z), { colour: INK });
  };
  tube(0, 0, slim, 0.78);
  for (let i = 0; i < boosters; i++) {
    const a = (i / boosters) * TAU + 0.4;
    tube(Math.cos(a) * slim * 1.72, Math.sin(a) * slim * 1.72, slim * 0.66, 0.42);
  }
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0, 0.15); s.lineTo(0.055, 0.05); s.lineTo(0.055, -0.03); s.closePath();
    soup.add(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }).translate(slim * 0.95, 0.045, -0.004), o(0, 0, 0), { turn: (i / 4) * TAU + 0.4 + (boosters ? Math.PI / boosters : 0), colour: band });
  }
  for (let i = 0; i < 5; i++) soup.add(G.unit, o(0, 0.52 + i * 0.022, slim * 0.985), { scale: [0.012, 0.012, 0.004], colour: SUN, kind: 1 });
  const g = new THREE.Group();
  soup.build(null, g);
  return g.children[0].geometry;
}

const FLAME = {
  vertexShader: 'varying vec2 u;varying vec3 n,e;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `${AIR}varying vec2 u;varying vec3 n,e;void main(){float d=1.-u.y;float f=abs(dot(normalize(n),normalize(e)));float w=.75+.25*sin(d*46.-uTime*70.);vec3 c=mix(vec3(1.,.42,.12),vec3(1.,.95,.75),smoothstep(.25,.9,f)*(1.-d*.6));gl_FragColor=vec4(c*pow(f,1.5)*(1.-d)*(1.4*w),1.);}`,
};
/** Fire under a rocket: points down from 0. */
function flame() {
  const g = new THREE.CylinderGeometry(0.045, 0.012, 0.75, 20, 8, true).translate(0, -0.36, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...FLAME, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...air } }));
  m.renderOrder = 5;
  m.frustumCulled = false;
  return m;
}

/**
 * The smoke of one launch, all of it worked out from the time since lift-off:
 * a wave that rolls out over the pad, and a trail where the rocket went.
 */
function smoke(count, { lean, pull, hold, low }) {
  const ball = new THREE.IcosahedronGeometry(1, 3);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', ball.attributes.position);
  seeds(g, count, 4, 71);
  const u = { uT: { value: -1 }, uLand: { value: 0 } };
  const mesh = drawn(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...u, kC: { value: rgb('#fffaf0') }, kS: { value: rgb('#9fc4cc') }, kH: { value: rgb('#ff9a52') } },
    vertexShader: `attribute vec4 seed;uniform float uT,uLand;varying vec3 w,n;varying float hot;void main(){
      float A=${pull.toFixed(4)},H=${hold.toFixed(2)};float ground=step(seed.x,.42);float born,age;vec3 p;float s;float a=seed.y*6.2831853;
      if(ground>.5){born=seed.z*(H+2.6);age=uT-born;float k=1.-exp(-age*.75);float far=(.16+.42*seed.w)*k;p=vec3(cos(a)*far,${low.toFixed(3)}+.05*seed.w-.30*k*seed.w*seed.w,sin(a)*far);s=(.04+.13*k)*(.6+.6*seed.w);hot=exp(-age*1.6)*.9;}
      else{float T=(seed.x-.42)/.58;born=H+sqrt(T)*9.;float f=born-H,h=.5*A*f*f;age=uT-born;p=vec3(${lean[0].toFixed(3)},0.,${lean[1].toFixed(3)})*h*h*.02+vec3(cos(a),0.,sin(a))*.05*(1.+age*.35)+vec3(0.,h-.12,0.);p.x+=sin(h*1.3)*age*.012;s=(.045+.05*sqrt(max(age,0.)))*(.7+.6*seed.w)*(1.+h*.05);hot=exp(-age*2.2);}
      if(uLand>.5&&ground<.5)age=-1.;
      s*=step(0.,age)*min(1.,age*5.)*smoothstep(30.,20.,uT);vec3 q=position;q*=1.+.16*sin(q.x*4.+seed.w*30.)*sin(q.y*5.+seed.z*20.);
      vec3 c0=(modelMatrix*vec4(p,1.)).xyz;s*=smoothstep(700.,2200.,distance(c0,cameraPosition));n=normalize(position);w=(modelMatrix*vec4(p+q*s,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}uniform vec3 kC,kS,kH;varying vec3 w,n;varying float hot;void main(){vec3 m=normalize(n);float l=smoothstep(-.35,.55,dot(m,uSun)+.25*m.y);vec3 c=mix(kS,kC,l);c=mix(c,mix(kH,vec3(1.,.93,.7),hot),clamp(hot*1.2,0.,1.));gl_FragColor=vec4(inAir(c,w),1.);}`,
  }), 0);
  mesh.visible = false;
  return { mesh, ...u };
}

export const rockets = {
  name: 'Rocket Coast', css: ['#46a7ad', '#ffb21f'],
  sky: { high: '#3f9fb4', mid: '#9ddad2', sunSize: 0.06, sun: '#fffdf0', stars: 0, bands: '#fff6e2' },
  sunAt: [0.40, 0.46, -0.79], sunColour: '#fff3d8', sunLight: 2.5, hemi: ['#f4f2ea', '#b08a84', 1.8],
  near: '#fff0cd', far: '#b9e2da', mist: '#d9f0e6', dens: 0.0000125, floor: [-9000, 2500, 0.35],
  ramp: { face: '#ffb21f', face2: '#ffcb4d', edge: '#fffaf0', keel: '#b5612a', seam: '#fff0c0', boost: '#f2603f', hop: '#173a4a', hop2: '#2f6f80', seamAmount: 0.45, self: 0.22 },
  gate: '#f2603f', theme: 'arcadia', streaks: ['#ffffff'],
  specks: { count: 120, size: 5, colour: '#ffffff', wind: [120, 20, 60], alpha: 0.8 },
  horizon: [
    { far: 42000, high: 6500, up: -6500, kind: 'hills', size: 1.1, colour: '#4a9a94', haze: 0.32 },
    { far: 95000, high: 26000, up: -9000, kind: 'clouds', size: 1.6, colour: '#fff4dc', haze: 0.26 },
    { far: 200000, high: 84000, up: -14000, kind: 'clouds', size: 1.4, colour: '#e6f3e6', haze: 0.45 },
  ],
  build({ way, group, ticks, view }) {
    const r = dice(52);
    const soup = new Soup();
    const G = shapes();
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2), sea());
    water.frustumCulled = false;
    water.renderOrder = 1;
    group.add(water);
    const seaAt = (y) => Math.max(way.low - 3000, y - 15000);
    ticks.push((t, dt, y, pos) => water.position.set(pos[0], seaAt(y), pos[2]));

    const people = [];
    const material = painted({ key: 'rocket', rim: 0.15, windows: ['#ffe9b0', '#bff4f0'] });
    const beam = (a, b, w, colour) => {
      const e = b.clone().sub(a);
      soup.add(G.unit, a, { turn: Math.atan2(e.x, e.z), tip: [Math.PI / 2 - Math.asin(clamp(e.y / e.length(), -1, 1)), 0], scale: [w, e.length(), w], colour });
    };
    /** An open steel tower, crossed all the way up. */
    const lattice = (p, w, h, colour, turn = 0) => {
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [(x * Math.cos(turn) + z * Math.sin(turn)) * w / 2, (-x * Math.sin(turn) + z * Math.cos(turn)) * w / 2]);
      const at = (i, y) => p.clone().add(v(c[i % 4][0], y, c[i % 4][1]));
      const n = Math.max(2, Math.round(h / (w * 1.1)));
      for (let i = 0; i < 4; i++) {
        beam(at(i, 0), at(i, h), w * 0.085, colour);
        for (let k = 0; k < n; k++) {
          beam(at(i, (k / n) * h), at(i + 1, ((k + 1) / n) * h), w * 0.045, colour);
          beam(at(i, ((k + 1) / n) * h), at(i + 1, ((k + 1) / n) * h), w * 0.05, colour);
        }
      }
    };
    /** A round deck on legs that go down to the sea. */
    const deck = (p, R, colour = WHITE) => {
      const down = Math.max(2600, p.y - seaAt(p.y) + 200);
      soup.add(G.round, p.clone().add(v(0, -R * 0.08, 0)), { scale: [R, R * 0.08, R], colour });
      soup.add(G.round, p.clone().add(v(0, -R * 0.16, 0)), { scale: [R * 0.92, R * 0.08, R * 0.92], colour: CORAL });
      soup.add(G.round, p.clone().add(v(0, -R * 0.3, 0)), { scale: [R * 0.8, R * 0.14, R * 0.8], colour: INK });
      for (let k = 0; k < 4; k++) {
        const a = k * TAU / 4 + 0.4;
        const f = v(Math.cos(a), 0, Math.sin(a));
        soup.add(G.round, p.clone().addScaledVector(f, R * 0.6).add(v(0, -down, 0)), { scale: [R * 0.085, down - R * 0.2, R * 0.085], colour: WHITE });
        for (let h = R * 1.4; h < Math.min(down, 9000); h += R * 1.4) {
          const g = v(Math.cos(a + TAU / 4), 0, Math.sin(a + TAU / 4));
          beam(p.clone().addScaledVector(f, R * 0.6).add(v(0, -h, 0)), p.clone().addScaledVector(g, R * 0.6).add(v(0, -h + R * 1.1, 0)), R * 0.035, TEAL);
        }
      }
    };

    const shapesOf = [rocket(G, { boosters: 2 }), rocket(G, { band: TEAL, slim: 0.06 }), rocket(G, { band: SUN, boosters: 4, slim: 0.046 })];
    const booster = rocket(G, { band: INK, slim: 0.07 });
    const shake = { value: 0 }; // how bright all the engines are together
    const flights = [];
    /** A rocket that goes when a rider comes near, or a booster that comes back down. */
    const launch = (p, tall, k, when, { land = false, group: into = group, puffs = 150, pull = 0.17, hold = 1.6, lead = 9500, seconds = 30 } = {}) => {
      const lean = [Math.cos(k * 2.4), Math.sin(k * 2.4)];
      const body = new THREE.Mesh(land ? booster : shapesOf[k % 3], material);
      const fire = flame();
      const cloud = smoke(puffs, { lean, pull, hold, low: 0.02 });
      body.castShadow = true;
      for (const m of [body, fire]) { m.scale.setScalar(tall); m.position.copy(p); }
      body.frustumCulled = false;
      cloud.mesh.scale.setScalar(tall);
      cloud.mesh.position.copy(p);
      into.add(body, fire, cloud.mesh);
      let T = -1;
      cloud.uLand.value = land ? 1 : 0;
      const down = 11;
      ticks.push((t, dt, y, pos, at) => {
        const ahead = when - at;
        if (T < 0 && ahead < lead && ahead > -lead * 0.35) T = 0;
        if (T >= 0) T = Math.min(seconds + 1, T + dt);
        if (Math.abs(ahead) > lead * 2.2) T = -1;
        const f = land ? Math.max(0, down - Math.max(0, T)) : Math.max(0, T - hold);
        const h = 0.5 * (land ? pull * 0.55 : pull) * f * f;
        const [x, z] = lean.map((c) => c * h * h * 0.02);
        for (const m of [body, fire]) {
          m.position.set(p.x + x * tall, p.y + h * tall, p.z + z * tall);
          m.rotation.set(z * 0.05, 0, -x * 0.05);
        }
        const lit = land ? T >= 0 && T < down + 0.4 : T >= 0 && T < seconds;
        fire.visible = lit;
        fire.scale.set(tall, tall * (land ? 0.7 : Math.min(1, 0.25 + T * 0.5)) * (0.92 + 0.08 * Math.sin(t * 60)), tall);
        body.visible = land ? T >= 0 : T < seconds;
        cloud.mesh.visible = T >= 0 && T < 30 && (!land || T > down - 1.6);
        cloud.uT.value = land ? T - down + 1.6 : T;
        if (lit && !land) shake.value = Math.max(shake.value, clamp(tall / Math.hypot(p.x - pos[0], p.y - pos[1], p.z - pos[2]) * 1.2) * smooth(9, 1, f));
      });
      flights.push(p);
    };

    // The spaceport: pads, tank farms, dishes and hangars, all on their own platforms.
    const taken = [];
    const free = (p, R) => taken.every((q) => Math.hypot(q.p.x - p.x, q.p.z - p.z) > q.R + R + 500);
    const dishes = [];
    let n = 0;
    for (let d = 5200; d < way.length - 2000; d += 7600) {
      for (let k = 0; k < 16; k++) {
        const side = (n % 2 ? 1 : -1) * (k % 4 === 3 ? -1 : 1);
        const land = n % 3 === 2;
        const tall = land ? mix(1500, 2100, r()) : mix(2500, 4200, r());
        const R = tall * 0.32;
        const s = way.beside(d + (r() - 0.3) * 2200, side * (R + 1500 + k * 260), mix(-1500, -500, r()));
        // A rocket needs the sky over it as well.
        if (!way.clear(s.p, R * 1.05, s.p.y - 15000, s.p.y + 24000, 700) || !free(s.p, R)) continue;
        taken.push({ p: s.p, R });
        deck(s.p, R);
        soup.add(G.round, s.p, { scale: [R * 0.5, 14, R * 0.5], colour: SUN });
        soup.add(G.round, s.p, { scale: [R * 0.42, 18, R * 0.42], colour: INK });
        if (!land) {
          const g = s.p.clone().addScaledVector(s.right, side * tall * 0.17);
          lattice(g, tall * 0.075, tall * 1.02, CORAL, s.yaw);
          for (const h of [0.35, 0.58, 0.8]) beam(g.clone().add(v(0, tall * h, 0)), s.p.clone().addScaledVector(s.right, side * tall * 0.07).add(v(0, tall * h, 0)), tall * 0.018, WHITE);
          soup.add(ball, g.clone().add(v(0, tall * 1.03, 0)), { scale: tall * 0.012, colour: '#ff4a3a', kind: 1 });
        }
        launch(s.p.clone().add(v(0, 16, 0)), tall, n, d, { land, lead: land ? 16000 : 12500 });
        // The ground crew, well back on the edge.
        const face = s.right.clone().multiplyScalar(-side);
        for (let j = 0; j < 16; j++) {
          const a = Math.atan2(face.z, face.x) + (j / 15 - 0.5) * 2;
          people.push({ p: s.p.clone().add(v(Math.cos(a) * R * 0.9, 0, Math.sin(a) * R * 0.9)), yaw: Math.atan2(face.x, face.z) + (r() - 0.5) });
        }
        n++;
        break;
      }
    }
    for (let i = 0; i < way.length / 520; i++) {
      const R = mix(420, 900, r() ** 1.3);
      const s = way.beside(i * 520, (r() < 0.5 ? -1 : 1) * mix(1700, 9500, r()), mix(-1500, 300, r()));
      if (!way.clear(s.p, R, s.p.y - 15000, s.p.y + R * 3, 700) || !free(s.p, R)) continue;
      taken.push({ p: s.p, R });
      const { p } = s;
      deck(p, R, i % 4 ? WHITE : '#f4e6cf');
      const at = (a, q, h = 0) => p.clone().add(v(Math.cos(a) * R * q, h, Math.sin(a) * R * q));
      if (i % 4 === 0) { // tanks
        for (let k = 0; k < 4; k++) {
          const a = k * TAU / 4;
          soup.add(ball, at(a, 0.5, R * 0.34), { scale: R * 0.27, colour: k % 2 ? WHITE : CORAL });
          for (let j = 0; j < 4; j++) soup.add(G.round, at(a, 0.5).add(v(Math.cos(j * 1.57) * R * 0.2, 0, Math.sin(j * 1.57) * R * 0.2)), { scale: [R * 0.02, R * 0.3, R * 0.02], colour: INK });
        }
      } else if (i % 4 === 1) dishes.push({ p, R });
      else if (i % 4 === 2) { // the hangar where they are put together
        soup.add(G.unit, p, { turn: s.yaw, scale: [R * 0.95, R * 1.5, R * 0.8], colour: WHITE });
        soup.add(G.unit, p, { turn: s.yaw, scale: [R * 0.34, R * 1.3, R * 0.82], colour: INK });
        soup.add(G.unit, p.clone().add(v(0, R * 1.5, 0)), { turn: s.yaw, scale: [R * 1.02, R * 0.09, R * 0.87], colour: CORAL });
        soup.add(G.unit, p.clone().addScaledVector(s.right, R * 0.6), { turn: s.yaw, scale: [R * 0.26, R * 0.5, R * 0.6], colour: TEAL, kind: 0.5 });
      } else { // a museum piece on its stand
        lattice(at(0, 0), R * 0.2, R * 1.6, INK, 0.3);
        soup.add(G.dome, at(0, 0, R * 1.6), { scale: R * 0.3, colour: SUN });
        soup.add(G.dome, at(2, 0.55), { scale: R * 0.28, colour: WHITE });
        soup.add(G.dome, at(4, 0.6), { scale: R * 0.2, colour: TEAL });
      }
      for (let k = 0; k < R / 55; k++) { const a = r() * TAU; people.push({ p: at(a, 0.9), yaw: r() * TAU }); }
    }
    group.add(gallery(way, soup, { unit: G.unit, deck: WHITE, trim: CORAL, every: 5200, coats: [SUN, CORAL, '#ffffff', TEAL], flags: [CORAL, SUN, INK] }));
    group.add(banners(way, soup, G.unit, { colours: [SUN, WHITE, INK], pole: WHITE, every: 2300, wide: 700, tall: 220 }));
    soup.build(material, group);
    group.add(crowd(people, { size: 118, coats: [SUN, CORAL, '#ffffff', TEAL] }));
    // Dishes that follow the rockets.
    const bowl = new Soup(1e9);
    bowl.add(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2((i / 8) * 0.62 + 0.001, 0.32 * (i / 8) ** 2)), 32), v(0, 0, 0), { colour: WHITE });
    bowl.add(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2((1 - i / 8) * 0.62 + 0.001, 0.32 * (1 - i / 8) ** 2 - 0.012)), 32), v(0, 0, 0), { colour: TEAL });
    bowl.add(G.unit, v(0, 0, 0), { scale: [0.02, 0.42, 0.02], colour: INK });
    bowl.add(ball, v(0, 0.42, 0), { scale: 0.045, colour: CORAL });
    const one = new THREE.Group();
    bowl.build(material, one);
    const mast = new Soup();
    for (const [i, { p, R }] of dishes.entries()) {
      mast.add(G.round, p, { scale: [R * 0.13, R * 0.75, R * 0.13], colour: WHITE });
      const m = new THREE.Mesh(one.children[0].geometry, material);
      m.position.copy(p).add(v(0, R * 0.78, 0));
      m.scale.setScalar(R);
      m.castShadow = true;
      group.add(m);
      ticks.push((t) => m.rotation.set(0.75 + 0.2 * Math.sin(t * 0.3 + i), t * 0.25 + i, 0, 'YXZ'));
    }
    mast.build(material, group);

    // The moonshot: as tall as a mountain, in sight all along, and off it goes at two thirds.
    const tall = 30000;
    const spots = inSight(way, 9000, Math.max(1, Math.round(way.size * 0.6)), (u) => (u > 0.5 && u < 0.85 ? 3 : 0.6));
    const base = spots[0].clone().setY(way.near(spots[0].x, spots[0].z).y - 6500);
    const farOff = new THREE.Group();
    ticks.push((t, dt, y, pos) => {
      const f = Math.min(1, 50000 / Math.hypot(base.x - pos[0], base.z - pos[2]));
      farOff.scale.setScalar(f);
      farOff.position.set(...pos).multiplyScalar(1 - f);
    });
    group.add(farOff);
    const site = new Soup(1e9);
    const down = base.y - seaAt(base.y) + 9000;
    site.add(G.round, base.clone().add(v(0, -tall * 0.05, 0)), { scale: [tall * 0.32, tall * 0.05, tall * 0.32], colour: WHITE });
    site.add(G.round, base.clone().add(v(0, -tall * 0.09, 0)), { scale: [tall * 0.29, tall * 0.045, tall * 0.29], colour: CORAL });
    for (let i = 0; i < 6; i++) site.add(G.round, base.clone().add(v(Math.cos(i * 1.047) * tall * 0.22, -down, Math.sin(i * 1.047) * tall * 0.22)), { scale: [tall * 0.022, down - tall * 0.05, tall * 0.022], colour: WHITE });
    for (const [m] of [[site]]) m.build(material, farOff);
    const away = base.clone().sub(way.at(way.length * 0.66).p).setY(0).normalize();
    const foot = base.clone().add(v(-away.z * tall * 0.17, 0, away.x * tall * 0.17));
    lattice(foot, tall * 0.07, tall * 1.04, CORAL, 0.4);
    for (const h of [0.3, 0.55, 0.8]) beam(foot.clone().add(v(0, tall * h, 0)), base.clone().add(v(0, tall * h, 0)), tall * 0.014, WHITE);
    soup.build(material, farOff);
    launch(base, tall, 2, way.length * 0.62, { group: farOff, puffs: 420, pull: 0.05, hold: 2, lead: 22000, seconds: 34 });

    // Chase planes: they fly ahead in formation and roll now and then.
    const jet = new Soup(1e9);
    jet.add(ball, v(0, 0, 0), { scale: [0.07, 0.07, 0.62], colour: WHITE });
    jet.add(ball, v(0, 0.055, -0.22), { scale: [0.045, 0.05, 0.15], colour: INK });
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.18); wing.lineTo(0.62, 0.16); wing.lineTo(0.62, 0.26); wing.lineTo(0, 0.24); wing.closePath();
    for (const s of [-1, 1]) {
      jet.add(new THREE.ExtrudeGeometry(wing, { depth: 0.014, bevelEnabled: false }).rotateX(Math.PI / 2), v(0, 0, 0), { scale: [s, 1, 1], colour: s > 0 ? CORAL : CORAL });
      jet.add(new THREE.ExtrudeGeometry(wing, { depth: 0.012, bevelEnabled: false }).rotateX(Math.PI / 2).scale(0.42, 1, 0.5), v(0, 0.02, 0.5), { scale: [s, 1, 1], colour: WHITE });
    }
    jet.add(G.unit, v(0, 0.03, 0.5), { tip: [0.5, 0], scale: [0.014, 0.26, 0.16], colour: CORAL });
    jet.add(ball, v(0, 0, 0.6), { scale: [0.05, 0.05, 0.09], colour: SUN, kind: 1 });
    const jg = new THREE.Group();
    jet.build(material, jg);
    jg.children[0].geometry.index.array; // both wings are drawn from either side
    const jm = painted({ key: 'jet', rim: 0.15, side: THREE.DoubleSide });
    const over = lane(way, { up: 2500, radius: 500 });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(jg.children[0].geometry, jm);
      m.scale.setScalar(620);
      m.frustumCulled = false;
      m.castShadow = true;
      group.add(m);
      let far = null;
      ticks.push((t, dt, y, pos, at) => {
        const want = at + 6200 + Math.sin(t * 0.21) * 2600 - (i ? 900 : 0);
        far = far === null || Math.abs(want - far) > 14000 ? want : far + (want - far) * (1 - Math.exp(-dt));
        const s = way.at(far);
        const x = Math.sin(t * 0.27) * 1300 + [0, -900, 900][i];
        m.position.copy(s.p).addScaledVector(s.ahead, Math.max(0, far - way.length)).addScaledVector(s.right, x).add(v(0, over(clamp(far, 0, way.length)) + 300 + Math.sin(t * 0.5 + i) * 90, 0));
        const roll = smooth(0, 1.6, (t + i * 0.25) % 11) * TAU;
        m.rotation.set(0, s.yaw - Math.cos(t * 0.27) * 0.18, -Math.cos(t * 0.27) * 0.5 + roll, 'YXZ');
      });
    }
    // Everything turns warm for a moment when an engine lights up.
    const sun = view.sun.intensity;
    const hemi = view.hemi.intensity;
    ticks.push((t, dt) => {
      view.hemi.intensity = hemi * (1 + 0.35 * shake.value);
      view.sun.intensity = sun * (1 + 0.12 * shake.value * (0.7 + 0.3 * Math.sin(t * 37)));
      shake.value *= Math.exp(-dt * 3);
    });
    group.add(clouds(way, '#fff8ea', r, { count: Math.round(70 * way.size), near: 3600, far: 17000, up: -3200, whole: true }));
    group.add(birds(Array.from({ length: Math.round(60 * way.size) }, () => { const s = way.beside(r() * way.length, (r() - 0.5) * 6000, 200 + r() * 1300); return { p: s.p, r: 300 + r() * 900 }; }), '#ffffff', 48));
  },
};
