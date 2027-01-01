// The campaign. Each level is a recipe, read left to right:
//   P plunge, the opening drop      N ridge        S short ridge  L longer one
//   T twin ridges                   B boost ridge  D big drop, then a ridge
//   V tunnel, a valley of two banks W ridge that narrows
//   M ridge that moves              F fork, wide and slow or slim and fast
//   H3 three blocks to hop over: they jump for you, you aim
//   [ slab, one wall to ride on the left           ] on the right
//   C<60 a step of a corkscrew: turn 60 degrees left in the air, round a tower, on to a
//        wall on the outside. The turn can be as big as 180 on any ramp: then it is a fall
//   <90 curve to the left           >90 to the right, in degrees
//   (360 spiral down to the left    )360 to the right
// Letters in front change where a ramp is, and numbers behind turn the flight to it:
//   l set off to the left   r to the right   h higher up   f further away
//   g a crosswind blows on the way  u hot air rises there: a long, floating flight
//   n a gate to thread in mid-air   j a long jump that takes speed
//   o a fall through a shaft, whose floors each have a hole
//   k an airlock on the way, which takes speed off: the next ramps start fresh
//   m with a block that moves       N>20 the flight before this ridge bends 20
//   degrees to the right            H4>60 the blocks themselves bend round
//   s bars that turn in the gap      b a big solid block instead of a ramp in the air
//   R Z X K A E U and the forks I Y O Q J: src/shapes.js
//   N*2 twice as long, a curve twice as wide, or a drop twice as deep
// The number before each recipe is how hard it is, from 0 to 1. It sets how long
// the flights are and how short, narrow and far to the side the ramps. It was
// chosen by measuring: scripts/difficulty.mjs has a bot with a human's delays and
// slips ride each level many times and counts its falls. scripts/bake.mjs then
// sizes the ramps for the speed riders really have, checks that a steady bot can
// finish cleanly, and writes src/baked.js with its guide line and par time.
import { HOP_SPEED } from './game.js';
import { buildHalls } from './halls.js';
import { SHAPES, SPLITS, launchTilt, splitOf } from './shapes.js';
import { MAX_VELOCITY } from './physics.js';
import { baked } from './baked.js';

