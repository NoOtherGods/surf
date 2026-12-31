// The Toybox: places that people know, in coloured blocks and lines. It is the picture that
// Ultra Smooth gives other worlds (ultra.js), but every part of a course here has its own
// set pieces (bricks.js) and its name over the door.
import { clamp, dice, mix, rgb, v } from './kit.js';
import { blocks, frames, free, gridRamps, gridStone, hueAlong, hues, skyOf, solids } from './grid.js';
import { BRICKS, words } from './bricks.js';
import { levelOf } from '../levels.js';

const UNIT = 100; // how long one unit of bricks.js is

// rooms: for each part of the course its colour, the big things in it, and what stands about.
// dark: the faces of ramps, and what is far below. sky: high up, and low down. orb: the sun or
// the moon. words: the colour of the names over the doors. extra: more for the sky, in GLSL.
const CLOUDS = 'vec2 q=vec2(atan(n.x,-n.z)*9.,h*26.),id=floor(q);float cl=vnoise(vec2(id.x*.35+floor(uTime*.6)*.02,id.y*.7+3.));c=mix(c,vec3(1.),step(.66,cl)*step(2.,id.y)*step(id.y,13.)*(.55+.3*step(.74,cl)));';
const CAVE = 'float ca=atan(n.x,-n.z)/6.2831853;for(int i=0;i<2;i++){float k=i==0?38.:70.,u=ca*k,hg=(i==0?.5:.36)-.3*hash1(vec2(floor(u),float(i)+9.));vec3 rock=mix(uMist,s1,i==0?.10:.2);rock+=s2*.16*max(ln(h-hg,fwidth(h)),step(hg,h)*step(.94,abs(fract(u)-.5)*2.));c=mix(c,rock,step(hg,h));}';
export const WORLDS = {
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
    b.fill = Math.min(1.15, b.fill * 1.75);
    // What goes round needs room for all of its circle.
    const reach = arm ? 2 * Math.hypot(...arm) * k : 0;
    if (arm) b.arm = arm.map((q) => q * k);
    if (room && !free(way, reach ? { p: b.p, size: more.face == null ? [reach, h * k, reach] : [reach, reach, d * k] } : b, room)) return null;
    out.push(b);
  }
  return out;
}

/** A world, by the name of its look. */
function world(own) {
  const { name, about, rooms, far, end, dark, sky, orb, words: ink, stars = 0, extra = '', face = 0.3, sunless } = own;
  const colours = rooms.map(([c]) => c);
  // Colours stay clean on something close to black.
  const deep = (k) => `#${dark.match(/\w\w/g).map((x) => Math.round(parseInt(x, 16) * k).toString(16).padStart(2, '0')).join('')}`;
  return {
    name, about, style: 'Toybox',
    sunAt: [0.3, 0.32, -0.9], sunColour: '#ffffff', sunLight: 1.6, hemi: ['#ffffff', sky[1], 1.5],
    near: sky[1], far: sky[1], mist: dark, dens: 0.000017, floor: [-3200, 2600],
    gate: ink, theme: 'nightline', streaks: [colours[0], ink],
    ownBoxes: true, // drawn with the rest, by solids()
    hue: (map) => hues(map, colours),
    rampMaterial: () => gridRamps({ face: deep(face), face2: deep(face * 1.5), boost: '#ffffff', fill: 0.5, grid: 0.5, edge: 1, keel: 0.16 }),
    stoneMaterial: () => gridStone(dark, ink),
    skyMaterial: () => skyOf({ s0: { value: rgb(sky[0]) }, s1: { value: rgb(sky[1]) }, s2: { value: rgb(orb) } }, `
      float st=floor(max(h,0.)*22.)/22.;c=mix(s1,s0,smoothstep(0.,.62,st));
      ${stars ? `vec3 g=n*70.,id=floor(g),q=abs(fract(g)-.5);float on=step(.985,hash1(id.xy+id.z*7.3))*step(max(q.x,max(q.y,q.z)),.16);c+=on*${stars.toFixed(1)}*.7*smoothstep(.12,.35,h);` : ''}
      ${extra}
      ${sunless ? '' : `vec3 x=normalize(cross(uSun,vec3(0.,1.,0.))),y=cross(x,uSun);vec2 p=vec2(dot(n,x),dot(n,y));float m=max(abs(p.x),abs(p.y))+step(dot(n,uSun),0.)*9.;
      c=mix(c,s2,1.-smoothstep(.105,.105+fwidth(m),m));c+=s2*(.75*ln(m-.135,.0035)+.35*ln(m-.17,.0025));`}
      float a=atan(n.x,-n.z)/6.2831853;
      for(int i=0;i<2;i++){float k=i==0?46.:90.,u=a*k,at=floor(u),top=(i==0?.045:.012)+.075*hash1(vec2(at,float(i)+2.));float px=fwidth(h);
        float in1=1.-smoothstep(top,top+px,h);vec3 away=mix(s1,s0,i==0?.35:.62);away+=s2*.28*max(ln(h-top,px),step(h,top)*step(.93,abs(fract(u)-.5)*2.));c=mix(c,away,in1);}
      c=mix(c,uMist,smoothstep(.0,-.16,h));`),
    build(kit) {
      const { way, group, map } = kit;
      const hue = hueAlong(kit, colours);
      const pace = (d) => clamp((map.pieces[map.nearest(way.at(d).p.toArray()).piece]?.pace ?? 2000) / 2400, 0.8, 5);
      const list = [...frames(kit, hue, { every: 9000, wing: 1500 }), ...solids(kit, hue)];
      const r = dice(41);
      const parts = [0, ...(map.stages ?? [])];
      const { acts } = levelOf(map.id) ?? {};
      /** Puts something beside the course, turned to whoever comes; where it is in the way, further off or on the other side. */
      const stand = (thing, d, side, off, up, scale) => {
        const boxes = BRICKS[thing](r);
        for (const [s, more] of [[side, 0], [-side, 0], [side, 1500], [-side, 1500], [side, 3600], [-side, 3600], [side, 6500]]) {
          const at = way.beside(d, s * (off + more), up);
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
      const s = way.at(way.length);
      const p = way.landmark(s, 17000, 0, 0, 6500, -9000, 12000);
      list.push(...put(way, BRICKS[end[0]](dice(5)), p.add(v(0, -3800, 0)), s.yaw, end[1], hue(way.length), way.length, 0));
      group.add(blocks(list, { face: deep(0.28), edge: 14, base: 0.55, wave: 0.6, grid: 0.2, sunny: 0.3 }));
    },
  };
}

export const toybox = Object.fromEntries(Object.entries(WORLDS).map(([key, own]) => [key, world(own)]));
