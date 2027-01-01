// The ramps and forks of the Wildcards: hills, snakes, launches, half-pipes, and stretches
// with more than one way through. src/levels.js asks for them by letter:
//   R rolling hills              Z snake run, a tunnel that wiggles
//   X ridge whose good side changes   K skim, long and nearly level
//   A launch, tips up at its end E short ridge, with a short and steady gap before it
//   U half-pipe, wide and without a roof
//   I high road over a low one   Y fork: Y1 walls or a snake, Y2 steps or hills, Y3 corners or a needle
//   O5 five lanes of ridges side by side, O7 seven
//   Q three lanes: safe, fast, or one long jump
//   J1 the long way round or a skip, J2 with a door to a secret way
import { PIPE } from './halls.js';

// Ramps that bend as they go are made of short pieces: how long each is, and how far it
// reaches under the next. At every joint over a crest riders are in the air for a moment,
// and past 0.06 s (RAMP_MEMORY in autostrafe.js) they lose their hold on the ramp.
const fine = (v, tier) => [Math.max(60, Math.round(quick(v, tier) * 0.03)), 40];
// How fast good riders really come, for a ramp planned for v: always ahead of the plan,
// and most of all on the harder maps.
const quick = (v, tier) => (tier > 2 ? v * 1.15 + 1500 : v * 1.25 + 500);
const calm = (v, tier) => Math.min(1, 1.6 * (v / quick(v, tier)) ** 2); // how much smaller a bend must be for that

const mix = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;
const smooth = (t) => t * t * (3 - 2 * t);
const wave = (t, n) => Math.sin(2 * Math.PI * n * t);

/** A single ramp: { name, type, seconds, tilt, face, ... }, for a speed v. k flattens it at high speeds. */
export const SHAPES = {
  R: (hard, v, tier) => {
    // Over the top riders only stay on if the ramp bends down slower than they would fall.
    // A dip presses them onto it, so it can be shorter. In seconds:
    const [top, dip] = [2.5, 1.3];
    const many = 1.5;
    const each = top + dip;
    const steep = (Math.min(0.13, (mix(280, 320, hard) * top * v) / (Math.PI * quick(v, tier) ** 2)) * 180) / Math.PI;
    const bend = (t) => {
      let s = t * many * each;
      if (s < top / 2) return Math.sin((Math.PI * s) / top);
      s = (s - top / 2) % each;
      return s < dip ? Math.cos((Math.PI * s) / dip) : -Math.cos((Math.PI * (s - dip)) / top);
    };
    return { name: 'Hills', seconds: each * many, fine: fine(v, tier), hill: (t) => steep * bend(t), tilt: [mix(7, 9, hard), 5], more: 0 };
  },
  // One wide S: two tight ones swing away faster than riders fall back onto the wall.
  Z: (hard, v, tier) => ({ name: 'Snake', type: 'valley', fine: fine(v, tier), seconds: 5.4, tilt: [mix(7, 9, hard), 4], face: Math.round(mix(980, 680, hard)), sway: (t) => calm(v, tier) * mix(170, 220, hard) * wave(t, 1) }),
  // It swaps once, slowly, and the thin side can still be ridden: with three quick swaps
  // riders were in the air for most of it.
  X: (hard) => {
    const [good, bad] = [mix(980, 700, hard), mix(640, 440, hard)];
    const side = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (t - 0.3) / 0.4))); // 0: left is good, 1: right
    return { name: 'Ridge hop', seconds: 4.2, tilt: [mix(8, 10, hard), 4], sides: (t) => [mix(good, bad, side(t)), mix(bad, good, side(t))] };
  },
  K: (hard) => ({ name: 'Skim', seconds: 3.4, tilt: [4.5, 3], skim: true, more: -40, air: 0.7 }),
  A: (hard) => ({ name: 'Launch', seconds: 2.6, tilt: null, launch: mix(6, 8, hard), more: 80 }),
  E: () => ({ name: 'Beat', seconds: 1.5, tilt: [8, 6], gap: 0.36, more: 10, short: true }),
  U: (hard) => ({ name: 'Half-pipe', type: 'valley', pipe: true, seconds: 3.6, tilt: [mix(8, 10, hard), 4], face: Math.round(mix(1500, 1050, hard)) }),
};
export const SPLITS = 'IYOQJ';

/** The ramp of a launch: down, and then up by so many degrees, t from 0 to 1. */
export const launchTilt = (down, up) => (t) => (t < 0.45 ? down : mix(down, -up, smooth(Math.min(1, (t - 0.45) / 0.5))));

const drop = (len, v, exit, spare) => Math.max(40, len * Math.tan(rad(exit)) + 400 * (len / v) ** 2 + spare);

/**
 * One way through a split. Each ramp: type, s: seconds on it, gap: seconds in the air before it,
 * x: where it is to the side, at its start and its end, face, and how steep it is.
 */