// key: names the levels in saved times, so it stays when worlds move.
export const WORLDS = [
  {
    name: 'Nightline', key: 'w3', theme: 'nightline', about: 'Neon after dark. Striped ramps boost you.',
    levels: [
      ['Switch on', 0, 'P N B N <70 N N V N >70 N B N N', 'Ride either side of a ridge. Striped ramps push you faster.'],
      ['Express', 0.04, 'P B N >90 B V N <90 B N V >60 B N N', 'Banked curves turn for you. Hold the middle of the bank.'],
      ['Transfer', 0.1, 'P T B N <90 T N F N >90 T B F N N', 'Forks ahead: the narrow side is riskier and faster.'],
      ['Ring road', 0.18, 'P B N <90 V B )360 N B >90 V N N', 'A spiral is coming. Let the bank carry you round.'],
      ['Last train', 0.28, 'P N lN rN B >60 <60 V lN rN B >60 <60 V N N', 'Some ramps sit off to one side. Turn in the air to reach them.'],
      ['Overpass', 0.4, 'P B W rN <120 B lW V rN >120 F N B rW lN N', 'Some ridges get narrower. Stay near the top.'],
      ['Signal loss', 0.58, 'P B M lN >150 B rN M lN <150 F B M rN N', 'The striped ramp moves. Aim for where it will be.'],
      ['Interchange', 0.6, 'P B rF <90 lT B rN >90 F V lN <90 M B (360 T rN lN N'],
      ['Nightline', 0.4, 'P B lN rN H3 N <180 F B lT M >120 B rW H3 lN (360 B V F <90 T B M >90 B rW lN )360 V B H4 N N', 'Blocks hop for you. Just aim.'],
    ],
  },
  {
    name: 'Arcadia', key: 'w1', theme: 'arcadia', about: 'White arches over a sea of mist. Walls to ride and bends in the air.',
    levels: [
      ['First light', 0.6, 'P N [ N ] V <60 N ] N [ >60 [ ] N N', 'These walls have one side only. Cross over in the air.'],
      ['Colonnade', 0.8, 'P lN rN <60 lN rN H3 lN V >60 rN lW rN <90 lN rN N'],
      ['Side door', 0.76, 'P N N<20 N>20 >70 V N>25 [ <110 N<25 N>25 ] >60 V N<25 N', 'The way bends between ramps. Turn as you fly.'],
      ['Two minds', 0.62, 'P T lF rN <60 T [ ] F >90 lT rF H4 lN T<20 N N'],
      ['Long gallery', 0.5, 'P [ ] [ ] <90 V ] H4<40 [ ] >90 [ ] [ N <90 ] [ N N'],
      ['The steps', 0.88, 'P N S hS S <80 S hS lS rS >80 S hS W lS hS rS N N', 'Some steps are higher up. Climb before you leave.'],
      ['Rotunda', 0.74, 'P [ ] (360 lN rT H4>45 ] [ )360 V rS lS N N'],
      ['Crosswind hall', 0.88, 'P <70 >70 L<25 M <70 >70 [ M lN <70 >70 N>25 M<20 [ ] N N'],
      ['Arcadia', 0.76, 'P N V [ ] <90 lT rW hS (360 F M<20 lN H5 rN >90 ] [ hS lS rS N<25 T >120 V H4 [ N N'],
    ],
  },
  {
    name: 'Saltwind', key: 'w2', theme: 'saltwind', about: 'Cliffs and open sea. Narrow ridges and long flights.',
    levels: [
      ['Open water', 0.76, 'P N lW rN <90 lN rW N >90 lW rW lN fN <60 rN lW N N', 'Only sea below. Stay on the ramps.'],
      ['Gull road', 0.9, 'P >60 <60 N fN >60 <60 [ fN H4<50 >60 <60 ] fW N N', 'Long flights now. Leave high and fast.'],
      ['Breakers', 0.9, 'P L hS lS M >90 H5 hS rM lS hS fN T mH4 S M N N'],
      ['The bay', 0.82, 'P lW <200 [ ] V rM fN >120 lW rW [ fN N'],
      ['Twin piers', 1, 'P T fT lF >80 rF [ T<20 fT ] lN <80 H5>60 lT rF ] mH4 rT N N'],
      ['Undertow', 0.94, 'P >120 V [ <120 M>20 V H5 fN >60 V lS rS mH5 V N N'],
      ['Lighthouse', 0.95, 'P [ ] (360 lW fN rM )360 S hS lW rW N N'],
      ['Regatta', 0.93, 'P <50 >90 [ <90 >90 ] <50 H4<45 lW M<20 rW fN <60 >60 [ H4>45 T ] N N'],
      ['Horizon', 0.86, 'P lN rT <120 fN lW rN H5 >150 M<20 F ] (360 V [ T <90 mH5<50 lW rM hS >90 F fN <180 ] V [ rW H6 lN N'],
    ],
  },
  {
    name: 'Ember', key: 'w4', theme: 'ember', about: 'Red canyons. Big drops, long flights and no mercy.',
    levels: [
      ['Kindling', 1.05, 'P D lN <80 rN D V [ >80 D ] H4 lN D rN D N N', 'Big drop ahead. Leave the ramp straight and wait for the landing.'],
      ['Chute', 1, 'P D V ] >70 D [ H5 ] V <90 fD V mH4 [ D rN V N N'],
      ['Slag run', 0.92, 'P L lS rS D <120 lW hS D>20 H5<70 M >60 fN lS hS D ] fN N'],
      ['Crucible', 0.95, 'P D (360 D [ mH5 ] fT lN >90 F D rW H4 lW N N'],
      ['Backdraft', 1, 'P B D <90 >90 D V ] B fD lN rW <90 F fN [ N N'],
      ['Cinder steps', 1.03, 'P S hS lS rS D H6 hS >100 lS rS lW D S M<20 H5<60 hS <60 S fS N N'],
      ['Flashover', 1.05, 'P B fD T ] <150 B D rF H6 [ >90 B lW rW D mH5>50 M fN [ ] N'],
      ['Meltwater', 1, 'P D <90 V ] >160 D H6<90 N rW lN <90 T<20 fD )360 mH5 M ] N [ N'],
      ['The long burn', 0.86, 'P D N rN H5 <40 N D N >40 N ] [ V D H6 <35 N >35 N D V rN V D H7 N <40 N D V lN V H6 >40 N M V N'],
    ],
  },
];

