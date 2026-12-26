// The campaign. Each level is a recipe, read left to right:
//   P plunge, the opening drop      N ridge        S short ridge  L longer one
//   T twin ridges                   B boost ridge  D big drop, then a ridge
//   <90 curve to the left           >90 to the right, in degrees
// Every world has its own look and brings in something new, and levels get
// longer, narrower and faster. scripts/bake.mjs tunes each one until a bot can
// finish it cleanly, and writes src/baked.js with its guide line and par time.
import { buildHalls } from './halls.js';
import { baked } from './baked.js';

// Arcadia came first and is written out by hand.
const ARCADIA = [
  { type: 'gap', len: 500, drop: 260 },
  { type: 'ridge', name: 'The plunge', len: 5600, tilt: [25, 2], face: 1000 },
  { type: 'gap', len: 700, drop: 230 },
  { type: 'ridge', name: 'Long hall', len: 4200, tilt: [8, 5], face: 900 },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'West curve', turn: 90, radius: 4400, tilt: 6, face: 1200 },
  { type: 'gap', len: 1000, drop: 320 },
  { type: 'lanes', name: 'Twin ridges', len: 4400, tilt: [9, 5], face: 760, lanes: [-680, 680] },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'The horseshoe', turn: -150, radius: 4600, tilt: 5, face: 1250 },
  { type: 'gap', len: 700, drop: 300 },
  { type: 'ridge', name: 'First step', len: 1900, tilt: [9, 6], face: 820 },
  { type: 'gap', len: 700, drop: 300 },
  { type: 'ridge', name: 'Second step', len: 1900, tilt: [9, 6], face: 780 },
  { type: 'gap', len: 650, drop: 430 },
  { type: 'curve', name: 'Last curve', turn: 120, radius: 5200, tilt: 6, face: 1250 },
  { type: 'gap', len: 800, drop: 300 },
  { type: 'ridge', name: 'The way out', len: 5200, tilt: [16, 1], face: 900 },
  { type: 'gap', len: 2600, drop: 1000 },
  { type: 'end', len: 1600 },
];

// key: names the levels in saved times, so it stays when worlds move. from: how
// hard the first level is, counted in levels.
export const WORLDS = [
  {
    name: 'Nightline', key: 'w3', from: 0, theme: 'nightline', about: 'Neon after dark. Striped ramps boost you.',
    levels: [
      ['Switch on', 'P B N <70 N', 'Ride either side of a ridge. Striped ramps push you faster.'],
      ['Express', 'P B S >90 B N', 'Banked curves turn for you. Hold the middle of the bank.'],
      ['Transfer', 'P T B <90 T N B N', 'Twin ridges ahead. Pick one early.'],
      ['Ring road', 'P B <180 S B >90 N'],
      ['Last train', 'P N B >60 <60 B >60 <60 N'],
      ['Overpass', 'P S B S <120 S B S >120 N'],
      ['Signal loss', 'P B >150 T B <150 S N'],
      ['Interchange', 'P B <90 T >90 B T <90 S >90 N'],
      ['Nightline', 'P B N <180 S B T >120 N B <90 S S >90 B N'],
    ],
  },
  {
    name: 'Arcadia', key: 'w1', from: 0, theme: 'arcadia', about: 'Great halls at sunset. Ridges and curves.',
    levels: [
      ['First light', 'P N S N'],
      ['Colonnade', 'P N <60 N'],
      ['Side door', 'P S >70 N S N'],
      ['Two minds', 'P N T N <60 N'],
      ['Long gallery', 'P N <90 N N >90 N'],
      ['The steps', 'P N L L <80 L N'],
      ['Rotunda', 'P N >180 N T N'],
      ['Crosswind hall', 'P <70 >70 N <70 >70 N'],
      ['Arcadia', ARCADIA],
    ],
  },
  {
    name: 'Saltwind', key: 'w2', from: 9, theme: 'saltwind', about: 'No walls, only sea. Longer curves.',
    levels: [
      ['Open water', 'P N <90 N N', 'No walls out here. Stay on the ramps.'],
      ['Gull road', 'P >60 <60 N >60 <60 N'],
      ['Breakers', 'P S N S T N S >90 N'],
      ['The bay', 'P N <200 N S N'],
      ['Twin piers', 'P T N T >80 N T N'],
      ['Undertow', 'P >120 N <120 S S N'],
      ['Lighthouse', 'P N >270 N S N'],
      ['Regatta', 'P <50 >90 <90 >90 <50 N T N'],
      ['Horizon', 'P N T <120 S S >150 N T <90 N N'],
    ],
  },
  {
    name: 'Ember', key: 'w4', from: 27, theme: 'ember', about: 'Red canyons. Big drops and long flights.',
    levels: [
      ['Kindling', 'P D N <80 N', 'Big drop ahead. Leave the ramp straight and wait for the landing.'],
      ['Chute', 'P D >70 D N S N'],
      ['Slag run', 'P S S D <120 S S N'],
      ['Crucible', 'P D >180 D T N'],
      ['Backdraft', 'P B D <90 >90 D N S N'],
      ['Cinder steps', 'P S S S D S S >100 S S D N'],
      ['Flashover', 'P B D T <150 B D >90 S N'],
      ['Meltwater', 'P D <90 S >160 D S <90 T D N'],
      ['The long burn', 'P D N <120 B D T >180 N S D <90 >90 B N D N S N'],
    ],
  },
];

