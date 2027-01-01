// The big maps: one long course for each world, written by hand. Every world is
// a tier, from 1, which twenty minutes of learning to surf will beat, to 5, a
// project of several days.
// A map is a list of acts: a name, how hard it is from its first ramp to its
// last, and its ramps, in the language of levels.js. A map of stages has a fourth
// thing for each: what to do there. After changing one, run
//   node scripts/maps.mjs sky
// which sizes the ramps, proves that the map can be ridden without a fall, counts
// how often a person would fall, and writes src/mapsmade.js. tries is how many a
// person should need for the first part and for the last; a map that flows is sized
// by them as well, but has no checkpoints: a fall costs one ramp there.
import { WILD } from './wildmaps.js';
import { mapsMade } from './mapsmade.js';

export const TIERS = [
  { n: 1, about: 'Beaten with 20 minutes of learning to surf' },
  { n: 2, about: 'An evening' },
  { n: 3, about: 'Several sessions' },
  { n: 4, about: 'A day or two' },
  { n: 5, about: 'A project of several days' },
];

export const MAPS = {
  // Prism again, for speeds without a limit. Its ramps stay steep however fast riders are
  // (steep), so it goes up until the finish.
  prx: {
    tier: 2, steep: true, stages: true, tries: [1.3, 4], about: 'Thirteen rooms, thirteen colours. Every clean ramp makes you faster, all the way down',
    acts: [
      ['Red', [0.1, 0.16], 'P N*1.3 lN N', 'There is no limit here. Keep every bit of speed.'],
      ['Orange', [0.13, 0.2], 'N [ ] [ N', 'Walls, left and right. Cross early.'],
      ['Amber', [0.16, 0.22], 'N nN V nN N', 'Through the slots. They come up fast.'],
      ['Yellow', [0.18, 0.25], 'V D D N', 'Two drops. This is where it starts to climb.'],
      ['Lime', [0.21, 0.28], 'N lN rN lN N', 'Left, right, left. Turn before you leave.'],
      ['Green', [0.24, 0.31], 'N D*2 jN N', 'Down, and a very long way across.'],
      ['Teal', [0.27, 0.34], 'T lT F rT N', 'Two lanes. Pick one and stay calm.'],
      ['Cyan', [0.29, 0.36], 'N H4 V H4 N', 'The blocks bounce you. Aim, and let it fly.'],
      ['Blue', [0.31, 0.38], 'N<12 nN V N>12 N', 'A bend is wide at this speed. Start early.'],
      ['Indigo', [0.33, 0.4], 'N W V W N', 'Get off high, before the point.'],
      ['Violet', [0.35, 0.42], 'D*2 jN N jN N', 'You have never been this fast.'],
      ['Magenta', [0.37, 0.44], 'V lN rN V D N', 'Small moves. Big distances.'],
      ['White', [0.4, 0.48], 'N D*2.5 jN nN V D*2 jN N*1.5 N', 'Everything you have.'],
    ],
  },
  // Round and wide. It ends with one great dive after everything else was gentle.
  sky: {
    tier: 1, flows: true, tries: [1.05, 1.3], about: 'Wide banks, round the windmill, down the dovecote and a dive into the evening',
    acts: [
      ['Cloud harbour', [0, 0], 'P N*1.4 <70 N V*1.3'],
      ['The orchard', [0.02, 0.08], 'lN rN lN V >60 N'],
      ['Round the windmill', [0.08, 0.12], 'N N<20 N>20 N<20 N'],
      ['Stepping stones', [0.12, 0.2], 'N H3 N H4 V'],
      ['The dovecote', [0.12, 0.18], 'N lN V N'],
      ['Washing lines', [0.12, 0.18], 'N nN V nN N'],
      ['The long dive', [0.18, 0.22], 'N D*2 jN V N N'],
      ['The quiet lane', [0.15, 0.2], 'N V*1.2 lN rN N'],
      ['Hairpin lane', [0.18, 0.24], 'N N<35 V N>35 N'],
      ['Evening gold', [0.2, 0.28], 'B lN rN V*1.3 N N*1.4 N'],
    ],
  },
  // Walls and stairs in a white city: every act is a piece of a building.
  arc: {
    tier: 1, flows: true, tries: [1.05, 1.3], about: 'Colonnades, stairs and half circles through a white city',
    acts: [
      ['The gate', [0, 0], 'P N N >60 V'],
      ['The colonnade', [0.05, 0.12], '[ N ] N [ V'],
      ['Half moon', [0.1, 0.15], '<70*1.2 N'],
      ['The stairs', [0.12, 0.2], 'S S hS N S hS V'],
      ['The light well', [0.14, 0.2], 'N lN N V N'],
      ['The bell tower', [0.16, 0.22], 'N D V D N'],
      ['Narrow windows', [0.18, 0.24], 'N nN N nN V'],
      ['Zigzag', [0.2, 0.26], 'N [ N ] N'],
      ['The back stairs', [0.22, 0.28], 'N N<35 V N>35 N'],
      ['Last light', [0.24, 0.32], 'N D*1.6 jN lN rN N*1.4 N'],
    ],
  },
  // Drums, steps and a dragon: the same few beats come back faster every time.
  fes: {
    tier: 2, flows: true, tries: [1.15, 1.5], about: 'Lantern blocks, nine tiers of steps and the dragon',
    acts: [
      ['Paper light', [0.05, 0.12], 'P N N B N V'],
      ['First drum', [0.15, 0.22], 'N H3 lN rN H4 V'],
      ['Up the river', [0.2, 0.3], '>70 <70 >70 <60 N'],
      ['The ferryman', [0.25, 0.35], 'M V lM N'],
      ['Nine tiers', [0.28, 0.36], 'N S hS lS hS rS N'],
      ['The dragon', [0.3, 0.38], 'N N<20 N>20 N<20 V N'],
      ['Down the well', [0.32, 0.4], 'N nN V nN nV N'],
      ['Paper doors', [0.34, 0.42], 'N nN V nN N'],
      ['Second drum', [0.36, 0.44], 'N H5 N mH4 V'],
      ['Lantern alley', [0.38, 0.46], 'N N<35 V N>35 N'],
      ['A thousand lanterns', [0.4, 0.5], 'N D*2 jN lN rN nN N*1.3 N'],
    ],
  },
  // All about speed: striped ramps, then somewhere to use it.
  neo: {
    tier: 2, flows: true, tries: [1.15, 1.5], about: 'Striped ramps, flat out from dusk to dawn',
    acts: [
      ['Rush hour', [0.05, 0.12], 'P B N >70 B V N'],
      ['The expressway', [0.18, 0.28], 'B <70 >70 <60 >70 N'],
      ['Toll road', [0.22, 0.32], 'F N lF N rF V'],
      ['Rooftops', [0.32, 0.42], 'N<20 N>20 lN H4 N>25 N<25 N'],
      ['Lift shaft', [0.32, 0.4], 'N nN V nN nN N'],
      ['The multi-storey', [0.34, 0.42], 'N D V D S N'],
      ['Freight lift', [0.36, 0.44], 'N M rM N lM N'],
      ['Off the bridge', [0.36, 0.44], 'B D*2 jN B jN N'],
      ['U-turn permitted', [0.38, 0.46], 'N N<35 V N>35 N'],
      ['Slip road', [0.4, 0.48], 'W lW rW N W N'],
      ['Dawn', [0.42, 0.52], 'B nN nN lN rN H4 N*1.3 N'],
    ],
  },
  // Out from the harbour, into the weather, round the lighthouse and home.
  sal: {
    tier: 2, flows: true, tries: [1.15, 1.5], about: 'Long flights over open water, round the lighthouse and home',
    acts: [
      ['Calm sea', [0.05, 0.12], 'P N*1.4 lN rN <70 N >70*1.2 N'],
      ['Gannet cliffs', [0.18, 0.26], 'D*1.5 fN V fN N'],
      ['The breakwater', [0.22, 0.32], '[ N ] H4 N ] [ V'],
      ['The bay', [0.28, 0.36], '<70*1.2 W N rW V'],
      ['Moored boats', [0.32, 0.38], 'N M N lM rM N'],
      ['Round the lighthouse', [0.32, 0.4], 'N N<25 N<25 V N'],
      ['The sea cave', [0.34, 0.42], 'N nN V nN nN N'],
      ['Squall', [0.36, 0.42], 'N mN fN nV fN N'],
      ['Seven rocks', [0.36, 0.44], 'N H4 N mH4 V'],
      ['Coming about', [0.38, 0.46], 'N N>35 V N<35 N'],
      ['Home', [0.4, 0.5], 'B D*2 jN W nN N*1.3 N'],
    ],
  },
  // From tier 3 on a fall goes back to the start of the part, so a part has to be
  // ridden clean. Every part starts on a ramp that stands still. tries: how many a
  // person should need for the first part and for the last.
  // A rocket programme: tanks, gantries, stages that drop away, and then the moon.
  roc: {
    tier: 3, tries: [2.5, 10], about: 'Gantries, orbits and stages that drop away, all the way to the moon',
    acts: [
      ['Fuel up', [0.3, 0.38], 'P B N <70 lN V rN N'],
      ['Tank farm', [0.42, 0.5], 'N H4 lN V H5 rN N'],
      ['The gantry', [0.45, 0.54], 'N M lN V rM hS N'],
      ['Two towers', [0.48, 0.58], 'T N lF N T <70 rF N'],
      ['Orbit', [0.5, 0.58], 'B <70 N >70 V'],
      ['Umbilical', [0.52, 0.62], 'N lW N rW fN >60 W N'],
      ['Stage separation', [0.56, 0.66], 'D N S hS N D lS rS N'],
      ['Max Q', [0.58, 0.68], 'B <70 >70 B fN N>25 N<25 N'],
      ['Downrange', [0.6, 0.7], 'N mH5 fN V H6>50 lN N'],
      ['Re-entry', [0.62, 0.72], 'D*2.5 >70 <70 M lW N rN'],
      ['Splashdown', [0.65, 0.75], 'B N<20 T hS N lW mH5 rN <70 N'],
      ['Moonshot', [0.68, 0.78], 'B N D*3 V fN lM N rW H6 N*1.3 N'],
    ],
  },
  // Down through a drowned city: gates, stairs and currents, then the throne.
  kin: {
    tier: 3, tries: [2.5, 10], about: 'Gates, drowned stairs and currents, down to the throne of tides',
    acts: [
      ['The shallows', [0.3, 0.38], 'P N V <70 rN V N'],
      ['Coral gate', [0.42, 0.5], '[ ] N [ V ] N'],
      ['Drowned stairs', [0.44, 0.54], 'N S hS N <70 lS rS N hS N'],
      ['The current', [0.48, 0.58], '<70 >70 <70 >70 V N'],
      ['Turtle road', [0.5, 0.58], 'V H5 lN M rN V N'],
      ['Nautilus', [0.52, 0.6], 'N <70 lW rN W V N'],
      ['Mermaid lane', [0.55, 0.65], 'lW N rW [ N>25 ] N<25 N'],
      ['The angler', [0.58, 0.68], 'V mH4 [ ] N mH5 lN N'],
      ['The trench', [0.6, 0.7], 'D*2.5 N V [ ] N D N'],
      ['Pressure', [0.62, 0.72], 'W N T lF N rW <70 T N'],
      ['The throne stairs', [0.65, 0.75], 'S hS lS N hS rS H5>60 hS N'],
      ['Throne of tides', [0.68, 0.78], 'D*2 >70 ] [ M lW N rW H6 >70 N*1.3 N'],
    ],
  },
  // From here on no map has a spiral, or a curve that goes on for long: on a phone those
  // are all holding on and no surfing. Islands at night.
  sta: {
    tier: 1, flows: true, tries: [1.05, 1.25], about: 'Island to island by starlight, round the lighthouse and down with a falling star',
    acts: [
      ['First stars', [0, 0.02], 'P N*1.4 N V*1.3 N'],
      ['Stepping stars', [0.02, 0.05], 'N H3 N H4 N V'],
      ['First light', [0.02, 0.04], 'N lN V N rN N'],
      ['Paper boats', [0.05, 0.09], 'lN rN T N V'],
      ['The well', [0.06, 0.11], 'N lN lN rN V'],
      ['Lighthouse', [0.08, 0.13], 'N ] [ ] N'],
      ['Both ways', [0.08, 0.13], 'N F N lF rN'],
      ['About turn', [0.1, 0.15], 'N N>35 V N<35 N'],
      ['Falling star', [0.1, 0.17], 'N D*2 jN V lN N*1.4 N'],
    ],
  },
  // Late light on open water. Room to fly, and the first gates.
  amb: {
    tier: 1, flows: true, tries: [1.05, 1.25], about: 'Long easy flights at low sun, and the first gates to thread',
    acts: [
      ['Low tide', [0, 0.02], 'P N*1.4 N V*1.3 N'],
      ['Two posts', [0.02, 0.04], 'N nN N V nN N'],
      ['Sandbars', [0.04, 0.08], 'lN rN N fN V N'],
      ['Buoys', [0.05, 0.1], 'N H3 N H4 N V'],
      ['The blow hole', [0.07, 0.12], 'N lN V rN N'],
      ['Harbour gate', [0.08, 0.13], 'N nN T nN N'],
      ['Sea breeze', [0.09, 0.14], 'N fN V fN N'],
      ['The mooring post', [0.1, 0.15], 'N N<20 N>20 N<20 N'],
      ['Into the sun', [0.1, 0.17], 'B fN D jN nN V N*1.4 N'],
    ],
  },
  // A path through the woods after dark: tunnels, stumps and mossy steps.
  fir: {
    tier: 1, flows: true, tries: [1.05, 1.3], about: 'Hollow trees, stumps to hop and mossy steps, by firefly light',
    acts: [
      ['Lantern post', [0, 0.02], 'P N V*1.3 N N'],
      ['Hollow trees', [0.03, 0.08], 'V N V N V N N'],
      ['Stumps', [0.06, 0.12], 'N H3 N H3 N H4 N V'],
      ['Moss stairs', [0.1, 0.15], 'S S hS N S hS V'],
      ['The rabbit hole', [0.12, 0.17], 'N lN V V N'],
      ['Round the old oak', [0.13, 0.18], 'N N<20 N>20 N<20 N'],
      ['Deer track', [0.14, 0.2], 'N N<35 V N>35 N'],
      ['Fence posts', [0.15, 0.21], 'N nN lN nN N'],
      ['Glow worms', [0.18, 0.26], 'N H4 N H4 V N*1.4 N'],
    ],
  },
  // Ten short stages, each with one thing to get right. A fall costs only that stage.
  ros: {
    tier: 1, stages: true, tries: [1.1, 2.2], about: 'Ten stages, one skill in each: needles, jumps, blocks and dives',
    acts: [
      ['Hold the line', [0.02, 0.09], 'P N*1.3 N', 'Stay on the ramp. Leave it straight.'],
      ['Side to side', [0.05, 0.12], 'N lN rN V', 'Left, right, left. Turn as soon as you leave the ramp.'],
      ['Thread the needle', [0.08, 0.15], 'N nN V nN N', 'Fly between the posts, then find the ramp behind them.'],
      ['Make the jump', [0.11, 0.18], 'V D jN N', 'Dive for speed and carry it all the way over.'],
      ['Hop, hop, hop', [0.14, 0.21], 'N H4 D', 'The blocks jump for you. All you do is aim.'],
      ['One wall', [0.18, 0.25], 'N [ ] [ N', 'Walls have one side only. Cross over in the air.'],
      ['Round the corner', [0.21, 0.28], 'V N<20 V>20 D', 'The next ramp is round the corner. Turn while you fly.'],
      ['Back and forth', [0.24, 0.31], 'D lN V rN N', 'Dive, cross over, and cross back.'],
      ['Two needles', [0.27, 0.34], 'D nN V nN N', 'Two gates, one ramp between them. Look at the second one early.'],
      ['The leap', [0.3, 0.37], 'N D*1.6 jN lN rN N*1.3 N', 'A bigger dive, a bigger jump, and the finish.'],
    ],
  },
  // The city as the first train leaves: twelve stages about speed and timing.
  fst: {
    tier: 1, stages: true, tries: [1.1, 2.4], about: 'Twelve stages about speed and timing, as the city wakes up',
    acts: [
      ['All aboard', [0.02, 0.09], 'P B N V', 'Striped ramps push you. Stay on them to the end.'],
      ['Tight doors', [0.05, 0.12], 'N nN N nN V', 'Between the doors, and on to the ramp.'],
      ['Mind the gap', [0.07, 0.14], 'B N jN N', 'The boost gives you the speed. Leave high to use it.'],
      ['Local or express', [0.1, 0.17], 'N F N F N', 'Wide and slow, or slim and fast. You pick.'],
      ['Turnstiles', [0.13, 0.2], 'V H3 N H4 N', 'Blocks. Point at the next one before you land.'],
      ['Signals', [0.16, 0.23], 'N lN rN lN rN N', 'Off to one side, then the other, quicker each time.'],
      ['Moving platform', [0.18, 0.25], 'N M V M N', 'That ramp slides. Aim for where it will be.'],
      ['Track change', [0.21, 0.28], 'N<20 V N>25 N', 'Bend your flight round to the next ramp.'],
      ['Closing doors', [0.24, 0.31], 'V nN lN nN rN N', 'The doors are closer together now.'],
      ['Third platform', [0.27, 0.34], 'N T [ ] T N', 'Pick a ridge, then a wall, then a wall.'],
      ['Non-stop', [0.29, 0.36], 'B N nN B jN N', 'Boost, needle, boost, jump. Keep the speed.'],
      ['Terminus', [0.32, 0.39], 'N H4 lN nN D jN N*1.3 N', 'A little of everything, and home.'],
    ],
  },
  // Everything about speed: get it, keep it, spend it.
  nit: {
    tier: 2, flows: true, tries: [1.15, 1.5], about: 'Boosts, dives and jumps that take all your speed, under floodlights',
    acts: [
      ['Ignition', [0.08, 0.14], 'P B N lN rN V N'],
      ['Hold down', [0.16, 0.24], 'N H4 N V N H5 N V'],
      ['Long shot', [0.16, 0.24], 'N V jN N D jN N V'],
      ['Service arms', [0.2, 0.3], 'lN nN rN N nN N'],
      ['Flame trench', [0.26, 0.34], 'N nN nV N nN N'],
      ['Service tower', [0.28, 0.36], 'N [ ] [ ] N'],
      ['Crawler', [0.3, 0.38], 'N M lM N rM N'],
      ['Tower clear', [0.32, 0.4], 'N nN V nN N'],
      ['Pitch over', [0.32, 0.42], 'N N>35 V N<35 N'],
      ['Burn', [0.34, 0.44], 'B D jN V B jN N*1.3 N'],
    ],
  },
  // Bright water close to the surface: currents, moving things and narrow places.
  ree: {
    tier: 2, flows: true, tries: [1.15, 1.5], about: 'Currents that push, reefs that move and arches to swim through',
    acts: [
      ['Sunbeams', [0.05, 0.12], 'P N V lN rN V N'],
      ['Current', [0.12, 0.18], 'N lN V nN N rN V'],
      ['Swim-throughs', [0.14, 0.24], 'N nN N nN V N nN N'],
      ['Clownfish', [0.2, 0.28], 'N H4 N V N H4 N mH4 N'],
      ['Sea grass', [0.24, 0.32], 'N M V lM rM N'],
      ['The blue hole', [0.26, 0.34], 'N nN V N nN N'],
      ['Coral tower', [0.28, 0.36], 'N ] N [ V N'],
      ['Bubble column', [0.26, 0.34], 'N S lN hS N N'],
      ['Turning tide', [0.3, 0.38], 'N N<35 V N>35 N'],
      ['The arch', [0.3, 0.4], 'N nN W nN W N'],
      ['Drop-off', [0.32, 0.42], 'N D*2 jN nN lN N*1.3 N'],
    ],
  },
  // The canyon by moonlight. Twelve stages with one hard thing in each.
  blu: {
    tier: 2, stages: true, tries: [1.5, 4], about: 'Twelve stages by moonlight: needles, leaps, hot springs and sliding rock',
    acts: [
      ['Moonrise', [0.12, 0.19], 'P N lN rN V', 'Warm up. Leave every ramp straight.'],
      ['Thread the needle', [0.15, 0.22], 'N nN lN nN N', 'Between the stones, then across to the ramp.'],
      ['Make the jump', [0.19, 0.26], 'V D jN N', 'Stay low on the dive and high on the way out.'],
      ['Hot springs', [0.22, 0.29], 'N S V hS N N', 'Up, over, and down the other side.'],
      ['Needle rock', [0.26, 0.33], 'N W lW rW N', 'The ridges run out. Stay near the top.'],
      ['Boulder hop', [0.29, 0.36], 'D H5 N H4 D', 'Five blocks, then four. Aim early.'],
      ['Night shift', [0.33, 0.4], 'D lN V rN N', 'Left, down the middle, then right. Aim early.'],
      ['Cliff walls', [0.36, 0.43], 'N D [ D ] N', 'Drop on to a wall. Come in flat along it.'],
      ['Two needles', [0.4, 0.47], 'N nN rN nN V nN N', 'Three gates, a ramp between each. Look ahead.'],
      ['Rockslide', [0.43, 0.5], 'V M lM rM N', 'Everything slides. Aim for where it will be.'],
      ['The canyon', [0.47, 0.54], 'B D*1.6 jN jN N', 'Two jumps in a row. Spend no speed in between.'],
      ['Blue moon', [0.5, 0.57], 'N lN nN W H4 D jN N*1.3 N', 'All of it, once, without stopping.'],
    ],
  },
  // The festival in the snow. Fourteen stages.
  snw: {
    tier: 2, stages: true, tries: [1.4, 4], about: 'Fourteen stages through a snowed-in market',
    acts: [
      ['Fresh snow', [0.08, 0.15], 'P N V N', 'Easy does it.'],
      ['Stalls', [0.11, 0.18], 'N lN rN lN rN N', 'Quick crossings. Turn early.'],
      ['Icicles', [0.14, 0.21], 'N nN V nN N', 'Fly between the icicles.'],
      ['Rooftops', [0.18, 0.25], 'N S hS lS hS N', 'Up over the roofs, one step at a time.'],
      ['Sleigh run', [0.21, 0.28], 'B N D N V', 'Pick up speed and hold it.'],
      ['Frozen drums', [0.24, 0.31], 'N H4 V H5 N', 'Bounce down the row.'],
      ['Over the river', [0.27, 0.34], 'V D jV N', 'The river is as wide as your dive is fast.'],
      ['The archway', [0.31, 0.38], 'N<20 nN N>20 N', 'Round the corner and through the arch.'],
      ['Lantern poles', [0.34, 0.41], 'N W N lW rW N', 'Slim ridges. Ride them high.'],
      ['North face', [0.37, 0.44], 'N mN lN nN mV N', 'Things move out here. Aim ahead of them.'],
      ['Toboggan', [0.4, 0.47], 'N M lM V M N', 'The ramps are sliding now.'],
      ['Snowball fight', [0.44, 0.51], 'V mH4 N mH5 N', 'One of the blocks will not keep still.'],
      ['Long night', [0.47, 0.54], 'B jN nN jN N', 'Jump, thread, jump.'],
      ['Midwinter', [0.5, 0.57], 'N hS rW nN H5 D*1.6 jN N*1.3 N', 'The whole market, end to end.'],
    ],
  },
  // The old road in full daylight. Fifteen stages, all precision.
  noo: {
    tier: 2, stages: true, tries: [1.4, 4.2], about: 'Fifteen stages of columns, walls and broken bridges at noon',
    acts: [
      ['The milestone', [0.08, 0.15], 'P N lN N', 'Straight on.'],
      ['Chariot lane', [0.11, 0.18], 'N T T V', 'Two ridges. Stick with one, or cross.'],
      ['Twin columns', [0.14, 0.21], 'N nN N nN N', 'Between the columns.'],
      ['The aqueduct', [0.17, 0.24], 'N [ ] [ ] N', 'Wall to wall to wall.'],
      ['Broken bridge', [0.21, 0.28], 'V D jN N', 'Half of it is missing. Take a run at it.'],
      ['Forum steps', [0.24, 0.31], 'N S hS lS S hS N', 'Do not skip a step, unless you mean to.'],
      ['The senate', [0.27, 0.34], 'N lN nN rN nN V', 'Cross over through the columns.'],
      ['Paving stones', [0.3, 0.37], 'N H5 lN H4 N', 'They jump. You aim.'],
      ['Obelisk', [0.33, 0.4], 'V W lW N rW N', 'Down to a point. Leave before it ends.'],
      ['Fork in the road', [0.36, 0.43], 'N F lF N rF N', 'The slim one is quicker.'],
      ['Drop the gate', [0.39, 0.46], 'N D ] D [ N', 'A fall on to one wall, then the other.'],
      ['Three columns', [0.43, 0.5], 'N nN nN nN N', 'Three gates, no rest.'],
      ['Siege towers', [0.46, 0.53], 'V M hS M lM N', 'They roll. Time your way across.'],
      ['The breach', [0.49, 0.56], 'B jN lW jN N', 'Two breaks in the wall, and a needle between them.'],
      ['Triumph', [0.52, 0.59], 'N nN S hS W H5 D*1.8 jN N*1.3 N', 'Everything Rome has left.'],
    ],
  },
  // Three that owe their idea to surf_kitsune: nothing round the course but the dark, a
  // grid on every ramp, and one thought at a time. This one is a drawing, and flows.
  blp: {
    tier: 1, flows: true, tries: [1.1, 1.35], about: 'White lines on blue paper: long banks, broad steps and a dive off the page',
    acts: [
      ['First sketch', [0, 0.05], 'P N N V N'],
      ['Ruler', [0.04, 0.1], 'V N lN V N'],
      ['Staircase', [0.08, 0.15], 'N S S lS S N'],
      ['Section A', [0.1, 0.17], 'N T N T V'],
      ['Compass', [0.13, 0.2], 'N<15 V N>15 N nN'],
      ['Stepping squares', [0.16, 0.23], 'V H3 N H3 V'],
      ['Elevation', [0.18, 0.26], 'N D N S V'],
      ['Loose sheets', [0.2, 0.28], 'N lM N rM V N'],
      ['Off the page', [0.22, 0.32], 'D*2 V N nN lN rN B N*1.3 N'],
    ],
  },
  // Thirteen rooms, each with one colour and one idea.
  pri: {
    tier: 2, stages: true, tries: [1.4, 4], demo: true, capped: true, about: 'The first Prism as it was, with the speed limit of Counter-Strike',
    acts: [
      ['Red', [0.1, 0.17], 'P N lN N', 'Leave from the very end of each slab.'],
      ['Orange', [0.13, 0.2], 'N [ ] [ N', 'Walls, left and right. Fly across.'],
      ['Amber', [0.16, 0.23], 'N nN N nN N', 'Through the slots.'],
      ['Yellow', [0.19, 0.26], 'V D D N', 'Two drops. Land early on both.'],
      ['Lime', [0.23, 0.3], 'N S lS rS S N', 'Short ones. Look one ahead.'],
      ['Green', [0.26, 0.33], 'N D*2.4 jN N', 'Down the shaft, and spend it on the jump.'],
      ['Teal', [0.29, 0.36], 'T lT F rT N', 'Two lanes. Swap when it suits you.'],
      ['Cyan', [0.33, 0.4], 'N H4 V H6 N', 'The blocks bounce you. Aim for the middle.'],
      ['Blue', [0.36, 0.43], 'N<25 nN>25 N<20 N', 'Bend, slot, bend.'],
      ['Indigo', [0.4, 0.47], 'N W lW rW N', 'They run out to a point. Get off high.'],
      ['Violet', [0.43, 0.5], 'B jN jN nN N', 'Speed, two jumps, and a slot.'],
      ['Magenta', [0.46, 0.53], 'V M lM mH4 M N', 'Nothing here keeps still.'],
      ['White', [0.5, 0.58], 'N [ nN H5 lW D*1.8 jN N*1.3 N', 'Every room again, in one go.'],
    ],
  },
  // The first of the Prisms: every new shape once, on its own and wide.
  pr0: {
    tier: 1, stages: true, tries: [1.1, 2.2], about: 'Ten easy rooms in solid colours, one shape in each',
    acts: [
      ['Rose', [0.02, 0.08], 'P N*1.3 N N', 'Hold the line. Leave from the very end.'],
      ['Coral', [0.05, 0.12], 'N lN rN N', 'Left, right, middle. Turn as soon as you leave.'],
      ['Honey', [0.08, 0.15], 'N T V N', 'Two ramps side by side. Pick either.'],
      ['Lemon', [0.11, 0.18], 'N [ ] N', 'Walls have one side. Cross over in the air.'],
      ['Mint', [0.13, 0.2], 'N N<35 V N', 'Follow the ramp round.'],
      ['Sea', [0.16, 0.23], 'N H4 N V', 'The blocks bounce you. All you do is aim.'],
      ['Sky', [0.18, 0.25], 'N lN V rN N', 'Wide and slow. Look where you want to land.'],
      ['Lilac', [0.22, 0.29], 'N nN V nN N', 'Through the slots.'],
      ['Pink', [0.25, 0.32], 'N D*2 jN N', 'Dive, and carry the speed across.'],
      ['Cream', [0.28, 0.36], 'N V nN [ ] N*1.3 N', 'Every shape again, in one go.'],
    ],
  },
  // Every room is ridden once and then again as its own mirror image, in the other colour.
  pr3: {
    tier: 3, stages: true, tries: [2.5, 10], about: 'Twelve rooms, each followed by its own mirror image',
    acts: [
      ['Left and right', [0.3, 0.38], 'P N [ nN ] N ] nN [ N', 'Remember it. It comes back the other way round.'],
      ['Side to side', [0.36, 0.44], 'N lN N rN N rN N lN N', 'Left, then right. Then right, then left.'],
      ['There and back', [0.4, 0.48], 'N N<35 V N N>35 V N', 'Follow the bend round, and back again.'],
      ['Twin bends', [0.42, 0.5], 'N N<25 N<25 N N>25 N>25 N', 'Two bends to the left, two to the right.'],
      ['Echo', [0.45, 0.53], 'N H4 lN rN N rN lN H4 N', 'Blocks, zigzag. Zigzag, blocks.'],
      ['Pendulum', [0.48, 0.56], 'N lM N rM V rM N lM N', 'They swing. Aim for where they will be.'],
      ['The fork', [0.5, 0.58], 'N lF T N T rF N', 'Two lanes, twice. Change sides on the way.'],
      ['Stairs', [0.52, 0.6], 'N S lS hS N hS rS S N', 'Up on the left. Down on the right.'],
      ['Thin ice', [0.55, 0.63], 'N lW nN rW N rW nN lW N', 'They run out to a point. Get off high.'],
      ['Sling', [0.58, 0.66], 'B jN nN B jN nN N', 'Speed, a jump, a slot. Twice.'],
      ['Half pipes', [0.6, 0.68], 'N V N<30 V N V N>30 V N', 'Up one side, over, and up the other.'],
      ['Infinity', [0.62, 0.72], 'N N<30 nN N<30 H4 N N>30 nN N>30 jN N*1.3 N', 'A figure of eight, all the way home.'],
    ],
  },
  // Rooms with two tricks and two colours each.
  pr2: {
    tier: 4, stages: true, tries: [2.5, 11], about: 'Fourteen rooms, two tricks and two colours each',
    acts: [
      ['Red and amber', [0.28, 0.36], 'P N lN nN V N', 'Left, then straight through the slot.'],
      ['Orange and blue', [0.36, 0.44], 'N N<25 V N>25 V N', 'Bend, tunnel, bend, tunnel. Stay smooth.'],
      ['Yellow and violet', [0.4, 0.48], 'V N>30 N nN V N', 'Turn in the air. Then thread the slot.'],
      ['Lime and pink', [0.42, 0.5], 'N [ ] n] [ N V N', 'Left, right, through, right, left.'],
      ['Green and red', [0.44, 0.52], 'N H4 V H5 N lN N', 'Blocks, a tunnel, more blocks.'],
      ['Teal and orange', [0.46, 0.54], 'N nN lN nN rN N V N', 'Two slots, and never a straight line between.'],
      ['Cyan and yellow', [0.48, 0.56], 'T nT lF N V N', 'Two lanes, all the way. Pick a side early.'],
      ['Blue and lime', [0.5, 0.58], 'N M nM lM N M N', 'Nothing here will keep still.'],
      ['Indigo and gold', [0.52, 0.6], 'N N<30 N<30 V N>30 N>30 N', 'All the way round. And back again.'],
      ['Violet and mint', [0.54, 0.62], 'W lW nN rW N V N', 'Points that run out. Get off high.'],
      ['Magenta and cyan', [0.58, 0.66], 'B jN nN jN nN N', 'Speed, a jump, a slot. Twice.'],
      ['Amber and azure', [0.6, 0.67], 'N D N<30 V D N>30 N', 'Pick up speed, then bend. Twice.'],
      ['Rose and jade', [0.6, 0.68], 'V H5 M nN lN N', 'Blocks, a slider, and a slot.'],
      ['Black and white', [0.6, 0.7], 'N nN [ ] V H4 N<30 jN N*1.3 N', 'Every trick there is.'],
    ],
  },
  // Three tricks to a room, and no colour at all until the last one.
  pr5: {
    tier: 5, stages: true, tries: [5, 20], about: 'Eighteen rooms with the lights out, three tricks each. The colour is at the end',
    acts: [
      ['Lights out', [0.5, 0.58], 'P N nN lN rN N', 'Slot, left, right. This is the easy one.'],
      ['Clockwork', [0.54, 0.62], 'N lM nN rM V N nN N', 'Wait for nothing. Aim ahead of it.'],
      ['The bend', [0.56, 0.64], 'N N<35 H5 N nN N', 'Turn, bounce, thread.'],
      ['Walls', [0.58, 0.66], 'V [ nN ] lW N', 'Left wall, slot, right wall, needle.'],
      ['Slingshot', [0.6, 0.68], 'B jN N<35 V M N', 'Spend all of it, then turn while you fly.'],
      ['Zigzag', [0.62, 0.7], 'N lN nN rN nN lN nV N', 'Side to side, through the middle.'],
      ['Needle row', [0.64, 0.72], 'N nN nN lN nN rN N', 'Slot after slot. Line up two at a time.'],
      ['Backstairs', [0.65, 0.73], 'N S hS lS hS N N', 'Up, up, up, and over.'],
      ['Doubles', [0.66, 0.74], 'T lF rT T nN H6 N', 'Two lanes until the slot. Then none.'],
      ['Pendulum', [0.67, 0.75], 'N lM nN rM N>35 M N', 'They swing, and then the way does too.'],
      ['Morse', [0.68, 0.76], 'N H5 N H5 lN nN mH4 N', 'Short, long, short. One of them moves.'],
      ['Razor', [0.7, 0.78], 'N lW nN rW W N N', 'Every ramp runs out. Leave early.'],
      ['About face', [0.72, 0.8], 'N N<35 nN N>35 N V N', 'One way, through the slot, and back.'],
      ['Overdrive', [0.73, 0.81], 'B nN jN D jN nN N', 'Never let go of the speed.'],
      ['The weave', [0.74, 0.82], 'N N<30 nN N>30 nN M N', 'Left, through, right, through, and mind the last one.'],
      ['Static', [0.75, 0.83], 'N mH5 lW nN rM nN N', 'Nothing here is where you left it.'],
      ['Long way round', [0.76, 0.84], 'N D N>35 N<35 V nW N', 'Speed up, turn, turn back, thread.'],
      ['Every colour', [0.78, 0.88], 'N nN [ ] V H5 N<35 M jN nN N*1.3 N', 'All of it. Bring the lights back.'],
    ],
  },
  // A sunset that goes out along the way, from white heat to the last blue.
  aft: {
    tier: 3, tries: [2.5, 10], about: 'The last light goes out as you ride: slots, long drops, bare walls, and then the dark',
    acts: [
      ['White heat', [0.3, 0.38], 'P N lN V rN N lN V N'],
      ['Gold', [0.42, 0.5], 'N nN lN nN V N rN nN N'],
      ['Copper', [0.44, 0.54], 'V [ ] [ N ] [ V N'],
      ['Furnace', [0.46, 0.56], 'N D*2 D N lW N D V N'],
      ['Embers', [0.48, 0.58], 'N H5 lN mH4 rN H5 V N'],
      ['Red shift', [0.5, 0.6], 'N<30 N>30 nN V N<25 W N>25 N'],
      ['Rose', [0.54, 0.64], 'V T lF rT N hS hS lS N V N'],
      ['Afterimage', [0.56, 0.66], 'N M nN lM rM [ N lM nN N'],
      ['Violet hour', [0.6, 0.7], 'B jN jN lW rW N D jN N'],
      ['The slope', [0.62, 0.72], 'N D*2.5 [ ] D nN N'],
      ['Last blue', [0.65, 0.75], 'W N>25 W<25 nN H6 lN W nN N'],
      ['Lights out', [0.68, 0.78], 'D*2 ] [ M lW nN jN rW H6 nN N*1.3 N'],
    ],
  },
  // Tier 4. Red canyons at sunset: long drops, and long roads between them.
  emb: {
    tier: 4, tries: [4, 16], about: 'Great drops, long roads and gates of dark glass',
    acts: [
      ['Kindling', [0.5, 0.58], 'P D N lN rN V D N'],
      ['First heat', [0.55, 0.64], 'N S V hS lN rV N'],
      ['Switchbacks', [0.58, 0.66], 'N<25 N>25 V N>25 N<30 N'],
      ['The mesa', [0.6, 0.68], 'N D [ ] nN lW D rN N'],
      ['Coal seam', [0.62, 0.7], 'V H6 lW N mH5 rW V N'],
      ['Hawk road', [0.64, 0.72], 'N N<20 N>20 lN nW jN nN N'],
      ['Rockfall', [0.66, 0.74], 'N D S hS lS D rS hS M N'],
      ['The narrows', [0.68, 0.76], 'N nN lW nN rW nW N'],
      ['Burning bridge', [0.7, 0.78], 'B H6 N M nV lM rN N'],
      ['Split moon', [0.7, 0.8], 'T lF nT jN rF D N>25 N'],
      ['Dust devil', [0.72, 0.8], 'N N<20 nN>20 N<20 lW nN N'],
      ['Firebreak', [0.74, 0.82], 'N D N<25 N>25 W hS S mH6 N'],
      ['Hundred degrees', [0.76, 0.84], 'B D nM lW rW jN nV H7<50 N'],
      ['Burn out', [0.78, 0.86], 'N D*2.5 nN lW [ nN ] M D H6 rW nN jN N*1.3 N'],
    ],
  },
  // Open plains under a turning sky. Things swing, turn and come loose, and
  // more of them the closer the storm is.
  sto: {
    tier: 4, tries: [4, 16], about: 'Everything the storm has torn loose, all the way into the eye of it',
    acts: [
      ['Wind chime', [0.5, 0.58], 'P N lN V mN rN N'],
      ['Front line', [0.55, 0.64], 'N nN rN mV lN nN N'],
      ['The crossroads', [0.58, 0.66], 'T lF mT N rF N'],
      ['Open range', [0.6, 0.68], 'B fN fV fN jN N'],
      ['Barn dance', [0.62, 0.7], 'V mM N lM nN mH5 V N'],
      ['Power lines', [0.64, 0.72], 'N nW lN nW rW rN W N'],
      ['Hailstones', [0.66, 0.74], 'N H6 lN H7>40 nV mH5 N'],
      ['The windmills', [0.68, 0.76], 'N nM N mW nM V N'],
      ['Cattle gate', [0.7, 0.78], 'N [ n] [ N nV lW ] N'],
      ['Siren', [0.7, 0.8], 'B N<20 N>20 nM fN W N'],
      ['Supercell', [0.72, 0.8], 'N D N<20 nN>20 N<20 lW mM N'],
      ['The funnel', [0.74, 0.82], 'N lW mN rW nN jN N'],
      ['Debris', [0.76, 0.84], 'V mM mH6 lW rM hS S nN N'],
      ['Eye of the storm', [0.78, 0.86], 'B D*2 W nM nN nV H6 lW rW jN N*1.3 N'],
    ],
  },
  // Tier 5 asks for all of it at once, in long parts. An old city in the hills:
  // walls, stairs, broken bridges and bell towers. Nothing helps, nothing blows:
  // it is all in the hands.
  old: {
    tier: 5, tries: [6, 26], about: 'An empire of walls, stairs and broken bridges, with nothing to help you',
    acts: [
      ['Warm stone', [0.6, 0.66], 'P N V lN rN W V N'],
      ['The goat path', [0.64, 0.72], 'N lS hS rS lW hS rN S N'],
      ['The aqueduct', [0.66, 0.74], 'N [ ] lW [ V rW ] [ N'],
      ['Fallen columns', [0.68, 0.76], 'V H6 lN W mH5 rW H6<40 N'],
      ['The cistern', [0.7, 0.78], 'N nN V lW nW ] [ W N'],
      ['Watchtower', [0.72, 0.8], 'S hS hS lW rS hS M hS N'],
      ['The triple gate', [0.72, 0.8], 'N nT lF [ T rF ] nN lT N'],
      ['Sundial', [0.74, 0.82], 'N<30 N>30 W N>30 lM V N'],
      ['The bell tower', [0.75, 0.84], 'N D M lW rM hS mH6 M N'],
      ['Colonnade', [0.76, 0.85], 'N [ N<25 ] N>25 [ nW ] lW [ N'],
      ['The crypt', [0.78, 0.86], 'N D V lW V rW mH6 V W N'],
      ['Parapet', [0.8, 0.87], 'N W lW rW hS lW rS hS W N'],
      ['Buttress road', [0.8, 0.88], 'N ] [ nN ] M [ W N'],
      ['The broken bridge', [0.82, 0.89], 'B fN H7 fW jN H7>50 jN rW N'],
      ['Catacombs', [0.84, 0.9], 'V nW lW rM V mH6<40 [ ] N'],
      ['Siege', [0.85, 0.92], 'N D T<20 lM rW hS lF W nN M N'],
      ['Sack of the city', [0.86, 0.94], 'B N<25 W>25 mH7 lW [ ] rM hS lS W N'],
      ['Empire road', [0.88, 0.96], 'N D*2.5 W lW T nN ] [ mH7 rW hS lM W jN N*1.3 N'],
    ],
  },
  // And a mountain that is going off: moving rock, thin ledges, great drops.
  vol: {
    tier: 5, tries: [6, 22], about: 'Up a mountain while it erupts: moving rock, thin ledges, falling ash and one last dive',
    acts: [
      ['Base camp', [0.6, 0.66], 'P B N lN nV rW N'],
      ['Black sand', [0.64, 0.72], 'N mN lW nV rN rW N N'],
      ['Lava tube', [0.66, 0.74], 'V nV V nN lW V nV N'],
      ['Tremor', [0.68, 0.76], 'N M lW nM rN mH6 M N'],
      ['The vents', [0.7, 0.78], 'B nN lW nN<25 N>25 nM nV N'],
      ['Obsidian', [0.72, 0.8], 'N [ W ] lW n[ ] rW W N'],
      ['Cinder cone', [0.72, 0.8], 'N D jN N<20 nN>20 N<20 nN W N'],
      ['Pumice', [0.74, 0.82], 'V H7 nN mH6 lW H6<40 rN N'],
      ['Seismograph', [0.75, 0.84], 'N N<30 N>30 lW rM N<30 N>30 M N'],
      ['Ash fall', [0.76, 0.85], 'B mW lM N<20 nW mV rM W N'],
      ['Fault line', [0.78, 0.86], 'N D lF T nF D rF W N'],
      ['Lightning rod', [0.8, 0.87], 'S hS lS lW hS S nM hS N'],
      ['Crater rim', [0.8, 0.88], 'B lW nN nV jN lM rW N'],
      ['Heat haze', [0.82, 0.89], 'N nW lW M nN [ ] rW N'],
      ['The chimney', [0.84, 0.9], 'N D nN D nW M D lW N'],
      ['Eruption', [0.85, 0.92], 'B M mH7 rW jN lM W H7 N'],
      ['Ring of fire', [0.86, 0.94], 'N lW nW lW M N rW W N'],
      ['Ground zero', [0.88, 0.96], 'N D*3 nN lW nM [ ] mH7 rW lM nW D W nV rW jN N*1.3 N'],
    ],
  },
  // Eight worlds of coloured blocks, each a place that people already know (src/looks/toybox.js).
  // A day at the pool: the easiest one, wide and wet.
  poo: {
    tier: 1, stages: true, tries: [1.1, 2.2], about: 'Slides, ducks and diving boards on the first day of summer',
    acts: [
      ['Front gate', [0.02, 0.08], 'P N*1.3 N N', 'No running. Leave from the very end.'],
      ['Changing rooms', [0.05, 0.12], 'N lN rN N', 'Left, right, middle. Mind the wet floor.'],
      ['Paddling pool', [0.08, 0.15], 'N H3 N V', 'Bounce across. All you do is aim.'],
      ['Swimming lanes', [0.11, 0.18], 'N T V N', 'Two lanes. Pick either.'],
      ['Rubber ducks', [0.13, 0.2], 'N rN V lN N', 'Around the ducks, one side at a time.'],
      ['The big slide', [0.16, 0.23], 'N V D V N', 'Down the tube. Ride up one side of it.'],
      ['Snack bar', [0.18, 0.25], 'N [ ] N', 'Walls have one side. Cross over in the air.'],
      ['Wave machine', [0.21, 0.28], 'N H4 N rN N', 'Over the waves, then right.'],
      ['Diving boards', [0.24, 0.31], 'N D*2 jN N', 'Off the top board. Carry the speed across.'],
      ['Last swim', [0.27, 0.36], 'N V nN lN V N*1.3 N', 'One more go before they close.'],
    ],
  },
  // A sandy town with two sites and a long way round.
  dus: {
    tier: 2, stages: true, tries: [1.3, 4], about: 'A sandy town, two sites and one long way round',
    acts: [
      ['The ramp down', [0.1, 0.16], 'P N*1.3 N lN N', 'Everyone runs this way first. Be quicker.'],
      ['Outside long', [0.13, 0.2], 'N rN V N', 'Right, and into the doorway.'],
      ['Double doors', [0.16, 0.22], 'N nN V N nN N', 'Two sets of doors. Thread both.'],
      ['The pit', [0.18, 0.25], 'N V D S N', 'Drop in, then get back up.'],
      ['Long', [0.21, 0.28], 'B N jN V N', 'Stripes make you faster. Then one long jump.'],
      ['The car', [0.24, 0.31], 'N ] [ ] N', 'Around it. Right, left, right.'],
      ['Site A', [0.27, 0.34], 'N H4 lN rN N', 'Over the crates.'],
      ['Short', [0.29, 0.36], 'N S lS S rN N', 'Up the stairs, short ones.'],
      ['Mid doors', [0.31, 0.38], 'N nN V nN N', 'Straight through the gap. Do not slow down.'],
      ['Tunnels', [0.33, 0.4], 'V lV V rV N', 'Dark in there. Stay high on the walls.'],
      ['The window', [0.36, 0.43], 'N hS nN D N', 'Up, through the hole, and down.'],
      ['Site B', [0.4, 0.48], 'N lN H4 nN D*2 jN N*1.3 N', 'Everything you have. Forty seconds left.'],
    ],
  },
  // A school in a castle, where the stairs will not keep still.
  owl: {
    tier: 2, steep: true, stages: true, tries: [1.3, 4], about: 'A school for wizards: candles, brooms, and stairs that change their mind',
    acts: [
      ['The hidden platform', [0.1, 0.16], 'P N lN rN N', 'Straight at the wall. It opens.'],
      ['The night train', [0.13, 0.2], 'N V jN N', 'Over the viaduct, all steam.'],
      ['Boats on the lake', [0.16, 0.22], 'N H3 lN N', 'Hop from boat to boat.'],
      ['The great hall', [0.18, 0.25], 'V nN V N', 'Between the candles.'],
      ['Moving stairs', [0.21, 0.28], 'N M lM N', 'They swing. Aim for where they will be.'],
      ['Four houses', [0.24, 0.31], 'lN rN lN N', 'Red, green, gold, blue.'],
      ['The potion cellar', [0.27, 0.34], 'V D V N nN N', 'Down the steps, and do not spill any.'],
      ['The owl tower', [0.29, 0.36], 'N hS lS hS N', 'Climb. Leave high every time.'],
      ['Broom practice', [0.31, 0.38], 'B nN rN nN lN N', 'Through the hoops.'],
      ['The dark forest', [0.33, 0.41], 'N ] [ rN [ ] N', 'Trees on both sides. Keep crossing.'],
      ['Giant chess', [0.36, 0.44], 'N H4 lF V N', 'Square to square. Then choose.'],
      ['The last spell', [0.4, 0.48], 'N nN lM rN D*2 jN N*1.3 N', 'Say it loud.'],
    ],
  },
  // A night out, from the queue to the last dance. Everything in it keeps to the beat (src/beat.js).
  dis: {
    tier: 2, steep: true, stages: true, tries: [1.3, 4], about: 'A night out where every light keeps to the beat, and you fly through the mirror ball',
    acts: [
      ['The queue', [0.1, 0.16], 'P N*1.3 lN N', 'You are on the list. Walk right in.'],
      ['Cloakroom', [0.13, 0.2], 'N rN V N', 'Leave your coat on the right.'],
      ['The dance floor', [0.16, 0.22], 'N H4 lN N', 'Tile to tile, on the beat.'],
      ['The jukebox', [0.18, 0.25], 'N V nN N', 'Pick a side. Both are good.'],
      ['Roller rink', [0.21, 0.28], 'V D V rN N', 'Roll down, and roll back up.'],
      ['Speaker stacks', [0.24, 0.31], 'N ] [ N', 'Bounce from wall to wall.'],
      ['Platform shoes', [0.27, 0.34], 'N hS lS S N', 'One big step at a time.'],
      ['Seven inches', [0.29, 0.36], 'B N jN V N', 'Stripes make you faster. Jump the record.'],
      ['Laser hall', [0.31, 0.38], 'N nN rN nN N', 'Between the beams.'],
      ['The mirror ball', [0.33, 0.4], 'N V N jN N', 'There is a hole in it. Go through.'],
      ['Conga line', [0.36, 0.43], 'N M lM N', 'It moves. Join in.'],
      ['Last dance', [0.4, 0.48], 'N lN H4 nN D*2 jN N*1.3 N', 'They are playing your song.'],
    ],
  },
  // A castle in the French hills, all stone and vines.
  cob: {
    tier: 3, stages: true, tries: [2.5, 10], about: 'A castle in the vineyards: a long drop, a small chapel and a very old dragon',
    acts: [
      ['The vineyard', [0.3, 0.38], 'P N lN N rN lN V rN N', 'Row by row. Turn before you leave.'],
      ['Hay carts', [0.36, 0.44], 'N H4 rN N H4 lN V N', 'Soft landings, all of them.'],
      ['The gatehouse', [0.4, 0.48], 'N nN V nN N lN nN N', 'Under one gate after the other.'],
      ['The drop', [0.42, 0.5], 'N lN D N D*1.6 jN V N', 'The quick way in. Once you go, you go.'],
      ['Long halls', [0.45, 0.53], 'V lV N rV N nV lN N', 'High on the walls, corner after corner.'],
      ['The knight', [0.48, 0.56], 'N ] [ N nN ] [ V N', 'Ride around the statue.'],
      ['Chicken coop', [0.5, 0.58], 'N S lS rS N H5 lN N', 'Short steps. Do not wake them.'],
      ['Fountain court', [0.52, 0.6], 'N N<30 V N N>30 nN V N', 'Round the water and back.'],
      ['The chapel', [0.55, 0.63], 'V nN hS N nN lN V N', 'Quiet. Through the narrow window.'],
      ['The broken bridge', [0.58, 0.66], 'B jN lW N jN rW V N', 'What is left of it.'],
      ['Tapestries', [0.6, 0.68], 'N T lF T N nN rN N', 'Behind them there is another way.'],
      ['The dragon', [0.62, 0.72], 'N lN nN V D N jN N nN V N*1.3 N', 'Gold scales and all. Do not stop to look.'],
    ],
  },
  // The table, the lake and the sword.
  cam: {
    tier: 3, stages: true, tries: [2.5, 10], about: 'The sword, the lake, the table and the long road to the cup',
    acts: [
      ['The sword in the stone', [0.3, 0.38], 'P N N lN rN V nN N', 'Whoever gets past this one is king.'],
      ['The road to court', [0.36, 0.44], 'N rN V lN N rN V N', 'Banners all the way.'],
      ['The drawbridge', [0.4, 0.48], 'N jN nN N jN V lN N', 'It is up. Go over.'],
      ['The round table', [0.42, 0.5], 'N N<30 N>30 V N<30 N rN N', 'Round it goes. No seat is the first.'],
      ['The tournament', [0.45, 0.53], 'B N jN nN N B jN V N', 'Lances down. Straight at the gap.'],
      ['The wizard\'s tower', [0.48, 0.56], 'N S hS lS hS rN V N', 'He lives at the top. Of course he does.'],
      ['The lady of the lake', [0.5, 0.58], 'N H5 lN V rN H5 V N', 'Stone to stone. She is watching.'],
      ['The green knight', [0.52, 0.6], 'N ] nN [ N V lW N', 'One swing each. Yours comes first.'],
      ['Two dragons', [0.55, 0.63], 'N lM N rM V lM nN N', 'The red one and the white one. Go between.'],
      ['The wasteland', [0.58, 0.66], 'N W lW N nN rW V N', 'Thin ground. Get off high.'],
      ['The empty chapel', [0.6, 0.68], 'V D N nN V [ ] N', 'Down, through, left, right.'],
      ['The cup', [0.62, 0.72], 'N lF rT nN V H5 N D*2 jN N*1.3 N', 'Choose the plain one.'],
    ],
  },
  // The pool again, after closing time, when somebody here is lying.
  ttp: {
    tier: 3, stages: true, tries: [2.5, 10], about: 'The pool after closing time. One of you is not who they say they are',
    acts: [
      ['Lights out', [0.3, 0.38], 'P N rN N lN nN V N', 'The gate was open. That is odd.'],
      ['Reception', [0.36, 0.44], 'N [ ] N nN [ V N', 'Nobody at the desk. Keep to the walls.'],
      ['Wet floor', [0.4, 0.48], 'N lW rN V lW N rN N', 'It gets thin and it is slippery.'],
      ['The changing room', [0.42, 0.5], 'V nN lV N nN rN N', 'Somebody has let the water in.'],
      ['The deep end', [0.45, 0.53], 'N D*1.6 V N D lN N', 'How deep is it? Go and see.'],
      ['Crossfire', [0.48, 0.56], 'N ] H5 [ N lN rN N', 'Never go in a straight line.'],
      ['The pump room', [0.5, 0.58], 'N M nN lM N rM N', 'The pistons are still going.'],
      ['Radar', [0.52, 0.6], 'N N>30 N nN N<30 V N', 'A green dot, behind you.'],
      ['The slide at night', [0.55, 0.63], 'V D lV rV N jN V N', 'There is something at the bottom.'],
      ['The secret door', [0.58, 0.66], 'N nN N nN hS nN V N', 'Only one of you knew about it.'],
      ['The test', [0.6, 0.68], 'T lF N nN rT N H5 N', 'Green is good. Red is not.'],
      ['Last one standing', [0.62, 0.72], 'B jN nN N lM ] [ D jN N*1.3 N', 'It was you all along.'],
    ],
  },
  // Dug by dwarves, who dug too deep, as they do.
  dwa: {
    tier: 4, stages: true, tries: [2.5, 11], about: 'Strike the earth: from the wagon to the magma, and it all ends badly',
    acts: [
      ['Strike the earth', [0.28, 0.36], 'P N N rN V lN N', 'Seven dwarves, one wagon, one pickaxe.'],
      ['The trade depot', [0.36, 0.44], 'N H4 lN rN H4 N', 'Bins and barrels. The elves are upset.'],
      ['The great stairwell', [0.4, 0.48], 'N S hS lS hS rS N', 'Every fort has one. Leave high.'],
      ['Mushroom farm', [0.42, 0.5], 'N lN nN rN V nN N', 'Plump and purple. In between them.'],
      ['The brewery', [0.44, 0.52], 'N H5 lM N rM N', 'The barrels roll. So do the dwarves.'],
      ['The underground river', [0.46, 0.54], 'V lV jN V rV N', 'High on the banks. Mind the carp.'],
      ['Weapon traps', [0.48, 0.56], 'N nN M nN M nN N', 'Wait for nothing. Aim ahead of it.'],
      ['A strange mood', [0.5, 0.58], 'N N<30 V N>30 lW nN N', 'He wants bones, silk and shiny things.'],
      ['Goblin siege', [0.52, 0.6], 'B jN ] [ nN ] [ N', 'Raise the bridge. Go over it.'],
      ['The crystal caves', [0.54, 0.62], 'N W lW nN rW lN N', 'Points that run out. Get off high.'],
      ['Blue metal', [0.58, 0.66], 'N D nN D lN nN N', 'Straight down the vein. It is so shiny.'],
      ['The magma sea', [0.6, 0.67], 'N H5 rN mH4 lW N', 'Hop. Do not look down.'],
      ['Too deep', [0.6, 0.68], 'V D*2 jN nN lM rM N', 'Something is awake down here.'],
      ['Losing is fun', [0.6, 0.7], 'N nN [ ] lM H5 D jN nN N*1.3 N', 'All of it. Your fort has crumbled to its end.'],
    ],
  },
  // A wheel that turns, a thread for every life, and a wind that is not the beginning.
  whe: {
    tier: 4, stages: true, tries: [2.5, 11], about: 'The wheel turns: a village, a white tower, a road in the dark and a very last battle',
    acts: [
      ['A wind rose', [0.28, 0.36], 'P N lN rN V N N', 'It was not the beginning. It was a beginning.'],
      ['The village inn', [0.36, 0.44], 'N V rN nN lN N', 'Something is coming down the road.'],
      ['The ferry', [0.4, 0.48], 'N H4 lN H5 N', 'Cut the rope. Keep hopping.'],
      ['The dead city', [0.42, 0.5], 'N [ nN ] N [ N', 'Touch nothing. Stay out of the shadows.'],
      ['The dark ways', [0.44, 0.52], 'N nN jN lW nN N', 'Bridges with no ends. A wind in the dark.'],
      ['The eye', [0.46, 0.54], 'N N<30 V N>30 nN N', 'Green in the middle of nothing.'],
      ['The hunt', [0.48, 0.56], 'B jN N lN jN rN N', 'After the horn. They ride at night.'],
      ['The white tower', [0.5, 0.58], 'N S hS lS hS rS hS N', 'Seven colors, one stair.'],
      ['The spear wall', [0.52, 0.6], 'N ] [ nN lW rW N', 'Thin and sharp. Get off high.'],
      ['The dream', [0.54, 0.62], 'N lM V rM N lM N', 'Nothing here stays where it is.'],
      ['The red desert', [0.58, 0.66], 'V D N nN D rN N', 'Three days without water.'],
      ['Cleansing', [0.6, 0.67], 'N T lF nT rF nN N', 'Two halves. Change sides on the way.'],
      ['The mountain', [0.6, 0.68], 'N hS W lW D*2 jN N', 'Up its broken side, and off.'],
      ['The last battle', [0.6, 0.7], 'N nN lM H5 ] [ D N<30 jN nN N*1.3 N', 'Let the wheel turn.'],
    ],
  },
  ...WILD,
};

/**
 * A world's map as a level, or nothing while it is not built yet. Where falls go
 * back to the start of a part, scripts/maps.mjs has settled how hard each ramp is.
 */
export function mapOf(place, asPlanned = false) {
  const map = MAPS[place.key];
  if (!map) return null;
  const moves = map.acts.map(([, , ramps]) => ramps.split(' '));
  return {
    ...mapsMade[place.key], id: `${place.key}-map`, place: place.key, theme: 'saltwind', name: place.name, about: map.about, tier: map.tier, big: true, demo: !!map.demo, free: !map.capped, capped: !!map.capped, steep: !!map.steep, stages: !!map.stages,
    ...(WILD[place.key] && { style: map.style, sprint: !!map.sprint, routes: !!map.routes, ground: map.ground, twin: map.twin }),
    recipe: moves.flat().join(' '),
    hards: (!asPlanned && mapsMade[place.key]?.hards) || moves.flatMap((list, a) => list.map((_, i) => map.acts[a][1][0] + ((map.acts[a][1][1] - map.acts[a][1][0]) * i) / Math.max(1, list.length - 1))),
    acts: map.acts.map(([name, , , say], a) => ({ name, say, from: moves.slice(0, a).flat().length })),
  };
}
