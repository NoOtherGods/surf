// The campaign. Each level is a recipe, read left to right:
//   P plunge, the opening drop      N ridge        S short ridge  L longer one
//   T twin ridges                   B boost ridge  D big drop, then a ridge
//   V tunnel, a valley of two banks W ridge that narrows
//   M ridge that moves              F fork, wide and slow or slim and fast
//   <90 curve to the left           >90 to the right, in degrees
//   (360 spiral down to the left    )360 to the right
// Every world has its own look and brings in something new, and levels get
// longer, narrower and faster. scripts/bake.mjs tunes each one until a bot can
// finish it cleanly, and writes src/baked.js with its guide line and par time.
import { buildHalls } from './halls.js';
import { baked } from './baked.js';

// Arcadia came first. Its opening is written out by hand and its recipe follows on.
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
];

// key: names the levels in saved times, so it stays when worlds move. from: how
// hard the first level is, counted in levels.
export const WORLDS = [
  {
    name: 'Nightline', key: 'w3', from: 0, theme: 'nightline', about: 'Neon after dark. Striped ramps boost you.',
    levels: [
      ['Switch on', 'P B N <70 N B V N >70 N B N V N N', 'Ride either side of a ridge. Striped ramps push you faster.'],
      ['Express', 'P B N >90 B V N <90 B N V >60 B N N', 'Banked curves turn for you. Hold the middle of the bank.'],
      ['Transfer', 'P T B N <90 T N F N >90 T B F N N', 'Forks ahead: the narrow side is riskier and faster.'],
      ['Ring road', 'P B N <90 V B )360 N B >90 V N N', 'A spiral is coming. Let the bank carry you round.'],
      ['Last train', 'P N B >60 <60 V B >60 <60 V B N >60 <60 B N N'],
      ['Overpass', 'P B W N <120 B W V >120 F N B W N N', 'Some ridges get narrower. Stay near the top.'],
      ['Signal loss', 'P B M N >150 B M N <150 F B M N N', 'The striped ramp moves. Aim for where it will be.'],
      ['Interchange', 'P B F <90 T B >90 F V <90 M B (360 T N N'],
      ['Nightline', 'P B N V <180 F B T M >120 B W N (360 B V F <90 T B M >90 B W N )360 V B N F B N N'],
    ],
  },
  {
    name: 'Arcadia', key: 'w1', from: 6, theme: 'arcadia', about: 'Great halls at sunset. Ridges and curves.',
    levels: [
      ['First light', 'P N V N <60 L V N >60 N N'],
      ['Colonnade', 'P N <60 L V N >60 L W N <90 N N'],
      ['Side door', 'P N >70 N F N <110 N F N >60 V N N'],
      ['Two minds', 'P N T N <60 N T F >90 N T N N'],
      ['Long gallery', 'P N V <90 L N V >90 L V N <90 N N'],
      ['The steps', 'P N L L <80 L N L >80 L L W L N N'],
      ['Rotunda', 'P N (360 N T N )360 V N N'],
      ['Crosswind hall', 'P <70 >70 L M <70 >70 L M N <70 >70 N N'],
      ['Arcadia', 'V M <90 T W (360 F N V >90 N T N N'],
    ],
  },
  {
    name: 'Saltwind', key: 'w2', from: 9, theme: 'saltwind', about: 'No walls, only sea. Longer curves.',
    levels: [
      ['Open water', 'P N <90 N W N >90 N N W N N', 'No walls out here. Stay on the ramps.'],
      ['Gull road', 'P >60 <60 N >60 <60 W N >60 <60 N N'],
      ['Breakers', 'P L N L M N >90 L M L N T N N'],
      ['The bay', 'P N <200 N V M >120 N W N N'],
      ['Twin piers', 'P T N T >80 F N T <80 T F N N'],
      ['Undertow', 'P >120 V N <120 M V N >60 V N'],
      ['Lighthouse', 'P N (360 W N )360 M N N'],
      ['Regatta', 'P <50 >90 <90 >90 <50 W M W N <60 >60 N T N'],
      ['Horizon', 'P N T <120 L W N >150 M F N (360 V T <90 W M N >90 F N <180 N V N W N N N'],
    ],
  },
  {
    name: 'Ember', key: 'w4', from: 27, theme: 'ember', about: 'Red canyons. Big drops and long flights.',
    levels: [
      ['Kindling', 'P D N <80 N D V N >80 D N N', 'Big drop ahead. Leave the ramp straight and wait for the landing.'],
      ['Chute', 'P D V >70 D N V <90 D V N N'],
      ['Slag run', 'P L L D <120 W L D M >60 L N N'],
      ['Crucible', 'P D (360 D T N >90 F D N N'],
      ['Backdraft', 'P B D <90 >90 D V B D N <90 F N N'],
      ['Cinder steps', 'P L L D L L >100 L W D L M <60 L N N'],
      ['Flashover', 'P B D T <150 B D F >90 B W D M N N'],
      ['Meltwater', 'P D <90 V >160 D W <90 T D )360 M N N'],
      ['The long burn', 'P D N <120 B D T >180 N V D <90 >90 B M D (360 F W D <60 B T D N V D N N N'],
    ],
  },
];

const mix = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

// curve and step: extra drop before those ramps. keep: how much of each drop
// riders turn into speed. v: the speed measured at the end of each move, used in
// place of the guess. flip: curves that go the other way, so that the course does
// not run into itself. The bake picks these for each level.
const TUNE = { curve: 200, step: 220, keep: 0.35, v: [], flip: 0 };

