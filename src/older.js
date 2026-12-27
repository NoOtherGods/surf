// The two hardest levels as they were before the last rebuild, on offer until
// their new versions can be ridden without a fall. They keep their old boards.
export const OLDER = {
  'w4-5': { recipe: 'P B D <90 >90 D V B D N <90 F N N', hard: 31 / 35 },
  'w4-9': { recipe: 'P D N <120 B D T >180 N V D <90 >90 B M D (360 F W D <60 B T D N V D N N N', hard: 1 },
};

const mix = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

// curve and step: extra drop before those ramps. keep: how much of each drop
// riders turn into speed. v: the speed measured at the end of each move, used in
// place of the guess. flip: curves that go the other way, so that the course does
// not run into itself. The bake picks these for each level.
const TUNE = { curve: 200, step: 220, keep: 0.35, v: [], flip: 0 };

/** Turns a recipe into pieces. hard runs from 0 to 1 across the campaign. */
export function readOlder({ recipe, hard }, given) {
  const tune = { ...TUNE, ...given };
  const pieces = [];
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
