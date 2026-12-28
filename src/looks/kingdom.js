// Sunken Kingdom (painterly): a drowned city that never emptied, and what sleeps under it.
import * as THREE from 'three';
import { AIR, Soup, air, clamp, dice, dress, fbm, mix, rgb, smooth, v } from './kit.js';
import { besides } from './depth.js';
import { TAU, crowd, drawn, journey, quad, seeds } from './life.js';
import { BRUSH, F, brushRamps, brushed, strokes } from './paint.js';
import { arm, armSkin, cruise, jellies, kelp, manta, mantaSkin, schools, turtle, turtleSkin, whale, whaleSkin } from './creatures.js';
import { terrain } from './land.js';
import { parade } from './worlds.js';

// Sunlight that the waves far above have drawn into a net.
const CAUS = `float caus(vec3 w){float far=smoothstep(9500.,3000.,distance(w,cameraPosition));if(far<.02)return 0.;vec2 p=w.xz/430.+w.y/1100.;float t=uTime*.34;float a=vnoise(p+vec2(t,-t*.6)),b=vnoise(p*1.63+vec2(-t*.8,t)+9.);
  return pow(max(0.,1.-abs(a+b-1.)*2.),7.)*far;}`;
const net = (k) => `if(vWN.y>-.1)light+=pow(uNear,vec3(2.2))*caus(vW)*smoothstep(-.1,.8,normalize(vWN).y)*${k.toFixed(2)};`;

/** Looking up at the surface: a shimmering window of light, and blue that goes on for ever. */
const waterSky = (high = '#4fc4cf', deep = '#0c3557') => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...air, tB: { value: strokes() }, kH: { value: rgb(high) }, kD: { value: rgb(deep) } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader: `${AIR}${BRUSH}uniform vec3 kH,kD;varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec2 u=n.xz/(abs(h)+.22);vec3 b=texture2D(tB,u*.5).rgb;
    vec3 a=airAt(n);float hh=h+(b.r-.5)*.10;vec3 c=mix(a,kH,smoothstep(.02,.75,hh));c=mix(c,kD,smoothstep(.0,-.6,h));
    float s=max(0.,dot(n,uSun));vec2 q=u*2.4;float t=uTime*.25;float net=0.;
    if(h>.18){vec2 e=q+vec2(t,t*.5),i=q*1.8-vec2(t*.7,t)+7.;float w=.6*vnoise(e)+.34*vnoise(e*2.03+17.),w2=.6*vnoise(i)+.34*vnoise(i*2.03+17.);net=pow(max(0.,1.-abs(w+w2-1.)*2.6),4.);c+=uNear*net*smoothstep(.18,.7,h)*(.18+.55*s*s);}
    c=mix(c,vec3(1.,1.,.92),smoothstep(.93,1.,s+.05*(net-.3))*.9);
    // Rays that fan out from the light.
    vec3 x=normalize(cross(uSun,vec3(0.,0.,1.))),y=cross(uSun,x);float ang=atan(dot(n,x),dot(n,y));if(s>.15){float ray=vnoise(vec2(ang*7.,uTime*.12))*vnoise(vec2(ang*19.,uTime*.2+4.));c+=uNear*ray*pow(s,2.5)*.75;}gl_FragColor=vec4(laid(c,b,.07)+(hash1(gl_FragCoord.xy)-.5)/255.,1.);}`,
});

