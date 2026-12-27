// Turns the written sets into sound, with no recordings. Each section of eight
// bars is made on its own, and rings on past its end for TAIL seconds, over the
// start of the next: laid end to end the sections add up to one unbroken piece.
import { CHORDS, SETS } from './sets.js';

export { SETS };
export const RATE = 32000;
export const BARS = 8; // in a section
export const TAIL = 2.6;
// base: chords, bass and kick, always there. groove: the other drums.
// glow: runs, tunes and small sounds. lift: high voices, for when the player flies.
export const STEMS = ['base', 'groove', 'glow', 'lift'];

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

// chords: what each step of the written, minor chords becomes in this world.
// bright scales filters, space the echo and reverb, drive the grit, weight the low drums.
// swap: other instruments. bells: glassy. soft: rounder. growl: a torn low end. air: sea noise.
const WORLDS = {
  nightline: { root: 57, scale: MINOR, chords: [0, 1, 2, 3, 4, 5, 6], bright: 1.1, space: 1, drive: 0.2, weight: 1 },
  arcadia: { root: 59, scale: MAJOR, chords: [0, 1, 5, 3, 4, 5, 4], bright: 0.85, space: 0.9, drive: 0.1, weight: 0.95, soft: true, swap: { pluck: 'harp', glass: 'piano' } },
  saltwind: { root: 61, scale: MAJOR, chords: [0, 1, 5, 1, 2, 3, 4], bright: 1.05, space: 1.4, drive: 0.05, weight: 0.85, bells: true, air: 0.03, swap: { pluck: 'glass', brass: 'harp' } },
  ember: { root: 55, scale: PHRYGIAN, chords: [0, 1, 2, 3, 5, 5, 1], bright: 0.9, space: 0.8, drive: 0.6, weight: 1.15, growl: true, swap: { piano: 'brass', harp: 'pluck', glass: 'pluck' } },
};

const TAU = Math.PI * 2;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const stereo = (n) => [new Float32Array(n), new Float32Array(n)];
const mod = (a, n) => ((a % n) + n) % n;

// Small deterministic noise, so a section always comes out the same.
function noise(seed) {
  let x = Math.imul(seed + 1, 2654435761) || 1;
  const next = () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x | 0) / 2147483648;
  };
  for (let i = 0; i < 4; i++) next();
  return next;
}
const hash = (text) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

// ---- The score --------------------------------------------------------------

/** Every section of a set in order: { chapter, code, name, first, bright, next, chords, parts, shift }. */
export function sections(style) {
  const set = SETS[style];
  set.list ??= set.chapters.flatMap((c, k) => c.rows.map(([bright, chords, parts], row) => ({
    chapter: k, code: `${set.code}-${k + 1}`, name: c.name, first: !row, bright, chords: CHORDS[chords], shift: c.shift,
    parts: parts.split(' ').map((p) => p.split(':')).map(([name, loud = 1]) => [name, +loud]),
  })));
  return set.list;
}

/** Seconds: a sixteenth, a bar, a section, and the whole set. */
export function timing(style) {
  const step = 60 / SETS[style].tempo / 4;
  return { step, bar: step * 16, section: step * 16 * BARS, set: step * 16 * BARS * sections(style).length };
}

/** One section in one world: its clock, its chords laid out for the hands, its tune and its high voice. */
export function score(style, index, world) {
  const set = SETS[style];
  const list = sections(style);
  const row = list[index];
  const w = WORLDS[world] ?? WORLDS.arcadia;
  const step = (60 / set.tempo / 4) * RATE;
  const steps = BARS * 16;
  const long = Math.round(step * steps);
  const size = Math.round(long + TAIL * RATE);
  const root = w.root + set.shift + row.shift;
  const pitch = (degree) => root + w.scale[mod(degree, 7)] + 12 * Math.floor(degree / 7);
  const chordsOf = (r) => r.chords.map((d) => w.chords[d]);
  const chords = chordsOf(row);
  const share = steps / chords.length;
  const chordAt = (i) => chords[Math.floor(mod(i, steps) / share)];
  const at = (i) => Math.round((i + (i % 2 === 1 ? set.swing : 0)) * step);
  // Chords that stay are held, not struck again.
  const spans = [];
  chords.forEach((d, c) => {
    if (spans.at(-1)?.d === d) spans.at(-1).n += share;
    else spans.push({ d, i: c * share, n: share });
  });

  const inChord = (degree, d) => [0, 2, 4].includes(mod(degree - d, 7));
  // Sevenths may sit over a chord as colour, but not where they would rub.
  const fits = (x, d) => inChord(x, d) || (mod(x - d, 7) === 6 && pitch(d + 7) - pitch(d + 6) === 2);
  const tunes = row.parts.filter(([name]) => set.parts[name].tune).map(([name, loud]) => {
    // A tune that has been heard before comes back a little different.
    const before = list.slice(0, index).filter((r) => r.parts.some((p) => p[0] === name)).length;
    const rnd = noise(hash(name) + before);
    const notes = [];
    for (const [i, degree, n] of set.parts[name].tune) {
      const last = notes.at(-1);
      if (before && last && i % 16 && rnd() > 0.45) {
        last.n = Math.min(i + n - last.i, last.n + 6); // the note before is held instead
        continue;
      }
      const d = chordAt(i);
      const strong = i % 4 === 0 || n >= 4;
      let best = degree;
      if (strong && !fits(degree, d)) best = [-1, 1, -2, 2].map((x) => degree + x).filter((x) => fits(x, d)).sort((a, b) => Math.abs(a - degree) - Math.abs(b - degree) || Math.abs(a - (last?.degree ?? degree)) - Math.abs(b - (last?.degree ?? degree)))[0];
      notes.push({ i, degree: best, note: pitch(best), n, strong, d });
    }
    // Kept out of the shrill octave.
    const mean = notes.reduce((a, t) => a + t.note, 0) / notes.length;
    if (mean > 77) for (const t of notes) t.note -= 12;
    return { name, loud, notes, sound: set.parts[name].sound };
  });

  // The high voice moves by the smallest step to a note of each new chord.
  let high = 74;
  const lift = spans.map(({ d, i, n }) => {
    const near = [];
    for (let x = -7; x < 21; x++) if (inChord(x, d) && pitch(x) >= 69 && pitch(x) <= 81) near.push(x);
    const top = near.sort((a, b) => Math.abs(pitch(a) - high) - Math.abs(pitch(b) - high) || pitch(b) - pitch(a))[0];
    high = pitch(top);
    let under = top - 2;
    while (!inChord(under, d)) under--;
    return { i, n, d, notes: [high, pitch(under)] };
  });

  /** Lays chords out so that each is near the last and the voices move by small steps. */
  const lay = (colour, low = 52) => {
    let last = null;
    const one = (r, d, i, n) => {
      const strong = r === row ? tunes.flatMap((t) => t.notes).filter((t) => t.strong && t.i < i + n && t.i + t.n > i).map((t) => t.note) : [];
      const notes = colour.filter((up) => {
        if (up !== 6 && up !== 8) return true;
        const note = pitch(d + up);
        if (note - pitch(d + 7) === (up === 8 ? 1 : -1)) return false; // only a semitone from the root: it would grate
        return !strong.some((m) => [1, 11].includes(mod(m - note, 12)));
      }).map((up) => pitch(d + up));
      let options = [[]];
      for (const x of new Set(notes.map((x) => mod(x, 12)))) {
        const places = [];
        for (let q = x; q < low + 24; q += 12) if (q >= low) places.push(q);
        options = options.flatMap((o) => places.map((q) => [...o, q]));
      }
      let best = null;
      let least = Infinity;
      for (const o of options) {
        o.sort((a, b) => a - b);
        let cost = 0;
        for (let j = 0; j < o.length; j++) {
          cost += Math.abs(o[j] - (last?.[Math.min(j, last.length - 1)] ?? low + 5 + j * 4)) + Math.abs(o[j] - low - 12) * 0.12;
          if (j) cost += o[j] - o[j - 1] === 1 ? 30 : o[j] - o[j - 1] === 2 ? 3 : o[j] - o[j - 1] > 9 ? 6 : 0;
        }
        if (cost < least) [best, least] = [o, cost];
      }
      return (last = best);
    };
    const earlier = list[mod(index - 1, list.length)];
    if (earlier.shift === row.shift) chordsOf(earlier).forEach((d) => one(earlier, d));
    return spans.map((s) => one(row, s.d, s.i, s.n));
  };
  const triad = (d) => [0, 2, 4].map((up) => {
    let n = pitch(d + up);
    while (n > 69) n -= 12;
    while (n < 58) n += 12;
    return n;
  }).sort((a, b) => a - b);
  /** The notes of a chord as an endless ladder, for runs. */
  const ladder = (i, k) => triad(chordAt(i))[mod(k, 3)] + 12 * Math.floor(k / 3);
  const kicks = [];
  for (const [name] of row.parts) {
    const { k } = set.parts[name];
    if (k) for (let b = 0; b < BARS; b++) [...k[b % k.length]].forEach((c, i) => c !== '.' && kicks.push(b * 16 + i));
  }
  const b0 = row.bright;
  const b1 = list[(index + 1) % list.length].bright;
  /** Filters open and close slowly over the whole set, so held sounds stay alive. */
  const sweep = (n) => 2 ** ((b0 + (b1 - b0) * Math.min(1, n / long) - 0.5) * 2.4);
  return { ...row, set, w, world, index, step, steps, long, size, at, pitch, chordAt, spans, tunes, lift, lay, ladder, kicks, sweep };
}