function way(tag, v0, flat, list, { start = 0, under = 0, out = 110, tier = 1 } = {}) {
  let [at, h, v] = [start, -under, v0];
  let exit = 4;
  const legs = list.map(({ type = 'ridge', s, gap, x, face, tilt = 7, up, fast = 1, spare = 110, sway, hills, ...more }, i) => {
    if (i) {
      const len = Math.round(v * gap);
      h -= drop(len, v, exit, spare);
      at += len;
    }
    v *= fast;
    const len = Math.round(Math.max(1000, v * s));
    const k = flat && v > 3000 ? (3000 / v) ** 2 : 1;
    const t = Math.max(1.5, tilt * k);
    const [a, b] = [x].flat().length === 2 ? x : [x, x];
    const leg = { type, from: at, len, at: `${a}:${b}`, off: a === b ? a : (u) => mix(a, b, smooth(u)), face: Math.round(face), ...more };
    if (sway || hills) leg.fine = fine(v, tier);
    if (sway) leg.sway = (u) => calm(v0, tier) * sway * wave(u, Math.max(1, Math.round(s / 2.7)));
    let sink = Math.tan(rad(t)) * len;
    let own = (u) => sink * u;
    if (up) {
      const down = launchTilt(t, up);
      const curve = [0];
      for (let j = 1; j <= 40; j++) curve.push(curve[j - 1] + (Math.tan(rad(down((j - 0.5) / 40))) * len) / 40);
      own = (u) => mix(curve[Math.min(39, Math.floor(u * 40))], curve[Math.min(39, Math.floor(u * 40)) + 1], u * 40 - Math.min(39, Math.floor(u * 40)));
      sink = curve[40];
      exit = -up * 0.8;
    } else exit = t;
    const begin = h;
    const many = Math.max(1, Math.round((2 * s) / 3.2) / 2);
    leg.high = (u) => begin - own(u) + (hills ? calm(v0, tier) * hills * wave(u, many) : 0);
    h -= sink;
    at += len;
    return leg;
  });
  return { tag, legs, at, h, v, exit, x: [list.at(-1).x].flat().at(-1), out };
}

/** All ways of a split, which end on one wide ramp, and the straight stretch that they are laid along. */
function join(name, routes, { face, reach = 0 }) {
  // Far enough on for everyone to get there, and low enough.
  const at = Math.round(Math.max(...routes.map((r) => r.at + r.v * Math.max(0.55, Math.sqrt(Math.abs(r.x) / (r.v * 0.45))))));
  // Whoever is there early rides a longer last ramp, not a longer fall.
  for (const r of routes) {
    const need = r.v * Math.max(0.55, Math.sqrt(Math.abs(r.x) / (r.v * 0.45)));
    const more = Math.max(0, at - r.at - need);
    const leg = r.legs.at(-1);
    const { high, len } = leg;
    const slope = (high(0.9) - high(1)) / (0.1 * len);
    leg.len = Math.round(len + more);
    leg.high = (u) => (u * leg.len <= len ? high((u * leg.len) / len) : high(1) - slope * (u * leg.len - len));
    r.at += leg.len - len;
    r.h -= slope * (leg.len - len);
  }
  const h = Math.min(...routes.map((r) => r.h - drop(at - r.at, r.v, r.exit, r.out)));
  // Whoever would be too high gets it back a little at a time.
  for (const r of routes) {
    const spare = r.h - drop(at - r.at, r.v, r.exit, r.out) - h;
    for (const leg of r.legs) {
      const { high, from, len } = leg;
      leg.high = (u) => high(u) - (spare * (from + len * u)) / at;
    }
  }
  const v = Math.max(...routes.map((r) => r.v));
  const len = Math.round(v * 2);
  const sink = Math.tan(rad(6 * Math.min(1, (3000 / v) ** 2))) * len;
  const last = () => ({ type: 'ridge', from: at, len, at: 'end', off: 0, face: Math.round(face), high: (u) => h - sink * u });
  const whole = at + len;
  const down = sink - h;
  let deep = 0;
  const all = routes.map(({ tag, legs }) => ({ tag, legs: [...legs, last()].map(({ high, ...leg }) => {
    const lift = (u) => high(u) + (down * (leg.from + leg.len * u)) / whole;
    for (const u of [0, 0.5, 1]) deep = Math.max(deep, leg.face * 0.2 - lift(u));
    return { ...leg, lift };
  }) }));
  return { type: 'split', name, len: whole, tilt: (Math.atan(down / whole) * 180) / Math.PI, routes: all, deep: Math.round(deep), exit: 0, fall: down, reach };
}

