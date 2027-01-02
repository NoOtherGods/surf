// The Toybox: places that people know, in coloured blocks and lines. It is the picture that
// Ultra Smooth gives other worlds (ultra.js), but every part of a course here has its own
// set pieces (bricks.js) and its name over the door.
import { air, clamp, dice, mix, rgb, v } from './kit.js';
import { blocks, frames, free, gridRamps, gridStone, hueAlong, hues, skyOf, solids } from './grid.js';
import { BRICKS, MIRRORS, TILES, mirrorBall, words } from './bricks.js';
import { SQUARE, levelOf } from '../levels.js';

const UNIT = 100; // how long one unit of bricks.js is

// rooms: for each part of the course its colour, the big things in it, and what stands about.
// dark: the faces of ramps, and what is far below. sky: high up, and low down. orb: the sun or
// the moon. words: the colour of the names over the doors. extra: more for the sky, in GLSL.
export const CLOUDS = 'vec2 q=vec2(atan(n.x,-n.z)*9.,h*26.),id=floor(q);float cl=vnoise(vec2(id.x*.35+floor(uTime*.6)*.02,id.y*.7+3.));c=mix(c,vec3(1.),step(.66,cl)*step(2.,id.y)*step(id.y,13.)*(.55+.3*step(.74,cl)));';
export const CAVE = 'float ca=atan(n.x,-n.z)/6.2831853;for(int i=0;i<2;i++){float k=i==0?38.:70.,u=ca*k,hg=(i==0?.5:.36)-.3*hash1(vec2(floor(u),float(i)+9.));vec3 rock=mix(uMist,s1,i==0?.10:.2);rock+=s2*.16*max(ln(h-hg,fwidth(h)),step(hg,h)*step(.94,abs(fract(u)-.5)*2.));c=mix(c,rock,step(hg,h));}';
// Lamps that sweep the dark, and the spots a mirror ball throws, a square each.
const NIGHT = `float az=atan(n.x,-n.z),pu=exp(-fract(uCount)*3.);
  for(int i=0;i<7;i++){float k=float(i),x=az-(k-3.)*.62-h*1.1*sin(uTime*.35+k*1.9);c+=hueOf(k*.19+.05)*exp(-x*x*260.)*smoothstep(.95,.05,h)*step(0.,h)*(.2+.16*pu);}
  vec2 q=vec2(az*9.+uTime*.22,h*15.),id=floor(q),f=abs(fract(q)-.5);float on=step(.74,hash1(id+5.));c+=hueOf(hash1(id+11.))*on*step(max(f.x,f.y),.17)*(.3+.4*pu)*smoothstep(.02,.12,h)*smoothstep(.98,.75,h);`;
const HUE = 'vec3 hueOf(float x){return pow(.5+.5*cos(6.2832*(x+vec3(0.,.67,.33))),vec3(1.3));}';
// Squares light up in turn, a new lot on every beat, and fade into the next: never a flash of everything at once.
const LIGHTS = `float at=floor(uCount),fr=fract(uCount),pu=exp(-fr*3.5);
  if(k.z>${MIRRORS - 0.5}){vec2 id=floor(u/k.y),f=abs(fract(u/k.y)-.5);float px=max(fwidth(u.x),fwidth(u.y))/k.y,far=smoothstep(.12,.5,px);vec3 wn1=normalize(wn);
    float q=hash1(id+floor(wn1.xz*40.)+floor(wn1.y*40.)*3.),lit=pow(.5+.5*sin(6.2832*(q+uTime*.11)+wn1.x*4.),14.);
    vec3 g=mix(vec3(.09,.07,.2),vec3(.62,.64,.86),q*q*.8+.2*max(0.,wn1.y))+hueOf(q*3.+wn1.x*.3)*.22+lit*(vec3(.7)+hueOf(q*5.))*(.7+.6*pu);
    g*=1.-.8*smoothstep(.43-px*.5,.46+px*.5,max(f.x,f.y));c=mix(g,vec3(.3,.28,.46)+hueOf(wn1.x*.5+uTime*.03)*.12,far);}
  else if(k.z>${TILES - 0.5}){vec2 id=floor(u/k.y),f=abs(fract(u/k.y)-.5);float a=hash1(id+mod(at,61.)*7.),b=hash1(id+mod(at-1.,61.)*7.),px=max(fwidth(u.x),fwidth(u.y))/k.y;
    float m=smoothstep(0.,.22,fr);vec3 on=mix(hueOf(b)*(.3+.7*step(.4,b)),hueOf(a)*(.3+.7*step(.4,a))*(1.+.35*pu),m);
    c=mix(on*(1.-.85*smoothstep(.42,.45+px,max(f.x,f.y))),vec3(.4,.22,.5),smoothstep(.25,.8,px));}
  else c+=h*(edge*.45+k.z*.16)*pu;`;
