// The music, written as notes and turned into sound here. Every style plays the
// same tune, in the key and colour of the world, as a seamless loop split into
// layers the game can fade in and out. No recordings are used.
export const RATE = 32000;
export const LAYERS = ['pad', 'beat', 'bass', 'drums', 'keys', 'lead'];

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

// prog: the scale step each of eight chords stands on. bright scales every
// filter, space the echo and reverb, drive the grit. bells: glassy keys.
const WORLDS = {
  nightline: { root: 45, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 3, 6], bright: 1.15, space: 1, drive: 0.35, weight: 1 },
  arcadia: { root: 48, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 1, 3], bright: 0.8, space: 0.8, drive: 0.1, weight: 0.9 },
  saltwind: { root: 50, scale: MAJOR, prog: [3, 0, 4, 5, 3, 0, 1, 4], bright: 1, space: 1.6, drive: 0, weight: 0.7, bells: true },
  ember: { root: 43, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 6], bright: 0.9, space: 0.7, drive: 1, weight: 1.25 },
};

/** bars: length of the loop. hold: bars per chord. */
export const STYLES = {
  liquid: { name: 'Liquid', tempo: 174, bars: 16, hold: 2, swing: 0.08 },
  synthwave: { name: 'Synthwave', tempo: 104, bars: 8, hold: 1, swing: 0 },
  trance: { name: 'Trance', tempo: 138, bars: 16, hold: 2, swing: 0 },
};

// The tune, in phrases of two bars: [sixteenth, steps above the chord, length].
const A = [[0, 4, 3], [3, 2, 3], [6, 4, 6], [12, 7, 4], [16, 6, 3], [19, 4, 3], [22, 2, 9]];
const B = [[0, 2, 3], [3, 4, 3], [6, 2, 6], [12, 1, 4], [16, 0, 13]];
const C = [[0, 4, 3], [3, 7, 3], [6, 8, 6], [12, 7, 4], [16, 4, 6], [22, 6, 2], [24, 7, 8]];
const TUNE = [A, B, A, C, A, B, C, B];

const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const TAU = Math.PI * 2;

/** Everything about one loop: its size, its clock and its harmony. */
function score(style, world) {
  const s = STYLES[style];
  const w = WORLDS[world] ?? WORLDS.arcadia;
  const step = (60 / s.tempo / 4) * RATE;
  const steps = s.bars * 16;
  const size = Math.round(step * steps);
  const at = (i) => Math.round((i + (i % 2 ? s.swing : 0)) * step);
  const pitch = (degree) => w.root + w.scale[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
  const chordAt = (i) => w.prog[Math.floor(i / (16 * s.hold)) % 8];
  return { ...s, w, style, step, steps, size, at, pitch, chordAt };
}

// Small deterministic noise, so a loop always comes out the same.
function noise(seed) {
  let x = seed * 2654435761 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x | 0) / 2147483648;
  };
}

/** A sawtooth with its corner rounded off, which keeps high notes clean. */
function saw(phase, dt) {
  let v = 2 * phase - 1;
  if (phase < dt) {
    const t = phase / dt;
    v -= t + t - t * t - 1;
  } else if (phase > 1 - dt) {
    const t = (phase - 1) / dt;
    v -= t * t + t + t + 1;
  }
  return v;
}

/**
 * Adds one note to a stereo pair, wrapping round the end of the loop.
 * voices: detuned saws. cut: filter in Hz, opening by env over decay seconds.
 */