// ---- Sound ------------------------------------------------------------------

// Sines read from a table, as so many are needed.
const WAVE = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((TAU * i) / 4096));
function sine(turns) {
  const x = (turns - Math.floor(turns)) * 4096;
  const k = x | 0;
  return WAVE[k] + (WAVE[k + 1] - WAVE[k]) * (x - k);
}

let [TL, TR] = stereo(RATE * 12);

/**
 * Adds a note, or a chord through one filter, to a stereo pair, leaving off what runs past its end.
 * voices: detuned saws. square: mix towards a pulse of that width. cut: filter in Hz,
 * opened by env over fall seconds. sweep: slow filter movement by place in the section.
 */
function voice([L, R], from, long, note, o) {
  const {
    gain = 0.3, voices = 1, detune = 0.1, wide = 0.7, square = 0, width = 0.5, tri = 0,
    attack = 0.004, decay = 0.4, sustain = 0.8, release = 0.05, cut = 2000, env = 0, fall = 0.15,
    res = 0.2, drive = 0, sub = 0, vibrato = 0, glide = 0, before, sweep = null, track = 0.35, seed = 0,
  } = o;
  const size = L.length;
  long = Math.round(long);
  const total = Math.min(size - from, Math.round(long + release * 5 * RATE));
  if (total <= 0) return;
  if (total > TL.length) [TL, TR] = stereo(total);
  const notes = [].concat(note);
  const mono = voices === 1 || !wide;
  TL.fill(0, 0, total);
  if (!mono) TR.fill(0, 0, total);
  const scale = gain / Math.sqrt(voices);
  const moves = vibrato > 0 || (glide > 0 && before !== undefined && before !== note);
  for (let u = 0; u < notes.length * voices; u++) {
    const v = u % voices;
    const f = hz(notes[(u - v) / voices]) / RATE;
    const x = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1;
    const base = f * 2 ** ((x * detune) / 12);
    const [gl, gr] = mono ? [1, 0] : [Math.sqrt(0.5 - x * wide * 0.5) * 1.3, Math.sqrt(0.5 + x * wide * 0.5) * 1.3];
    let p = (v * 0.618034 + f * 977 + seed * 0.293) % 1;
    let dt = base;
    let low = 0;
    // The corners are rounded off, which keeps high notes clean.
    if (!square && !tri && !moves) {
      for (let i = 0; i < total; i++) {
        p += dt;
        if (p >= 1) p -= 1;
        let y = 2 * p - 1;
        if (p < dt) {
          const t = p / dt;
          y -= t + t - t * t - 1;
        } else if (p > 1 - dt) {
          const t = (p - 1) / dt;
          y -= t * t + t + t + 1;
        }
        TL[i] += y * gl;
        if (!mono) TR[i] += y * gr;
      }
      continue;
    }
    for (let i = 0; i < total; i++) {
      if (moves && (i & 31) === 0) {
        const t = i / RATE;
        dt = base;
        if (glide && before !== undefined) dt *= 2 ** (((before - note) * Math.exp(-t / glide)) / 12);
        if (vibrato && t > 0.18) dt *= 1 + vibrato * Math.min(1, (t - 0.18) / 0.3) * Math.sin(TAU * 5.3 * t);
      }
      p += dt;
      if (p >= 1) p -= 1;
      let y = 2 * p - 1;
      if (p < dt) {
        const t = p / dt;
        y -= t + t - t * t - 1;
      } else if (p > 1 - dt) {
        const t = (p - 1) / dt;
        y -= t * t + t + t + 1;
      }
      if (square) {
        let q = p + width;
        if (q >= 1) q -= 1;
        let z = 2 * q - 1;
        if (q < dt) {
          const t = q / dt;
          z -= t + t - t * t - 1;
        } else if (q > 1 - dt) {
          const t = (q - 1) / dt;
          z -= t * t + t + t + 1;
        }
        y -= square * z + (square * (1 - 2 * width));
      }
      if (tri) {
        low += (4 * Math.abs(p - 0.5) - 1 - low) * 0.9;
        y += (low * 1.5 - y) * tri;
      }
      TL[i] += y * gl;
      if (!mono) TR[i] += y * gr;
    }
  }
  const k = 2 - 2 * res;
  const middle = notes.reduce((a, x) => a + x, 0) / notes.length;
  const key = 2 ** (((middle - 60) / 12) * track);
  const f = hz(notes[0]) / RATE;
  let [a1, a2, b1, b2] = [0, 0, 0, 0];
  let [g, c1, c2, amp, phase] = [0, 0, 0, 0, 0];
  const up = Math.exp(-1 / (release * RATE));
  let tail = 1;
  const warm = 1 + drive * 4;
  const cool = 1 / Math.sqrt(warm);
  for (let i = 0; i < total; i++) {
    if ((i & 31) === 0) {
      const t = i / RATE;
      let c = (cut + env * Math.exp(-t / fall)) * key;
      if (sweep) c *= sweep(from + i);
      g = Math.tan(Math.PI * Math.min(0.46, c / RATE));
      c1 = 1 / (1 + g * (g + k));
      c2 = g * c1;
      amp = sustain + (1 - sustain) * Math.exp(-t / decay);
    }
    if (i > long) tail *= up;
    const e = amp * tail * Math.min(1, i / (attack * RATE)) * Math.min(1, (total - i) / 64) * scale;
    let l = TL[i];
    let v3 = l - a2;
    let v1 = c1 * a1 + c2 * v3;
    let v2 = a2 + g * v1;
    a1 = 2 * v1 - a1;
    a2 = 2 * v2 - a2;
    l = v2;
    let r = l;
    if (!mono) {
      r = TR[i];
      v3 = r - b2;
      v1 = c1 * b1 + c2 * v3;
      v2 = b2 + g * v1;
      b1 = 2 * v1 - b1;
      b2 = 2 * v2 - b2;
      r = v2;
    }
    if (drive) {
      l = Math.tanh(l * warm) * cool;
      r = mono ? l : Math.tanh(r * warm) * cool;
    }
    if (sub) {
      phase += f;
      const x = sine(phase) * sub;
      l += x;
      r += x;
    }
    const n = from + i;
    L[n] += l * e;
    R[n] += r * e;
  }
}

