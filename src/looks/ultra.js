// Ultra Smooth: every world again, in blocks and lines. It draws the same course, but
// all round it there is one box, copied for one draw a stretch, and a sky that is nearly free.
import { clamp, dice, mix, rgb, v } from './kit.js';
import { blocks, frames, free, gridRamps, gridStone, hueAlong, hues, skyOf, solids } from './grid.js';

const TAU = Math.PI * 2;

// --- Things made of blocks -------------------------------------------------------------
// Each is a list of [x, y, z, wide, high, deep, more]. Colours: nothing for the one of the part
// of the course, or a or b for the two that the world has of its own. Most stand on a long
// foot that goes down into the mist.
const foot = (w, top = 0, more) => [0, top - 3500, 0, w, 7000, w, { cell: 256, fill: 0.13, ...more }];
const crossed = (x, y, z, w, h, d, more) => [0, 1].map((i) => [x, y, z, w, h, d, { ...more, turn: Math.PI / 4 + (i * Math.PI) / 2 }]);

const THINGS = {
  cube: (r) => {
    const w = mix(320, 950, r());
    return [[0, mix(-300, 2000, r()), 0, w, w, w, { tip: [0.62, 0.78], spin: r() < 0.5 ? 0.26 : -0.2, fill: 0.2 }]];
  },
  tower: (r) => {
    const w = mix(480, 1200, r());
    const top = mix(-500, 2300, r());
    return [foot(w, top, { cell: 200 }), [0, top + 170, 0, w * 0.66, 340, w * 0.66, { fill: 0.3 }], [0, top + 800, 0, 50, 920, 50, { colour: 'a', fill: 0.8 }]];
  },
  pagoda: (r) => {
    const n = 2 + Math.floor(r() * 3);
    const out = [foot(560, -150, { colour: 'b' })];
    for (let i = 0; i < n; i++) out.push([0, i * 560, 0, 760 - i * 120, 380, 760 - i * 120, { fill: 0.4, colour: 'a' }], [0, i * 560 + 245, 0, 1360 - i * 210, 110, 1360 - i * 210, { fill: 0.34 }]);
    return [...out, [0, n * 560 + 60, 0, 90, 460, 90, { colour: 'a', fill: 0.9 }]];
  },
  lantern: (r) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const [x, y, z, k] = [(r() - 0.5) * 1700, mix(-700, 2500, r()), (r() - 0.5) * 1700, mix(0.8, 1.7, r())];
      out.push([x, y, z, 210 * k, 260 * k, 210 * k, { fill: 0.8 }], [x, y + 165 * k, z, 120 * k, 50 * k, 120 * k, { colour: 'b', fill: 0.5 }]);
    }
    return out;
  },
  tree: (r) => {
    const w = mix(620, 1150, r());
    const y = mix(-500, 700, r());
    return [foot(130, y, { cell: 0, colour: 'b', fill: 0.3 }), [0, y + w * 0.3, 0, w, w * 0.62, w, { fill: 0.3, cell: 200 }], [w * 0.12, y + w * 0.82, -w * 0.08, w * 0.62, w * 0.44, w * 0.62, { fill: 0.38 }]];
  },
  pine: (r) => {
    const w = mix(700, 1200, r());
    const y = mix(-900, 300, r());
    return [foot(130, y, { cell: 0, colour: 'b', fill: 0.3 }), ...[1, 0.74, 0.48, 0.22].map((k, i) => [0, y + 130 + i * w * 0.36, 0, w * k, w * 0.3, w * k, { fill: 0.24 + i * 0.05 }])];
  },
  palm: (r) => {
    const y = mix(300, 1500, r());
    const w = mix(1000, 1500, r());
    return [foot(110, y, { cell: 0, colour: 'b', fill: 0.3 }), ...crossed(0, y + 40, 0, w, 90, 230, { fill: 0.4 }), [0, y + 130, 0, 330, 120, 330, { fill: 0.5, colour: 'a' }]];
  },
  isle: (r) => {
    const w = mix(900, 1900, r());
    const y = mix(-1300, 1500, r());
    const t = w * 0.3;
    return [[0, y, 0, w, 170, w, { fill: 0.34, cell: 256 }], [0, y - 320, 0, w * 0.66, 470, w * 0.66, { colour: 'b', fill: 0.16 }], [0, y - 760, 0, w * 0.32, 410, w * 0.32, { colour: 'b', fill: 0.1 }],
      [t * 0.6, y + 300, 0, 80, 430, 80, { colour: 'b', fill: 0.4 }], [t * 0.6, y + 620, 0, t, t * 0.8, t, { fill: 0.5, colour: 'a' }]];
  },
  mesa: (r) => {
    const w = mix(900, 2300, r());
    const top = mix(-700, 1500, r());
    return [foot(w, top, { fill: 0.14 }), [w * 0.06, top + 260, 0, w * 0.72, 520, w * 0.74, { fill: 0.2, cell: 256 }], [0, top + 680, w * 0.05, w * 0.4, 320, w * 0.44, { fill: 0.3 }]];
  },
  coral: (r) => {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const top = mix(-900, 1700, r());
      const [x, z, w] = [(r() - 0.5) * 1300, (r() - 0.5) * 1300, mix(110, 260, r())];
      out.push([x, top - 3000, z, w, 6000, w, { fill: 0.24, cell: 200, colour: i % 2 ? 'a' : null }], [x, top + w * 0.7, z, w * 1.9, w * 1.4, w * 1.9, { fill: 0.45, colour: i % 2 ? 'a' : null }]);
    }
    return out;
  },
  rocket: (r) => {
    const y = mix(-600, 900, r());
    return [foot(900, y - 1500, { colour: 'b' }), [0, y, 0, 400, 2300, 400, { fill: 0.24, cell: 200 }], [0, y + 1300, 0, 270, 320, 270, { fill: 0.5, colour: 'a' }], [0, y + 1560, 0, 120, 220, 120, { fill: 0.7, colour: 'a' }], ...crossed(0, y - 1000, 0, 1050, 480, 60, { fill: 0.45, colour: 'a' })];
  },
  crystal: (r) => [0, 1, 2].map((i) => [(i - 1) * 420, mix(-700, 300, r()), (r() - 0.5) * 700, mix(170, 380, r()), mix(1700, 4200, r()), mix(170, 380, r()), { tip: [(r() - 0.5) * 0.5, (i - 1) * -0.3], fill: 0.24, colour: i === 1 ? 'a' : null }]),
  pyramid: (r) => {
    const w = mix(1700, 3300, r());
    const y = mix(-1900, -700, r());
    return [foot(w, y, { fill: 0.06 }), ...[0.8, 0.62, 0.44, 0.27].map((k, i) => [0, y + w * (0.07 + i * 0.14), 0, w * k, w * 0.14, w * k, { fill: 0.1 + i * 0.05 }]), [0, y + w * 0.58, 0, w * 0.15, w * 0.06, w * 0.15, { colour: 'a', fill: 1 }]];
  },
  ruin: (r) => {
    const h = mix(1500, 3300, r());
    const whole = r() < 0.6;
    const out = [-1, 1].map((s) => [s * 620, (whole || s < 0 ? h : h * 0.55) / 2 - 1500, 0, 300, whole || s < 0 ? h : h * 0.55, 300, { fill: 0.16, cell: 200 }]);
    out.push([0, -1700, 0, 1900, 400, 800, { fill: 0.1, cell: 256 }], [-620, h - 1430, 0, 440, 140, 440, { fill: 0.3 }]);
    if (whole) out.push([620, h - 1430, 0, 440, 140, 440, { fill: 0.3 }], [0, h - 1250, 0, 1900, 220, 480, { fill: 0.24, colour: 'a' }]);
    return out;
  },
  mill: (r) => {
    const y = mix(500, 1700, r());
    return [foot(210, y, { fill: 0.2, cell: 0 }), [0, y, 0, 300, 260, 460, { fill: 0.4, colour: 'a' }], [0, y, -290, 2200, 130, 40, { fill: 0.6, tip: [0, 0.6] }], [0, y, -330, 2200, 130, 40, { fill: 0.6, tip: [0, 0.6 + Math.PI / 2] }]];
  },
  house: (r) => {
    const w = mix(700, 1200, r());
    const y = mix(-1100, 500, r());
    return [foot(w * 1.3, y, { fill: 0.06 }), [0, y + w * 0.28, 0, w, w * 0.56, w * 0.86, { fill: 0.24, cell: 200 }], ...[-1, 1].map((s) => [s * w * 0.27, y + w * 0.72, 0, w * 0.76, 70, w * 1.06, { tip: [0, -s * 0.72], colour: 'a', fill: 0.45 }]), [w * 0.2, y + w * 0.25, w * 0.44, w * 0.2, w * 0.24, 20, { colour: 'b', fill: 1 }]];
  },
};