const mix = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

// drop: extra height lost before every ramp. v: the speed measured at the end of
// each move, used in place of the guess. flip: curves that go the other way, so
// that the course does not run into itself. The bake picks these for each level.
const TUNE = { drop: 0, v: [], flip: 0 };
const KEEP = 0.35; // share of each drop that riders turn into speed, for the guess

const MOVE = /^([lrhfmgunjkosb]*)([A-Z()<>[\]])(\d*)(?:([<>])(\d+))?(?:\*([\d.]+))?$/;

// How fast an airlock lets riders out. Where people are still learning it leaves enough
// to cross the next gap even after a bad landing.
const lockOf = (tier) => (tier <= 2 ? 2100 : 1500);
const TURN = 3000; // how fast riders can turn in the air: this by their speed, in radians a second

const STEEPEST = 0.42; // how far a gap may fall for its length: riders have to see where they land
const HOP = (2 * HOP_SPEED) / 800; // seconds from one bounce to the next at the same height
// Where the blocks of a section are, from side to side.
const WAYS = [[0, 1, -1, 1, -1, 1, -1], [0, 0.6, 1, 0.4, -0.4, -1, -0.4], [0, -1, -0.2, 1, 0.2, -1, 0]];

/**
 * Blocks to hop over at a speed. Riders bounce wherever they come down, so a gap
 * must never depend on luck: each block is lower than the last by as much as
 * even a slow rider falls while crossing to it. What counts is the aim.
 */
function blocksFor(count, v, hard, i, sways) {
  const half = Math.round(mix(420, 105, hard ** 1.4));
  const aside = mix(0, 330, Math.max(0, (hard - 0.25) / 0.75));
  const gap = Math.round(Math.max(200, v * mix(0.12, 0.22, hard)));
  const t = gap / (v * 0.7);
  const down = Math.round(HOP_SPEED * t + 400 * t * t + 8);
  const blocks = [];
  let at = 0;
  for (let k = 0; k < count; k++) {
    // The first one is long and wide, to be caught from a ramp.
    const len = Math.round(v * HOP * (k ? mix(1.2, 0.85, hard) : mix(1.9, 1.5, hard)));
    const block = { from: at, to: at + len, x: Math.round(aside * WAYS[i % WAYS.length][k % 7]), half: k ? half : Math.round(half * 1.5), down: k * down };
    if (sways && k === Math.max(1, count >> 1)) block.sways = { far: Math.round(mix(90, 230, hard)), period: mix(5.5, 4, hard) };
    blocks.push(block);
    at += len + gap;
  }
  return { speed: v, len: at - gap, fall: (count - 1) * down, blocks, exit: blocks.at(-1).x };
}

