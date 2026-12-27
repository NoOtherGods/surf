// The music: nine written pieces, turned into sound here with no recordings.
// Each is a seamless loop, split into layers the game fades in and out, and
// each takes on the key, mode and colour of the world it is played in.
export const RATE = 32000;
export const LAYERS = ['pad', 'beat', 'bass', 'drums', 'keys', 'lead'];

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

// bright scales filters, space the echo and reverb, drive the grit, weight the low drums.
// swap: other instruments for the keys. bells: glassy keys. soft: rounder and warmer. growl: a torn, distorted low end. air: sea noise.
const WORLDS = {
  nightline: { root: 57, scale: MINOR, bright: 1.15, space: 1, drive: 0.25, weight: 1 },
  arcadia: { root: 59, scale: MAJOR, bright: 0.85, space: 0.85, drive: 0.1, weight: 0.95, soft: true, swap: { pluck: 'harp', glass: 'piano', stab: 'piano' } },
  saltwind: { root: 61, scale: MAJOR, bright: 1.1, space: 1.6, drive: 0.05, weight: 0.8, bells: true, air: 0.05, swap: { pluck: 'glass', soft: 'glass', brass: 'harp' } },
  ember: { root: 55, scale: PHRYGIAN, bright: 0.95, space: 0.75, drive: 0.8, weight: 1.2, growl: true, swap: { piano: 'brass', harp: 'pluck', glass: 'pluck' } },
};

/*
 * How a piece is written:
 * chords  the scale step each chord stands on, for each world; each lasts `hold` bars.
 * tune    one list per chord of [sixteenth, scale step above the key note, length].
 *         On strong beats a note that does not fit a world's chord moves to the nearest that does.
 * drums   bars of sixteen steps, 1 to 9 for how hard. k kick, s snare, g ghost snare, c clap,
 *         h hat, o open hat, r ride, p shaker, i rim, u m l toms, x crash. form: the order of the bars.
 * bass    [sixteenth, scale steps above the chord, length, how hard]; 'a' leads into the next chord.
 */