// --- What makes each world its own -----------------------------------------------------------
// colours: one for each part. a, b: of its own. dark: the blocks. sky: high up, and low down.
// orb: the sun or the moon. end: what stands behind the finish, as big as a hill.
const WORLDS = {
  arcadia: { colours: ['#ff7a5c', '#ffd04a', '#3fe0c8', '#5ab4ff', '#ff8ac0'], a: '#fff0d0', b: '#48dcd0', dark: '#123a4a', sky: ['#14506e', '#2f9aa8'], orb: '#ffe9b0', things: ['tower', 'palm', 'cube'], end: 'tower' },
  nightline: { colours: ['#ff4fc0', '#8a5cff', '#2fd8ff', '#ff7a4a', '#5a7dff'], a: '#ffe14a', b: '#2fd8ff', dark: '#0d0826', sky: ['#080418', '#3a1470'], orb: '#ff6fc4', stars: 1, things: ['tower', 'tower', 'cube'], end: 'tower' },
  rosewater: { colours: ['#ff7a9c', '#ffb0b8', '#ff9a5a', '#e070e0', '#ffd08a'], a: '#fff0f2', b: '#a85a78', dark: '#4a1836', sky: ['#5c1f4c', '#d8607e'], orb: '#ffe0d0', things: ['tree', 'tree', 'pagoda'], end: 'tree' },
  firsttrain: { colours: ['#ffa05a', '#8a9cff', '#ff7a8c', '#ffd66a', '#5ad0e8'], a: '#ffe9b0', b: '#5a62b8', dark: '#1e1c4c', sky: ['#262460', '#d0705e'], orb: '#ffd09a', things: ['tower', 'house', 'tree'], end: 'mill' },
  nightlaunch: { colours: ['#ffb21f', '#3fc8ff', '#ff6a3a', '#8af0c0', '#ff5a8a'], a: '#ffffff', b: '#2a6a9a', dark: '#081a2c', sky: ['#040c18', '#12486a'], orb: '#dcecff', stars: 1, things: ['rocket', 'tower', 'cube'], end: 'rocket' },
  bluecanyon: { colours: ['#4af0e0', '#5a8aff', '#a07aff', '#3fb8ff', '#ff8ad0'], a: '#e0fbff', b: '#3a5ac8', dark: '#0e1846', sky: ['#080c2c', '#2a4aa8'], orb: '#e0f0ff', stars: 1, things: ['mesa', 'mesa', 'crystal'], end: 'mesa' },
  ember: { colours: ['#ff4a2a', '#ff8a1f', '#ffc02a', '#ff3a6a', '#ff6a4a'], a: '#ffe08a', b: '#a83a2a', dark: '#2c0c12', sky: ['#1c0610', '#a8301f'], orb: '#ffc45a', things: ['mesa', 'crystal', 'pyramid'], end: 'pyramid' },
  rockets: { colours: ['#ff9a1f', '#2fe0c0', '#ff5a4a', '#ffe04a', '#4ab8ff'], a: '#fff4dc', b: '#1f8a90', dark: '#0c3c46', sky: ['#0e4c5e', '#3fb0a8'], orb: '#fff0c0', things: ['rocket', 'palm', 'tower'], end: 'rocket' },
  isles: { colours: ['#ffc23f', '#5ae08a', '#ff8a4a', '#5ab8ff', '#ff7ab0'], a: '#ffe08a', b: '#b8743f', dark: '#1c2f6a', sky: ['#1f3f94', '#f0905a'], orb: '#ffe9a0', things: ['isle', 'isle', 'tree'], end: 'isle' },
  moonwood: { colours: ['#3fe0b0', '#5aa0ff', '#a88aff', '#8af05a', '#4ad8f0'], a: '#e0f4ff', b: '#3a5a9a', dark: '#0a1e34', sky: ['#050c20', '#1f4c74'], orb: '#eef6ff', stars: 1, things: ['tree', 'pine', 'tree'], end: 'tree' },
  starlit: { colours: ['#ffe07a', '#6a9aff', '#b08aff', '#5ae8e0', '#ff9ad0'], a: '#fff4c0', b: '#4a5ab8', dark: '#101a4a', sky: ['#060a28', '#2f3f94'], orb: '#fff2c0', stars: 1, things: ['isle', 'crystal', 'isle'], end: 'isle' },
  firefly: { colours: ['#c8f03f', '#ffd23f', '#4ae07a', '#ffa03f', '#3fe0c0'], a: '#fff07a', b: '#6a5a2f', dark: '#10281a', sky: ['#081810', '#3f7a3a'], orb: '#ffe88a', things: ['tree', 'lantern', 'pine'], end: 'tree' },
  festival: { colours: ['#ff4a3a', '#ffb03f', '#ff6ab0', '#ffd84a', '#8a6aff'], a: '#ffd25a', b: '#a82f3a', dark: '#1c1040', sky: ['#160a4a', '#a8408c'], orb: '#ffe9bd', stars: 1, things: ['lantern', 'pagoda', 'lantern'], end: 'pagoda' },
  reef: { colours: ['#ff7a6a', '#ffd84a', '#3ff0d0', '#ff6ac0', '#5ac8ff'], a: '#ffe07a', b: '#ff8a5a', dark: '#074a5e', sky: ['#0a6a80', '#3fd0c0'], orb: '#f4fff0', things: ['coral', 'coral', 'isle'], end: 'coral' },
  snowmarket: { colours: ['#ff6a5a', '#6ae0ff', '#ffd06a', '#8af0b0', '#a8a0ff'], a: '#ffffff', b: '#ffc04a', dark: '#1c2c5c', sky: ['#101a44', '#5a78c0'], orb: '#f0f6ff', stars: 1, things: ['house', 'pine', 'pine'], end: 'pine' },
  kingdom: { colours: ['#3fe8d8', '#ff8a7a', '#5a9aff', '#ffd07a', '#c07aff'], a: '#fff0c0', b: '#1f8aa0', dark: '#06304c', sky: ['#063a5c', '#1fa0a8'], orb: '#e0fff0', things: ['ruin', 'coral', 'ruin'], end: 'ruin' },
  saltwind: { colours: ['#ffffff', '#4ac8ff', '#ffd86a', '#ff8a6a', '#5af0d0'], a: '#ffb04a', b: '#e8dcc0', dark: '#1a4a78', sky: ['#1a5a9c', '#7ac0e0'], orb: '#fff6d8', things: ['mill', 'house', 'mesa'], end: 'mill' },
  ambercoast: { colours: ['#ffa03f', '#ff6a5a', '#ffd46a', '#e07ad0', '#ffbf8a'], a: '#ffe9b8', b: '#a8583f', dark: '#3a1c3c', sky: ['#40245a', '#f08a4a'], orb: '#ffdc8a', things: ['ruin', 'palm', 'mesa'], end: 'ruin' },
  highnoon: { colours: ['#ff8a3f', '#ffd24a', '#3fc8f0', '#ff5a4a', '#8ae06a'], a: '#fff0c0', b: '#c8643a', dark: '#5a2418', sky: ['#1f6ab0', '#f0b06a'], orb: '#fff6d0', things: ['mesa', 'mesa', 'house'], end: 'mesa' },
  ruins: { colours: ['#ffc04a', '#7ad0c0', '#ff8a5a', '#a89aff', '#ffe09a'], a: '#fff0d0', b: '#8a7a5a', dark: '#2a2444', sky: ['#262048', '#c87a5a'], orb: '#ffd89a', things: ['ruin', 'ruin', 'tree'], end: 'ruin' },
  volcano: { colours: ['#ff4a1a', '#ff8a1f', '#ff2a3a', '#ffc02a', '#ff5a6a'], a: '#ffb01f', b: '#7a2a1f', dark: '#120a0e', sky: ['#1a060e', '#9a2418'], orb: '#ffd0b0', stars: 0.6, things: ['pyramid', 'crystal', 'mesa'], end: 'pyramid' },
  storm: { colours: ['#ffc83f', '#4ad8d0', '#ff7a3f', '#a8e04a', '#7aa8ff'], a: '#ff5a4a', b: '#c89a4a', dark: '#16282e', sky: ['#12303a', '#5aa09a'], orb: '#ffe08a', things: ['house', 'mill', 'tree'], end: 'mill' },
};