function voice([L, R], from, long, note, o) {
  const { gain, voices = 1, detune = 0.1, cut = 2000, env = 0, decay = 0.2, attack = 0.005, release = 0.08, sub = 0, square = 0, wide = 0.7, res = 0.25, vibrato = 0 } = o;
  const size = L.length;
  const total = Math.round(long + release * RATE * 4);
  const f = hz(note) / RATE;
  const list = Array.from({ length: voices }, (_, i) => {
    const x = voices === 1 ? 0 : (i / (voices - 1)) * 2 - 1;
    return { dt: f * 2 ** ((x * detune) / 12), phase: (i * 0.618 + note * 0.137) % 1, l: Math.sqrt(0.5 - x * wide * 0.5), r: Math.sqrt(0.5 + x * wide * 0.5) };
  });
  const scale = gain / Math.sqrt(voices);
  const k = 2 - 2 * res;
  let [a1, a2, b1, b2, low, g] = [0, 0, 0, 0, 0, 0];
  let [c1, c2] = [0, 0];
  for (let i = 0; i < total; i++) {
    if (i % 16 === 0) {
      const t = i / RATE;
      g = Math.tan(Math.PI * Math.min(0.45, (cut + env * Math.exp(-t / decay)) / RATE));
      c1 = 1 / (1 + g * (g + k));
      c2 = g * c1;
    }
    const amp = Math.min(1, i / (attack * RATE)) * (i > long ? Math.exp(-(i - long) / (release * RATE)) : 1);
    const bend = vibrato ? 1 + vibrato * Math.min(1, i / RATE / 0.3) * Math.sin((TAU * 5.4 * i) / RATE) : 1;
    let l = 0;
    let r = 0;
    for (const v of list) {
      const dt = v.dt * bend;
      v.phase += dt;
      if (v.phase >= 1) v.phase -= 1;
      let x = saw(v.phase, dt);
      if (square) x = x * (1 - square) + square * (x - saw((v.phase + 0.5) % 1, dt));
      l += x * v.l;
      r += x * v.r;
    }
    // Two-pole filter on each side.
    let v3 = l - a2;
    let v1 = c1 * a1 + c2 * v3;
    let v2 = a2 + g * v1;
    a1 = 2 * v1 - a1;
    a2 = 2 * v2 - a2;
    l = v2;
    v3 = r - b2;
    v1 = c1 * b1 + c2 * v3;
    v2 = b2 + g * v1;
    b1 = 2 * v1 - b1;
    b2 = 2 * v2 - b2;
    r = v2;
    if (sub) {
      low += f;
      const x = Math.sin(TAU * low) * sub;
      l += x;
      r += x;
    }
    const n = (from + i) % size;
    L[n] += l * amp * scale;
    R[n] += r * amp * scale;
  }
}

/** Struck sine tones: electric piano (ratio 1) and bells (ratio 3.5 or so). */
function strike([L, R], from, note, { gain, ratio = 1, index = 1.2, decay = 0.6, pan = 0 }) {
  const f = hz(note) / RATE;
  const total = Math.round(decay * 6 * RATE);
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    const e = Math.exp(-t / decay) * Math.min(1, i / 60);
    const x = Math.sin(TAU * f * i + index * Math.exp(-t / (decay * 0.35)) * Math.sin(TAU * f * ratio * i)) * e * gain;
    const n = (from + i) % L.length;
    L[n] += x * (1 - Math.max(0, pan));
    R[n] += x * (1 + Math.min(0, pan));
  }
}

function kick(to, from, { gain = 0.9, high = 160, low = 47, decay = 0.13 }) {
  let phase = 0;
  for (let i = 0; i < decay * 6 * RATE; i++) {
    const t = i / RATE;
    phase += (low + (high - low) * Math.exp(-t / 0.028)) / RATE;
    const x = Math.tanh(1.6 * Math.sin(TAU * phase)) * Math.exp(-t / decay) * gain * Math.min(1, i / 20);
    to[(from + i) % to.length] += x;
  }
}

/** Filtered noise, with a tone under it for snares. */
function hit(to, from, rnd, { gain, decay, high = 0.5, tone = 0, body = 190, gate = 0 }) {
  let last = 0;
  let hp = 0;
  const total = Math.round((gate || decay * 6) * RATE);
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    const x = rnd();
    hp = high * (hp + x - last);
    last = x;
    const e = gate ? 0.55 * Math.exp(-t / (decay * 3)) + 0.45 * Math.exp(-t / decay) : Math.exp(-t / decay);
    const fade = Math.min(1, (total - i) / 200);
    to[(from + i) % to.length] += (hp * e + tone * Math.sin(TAU * body * t + 3 * Math.exp(-t / 0.012)) * Math.exp(-t / 0.07)) * gain * fade;
  }
}