/** Struck tones, one sine bending another: electric piano, glass, harp and bells. */
function strike([L, R], from, note, { gain, ratio = 1, index = 1.2, bite = 0.12, decay = 0.6, pan = 0, tine = 0, long = Infinity }) {
  const f = hz(note) / RATE;
  index /= TAU;
  decay *= 2 ** ((60 - note) / 40);
  const total = Math.round(Math.min(decay * 5 * RATE, long + 0.4 * RATE, L.length - from));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4) * 1.3;
  const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4) * 1.3;
  const fall = Math.exp(-1 / (decay * RATE));
  const dull = Math.exp(-1 / (bite * RATE));
  let e = 1;
  let m = 1;
  for (let i = 0; i < total; i++) {
    e *= i > long ? 0.99975 * fall : fall;
    m *= dull;
    let x = sine(f * i + index * (0.25 + 0.75 * m) * sine(f * ratio * i));
    if (tine) x += tine * m * sine(f * 7.02 * i);
    x *= e * Math.min(1, i / 40) * Math.min(1, (total - i) / 400);
    const n = from + i;
    L[n] += x * gl;
    R[n] += x * gr;
  }
}

/** Standard two-pole filters. */
function filter(c, type, f, { q = 0.707, db = 0 } = {}) {
  const w = (TAU * f) / RATE;
  const cos = Math.cos(w);
  const a = Math.sin(w) / (2 * q);
  const A = 10 ** (db / 40);
  let b;
  if (type === 'low') b = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + a, -2 * cos, 1 - a];
  else if (type === 'high') b = [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + a, -2 * cos, 1 - a];
  else if (type === 'band') b = [a, 0, -a, 1 + a, -2 * cos, 1 - a];
  else if (type === 'peak') b = [1 + a * A, -2 * cos, 1 - a * A, 1 + a / A, -2 * cos, 1 - a / A];
  else {
    const s = 2 * Math.sqrt(A) * a;
    const k = type === 'highshelf' ? 1 : -1;
    b = [A * (A + 1 + k * (A - 1) * cos + s), -2 * k * A * (A - 1 + k * (A + 1) * cos), A * (A + 1 + k * (A - 1) * cos - s), A + 1 - k * (A - 1) * cos + s, 2 * k * (A - 1 - k * (A + 1) * cos), A + 1 - k * (A - 1) * cos - s];
  }
  const [b0, b1, b2, a1, a2] = [b[0], b[1], b[2], b[4], b[5]].map((x) => x / b[3]);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  const n = c.length;
  for (let i = 0; i < n; i++) {
    const x = c[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    c[i] = y;
  }
  return c;
}
const each = (pair, type, f, o) => pair.forEach((c) => filter(c, type, f, o));

/** An echo that crosses from side to side, duller each time. */
function echo([L, R], time, amount, feedback = 0.42) {
  const size = L.length;
  const d = Math.round(time);
  const [dl, dr] = stereo(d);
  const [ol, or] = [L.slice(), R.slice()];
  let [sl, sr, hl, hr] = [0, 0, 0, 0];
  for (let i = 0, k = 0; i < size; i++, k = k + 1 === d ? 0 : k + 1) {
    sl += (dl[k] - sl) * 0.5;
    sr += (dr[k] - sr) * 0.5;
    hl += (sl - hl) * 0.05;
    hr += (sr - hr) * 0.05;
    const [a, b] = [sl - hl, sr - hr];
    dl[k] = ol[i] * 0.8 + or[i] * 0.2 + b * feedback;
    dr[k] = or[i] * 0.25 + a * feedback;
    L[i] += a * amount;
    R[i] += b * amount;
  }
}

const LINES = [1031, 1327, 1523, 1789, 2053, 2311, 2617, 2917];
const STARTS = LINES.map((_, j) => LINES.slice(0, j).reduce((x, n) => x + n, 0));