const mix = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

// curve and step: extra drop before those ramps. keep: how much of each drop
// riders turn into speed. The bake picks these for each level.
const TUNE = { curve: 200, step: 220, keep: 0.35 };

/** Turns a recipe into pieces. hard runs from 0 to 1 across the campaign. */
function read(recipe, hard, tune) {
  if (Array.isArray(recipe)) return recipe;
  const pieces = [];
  const face = Math.round(mix(1000, 760, hard));
  // Gaps and ramps are sized for the speed a rider should have by then, so
  // that they land on the upper half of the next ramp instead of flying past.
  let v = 800;
  const fall = (drop) => (v = Math.min(3000, Math.sqrt(v * v + 2 * 800 * Math.max(0, drop) * tune.keep)));
  recipe.split(' ').forEach((move, i) => {
    const kind = move[0];
    const curve = kind === '<' || kind === '>';
    if (i === 0) pieces.push({ type: 'gap', len: 500, drop: 260 });
    else {
      const len = Math.round(v * (kind === 'D' ? 0.85 : mix(0.36, 0.44, hard)));
      const arc = len * Math.tan(rad(4)) + 400 * (len / v) ** 2;
      pieces.push({ type: 'gap', len, drop: Math.round(arc + (kind === 'D' ? 260 : curve ? tune.curve : 'SL'.includes(kind) ? tune.step : 190)) });
    }
    if (curve) {
      const turn = Number(move.slice(1)) * (kind === '<' ? 1 : -1);
      const radius = Math.round(mix(4600, 4200, hard) + Math.max(0, v - 1700) * 1.6);
      const tilt = mix(5, 6, hard);
      const slope = Math.max(52, Math.min(60, (Math.atan((v * v) / radius / 800) * 180) / Math.PI));
      pieces.push({ type: 'curve', name: 'Curve', turn, radius, tilt, face: face + (pieces.at(-2)?.type === 'lanes' ? 560 : 320), slope });
      fall(Math.tan(rad(tilt)) * Math.abs(rad(turn)) * radius);
      return;
    }
    const ridge = (time, tilt, more) => {
      const len = Math.round(Math.max(1700, v * time));
      pieces.push({ type: 'ridge', len, tilt, face, ...more });
      fall((Math.tan(rad(tilt[0])) + Math.tan(rad(tilt[1]))) * len * 0.5);
    };
    if (kind === 'P') ridge(6, [mix(20, 26, hard), 3], { name: 'Plunge', face: 1000 });
    if (kind === 'N') ridge(2.2, [mix(8, 11, hard), 4], { name: 'Ridge' });
    if (kind === 'S') ridge(1.6, [9, 4], { name: 'Step' });
    if (kind === 'L') ridge(2, [12, 5], { name: 'Step' });
    if (kind === 'T') ridge(2.2, [9, 4], { name: 'Twin ridges', type: 'lanes', face: Math.min(800, face), lanes: [-680, 680] });
    if (kind === 'D') ridge(2, [13, 4], { name: 'Drop', face: face + 220 });
    if (kind === 'B') {
      const boost = Math.round(mix(2000, 2500, hard));
      ridge(1.8, [6, 4], { name: 'Boost', boost });
      v = Math.max(v, boost);
    }
  });
  // The way out: a long leap through the gate, from however slow a finish.
  const leap = Math.round(v * 1.2);
  pieces.push({ type: 'gap', len: leap, drop: Math.round(leap * 0.07 + 400 * (leap / v / 0.8) ** 2) }, { type: 'end', len: 1600 });
  return pieces;
}

export const LEVELS = WORLDS.flatMap((w, world) =>
  w.levels.map(([name, recipe, tip], n) => {
    const index = WORLDS.slice(0, world).reduce((s, x) => s + x.levels.length, 0) + n;
    return { id: Array.isArray(recipe) ? 'arcadia' : `${w.key}-${n + 1}`, name, tip, world, n: n + 1, index, theme: w.theme, recipe, hard: (w.from + n) / 35 };
  }),
);

export function buildLevel(id, tune = baked[id]?.tune) {
  const level = LEVELS.find((l) => l.id === id);
  return level && buildHalls({ id, theme: level.theme, pieces: read(level.recipe, level.hard, { ...TUNE, ...tune }) });
}
