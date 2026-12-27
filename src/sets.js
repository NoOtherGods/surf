// The music as written: two long sets, each a dozen minutes that lead back to
// their own beginning. synth.js turns them into sound, eight bars at a time.
//
// A set has chapters. Each row of a chapter is a section of eight bars:
//   [how bright and open it is, 0 to 1; its chords; the parts that play, with ":" for how loud]
// Parts follow whatever chords they are given, so the parts of one chapter can
// play on over the chords of the next while they are mixed across.

/** Chord movements, as steps of the minor scale; each chord lasts an even share of the section. */
const CHORDS = {
  hold: [0, 0, 5, 5], home: [0, 5, 0, 6], turn: [0, 5, 2, 6], lift: [3, 0, 5, 6], sway: [0, 0, 3, 3], step: [0, 6, 5, 6],
  ring: [0, 3, 6, 2], fall: [5, 3, 0, 6], wide: [3, 5, 0, 0], glass: [0, 2, 5, 3], rise: [5, 6, 0, 2], sun: [5, 6, 3, 0],
  slow: [0, 2, 3, 5], drift: [5, 0, 3, 0], open: [5, 5, 0, 0], long: [0, 0, 6, 6], tide: [3, 3, 0, 0], round: [0, 2, 6, 3],
};

/*
 * Drums: bars of sixteen steps, 1 to 9 for how hard, used in turn.
 * k kick, s snare, c clap, g ghost snare, h hat, o open hat, r ride, p shaker, i rim, u m l toms, x crash.
 * bass: [sixteenth, scale steps above the chord, length, how hard] over two bars; 'a' leads into the next chord.
 * run: a rhythm and the rungs of the chord it climbs. every: strikes a note every so many steps instead,
 * against the bar, so the pattern takes long to come round.
 * tune: [sixteenth, scale step above the key note, length] over the whole section.
 */
const DRUMS = {
  kick: { loud: [-1.4, -2.8], k: ['9...9...9...9...'] },
  heart: { loud: [-0, -1.5], k: ['8.......8.......', '8.......8.....5.'] },
  half: { loud: [1.1, 1.1], k: ['9......5..7.....', '9.........7..5..'] },
  snare: { loud: [-11.4, -11.4], s: ['....8.......8...', '....8.......8...', '....8.......8...', '....8.......8..4'] },
  slowsnare: { loud: [-10.5, -10.5], s: ['........8.......', '........8.......', '........8.......', '........8.....4.'] },
  clap: { loud: [-4.9, -4.7], c: ['....7.......7...', '....7.......7...', '....7.......7...', '....7.......7..3'] },
  hat: { loud: [6.4, 2], h: ['6.4.6.4.6.4.6.4.', '6.4.6.4.6.4.6.43'] },
  hats: { loud: [5.6, 1], h: ['5364536453645364', '5364536453645363'] },
  off: { loud: [-2.6, -2.6], o: ['..6...6...6...6.'] },
  opens: { loud: [4.8, 4.8], o: ['......5.......5.', '......5.........'] },
  shake: { loud: [1, -4], p: ['5354535453545354', '5354535454535455'] },
  ride: { loud: [-1.4, -1.4], r: ['5...5...5...5...', '5...5...5...5.3.'] },
  rim: { loud: [0.7, 0.6], i: ['...5..5....5..4.', '...5..5...5..5..'] },
  tick: { loud: [3.5, 3.3], i: ['....4.......4...', '....4.......4..3'] },
  toms: { loud: [-8, -8], l: ['..........5.....', '..............5.'], m: ['.......5........', '...........4....'], u: ['................', '.....4..........'] },
  hand: { loud: [-8.3, -8.3], u: ['...5......4..5..', '...5..4......5..'], m: ['......4.........', '..........5.....'] },
  roll: { loud: [-7.3, -10.2], s: ['', '', '', '', '', '', '', '....3.4.45455667'] },
  fill: { loud: [-1.7, -2.6], u: ['', '', '', '', '', '', '', '........5.5.....'], m: ['', '', '', '', '', '', '', '...........5.5..'], l: ['', '', '', '', '', '', '', '..............6.'] },
  wash: { loud: [1.8, -0.1], x: ['6...............', '', '', '', '', '', '', ''] },
};