const STEPS = 'if(boost<.5){float at=floor(uCount),fr=fract(uCount);vec2 id=q2+mod(at,61.)*3.,was=q2+mod(at-1.,61.)*3.;float on=mix(step(.62,hash1(was)),step(.62,hash1(id)),smoothstep(0.,.2,fr));c+=H*mix(on*(.3+.35*exp(-fr*3.)),.17,off);}';
export const WORLDS = {
  disco: {
    name: 'Mirrorball', about: 'A night out that keeps to the beat', far: ['farBall', 'speakers'], end: ['bigBall', 5.5],
    dark: '#160a30', sky: ['#08041a', '#3a1466'], orb: '#ffffff', words: '#ffe04a', sunless: true, extra: NIGHT, tools: HUE, lights: LIGHTS, steps: STEPS, inside: 9,
    rooms: [
      ['#ffd23f', ['discoSign', 'rope'], ['rope', 'star', 'glass']],
      ['#ff5a8a', ['coats', 'ball8'], ['coats', 'star', 'dancer']],
      ['#3fe8ff', ['danceFloor', 'danceFloor'], ['danceFloor', 'ball8', 'dancer']],
      ['#ff8a2a', ['jukebox', 'jukebox'], ['jukebox', 'record', 'star']],
      ['#5affa0', ['skate', 'danceFloor'], ['skate', 'ball8', 'skate']],
      ['#b06aff', ['speakers', 'speakers'], ['speakers', 'dancer', 'speakers']],
      ['#ff4ad0', ['platformShoe', 'platformShoe'], ['platformShoe', 'star', 'glass']],
      ['#ffe04a', ['record', 'record'], ['record', 'speakers', 'record']],
      ['#ff3a5a', ['lasers', 'lasers'], ['lasers', 'speakers', 'ball8']],
      ['#e8e8ff', ['ball8', 'ball8'], ['ball8', 'star', 'ball8']],
      ['#4a9aff', ['nightSign', 'danceFloor'], ['dancer', 'glass', 'dancer', 'star']],
      ['#ff5ae0', ['danceFloor', 'hitSign'], ['danceFloor', 'ball8', 'record', 'lasers']],
    ],
  },
  pool: {
    name: 'Community Pool', about: 'The first day of summer', far: ['slide', 'diving'], end: ['slideRed', 5],
    dark: '#0f6a9a', sky: ['#1f8ae0', '#8ae0f4'], orb: '#fff6b0', words: '#ffffff', extra: CLOUDS,
    rooms: [
      ['#ff6a5a', ['poolSign', 'openSign'], ['palm', 'umbrella', 'ball']],
      ['#ffd93a', ['lockers', 'noRunning'], ['lockers', 'goggles', 'umbrella']],
      ['#5ae08a', ['basin', 'flamingo'], ['duck', 'float', 'ball']],
      ['#2fc8ff', ['basin', 'basin'], ['guard', 'float', 'goggles']],
      ['#ffd93a', ['duck', 'duck'], ['duck', 'float', 'duck']],
      ['#5a8aff', ['slide', 'slideRed'], ['slide', 'float', 'palm']],
      ['#ff8ac0', ['kiosk', 'cone'], ['lolly', 'umbrella', 'cone']],
      ['#3ff0d0', ['waves', 'waves'], ['waves', 'float', 'ball']],
      ['#ff8a3a', ['diving', 'basin'], ['diving', 'guard', 'float']],
      ['#ff6ac0', ['slideRed', 'flamingo'], ['basin', 'palm', 'lolly', 'duck']],
    ],
  },
  dusty: {
    name: 'Dust Road', about: 'A sandy town at noon', far: ['mosque', 'mosque'], end: ['mosque', 5.5],
    dark: '#7a4a24', sky: ['#2f8ae0', '#f0d8a0'], orb: '#fff6d0', words: '#ffffff', face: 0.55, extra: CLOUDS,
    rooms: [
      ['#ffb03a', ['sandHouse', 'mosque'], ['palm', 'crates', 'sandHouse']],
      ['#ffd24a', ['sandArch', 'palm'], ['sandHouse', 'barrels', 'palm']],
      ['#2fd0c0', ['doors', 'doors'], ['doors', 'barrels', 'sandHouse']],
      ['#ff8a4a', ['crates', 'barrels'], ['barrels', 'sandHouse', 'crates']],
      ['#ffd86a', ['sandArch', 'mosque'], ['sandHouse', 'palm', 'stall']],
      ['#4a9aff', ['car', 'car'], ['car', 'barrels', 'palm']],
      ['#ff5a4a', ['siteA', 'goose'], ['crates', 'aSign', 'crates']],
      ['#ffa85a', ['stall', 'sandArch'], ['stall', 'sandHouse', 'palm']],
      ['#3fe0b0', ['doors', 'mosque'], ['doors', 'crates', 'sandHouse']],
      ['#c88aff', ['tunnel', 'tunnel'], ['tunnel', 'barrels', 'tunnel']],
      ['#ffe07a', ['sandHouse', 'sandArch'], ['sandHouse', 'stall', 'palm']],
      ['#ff3a4a', ['siteB', 'timer'], ['crates', 'bSign', 'barrels', 'timer']],
    ],
  },
  owlcastle: {
    name: 'Owl Castle', about: 'A school for wizards by night', far: ['owlCastle', 'darkTree'], end: ['owlCastle', 5.5],
    dark: '#1a1450', sky: ['#0a0828', '#4a3a9a'], orb: '#fff4c8', words: '#ffd24a', stars: 1,
    rooms: [
      ['#ff5a4a', ['train', 'owl'], ['books', 'owl', 'broom']],
      ['#ffc23f', ['train', 'train'], ['darkTree', 'owl', 'darkTree']],
      ['#4ab0ff', ['owlCastle', 'boat'], ['boat', 'boat', 'darkTree']],
      ['#ffb84a', ['candles', 'houseBanner'], ['candles', 'candles', 'houseBanner']],
      ['#b8a0ff', ['stairway', 'stairway'], ['stairway', 'books', 'candles']],
      ['#ff4a5a', ['houseBanner', 'houseBanner'], ['houseBanner', 'hat', 'houseBanner']],
      ['#4aff8a', ['potion', 'books'], ['potion', 'candles', 'potion']],
      ['#e0a868', ['owl', 'owlCastle'], ['owl', 'books', 'owl']],
      ['#ffd84a', ['hoops', 'hoops'], ['broom', 'hoops', 'houseBanner']],
      ['#3fe0a8', ['whomper', 'whomper'], ['darkTree', 'darkTree', 'darkTree', 'owl']],
      ['#e8e8ff', ['chess', 'chess'], ['pawns', 'pawns', 'candles']],
      ['#ff7ae0', ['spell', 'hat'], ['spell', 'broom', 'potion', 'spell']],
    ],
  },
  cobble: {
    name: 'Cobble Keep', about: 'A castle in the vineyards', far: ['cobbleCastle', 'oak'], end: ['goldDragon', 7],
    dark: '#2a4a6a', sky: ['#3f8ad8', '#c8e8f0'], orb: '#fff8d8', words: '#ffe04a', extra: CLOUDS,
    rooms: [
      ['#8ae04a', ['vines', 'vines'], ['vines', 'barrel', 'oak']],
      ['#ffd24a', ['hay', 'hay'], ['hay', 'oak', 'chicken']],
      ['#a8c0e8', ['cobbleGate', 'cobbleCastle'], ['cobbleGate', 'tapestry', 'oak']],
      ['#ff7a4a', ['keepTower', 'keepTower'], ['barrel', 'keepTower', 'tapestry']],
      ['#c8a0ff', ['tapestry', 'cobbleGate'], ['tapestry', 'barrel', 'keepTower']],
      ['#5ac8ff', ['statue', 'statue'], ['statue', 'oak', 'tapestry']],
      ['#ff5a4a', ['chicken', 'chicken'], ['chicken', 'hay', 'chicken']],
      ['#3fe0f0', ['fountain', 'fountain'], ['fountain', 'oak', 'statue']],
      ['#ffb0d8', ['chapel', 'chapel'], ['chapel', 'oak', 'barrel']],
      ['#b8d0e8', ['brokenBridge', 'brokenBridge'], ['brokenBridge', 'keepTower', 'oak']],
      ['#5a7aff', ['tapestry', 'cobbleCastle'], ['tapestry', 'tapestry', 'barrel']],
      ['#ffc83a', ['goldDragon', 'goldDragon'], ['goldDragon', 'tapestry', 'keepTower', 'chicken']],
    ],
  },
  camelot: {
    name: 'Camelot', about: 'The sword, the lake and the table', far: ['camelot', 'appleTree'], end: ['cup', 9],
    dark: '#1c3a7a', sky: ['#2a4ac8', '#ffc8a0'], orb: '#ffe9a0', words: '#ffd24a',
    rooms: [
      ['#e8f0ff', ['swordStone', 'swordStone'], ['oak', 'courtBanner', 'appleTree']],
      ['#ff5a5a', ['courtBanner', 'camelot'], ['courtBanner', 'oak', 'tent']],
      ['#ffd24a', ['camelotGate', 'camelot'], ['camelotGate', 'courtBanner', 'crown']],
      ['#e0943a', ['roundTable', 'roundTable'], ['crown', 'courtBanner', 'roundTable']],
      ['#ff6a3a', ['joust', 'joust'], ['tent', 'joust', 'courtBanner']],
      ['#a88aff', ['wizardTower', 'wizardTower'], ['wizardTower', 'hat', 'oak']],
      ['#4ab8ff', ['lakeArm', 'lakeArm'], ['lakeArm', 'swordUp', 'oak']],
      ['#4ae06a', ['greenKnight', 'greenKnight'], ['greenKnight', 'appleTree', 'oak']],
      ['#ff4a4a', ['redDragon', 'whiteDragon'], ['redDragon', 'whiteDragon', 'courtBanner']],
      ['#c8a898', ['stones', 'deadTree'], ['deadTree', 'deadTree', 'stones']],
      ['#d8e0ff', ['chapel', 'stones'], ['chapel', 'swordUp', 'deadTree']],
      ['#ffe07a', ['cup', 'camelot'], ['crown', 'swordUp', 'cup', 'courtBanner']],
    ],
  },
  poolnight: {
    name: 'Pool After Dark', about: 'The pool after closing time', far: ['nightSlide', 'lamp'], end: ['badDuck', 9],
    dark: '#06222e', sky: ['#020a10', '#0c4a58'], orb: '#c8fff4', words: '#ff3a4a', stars: 0.7,
    rooms: [
      ['#2fe0d0', ['closed', 'lamp'], ['lamp', 'wetSign', 'suspect']],
      ['#2f9aff', ['exit', 'suspect'], ['suspect', 'question', 'lamp']],
      ['#ffd93a', ['wetSign', 'nightBasin'], ['wetSign', 'suspect', 'badDuck']],
      ['#4ab0c8', ['nightLockers', 'nightLockers'], ['nightLockers', 'suspect', 'wetSign']],
      ['#1fc0ff', ['nightDiving', 'nightBasin'], ['nightBasin', 'badDuck', 'lamp']],
      ['#ff3a4a', ['suspect', 'suspect'], ['suspect', 'suspect', 'question']],
      ['#ff8a2a', ['pistons', 'pistons'], ['pistons', 'lamp', 'pistons']],
      ['#2fe06a', ['radar', 'radar'], ['radar', 'suspect', 'lens']],
      ['#a04aff', ['nightSlide', 'nightSlide'], ['nightSlide', 'badDuck', 'lamp']],
      ['#ff4a9a', ['secret', 'secret'], ['secret', 'lens', 'question']],
      ['#5aff9a', ['booth', 'lens'], ['booth', 'suspect', 'lens']],
      ['#ff2a3a', ['bomb', 'suspect'], ['suspect', 'badDuck', 'bomb', 'question']],
    ],
  },
  deepdelve: {
    name: 'Deepdelve', about: 'A fort that dug too deep', far: ['mushroom', 'shaftway'], end: ['goldDwarf', 8.5],
    dark: '#1c1020', sky: ['#06040a', '#5a2a30'], orb: '#ff8a3a', words: '#ffffff', extra: CAVE, sunless: true,
    rooms: [
      ['#c8a868', ['pick', 'dwarf'], ['gFace', 'pick', 'dwarf']],
      ['#ffb84a', ['minecart', 'barrel2'], ['barrel2', 'gPound', 'minecart']],
      ['#c8b8e0', ['shaftway', 'shaftway'], ['shaftway', 'dwarf', 'gAt']],
      ['#d06aff', ['mushroom', 'mushroom'], ['mushroom', 'mushroom', 'gSpade', 'mushroom']],
      ['#ffc06a', ['mug', 'mug'], ['mug', 'barrel2', 'dwarf']],
      ['#3f9aff', ['carp', 'millWheel'], ['carp', 'gTilde', 'millWheel']],
      ['#c8d4e8', ['anvil', 'pick'], ['anvil', 'gAt', 'pick']],
      ['#ffe04a', ['gSun', 'anvil'], ['gSun', 'dwarf', 'gGem']],
      ['#6ae04a', ['goblin', 'goblin'], ['goblin', 'goblin', 'gFace']],
      ['#c86aff', ['crystals', 'crystals'], ['crystals', 'gGem', 'crystals']],
      ['#2ae8ff', ['vein', 'vein'], ['vein', 'gPound', 'minecart']],
      ['#ff6a1a', ['magma', 'magma'], ['magma', 'gLava', 'magma']],
      ['#ff3a2a', ['demon', 'demon'], ['demon', 'gBeast', 'gLava']],
      ['#ffd04a', ['demon', 'goldDwarf'], ['gLava', 'demon', 'gSun', 'magma', 'mug']],
    ],
  },
  wheel: {
    name: 'The Turning Wheel', about: 'A thread for every life', far: ['wheel', 'threads'], end: ['wheel', 8],
    dark: '#241a4a', sky: ['#140c38', '#c86a7a'], orb: '#fff0d0', words: '#f0f0ff', stars: 0.8,
    rooms: [
      ['#a8c0ff', ['wheel', 'threads'], ['willow', 'threads', 'wheel']],
      ['#ff9a4a', ['inn', 'inn'], ['inn', 'willow', 'raven']],
      ['#4a9aff', ['ferry', 'ferry'], ['ferry', 'willow', 'raven']],
      ['#c0a8e0', ['deadCity', 'deadCity'], ['deadCity', 'raven', 'deadTree']],
      ['#8a7aff', ['waygate', 'isleBridge'], ['isleBridge', 'isleBridge', 'waygate']],
      ['#5af07a', ['greenMan', 'greenMan'], ['willow', 'greenMan', 'willow']],
      ['#ffc83a', ['horn', 'wolf'], ['wolf', 'horn', 'deadTree']],
      ['#f4f4ff', ['whiteTower', 'whiteTower'], ['threads', 'whiteTower', 'heronBlade']],
      ['#ffa07a', ['spears', 'spears'], ['spears', 'dune', 'spears']],
      ['#7ae8ff', ['glassColumn', 'glassColumn'], ['glassColumn', 'wolf', 'glassColumn']],
      ['#ff6a3a', ['dune', 'dune'], ['dune', 'spears', 'dune']],
      ['#d8d8f0', ['yinyang', 'yinyang'], ['yinyang', 'threads', 'yinyang']],
      ['#b0a0e8', ['mountain', 'mountain'], ['mountain', 'raven', 'heronBlade']],
      ['#ff5a6a', ['wheel', 'horn'], ['threads', 'heronBlade', 'wolf', 'spears', 'wheel']],
    ],
  },
};