/** Shafts of light that stand in the water round the rider. */
function shafts(count) {
  const g = seeds(quad(), count, 4, 83);
  return drawn(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air },
    vertexShader: `attribute vec4 seed;uniform float uTime;uniform vec3 uSun;varying vec2 q;varying float a;void main(){float R=9500.;vec3 p=vec3(seed.x,0.,seed.y)*2.*R;p.xz=mod(p.xz-cameraPosition.xz,2.*R)-R;float l=length(p.xz);
      vec3 up=normalize(uSun+vec3(0.,.5,0.));vec3 c=p+vec3(0.,1500.,0.);vec3 to=normalize(c);vec3 r=normalize(cross(up,to));q=position.xy;a=smoothstep(R,R*.6,l)*smoothstep(900.,3000.,l)*(.5+.5*sin(uTime*(.25+.3*seed.z)+seed.w*30.));
      vec3 w=cameraPosition+c+up*q.y*7500.+r*q.x*mix(160.,620.,seed.z)*(1.-.35*q.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'uniform vec3 uNear;varying vec2 q;varying float a;void main(){gl_FragColor=vec4(uNear*a*.16*smoothstep(1.,.0,abs(q.x))*smoothstep(-1.,-.2,q.y),1.);}',
  }), 5);
}

/** Sand and old rock, with coral crusts. */
const seabed = (colours = ['#d9c89a', '#3d5f86', '#5a4a86', '#d8607a']) => dress(new THREE.MeshLambertMaterial(), {
  key: 'seabed',
  head: `${BRUSH}${CAUS}vec3 bs;uniform vec3 k0,k1,k2,k3;`,
  uniforms: { tB: { value: strokes() }, ...Object.fromEntries(colours.map((c, i) => [`k${i}`, { value: new THREE.Color(c) }])) },
  body: `vec3 n=normalize(vWN);bs=brushAt(vW,n,1000.);vec3 big=brushAt(vW+300.,n,4300.);float m=vnoise(vW.xz/900.);
    vec3 c=mix(mix(k1,k2,smoothstep(.35,.65,big.g+.3*(m-.5))),k0,smoothstep(.70,.86,n.y+(bs.r-.5)*.2));
    float flat_=smoothstep(.8,.95,n.y)*smoothstep(9000.,2500.,distance(vW,cameraPosition));if(flat_>.02)c*=1.+.07*flat_*sin((vW.x+vW.z*.6)/70.+6.*vnoise(vW.xz/700.));
    float co=smoothstep(.95,.7,n.y);if(co>.02)co*=smoothstep(.62,.70,vnoise(vW.xz/340.+vW.y/300.)*.6+bs.b*.5);c=mix(c,mix(k3,vec3(.95,.45,.12),step(.55,m)),co*.8);
    c=laid(laid(c,big,.3),bs,.42);${net(0.75)}diffuseColor.rgb=c;`,
  normal: 'normal=normalize(normal+(viewMatrix*vec4((bs.rbg-.5)*.6,0.)).xyz);',
});

const onion = new THREE.LatheGeometry([[0.001, 1.9], [0.05, 1.5], [0.16, 1.18], [0.5, 0.86], [0.86, 0.56], [1, 0.3], [0.92, 0.1], [0.74, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 13);
const bead = new THREE.SphereGeometry(1, 7, 4);

export const kingdom = {
  name: 'Sunken Kingdom',
  sunAt: [0.26, 0.74, -0.62], sunColour: '#f4fff0', sunLight: 2.5, hemi: ['#a8dcd8', '#6a5f9a', 1.7],
  near: '#a6f2dc', far: '#1b6f98', mist: '#14527a', dens: 0.0000335, floor: [-5200, 2600, 0.5],
  ramp: { face: '#ff6f78', face2: '#ff9a86', edge: '#fff3d0', keel: '#8a3f6a', seam: '#d85f72', boost: '#fff0a0', hop: '#2f7f9a', hop2: '#58b4b8', seamAmount: 0.4, self: 0.42, glow: 0.2 },
  gate: '#ffe28a', theme: 'arcadia', streaks: ['#d8fff4'], handLight: 0.95,
  specks: { count: 230, size: 8, colour: '#d8fff6', wind: [15, 210, 25], alpha: 0.6 },
  horizon: [
    { far: 17000, high: 7000, up: -3400, kind: 'city', colour: '#1a5a86', haze: 0.35, lights: 0.4 },
    { far: 38000, high: 17000, up: -5000, kind: 'peaks', size: 0.9, colour: '#1f6590', haze: 0.55 },
  ],
  skyMaterial() { return waterSky(...(this.water ?? [])); },
  rampMaterial() { return brushRamps(this.ramp, { key: 'sea', head: CAUS, body: net(0.5) }); },
  build({ way, group, ticks }) {
    const r = dice(63);
    const G = F();
    const soup = new Soup();
    const pick = (list) => list[(r() * list.length) | 0];
    const land = terrain(way, { seed: 21, low: -2300, wide: 1700, steep: 0.95, crest: 1500, rough: 1700, fine: 26, close: 8500, reach: 24000, material: seabed(this.bed) });
    group.add(land.group);
    const floor = (p) => land.height(p.x, p.z);
    const [WALL, OLD, GOLD, ROSE, TEAL] = ['#e9dcc0', '#b9c6b4', '#ffc866', '#e8708a', '#3fa0a8'];
    const people = [];
    const pane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

    /** A tower of the old city: a tapering shell with a ring of balconies and an onion dome. */
    const tower = (p, R, h, { crowded = null, deep = 900 } = {}) => {
      const wall = r() < 0.7 ? WALL : OLD;
      soup.add(G.stem, p.clone().add(v(0, -deep, 0)), { scale: [R, h + deep, R], colour: wall, kind: 0.2 });
      const top = R * 0.62;
      const at = (y) => p.clone().add(v(0, y, 0));
      const wide = (y) => mix(R, top, (y + deep) / (h + deep));
      for (const k of [0.42, 0.72, 1]) {
        soup.add(G.disc, at(h * k - R * 0.1), { scale: [wide(h * k) * 1.28, R * 0.12, wide(h * k) * 1.28], colour: k === 1 ? GOLD : wall });
        if (R > 220) soup.add(G.disc, at(h * k - R * 0.22), { scale: [wide(h * k) * 1.12, R * 0.13, wide(h * k) * 1.12], colour: ROSE });
      }
      soup.add(onion, at(h), { scale: top * 1.05, colour: pick([TEAL, ROSE, '#5a6fc0']) });
      soup.add(bead, at(h + top * 2.05), { scale: top * 0.13, colour: GOLD, kind: 1 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + j;
        const y = h * [0.24, 0.52, 0.82][j];
        const w = wide(y);
        soup.add(pane, at(y).add(v(Math.sin(a) * w * 1.01, 0, Math.cos(a) * w * 1.01)), { turn: a, scale: [w * 0.3, w * 0.6, 1], colour: r() < 0.75 ? '#ffe9a0' : '#8ff0dc', kind: 1 });
      }
      if (crowded) for (let i = 0; i < 9; i++) {
        const a = Math.atan2(crowded.x, crowded.z) + (i / 8 - 0.5) * 2.2;
        const k = i % 2 ? 0.72 : 0.42;
        const w = wide(h * k) * 1.16;
        people.push({ p: at(h * k + R * 0.02).add(v(Math.sin(a) * w, 0, Math.cos(a) * w)), yaw: a });
      }
    };
    /** Where the course winds down over one spot, no more stands there than anywhere else. */
    const room = (size, most) => {
      const cells = new Map();
      return (p) => {
        const id = `${Math.round(p.x / size)} ${Math.round(p.z / size)}`;
        const n = cells.get(id) ?? 0;
        if (n < most) cells.set(id, n + 1);
        return n < most;
      };
    };
    const [forReefs, forWeeds] = [room(3000, 9), room(3000, 14)];
    const [twig, drum] = [new THREE.CylinderGeometry(0.62, 1, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.CylinderGeometry(1, 1, 1, 9).translate(0, 0.5, 0)];
    /** Branching coral, sponges and fans. */
    const reef = (p, s) => {
      const c = pick(['#ff7f8a', '#ffb04a', '#c86ad0', '#f4e06a', '#ff5f6a']);
      const kind = (r() * 4) | 0;
      if (kind === 0) for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const tip = [Math.cos(a) * 0.65 * (0.4 + r()), Math.sin(a) * 0.65 * (0.4 + r())];
        soup.add(twig, p, { tip, scale: [s * 0.1, s * mix(0.7, 1.3, r()), s * 0.1], colour: c });
        soup.add(twig, p.clone().add(v(0, s * 0.3, 0)), { tip: [tip[0] * 1.8, tip[1] * 1.8], turn: 1, scale: [s * 0.06, s * 0.6, s * 0.06], colour: c });
      } else if (kind === 1) for (let i = 0; i < 6; i++) {
        const q = p.clone().add(v(Math.cos(i * 2.4) * s * 0.3, -20, Math.sin(i * 2.4) * s * 0.3));
        const h = s * mix(0.5, 1.4, r());
        soup.add(drum, q, { scale: [s * 0.17, h, s * 0.17], colour: c });
        soup.add(drum, q.add(v(0, h, 0)), { scale: [s * 0.11, 6, s * 0.11], colour: '#3a2450' });
      } else if (kind === 2) soup.add(G.leaf[i3()], p, { scale: [s * 0.8, s * 0.55, s * 0.8], colour: c });
      else for (let i = 0; i < 3; i++) soup.add(drum, p.clone().add(v((i - 1) * s * 0.4, 0, (i % 2) * s * 0.3)), { turn: r() * 3, tip: [Math.PI / 2 - 0.1, 0], scale: [s * 0.7, 18, s * 0.9], colour: c });
    };
    const i3 = () => (r() * 3) | 0;

    // The city on both sides of the way down.
    const taken = [];
    for (let i = 0; i < way.length / 330; i++) {
      const near = r() < 0.4;
      const R = near ? mix(230, 400, r()) : mix(380, 900, r());
      const side = r() < 0.5 ? -1 : 1;
      const s = way.beside(i * 330, side * (near ? mix(1500, 2500, r()) : mix(2900, 11000, r())));
      const y = floor(s.p);
      const h = Math.min(near ? s.p.y - y + mix(200, 1500, r()) : mix(2600, 7600, r()), R * 13);
      if (h < R * 3 || s.p.y - y > 7000 || !way.clear(s.p, R * 1.35, y, y + h + R * 1.6, 560) || taken.some((q) => Math.hypot(q[0].x - s.p.x, q[0].z - s.p.z) < q[1] + R * 1.5 + 160)) continue;
      taken.push([s.p, R * 1.5, y + h + R * 2]);
      tower(v(s.p.x, y, s.p.z), R, h, { crowded: near ? s.right.clone().multiplyScalar(-side) : null });
      // Smaller ones lean on it.
      for (let k = 0; k < 2; k++) {
        const a = r() * TAU;
        const q = v(s.p.x + Math.cos(a) * R * 1.5, 0, s.p.z + Math.sin(a) * R * 1.5);
        q.y = floor(q);
        if (way.clear(q, R * 0.6, q.y, q.y + h * 0.6, 480)) tower(q, R * 0.5, h * mix(0.3, 0.55, r()));
      }
    }
    // An avenue of columns, some of them down.
    for (let d = 3500, side = -1; d < way.length; d += 15000, side = -side) {
      parade(way, { from: d, to: d + 8000, side, off: 1750, step: 900, radius: 190, up: -1500, high: 1900 }, (s, i) => {
        const y = floor(s.p);
        const high = 1500 + (i % 3) * 500;
        const broken = i % 4 === 2;
        soup.add(G.disc, v(s.p.x, y - 200, s.p.z), { scale: [210, Math.max(200, s.p.y - y + 200), 210], colour: OLD, kind: 0.2 });
        soup.add(broken ? G.stump : G.tall, s.p, { turn: s.yaw, scale: broken ? 85 : [85, high / 34 * 1.2, 85], colour: WALL });
        if (!broken) soup.add(G.ball, s.p.clone().add(v(0, high * 1.2 + 120, 0)), { scale: 130, colour: '#ffe28a', kind: 1 });
      });
    }
    // Reefs and kelp right beside the ramps.
    for (let i = 0; i < way.length / 70; i++) {
      const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(900, 5200, r() ** 1.3));
      const size = mix(120, 460, r() ** 1.5);
      const y = floor(s.p);
      if (way.clear(s.p, size, y, y + size * 1.4, 300) && forReefs(s.p)) reef(v(s.p.x, y - 10, s.p.z), size);
    }
    const weeds = [];
    for (let i = 0; i < way.length / 34; i++) {
      const s = way.beside(r() * way.length, (r() < 0.5 ? -1 : 1) * mix(1350, 5200, r() ** 1.4));
      const y = floor(s.p);
      const tall = Math.min(5200, mix(1400, 4200, r()));
      if (fbm(s.p.x / 2600, s.p.z / 2600, 2) < 0.36 || s.p.y - y > 6500 || !way.clear(s.p, 200, y, y + tall, 760) || !forWeeds(s.p)) continue;
      weeds.push({ p: v(s.p.x, y - 40, s.p.z), tall });
    }
    group.add(kelp(weeds));
    // The palace, ahead at the start and there at the end.
    const palace = (p, k) => {
      const at = (x, z) => p.clone().add(v(x * k, 0, z * k));
      soup.add(G.disc, p.clone().add(v(0, -6 * k, 0)), { scale: [5 * k, 6 * k, 5 * k], colour: OLD, kind: 0.2 });
      for (const [x, z, R, h] of [[0, 0, 1.25, 11], [-1.9, 0.6, 0.7, 7.5], [1.9, 0.6, 0.7, 7.5], [-3.3, 1, 0.55, 5.2], [3.3, 1, 0.55, 5.2], [-1, 2, 0.5, 5], [1, 2, 0.5, 5], [-2.7, -1.6, 0.6, 6.4], [2.7, -1.6, 0.6, 6.4]]) tower(at(x, z), R * k, h * k, { deep: 0 });
      soup.add(G.gate, at(0, 2.6), { scale: 0.13 * k, colour: GOLD });
      soup.add(G.unit, at(0, 2.4), { scale: [1.2 * k, 1.7 * k, 0.1 * k], colour: '#ffe9a0', kind: 1 });
    };
    palace(way.landmark(way.at(0), 15000, 1200, -3600, 4200, -4000, 14000), 850);
    const end = way.at(way.length);
    palace(end.p.clone().addScaledVector(end.ahead, 8500).add(v(0, -2900, 0)), 620);
    const material = brushed({ key: 'sunken', size: 800, amount: 0.42, rim: 0.4, head: CAUS, more: net(0.6) });
    soup.build(material, group);
    group.add(crowd(people, { size: 128, skin: '#8fe0c8', coats: ['#ff9a86', '#ffe28a', '#7a6ad0', '#f4f7e8'], lit: 0.2 }));

    // Fish everywhere, in schools of one colour.
    const DYE = ['#ffb03a', '#ff6f5a', '#ffe66a', '#7fe0ff', '#f2f7ff', '#c98aff'];
    const homes = [];
    for (let d = 1500, i = 0; d < way.length; d += 1500, i++) {
      const s = way.beside(d, (r() < 0.5 ? -1 : 1) * mix(1500, 3600, r()), mix(-500, 1500, r()));
      const R = mix(350, 900, r());
      if (way.clear(s.p, R * 1.3, s.p.y - R * 0.6, s.p.y + R * 0.6, 420)) homes.push({ p: s.p, r: R, dye: DYE[i % 6] });
    }
    const fish = schools(homes, { each: 64, size: 62 });
    group.add(fish);
    // Further off than this a fish is smaller than a dot.
    ticks.push((t, dt, y, pos) => {
      for (const m of fish.children) {
        const { center, radius } = m.geometry.boundingSphere;
        m.visible = Math.hypot(center.x - pos[0], center.y - pos[1], center.z - pos[2]) - radius < 30000;
      }
    });
    group.add(jellies({ count: 80, colours: ['#ff9ad0', '#8ff4e4'] }));
    group.add(shafts(16));
    // Rays circle high over the way in twos and threes, turtles paddle beside it. Neither swims through a tower.
    const free = (p, radius, y) => taken.every(([q, , top]) => top < y || Math.hypot(q.x - p.x, q.z - p.z) > radius);
    const [ray, slow] = [manta(), turtle()];
    const [wings, paddles] = [mantaSkin(), turtleSkin()];
    for (let d = 2600; d < way.length; d += mix(4200, 6800, r())) {
      for (let k = 0; k < 14; k++) {
        const s = way.beside(d + (k % 3) * 500, (k % 2 ? 1 : -1) * k * 170);
        const p = s.p.clone().add(v(0, mix(2500, 3100, r()) + (k >> 1) * 230, 0));
        const [long, wide] = [mix(1500, 2000, r()), mix(850, 1150, r())];
        if (!way.clear(p, long + 700, p.y - 500, p.y + 700, 350) || !free(p, long + 900, p.y - 600)) continue;
        const [n, round, lap, start] = [1 + ((r() * 3) | 0), r() < 0.5 ? -1 : 1, mix(30, 40, r()), r() * TAU];
        for (let i = 0; i < n; i++) {
          const m = new THREE.Mesh(ray, wings);
          m.scale.setScalar([680, 520, 430][i] * mix(0.9, 1.1, r()));
          group.add(m);
          cruise(ticks, m, { ...s, p: p.clone().add(v(0, i * 210, 0)), long, wide, round, seconds: lap, start: start - i * round * 0.75, bob: 90 });
        }
        break;
      }
    }
    for (const [i, s] of besides(way, { every: 5200, off: [1300, 1800], radius: 700, low: -400, high: 700, room: 480, seed: 9 }).entries()) {
      const p = s.p.clone().add(v(0, 250, 0));
      if (!free(p, 780, p.y - 250)) continue;
      const m = new THREE.Mesh(slow, paddles);
      m.scale.setScalar(mix(150, 260, s.r));
      group.add(m);
      cruise(ticks, m, { ...s, p, long: 520, wide: 330, seconds: mix(26, 36, s.r), round: i % 2 ? 1 : -1, start: i * 1.7, bob: 45, lean: 0.16, reach: 22000 });
    }
    // Whales cross high over the city.
    const big = whale(new Soup(1e9), { skin: '#3f6f98', belly: '#b9d8d4', eye: '#0c1c30' });
    // Room for the tail and the fins to swing, so that only whales in view are drawn.
    big.computeBoundingSphere();
    big.boundingSphere.radius *= 1.25;
    const hide = whaleSkin();
    const open = (a, b, size) => Array.from({ length: 17 }, (_, k) => a.clone().lerp(b, k / 16)).every((p) => way.clear(p, size * 0.5, p.y - size * 0.27, p.y + size * 0.22, 500));
    for (let d = 5000, i = 0; d < way.length - 3000; d += 15500, i++) {
      const s = way.at(d + 3500);
      const size = i % 2 ? 6500 : 9500;
      for (let k = 0; k < 12; k++) {
        const side = (i + k) % 2 ? 1 : -1;
        const point = (ahead, right) => s.p.clone().addScaledVector(s.ahead, ahead).addScaledVector(s.right, right * side).add(v(0, 4300 + k * 350, 0));
        const [a, b] = [point(7500, 11000), point(1500, -12000)];
        if (!open(a, b, size)) continue;
        const m = new THREE.Mesh(big, hide);
        m.scale.setScalar(size);
        m.castShadow = true;
        group.add(m);
        const calf = new THREE.Mesh(big, hide);
        calf.scale.setScalar(size * 0.38);
        group.add(calf);
        const dir = b.clone().sub(a).normalize();
        journey(ticks, { at: d + 3500, lead: 9000, seconds: 22, wait: 0.12 }, (u, dt, t, away) => {
          m.visible = calf.visible = u < 1 && Math.abs(away) < 60000;
          if (!m.visible) return;
          m.position.copy(a).lerp(b, u).add(v(0, Math.sin(t * 0.3) * 150, 0));
          m.rotation.set(0.05 * Math.sin(t * 0.3), Math.atan2(-dir.x, -dir.z), 0.08 * Math.sin(t * 0.23), 'YXZ');
          calf.position.copy(m.position).addScaledVector(dir, -size * 0.25).add(v(-dir.z * size * 0.32, size * 0.1, dir.x * size * 0.32));
          calf.rotation.copy(m.rotation);
        });
        break;
      }
    }
    // What sleeps under the city wakes for a stretch of the way: arms come up on both sides.
    const wake = [];
    const from = way.length * 0.56;
    const to = way.length * (way.size > 4 ? 0.62 : 0.8);
    for (let d = from, i = 0; d < to; d += 1900, i++) {
      for (let k = 0; k < 8; k++) {
        const side = (i % 2 ? 1 : -1) * (k > 5 ? -1 : 1);
        const off = 2900 + k * 330;
        const s = way.beside(d, side * off);
        const size = mix(6800, 9200, r());
        const y = Math.max(floor(s.p) - 300, s.p.y - 4600);
        // The arm leans over towards the course, and must not reach into it.
        const base = v(s.p.x, y, s.p.z);
        const close = way.around(s.p.x, s.p.z, size * 0.5 + 900);
        const reaches = [[0, 1], [2, 1], [4, 1], [6, 1], [1, 0.7], [4, 0.7], [1, 0.4], [4, 0.4]].some(([T, up]) => {
          const q = base.clone().add(v(0, -(1 - up) * 1.05 * size, 0));
          for (let j = 0; j < 24; j++) {
            const t = (j + 0.5) / 24;
            const a = 0.62 * ((9 - 6.9 * up) * t * t + 0.55 * Math.sin(T - t * 5) * t + 3.6 * smooth(0.72, 1, t));
            q.addScaledVector(s.right, (-side * Math.sin(a) * size) / 24).add(v(0, (Math.cos(a) * size) / 24, 0));
            if (close.some(({ p }) => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) < 1250 + size * 0.06)) return true;
          }
          return false;
        });
        if (reaches) continue;
        const m = arm(() => armSkin(strokes()));
        m.position.set(s.p.x, y, s.p.z);
        m.scale.setScalar(size);
        m.rotation.y = Math.atan2(-s.right.x * side, -s.right.z * side);
        group.add(m);
        wake.push({ m, d, size });
        break;
      }
    }
    for (const { m, d } of wake) {
      let up = 0;
      m.visible = false;
      ticks.push((t, dt, y, pos, at) => {
        const near = d - at < 10500 && d - at > -9000;
        up += ((near ? 1 : 0) - up) * (1 - Math.exp(-dt * (near ? 0.75 : 1.5)));
        m.visible = up > 0.02;
        m.material.userData.up.value = up;
      });
    }
    // Its eyes, in the dark off to one side.
    for (let k = 0; k < 24; k++) {
      const s = way.beside(way.length * (0.68 + 0.005 * k), (k % 2 ? 1 : -1) * (7500 + k * 200));
      const y = Math.max(floor(s.p), s.p.y - 5000);
      if (!way.clear(s.p, 3300, y - 3000, y + 5500, 700)) continue;
      const beast = new Soup(1e9);
      beast.add(G.cloud[1], v(0, 1500, -300), { scale: [2300, 4000, 2300], colour: '#a8406e' });
      beast.add(G.ball, v(0, 200, 0), { scale: [2500, 1700, 2300], colour: '#c2557e' });
      for (const x of [-1, 1]) {
        beast.add(G.ball, v(x * 1350, 900, 1650), { scale: [760, 640, 520], colour: '#8a2f5c' });
        beast.add(G.ball, v(x * 1400, 900, 1980), { scale: [540, 430, 330], colour: '#ffe07a', kind: 1 });
        beast.add(G.ball, v(x * 1420, 900, 2240), { scale: [90, 330, 90], colour: '#1a0a20' });
      }
      const head = new THREE.Group();
      beast.build(material, head);
      const eye = way.at(way.length * (0.64 + 0.005 * k)).p;
      head.rotation.y = Math.atan2(eye.x - s.p.x, eye.z - s.p.z);
      group.add(head);
      let up = 0;
      ticks.push((t, dt, _, pos, at) => {
        const near = at > way.length * 0.52 && at < way.length * 0.86;
        up += ((near ? 1 : 0) - up) * (1 - Math.exp(-dt * 0.6));
        head.visible = up > 0.02;
        head.position.set(s.p.x, y - 6500 * (1 - up) + 900 + Math.sin(t * 0.7) * 120, s.p.z);
      });
      break;
    }
    return land;
  },
};