const eighths = (list) => Array.from({ length: 16 }, (_, i) => [i * 2, list[i % list.length] ? 7 : 0, 1.6, i % 2 ? 6 : 8]);

const SHARED = {
  drone: { pad: { colour: [0, 4], low: true, cut: 420, attack: 1.4, release: 0.9, voices: 3, detune: 0.18 }, loud: [-34.2, -33.7] },
  choir: { pad: { colour: [0, 4, 7, 9], cut: 2300, attack: 0.7, release: 0.5, voices: 4, detune: 0.17, voice: true }, loud: [-34.3, -33.7] },
  sub: { bass: 'deep', loud: [-23.8, -23.3], lines: [[[0, 0, 13, 8], [14, 0, 2, 5], [16, 0, 11, 8], [28, 4, 3, 5]], [[0, 0, 13, 8], [16, 0, 8, 7], [24, 4, 4, 6], [30, 'a', 2, 5]]] },
  ping: { ping: 'glass', loud: [-33.8, -34.7] },
  piano: { chord: 'piano', on: { 0: 6, 11: 4, 22: 5 }, over: 32, long: 9, loud: [-25.3, -25.6] },
  rise: { sweep: 'up', loud: [0, 0] },
  breath: { sweep: 'over', loud: [-5.5, -5.4] },
};