/** The boxes of something at p, or null where any would be in the way. */
function put(way, boxes, p, yaw, scale, hue, at, room = 560) {
  const k = UNIT * scale;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const out = [];
  for (const [x, y, z, w, h, d, { turn = 0, colour, cell, arm, ...more }] of boxes) {
    const b = { p: v(p.x + (x * c + z * s) * k, p.y + y * k, p.z + (z * c - x * s) * k), size: [w * k, h * k, d * k], turn: yaw + turn, hue: colour ? rgb(colour) : hue, at, cell: cell ? cell * k : 0, ...more };
    if (b.fill < TILES) b.fill = Math.min(1.15, b.fill * 1.75);
    // What goes round needs room for all of its circle.
    const reach = arm ? 2 * Math.hypot(...arm) * k : 0;
    if (arm) b.arm = arm.map((q) => q * k);
    if (room && !free(way, reach ? { p: b.p, size: more.face == null ? [reach, h * k, reach] : [reach, reach, d * k] } : b, room)) return null;
    out.push(b);
  }
  return out;
}

/** Land in squares below the course, and a lid of it over the parts that are under the ground. */
function landOf(map, { colours, bands, deep = colours, under, lid = 3300 }, list) {
  const acts = levelOf(map.id)?.acts ?? [];
  const inside = (piece) => under?.includes(acts.findLastIndex((a) => a.from <= (map.pieces[piece]?.step ?? 0)));
  for (const [id, { y, far }] of map.land) {
    const [i, j] = id.split(' ').map(Number);
    const near = bands || under ? map.nearest([i * SQUARE, y, j * SQUARE]) : null;
    // bands: other colours from this far along on, from the top of a mountain to its foot.
    const own = bands ? bands.find(([to]) => near.at / map.path.at(-1).at <= to)[1] : under && inside(near.piece) ? deep : colours;
    const c = own[Math.abs((Math.imul(i, 7) ^ Math.imul(j, 13)) + Math.floor(i / 2)) % own.length];
    list.push({ p: v(i * SQUARE, y - 900 - far * 20, j * SQUARE), size: [SQUARE, 1800, SQUARE], turn: 0, hue: rgb(c), at: 0, cell: SQUARE / 4, fill: 1.05 });
  }
  if (!under) return;
  const top = new Map();
  for (const { p, piece } of map.path) {
    if (!inside(piece)) continue;
    const [i, j] = [Math.round(p[0] / SQUARE), Math.round(p[2] / SQUARE)];
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
      const id = `${i + a} ${j + b}`;
      top.set(id, Math.max(top.get(id) ?? -Infinity, p[1] + lid));
    }
  }
  // None of it where the course outside comes by at the same height.
  for (const { p, piece } of map.path) {
    if (inside(piece)) continue;
    const [i, j] = [Math.round(p[0] / SQUARE), Math.round(p[2] / SQUARE)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (Math.abs((top.get(`${i + a} ${j + b}`) ?? 1e9) - p[1]) < 2400) top.delete(`${i + a} ${j + b}`);
  }
  for (const [id, y] of top) {
    const [i, j] = id.split(' ').map(Number);
    list.push({ p: v(i * SQUARE, y + 500, j * SQUARE), size: [SQUARE, 1000, SQUARE], turn: 0, hue: rgb(deep[Math.abs(i + j) % deep.length]), at: 0, cell: SQUARE / 4, fill: 0.6 });
    if ((i * 5 + j * 3) % 4 === 0) list.push({ p: v(i * SQUARE + 500, y - 350, j * SQUARE - 300), size: [130, 800, 130], turn: 0.5, hue: rgb('#c88a5a'), at: 0, fill: 0.6 });
  }
}