/** An echo and a reverb over a stereo pair. The loop runs twice so its tail wraps round. */
function room(pair, { delay = 0, feedback = 0.35, echo = 0, wet = 0 }) {
  const [L, R] = pair;
  const size = L.length;
  if (echo) {
    const d = Math.round(delay);
    const [dl, dr] = [new Float32Array(d), new Float32Array(d)];
    const [ol, or] = [L.slice(), R.slice()];
    for (let i = 0; i < size * 2; i++) {
      const n = i % size;
      const k = i % d;
      const [a, b] = [dl[k], dr[k]];
      // Each repeat crosses to the other side.
      dl[k] = ol[n] * 0.7 + b * feedback;
      dr[k] = or[n] * 0.3 + a * feedback;
      if (i >= size) {
        L[n] += a * echo;
        R[n] += b * echo;
      }
    }
  }
  if (!wet) return;
  const [ol, or] = [L.slice(), R.slice()];
  const combs = [1187, 1373, 1571, 1741].flatMap((n, i) => [[n, 0, i], [n + 37, 1, i]]).map(([n, side]) => ({ buf: new Float32Array(n), i: 0, low: 0, side }));
  const passes = [[389, 0], [127, 0], [401, 1], [137, 1]].map(([n, side]) => ({ buf: new Float32Array(n), i: 0, side }));
  for (let i = 0; i < size * 2; i++) {
    const n = i % size;
    const input = (ol[n] + or[n]) * 0.5;
    const out = [0, 0];
    for (const c of combs) {
      const x = c.buf[c.i];
      c.low += (x - c.low) * 0.55;
      c.buf[c.i] = input + c.low * 0.86;
      c.i = (c.i + 1) % c.buf.length;
      out[c.side] += x * 0.25;
    }
    for (const p of passes) {
      const x = p.buf[p.i];
      p.buf[p.i] = out[p.side] + x * 0.5;
      out[p.side] = x - out[p.side] * 0.5;
      p.i = (p.i + 1) % p.buf.length;
    }
    if (i >= size) {
      L[n] += out[0] * wet;
      R[n] += out[1] * wet;
    }
  }
}

/** Dips the sound at every kick, which gives dance music its breathing. */
function duck(pair, s, kicks, depth, long) {
  const e = new Float32Array(s.size).fill(1);
  for (const k of kicks) {
    const from = s.at(k);
    for (let i = 0; i < long * RATE; i++) {
      const u = i / (long * RATE);
      const n = (from + i) % s.size;
      e[n] = Math.min(e[n], 1 - depth * (1 - u * u) * Math.min(1, i / 40));
    }
  }
  for (const c of pair) for (let i = 0; i < s.size; i++) c[i] *= e[i];
}

/** Brings a layer to a set loudness, with a little warmth, and no harsh peaks. */
function level(channels, loud, drive) {
  let sum = 0;
  for (const c of channels) for (const x of c) sum += x * x;
  const k = loud / Math.sqrt(sum / channels.length / channels[0].length || 1);
  const push = 1 + drive * 2;
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] = (Math.tanh(c[i] * k * push * 1.2) / (push * 1.2)) * (1 + drive * 0.35);
  return channels;
}

const every = (s, list) => Array.from({ length: s.bars }, (_, b) => list.map((i) => b * 16 + i)).flat();

/** The tune, bent to fit whatever chord it is over. */
function melody(s, play) {
  const phrases = s.steps / 32;
  for (let p = 0; p < phrases; p++) {
    for (const [i, up, long] of TUNE[p % TUNE.length]) {
      const n = p * 32 + i;
      // High chords start an octave down, so the tune moves in small steps.
      const chord = s.chordAt(n);
      play(n, s.pitch(chord + up + (chord > 3 ? 0 : 7)), long);
    }
  }
}