export const STYLES = {
  l1: {
    code: 'L1', name: 'Night rain', style: 'liquid', about: 'Soulful and rolling: electric piano, warm bass, a singing lead.',
    tempo: 174, bars: 16, hold: 2, swing: 0.1, shift: 0,
    chords: { nightline: [0, 5, 3, 6, 0, 5, 2, 6], arcadia: [0, 5, 1, 4, 0, 3, 2, 4], saltwind: [2, 3, 1, 4, 5, 3, 0, 4], ember: [0, 5, 3, 1, 0, 5, 2, 1] },
    tune: [
      [[4, 4, 3], [8, 7, 5], [14, 6, 4], [18, 4, 2], [20, 2, 8]],
      [[4, 2, 3], [8, 5, 5], [14, 4, 4], [18, 2, 2], [20, 0, 8]],
      [[4, 3, 3], [8, 7, 5], [14, 9, 4], [18, 7, 2], [20, 5, 8]],
      [[4, 6, 3], [8, 8, 5], [14, 10, 4], [18, 8, 2], [20, 6, 6]],
      [[0, 11, 6], [6, 9, 2], [8, 7, 7], [18, 9, 2], [20, 11, 5], [26, 9, 2], [28, 7, 3]],
      [[0, 9, 11], [12, 7, 2], [14, 5, 6], [22, 7, 2], [24, 9, 7]],
      [[0, 11, 4], [4, 9, 2], [6, 11, 5], [12, 13, 5], [18, 11, 2], [20, 9, 8]],
      [[0, 10, 6], [8, 8, 5], [14, 6, 10]],
    ],
    pad: { colour: [0, 2, 4, 6, 8], cut: 900, attack: 0.3, release: 0.35, voices: 3, detune: 0.14, duck: 0.3 },
    keys: [
      { play: 'chord', on: { 0: 9, 6: 6, 14: 8, 22: 7, 27: 4 }, over: 32, sound: 'piano', long: 4, gain: 1 },
      { play: 'run', on: '..5...4..6..5...', steps: [4, 5, 3, 6, 4], sound: 'piano', long: 2, gain: 0.55 },
    ],
    bass: { sound: 'warm', lines: [[[0, 0, 7, 9], [10, 0, 3, 7], [14, 4, 2, 5], [16, 0, 5, 8], [22, 7, 2, 6], [26, 4, 3, 7], [30, 'a', 2, 6]], [[0, 0, 5, 9], [6, 0, 2, 5], [10, 4, 4, 7], [16, 7, 3, 7], [20, 4, 4, 7], [26, 0, 3, 8], [30, 'a', 2, 6]]] },
    lead: { sound: 'sing', echo: 6 },
    kit: 'break',
    beat: { form: 'ab', a: { k: '7.........5.....', h: '6.3.5.2.6.3.5.23', i: '....4.......4...' }, b: { k: '7.........5.....', h: '6.3.5.236.3.5.2.', i: '....4..2....4..3' } },
    drums: {
      form: 'abacabadabacabaf',
      a: { k: '9.........8.....', s: '....9.......9...', g: '.......3.2......', h: '7.4.6.4.7.4.6.45', r: '..5...5...5...5.' },
      b: { k: '9.........8.....', s: '....9.......9...', g: '..2....3.3.....2', h: '7.4.6.437.4.6.4.', r: '..5...5...5...5.' },
      c: { k: '9.........8..6..', s: '....9.......9...', g: '.......4.3....4.', h: '7.4.6.4.7.4.6...', o: '..............6.', r: '..5...5...5...5.' },
      d: { k: '9..7......8.....', s: '....9.......9..5', g: '.......4.3....3.', h: '7.4.6.4.7.4.6.4.', r: '..5...5...5...5.' },
      f: { k: '9.........7.....', s: '....9....6..9.68', g: '.......4.2.4....', h: '7.4.6.4.7...6...', m: '..........6..5..', l: '.............7.6' },
    },
  },
  l2: {
    code: 'L2', name: 'Fast lane', style: 'liquid', about: 'Harder and quicker: chopped drums, growling bass, short sharp hooks.',
    tempo: 176, bars: 16, hold: 2, swing: 0.04, shift: -3,
    chords: { nightline: [0, 2, 6, 3, 0, 2, 5, 6], arcadia: [0, 2, 4, 3, 0, 2, 5, 4], saltwind: [5, 0, 4, 3, 5, 2, 3, 4], ember: [0, 2, 1, 3, 0, 2, 5, 1] },
    tune: [
      [[0, 7, 2], [3, 7, 2], [6, 11, 3], [10, 9, 2], [12, 7, 3], [26, 6, 2], [28, 7, 3]],
      [[0, 9, 2], [3, 9, 2], [6, 13, 3], [10, 11, 2], [12, 9, 3], [26, 9, 1], [28, 6, 3]],
      [[0, 8, 2], [3, 8, 2], [6, 10, 3], [10, 8, 2], [12, 6, 4], [22, 8, 2], [24, 10, 2], [27, 6, 3]],
      [[0, 10, 3], [4, 7, 3], [8, 5, 2], [10, 7, 6], [22, 5, 2], [24, 7, 2], [27, 10, 4]],
      [[0, 7, 2], [3, 7, 2], [6, 11, 3], [10, 13, 2], [12, 14, 5], [22, 13, 2], [24, 11, 2], [27, 7, 3]],
      [[0, 9, 2], [3, 9, 2], [6, 13, 3], [10, 11, 2], [12, 6, 4], [24, 6, 2], [27, 9, 3]],
      [[0, 12, 6], [6, 11, 2], [8, 9, 5], [14, 7, 6], [24, 9, 2], [27, 12, 4]],
      [[0, 10, 4], [4, 8, 2], [6, 10, 2], [8, 13, 8], [20, 13, 1], [22, 13, 1], [24, 13, 2], [26, 10, 2], [28, 8, 3]],
    ],
    pad: { colour: [0, 2, 4, 6], cut: 1100, attack: 0.05, release: 0.2, voices: 4, detune: 0.2, duck: 0.55 },
    keys: [
      { play: 'chord', on: { 3: 9, 6: 6, 11: 8, 19: 9, 22: 5, 24: 7, 30: 6 }, over: 32, sound: 'stab', long: 1.4, gain: 1 },
      { play: 'run', on: '5.36.35.5.36.353', steps: [0, 3, 1, 4, 2, 3, 5, 4], sound: 'pluck', long: 1, gain: 0.5 },
    ],
    bass: { sound: 'reese', lines: [[[0, 0, 3, 9], [6, 0, 2, 7], [9, 7, 1, 6], [11, 0, 4, 8], [16, 0, 2, 8], [19, 0, 2, 7], [22, 4, 3, 8], [27, 6, 2, 7], [30, 'a', 2, 7]], [[0, 0, 3, 9], [6, 0, 2, 7], [9, 7, 1, 6], [11, 0, 4, 8], [16, 0, 10, 9], [28, 4, 2, 7], [30, 'a', 2, 7]]] },
    lead: { sound: 'bite', echo: 3 },
    kit: 'break',
    beat: { form: 'ab', a: { k: '7.....4...6.....', h: '5.525.525.525.52', i: '....5.......5...' }, b: { k: '7.....4...6.....', h: '5.525.525.525.55', i: '....5..3.3..5...' } },
    drums: {
      form: 'abababacabababdf',
      a: { k: '9.8.......87....', s: '....9.......9...', g: '.......5.4.....3', h: '8.5.7.5.8.5.7.5.', r: '6...6...6...6...' },
      b: { k: '9.8.......8.....', s: '....9.....7...8.', g: '.......5.4..5...', h: '8.5.7.538.5.7.5.', r: '6...6...6...6...' },
      c: { k: '9.8...7...8..7..', s: '....9..7....9.7.', g: '.....3...4.4....', h: '8.5.7.5.8.5.....', o: '............6...', r: '6...6...6...6...' },
      d: { k: '9.8.......87....', s: '....9..6.6..9..6', g: '..3....4......4.', h: '8.5.7.5.8.5.7.5.', r: '6...6...6...6...' },
      f: { k: '9.....8.........', s: '....9..8..8.6789', g: '..4..4...4......', h: '8.5.7.5.8.......', l: '........7..7....' },
    },
  },
  l3: {
    code: 'L3', name: 'Deep water', style: 'liquid', about: 'Half-time and dreamy: big slow drums, harp-like runs, long voices.',
    tempo: 168, bars: 16, hold: 2, swing: 0, shift: 1,
    chords: { nightline: [5, 2, 6, 0, 5, 3, 6, 6], arcadia: [3, 0, 4, 5, 3, 1, 4, 4], saltwind: [0, 2, 4, 5, 3, 1, 4, 4], ember: [5, 2, 1, 0, 5, 3, 1, 1] },
    tune: [
      [[0, 9, 12], [12, 7, 4], [16, 5, 13]],
      [[0, 6, 8], [8, 9, 8], [16, 11, 11]],
      [[0, 10, 12], [12, 8, 4], [16, 6, 7], [24, 8, 8]],
      [[0, 7, 22]],
      [[4, 7, 4], [8, 9, 8], [16, 12, 14]],
      [[0, 10, 8], [8, 12, 4], [12, 10, 4], [16, 7, 13]],
      [[0, 8, 8], [8, 10, 4], [12, 13, 13], [28, 10, 4]],
      [[0, 8, 20]],
    ],
    pad: { colour: [0, 2, 4, 6, 8], cut: 1200, attack: 0.5, release: 0.6, voices: 4, detune: 0.18, duck: 0.25 },
    keys: [
      { play: 'run', on: '8.5.6.47.5.6.4.5', steps: [0, 2, 4, 5, 7, 5, 4, 2, 6], sound: 'harp', long: 3, gain: 1 },
      { play: 'chord', on: { 8: 6, 24: 5 }, over: 32, sound: 'piano', long: 8, gain: 0.7 },
    ],
    bass: { sound: 'deep', lines: [[[0, 0, 13, 9], [14, 0, 2, 5], [20, 4, 6, 7], [27, 0, 4, 7]], [[0, 0, 10, 9], [11, 7, 4, 6], [16, 0, 8, 8], [26, 4, 3, 6], [30, 'a', 2, 6]]] },
    lead: { sound: 'choir', echo: 8, harmony: 0.5 },
    kit: 'half',
    beat: { form: 'ab', a: { k: '7...............', p: '6.3.5.3.6.3.5.3.' }, b: { p: '6.3.5.3.6.3.5.35', i: '7...............' } },
    drums: {
      form: 'abcbabcdabcbabcf',
      a: { k: '9.....7.........', h: '6.4.5.4.6.435.4.', g: '..............3.' },
      b: { s: '9...............', k: '..........7.....', h: '6.4.5.4.6.4.5.43', g: '......3..2......' },
      c: { k: '9..7..........6.', h: '6.4.5.436.4.5.4.', o: '........4.......' },
      d: { s: '9.........5..6..', k: '......7.........', h: '6.4.5.4.6...5...', m: '......5.........', l: '...........6..7.' },
      f: { s: '9.....6...7.7.89', u: '..5.5...........', m: '....6..6........', l: '........7..7....' },
    },
  },
  s1: {
    code: 'S1', name: 'Chrome', style: 'synthwave', about: 'Classic night drive: pumping octave bass, huge snare, soaring lead.',
    tempo: 110, bars: 16, hold: 2, swing: 0, shift: 0,
    chords: { nightline: [0, 5, 2, 6, 3, 0, 5, 6], arcadia: [0, 3, 0, 4, 1, 5, 3, 4], saltwind: [5, 3, 0, 4, 3, 0, 5, 4], ember: [0, 5, 2, 1, 3, 0, 5, 1] },
    tune: [
      [[0, 7, 6], [6, 8, 2], [8, 9, 9], [18, 8, 2], [20, 7, 5], [26, 4, 5]],
      [[0, 5, 6], [6, 7, 2], [8, 9, 11], [20, 7, 4], [24, 5, 6]],
      [[0, 11, 6], [6, 9, 2], [8, 6, 9], [18, 9, 2], [20, 11, 4], [24, 13, 7]],
      [[0, 10, 10], [10, 8, 2], [12, 6, 4], [16, 8, 12]],
      [[2, 7, 2], [4, 10, 4], [8, 12, 8], [16, 10, 4], [20, 7, 9]],
      [[2, 7, 2], [4, 9, 4], [8, 11, 8], [16, 9, 4], [20, 7, 9]],
      [[2, 9, 2], [4, 12, 6], [10, 11, 2], [12, 9, 9], [22, 7, 2], [24, 9, 7]],
      [[0, 8, 4], [4, 10, 4], [8, 13, 13], [24, 10, 2], [26, 8, 2], [28, 6, 3]],
    ],
    pad: { colour: [0, 2, 4, 7], cut: 1300, attack: 0.06, release: 0.3, voices: 3, detune: 0.13, square: 0.3, duck: 0.5, chorus: true },
    keys: [
      { play: 'run', on: '8.6.7.6.8.6.7.65', steps: [0, 3, 5, 4, 3, 5, 6, 4], sound: 'pluck', long: 1.5, gain: 0.8 },
      { play: 'chord', on: { 0: 8, 6: 7, 12: 6, 22: 8, 24: 6 }, over: 32, sound: 'brass', long: 2.5, gain: 0.7 },
    ],
    bass: { sound: 'pulse', lines: [[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30].map((i) => [i, i % 8 === 6 ? 7 : 0, 1.6, i % 4 ? 7 : 9]).concat([[15, 0, 0.8, 5], [31, 'a', 0.9, 6]])] },
    lead: { sound: 'solo', echo: 6 },
    kit: 'gated',
    beat: { form: 'a', a: { k: '7.......6.......', h: '6.4.6.4.6.4.6.42', i: '....4.......4...' } },
    drums: {
      form: 'aaabaaacaaabaaaf',
      a: { k: '9.......9.......', s: '....9.......9...', h: '7.5.7.5.7.5.7.53', o: '......4.......4.' },
      b: { k: '9.......9.....7.', s: '....9.......9...', h: '7.5.7.5.7.5.7...', o: '..............7.' },
      c: { k: '9.......9.......', s: '....9.......9..6', h: '7.5.7.5.7.......', u: '........7.7.....', m: '...........7.7..', l: '..............8.' },
      f: { k: '9.......9.......', s: '....9.......8.89', h: '7.5.7.5.........', u: '......7.77......', m: '..........77....', l: '............88..' },
    },
  },
  s2: {
    code: 'S2', name: 'Slow drive', style: 'synthwave', about: 'Slow, wide and heavy: glass bells, deep drums, a hollow tune.',
    tempo: 84, bars: 12, hold: 1, swing: 0.06, shift: -2,
    chords: { nightline: [0, 2, 6, 3, 0, 2, 5, 3, 5, 6, 0, 0], arcadia: [0, 2, 4, 3, 0, 2, 5, 3, 3, 4, 0, 0], saltwind: [0, 4, 1, 3, 5, 2, 3, 3, 3, 4, 5, 5], ember: [0, 2, 1, 3, 0, 2, 5, 3, 5, 1, 0, 0] },
    tune: [
      [[2, 4, 2], [4, 7, 7], [12, 6, 2], [14, 4, 2]], [[0, 6, 11]], [[2, 6, 2], [4, 8, 7], [12, 10, 2], [14, 8, 2]], [[0, 7, 11]],
      [[2, 4, 2], [4, 7, 4], [8, 9, 4], [12, 11, 4]], [[0, 9, 7], [8, 6, 7]], [[2, 9, 2], [4, 12, 7], [12, 11, 2], [14, 9, 2]], [[0, 10, 6], [6, 7, 9]],
      [[0, 9, 3], [3, 9, 3], [6, 7, 2], [8, 5, 7]], [[0, 8, 3], [3, 8, 3], [6, 10, 2], [8, 13, 7]], [[0, 11, 14]], [[2, 9, 2], [4, 7, 9]],
    ],
    pad: { colour: [0, 2, 4, 8], cut: 1000, attack: 0.15, release: 0.5, voices: 4, detune: 0.16, duck: 0.35, chorus: true },
    keys: [
      { play: 'run', on: '8.56.57.6.56.574', steps: [0, 2, 4, 3, 5, 4, 7, 5, 6], sound: 'glass', long: 2, gain: 1 },
      { play: 'chord', on: { 0: 7, 11: 5 }, over: 16, sound: 'brass', long: 4, gain: 0.55 },
    ],
    bass: { sound: 'deep', lines: [[[0, 0, 5, 9], [6, 0, 2, 6], [8, 7, 1.5, 6], [10, 0, 4, 8], [14, 'a', 2, 6], [16, 0, 6, 9], [23, 4, 2, 6], [26, 0, 4, 8], [31, 'a', 1, 6]]] },
    lead: { sound: 'hollow', echo: 6 },
    kit: 'gated',
    beat: { form: 'a', a: { k: '7.........5.....', h: '6.4.6.436.4.6.4.', i: '....5.......5..2' } },
    drums: {
      form: 'abacabadabaf',
      a: { k: '9......5..8.....', s: '....9.......9...', h: '6.436.426.436.42' },
      b: { k: '9......5..8..6..', s: '....9.......9...', h: '6.436.426.436...', o: '..............5.', g: '..............2.' },
      c: { k: '9......5..8.....', s: '....9.......9..5', h: '6.436.426.4.....', u: '..........6.....', m: '.............6..', l: '..............7.' },
      d: { k: '9......5..8..6..', s: '....9.......9...', h: '6.436.426.436.4.', c: '............6...' },
      f: { k: '9......5..8.....', s: '....9.......9.79', h: '6.436...........', u: '.......66.......', m: '..........66....', l: '............7.7.' },
    },
  },
  s3: {
    code: 'S3', name: 'Arcade', style: 'synthwave', about: 'Bright disco bounce: steady kick, jumping bass, cheeky game-machine lead.',
    tempo: 124, bars: 16, hold: 1, swing: 0.12, shift: -1,
    chords: {
      nightline: [0, 3, 6, 2, 5, 3, 6, 6, 0, 3, 6, 2, 5, 6, 0, 0], arcadia: [5, 1, 4, 0, 3, 1, 4, 4, 5, 1, 4, 0, 3, 4, 0, 0],
      saltwind: [0, 5, 1, 4, 3, 1, 4, 4, 0, 5, 1, 4, 3, 4, 0, 0], ember: [0, 3, 1, 2, 5, 3, 1, 1, 0, 3, 1, 2, 5, 1, 0, 0],
    },
    tune: [
      [[0, 7, 2], [3, 7, 1], [6, 9, 2], [10, 7, 2], [12, 4, 2]], [[0, 5, 2], [3, 5, 1], [6, 7, 2], [10, 10, 4]], [[0, 8, 2], [3, 8, 1], [6, 10, 2], [10, 8, 2], [12, 6, 2]], [[0, 9, 3], [4, 6, 5]],
      [[0, 9, 2], [3, 9, 1], [6, 12, 2], [10, 9, 2], [12, 7, 2]], [[0, 10, 3], [4, 7, 2], [6, 5, 5]], [[0, 6, 2], [2, 8, 2], [4, 10, 2], [6, 13, 4], [12, 10, 2], [14, 8, 2]], [[0, 8, 4], [6, 6, 3]],
      [[0, 7, 2], [3, 7, 1], [6, 9, 2], [10, 11, 5]], [[0, 12, 2], [3, 12, 1], [6, 10, 2], [10, 7, 5]], [[0, 10, 2], [3, 10, 1], [6, 8, 2], [10, 6, 5]], [[0, 11, 6], [8, 9, 2], [10, 6, 4]],
      [[0, 12, 3], [3, 11, 1], [4, 9, 2], [8, 7, 2], [10, 9, 5]], [[0, 10, 3], [3, 8, 1], [4, 6, 2], [8, 8, 2], [10, 10, 2], [12, 13, 3]], [[0, 14, 8], [10, 11, 2], [12, 9, 2]], [[0, 7, 4], [6, 4, 2], [8, 7, 5]],
    ],
    pad: { colour: [0, 2, 4, 6], cut: 1500, attack: 0.03, release: 0.15, voices: 3, detune: 0.12, square: 0.4, duck: 0.65, chorus: true },
    keys: [
      { play: 'chord', on: { 2: 7, 5: 5, 8: 8, 11: 7, 14: 5 }, over: 16, sound: 'clav', long: 1, gain: 1 },
      { play: 'run', on: '..5.5..6..5.6.5.', steps: [3, 4, 5, 4, 6, 5, 7], sound: 'pluck', long: 0.8, gain: 0.55 },
    ],
    bass: { sound: 'funk', lines: [[[0, 0, 1.6, 9], [2, 7, 1, 7], [4, 0, 1.4, 7], [6, 7, 1, 8], [8, 0, 1.6, 8], [10, 7, 1, 7], [11, 4, 1, 5], [12, 6, 1, 7], [14, 7, 1, 8], [15, 'a', 1, 6], [16, 0, 1.6, 9], [18, 7, 1, 7], [20, 0, 1.4, 7], [22, 7, 1, 8], [24, 0, 1.6, 8], [26, 7, 1, 7], [28, 4, 1, 7], [29, 2, 1, 5], [30, 7, 1, 8], [31, 'a', 1, 6]]] },
    lead: { sound: 'chip', echo: 3 },
    kit: 'disco',
    beat: { form: 'a', a: { k: '7...6...7...6...', p: '5353535353535353', o: '..4...4...4...4.' } },
    drums: {
      form: 'aaabaaacaaabaaaf',
      a: { k: '9...9...9...9...', c: '....9.......9...', h: '5.3.5.3.5.3.5.33', o: '..8...8...8...8.', p: '4344434443444344' },
      b: { k: '9...9...9...9..6', c: '....9.......9.5.', h: '5.3.5.3.5.3.5.3.', o: '..8...8...8...8.', p: '4344434443444344', i: '.......5..5.....' },
      c: { k: '9...9...9...9...', c: '....9.......9.67', h: '5.3.5.3.5.......', o: '..8...8...8.....', u: '........6.6.....', m: '...........6....', l: '.............7..' },
      f: { k: '9...9...9.......', c: '....9.......9...', s: '........6.6.7789', h: '5.3.5...........', o: '..8...8.........' },
    },
  },
  t1: {
    code: 'T1', name: 'Skyline', style: 'trance', about: 'Big and uplifting: galloping bass, glittering runs, a wall of a lead.',
    tempo: 138, bars: 16, hold: 2, swing: 0, shift: -1,
    chords: { nightline: [5, 6, 0, 2, 5, 6, 3, 0], arcadia: [3, 4, 5, 0, 3, 4, 1, 0], saltwind: [3, 1, 5, 2, 3, 4, 1, 0], ember: [5, 1, 0, 2, 5, 1, 3, 0] },
    tune: [
      [[0, 9, 3], [3, 9, 3], [6, 12, 6], [12, 11, 4], [16, 9, 6], [22, 7, 2], [24, 9, 7]],
      [[0, 10, 3], [3, 10, 3], [6, 13, 6], [12, 10, 4], [16, 8, 11], [28, 8, 2], [30, 10, 2]],
      [[0, 11, 6], [6, 9, 2], [8, 7, 9], [18, 7, 2], [20, 9, 4], [24, 11, 8]],
      [[0, 13, 6], [6, 11, 2], [8, 9, 10], [20, 11, 4], [24, 9, 4], [28, 6, 4]],
      [[0, 9, 3], [3, 9, 3], [6, 12, 6], [12, 14, 4], [16, 12, 6], [22, 11, 2], [24, 9, 7]],
      [[0, 10, 3], [3, 10, 3], [6, 13, 6], [12, 15, 4], [16, 13, 11], [28, 10, 2], [30, 13, 2]],
      [[0, 14, 6], [6, 12, 2], [8, 10, 9], [18, 10, 2], [20, 12, 4], [24, 14, 8]],
      [[0, 11, 13], [14, 9, 2], [16, 7, 13]],
    ],
    pad: { colour: [0, 2, 4, 7], cut: 2000, attack: 0.04, release: 0.25, voices: 5, detune: 0.2, duck: 0.7 },
    keys: [{ play: 'run', on: '8465746584657465', steps: [0, 2, 4, 3, 5, 4, 6, 3, 5, 2, 4, 3, 6, 5, 4, 2], sound: 'pluck', long: 0.9, gain: 1 }],
    bass: { sound: 'offbeat', lines: [[2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23, 26, 27, 30, 31].map((i) => [i, i % 16 === 15 ? 7 : 0, i % 2 ? 0.8 : 1, i % 2 ? 6 : 9])] },
    lead: { sound: 'super', echo: 6, harmony: 0.45 },
    kit: 'trance',
    beat: { form: 'a', a: { k: '7...7...7...7...', h: '3.5.3.5.3.5.3.54' } },
    drums: {
      form: 'aaabaaacaaabaaaf',
      a: { k: '9...9...9...9...', c: '....8.......8...', h: '6.4.6.4.6.4.6.43', o: '..8...8...8...8.', r: '5...5...5...5...' },
      b: { k: '9...9...9...9.7.', c: '....8.......8...', h: '6.4.6.4.6.4.6.44', o: '..8...8...8...8.', r: '5...5...5...5...' },
      c: { k: '9...9...9...9...', c: '....8.......8...', s: '..........5.5678', h: '6.4.6.4.6.4.....', o: '..8...8...8.....', r: '5...5...5...5...' },
      f: { k: '9...9...9.......', c: '....8.......8...', s: '....4.4.55556789', h: '6.4.6.4.........', o: '..8...8.........' },
    },
  },
  t2: {
    code: 'T2', name: 'Slow sun', style: 'trance', about: 'Gentle and hypnotic: soft plucks and echoes over a deep groove.',
    tempo: 124, bars: 16, hold: 2, swing: 0.05, shift: 1,
    chords: { nightline: [0, 2, 3, 5, 0, 2, 6, 5], arcadia: [0, 2, 1, 3, 5, 0, 4, 3], saltwind: [5, 0, 1, 3, 2, 0, 4, 3], ember: [0, 2, 3, 5, 0, 2, 1, 5] },
    tune: [
      [[6, 7, 3], [12, 9, 3], [18, 11, 3], [24, 7, 5]], [[6, 6, 3], [12, 9, 3], [18, 11, 3], [24, 13, 5]], [[6, 12, 3], [12, 10, 3], [18, 7, 3], [24, 10, 7]], [[6, 9, 3], [12, 7, 3], [18, 5, 10]],
      [[2, 7, 2], [6, 9, 3], [12, 11, 3], [18, 14, 4], [24, 11, 4], [28, 9, 3]], [[2, 9, 2], [6, 11, 3], [12, 13, 3], [18, 11, 4], [24, 9, 7]],
      [[2, 8, 2], [6, 10, 3], [12, 13, 3], [18, 15, 4], [24, 13, 4], [28, 10, 3]], [[0, 12, 8], [10, 9, 2], [12, 7, 3], [18, 9, 11]],
    ],
    pad: { colour: [0, 2, 4, 6, 8], cut: 1700, attack: 0.25, release: 0.5, voices: 4, detune: 0.15, duck: 0.45 },
    keys: [
      { play: 'run', on: '7.57.57.57.57.65', steps: [0, 3, 2, 4, 5, 3, 4, 2, 6], sound: 'soft', long: 1.4, gain: 1 },
      { play: 'chord', on: { 3: 6, 14: 5, 19: 6 }, over: 32, sound: 'piano', long: 3, gain: 0.6 },
    ],
    bass: { sound: 'warm', lines: [[[2, 0, 2, 9], [6, 0, 1.5, 6], [7, 0, 2.4, 8], [11, 4, 1, 6], [14, 0, 2, 8], [18, 0, 2, 9], [22, 0, 1.5, 6], [23, 7, 1.4, 7], [26, 4, 2, 7], [30, 'a', 2, 7]]] },
    lead: { sound: 'drop', echo: 3 },
    kit: 'disco',
    beat: { form: 'a', a: { k: '7...7...7...7...', p: '3.5.3.5.3.5.3.54' } },
    drums: {
      form: 'aaabaaacaaabaaaf',
      a: { k: '9...9...9...9...', c: '....7.......7...', h: '4353435343534353', o: '..6...6...6...6.', i: '...5......5.....' },
      b: { k: '9...9...9...9...', c: '....7.......7..4', h: '4353435343534353', o: '..6...6...6...6.', i: '...5..4...5..5..' },
      c: { k: '9...9...9...9..5', c: '....7.......7...', h: '435343534353....', o: '..6...6...6.....', i: '...5......5.....', m: '............5.5.', l: '...............6' },
      f: { k: '9...9...9.......', c: '....7.......7...', h: '43534353........', o: '..6...6.........', i: '...5..5..5..5.5.', m: '........5..5....', l: '..............66' },
    },
  },
  t3: {
    code: 'T3', name: 'Acid run', style: 'trance', about: 'Fast and driving: rolling bass, a squelching acid line, stuttered hooks.',
    tempo: 142, bars: 16, hold: 2, swing: 0, shift: -4,
    chords: { nightline: [0, 0, 5, 6, 0, 0, 3, 6], arcadia: [0, 0, 3, 4, 5, 5, 1, 4], saltwind: [5, 5, 3, 4, 0, 0, 3, 4], ember: [0, 0, 1, 6, 0, 0, 5, 1] },
    tune: [
      [[0, 7, 1], [2, 7, 1], [3, 7, 1], [6, 7, 1], [8, 9, 1], [10, 9, 1], [11, 9, 1], [14, 7, 2], [16, 11, 8], [26, 9, 2], [28, 7, 3]],
      [[0, 7, 1], [2, 7, 1], [3, 7, 1], [6, 7, 1], [8, 4, 1], [10, 4, 1], [11, 4, 1], [14, 6, 2], [16, 7, 11]],
      [[0, 9, 1], [2, 9, 1], [3, 9, 1], [6, 9, 1], [8, 12, 1], [10, 12, 1], [11, 12, 1], [14, 9, 2], [16, 7, 8], [26, 5, 2], [28, 7, 3]],
      [[0, 8, 1], [2, 8, 1], [3, 8, 1], [6, 8, 1], [8, 10, 1], [10, 10, 1], [11, 10, 1], [14, 8, 2], [16, 6, 6], [24, 8, 3], [28, 10, 3]],
      [[0, 11, 1], [2, 11, 1], [3, 11, 1], [6, 11, 1], [8, 14, 1], [10, 14, 1], [11, 14, 1], [14, 11, 2], [16, 9, 8], [26, 7, 2], [28, 9, 3]],
      [[0, 11, 1], [2, 11, 1], [3, 11, 1], [6, 11, 1], [8, 9, 1], [10, 9, 1], [11, 9, 1], [14, 8, 2], [16, 7, 13]],
      [[0, 10, 1], [2, 10, 1], [3, 10, 1], [6, 10, 1], [8, 12, 1], [10, 12, 1], [11, 12, 1], [14, 14, 2], [16, 12, 8], [26, 10, 2], [28, 7, 3]],
      [[0, 10, 2], [3, 10, 2], [6, 13, 2], [9, 13, 2], [12, 15, 2], [14, 13, 2], [16, 10, 1], [18, 10, 1], [20, 10, 1], [22, 10, 1], [24, 13, 1], [26, 13, 1], [28, 13, 1], [30, 15, 1]],
    ],
    pad: { colour: [0, 4, 7, 2], cut: 1400, attack: 0.02, release: 0.12, voices: 5, detune: 0.18, duck: 0.6, gate: '9.89.8.99.89.898' },
    keys: [{ play: 'acid', on: '95.8.49.79.5.849', steps: [0, 7, 0, 0, 10, 0, 7, 0, 3, 0, 12, 0, 7, 0, 5, 0], slide: '..1...1...1....1', gain: 1 }],
    bass: { sound: 'offbeat', lines: [Array.from({ length: 32 }, (_, i) => [i, 0, 0.75, [0, 7, 9, 7][i % 4]]).filter((n) => n[3])] },
    lead: { sound: 'laser', echo: 3 },
    kit: 'trance',
    beat: { form: 'a', a: { k: '7...7...7...7...', h: '.35..35..35..354' } },
    drums: {
      form: 'aaabaaacaaabaaaf',
      a: { k: '9...9...9...9...', c: '....7.......7...', h: '5636563656365636', o: '..8...8...8...8.' },
      b: { k: '9...9...9...9...', c: '....7.......7..5', h: '5636563656365636', o: '..8...8...8...8.', i: '..5..5..5..5..5.' },
      c: { k: '9...9...9...9..7', c: '....7.......7...', s: '........4.5.6.78', h: '56365636563.....', o: '..8...8...8.....' },
      f: { k: '9...9...9...9.9.', c: '....7.......7...', s: '4.4.5.5.55667789', h: '56365636........', o: '..8...8.........' },
    },
  },
};