/** A hall: eight delays feeding each other. time: how long it rings, in seconds. */
function hall([L, R], time, wet, { early = 0.018, damp = 0.35, low = 0.02 } = {}) {
  const size = L.length;
  const line = new Float32Array(LINES.reduce((x, n) => x + n, 0));
  const at = Int32Array.from(STARTS);
  const ends = Int32Array.from(STARTS, (x, j) => x + LINES[j]);
  const back = Float64Array.from(LINES, (n) => 10 ** ((-3 * n) / (time * RATE)));
  const dull = new Float64Array(8);
  const y = new Float64Array(8);
  const [al, ar] = stereo(211);
  const [bl, br] = stereo(343);
  const pre = Math.round(early * RATE);
  const [ol, or] = [L.slice(), R.slice()];
  const soak = 1 - damp;
  let [ka, kb, cl, cr] = [0, 0, 0, 0];
  for (let i = pre; i < size; i++) {
    const n = i - pre;
    // Little bass goes in, so the hall stays clear.
    cl += (ol[n] - cl) * low;
    cr += (or[n] - cr) * low;
    // Smeared first, so no single echo stands out.
    let u = al[ka];
    let v = ar[ka];
    let a = ol[n] - cl + u * 0.6;
    let b = or[n] - cr + v * 0.6;
    al[ka] = a;
    ar[ka] = b;
    if (++ka === 211) ka = 0;
    a = u - a * 0.6;
    b = v - b * 0.6;
    u = bl[kb];
    v = br[kb];
    const c = a + u * 0.6;
    const d = b + v * 0.6;
    bl[kb] = c;
    br[kb] = d;
    if (++kb === 343) kb = 0;
    a = u - c * 0.6;
    b = v - d * 0.6;
    let sum = 0;
    for (let j = 0; j < 8; j++) {
      const x = dull[j] + (line[at[j]] - dull[j]) * soak;
      dull[j] = x;
      sum += y[j] = x * back[j];
    }
    sum *= 0.25;
    for (let j = 0; j < 8; j++) {
      line[at[j]] = y[j] - sum + (j & 1 ? b : a);
      if (++at[j] === ends[j]) at[j] = STARTS[j];
    }
    L[i] += (y[0] - y[2] + y[4] - y[6]) * wet * 0.5;
    R[i] += (y[1] - y[3] + y[5] - y[7]) * wet * 0.5;
  }
}

/** Spreads a stereo pair wider, leaving the middle alone. */
function widen([L, R], by) {
  for (let i = 0; i < L.length; i++) {
    const side = ((L[i] - R[i]) / 2) * (by - 1);
    L[i] += side;
    R[i] -= side;
  }
}

/** Soft limiting: louder without harsh corners. */
function press(channels, push) {
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * push);
}

/** How loud it sounds, in LUFS without gating: what the ear hears best counts for more. */
export function loudness(channels) {
  let sum = 0;
  for (const c of channels) {
    const x = filter(filter(c.slice(), 'highshelf', 1500, { db: 4 }), 'high', 38, { q: 0.5 });
    for (let i = 0; i < x.length; i++) sum += x[i] * x[i];
  }
  // A single channel plays from both sides.
  return -0.691 + 10 * Math.log10((sum * (channels.length === 1 ? 2 : 1)) / channels[0].length + 1e-12);
}

// ---- The drum kit -----------------------------------------------------------

const KITS = {
  gated: { kick: [165, 50, 0.13, 1.8], snare: [182, 0.1, 0.12], hat: 0.028, gate: 0.24 },
  trance: { kick: [230, 48, 0.125, 2.3], snare: [210, 0.07, 0.11], hat: 0.024, top: 1.6 },
};

/** Every drum once (hats and shakers a few times, each a little different). */
function kit(name, w) {
  const k = KITS[name];
  const make = (seconds, fn) => {
    const c = new Float32Array(Math.round(seconds * RATE));
    for (let i = 0; i < c.length; i++) c[i] = fn(i / RATE, i) * Math.min(1, (c.length - i) / 300);
    return c;
  };
  const rnd = noise(7);
  const sweep = (high, low, time) => (t) => TAU * (low * t + (high - low) * time * (1 - Math.exp(-t / time)));
  const [high, low, decay, push] = k.kick;
  const body = sweep(high, low * (w.weight > 1 ? 0.94 : 1), 0.026);
  const kick = make(decay * 5.5, (t, i) => Math.tanh(push * Math.sin(body(t)) * Math.min(1, i / 12)) * Math.exp(-t / (decay * w.weight)) + 0.5 * rnd() * Math.exp(-t / 0.0022) + 0.35 * Math.sin(TAU * 1900 * t) * Math.exp(-t / 0.003));
  const [tone, ring, crack] = k.snare;
  const drop = sweep(tone * 1.7, tone * (w.growl ? 0.86 : 1), 0.012);
  const hiss = (seconds, fn, list) => {
    const c = make(seconds, (t) => rnd() * fn(t));
    for (const [type, f, o] of list) filter(c, type, f, o);
    return c;
  };
  const wash = hiss(0.7, (t) => (k.gate ? (t < k.gate ? 0.5 + 0.5 * Math.exp(-t / 0.05) : Math.exp(-(t - k.gate) / 0.012)) : 0.85 * Math.exp(-t / (crack * 0.8)) + 0.15 * Math.exp(-t / (crack * 1.7))), [['high', w.soft ? 900 : 1300], ['peak', 4200, { q: 0.8, db: 5 }], ['low', w.soft ? 8000 : 11500]]);
  const snare = make(0.7, (t, i) => Math.tanh(1.5 * (0.95 * Math.sin(drop(t)) * Math.exp(-t / ring) + 0.4 * Math.sin(TAU * tone * 1.83 * t) * Math.exp(-t / 0.035) + wash[i] + 0.8 * rnd() * Math.exp(-t / 0.0018))));
  const ghost = make(0.12, (t, i) => 0.6 * Math.sin(drop(t)) * Math.exp(-t / 0.03) + 0.6 * wash[i] * Math.exp(-t / 0.022));
  const clap = hiss(0.5, (t) => [0, 0.011, 0.023].reduce((a, d) => a + (t >= d ? Math.exp(-(t - d) / 0.005) : 0), 0) + (t > 0.023 ? 0.7 * Math.exp(-(t - 0.023) / 0.075) : 0), [['band', 1500, { q: 0.9 }], ['peak', 2600, { db: 5 }]]);
  // Six clashing tones make metal.
  const metal = (t) => [317, 464, 583, 811, 1047, 1283].reduce((a, f) => a + (((t * f * 5.1) % 1) < 0.5 ? 1 : -1), 0) / 6;
  const plate = (seconds, fn, cut) => filter(filter(make(seconds, (t) => (0.55 * rnd() + 0.75 * metal(t)) * fn(t)), 'high', cut), 'high', cut * 0.8);
  const hats = [0.85, 1, 1.2].map((x) => plate(0.15, (t) => Math.exp(-t / (k.hat * x)), 7000));
  const open = plate(0.5, (t) => Math.exp(-t / 0.085) * (t < 0.2 ? 1 : Math.exp(-(t - 0.2) / 0.03)), 6400);
  const ride = plate(0.7, (t) => 0.35 * Math.exp(-t / 0.2) + 0.7 * Math.exp(-t / 0.018), 5200);
  const crash = plate(2.4, (t) => Math.exp(-t / 0.6) * Math.min(1, t / 0.002), 3600);
  const shakers = [0.9, 1.1].map((x) => hiss(0.09, (t) => Math.min(1, t / 0.012) * Math.exp(-t / (0.022 * x)), [['high', 5200]]));
  const rim = make(0.09, (t) => Math.sin(TAU * 830 * t + 2 * Math.sin(TAU * 1270 * t)) * Math.exp(-t / 0.012) + 0.4 * rnd() * Math.exp(-t / 0.004));
  const tom = (f) => {
    const go = sweep(f * 1.7, f, 0.035);
    return make(0.6, (t) => Math.tanh(1.6 * Math.sin(go(t))) * Math.exp(-t / 0.13) + 0.25 * rnd() * Math.exp(-t / 0.012));
  };
  const { top = 1 } = k;
  // [sounds, loudness, side]
  return {
    k: [[kick], 1, 0], s: [[snare], 0.72, 0.03], g: [[ghost], 0.75, 0.08], c: [w.soft ? [clap] : [make(0.5, (t, i) => clap[i] * 0.9 + 0.35 * snare[i])], 0.8 * Math.sqrt(top), -0.06],
    h: [hats, 0.34 * top, 0.3], o: [[open], 0.42 * top, -0.25], r: [[ride], 0.3 * top, -0.4], p: [shakers, 0.4 * top, -0.35], i: [[rim], 0.36, 0.35],
    u: [[tom(196)], 0.6, 0.45], m: [[tom(146)], 0.65, 0], l: [[tom(104)], 0.75, -0.45], x: [[crash], 0.36, 0.1],
  };
}