/** The ramps that are roofs, on top of their houses. */
function housesOf({ way, map }, hue, list) {
  map.pieces.forEach((piece, k) => {
    if (!piece.block) return;
    const shapes = map.shapes.filter((s) => s.piece === k);
    const many = Math.max(1, Math.round(shapes.length / 4));
    for (let j = 0; j < many; j++) {
      const own = shapes.slice(Math.floor((j * shapes.length) / many), Math.floor(((j + 1) * shapes.length) / many));
      const [a, b] = [own[0].a, own.at(-1).b];
      const low = Math.min(...[a, b].flat().map((p) => p[1])) - 60;
      const mid = v(...a[0]).add(v(...a[2])).add(v(...b[0])).add(v(...b[2])).multiplyScalar(0.25);
      const wide = Math.hypot(a[0][0] - a[2][0], a[0][2] - a[2][2]);
      const long = Math.hypot(a[1][0] - b[1][0], a[1][2] - b[1][2]);
      const tall = map.landAt ? Math.max(300, low - (map.landAt(mid.x, mid.z) ?? low - 2000)) : 7200;
      const yaw = Math.atan2(a[1][0] - b[1][0], a[1][2] - b[1][2]);
      const s = way.at(map.path.find((q) => q.piece === k).at);
      list.push({ p: v(mid.x, low - tall / 2, mid.z), size: [wide * 0.96, tall, long - 60], turn: yaw, hue: hue(s.at ?? 0), at: 0, cell: 320, fill: 0.34, k });
    }
  });
}