/** Turns a recipe into pieces. */
function read({ recipe, hard: range, hards, tier, free, steep, twin, acts }, tune) {
  const LOCK = lockOf(tier);
  const pieces = [];
  const moves = recipe.split(' ');
  // Gaps and ramps are sized for the speed a rider should have by then, so
  // that they land on the upper half of the next ramp instead of flying past.
  let v = 800;
  let curves = 0;
  const paces = [];
  // Without a speed limit the ramps get flatter the faster they are ridden, or the speed of
  // a long map would run away with it.
  const flat = free && !steep;
  const fall = (drop) => (v = Math.min(free ? 20000 : 3000, Math.sqrt(v * v + 2 * 800 * Math.max(0, drop) * KEEP)));
  moves.forEach((move, i) => {
    // A marathon goes from one difficulty to another on the way.
    const hard = hards ? hards[i] : Array.isArray(range) ? mix(range[0], range[1], i / moves.length) : range;
    const face = Math.round(mix(1040, 380, hard));
    v = tune.v[i] || v;
    const [, before, kind, degrees, bend, by, times = 1] = move.match(MOVE);
    const shaft = before.includes('o');
    const lock = before.includes('k');
    if (lock) v = Math.min(v, LOCK);
    paces[i] = v;
    const size = Number(times);
    const spiral = '()'.includes(kind);
    const curve = spiral || '<>'.includes(kind);
    const slab = '[]'.includes(kind);
    const aside = (before.includes('l') || kind === '[' ? -1 : before.includes('r') || kind === ']' ? 1 : 0);
    const shape = SHAPES[kind]?.(hard, v, tier);
    const fork = SPLITS.includes(kind) ? splitOf(kind, Number(degrees), hard, v, flat, i, tier) : null;
    const line = twin ? twin.apart * twin.sides[acts.findLastIndex((a) => a.from <= i)] : 0; // which of two tracks side by side this is on
    const off = line ? Math.round(line + aside * mix(120, 300, hard)) : fork ? 0 : Math.round(aside * mix(220, slab ? 780 : shape?.short ? 260 : 700, hard));
    if (!pieces.length) pieces.push({ type: 'gap', len: 500, drop: 260 });
    else {
      const last = pieces.at(-1);
      // Crossing from one side to the other takes a longer flight.
      const cross = Math.sqrt((Math.abs(off - (last.exit ?? last.off ?? 0)) + (fork?.reach ?? 0)) / ((flat ? Math.min(v, 2600) : v) * mix(0.4, 0.75, hard)));
      // Rising air carries more than half of a rider's weight.
      const lift = before.includes('u') ? 480 : 0;
      const time = Math.max(last.launch ? mix(1.25, 1.6, hard) : 0, before.includes('s') ? mix(1.15, 1.35, hard) : 0, fork ? 0.6 : 0, (shape?.gap ?? mix(kind === 'D' ? 0.8 : 0.33, 0.95, hard) * (shape?.air ?? 1)) * (before.includes('f') ? 1.4 : 1) * (lift ? 1.55 : 1) * (before.includes('j') ? 2 : 1) * (before.includes('n') ? mix(1.9, 1.3, hard) : 1), cross, shaft ? mix(1.8, 2.3, hard) : 0, lock ? 0.9 : 0,
        bend && kind !== 'H' && by > 40 ? (rad(by) * v) / (TURN * mix(0.42, 0.55, hard)) : 0);
      const len = Math.round(Math.max(520, v * time));
      const arc = len * Math.tan(rad(last.launch ? -last.launch * 0.8 : 4)) + (400 - lift / 2) * (len / v) ** 2;
      const spare = before.includes('h') ? mix(-40, -75, hard) : kind === 'D' ? Math.min(260 * size, flat ? len * 0.13 : Infinity) : before.includes('j') ? mix(150, 40, hard) : mix(200, 90, hard) + (shape?.more ?? 0);
      // Off the last block riders are still bouncing up.
      const bounce = last.type === 'hops' ? HOP_SPEED * (len / v) - len * Math.tan(rad(4)) : 0;
      // A first block is long and flat, so it can hang low enough for riders who come in
      // slow or already sinking.
      const low = kind === 'H' ? 350 * (len / v) ** 2 + len * 0.12 : 0;
      const gap = { type: 'gap', len, drop: Math.round(Math.min(free ? 80 + len * STEEPEST : Infinity, Math.max(40, arc + bounce + low + spare + tune.drop))), move: i };
      if (bend && kind !== 'H') gap.turn = Number(by) * (bend === '<' ? 1 : -1);
      const gust = before.includes('g') ? Math.round(mix(240, 640, hard)) * (i % 2 ? 1 : -1) : 0;
      if (gust || lift) gap.wind = { side: gust, up: lift };
      if (before.includes('n')) gap.needle = { at: len * 0.56, x: Math.round(((last.exit ?? last.off ?? 0) + off) / 2), half: Math.max(165, Math.round(mix(580, 165, hard ** 0.8))) };
      if (before.includes('s')) {
        // They turn about a hub to one side, so that there is a way past at any time.
        const r = Math.round(mix(1500, 1250, hard));
        gap.spin = { at: len * 0.55, x: Math.round(((last.exit ?? last.off ?? 0) + off) / 2) + (i % 2 ? 1 : -1) * Math.round(r * 0.5), y: -Math.round(gap.drop * 0.3), r, wide: 190, bars: 3, period: (i % 4 < 2 ? 1 : -1) * mix(11, 8, hard) };
      }
      if (shaft) {
        const half = Math.round(mix(820, 430, hard) * (tier <= 2 ? 1.25 : 1));
        const long = Math.round(half * 1.05 + v * 0.22);
        // Whoever leaves the ramp high up comes down later, so the holes lie a little further on.
        gap.shaft = [0.55, 0.78].map((t) => {
          const at = len * t + v * 0.1;
          // Under the last ramp and over the next one there is no room for floor.
          const edge = (room) => Math.round(Math.max(0, Math.min(420, room)));
          return { at, x: Math.round(mix(last.exit ?? last.off ?? 0, off, t)), half, long, back: edge(at - long - 350), front: edge(len - at - long - 150) };
        });
      }
      if (lock) gap.lock = { from: len * 0.05, to: len * 0.6, speed: LOCK };
      pieces.push(gap);
    }
    if (kind === 'H') {
      const turn = bend ? Number(by) * (bend === '<' ? 1 : -1) : 0;
      pieces.push({ type: 'hops', name: 'Blocks', move: i, turn, ...blocksFor(Number(degrees), v, hard, i, before.includes('m')) });
      return;
    }
    if (curve) {
      const left = '<('.includes(kind) !== !!((tune.flip >> curves++) & 1);
      const turn = Number(degrees) * (left ? 1 : -1);
      // A spiral has to clear its own roof on every lap.
      const radius = Math.round(spiral ? Math.max(3500, (v + 300) ** 2 / 1050) : Math.max((v * v) / 1150, mix(4600, 3400, hard) + Math.max(0, v - 1700) * mix(1.6, 1.1, hard))) * size;
      const tilt = spiral ? (Math.atan(3560 / (2 * Math.PI * radius)) * 180) / Math.PI : mix(5, 6, hard) * (flat && v > 3000 ? Math.max(0.3, (3000 / v) ** 2) : 1);
      const slope = Math.max(52, Math.min(60, (Math.atan((v * v) / radius / 800) * 180) / Math.PI));
      pieces.push({ type: 'curve', name: spiral ? 'Spiral' : 'Curve', turn, radius, tilt, face: face + Math.round(mix(320, 200, hard)) + (pieces.at(-2)?.type === 'lanes' ? 240 : 0), slope });
      fall(Math.tan(rad(tilt)) * Math.abs(rad(turn)) * radius);
      return;
    }
    if (fork) {
      pieces.push({ ...fork, move: i });
      fall(fork.fall);
      return;
    }
    const ridge = (time, tilt, more) => {
      // Steps and the ramps after big drops are short as they are: any shorter and riders fly right over them.
      const short = 'SLD'.includes(kind) ? 0.85 : 0.55;
      const len = Math.round(Math.max(mix(1700, 1300, hard), v * time * mix(1, short, hard)) * (kind === 'D' ? 1 : size));
      if (flat && v > 3000) tilt = tilt.map((t) => Math.max(1.5, t * (3000 / v) ** 2));
      pieces.push({ type: 'ridge', len, tilt, face, off, ...more });
      if (before.includes('b')) Object.assign(pieces.at(-1), { deep: 0, block: true, face: Math.round(pieces.at(-1).face * 1.15) });
      if (line) pieces.at(-1).twin = off - 2 * line;
      if (shaft) Object.assign(pieces.at(-1), { tilt: [16, tilt[1]], face: pieces.at(-1).face + 200 }); // to be landed on from high up
      fall((Math.tan(rad(tilt[0])) + Math.tan(rad(tilt[1]))) * len * 0.5);
    };
    const down = [mix(8, 11, hard), 4];
    if (shape) {
      const { seconds, tilt, hill, launch, more, gap, air, short, ...own } = shape;
      ridge(seconds / mix(1, kind === 'E' ? 0.9 : 0.55, hard) / (kind === 'E' ? 1 : mix(1, 1.45, hard)), launch ? [11, 4] : tilt, { ...own, ...(short ? { face: Math.round(face * 0.9) } : {}) });
      const p = pieces.at(-1);
      if (kind === 'E') p.len = Math.round(Math.max(1000, v * 1.5));
      const [a, b] = p.tilt;
      if (hill) p.tilt = (t) => mix(a, b, t) + hill(t);
      if (launch) Object.assign(p, { tilt: launchTilt(a, launch), launch });
      if (kind === 'A') v = Math.max(v * 0.97, 900);
    }
    const boost = Math.round(mix(2000, 2400, hard));
    if (kind === 'P') ridge(6, [mix(20, 26, hard), 3], { name: 'Plunge', face: 1000, len: 4800 });
    if (kind === 'N') ridge(2.2, down, { name: 'Ridge' });
    if (kind === 'S') ridge(1.6, [8, 4], { name: 'Step' });
    if (kind === 'L') ridge(2, [12, 5], { name: 'Step' });
    if (slab) ridge(2.2, down, { name: 'Wall', type: 'slab', side: aside, face: face + 80 });
    // The wall is on the outside of the turn, so that it carries riders round.
    if (kind === 'C') ridge(1.1, [10, 5], { name: 'Corkscrew', type: 'slab', side: bend === '<' ? 1 : -1, face: face + 220, round: true });
    if (kind === 'T') ridge(2.2, [9, 4], { name: 'Twin ridges', type: 'lanes', face: Math.min(800, face), lanes: [-1, 1].map((s) => s * Math.round(mix(680, 560, hard))) });
    if (kind === 'F') ridge(2.4, [9, 4], { name: 'Fork', type: 'lanes', face: Math.min(860, face + 60), lanes: [-1, 1].map((s) => s * Math.round(mix(680, 580, hard))), slim: i % 2, boost: boost + 300 });
    if (kind === 'V') ridge(2.4, down, { name: 'Tunnel', type: 'valley', face: Math.round(mix(900, 540, hard)) });
    if (kind === 'W') ridge(2.4, down, { name: 'Needle', face: face + 100, taper: mix(0.6, 0.35, hard) });
    if (kind === 'M') ridge(2.4, down, { name: 'Mover', face: face + 140, moves: { far: Math.round(mix(170, 380, hard)), period: mix(6, 3.8, hard) } });
    if (kind === 'D') ridge(2, [13, 4], { name: 'Drop', face: face + 200 });
    if (kind === 'B') {
      ridge(1.8, [6, 4], { name: 'Boost', boost, face: face + 60 });
      v = Math.max(v, boost);
    }
  });
  // Which ramp of the recipe each piece is, or leads to, and how fast it should be ridden.
  let step = 0;
  for (const p of pieces) {
    p.step = step = p.move ?? step;
    if (tier <= 2) p.pace = paces[step];
  }
  v = tune.v[moves.length] || v;
  // The way out: a long leap through the gate, from however slow a finish.
  const leap = Math.round(v * 1.2);
  pieces.push({ type: 'gap', len: leap, drop: Math.round(leap * 0.07 + 400 * (leap / v / 0.8) ** 2) }, { type: 'end', len: 1600 });
  return pieces;
}