// Names from before there were several pieces in each style.
const OLD = { liquid: 'l1', synthwave: 's1', trance: 't1' };
const piece = (id) => STYLES[id] ?? STYLES[OLD[id]];

const TAU = Math.PI * 2;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const stereo = (n) => [new Float32Array(n), new Float32Array(n)];

// Small deterministic noise, so a piece always comes out the same.
function noise(seed) {
  let x = seed * 2654435761 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x | 0) / 2147483648;
  };
}

// ---- Harmony ----------------------------------------------------------------

/** A piece in a world: its clock, its chords laid out for the hands, and its tune fitted to them. */
export function score(id, world) {
  const p = piece(id);
  const w = WORLDS[world] ?? WORLDS.arcadia;
  const step = (60 / p.tempo / 4) * RATE;
  const steps = p.bars * 16;
  const size = Math.round(step * steps);
  const root = w.root + p.shift;
  const pitch = (degree) => root + w.scale[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
  const chords = p.chords[world] ?? p.chords.arcadia;
  const long = p.hold * 16;
  const chordAt = (i) => chords[Math.floor((((i % steps) + steps) % steps) / long) % chords.length];
  const at = (i) => Math.round((i + (i % 2 === 1 ? p.swing : 0)) * step);

  const tune = [];
  p.tune.forEach((cell, c) => {
    const d = chords[c % chords.length];
    for (const [i, degree, n] of cell) {
      const strong = i % 4 === 0 || n >= 4;
      const before = tune.at(-1)?.degree ?? degree;
      let best = degree;
      if (strong && !fits(degree)) best = [degree - 1, degree + 1, degree - 2, degree + 2].filter(fits).sort((a, b) => Math.abs(a - degree) - Math.abs(b - degree) || Math.abs(a - before) - Math.abs(b - before))[0];
      tune.push({ i: c * long + i, degree: best, note: pitch(best), n, strong, chord: c });
      function fits(x) {
        const up = (((x - d) % 7) + 7) % 7;
        // Sevenths may sit over a chord as colour, but not where they would rub.
        return up === 0 || up === 2 || up === 4 || (up === 6 && (pitch(d + 7) - pitch(d + 6) === 2 || p.style === 'liquid'));
      }
    }
  });

  // Each chord is laid out near the last, so the voices move by small steps.
  let last = null;
  const lay = (c) => {
    const d = chords[c];
    const strong = tune.filter((t) => t.chord === c && t.strong).map((t) => t.note);
    const notes = p.pad.colour.map((up) => ({ up, note: pitch(d + up) })).filter(({ up, note }) => {
      if (up !== 6 && up !== 8) return true;
      if (up === 8 && note - pitch(d + 7) === 1) return false; // a ninth only a semitone up would grate
      return !strong.some((m) => [1, 11].includes((((m - note) % 12) + 12) % 12));
    }).map((x) => x.note);
    let options = [[]];
    for (const n of notes) {
      const places = [];
      for (let q = ((n % 12) + 12) % 12; q < 76; q += 12) if (q >= 52) places.push(q);
      options = options.flatMap((o) => places.filter((q) => !o.includes(q)).map((q) => [...o, q]));
    }
    let best = null;
    let least = Infinity;
    for (const o of options) {
      o.sort((a, b) => a - b);
      let cost = 0;
      for (let j = 0; j < o.length; j++) {
        cost += Math.abs(o[j] - (last?.[Math.min(j, last.length - 1)] ?? 57 + j * 4)) + Math.abs(o[j] - 64) * 0.12;
        if (j) cost += o[j] - o[j - 1] === 1 ? 30 : o[j] - o[j - 1] === 2 ? 3 : o[j] - o[j - 1] > 9 ? 6 : 0;
      }
      if (cost < least) [best, least] = [o, cost];
    }
    return (last = best);
  };
  chords.forEach((_, c) => lay(c)); // once round, so the end leads back to the start
  const voiced = chords.map((_, c) => lay(c));
  const chordNo = (i) => Math.floor(i / long) % chords.length;
  const triad = (i) => [0, 2, 4].map((up) => {
    let n = pitch(chordAt(i) + up);
    while (n > 69) n -= 12;
    while (n < 58) n += 12;
    return n;
  }).sort((a, b) => a - b);
  /** The notes of a chord as an endless ladder, for runs. */
  const ladder = (i, k) => triad(i)[k % 3] + 12 * Math.floor(k / 3);
  const kicks = [];
  p.drums.form.split('').forEach((name, b) => [...(p.drums[name].k ?? '')].forEach((c, k) => c !== '.' && kicks.push(b * 16 + k)));
  return { ...p, w, world, step, steps, size, long, at, pitch, chordAt, chordNo, voiced, ladder, tune, kicks };
}

// ---- Sound ------------------------------------------------------------------

let [TL, TR] = stereo(RATE * 12);

/**
 * Adds one note to a stereo pair, wrapping round the end of the loop.
 * voices: detuned saws. square: mix towards a pulse of that width. cut: filter in Hz,
 * opened by env over fall seconds. sweep: slow filter movement by place in the loop.
 */
function voice([L, R], from, long, note, o) {
  const {
    gain = 0.3, voices = 1, detune = 0.1, wide = 0.7, square = 0, width = 0.5, tri = 0,
    attack = 0.004, decay = 0.4, sustain = 0.8, release = 0.05, cut = 2000, env = 0, fall = 0.15,
    res = 0.2, poles = 2, drive = 0, sub = 0, vibrato = 0, glide = 0, before = note, sweep = null, track = 0.35, seed = 0,
  } = o;
  const size = L.length;
  long = Math.round(long);
  const total = Math.round(long + release * 5.5 * RATE);
  if (total > TL.length) [TL, TR] = stereo(total);
  const mono = voices === 1 || !wide;
  TL.fill(0, 0, total);
  if (!mono) TR.fill(0, 0, total);
  const f = hz(note) / RATE;
  const scale = gain / Math.sqrt(voices);
  for (let v = 0; v < voices; v++) {
    const x = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1;
    const base = f * 2 ** ((x * detune) / 12);
    const [gl, gr] = mono ? [1, 0] : [Math.sqrt(0.5 - x * wide * 0.5) * 1.3, Math.sqrt(0.5 + x * wide * 0.5) * 1.3];
    let p = (v * 0.618034 + note * 0.137 + seed * 0.293) % 1;
    let dt = base;
    let low = 0;
    for (let i = 0; i < total; i++) {
      if ((i & 31) === 0) {
        const t = i / RATE;
        dt = base;
        if (glide && before !== note) dt *= 2 ** (((before - note) * Math.exp(-t / glide)) / 12);
        if (vibrato && t > 0.18) dt *= 1 + vibrato * Math.min(1, (t - 0.18) / 0.3) * Math.sin(TAU * 5.3 * t);
      }
      p += dt;
      if (p >= 1) p -= 1;
      // A sawtooth with its corner rounded off, which keeps high notes clean.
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
  const key = 2 ** (((note - 60) / 12) * track);
  let [a1, a2, b1, b2, d1, d2, e1, e2] = [0, 0, 0, 0, 0, 0, 0, 0];
  let [g, c1, c2, amp, phase] = [0, 0, 0, 0, 0];
  const up = Math.exp(-1 / (release * RATE));
  let tail = 1;
  const warm = 1 + drive * 4;
  for (let i = 0; i < total; i++) {
    if ((i & 15) === 0) {
      const t = i / RATE;
      let c = (cut + env * Math.exp(-t / fall)) * key;
      if (sweep) c *= sweep((from + i) % size);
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
    if (poles === 4) {
      v3 = l - d2;
      v1 = c1 * d1 + c2 * v3;
      v2 = d2 + g * v1;
      d1 = 2 * v1 - d1;
      d2 = 2 * v2 - d2;
      l = v2;
    }
    let r = l;
    if (!mono) {
      r = TR[i];
      v3 = r - b2;
      v1 = c1 * b1 + c2 * v3;
      v2 = b2 + g * v1;
      b1 = 2 * v1 - b1;
      b2 = 2 * v2 - b2;
      r = v2;
      if (poles === 4) {
        v3 = r - e2;
        v1 = c1 * e1 + c2 * v3;
        v2 = e2 + g * v1;
        e1 = 2 * v1 - e1;
        e2 = 2 * v2 - e2;
        r = v2;
      }
    }
    if (drive) {
      l = Math.tanh(l * warm) / Math.sqrt(warm);
      r = mono ? l : Math.tanh(r * warm) / Math.sqrt(warm);
    }
    if (sub) {
      phase += f;
      const x = Math.sin(TAU * phase) * sub;
      l += x;
      r += x;
    }
    const n = (from + i) % size;
    L[n] += l * e;
    R[n] += r * e;
  }
}

// Sines read from a table, as the struck sounds need so many.
const WAVE = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((TAU * i) / 4096));
function sine(turns) {
  const x = (turns - Math.floor(turns)) * 4096;
  const k = x | 0;
  return WAVE[k] + (WAVE[k + 1] - WAVE[k]) * (x - k);
}

/** Struck tones, one sine bending another: electric piano, glass, harp and bells. */
function strike([L, R], from, note, { gain, ratio = 1, index = 1.2, bite = 0.12, decay = 0.6, pan = 0, tine = 0, long = Infinity }) {
  const f = hz(note) / RATE;
  index /= TAU;
  decay *= 2 ** ((60 - note) / 40);
  const total = Math.round(Math.min(decay * 5 * RATE, long + 0.4 * RATE));
  const size = L.length;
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
    const n = (from + i) % size;
    L[n] += x * gl;
    R[n] += x * gr;
  }
}

/** Standard two-pole filters, run a little before the loop so the seam is clean. */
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
  for (let i = n > 9000 ? -8000 : 0; i < n; i++) {
    const x = c[i < 0 ? i + n : i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    if (i >= 0) c[i] = y;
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
  const start = -Math.min(size, d * 8);
  let [sl, sr, hl, hr] = [0, 0, 0, 0];
  for (let i = start, k = 0; i < size; i++, k = k + 1 === d ? 0 : k + 1) {
    const n = i < 0 ? i + size : i;
    sl += (dl[k] - sl) * 0.5;
    sr += (dr[k] - sr) * 0.5;
    hl += (sl - hl) * 0.05;
    hr += (sr - hr) * 0.05;
    const [a, b] = [sl - hl, sr - hr];
    dl[k] = ol[n] * 0.8 + or[n] * 0.2 + b * feedback;
    dr[k] = or[n] * 0.25 + a * feedback;
    if (i >= 0) {
      L[n] += a * amount;
      R[n] += b * amount;
    }
  }
}

/** A hall: eight delays feeding each other. time: how long it rings, in seconds. */
function hall([L, R], time, wet, { early = 0.018, damp = 0.35, low = 0.02 } = {}) {
  const size = L.length;
  const sizes = [1031, 1327, 1523, 1789, 2053, 2311, 2617, 2917];
  const lines = sizes.map((n) => new Float32Array(n));
  const at = new Int32Array(8);
  const back = sizes.map((n) => 10 ** ((-3 * n) / (time * RATE)));
  const dull = new Float32Array(8);
  const [al, ar] = stereo(211);
  const [bl, br] = stereo(343);
  let [ka, kb] = [0, 0];
  const pre = Math.round(early * RATE);
  const [ol, or] = [L.slice(), R.slice()];
  let [cl, cr] = [0, 0];
  const y = new Float32Array(8);
  for (let i = -Math.min(size, Math.round(time * RATE)); i < size; i++) {
    const n = (i - pre + size * 2) % size;
    // Little bass goes in, so the hall stays clear.
    cl += (ol[n] - cl) * low;
    cr += (or[n] - cr) * low;
    let a = ol[n] - cl;
    let b = or[n] - cr;
    // Smeared first, so no single echo stands out.
    let u = al[ka];
    let v = ar[ka];
    al[ka] = a + u * 0.6;
    ar[ka] = b + v * 0.6;
    a = u - al[ka] * 0.6;
    b = v - ar[ka] * 0.6;
    if (++ka === 211) ka = 0;
    u = bl[kb];
    v = br[kb];
    bl[kb] = a + u * 0.6;
    br[kb] = b + v * 0.6;
    a = u - bl[kb] * 0.6;
    b = v - br[kb] * 0.6;
    if (++kb === 343) kb = 0;
    let sum = 0;
    for (let j = 0; j < 8; j++) {
      dull[j] += (lines[j][at[j]] - dull[j]) * (1 - damp);
      sum += y[j] = dull[j] * back[j];
    }
    sum *= 0.25;
    for (let j = 0; j < 8; j++) {
      lines[j][at[j]] = y[j] - sum + (j & 1 ? b : a);
      if (++at[j] === sizes[j]) at[j] = 0;
    }
    if (i >= 0) {
      L[i] += (y[0] - y[2] + y[4] - y[6]) * wet * 0.5;
      R[i] += (y[1] - y[3] + y[5] - y[7]) * wet * 0.5;
    }
  }
}

/** Two slowly moving copies, for the wide sound of old synthesizers. */
function chorus([L, R]) {
  const size = L.length;
  const turns = Math.round((size / RATE) * 0.6);
  [L, R].forEach((c, side) => {
    const old = c.slice();
    for (let i = 0; i < size; i++) {
      const d = 260 + 95 * Math.sin((TAU * turns * i) / size + side * Math.PI);
      const k = Math.floor(d);
      const u = d - k;
      const a = old[(i - k + size) % size];
      c[i] = 0.75 * old[i] + 0.6 * (a + (old[(i - k - 1 + size) % size] - a) * u);
    }
  });
}

/** Spreads a stereo pair wider, leaving the middle alone. */
function widen([L, R], by) {
  for (let i = 0; i < L.length; i++) {
    const side = ((L[i] - R[i]) / 2) * (by - 1);
    L[i] += side;
    R[i] -= side;
  }
}

/** Dips the sound at every kick, which gives dance music its breathing. */
function duck(channels, s, depth, long) {
  if (!depth) return;
  const e = new Float32Array(s.size).fill(1);
  const total = long * RATE;
  for (const k of s.kicks) {
    const from = s.at(k);
    for (let i = -50; i < total; i++) {
      const u = i / total;
      const n = (from + i + s.size) % s.size;
      e[n] = Math.min(e[n], i < 0 ? 1 - depth * (1 + i / 50) : 1 - depth * (1 - u) * (1 - u * u));
    }
  }
  for (const c of channels) for (let i = 0; i < s.size; i++) c[i] *= e[i];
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

function level(channels, to) {
  const k = 10 ** ((to - loudness(channels)) / 20);
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k;
  return channels;
}

// ---- The drum kit -----------------------------------------------------------

const KITS = {
  break: { kick: [210, 54, 0.085, 1.9], snare: [205, 0.075, 0.09], hat: 0.022 },
  half: { kick: [170, 46, 0.17, 1.8], snare: [178, 0.13, 0.2], hat: 0.03 },
  gated: { kick: [165, 50, 0.13, 1.8], snare: [182, 0.1, 0.12], hat: 0.028, gate: 0.24 },
  disco: { kick: [190, 51, 0.11, 1.9], snare: [200, 0.08, 0.1], hat: 0.026, top: 1.7 },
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
    k: [[kick], 1, 0], s: [[snare], 0.72, 0.03], g: [[ghost], 0.75, 0.08], c: [w.soft || name === 'half' ? [clap] : [make(0.5, (t, i) => clap[i] * 0.9 + 0.35 * snare[i])], 0.8 * Math.sqrt(top), -0.06],
    h: [hats, 0.34 * top, 0.3], o: [[open], 0.42 * top, -0.25], r: [[ride], 0.3 * top, -0.4], p: [shakers, 0.4 * top, -0.35], i: [[rim], 0.36, 0.35],
    u: [[tom(196)], 0.6, 0.45], m: [[tom(146)], 0.65, 0], l: [[tom(104)], 0.75, -0.45], x: [[crash], 0.36, 0.1],
  };
}

/** Plays a pattern, never quite the same twice. Returns [everything else, kick]. */
function drum(s, part, seed) {
  const rnd = noise(seed);
  const sounds = (s.sounds ??= kit(s.kit, s.w));
  const rest = stereo(s.size);
  const low = new Float32Array(s.size);
  const play = (key, i, hard, late = 0) => {
    const [list, loud, pan] = sounds[key];
    const c = list[Math.floor(Math.abs(rnd()) * list.length) % list.length];
    const from = s.at(i) + Math.round(late * RATE) + s.size;
    const v = loud * (hard / 9) ** 1.5 * (key === 'k' ? 1 : 1 + rnd() * 0.13);
    if (key === 'k') {
      for (let j = 0; j < c.length; j++) low[(from + j) % s.size] += c[j] * v;
      return;
    }
    const [gl, gr] = [v * Math.min(1, 1 - pan), v * Math.min(1, 1 + pan)];
    for (let j = 0; j < c.length; j++) {
      const n = (from + j) % s.size;
      rest[0][n] += c[j] * gl;
      rest[1][n] += c[j] * gr;
    }
  };
  for (let b = 0; b < s.bars; b++) {
    const bar = part[part.form[b % part.form.length]];
    for (const [key, line] of Object.entries(bar)) {
      [...line].forEach((c, i) => {
        if (c === '.') return;
        // Backbeats stay put; the small sounds lean a little either way.
        const loose = 'ksc'.includes(key) ? 0 : key === 'g' ? 0.004 + rnd() * 0.003 : rnd() * 0.0025;
        play(key, b * 16 + i, +c, loose);
      });
    }
  }
  if (part === s.drums) for (let b = 0; b < s.bars; b += 8) play('x', b * 16, b ? 6 : 9);
  return [rest, low];
}

// ---- The layers -------------------------------------------------------------

/** Filters open and close slowly across the loop, so held sounds stay alive. */
const drift = (s, depth, turns = 1) => (n) => 1 + depth * Math.sin((TAU * turns * n) / s.size - Math.PI / 2);

/** One note on one of the keyboard sounds. */
function key(s, out, sound, from, long, note, hard, pan, seed) {
  const { w } = s;
  sound = w.swap?.[sound] ?? sound;
  const v = (hard / 9) ** 1.3;
  const b = w.bright * (0.55 + 0.45 * v);
  const saw = (o) => voice(out, from, long, note, { seed, sweep: s.sweep, ...o, gain: o.gain * v });
  const hit = (o) => strike(out, from, note, { pan, long: long + 0.12 * RATE, ...o, gain: o.gain * v });
  if (sound === 'piano') hit({ gain: 0.3, ratio: 1, index: (w.soft ? 1 : 1.5) * b, bite: 0.22, decay: 0.85, tine: w.bells ? 0.35 : 0.16 });
  else if (sound === 'harp') {
    hit({ gain: 0.32, ratio: 2, index: 0.9 * b, bite: 0.07, decay: 0.5, long: Infinity, tine: 0.1 });
    saw({ gain: 0.12, voices: 2, detune: 0.08, cut: 500, env: 3500 * b, fall: 0.05, sustain: 0.1, decay: 0.12, release: 0.1 });
  } else if (sound === 'glass') hit({ gain: 0.3, ratio: 3, index: 1.1 * b, bite: 0.12, decay: 0.45, long: Infinity, tine: 0.08 });
  else if (sound === 'stab') saw({ gain: 0.26, voices: 4, detune: 0.22, wide: 0.9, cut: 700 * b, env: 4200 * b, fall: 0.09, sustain: 0.5, decay: 0.1, release: 0.05, res: 0.35 });
  else if (sound === 'brass') saw({ gain: 0.24, voices: 3, detune: 0.14, square: 0.25, cut: 700 * b, env: 2600 * b, fall: 0.28, attack: 0.018, sustain: 0.6, decay: 0.3, release: 0.1 });
  else if (sound === 'clav') saw({ gain: 0.32, voices: 1, square: 1, width: 0.22, cut: 600 * b, env: 4600 * b, fall: 0.05, sustain: 0.25, decay: 0.09, release: 0.03, res: 0.45 });
  else if (sound === 'soft') saw({ gain: 0.3, voices: 2, detune: 0.09, cut: 500 * b, env: 3800 * b, fall: 0.08, sustain: 0.2, decay: 0.12, release: 0.09, res: 0.3 });
  else saw({ gain: 0.28, voices: 3, detune: 0.13, wide: 0.9, square: w.soft ? 0 : 0.3, cut: 480 * b, env: 5000 * b, fall: 0.075, sustain: 0.25, decay: 0.12, release: 0.07, res: 0.3 });
  // Glass over everything by the sea.
  if (w.bells && sound !== 'glass') strike(out, from, note + 12, { gain: 0.1 * v, ratio: 3.5, index: 0.8, bite: 0.09, decay: 0.35, pan: -pan });
  if (w.bells && sound === 'glass') strike(out, from, note + 12, { gain: 0.09 * v, ratio: 1.41, index: 1, bite: 0.2, decay: 0.7, pan: -pan });
}

const BASS = {
  warm: { cut: 330, env: 700, fall: 0.13, voices: 2, detune: 0.14, sustain: 0.75, drive: 0.35, sub: 0.85, release: 0.035 },
  reese: { cut: 750, env: 900, fall: 0.2, voices: 3, detune: 0.42, sustain: 0.9, drive: 0.7, sub: 0.8, release: 0.03, res: 0.3 },
  deep: { cut: 380, env: 420, fall: 0.35, voices: 2, detune: 0.16, sustain: 0.85, drive: 0.5, sub: 1, release: 0.06 },
  pulse: { cut: 420, env: 1900, fall: 0.085, voices: 2, detune: 0.1, sustain: 0.55, decay: 0.12, drive: 0.35, sub: 0.55, release: 0.02, res: 0.4, square: 0.3 },
  funk: { cut: 380, env: 2400, fall: 0.06, voices: 1, sustain: 0.6, decay: 0.12, drive: 0.4, sub: 0.6, release: 0.018, res: 0.45, square: 0.6 },
  offbeat: { cut: 400, env: 2000, fall: 0.055, voices: 2, detune: 0.09, sustain: 0.7, decay: 0.1, drive: 0.5, sub: 0.7, release: 0.015, res: 0.35 },
};

const LEAD = {
  sing: { voices: 2, detune: 0.07, square: 0.55, tri: 0.25, cut: 1500, env: 1700, fall: 0.35, attack: 0.018, sustain: 0.8, release: 0.09, vibrato: 0.007, glide: 0.028, wide: 0.5 },
  bite: { voices: 4, detune: 0.16, square: 0.35, cut: 1700, env: 5200, fall: 0.12, sustain: 0.65, decay: 0.15, release: 0.05, res: 0.35, drive: 0.15 },
  choir: { voices: 6, detune: 0.17, cut: 2400, env: 700, fall: 0.6, attack: 0.07, sustain: 0.95, release: 0.2, vibrato: 0.004, wide: 1 },
  solo: { voices: 3, detune: 0.1, square: 0.3, cut: 2100, env: 2800, fall: 0.4, attack: 0.01, sustain: 0.85, release: 0.1, vibrato: 0.008, glide: 0.035, wide: 0.7, drive: 0.12 },
  hollow: { voices: 2, detune: 0.09, square: 1, width: 0.5, tri: 0.2, cut: 1700, env: 1500, fall: 0.4, attack: 0.015, sustain: 0.8, release: 0.14, vibrato: 0.007, glide: 0.04 },
  chip: { voices: 2, detune: 0.05, square: 1, width: 0.25, cut: 4200, env: 2500, fall: 0.12, attack: 0.002, sustain: 0.75, decay: 0.12, release: 0.03, vibrato: 0.007, wide: 0.5 },
  super: { voices: 7, detune: 0.24, cut: 3800, env: 3600, fall: 0.25, attack: 0.006, sustain: 0.9, release: 0.1, wide: 1 },
  drop: { voices: 3, detune: 0.12, tri: 0.1, cut: 1000, env: 5600, fall: 0.16, attack: 0.003, sustain: 0.35, decay: 0.3, release: 0.18, res: 0.3, wide: 0.7 },
  laser: { voices: 5, detune: 0.2, square: 0.4, cut: 2300, env: 5200, fall: 0.13, sustain: 0.8, release: 0.045, res: 0.4, drive: 0.25, wide: 0.9 },
};

const MAKE = {
  pad(s, out) {
    const { w, pad } = s;
    const { colour, duck: depth, chorus: wide, gate, cut, ...sound } = pad;
    s.voiced.forEach((notes, c) => {
      const o = { gain: 0.2, wide: 0.9, sustain: 1, ...sound, cut: cut * w.bright, env: cut * 0.5, fall: 0.8, sweep: drift(s, 0.35, 2) };
      for (const [j, note] of notes.entries()) voice(out, s.at(c * s.long), s.long * s.step, note, { ...o, seed: j });
      // The lava world hums on its key note underneath.
      if (w.growl) voice(out, s.at(c * s.long), s.long * s.step, s.pitch(0) - 12, { gain: 0.16, voices: 3, detune: 0.25, cut: 420, attack: 0.1, release: 0.3, drive: 0.6 });
    });
    if (w.air) {
      const rnd = noise(5);
      const sea = stereo(s.size);
      sea.forEach((c, side) => {
        for (let i = 0; i < s.size; i++) c[i] = rnd() * (0.55 - 0.45 * Math.cos((TAU * (side + 2) * i) / s.size)) * w.air * 2;
        filter(filter(c, 'band', 1700, { q: 0.5 }), 'low', 5000);
        for (let i = 0; i < s.size; i++) out[side][i] += c[i];
      });
    }
    if (gate) {
      // Chopped into a rhythm.
      const e = new Float32Array(s.size);
      let y = 0;
      for (let i = 0; i < s.size; i++) {
        const c = gate[Math.floor(i / s.step) % 16];
        y += ((c === '.' ? 0.12 : +c / 9) - y) * 0.006;
        e[i] = y;
      }
      for (const c of out) for (let i = 0; i < s.size; i++) c[i] *= e[i];
    }
    if (wide) chorus(out);
    each(out, 'high', 210);
    each(out, 'highshelf', 1800, { db: 6 });
    hall(out, 2.2 * w.space ** 0.5, 0.35 * w.space);
    widen(out, 1.5);
    duck(out, s, depth, s.step / RATE * 3.4);
    return out;
  },

  /** Light drums, for when the player is still slow. */
  beat(s) {
    const [[l, r], low] = drum(s, s.beat, 11);
    for (let i = 0; i < s.size; i++) l[i] = (l[i] + r[i]) * 0.62 + low[i] * 0.8;
    press([l], 1.3);
    return [l];
  },

  bass(s, out) {
    const { w } = s;
    const o = BASS[s.bass.sound];
    const low = (degree) => {
      let n = s.pitch(degree);
      while (n > 43) n -= 12;
      while (n < 32) n += 12;
      return n;
    };
    let before = null;
    for (let i = 0, cell = 0; i < s.steps; i += 32, cell++) {
      const { lines } = s.bass;
      for (const [k, up, long, hard] of lines[cell % lines.length]) {
        const base = low(s.chordAt(i + k));
        let note = base;
        if (up === 'a') {
          // Step into the next chord from just below, or above if already there.
          const next = s.chordAt(i + k + 2);
          note = low(next) + (s.pitch(next - 1) - s.pitch(next));
        } else if (up) note = base + s.pitch(s.chordAt(i + k) + up) - s.pitch(s.chordAt(i + k));
        const v = (hard / 9) ** 1.2;
        voice(out, s.at(i + k), long * s.step * 0.94, note, {
          ...o, wide: 0, track: 0.2, gain: 0.5 * v, cut: o.cut * w.bright * (w.growl ? 1.5 : 1), env: o.env * w.bright * v, detune: (o.detune ?? 0) * (w.growl ? 1.6 : 1),
          drive: o.drive + w.drive * 0.6, glide: s.bass.sound === 'reese' || s.bass.sound === 'deep' ? 0.03 : 0, before: before ?? note, sweep: s.bass.sound === 'reese' ? drift(s, 0.45, s.bars / 2) : drift(s, 0.15, 2),
        });
        before = note;
      }
    }
    const [c] = out;
    // A phone cannot play the lowest notes, so the overtones above them carry the line.
    const over = filter(filter(c.slice(), 'high', 90), 'low', 1400);
    press([over], 3.2 + w.drive * 2);
    filter(filter(over, 'high', 140), 'low', 2600);
    for (let i = 0; i < s.size; i++) c[i] = c[i] * 0.85 + over[i] * 0.3;
    press([c], 1.25);
    duck([c], s, s.kit === 'break' ? 0.75 : 0.85, s.kit === 'trance' ? 0.11 : 0.13);
    return [filter(c, 'high', 34)];
  },

  /** The full kit. */
  drums(s) {
    const [rest, low] = drum(s, s.drums, 23);
    const { w } = s;
    const wet = rest.map((c) => filter(c.slice(), 'low', 7500));
    hall(wet, { gated: 0.9, half: 1.5 }[s.kit] ?? 0.45, 1, { early: 0.006, low: 0.06 });
    const amount = ({ gated: 0.3, half: 0.3 }[s.kit] ?? 0.1) * Math.sqrt(w.space);
    for (const j of [0, 1]) for (let i = 0; i < s.size; i++) rest[j][i] += (wet[j][i] - rest[j][i] * 0.5) * amount + low[i] * 1.05;
    press(rest, 1.75 + w.drive * 0.5);
    each(rest, 'highshelf', 7000, { db: w.soft ? 0.5 : 2.5 });
    return rest;
  },

  keys(s, out) {
    const { w } = s;
    s.sweep = drift(s, 0.3, 2);
    const rnd = noise(31);
    for (const part of s.keys) {
      const side = stereo(s.size);
      let count = 0;
      for (let i = 0; i < s.steps; i++) {
        if (part.play === 'chord') {
          const hard = part.on[i % part.over];
          if (!hard) continue;
          const notes = s.voiced[s.chordNo(i)];
          notes.forEach((note, j) => key(s, side, part.sound, s.at(i) + Math.round(j * (part.sound === 'piano' ? 120 : 25) + Math.abs(rnd()) * 60), part.long * s.step, note, hard * (1 + rnd() * 0.08), (j / (notes.length - 1)) * 1.1 - 0.55, j));
          continue;
        }
        const c = part.on[i % 16];
        if (i % 16 === 0 && i % 32 === 0) count = 0;
        if (c === '.') continue;
        const up = part.steps[count++ % part.steps.length];
        if (part.play === 'acid') {
          // One voice, sliding, its filter opening and closing over the loop.
          const slide = part.slide[i % 16] === '1';
          let base = s.pitch(s.chordAt(i));
          while (base > 57) base -= 12;
          const tone = { 0: 0, 3: 2, 5: 4, 7: 7, 10: 6, 12: 9 }[up];
          const note = base + s.pitch(s.chordAt(i) + tone) - s.pitch(s.chordAt(i));
          voice(side, s.at(i), s.step * (slide ? 1.5 : 0.7), note, { gain: 0.34 * (+c / 9), voices: 1, square: w.soft ? 0.8 : 0, cut: 420 * w.bright, env: (900 + 320 * +c) * w.bright, fall: 0.07, res: 0.84, sustain: 0.6, decay: 0.12, release: 0.02, glide: slide ? 0.04 : 0, before: part.last ?? note, drive: 0.35, sweep: drift(s, 0.6, 1), track: 0.2 });
          part.last = note;
        } else key(s, side, part.sound, s.at(i), part.long * s.step, s.ladder(i, up), +c * (1 + rnd() * 0.08), i % 3 === 0 ? -0.5 : i % 3 === 1 ? 0.5 : 0, count);
      }
      delete part.last;
      if (part.play === 'chord') echo(side, s.step * 3, 0.14 * w.space);
      else echo(side, s.step * 3, 0.36 * Math.min(1.3, w.space), 0.45);
      for (const j of [0, 1]) for (let i = 0; i < s.size; i++) out[j][i] += side[j][i] * part.gain;
    }
    each(out, 'high', 210);
    each(out, 'highshelf', 2500, { db: 5 });
    hall(out, 1.5 * w.space ** 0.5, 0.22 * w.space);
    widen(out, 1.4);
    duck(out, s, s.pad.duck * 0.6, s.step / RATE * 2.6);
    return out;
  },

  /** The tune itself, for the drop. */
  lead(s, out) {
    const { w, lead } = s;
    const o = LEAD[lead.sound];
    let before = null;
    let end = -9;
    for (const [j, t] of s.tune.entries()) {
      const v = (t.i % 4 === 0 ? 1 : 0.88) * (t.n >= 6 ? 1.05 : 1);
      const long = t.n * s.step * (t.n <= 1 ? 0.8 : 0.93);
      const sing = (note, gain, more) => voice(out, s.at(t.i), long, note, { ...o, seed: j, gain, cut: o.cut * w.bright, env: o.env * w.bright * v, drive: (o.drive ?? 0) + w.drive * 0.25, tri: Math.min(0.6, (o.tri ?? 0) + (w.soft ? 0.25 : 0)), ...more });
      // Slides only when one note follows straight on from another.
      sing(t.note, 0.26 * v, { before: t.i - end <= 1 ? before ?? t.note : t.note });
      if (lead.sound === 'super') sing(t.note + 12, 0.11 * v, { voices: 5 });
      if (lead.sound === 'bite' || lead.sound === 'chip' || w.growl) sing(t.note - 12, 0.12 * v, { voices: 2, wide: 0.4 });
      if (lead.harmony && t.n >= 4) {
        // A second voice on the chord note at least a third below.
        let h = 1;
        while (![0, 2, 4].includes((((t.degree - h - s.chordAt(t.i)) % 7) + 7) % 7) || h < 2) h++;
        sing(s.pitch(t.degree - h), 0.26 * v * lead.harmony, { seed: j + 3 });
      }
      if (['sing', 'hollow', 'drop'].includes(lead.sound) || w.bells) strike(out, s.at(t.i), t.note + (lead.sound === 'hollow' ? 12 : 0), { gain: 0.13 * v, ratio: w.bells ? 3.5 : 2, index: 1, bite: 0.1, decay: 0.45 });
      before = t.note;
      end = t.i + t.n;
    }
    if (lead.sound === 'choir') for (const [f, db] of [[750, 7], [1150, 6], [2800, 7]]) each(out, 'peak', f, { q: 3, db });
    each(out, 'high', 230);
    each(out, 'peak', 2600, { q: 0.8, db: 2 });
    each(out, 'highshelf', 3000, { db: 4 });
    echo(out, s.step * lead.echo, 0.3 * Math.min(1.3, w.space), 0.38);
    hall(out, 1.9 * w.space ** 0.5, 0.26 * w.space);
    widen(out, 1.3);
    duck(out, s, s.pad.duck * 0.5, s.step / RATE * 2.4);
    return out;
  },
};

// ---- The mix ----------------------------------------------------------------

// How loud each layer sounds on its own, before the whole is brought up.
const MIX = { pad: -22, beat: -17.5, bass: -18, drums: -14, keys: -20.5, lead: -16.8 };
const PLAYED = { pad: 0.9, bass: 1, drums: 1, keys: 1, lead: 1 }; // what sounds in the drop
export const TARGET = -9.8; // LUFS, everything playing
const CEILING = 0.95;

/** All the layers of a piece, mastered together: added up they are loud and never clip. */
export function renderAll(id, world) {
  const s = score(id, world);
  const out = {};
  for (const name of LAYERS) out[name] = level(MAKE[name](s, stereo(s.size)), MIX[name] + (s.mix?.[name] ?? 0));
  const add = (mix, name) => mix.map((m, j) => {
    const sum = m.slice();
    const c = out[name][j] ?? out[name][0];
    for (let i = 0; i < s.size; i++) sum[i] += c[i] * PLAYED[name];
    return sum;
  });
  // It has to hold together with the tune and without it.
  const bed = ['pad', 'bass', 'drums', 'keys'].reduce(add, stereo(s.size));
  const dry = add(bed, 'lead');
  let up = TARGET - loudness(dry) + 0.8;
  let gain;
  for (let pass = 0; pass < 2; pass++) {
    gain = limit([...dry, ...bed], 10 ** (up / 20));
    if (!pass) up += TARGET - loudness(dry.map((c) => c.map((x, i) => x * gain[i])));
  }
  for (const [name, channels] of Object.entries(out)) {
    // The light beat stops where the full kit starts, so it goes its own way.
    if (name === 'beat') press(channels, 10 ** (up / 20));
    else for (const c of channels) for (let i = 0; i < s.size; i++) c[i] *= gain[i];
  }
  return out;
}

/** The gain, moment by moment, that brings a mix up by `up` without passing the ceiling. */
function limit(channels, up) {
  const n = channels[0].length;
  const ahead = 96;
  const need = new Float32Array(n);
  need.fill(up);
  for (const c of channels) for (let i = 0; i < n; i++) need[i] = Math.min(need[i], CEILING / Math.max(Math.abs(c[i]), 1e-9));
  // The least needed in the next few samples, easing back up slowly.
  const least = new Float32Array(n);
  const queue = new Int32Array(n * 2 + ahead);
  let [head, tail] = [0, 0];
  for (let i = 0; i < n + ahead; i++) {
    const x = need[i % n];
    while (tail > head && need[queue[tail - 1] % n] >= x) tail--;
    queue[tail++] = i;
    if (queue[head] < i - ahead) head++;
    if (i >= ahead) least[i - ahead] = need[queue[head] % n];
  }
  const back = 1 - Math.exp(-1 / (0.06 * RATE));
  let g = up;
  for (let i = -RATE; i < n; i++) {
    const k = i < 0 ? i + n : i;
    g = Math.min(least[k], g + (up - g) * back);
    if (i >= 0) need[i] = g;
  }
  // Averaged over the same few samples, so it never jumps.
  let sum = 0;
  for (let i = -ahead; i < 0; i++) sum += need[i + n];
  for (let i = 0; i < n; i++) {
    sum += need[i] - need[(i - ahead + n) % n];
    least[i] = sum / ahead;
  }
  return least;
}

let kept = { key: '' };

/** One layer of a piece, as one or two channels of samples. Asking for its others next is quick. */
export function render(id, world, layer) {
  const key = `${id} ${world}`;
  if (kept.key !== key) kept = { key, layers: renderAll(id, world) };
  return kept.layers[layer];
}

/** Length of a loop, of its bars and of its sixteenths, in seconds. */
export function timing(id) {
  const p = piece(id);
  const step = 60 / p.tempo / 4;
  const seconds = Math.round(step * RATE * p.bars * 16) / RATE;
  return { seconds, bar: seconds / p.bars, step };
}