/** The splits, by letter and number. */
export function splitOf(kind, flavour, hard, v, flat, seed, tier) {
  const wide = mix(900, 620, hard);
  const mid = mix(760, 520, hard);
  const slim = mix(560, 400, hard);
  const g = mix(0.45, 0.62, hard);
  const make = (tag, list, more) => way(tag, v, flat, list, { ...more, tier });
  const boost = Math.round(v * 1.12);
  const end = { face: wide * 1.15 };
  if (kind === 'I') {
    return join('High road', [
      make('safe', [{ type: 'valley', s: 4.2, x: 900, face: mix(950, 820, hard), tilt: 6, tint: 1 }], { start: Math.round(v * 0.35), under: 620, out: 60 }),
      make('fast', [{ s: 2, x: -380, face: mid, tilt: 5 }, { gap: g, s: 1.6, x: -620, face: slim, tilt: 5, spare: 60 }, { gap: g, s: 1.5, x: -400, face: slim, tilt: 5, spare: 60, boost }]),
    ], { ...end, reach: 700 });
  }
  if (kind === 'Y') {
    const [a, b] = {
      1: [[{ type: 'slab', side: -1, s: 2.2, x: -1050, face: wide }, { type: 'slab', side: 1, gap: g + 0.35, s: 2, x: -700, face: wide }], [{ type: 'valley', s: 4.9, x: 950, face: wide, sway: 40, tint: 1 }]],
      2: [[{ s: 2, x: -850, face: wide }, { gap: 0.4, s: 1.5, x: -950, face: wide }, { gap: 0.4, s: 1.5, x: -800, face: wide }], [{ s: 4.8, x: 950, face: wide, hills: 50, tint: 1 }]],
      3: [[{ s: 2.1, x: -850, face: wide }, { gap: g, s: 2, x: -700, face: wide }], [{ s: 2, x: 850, face: mid, tint: 1 }, { gap: g + 0.1, s: 1.8, x: 700, face: slim, boost, tint: 1 }]],
    }[flavour || 1];
    return join('Fork', [make('safe', a), make('fast', b)], { ...end, reach: 950 });
  }
  if (kind === 'O') {
    const n = flavour || 5;
    let s = seed * 7919 + 17;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4; i++) rnd();
    const apart = mix(820, 720, hard);
    const firsts = new Map(); // the outer ones are reached by way of the inner ones
    for (const far of [0, 1, 2, 3]) firsts.set(far, { s: mix(1.9, 2.3, rnd()), face: Math.min(mix(0.85, 1, rnd()) * mid, apart * 0.58) });
    return join('Field', [...Array(n).keys()].map((i) => i - (n >> 1)).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b).map((lane) => {
      const list = [];
      const far = Math.abs(lane);
      const near = Math.min(far, 1);
      for (let to = near; lane && to <= Math.max(far - 1, 1); to++) list.push({ ...firsts.get(to), gap: 0.6, x: Math.sign(lane) * to * apart, tilt: 7, tint: to + 1 });
      for (let left = far > 1 ? 6.2 - list.reduce((s, l) => s + l.s + l.gap, 0) : lane ? 3.6 : 5.8, first = !lane; left > 0.3; first = false) {
        const long = left < 3.4 || far > 1 ? left : mix(1.6, 2.2, rnd());
        list.push({ gap: first ? 0 : mix(0.42, 0.62, rnd()), s: Math.max(1.6, long), x: lane * apart, face: Math.min(mix(0.85, 1, rnd()) * mid, apart * 0.58), tilt: 7, tint: far + 1 });
        left -= long + 0.5;
      }
      if (far > 1) list.at(-1).boost = boost;
      return make(lane ? 'free' : 'safe', list);
    }), { face: wide * 1.25, reach: apart });
  }
  if (kind === 'Q') {
    const face = Math.min(wide, 600);
    return join('Three lanes', [
      make('safe', [{ s: 2.5, x: -850, face, tint: 'green' }, { gap: g, s: 2.2, x: -800, face, tint: 'green' }]),
      make('fast', [{ s: 2.1, x: 850, face: Math.min(mid, 560), tint: 'yellow' }, { gap: g, s: 1.8, x: 800, face: slim, boost: Math.round(v * 1.2), tint: 'yellow' }]),
      // Straight down the middle, which is the shortest, with one long jump in it.
      make('expert', [{ s: 1.7, x: 0, face: Math.min(mid, 480), tilt: 8, up: 4, tint: 'red' }, { gap: mix(1.15, 1.4, hard), s: 1.5, x: 60, face: Math.min(mid, 480), tilt: 8, boost: Math.round(v * 1.35), spare: 90, tint: 'red' }]),
    ], { face: wide * 1.25, reach: 1050 });
  }
  const first = { s: 2, x: 0, face: wide, tilt: 7 };
  const round = make('safe', [first, { gap: g + 0.4, s: 2, x: -760, face: wide }, { gap: g, s: 2.1, x: -900, face: wide }]);
  if (flavour === 2) return join('Hidden door', [round, make('secret', [first, { gap: g + 0.45, s: 1.9, x: 820, face: mid, tint: 'gold' }, { gap: g, s: 1.9, x: 1050, face: mid, boost, tint: 'gold' }])], end);
  return join('Skip', [round, make('expert', [first, { gap: mix(1.1, 1.3, hard), s: 1.5, x: 60, face: mid, spare: 70, boost, tint: 'red' }])], end);
}

/** Half the width of a half-pipe's wall, and the middle of its lower part, for who rides it. */
export const pipeOf = (face) => ({ half: (face * PIPE.part) / Math.tan(rad(PIPE.low)), middle: -face / 2 + (face * PIPE.part) / 2 });