export const LEVELS = WORLDS.flatMap((w, world) =>
  w.levels.map(([name, hard, recipe, tip], n) => {
    const index = WORLDS.slice(0, world).reduce((s, x) => s + x.levels.length, 0) + n;
    return { id: name === 'Arcadia' ? 'arcadia' : `${w.key}-${n + 1}`, name, tip, world, n: n + 1, index, theme: w.theme, recipe, hard };
  }),
);

const known = new Map(LEVELS.map((l) => [l.id, l]));
export const levelOf = (id) => known.get(id);
/** Makes levels from outside the campaign ready to build. They bring their own tuning. */
export const addLevels = (list) => list.forEach((l) => known.set(l.id, l));

/** How low the course gets near a spot. Where it comes by again further down, that stretch counts. */
function lowNear(map, pos) {
  map.squares ??= map.path.reduce((all, { p }) => {
    const id = `${Math.floor(p[0] / 3500)} ${Math.floor(p[2] / 3500)}`;
    return all.set(id, Math.min(all.get(id) ?? Infinity, p[1]));
  }, new Map());
  const [i, j] = [Math.floor(pos[0] / 3500), Math.floor(pos[2] / 3500)];
  if (map.lowIn?.i === i && map.lowIn.j === j) return map.lowIn.low;
  let low = Infinity;
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = Math.min(low, map.squares.get(`${i + a} ${j + b}`) ?? Infinity);
  if (low === Infinity) return map.nearest(pos).p[1];
  map.lowIn = { i, j, low };
  return low;
}