// ---- The parts --------------------------------------------------------------

/** One note on one of the keyboard sounds. sweep: from the score. */
function key(w, out, sound, from, long, note, hard, pan, seed, sweep) {
  sound = w.swap?.[sound] ?? sound;
  const v = (hard / 9) ** 1.2;
  const b = w.bright * (0.6 + 0.4 * v);
  const open = sweep(from);
  const saw = (o) => voice(out, from, long, note, { seed, sweep, ...o, gain: o.gain * v });
  const hit = (o) => strike(out, from, note, { pan, long: long + 0.12 * RATE, ...o, index: o.index * Math.min(1.5, 0.5 + 0.5 * open), gain: o.gain * v });
  if (sound === 'piano') hit({ gain: 0.3, ratio: 1, index: (w.soft ? 0.9 : 1.3) * b, bite: 0.24, decay: 0.95, tine: w.bells ? 0.3 : 0.12 });
  else if (sound === 'harp') {
    hit({ gain: 0.32, ratio: 2, index: 0.8 * b, bite: 0.07, decay: 0.55, long: Infinity, tine: 0.06 });
    saw({ gain: 0.09, voices: 2, detune: 0.08, cut: 450, env: 2500 * b, fall: 0.05, sustain: 0.1, decay: 0.12, release: 0.1 });
  } else if (sound === 'glass') hit({ gain: 0.3, ratio: 3, index: 0.8 * b, bite: 0.12, decay: 0.55, long: Infinity, tine: 0.04 });
  else if (sound === 'brass') saw({ gain: 0.24, voices: 3, detune: 0.14, square: 0.2, cut: 500 * b, env: 1500 * b, fall: 0.8, attack: 0.09, sustain: 0.7, decay: 0.8, release: 0.3 });
  else if (sound === 'clav') saw({ gain: 0.32, square: 1, width: 0.24, cut: 550 * b, env: 3000 * b, fall: 0.06, sustain: 0.25, decay: 0.09, release: 0.04, res: 0.4 });
  else if (sound === 'soft') saw({ gain: 0.3, voices: 2, detune: 0.09, cut: 420 * b, env: 2600 * b, fall: 0.08, sustain: 0.2, decay: 0.13, release: 0.1, res: 0.3 });
  else saw({ gain: 0.28, voices: 3, detune: 0.13, wide: 0.9, square: w.soft ? 0 : 0.3, cut: 450 * b, env: 3400 * b, fall: 0.085, sustain: 0.25, decay: 0.14, release: 0.09, res: 0.25 });
  // Glass over everything by the sea.
  if (w.bells && sound !== 'glass') strike(out, from, note + 12, { gain: 0.07 * v, ratio: 3.5, index: 0.6, bite: 0.09, decay: 0.35, pan: -pan });
}

const BASS = {
  warm: { cut: 330, env: 650, fall: 0.14, voices: 2, detune: 0.12, sustain: 0.75, drive: 0.3, sub: 0.85, release: 0.04 },
  deep: { cut: 360, env: 380, fall: 0.4, voices: 2, detune: 0.14, sustain: 0.85, drive: 0.35, sub: 1, release: 0.08, attack: 0.012 },
  pulse: { cut: 380, env: 1300, fall: 0.09, voices: 2, detune: 0.1, sustain: 0.55, decay: 0.12, drive: 0.3, sub: 0.6, release: 0.025, res: 0.3, square: 0.3 },
  funk: { cut: 360, env: 1700, fall: 0.07, voices: 1, sustain: 0.6, decay: 0.14, drive: 0.35, sub: 0.65, release: 0.025, res: 0.35, square: 0.6 },
  offbeat: { cut: 380, env: 1400, fall: 0.065, voices: 2, detune: 0.09, sustain: 0.7, decay: 0.1, drive: 0.4, sub: 0.75, release: 0.02, res: 0.3 },
};

const LEAD = {
  choir: { voices: 5, detune: 0.16, cut: 2100, env: 600, fall: 0.6, attack: 0.09, sustain: 0.95, release: 0.28, vibrato: 0.004, wide: 1 },
  solo: { voices: 3, detune: 0.1, square: 0.3, cut: 1500, env: 1700, fall: 0.5, attack: 0.02, sustain: 0.85, release: 0.16, vibrato: 0.007, glide: 0.04, wide: 0.7 },
  hollow: { voices: 2, detune: 0.09, square: 1, width: 0.5, tri: 0.25, cut: 1300, env: 1100, fall: 0.5, attack: 0.025, sustain: 0.8, release: 0.2, vibrato: 0.006, glide: 0.045 },
  super: { voices: 6, detune: 0.22, cut: 2300, env: 2000, fall: 0.35, attack: 0.02, sustain: 0.9, release: 0.18, wide: 1 },
  drop: { voices: 3, detune: 0.11, tri: 0.15, cut: 700, env: 3300, fall: 0.17, attack: 0.004, sustain: 0.35, decay: 0.32, release: 0.2, res: 0.25, wide: 0.7 },
};
const lead = (w, out, sound, from, long, note, o) => {
  const l = LEAD[sound];
  voice(out, from, long, note, { ...l, gain: 0.26, cut: l.cut * w.bright, env: l.env * w.bright, drive: w.drive * 0.2, tri: Math.min(0.6, (l.tri ?? 0) + (w.soft ? 0.25 : 0)), ...o });
};