/** A world, by the name of its look. */
export function world(own, things = BRICKS) {
  const { ground, skies, mill, open, name, about, rooms, far, end, dark, sky, orb, words: ink, stars = 0, extra = '', face = 0.3, sunless, tools = '', lights, steps, inside } = own;
  const colours = rooms.map(([c]) => c);
  // Colours stay clean on something close to black.
  const deep = (k) => `#${dark.match(/\w\w/g).map((x) => Math.round(parseInt(x, 16) * k).toString(16).padStart(2, '0')).join('')}`;
  let sunlit = null; // the sky of this world, as it is now
  return {
    name, about, style: 'Toybox', mill,
    sunAt: [0.3, 0.32, -0.9], sunColour: '#ffffff', sunLight: 1.6, hemi: ['#ffffff', sky[1], 1.5],
    near: sky[1], far: sky[1], mist: dark, dens: 0.000017, floor: [-3200, 2600],
    gate: ink, theme: 'nightline', streaks: [colours[0], ink],
    ownBoxes: true, // drawn with the rest, by solids()
    hue: (map) => hues(map, colours),
    rampMaterial: () => gridRamps({ face: deep(face), face2: deep(face * 1.5), boost: '#ffffff', fill: 0.5, grid: 0.5, edge: 1, keel: 0.16, name, more: steps }),
    stoneMaterial: () => gridStone(dark, ink),
    skyMaterial: () => (sunlit = skyOf({ s0: { value: rgb(sky[0]) }, s1: { value: rgb(sky[1]) }, s2: { value: rgb(orb) } }, `
      float st=floor(max(h,0.)*22.)/22.;c=mix(s1,s0,smoothstep(0.,.62,st));
      ${stars ? `{vec3 g=n*70.,id=floor(g),q=abs(fract(g)-.5);float on=step(.985,hash1(id.xy+id.z*7.3))*step(max(q.x,max(q.y,q.z)),.16);c+=on*${stars.toFixed(1)}*.7*smoothstep(.12,.35,h)${skies ? '*smoothstep(.55,.3,dot(s0,vec3(.34)))' : ''};}` : ''}
      ${extra}
      ${sunless ? '' : `vec3 x=normalize(cross(uSun,vec3(0.,1.,0.))),y=cross(x,uSun);vec2 p=vec2(dot(n,x),dot(n,y));float m=max(abs(p.x),abs(p.y))+step(dot(n,uSun),0.)*9.;
      c=mix(c,s2,1.-smoothstep(.105,.105+fwidth(m),m));c+=s2*(.75*ln(m-.135,.0035)+.35*ln(m-.17,.0025));`}
      float a=atan(n.x,-n.z)/6.2831853;
      for(int i=0;i<2;i++){float k=i==0?46.:90.,u=a*k,at=floor(u),top=(i==0?.045:.012)+.075*hash1(vec2(at,float(i)+2.));float px=fwidth(h);
        float in1=1.-smoothstep(top,top+px,h);vec3 away=mix(s1,s0,i==0?.35:.62);away+=s2*.28*max(ln(h-top,px),step(h,top)*step(.93,abs(fract(u)-.5)*2.));c=mix(c,away,in1);}
      c=mix(c,uMist,smoothstep(.0,-.16,h));`, tools)),
    build(kit) {
      const { way, group, map } = kit;
      const hue = hueAlong(kit, colours);
      const pace = (d) => clamp((map.pieces[map.nearest(way.at(d).p.toArray()).piece]?.pace ?? 2000) / 2400, 0.8, 5);
      const list = [...frames(kit, hue, { every: 9000, wing: 1500, walls: !open }), ...solids(kit, hue)];
      const r = dice(41);
      const parts = [0, ...(map.stages ?? [])];
      const { acts } = levelOf(map.id) ?? {};
      /** Puts something beside the course, turned to whoever comes; where it is in the way, further off or on the other side. */
      const stand = (thing, d, side, off, up, scale) => {
        const boxes = things[thing](r);
        for (const [s, more] of [[side, 0], [-side, 0], [side, 1500], [-side, 1500], [side, 3600], [-side, 3600], [side, 6500]]) {
          const at = way.beside(d, s * (off + more), up);
          if (map.landAt) at.p.y = map.landAt(at.p.x, at.p.z) ?? at.p.y;
          const found = put(way, boxes, at.p, at.yaw - s * 0.55, scale * (1 + more / 9000), hue(d), d);
          if (found) return list.push(...found);
        }
        return 0;
      };
      parts.forEach((from, a) => {
        const to = parts[a + 1] ?? way.length;
        const [, big, small] = rooms[a % rooms.length];
        // The name of the part over its door.
        const say = acts?.[a]?.name;
        if (say) {
          const text = words(say, ink, { deep: 0.8, fill: 0.55 });
          const wide = Math.max(...text.map(([x, , , w]) => x + w / 2)) * 2;
          const s = way.at(a ? from : 1500);
          const board = put(way, text, s.p.clone().add(v(0, a ? 2850 : 2500, 0)).addScaledVector(s.ahead, -100), s.yaw, Math.min(1.35, 58 / wide), hue(from), from, 300);
          if (board) list.push(...board);
        }
        // Big ones a little into the part, where riders look as they come through the door.
        big.forEach((thing, i) => stand(thing, mix(from, to, 0.34 + i * 0.42), (a + i) % 2 ? 1 : -1, 4300, -1400, 2.7));
        let n = 0;
        for (let d = from + 700; d < to - 300; d += 1050 * pace(d)) {
          const off = mix(d > to - 3200 ? 4600 : 2300, 8000, r() ** 1.7); // nothing in front of the next name
          stand(small[n % small.length], d, n % 2 ? -1 : 1, off, mix(-1500, 500, r()), mix(1.15, 1.7, r()) * (1 + off / 9000) * Math.sqrt(Math.max(1, pace(d) * 0.8)));
          n++;
        }
        // And a few that are only to be seen from afar.
        far.forEach((thing, i) => stand(thing, mix(from, to, 0.2 + i * 0.5), (a + i) % 2 ? -1 : 1, mix(12000, 17000, r()), -3200, 4.6));
      });
      if (inside) {
        // The course goes in at one side of a ball as big as a hill and out at the other: it has no mirrors where riders pass.
        const [from, to] = [parts[inside], parts[inside + 1]];
        const c = way.at(mix(from, to, 0.5));
        const r = clamp((to - from) * 0.24, 3600, 6000);
        const near = list.filter((b) => Math.abs(b.p.distanceTo(c.p) - r) > r * 0.2 || b.at < from + 400 || b.at > to - 400);
        list.splice(0, list.length, ...near);
        for (const b of mirrorBall(r / UNIT, 34)) list.push(...(put(way, [b], c.p, c.yaw, 1, hue(from), from, 420) ?? []));
      }
      housesOf(kit, (d) => hue(d), list);
      if (ground) landOf(map, ground, list);
      if (skies) {
        // Each part has a sky of its own, and the next one comes in over a second of riding.
        const all = skies.map((c) => c.map(rgb));
        const { s0, s1, s2 } = sunlit.uniforms;
        let k = 0;
        const set = (t) => {
          const to = all[k % all.length];
          [s0, s1, s2, air.uMist].forEach((u, i) => u.value.lerp(to[i], t));
          air.uFar.value.lerp(to[1], t);
          air.uNear.value.lerp(to[1], t);
        };
        set(1);
        kit.ticks.push((time, dt, floor, pos, at) => {
          const now = Math.max(0, parts.findLastIndex((from) => from <= at + 300));
          const jump = Math.abs(now - k) > 1;
          k = now;
          set(jump ? 1 : 1 - Math.exp(-dt * 2.6));
        });
      }
      const s = way.at(way.length);
      const p = way.landmark(s, 17000, 0, 0, 6500, -9000, 12000);
      list.push(...put(way, things[end[0]](dice(5)), p.add(v(0, -3800, 0)), s.yaw, end[1], hue(way.length), way.length, 0));
      group.add(blocks(list, { face: deep(0.28), edge: 14, base: 0.55, wave: 0.6, grid: 0.2, sunny: 0.3, tools, more: lights }));
      list.length = 0; // it is all on the graphics card now, and what moves the sky would keep it
    },
  };
}

export const toybox = Object.fromEntries(Object.entries(WORLDS).map(([key, own]) => [key, world(own)]));