export const SETS = {
  synthwave: {
    code: 'S', name: 'Synthwave', tempo: 104, swing: 0.05, shift: 0, kit: 'gated',
    parts: {
      ...DRUMS, ...SHARED,
      warm: { pad: { colour: [0, 2, 4, 6, 8], cut: 1250, attack: 0.25, release: 0.45, voices: 3, detune: 0.13, square: 0.25 }, loud: -28.2 },
      chop: { pad: { colour: [0, 2, 4, 7], cut: 1500, attack: 0.02, release: 0.2, voices: 3, detune: 0.15, gate: '8..6..8...6.7...8..6..8..7.6...' }, loud: -26.9 },
      pulse: { bass: 'pulse', loud: -24, lines: [eighths([0, 0, 0, 1]), eighths([0, 0, 0, 1, 0, 0, 1, 0]).slice(0, 15).concat([[30, 'a', 1.6, 6]])] },
      roll: { bass: 'pulse', loud: -22.8, lines: [Array.from({ length: 32 }, (_, i) => [i, i % 16 === 13 ? 4 : i % 16 === 10 ? 7 : 0, 0.8, [8, 4, 6, 5][i % 4]])] },
      funk: { bass: 'funk', loud: -19.5, lines: [
        [[0, 0, 2.4, 8], [4, 7, 1, 5], [6, 0, 1.4, 7], [10, 7, 1.2, 6], [12, 4, 1.4, 6], [16, 0, 2.4, 8], [20, 7, 1, 5], [22, 0, 1.4, 7], [26, 6, 1.2, 6], [28, 7, 1.4, 6], [30, 'a', 1.6, 6]],
        [[0, 0, 2.4, 8], [3, 0, 1, 4], [6, 7, 1.4, 7], [8, 0, 1.4, 6], [12, 4, 1.4, 6], [14, 7, 1.4, 6], [16, 0, 3, 8], [22, 0, 1.4, 6], [24, 7, 1.2, 6], [27, 4, 1, 5], [30, 'a', 1.6, 6]],
      ] },
      night: { run: '7.5.6.5.7.5.6.54', steps: [0, 3, 5, 4, 3, 5, 6, 4], sound: 'pluck', long: 1.6, loud: -31.6 },
      ripple: { every: 3, steps: [0, 2, 4, 5, 7, 5, 4, 3], sound: 'harp', long: 3, loud: -32.4 },
      run: { run: '6353635363536353', steps: [0, 3, 1, 4, 2, 5, 3, 4, 1, 5, 2], sound: 'soft', long: 1, loud: -33.4 },
      rain: { run: '7..5..6...5.5...', steps: [4, 6, 5, 7, 3, 5, 8, 4, 6], sound: 'glass', long: 3, loud: -31.1 },
      bounce: { chord: 'clav', on: { 2: 6, 5: 4, 8: 6, 11: 6, 14: 4, 18: 6, 21: 4, 27: 6, 30: 5 }, over: 32, long: 1, loud: -29 },
      brass: { chord: 'brass', on: { 0: 6, 38: 5 }, over: 64, long: 14, loud: -26.1 },
      // Engine on, Chrome
      chrome1: { tune: [[8, 7, 6], [16, 9, 10], [28, 8, 4], [32, 7, 14], [56, 5, 8], [64, 6, 6], [72, 9, 12], [88, 11, 8], [96, 10, 12], [112, 8, 14]], sound: 'solo', loud: -27.5 },
      chrome2: { tune: [[0, 10, 8], [12, 12, 12], [32, 11, 8], [42, 9, 4], [46, 7, 14], [64, 9, 6], [72, 12, 14], [92, 9, 4], [96, 8, 10], [108, 10, 4], [112, 6, 12]], sound: 'solo', loud: -27.4 },
      chrome3: { tune: [[4, 7, 10], [18, 9, 12], [36, 7, 6], [44, 5, 16], [72, 6, 8], [84, 9, 10], [100, 8, 8], [112, 7, 14]], sound: 'hollow', loud: -25.5 },
      // Glass hours
      glass1: { tune: [[0, 4, 4], [4, 7, 12], [24, 6, 8], [32, 6, 20], [64, 6, 4], [68, 9, 12], [88, 8, 8], [96, 7, 24]], sound: 'hollow', loud: -27.3 },
      glass2: { tune: [[0, 11, 14], [16, 9, 12], [40, 7, 8], [48, 9, 14], [72, 12, 12], [96, 10, 8], [106, 7, 18]], sound: 'hollow', loud: -26.2 },
      glass3: { tune: [[8, 9, 10], [20, 7, 12], [40, 6, 20], [72, 9, 6], [80, 12, 14], [104, 10, 6], [112, 7, 14]], sound: 'hollow', loud: -27.4 },
      // Arcade lights
      arcade1: { tune: [[0, 7, 3], [6, 9, 4], [12, 7, 3], [24, 5, 3], [30, 7, 3], [36, 10, 10], [64, 9, 3], [70, 12, 5], [76, 9, 4], [88, 8, 3], [94, 10, 3], [100, 8, 12]], sound: 'drop', loud: -24.3 },
      arcade2: { tune: [[4, 9, 3], [10, 11, 6], [20, 9, 4], [32, 10, 4], [38, 7, 10], [68, 9, 3], [74, 12, 6], [84, 10, 4], [96, 8, 6], [104, 6, 8]], sound: 'drop', loud: -23.8 },
      arcade3: { tune: [[8, 11, 4], [14, 9, 3], [20, 7, 8], [40, 5, 4], [46, 7, 12], [72, 8, 3], [78, 10, 6], [88, 12, 4], [98, 10, 4], [104, 9, 12]], sound: 'drop', loud: -24.2 },
      // The long road
      road1: { tune: [[0, 7, 12], [16, 8, 12], [32, 9, 26], [64, 9, 12], [80, 10, 12], [96, 11, 28]], sound: 'choir', loud: -32.8 },
      road2: { tune: [[0, 14, 12], [16, 12, 14], [32, 11, 24], [64, 9, 14], [80, 8, 12], [96, 7, 26]], sound: 'choir', loud: -30.6 },
      road3: { tune: [[16, 9, 12], [32, 10, 12], [48, 11, 14], [80, 12, 12], [96, 11, 10], [108, 9, 18]], sound: 'solo', loud: -25.8 },
      // First light
      light1: { tune: [[8, 4, 8], [16, 6, 14], [40, 9, 8], [48, 7, 14], [72, 9, 8], [80, 11, 14], [104, 8, 8], [112, 7, 14]], sound: 'hollow', loud: -26.7 },
      light2: { tune: [[0, 12, 14], [20, 11, 10], [36, 9, 6], [44, 7, 18], [68, 9, 10], [84, 8, 8], [96, 6, 10], [108, 7, 18]], sound: 'hollow', loud: -26.6 },
    },
    chapters: [
      { name: 'Engine on', about: 'Warm chords and a slow heartbeat; the bass wakes up.', shift: 0, rows: [
        [0.12, 'hold', 'warm drone shake:.7 ripple:.6 ping'],
        [0.22, 'hold', 'warm sub kick:.8 shake ripple'],
        [0.32, 'home', 'warm sub kick hat shake ripple night:.45'],
        [0.42, 'home', 'warm pulse kick hat shake night:.8 ripple:.6'],
        [0.5, 'step', 'warm pulse kick hat shake tick night breath'],
      ] },
      { name: 'Chrome', about: 'The night drive proper, with the main tune.', shift: 0, rows: [
        [0.55, 'turn', 'wash warm pulse kick snare hat shake night:.8 chrome1'],
        [0.6, 'lift', 'warm pulse kick snare hat shake night:.8 chrome2 fill'],
        [0.65, 'round', 'warm pulse kick snare hats opens night ripple:.6'],
        [0.68, 'sun', 'warm pulse kick snare hats opens night brass ping'],
        [0.72, 'turn', 'wash warm chop pulse kick snare hats opens chrome3 ripple'],
        [0.7, 'lift', 'warm chop pulse kick snare hat opens night:.6 chrome2 fill'],
        [0.55, 'step', 'warm pulse kick hat rim night:.7 ripple:.5 ping'],
      ] },
      { name: 'Tunnel', about: 'Lights going by: rolling bass, hand drums, no tune.', shift: 5, rows: [
        [0.4, 'long', 'warm drone roll kick hat rim night:.5 ping'],
        [0.4, 'sway', 'warm:.8 drone roll kick shake rim run'],
        [0.5, 'hold', 'warm:.8 chop roll kick shake rim toms run ping'],
        [0.6, 'sway', 'warm:.8 chop roll kick clap:.7 shake rim toms run brass:.7'],
        [0.62, 'wide', 'warm chop roll kick clap:.7 hats:.8 shake run:.8 bounce:.6 breath'],
      ] },
      { name: 'Glass hours', about: 'Half speed and wide open: glass bells over deep drums.', shift: 5, rows: [
        [0.5, 'glass', 'wash warm choir sub half hat:.7 rain run:.5'],
        [0.45, 'glass', 'warm choir sub half slowsnare hat:.7 rain:.8 glass1'],
        [0.48, 'fall', 'warm choir sub half slowsnare shake rain:.8 glass2'],
        [0.3, 'drift', 'warm:.8 choir drone rain piano ping'],
        [0.36, 'glass', 'warm choir sub shake:.7 tick rain:.7 piano glass3'],
        [0.48, 'fall', 'warm choir sub heart shake rain ripple:.5 breath'],
      ] },
      { name: 'Arcade lights', about: 'An easy bounce: talking bass and a small plucked tune.', shift: -2, rows: [
        [0.5, 'ring', 'wash warm funk kick shake rim bounce rain:.5'],
        [0.56, 'ring', 'warm funk kick clap shake bounce arcade1'],
        [0.6, 'slow', 'warm funk kick clap hat shake bounce arcade2 fill'],
        [0.65, 'ring', 'warm funk kick clap hats opens bounce ripple:.6 ping'],
        [0.68, 'sun', 'warm funk kick clap hats opens bounce:.8 arcade3 ripple:.5'],
        [0.55, 'ring', 'warm funk kick shake rim bounce:.7 ripple brass:.7 ping'],
      ] },
      { name: 'The long road', about: 'Settles into the longest groove; far-off voices.', shift: 5, rows: [
        [0.42, 'open', 'warm drone roll:.9 kick shake ripple ping'],
        [0.48, 'open', 'warm roll kick hat shake ripple:.8 road1'],
        [0.56, 'rise', 'warm chop roll kick snare:.8 hat shake ripple night:.5'],
        [0.64, 'sun', 'warm chop roll kick snare hats shake night:.8 road2'],
        [0.7, 'lift', 'wash warm chop roll kick snare hats opens night ripple:.6 road3'],
        [0.6, 'open', 'warm chop:.7 pulse kick snare:.7 hat night:.7 ripple ping'],
      ] },
      { name: 'First light', about: 'The sky opens and the drums walk away.', shift: 0, rows: [
        [0.5, 'fall', 'warm choir pulse kick hat shake ripple night:.5'],
        [0.45, 'turn', 'warm choir sub kick shake ripple:.8 piano light1'],
        [0.4, 'lift', 'warm choir sub kick:.9 shake rain:.8 light2'],
        [0.28, 'hold', 'warm choir sub:.9 shake:.8 tick rain:.7 piano ping'],
        [0.18, 'tide', 'warm choir:.8 drone shake:.7 ripple:.7 ping'],
      ] },
    ],
  },

  trance: {
    code: 'T', name: 'Trance', tempo: 128, swing: 0, shift: -1, kit: 'trance',
    parts: {
      ...DRUMS, ...SHARED,
      warm: { pad: { colour: [0, 2, 4, 6, 8], cut: 1500, attack: 0.2, release: 0.5, voices: 4, detune: 0.17, pump: 0.6 }, loud: -27.6 },
      chop: { pad: { colour: [0, 4, 7, 9], cut: 1700, attack: 0.02, release: 0.15, voices: 4, detune: 0.18, gate: '7.67.6.76.67.6.5' }, loud: -28.8 },
      beat: { bass: 'offbeat', loud: -20.8, lines: [[2, 6, 10, 14, 18, 22, 26, 30].map((i) => [i, 0, 1.5, 8]), [2, 6, 10, 14, 18, 22, 26, 30].map((i) => [i, i === 30 ? 7 : 0, 1.5, i === 30 ? 6 : 8])] },
      gallop: { bass: 'offbeat', loud: -21, lines: [Array.from({ length: 32 }, (_, i) => [i, i === 31 ? 7 : 0, 0.75, [0, 5, 8, 6][i % 4]]).filter((n) => n[3])] },
      deep: { bass: 'warm', loud: -14.5, lines: [
        [[2, 0, 2, 8], [6, 0, 1.5, 6], [7, 0, 2.4, 7], [11, 4, 1, 5], [14, 0, 2, 7], [18, 0, 2, 8], [22, 0, 1.5, 6], [23, 7, 1.4, 6], [26, 4, 2, 6], [30, 'a', 2, 6]],
        [[2, 0, 3, 8], [7, 0, 2.4, 7], [10, 7, 1, 5], [14, 0, 2, 7], [18, 0, 3, 8], [23, 4, 1.4, 6], [27, 0, 2, 7], [30, 7, 1.6, 6]],
      ] },
      spark: { run: '6354635463546354', steps: [0, 2, 4, 3, 5, 4, 6, 3, 5, 2, 4, 3, 6, 5, 4, 2, 7], sound: 'pluck', long: 1, loud: -33.8 },
      soft: { run: '7.56.56.57.56.54', steps: [0, 3, 2, 4, 5, 3, 4, 2, 6], sound: 'soft', long: 1.5, loud: -33.4 },
      cross: { every: 3, steps: [0, 3, 4, 2, 5, 4, 7, 5, 3], sound: 'pluck', long: 2, loud: -33.1 },
      five: { every: 5, steps: [4, 5, 7, 6, 8, 7, 5], sound: 'glass', long: 4, loud: -33.7 },
      acid: { acid: '7.5.6.35.6.4.635', steps: [0, 7, 0, 3, 0, 10, 0, 7, 5], slide: '..1...1...1....1', loud: -25.2 },
      stabs: { chord: 'soft', on: { 3: 6, 14: 5, 19: 6, 25: 4 }, over: 32, long: 3, loud: -28.4 },
      swell: { chord: 'brass', on: { 0: 5, 32: 6 }, over: 64, long: 26, loud: -29.1 },
      // Slow sun
      sun1: { tune: [[6, 7, 4], [12, 9, 4], [18, 11, 10], [38, 6, 4], [44, 9, 4], [50, 11, 10], [70, 12, 4], [76, 10, 4], [82, 7, 10], [102, 9, 4], [108, 7, 4], [114, 5, 12]], sound: 'drop', loud: -24.8 },
      sun2: { tune: [[2, 7, 3], [6, 9, 4], [12, 11, 4], [18, 14, 12], [38, 11, 4], [44, 13, 4], [50, 9, 12], [70, 10, 4], [76, 13, 4], [82, 10, 12], [100, 12, 6], [108, 9, 4], [114, 7, 12]], sound: 'drop', loud: -25.5 },
      sun3: { tune: [[12, 11, 4], [18, 9, 4], [24, 7, 14], [44, 6, 4], [50, 9, 14], [76, 7, 4], [82, 10, 4], [88, 12, 14], [108, 9, 4], [114, 7, 12]], sound: 'drop', loud: -24.6 },
      // Undertow
      whisper: { tune: [[0, 7, 1], [3, 7, 1], [6, 7, 2], [12, 9, 3], [32, 7, 1], [35, 7, 1], [38, 11, 2], [44, 9, 3], [64, 9, 1], [67, 9, 1], [70, 12, 2], [76, 9, 3], [96, 8, 1], [99, 8, 1], [102, 10, 2], [108, 8, 6]], sound: 'drop', loud: -22.6 },
      // Weightless
      float1: { tune: [[0, 9, 20], [24, 7, 8], [32, 6, 24], [64, 8, 16], [80, 10, 16], [96, 7, 28]], sound: 'choir', loud: -31.5 },
      float2: { tune: [[0, 11, 24], [28, 9, 6], [36, 13, 20], [64, 12, 16], [84, 10, 10], [96, 9, 28]], sound: 'choir', loud: -32.6 },
      // Skyline
      sky1: { tune: [[0, 9, 6], [6, 12, 12], [20, 11, 6], [26, 9, 12], [40, 10, 6], [48, 8, 14], [64, 11, 10], [76, 9, 6], [84, 7, 12], [104, 9, 8], [112, 11, 14]], sound: 'super', loud: -28.2 },
      sky2: { tune: [[0, 9, 6], [6, 12, 8], [16, 14, 12], [32, 13, 8], [44, 10, 14], [64, 14, 8], [76, 12, 8], [88, 10, 6], [96, 11, 12], [112, 7, 14]], sound: 'super', loud: -28.2 },
      sky3: { tune: [[8, 12, 8], [20, 9, 12], [36, 10, 8], [48, 13, 14], [72, 11, 8], [84, 9, 10], [100, 7, 8], [112, 9, 14]], sound: 'hollow', loud: -27.3 },
      // Homeward
      home1: { tune: [[12, 11, 8], [20, 9, 16], [44, 8, 8], [52, 6, 16], [76, 7, 8], [84, 9, 16], [108, 8, 8], [116, 7, 10]], sound: 'hollow', loud: -25.2 },
      home2: { tune: [[0, 7, 8], [12, 9, 18], [36, 10, 8], [48, 8, 14], [68, 7, 8], [80, 5, 14], [100, 6, 8], [112, 7, 14]], sound: 'hollow', loud: -25.7 },
    },
    chapters: [
      { name: 'Lift-off', about: 'Out of a haze into the first steady beat.', shift: 0, rows: [
        [0.12, 'hold', 'warm choir:.8 soft:.6 shake:.6 ping'],
        [0.2, 'hold', 'warm sub kick:.8 shake soft'],
        [0.3, 'home', 'warm sub kick shake tick soft cross:.5'],
        [0.38, 'home', 'warm beat kick shake hat:.8 soft cross:.6 ping'],
        [0.48, 'step', 'warm beat kick clap:.7 shake hat soft:.8 cross stabs:.6'],
        [0.55, 'step', 'warm beat kick clap shake off:.8 cross spark:.5 fill'],
      ] },
      { name: 'Slow sun', about: 'Soft plucks and echoes over a deep, easy groove.', shift: 0, rows: [
        [0.45, 'slow', 'wash warm deep kick shake rim soft'],
        [0.48, 'slow', 'warm deep kick clap:.8 shake rim soft:.8 sun1'],
        [0.52, 'round', 'warm deep kick clap shake rim off:.7 soft:.8 sun2'],
        [0.56, 'slow', 'warm deep kick clap shake rim off soft stabs ping'],
        [0.6, 'glass', 'warm deep kick clap hats:.8 rim off soft stabs:.8 five'],
        [0.62, 'drift', 'wash warm deep kick clap hats:.8 off soft:.7 sun3 five:.8'],
        [0.55, 'ring', 'warm deep kick clap shake off:.8 hand soft five:.8 ping'],
        [0.45, 'long', 'warm deep kick shake hand soft:.6 five acid:.4'],
      ] },
      { name: 'Undertow', about: 'Lower and darker; a rubbery line winds in and out.', shift: -5, rows: [
        [0.32, 'long', 'warm drone gallop:.9 kick shake hand acid:.6 ping'],
        [0.38, 'long', 'warm:.8 drone gallop kick clap:.7 shake hand acid cross:.5'],
        [0.46, 'sway', 'warm:.8 chop gallop kick clap shake hand off:.7 acid cross:.6'],
        [0.54, 'hold', 'warm:.8 chop gallop kick clap hats:.8 off acid whisper'],
        [0.6, 'sway', 'wash warm chop gallop kick clap hats off:.9 acid:.9 cross fill'],
        [0.45, 'long', 'warm chop gallop kick shake hand acid:.6 cross swell breath'],
      ] },
      { name: 'Weightless', about: 'The drums fall away: long voices, slow light.', shift: 2, rows: [
        [0.45, 'open', 'wash warm choir sub kick:.7 shake cross:.8 five:.7'],
        [0.35, 'drift', 'warm:.75 choir:.8 sub:.8 shake:.7 five:.7 piano:.5 float1:.8'],
        [0.28, 'open', 'warm:.9 choir:.9 drone five piano:.7 ping'],
        [0.34, 'drift', 'warm:.75 choir:.8 sub:.8 shake:.7 five:.7 piano:.45 float2:.8'],
        [0.42, 'wide', 'warm choir sub heart shake cross five:.6 swell'],
        [0.55, 'rise', 'warm choir sub kick:.8 shake off:.6 cross spark:.6 swell roll breath'],
      ] },
      { name: 'Skyline', about: 'The high point: glittering runs and the wide tune.', shift: 2, rows: [
        [0.62, 'rise', 'wash warm beat kick clap hat off spark sky1:.9'],
        [0.65, 'sun', 'warm beat kick clap hat off spark:.9 sky2:.9 fill'],
        [0.66, 'fall', 'warm chop beat kick clap hats off spark cross:.6 ping'],
        [0.7, 'turn', 'warm chop gallop kick clap hats off ride:.6 spark swell'],
        [0.72, 'rise', 'wash warm chop gallop kick clap hats off ride:.6 spark:.7 sky3'],
        [0.7, 'sun', 'warm chop gallop kick clap hats off spark:.8 sky2:.9 fill'],
        [0.6, 'lift', 'warm chop beat kick clap shake off:.8 spark:.7 cross:.8 ping'],
        [0.5, 'open', 'warm beat kick shake rim cross five:.7 spark:.4'],
      ] },
      { name: 'Slipstream', about: 'Hands off: one long rolling groove.', shift: -5, rows: [
        [0.42, 'open', 'warm drone deep kick shake rim cross five:.8'],
        [0.46, 'hold', 'warm deep kick clap:.8 shake rim cross acid:.4 ping'],
        [0.5, 'open', 'warm deep kick clap shake rim off:.7 cross acid:.6 stabs'],
        [0.56, 'glass', 'warm chop deep kick clap shake off soft:.9 stabs whisper:.8'],
        [0.6, 'slow', 'wash warm chop deep kick clap hats:.8 off soft cross:.6 swell'],
        [0.58, 'glass', 'warm chop deep kick clap hats:.8 off soft sun3 five:.7'],
        [0.5, 'slow', 'warm deep kick clap:.8 shake hand soft five ping'],
      ] },
      { name: 'Homeward', about: 'Everything loosens and floats back to the start.', shift: 0, rows: [
        [0.48, 'home', 'warm choir beat kick clap:.8 shake off:.7 soft five:.7'],
        [0.5, 'turn', 'warm choir beat kick clap:.8 shake off:.7 soft:.7 home1'],
        [0.5, 'lift', 'warm choir deep kick clap:.8 shake rim soft cross:.6 home2'],
        [0.46, 'fall', 'warm choir deep kick shake rim soft cross piano ping'],
        [0.38, 'turn', 'warm choir sub kick shake cross:.8 home1 piano:.7'],
        [0.28, 'fall', 'warm choir sub kick:.8 shake soft:.7 five ping'],
        [0.18, 'hold', 'warm choir drone shake:.7 soft:.7 five:.8 piano:.7'],
      ] },
    ],
  },
};

export { CHORDS };