const trims = new Map();
/** How much to turn an instrument up or down so that all of them are equally loud: tried once, on one note. */
function trim(name, world, play) {
  const id = name + ' ' + world;
  if (!trims.has(id)) {
    const out = stereo(RATE);
    play(out, 0.5 * RATE);
    trims.set(id, 10 ** ((-20 - loudness(out)) / 20));
  }
  return trims.get(id);
}
const flat = () => 1;
const dB = (x) => 10 ** (x / 20);

function mix(to, from, k) {
  if (k) for (const j of [0, 1]) for (let i = 0, a = to[j], b = from[j]; i < a.length; i++) a[i] += b[i] * k;
}

/** Dips the sound at every kick, which gives the music its breathing. */
function duck(channels, s, depth, long) {
  if (!depth || !s.kicks.length) return;
  const e = new Float32Array(s.size).fill(1);
  const total = Math.round(long * RATE);
  for (const k of s.kicks) {
    const from = s.at(k);
    for (let i = Math.max(-50, -from); i < total; i++) {
      const u = i / total;
      e[from + i] = Math.min(e[from + i], i < 0 ? 1 - depth * (1 + i / 50) : 1 - depth * (1 - u) * (1 - u * u));
    }
  }
  for (const c of channels) for (let i = 0; i < s.size; i++) c[i] *= e[i];
}

const kitOf = new Map();
/** Plays drums, never quite the same twice, into [everything else, kick]. */
function drums(s, name, part, loud, rest, low) {
  const id = s.set.kit + ' ' + s.world;
  if (!kitOf.has(id)) kitOf.set(id, kit(s.set.kit, s.w));
  const sounds = kitOf.get(id);
  const rnd = noise(hash(name) + s.index * 7);
  for (const [k, bars] of Object.entries(part)) if (sounds[k]) for (let b = 0; b < BARS; b++) {
    [...bars[b % bars.length]].forEach((c, i) => {
      if (c === '.') return;
      const [list, level, pan] = sounds[k];
      const main = 'ksc'.includes(k);
      // Small sounds lean a little either way, come and go in strength, and now and then sit one out.
      if (!main && 'hpi'.includes(k) && i % 4 && rnd() > 0.88) return;
      const sound = list[Math.floor(Math.abs(rnd()) * list.length) % list.length];
      const from = Math.max(0, s.at(b * 16 + i) + (main ? 0 : Math.round((rnd() + 0.4) * 0.0025 * RATE)));
      const v = level * loud * (+c / 9) ** 1.4 * (main ? 1 : 1 + rnd() * 0.18);
      const n = Math.min(sound.length, s.size - from);
      if (k === 'k') for (let j = 0; j < n; j++) low[from + j] += sound[j] * v;
      else {
        const [gl, gr] = [v * Math.min(1, 1 - pan), v * Math.min(1, 1 + pan)];
        for (let j = 0; j < n; j++) {
          rest[0][from + j] += sound[j] * gl;
          rest[1][from + j] += sound[j] * gr;
        }
      }
    });
  }
}

function pad(s, out, { pad: p }, name) {
  const { w } = s;
  const { colour, low, gate, pump, voice: sung, cut, ...sound } = p;
  const o = { wide: 0.9, sustain: 1, ...sound, cut: cut * w.bright, env: cut * 0.4, fall: 1.2 };
  const gain = 0.2 * trim(name, s.world, (t, n) => voice(t, 0, n, [60, 64, 67], { ...o, attack: 0.01, gain: 0.2 }));
  const laid = low ? null : s.lay(colour);
  s.spans.forEach(({ d, i, n }, c) => {
    const notes = low ? [0, 4].map((up) => s.pitch(up) - 12 - (s.pitch(up) > 66 ? 12 : 0)) : laid[c];
    if (low && c) return; // a drone stays on the key note
    const long = low ? s.long : n * s.step;
    voice(out, s.at(i), long, notes, { ...o, gain: gain / Math.sqrt(notes.length / 3), seed: i, sweep: s.sweep });
  });
  if (sung) for (const [f, db] of [[750, 6], [1150, 5], [2700, 5]]) each(out, 'peak', f, { q: 2.5, db });
  if (gate) {
    // Chopped into a rhythm.
    let y = 0.12;
    for (let i = 0; i < s.size; i++) {
      const c = gate[Math.floor(i / s.step) % gate.length];
      y += ((c === '.' ? 0.12 : +c / 9) - y) * 0.005;
      out[0][i] *= y;
      out[1][i] *= y;
    }
  }
  each(out, 'high', low ? 60 : 190);
  if (!low) each(out, 'highshelf', 2000, { db: 4 });
  widen(out, 1.4);
  duck(out, s, (gate ? 0.5 : pump ?? 0.42), (s.step / RATE) * 3.4);
}

function bass(s, part, loud, to) {
  const { w } = s;
  const o = BASS[part.bass];
  const out = stereo(s.size);
  const low = (degree) => {
    let n = s.pitch(degree);
    while (n > 43) n -= 12;
    while (n < 32) n += 12;
    return n;
  };
  const rnd = noise(s.index * 13 + 5);
  const more = { wide: 0, track: 0.2, cut: o.cut * w.bright * (w.growl ? 1.4 : 1), detune: (o.detune ?? 0) * (w.growl ? 1.5 : 1), drive: o.drive + w.drive * 0.5, sweep: (n) => s.sweep(n) ** 0.6 };
  const gain = 0.5 * trim(part.bass, s.world, (t, n) => voice(t, 0, n, 38, { ...o, ...more, env: o.env * w.bright, sweep: null, gain: 0.5 }));
  let before = null;
  for (let i = 0; i < s.steps; i += 32) for (const [k, up, long, hard] of part.lines[(i / 32) % part.lines.length]) {
    const d = s.chordAt(i + k);
    const base = low(d);
    let note = base;
    if (up === 'a') {
      // Step into the next chord from just below, or stay if it is the same.
      const next = s.chordAt(i + k + 2);
      note = next === d || i + k + 2 >= s.steps ? base : low(next) + s.pitch(next - 1) - s.pitch(next);
    } else if (up) note = base + s.pitch(d + up) - s.pitch(d);
    if (up === 0 && k % 8 && long < 2 && rnd() > 0.9) note += 12;
    const v = (hard / 9) ** 1.1;
    voice(out, s.at(i + k), long * s.step * 0.94, note, { ...o, ...more, gain: gain * v, env: o.env * w.bright * v, glide: part.bass === 'deep' ? 0.04 : 0, before: before ?? note });
    before = note;
  }
  const [c] = out;
  // A phone cannot play the lowest notes, so the overtones above them carry the line.
  const over = filter(filter(c.slice(), 'high', 90), 'low', 1200);
  press([over], 5);
  filter(filter(over, 'high', 140), 'low', 2200);
  for (let i = 0; i < s.size; i++) c[i] = c[i] * 0.85 + over[i] * 0.09;
  duck([c], s, 0.8, 0.13);
  mix(to, [c, c], loud);
}