const MAKE = {
  pad(s, out) {
    const { w } = s;
    const long = 16 * s.hold;
    for (let i = 0; i < s.steps; i += long) {
      const d = s.chordAt(i);
      // Close voicing, so the chords move by small steps.
      for (const up of s.style === 'synthwave' ? [0, 2, 4] : [0, 2, 4, 8]) {
        // A ninth only a semitone up would grate.
        let degree = d + (up === 8 && s.pitch(d + 8) - s.pitch(d) === 13 ? 7 : up);
        while (degree > 9) degree -= 7;
        const swell = s.style === 'liquid' ? { cut: 700, env: 0, attack: 0.35, release: 0.35 } : s.style === 'trance' ? { cut: 2200, attack: 0.04, release: 0.2 } : { cut: 1100, env: 900, decay: 0.7, attack: 0.03, release: 0.25 };
        voice(out, s.at(i), long * s.step, s.pitch(degree) + 12, { ...swell, cut: swell.cut * w.bright, gain: 0.2, voices: s.style === 'trance' ? 5 : 3, detune: 0.16 });
      }
    }
    if (s.style === 'trance') duck(out, s, every(s, [0, 4, 8, 12]), 0.75, 0.3);
    room(out, { wet: 0.32 * w.space });
    return level(out, 0.075, 0);
  },

  /** Light drums, for when the player is still slow. */
  beat(s, [out]) {
    const rnd = noise(11);
    for (let i = 0; i < s.steps; i++) {
      const k = i % 16;
      const open = s.style === 'trance' && k % 4 === 2;
      if (s.style === 'synthwave' ? k % 2 === 0 : true) hit(out, s.at(i), rnd, { gain: open ? 0.3 : [0.2, 0.07, 0.15, 0.09][k % 4], decay: open ? 0.07 : 0.018, high: 0.35 });
      const kicks = { liquid: [0, 10], synthwave: [0, 8], trance: [0, 4, 8, 12] }[s.style];
      if (kicks.includes(k)) kick(out, s.at(i), { gain: 0.6 * s.w.weight, decay: s.style === 'liquid' ? 0.08 : 0.12 });
    }
    return level([out], 0.07, 0);
  },

  bass(s, [out, other]) {
    const { w } = s;
    const play = (i, up, long, o) => voice([out, other], s.at(i), long * s.step, s.pitch(s.chordAt(i) - (s.pitch(s.chordAt(i)) > 50 ? 7 : 0) + up) - 12, { gain: 0.5, wide: 0, ...o });
    for (let i = 0; i < s.steps; i++) {
      const k = i % 32;
      if (s.style === 'liquid') {
        const line = { 0: [0, 7], 10: [0, 4], 16: [0, 5], 22: [4, 3], 26: [0, 5] }[k];
        if (line) play(i, line[0], line[1], { voices: 2, detune: 0.22, cut: 240 * w.bright, env: 260, decay: 0.12, sub: 1.1, release: 0.04 });
      } else if (s.style === 'synthwave') {
        if (i % 2 === 0) play(i, i % 8 === 6 ? 7 : 0, 1.5, { voices: 2, detune: 0.12, cut: 260 * w.bright, env: 1000 * w.bright, decay: 0.09, sub: 0.7, release: 0.02, res: 0.45 });
      } else if (i % 4) play(i, 0, 0.8, { cut: 300 * w.bright, env: 900 * w.bright, decay: 0.05, sub: 0.9, release: 0.015, res: 0.4 });
    }
    if (s.style === 'synthwave') duck([out, other], s, every(s, [0, 8]), 0.6, 0.18);
    for (let i = 0; i < s.size; i++) out[i] += other[i];
    return level([out], 0.1 * (0.85 + w.weight * 0.15), w.drive);
  },

  /** The rest of the kit. */
  drums(s, [out]) {
    const rnd = noise(23);
    const { weight } = s.w;
    for (let i = 0; i < s.steps; i++) {
      const k = i % 16;
      const bar = Math.floor(i / 16);
      const last = bar % 4 === 3;
      if (s.style === 'liquid') {
        if (k === 4 || k === 12) hit(out, s.at(i), rnd, { gain: 0.62, decay: 0.06, high: 0.72, tone: 0.55, body: 205 });
        if (k === 7 || k === 9 || (last && k === 14)) hit(out, s.at(i), rnd, { gain: 0.13, decay: 0.03, high: 0.7, tone: 0.4, body: 220 });
        if ([0, 10].includes(k) || (last && k === 13)) kick(out, s.at(i), { gain: 0.6 * weight, decay: 0.09 });
        if (k % 4 === 2) hit(out, s.at(i), rnd, { gain: 0.2, decay: 0.05, high: 0.3 });
      } else if (s.style === 'synthwave') {
        if (k === 4 || k === 12) hit(out, s.at(i), rnd, { gain: 0.6, decay: 0.09, high: 0.8, tone: 0.7, body: 178, gate: 0.26 });
        if (k === 0 || k === 8 || (last && k === 14)) kick(out, s.at(i), { gain: 0.75 * weight });
        if (last && bar === s.bars - 1 && k >= 10) kick(out, s.at(i), { gain: 0.4, high: 260 - k * 8, low: 150 - k * 5, decay: 0.12 }); // toms
      } else {
        if (k % 4 === 0) kick(out, s.at(i), { gain: 0.85 * weight, decay: 0.14, high: 190 });
        if (k === 4 || k === 12) hit(out, s.at(i), rnd, { gain: 0.4, decay: 0.07, high: 0.75 });
        if (k % 4 === 2) hit(out, s.at(i), rnd, { gain: 0.24, decay: 0.09, high: 0.3 });
        if (bar === s.bars - 1 && k >= 8) hit(out, s.at(i), rnd, { gain: 0.1 + (k - 8) * 0.03, decay: 0.05, high: 0.7, tone: 0.3 });
      }
    }
    return level([out], 0.1, s.w.drive * 0.6);
  },

  keys(s, out) {
    const { w } = s;
    for (let i = 0; i < s.steps; i++) {
      const d = s.chordAt(i);
      if (s.style === 'liquid') {
        // Off-beat chords on an electric piano, answered by single notes.
        const k = i % 32;
        if ([0, 6, 14, 22].includes(k)) [0, 2, 4, 6].forEach((up, j) => strike(out, s.at(i) + j * 90, s.pitch(d + up) + 12, { gain: k ? 0.12 : 0.16, ratio: w.bells ? 3.5 : 1, index: (w.bells ? 0.7 : 1.4) * w.bright, decay: 0.45, pan: j / 3 - 0.5 }));
        if ([11, 18, 27, 30].includes(k)) strike(out, s.at(i), s.pitch(d + [4, 7, 6, 8][[11, 18, 27, 30].indexOf(k)]) + 24, { gain: 0.09, ratio: 2, index: 0.8, decay: 0.3, pan: 0.4 });
      } else {
        const up = s.style === 'trance' ? [0, 4, 7, 9, 4, 7, 11, 7, 9, 4, 7, 2, 9, 7, 4, 7][i % 16] : [0, 4, 7, 9, 7, 4, 9, 7][i % 8];
        const loud = i % 4 === 0 ? 0.2 : 0.14;
        if (w.bells) strike(out, s.at(i), s.pitch(d + up) + 12, { gain: loud, ratio: 3, index: 0.6, decay: 0.16, pan: (i % 3) / 2 - 0.5 });
        else voice(out, s.at(i), s.step * 0.7, s.pitch(d + up) + 12, { gain: loud, voices: 2, detune: 0.12, cut: 500 * w.bright, env: 3200 * w.bright, decay: 0.07, release: 0.05, square: s.style === 'synthwave' ? 0.5 : 0 });
      }
    }
    room(out, { delay: s.step * 3, echo: 0.42 * Math.min(1.2, w.space), wet: 0.18 * w.space });
    if (s.style === 'trance') duck(out, s, every(s, [0, 4, 8, 12]), 0.45, 0.2);
    return level(out, 0.07, 0);
  },

  /** The tune itself, for the drop. */
  lead(s, out) {
    const { w } = s;
    melody(s, (i, note, long) => {
      if (s.style === 'trance') for (const up of [0, 12]) voice(out, s.at(i), long * s.step * 0.92, note + up, { gain: up ? 0.12 : 0.26, voices: 7, detune: 0.24, cut: 3600 * w.bright, env: 3000, decay: 0.2, attack: 0.008, release: 0.12, wide: 1 });
      else if (s.style === 'synthwave') voice(out, s.at(i), long * s.step * 0.95, note, { gain: 0.3, voices: 3, detune: 0.12, cut: 2100 * w.bright, env: 2400, decay: 0.3, attack: 0.02, release: 0.14, vibrato: 0.006, square: 0.25 });
      else {
        voice(out, s.at(i), long * s.step * 0.9, note, { gain: 0.2, voices: 3, detune: 0.1, cut: 1500 * w.bright, env: 1500, decay: 0.18, attack: 0.012, release: 0.16 });
        strike(out, s.at(i), note, { gain: 0.16, ratio: w.bells ? 3.5 : 2, index: 0.7, decay: 0.35 });
      }
    });
    room(out, { delay: s.step * 6, echo: 0.3, feedback: 0.3, wet: 0.24 * w.space });
    if (s.style === 'trance') duck(out, s, every(s, [0, 4, 8, 12]), 0.5, 0.22);
    return level(out, 0.092, w.drive * 0.4);
  },
};

/** One layer of a loop, as one or two channels of samples. */
export function render(style, world, layer) {
  const s = score(style, world);
  return MAKE[layer](s, [new Float32Array(s.size), new Float32Array(s.size)]);
}

/** Length of a loop and of its bars, in seconds. */
export function timing(style) {
  const s = score(style, 'arcadia');
  return { seconds: s.size / RATE, bar: s.size / RATE / s.bars, step: s.step / RATE };
}