/** The boxes of one thing at a place, or null where it would be in the way. */
function put(way, thing, r, p, yaw, scale, paint, room) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const out = [];
  for (const [x, y, z, w, h, d, { turn = 0, colour, ...more }] of THINGS[thing](r)) {
    const b = { p: v(p.x + (x * c + z * s) * scale, p.y + y * scale, p.z + (z * c - x * s) * scale), size: [w * scale, h * scale, d * scale], turn: yaw + turn, ...paint(colour), ...more };
    b.fill = Math.min(1, (more.fill ?? 0.1) * 1.9);
    if (more.cell) b.cell = more.cell * Math.max(1, scale / 3);
    if (room && !free(way, b, room)) return null;
    out.push(b);
  }
  return out;
}

const cache = {};

/** A world by the name of its look, or null for those that are made of lines anyway. */
export function ultra(name) {
  const own = WORLDS[name];
  if (!own) return null;
  const { colours, a, b, dark, sky, orb, stars = 0, things, end } = own;
  const [ownA, ownB] = [rgb(a), rgb(b)];
  // Colours stay clean on something close to black.
  const deep = (k) => `#${dark.match(/\w\w/g).map((x) => Math.round(parseInt(x, 16) * k).toString(16).padStart(2, '0')).join('')}`;
  return cache[name] ??= {
    name, style: 'Ultra Smooth',
    sunAt: [0.3, 0.32, -0.9], sunColour: '#ffffff', sunLight: 1.6, hemi: ['#ffffff', sky[1], 1.5],
    near: sky[1], far: sky[1], mist: dark, dens: 0.000017, floor: [-3200, 2600],
    gate: a, theme: 'nightline', streaks: [colours[0], a],
    ownBoxes: true, // drawn with the rest, by solids()
    hue: (map) => hues(map, colours),
    rampMaterial: () => gridRamps({ face: deep(0.3), face2: deep(0.45), boost: '#ffffff', fill: 0.5, grid: 0.5, edge: 1, keel: 0.16 }),
    stoneMaterial: () => gridStone(dark, a),
    skyMaterial: () => skyOf({ s0: { value: rgb(sky[0]) }, s1: { value: rgb(sky[1]) }, s2: { value: rgb(orb) } }, `
      // In steps, like everything here.
      float st=floor(max(h,0.)*22.)/22.;c=mix(s1,s0,smoothstep(0.,.62,st));
      ${stars ? `vec3 g=n*70.,id=floor(g),q=abs(fract(g)-.5);float on=step(.985,hash1(id.xy+id.z*7.3))*step(max(q.x,max(q.y,q.z)),.16);c+=on*${stars.toFixed(1)}*.7*smoothstep(.12,.35,h);` : ''}
      // The sun is square, in a frame of its own.
      vec3 x=normalize(cross(uSun,vec3(0.,1.,0.))),y=cross(x,uSun);vec2 p=vec2(dot(n,x),dot(n,y));float m=max(abs(p.x),abs(p.y))+step(dot(n,uSun),0.)*9.;
      c=mix(c,s2,1.-smoothstep(.105,.105+fwidth(m),m));c+=s2*(.75*ln(m-.135,.0035)+.35*ln(m-.17,.0025));
      // Blocks along the horizon, two rows.
      float a=atan(n.x,-n.z)/6.2831853;
      for(int i=0;i<2;i++){float k=i==0?46.:90.,u=a*k,at=floor(u),top=(i==0?.045:.012)+.075*hash1(vec2(at,float(i)+2.));float px=fwidth(h);
        float in1=1.-smoothstep(top,top+px,h);vec3 far=mix(s1,s0,i==0?.35:.62);far+=s2*.28*max(ln(h-top,px),step(h,top)*step(.93,abs(fract(u)-.5)*2.));c=mix(c,far,in1);}
      c=mix(c,uMist,smoothstep(.0,-.16,h));`),
    build(kit) {
      const { way, group, map } = kit;
      const hue = hueAlong(kit, colours);
      // Things stand further apart the faster the ramps beside them are, so that they go by at a steady beat.
      const pace = (d) => clamp((map.pieces[map.nearest(way.at(d).p.toArray()).piece]?.pace ?? 2000) / 2400, 0.8, 5);
      const list = [...frames(kit, hue, { every: 7800 }), ...solids(kit, hue)];
      const r = dice(41);
      let n = 0;
      for (let d = 900; d < way.length; d += 620 * pace(d)) {
        const side = n % 2 ? -1 : 1;
        const off = mix(2700, 13500, r() ** 1.7);
        const s = way.beside(d, side * off);
        const paint = (colour) => ({ hue: colour === 'a' ? ownA : colour === 'b' ? ownB : hue(d), at: d });
        const boxes = put(way, things[n % things.length], r, s.p, s.yaw + Math.floor(r() * 4) * (TAU / 4), mix(0.8, 1.25, r()) * (1 + off / 16000) * Math.sqrt(Math.max(1, pace(d) * 0.7)), paint, 620);
        if (boxes) list.push(...boxes);
        n++;
      }
      const s = way.at(way.length);
      const p = way.landmark(s, 17000, 0, 0, 6500, -9000, 12000);
      list.push(...put(way, end, dice(5), p, s.yaw, 6, (colour) => ({ hue: colour === 'a' ? ownA : colour === 'b' ? ownB : hue(way.length), at: way.length }), 0));
      group.add(blocks(list, { face: deep(0.7), edge: 14, base: 0.55, wave: 0.6, grid: 0.24, sunny: 0.55 }));
    },
  };
}