/** Runs, chords and single notes: into `out`, before any echo. */
function keys(s, out, part, name) {
  const { w } = s;
  const rnd = noise(hash(name) + s.index * 31);
  const sound = part.sound ?? part.chord ?? part.ping;
  const fit = part.acid ? 1 : trim(sound, s.world, (t, n) => key(w, t, sound, 0, n, 67, 7, 0, 0, flat));
  const play = (from, long, note, hard, pan, seed) => key(w, out, sound, from, long, note, Math.max(1, hard * (1 + rnd() * 0.1)) * 1, pan, seed, s.sweep);
  const start = s.index * s.steps;
  if (part.chord) {
    const laid = s.lay([0, 2, 4, 6]);
    for (let i = 0; i < s.steps; i++) {
      const hard = part.on[i % part.over];
      if (!hard || (i % part.over && rnd() > 0.85)) continue;
      const notes = laid[s.spans.findIndex((x) => i < x.i + x.n)];
      notes.forEach((note, j) => play(s.at(i) + Math.round(j * (sound === 'piano' ? 200 : 40)), part.long * s.step, note, hard, (j / (notes.length - 1)) * 1.1 - 0.55, j));
    }
    return fit * 0.6;
  }
  if (part.every || part.run) {
    let last = 0;
    for (let i = 0; i < s.steps; i++) {
      // Counted from the start of the set, so patterns run on from one section into the next.
      const g = start + i;
      if (part.every ? g % part.every : part.run[i % 16] === '.') continue;
      const hard = part.every ? 6 + (i % 4 ? 0 : 1) : +part.run[i % 16];
      const r = rnd();
      if (i % 8 && r > 0.88) continue;
      const count = part.every ? g / part.every : g;
      let up = part.steps[count % part.steps.length];
      if (r < -0.86) up += 3;
      last++;
      play(s.at(i), part.long * s.step, s.ladder(i, up), hard, [-0.55, 0.55, 0][last % 3], last);
    }
    return fit;
  }
  if (part.ping) {
    // Now and then, somewhere high up, a single note.
    for (let i = 8 + Math.floor(Math.abs(rnd()) * 6) * 2; i < s.steps - 4; i += 10 + Math.floor(Math.abs(rnd()) * 11) * 2) {
      play(s.at(i), 4 * s.step, s.ladder(i, 6 + Math.floor(Math.abs(rnd()) * 4)), 7, rnd() * 0.8, i);
      if (rnd() > 0.3) play(s.at(i + 3), 4 * s.step, s.ladder(i, 5 + Math.floor(Math.abs(rnd()) * 3)), 5, rnd() * 0.8, i);
    }
    return fit;
  }
  // The rubbery line: one voice, sliding, its filter breathing slowly.
  let before = null;
  for (let i = 0, n = 0; i < s.steps; i++) {
    const c = part.acid[i % 16];
    if (c === '.' || rnd() > 0.9) continue;
    const slide = part.slide[i % 16] === '1';
    const d = s.chordAt(i);
    let base = s.pitch(d);
    while (base > 57) base -= 12;
    const tone = { 0: 0, 3: 2, 5: 4, 7: 7, 10: 6 }[part.steps[(start + n++) % part.steps.length]];
    const note = base + s.pitch(d + tone) - s.pitch(d);
    const slow = (x) => s.sweep(x) * (1 + 0.5 * Math.sin((TAU * (start * s.step + x)) / (s.long * 1.5)));
    voice(out, s.at(i), s.step * (slide ? 1.6 : 0.8), note, { gain: 0.24 * (+c / 9), cut: 380 * w.bright, env: (500 + 160 * +c) * w.bright, fall: 0.09, res: 0.66, sustain: 0.6, decay: 0.14, release: 0.03, glide: slide ? 0.05 : 0, before: before ?? note, drive: 0.2, sweep: slow, track: 0.2, attack: 0.006 });
    before = note;
  }
  return 1;
}

function tune(s, out, { notes, sound, name }) {
  const { w } = s;
  const k = trim('tune ' + sound, s.world, (t, n) => lead(w, t, sound, 0, n, 72, {}));
  let before = null;
  let end = -9;
  notes.forEach((t, j) => {
    const v = (t.i % 8 === 0 ? 1 : 0.85) * (t.n <= 2 ? 0.8 : 1);
    lead(w, out, sound, s.at(t.i), t.n * s.step * 0.95, t.note, { gain: 0.26 * k * v, seed: j, sweep: (n) => s.sweep(n) ** 0.5, before: t.i - end <= 1 ? before ?? t.note : t.note });
    if (sound === 'hollow' || w.bells) strike(out, s.at(t.i), t.note + 12, { gain: 0.05 * v, ratio: w.bells ? 3.5 : 2, index: 0.6, bite: 0.1, decay: 0.6 });
    before = t.note;
    end = t.i + t.n;
  });
  if (sound === 'choir') for (const [f, db] of [[750, 6], [1150, 5], [2700, 4]]) each(out, 'peak', f, { q: 2.5, db });
}

/** Soft noise that climbs over the last bars, or washes up and away again. */
function sweeping(s, out, way) {
  const rnd = [noise(s.index + 3), noise(s.index + 4)];
  const from = way === 'up' ? Math.round(s.long * 0.75) : 0;
  for (const j of [0, 1]) {
    let [low, band] = [0, 0];
    for (let i = from; i < s.long; i++) {
      const u = (i - from) / (s.long - from);
      const f = way === 'up' ? 400 * 9 ** u : 500 * 6 ** Math.sin(Math.PI * u);
      const g = Math.min(0.9, (TAU * f) / RATE);
      const x = rnd[j]();
      const h = x - low - 0.9 * band;
      band += g * h;
      low += g * band;
      out[j][i] += band * (way === 'up' ? u * u : Math.sin(Math.PI * u) ** 2 * 0.8) * Math.min(1, (s.long - i) / 3000);
    }
  }
}