/** Land in big squares below a course, each low enough for everything that comes by over it. */
export const SQUARE = 2600;
function layLand(map, depth) {
  const land = new Map();
  const reach = 4;
  for (const { p, piece } of map.path) {
    const y = p[1] - depth - (map.pieces[piece]?.deep ?? 0);
    const [i, j] = [Math.round(p[0] / SQUARE), Math.round(p[2] / SQUARE)];
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) {
      const id = `${i + a} ${j + b}`;
      const far = Math.max(Math.abs(a), Math.abs(b));
      const own = land.get(id);
      // What is right above counts, and further out whatever is nearest.
      if (!own || far < own.far || (far === own.far && y < own.y) || (far <= 1 && y < own.y)) land.set(id, { far: Math.min(far, own?.far ?? 9), y: far <= 1 && own?.far <= 1 ? Math.min(own.y, y) : y });
    }
  }
  map.land = land;
  map.landAt = (x, z) => land.get(`${Math.round(x / SQUARE)} ${Math.round(z / SQUARE)}`)?.y;
}

const markAt = ([x, y, z, a, b, c, yaw], stage) => ({ pos: [x, y, z], vel: [a, b, c], yaw, stage });

/** hard: try the level at another difficulty than its own. */
export function buildLevel(id, tune = baked[id]?.tune ?? levelOf(id)?.tune, hard) {
  const found = levelOf(id);
  if (!found) return undefined;
  const level = { ...found, hard: hard ?? found.hard, hards: hard == null ? found.hards : undefined };
  const map = buildHalls({ id, theme: level.theme, pieces: read(level, { ...TUNE, ...tune }) });
  if (level.capped) map.cap = MAX_VELOCITY;
  // Where there is land below, a fall ends on it.
  if (level.ground) layLand(map, level.ground);
  // Checkpoints: where each part starts, and the ramp it starts with.
  if (level.marks) map.marks = level.marks.map((at, i) => at && markAt(at, map.steps.indexOf(level.acts[i].from)));
  // How far along each stage begins, for the rings there.
  if (level.stages) map.stages = level.acts.slice(1).map(({ from }) => map.path.find((q) => map.pieces[q.piece]?.step === from).at);
  map.underground = (pos) => pos[1] < (map.landAt?.(pos[0], pos[2]) ?? lowNear(map, pos) - 3400);
  return map;
}
