// The big maps: one long course for each world, written by hand. Every world is
// a tier, from 1, which twenty minutes of learning to surf will beat, to 5, a
// project of several days.
// A map is a list of acts: a name, how hard it is from its first ramp to its
// last, and its ramps, in the language of levels.js. After changing one, run
//   node scripts/maps.mjs sky
// which sizes the ramps, proves that the map can be ridden without a fall, counts
// how often a person would fall, and writes src/mapsmade.js.
import { mapsMade } from './mapsmade.js';

export const TIERS = [
  { n: 1, about: 'Beaten with 20 minutes of learning to surf' },
  { n: 2, about: 'An evening' },
  { n: 3, about: 'Several sessions' },
  { n: 4, about: 'A day or two' },
  { n: 5, about: 'A project of several days' },
];

export const MAPS = {
  // Round and wide. It ends with one great dive after everything else was gentle.
  sky: {
    tier: 1, about: 'Wide banks, one great spiral and a dive into the evening',
    acts: [
      ['Cloud harbour', [0, 0], 'P N*1.4 <70 N V*1.3'],
      ['The orchard', [0.02, 0.08], 'lN rN lN V >60 N'],
      ['Round the windmill', [0.08, 0.12], 'V (360 N'],
      ['Stepping stones', [0.12, 0.2], 'H3 N H4 V'],
      ['Skylark road', [0.15, 0.25], '>80*1.2 <90 >70 <60 N'],
      ['The market forks', [0.2, 0.28], 'T N F N'],
      ['The long dive', [0.2, 0.2], 'D*3 V*1.4 fN'],
      ['Evening gold', [0.25, 0.35], 'B >120*1.2 lN rN N V*1.3 N N'],
    ],
  },
  // Walls and stairs in a white city: every act is a piece of a building.
  arc: {
    tier: 1, about: 'Colonnades, stairs and half circles through a white city',
    acts: [
      ['The gate', [0, 0], 'P N N >60 V'],
      ['The colonnade', [0.05, 0.12], '[ N ] N [ V'],
      ['Half moon', [0.1, 0.15], '<180*1.2 N'],
      ['The stairs', [0.12, 0.2], 'S S hS N S hS V'],
      ['The courtyard', [0.15, 0.22], 'T T >90 H4 N'],
      ['The rotunda', [0.2, 0.25], 'V )360 N'],
      ['High windows', [0.25, 0.32], '[ ] N<15 N>15 V'],
      ['Last light', [0.28, 0.38], 'D*2 <120 T [ N ] N*1.4 N'],
    ],
  },
  // Drums, steps and a dragon: the same few beats come back faster every time.
  fes: {
    tier: 2, about: 'Lantern blocks, nine tiers of steps and the dragon',
    acts: [
      ['Paper light', [0.05, 0.12], 'P N <60 B N V'],
      ['First drum', [0.15, 0.22], 'H3 lN rN H4 V'],
      ['Up the river', [0.2, 0.3], '>70 <90 >80 <60 N'],
      ['The ferryman', [0.25, 0.35], 'M V lM N'],
      ['Nine tiers', [0.25, 0.4], 'S hS lS S hS rS N S hS lS V'],
      ['The dragon', [0.35, 0.42], '(360 >110 <80 N H4>40 V'],
      ['Long table', [0.38, 0.46], 'T [ N ] T N'],
      ['Second drum', [0.42, 0.5], 'B H5 lN mH4 V'],
      ['A thousand lanterns', [0.42, 0.55], 'D*2.5 V <100 lN rN >120 H4 N*1.3 N'],
    ],
  },
  // All about speed: striped ramps, then somewhere to use it.
  neo: {
    tier: 2, about: 'Striped ramps, flat out from dusk to dawn',
    acts: [
      ['Rush hour', [0.05, 0.12], 'P B N >70 B V N'],
      ['The expressway', [0.18, 0.28], 'B <80 >90 <60 >70 N'],
      ['Toll road', [0.22, 0.32], 'F N lF N rF V'],
      ['Rooftops', [0.32, 0.42], 'N<20 N>20 lN H4 N>25 N<25 N'],
      ['The interchange', [0.36, 0.44], 'B )360 V <120 N'],
      ['Freight lift', [0.42, 0.5], 'M N rM lN V'],
      ['Off the bridge', [0.35, 0.45], 'B D*2.5 N B fN N'],
      ['Third rail', [0.46, 0.54], 'W lN rW N H5 N'],
      ['Dawn', [0.5, 0.6], 'B >90 <110 B T lN rN F <70 N*1.3 N'],
    ],
  },
  // Out from the harbour, into the weather, round the lighthouse and home.
  sal: {
    tier: 2, about: 'Long flights over open water, round the lighthouse and home',
    acts: [
      ['Calm sea', [0.05, 0.12], 'P N*1.4 lN rN <70 N >80*1.2 N'],
      ['Gannet cliffs', [0.18, 0.26], 'D*1.5 fN V fN N'],
      ['The breakwater', [0.22, 0.32], '[ N ] H4 N ] [ V'],
      ['The bay', [0.28, 0.36], '<180*1.2 W N rW V'],
      ['Moored boats', [0.32, 0.4], 'M N lM rN T <90 F N'],
      ['Round the lighthouse', [0.35, 0.42], '(360 N >100 N'],
      ['Squall', [0.4, 0.5], 'B fN lW rN V fN N>20 N'],
      ['Seven rocks', [0.42, 0.5], 'H5 N mH4 V >110 <60 W N'],
      ['Home', [0.45, 0.54], 'D*2.5 >120 <80 fN lN rN T N*1.3 N'],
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
      ['Two towers', [0.48, 0.58], 'T N lF N T <90 rF N'],
      ['Orbit', [0.5, 0.58], 'B (360 N )360 V'],
      ['Umbilical', [0.52, 0.62], 'N lW N rW fN >60 W N'],
      ['Stage separation', [0.56, 0.66], 'D N S hS N D lS rS N'],
      ['Max Q', [0.58, 0.68], 'B <110 >110 B fN N>25 N<25 N'],
      ['Downrange', [0.6, 0.7], 'N mH5 fN V H6>50 lN N'],
      ['Re-entry', [0.62, 0.72], 'D*2.5 >120 <120 M lW N rN'],
      ['Splashdown', [0.65, 0.75], 'B N<20 T hS N lW mH5 rN <150 N'],
      ['Moonshot', [0.68, 0.78], 'B N D*3 V fN lM N rW H6 N*1.3 N'],
    ],
  },
  // Down through a drowned city: gates, stairs and currents, then the throne.
  kin: {
    tier: 3, tries: [2.5, 10], about: 'Gates, drowned stairs and currents, down to the throne of tides',
    acts: [
      ['The shallows', [0.3, 0.38], 'P N V <80 rN V N'],
      ['Coral gate', [0.42, 0.5], '[ ] N [ V ] N'],
      ['Drowned stairs', [0.44, 0.54], 'N S hS N <70 lS rS N hS N'],
      ['The current', [0.48, 0.58], '<120 >120 <70 >70 V N'],
      ['Turtle road', [0.5, 0.58], 'V H5 lN M rN V N'],
      ['Nautilus', [0.52, 0.6], 'N (360 lW rN W V N'],
      ['Mermaid lane', [0.55, 0.65], 'lW N rW [ N>25 ] N<25 N'],
      ['The angler', [0.58, 0.68], 'V mH4 [ ] N mH5 lN N'],
      ['The trench', [0.6, 0.7], 'D*2.5 N V [ ] N D N'],
      ['Pressure', [0.62, 0.72], 'W N T lF N rW <150 T N'],
      ['The throne stairs', [0.65, 0.75], 'S hS lS N hS rS H5>60 hS N'],
      ['Throne of tides', [0.68, 0.78], 'D*2 )360 ] [ M lW N rW H6 >110 N*1.3 N'],
    ],
  },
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
    ...mapsMade[place.key], id: `${place.key}-map`, place: place.key, theme: 'saltwind', name: place.name, about: map.about, tier: map.tier, big: true,
    recipe: moves.flat().join(' '),
    hards: (!asPlanned && mapsMade[place.key]?.hards) || moves.flatMap((list, a) => list.map((_, i) => map.acts[a][1][0] + ((map.acts[a][1][1] - map.acts[a][1][0]) * i) / Math.max(1, list.length - 1))),
    acts: map.acts.map(([name], a) => ({ name, from: moves.slice(0, a).flat().length })),
  };
}