// ---- The mix ----------------------------------------------------------------

// How the kinds of part sit together, in decibels.
const SEAT = { pad: 2, bass: -2.5, glow: 3, drums: 2, kick: -2.5, lift: 1 };
const CEILING = 0.95;
const UP = 1.55;

/** One section as { base, groove, glow, lift }: each one or two channels, TAIL longer than the section. */
export function render(style, index, world) {
  const s = score(style, index, world);
  const { set, w } = s;
  const [base, groove, glow, lift] = STEMS.map(() => stereo(s.size));
  const halls = [stereo(s.size), stereo(s.size)]; // for the base and the glow
  const echoes = stereo(s.size);
  const low = new Float32Array(s.size);

  for (const [name, loud] of s.parts) {
    const part = set.parts[name];
    const level = Array.isArray(part.loud) ? part.loud[set.code === 'S' ? 0 : 1] : part.loud;
    if (part.pad) {
      const out = stereo(s.size);
      pad(s, out, part, name);
      mix(base, out, dB(level + 20 + SEAT.pad) * loud);
      mix(halls[0], out, dB(level + 20 + SEAT.pad) * loud * 0.35);
    } else if (part.bass) bass(s, part, dB(level + 20 + SEAT.bass) * loud, base);
    else if (part.sweep) {
      const out = stereo(s.size);
      sweeping(s, out, part.sweep);
      mix(glow, out, dB(level) * 0.05 * loud);
      mix(halls[1], out, dB(level) * 0.05 * loud);
    } else if (!part.tune && (part.chord || part.every || part.run || part.ping || part.acid)) {
      const out = stereo(s.size);
      const k = keys(s, out, part, name) * dB(level + 20 + SEAT.glow) * loud;
      each(out, 'high', 200);
      duck(out, s, 0.25, (s.step / RATE) * 2.6);
      mix(glow, out, k);
      mix(echoes, out, k * (part.ping ? 0.9 : part.chord ? 0.25 : 0.4));
      mix(halls[1], out, k * (part.ping ? 0.6 : 0.25));
    } else if (!part.tune) drums(s, name, part, dB(level + (part.k ? 0 : SEAT.drums)) * loud, groove, low);
  }
  for (const t of s.tunes) {
    const out = stereo(s.size);
    tune(s, out, t);
    each(out, 'high', 230);
    duck(out, s, 0.2, (s.step / RATE) * 2.4);
    const k = dB(set.parts[t.name].loud + 20 + SEAT.glow) * t.loud;
    mix(glow, out, k);
    mix(echoes, out, k * 0.45);
    mix(halls[1], out, k * 0.4);
  }

  // The high voice: held notes that swell, over a light shimmer.
  const k = trim('tune super', s.world, (t, n) => lead(w, t, 'super', 0, n, 72, {}));
  for (const x of s.lift) lead(w, lift, 'super', s.at(x.i), x.n * s.step, x.notes, { gain: 0.26 * k * 0.6 * dB(SEAT.lift - 4), attack: 0.15, release: 0.4, voices: 4, wide: 0, cut: 1700 * w.bright, env: 500, sweep: (n) => s.sweep(n) ** 0.5 });
  duck(lift, s, 0.5, (s.step / RATE) * 3.4);
  const shine = [lift[0], new Float32Array(s.size)];
  drums(s, 'shine', { r: ['..4...5...4...5.'], p: ['4..34..34..34.4.'] }, 0.55, shine, low);
  lift.length = 1;

  // The lava world hums on its key note; the sea world breathes.
  if (w.growl) voice(base, 0, s.long, s.pitch(0) - 12, { gain: 0.05, voices: 3, detune: 0.22, cut: 420, attack: 1.4, release: 0.8, drive: 0.5 });
  if (w.air) for (const j of [0, 1]) {
    const rnd = noise(s.index * 2 + j);
    const c = new Float32Array(s.size);
    for (let i = 0; i < s.size; i++) c[i] = rnd() * w.air * Math.sin((Math.PI * i) / s.size) ** 2;
    filter(filter(c, 'band', 1500, { q: 0.5 }), 'low', 5000);
    for (let i = 0; i < s.size; i++) base[j][i] += c[i] * 1.5;
  }

  each(echoes, 'high', 300);
  mix(halls[1], echoes, 0.15);
  echo(echoes, s.step * 3, 1, 0.5);
  mix(glow, echoes, 0.45);
  each(halls[0], 'low', 6000);
  hall(halls[0], 2 * w.space ** 0.5, 1.1 * w.space);
  hall(halls[1], 2 * w.space ** 0.5, 1.1 * w.space);
  mix(base, halls[0], 0.8);
  mix(glow, halls[1], 0.8);
  each(glow, 'highshelf', 3000, { db: 3 });

  const room = groove.map((c) => filter(c.slice(), 'low', 6000));
  hall(room, set.kit === 'gated' ? 0.8 : 0.5, 1, { early: 0.006, low: 0.06 });
  mix(groove, room, set.kit === 'gated' ? 0.2 : 0.12);
  press(groove, 1.1);
  each(groove, 'low', 12500);
  press([low], 1.1);
  for (const c of base) for (let i = 0; i < s.size; i++) c[i] += low[i] * 0.5 * dB(SEAT.kick);

  // Without a kick there is room to come forward, so breakdowns are calm but not faint.
  master([base, groove, glow, lift], s.size, s.kicks.length ? 1 : 1.1);
  return { base, groove, glow, lift };
}

/** Brings the stems up together, held under the ceiling when all of them play. */
function master(stems, n, more) {
  const up = UP * more;
  const g = new Float32Array(n);
  const [base, ...rest] = stems;
  for (const j of [0, 1]) for (let i = 0; i < n; i++) {
    let x = base[j][i];
    const alone = Math.abs(x);
    for (const c of rest) x += (c[j] ?? c[0])[i];
    g[i] = Math.max(g[i], Math.abs(x) * up, alone * up);
  }
  for (let i = 0; i < n; i++) g[i] = Math.min(1, CEILING / g[i]);
  // Easing down just ahead of a peak, and back up after it.
  const [down, back] = [0.0015, 0.08].map((t) => 1 - Math.exp(-1 / (t * RATE)));
  for (let i = 1; i < n; i++) g[i] = Math.min(g[i], g[i - 1] + (1 - g[i - 1]) * back);
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + (1 - g[i + 1]) * down);
  const fade = 0.4 * RATE;
  for (const c of stems.flat()) for (let i = 0; i < n; i++) c[i] *= g[i] * up * Math.min(1, (n - i) / fade);
}