/** Turns a recipe into pieces. hard runs from 0 to 1 across the campaign. */
function read({ id, recipe, hard }, tune) {
  const pieces = id === 'arcadia' ? [...ARCADIA] : [];
  const opening = pieces.length;
  const face = Math.round(mix(1000, 760, hard));
  // Gaps and ramps are sized for the speed a rider should have by then, so
  // that they land on the upper half of the next ramp instead of flying past.
  let v = opening ? 1850 : 800;
  let curves = 0;
  const fall = (drop) => (v = Math.min(3000, Math.sqrt(v * v + 2 * 800 * Math.max(0, drop) * tune.keep)));
  recipe.split(' ').forEach((move, i) => {
    v = tune.v[i] || v;
    const kind = move[0];
    const spiral = '()'.includes(kind);
    const curve = spiral || '<>'.includes(kind);
    if (!pieces.length) pieces.push({ type: 'gap', len: 500, drop: 260 });
    else {
      const len = Math.round(Math.max(520, v * (kind === 'D' ? 0.85 : mix(0.36, 0.44, hard))));
      const arc = len * Math.tan(rad(4)) + 400 * (len / v) ** 2;
      const extra = kind === 'D' ? 260 : curve || kind === 'V' ? tune.curve : 'SL'.includes(kind) ? tune.step : 190;
      pieces.push({ type: 'gap', len, drop: Math.round(arc + extra), move: i });
    }
    if (curve) {
      const left = '<('.includes(kind) !== !!((tune.flip >> curves++) & 1);
      const turn = Number(move.slice(1)) * (left ? 1 : -1);
      // A spiral has to clear its own roof on every lap.
      const radius = Math.round(spiral ? Math.max(3500, (v + 300) ** 2 / 1050) : mix(4600, 4200, hard) + Math.max(0, v - 1700) * 1.6);
      const tilt = spiral ? (Math.atan(3560 / (2 * Math.PI * radius)) * 180) / Math.PI : mix(5, 6, hard);
      const slope = Math.max(52, Math.min(60, (Math.atan((v * v) / radius / 800) * 180) / Math.PI));
      pieces.push({ type: 'curve', name: spiral ? 'Spiral' : 'Curve', turn, radius, tilt, face: face + (pieces.at(-2)?.type === 'lanes' ? 560 : 320), slope });
      fall(Math.tan(rad(tilt)) * Math.abs(rad(turn)) * radius);
      return;
    }
    const ridge = (time, tilt, more) => {
      const len = Math.round(Math.max(1700, v * time));
      pieces.push({ type: 'ridge', len, tilt, face, ...more });
      fall((Math.tan(rad(tilt[0])) + Math.tan(rad(tilt[1]))) * len * 0.5);
    };
    const boost = Math.round(mix(2000, 2500, hard));
    if (kind === 'P') ridge(6, [mix(20, 26, hard), 3], { name: 'Plunge', face: 1000 });
    if (kind === 'N') ridge(2.2, [mix(8, 11, hard), 4], { name: 'Ridge' });
    if (kind === 'S') ridge(1.6, [9, 4], { name: 'Step' });
    if (kind === 'L') ridge(2, [12, 5], { name: 'Step' });
    if (kind === 'T') ridge(2.2, [9, 4], { name: 'Twin ridges', type: 'lanes', face: Math.min(800, face), lanes: [-680, 680] });
    if (kind === 'F') ridge(2.4, [9, 4], { name: 'Fork', type: 'lanes', face: Math.min(860, face), lanes: [-680, 680], slim: i % 2, boost: boost + 300 });
    if (kind === 'V') ridge(2.4, [mix(9, 11, hard), 4], { name: 'Tunnel', type: 'valley', face: 900 });
    if (kind === 'W') ridge(2.4, [mix(9, 11, hard), 4], { name: 'Needle', face: face + 120, taper: mix(0.6, 0.42, hard) });
    if (kind === 'M') ridge(2.4, [mix(9, 11, hard), 4], { name: 'Mover', face: face + 160, moves: { far: mix(170, 300, hard), period: mix(6, 4.5, hard) } });
    if (kind === 'D') ridge(2, [13, 4], { name: 'Drop', face: face + 220 });
    if (kind === 'B') {
      ridge(1.8, [6, 4], { name: 'Boost', boost });
      v = Math.max(v, boost);
    }
  });
  v = tune.v[recipe.split(' ').length] || v;
  // The way out: a long leap through the gate, from however slow a finish.
  const leap = Math.round(v * 1.2);
  pieces.push({ type: 'gap', len: leap, drop: Math.round(leap * 0.07 + 400 * (leap / v / 0.8) ** 2) }, { type: 'end', len: 1600 });
  return pieces;
}

export const LEVELS = WORLDS.flatMap((w, world) =>
  w.levels.map(([name, recipe, tip], n) => {
    const index = WORLDS.slice(0, world).reduce((s, x) => s + x.levels.length, 0) + n;
    return { id: name === 'Arcadia' ? 'arcadia' : `${w.key}-${n + 1}`, name, tip, world, n: n + 1, index, theme: w.theme, recipe, hard: (w.from + n) / 35 };
  }),
);

export function buildLevel(id, tune = baked[id]?.tune) {
  const level = LEVELS.find((l) => l.id === id);
  if (!level) return undefined;
  const map = buildHalls({ id, theme: level.theme, pieces: read(level, { ...TUNE, ...tune }) });
  map.rings = baked[id]?.rings ?? [];
  return map;
}
