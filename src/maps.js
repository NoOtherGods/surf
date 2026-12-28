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
  // Tier 4 brings the air into it. Red canyons at sunset: long drops, and hot air
  // that carries flights far longer than they look.
  emb: {
    tier: 4, tries: [4, 16], about: 'Long drops, hot rising air and a canyon that never runs straight',
    acts: [
      ['Kindling', [0.5, 0.58], 'P D N <80 rN V D N'],
      ['Rising heat', [0.55, 0.64], 'N uN V uN lN uV N'],
      ['Switchbacks', [0.58, 0.66], '<90 >90 <70 >110 V <60 >60 N'],
      ['The mesa', [0.6, 0.68], 'D [ ] uN lW D rN N'],
      ['Coal seam', [0.62, 0.7], 'V H6 lW N mH5 rW V N'],
      ['Hawk road', [0.64, 0.72], 'N uN<20 uN>20 lN uW <90 uN N'],
      ['Rockfall', [0.66, 0.74], 'D S hS lS D rS hS M N'],
      ['The narrows', [0.68, 0.76], '[ ] [ V lW rW ] [ N'],
      ['Burning bridge', [0.7, 0.78], 'B uH6 N M uV lM rN N'],
      ['Split moon', [0.7, 0.8], 'T lF uT <120 rF D N>25 N'],
      ['Dust devil', [0.72, 0.8], '(360 uN )360 lW uN N'],
      ['Firebreak', [0.74, 0.82], 'D N<25 uN>25 W hS uS mH6 <90 N'],
      ['Hundred degrees', [0.76, 0.84], 'B D uM lW rW >150 uV H7<50 N'],
      ['Burn out', [0.78, 0.86], 'D*2.5 uN lW [ uN ] M D uH6 rW <120 N*1.3 N'],
    ],
  },
  // Open plains under a turning sky. The wind blows across the flights, one way
  // and then the other, and harder as the storm comes closer.
  sto: {
    tier: 4, tries: [4, 16], about: 'Crosswinds that change sides, all the way into the eye of the storm',
    acts: [
      ['Wind chime', [0.5, 0.58], 'P N gN V gN rN N'],
      ['Gust front', [0.55, 0.64], 'N gN gN gV lN gN N'],
      ['The crossroads', [0.58, 0.66], 'T gN lF gT >90 rF N'],
      ['Open range', [0.6, 0.68], 'B fN gN fV gfN <70 >70 N'],
      ['Barn dance', [0.62, 0.7], 'V gM N lM gN mH5 V N'],
      ['Power lines', [0.64, 0.72], 'W gN lW gW rN gW N'],
      ['Hailstones', [0.66, 0.74], 'N H6 gN H7>40 gV mH5 N'],
      ['The windmills', [0.68, 0.76], '<120 gN )360 gW <90 V N'],
      ['Cattle gate', [0.7, 0.78], '[ g] g[ N gV lW ] N'],
      ['Siren', [0.7, 0.8], 'B gN<20 gN>20 gM fN gW N'],
      ['Supercell', [0.72, 0.8], 'D guN gV guN lW gM N'],
      ['The funnel', [0.74, 0.82], '(360 guN (360 gM V uN N'],
      ['Debris', [0.76, 0.84], 'V gM mH6 gW rM gS hS gN N'],
      ['Eye of the storm', [0.78, 0.86], 'B D*2 gW gM )360 guV gH6 lW gW <120 gN*1.3 N'],
    ],
  },
  // Tier 5 asks for all of it at once, in long parts. An old city in the hills:
  // walls, stairs, broken bridges and bell towers. Nothing helps, nothing blows:
  // it is all in the hands.
  old: {
    tier: 5, tries: [6, 26], about: 'An empire of walls, stairs and broken bridges, with nothing to help you',
    acts: [
      ['Warm stone', [0.6, 0.66], 'P N V <90 rN W V N'],
      ['The goat path', [0.64, 0.72], 'N lS hS rS lW hS rN S N'],
      ['The aqueduct', [0.66, 0.74], '[ ] lW [ V rW ] [ N'],
      ['Fallen columns', [0.68, 0.76], 'V H6 lN W mH5 rW H6<40 N'],
      ['The cistern', [0.7, 0.78], '(360 V lW )360 ] [ W N'],
      ['Watchtower', [0.72, 0.8], 'S hS hS lW rS hS M hS N'],
      ['The triple gate', [0.72, 0.8], 'T lF [ T rF ] <90 lT N'],
      ['Sundial', [0.74, 0.82], '<120 >120 W <60 >60 lM V N'],
      ['The bell tower', [0.75, 0.84], 'D M lW rM hS mH6 M N'],
      ['Colonnade', [0.76, 0.85], '[ N<25 ] N>25 [ W ] lW [ N'],
      ['The crypt', [0.78, 0.86], 'D V lW V rW mH6 V W N'],
      ['Parapet', [0.8, 0.87], 'W lW rW hS lW rS hS W N'],
      ['Buttress road', [0.8, 0.88], '] <120 [ >120 ] M [ W N'],
      ['The broken bridge', [0.82, 0.89], 'B fN H7 fW lF H7>50 fN rW N'],
      ['Catacombs', [0.84, 0.9], 'V )360 lW rM V mH6<40 [ ] N'],
      ['Siege', [0.85, 0.92], 'D T<20 lM rW hS lF W >150 M N'],
      ['Sack of the city', [0.86, 0.94], 'B N<25 W>25 mH7 lW [ ] rM hS lS W N'],
      ['Empire road', [0.88, 0.96], 'D*2.5 W lW T (360 ] [ mH7 rW hS lM W <120 N*1.3 N'],
    ],
  },
  // And a mountain that is going off: hot air, wind, moving rock, great drops.
  vol: {
    tier: 5, tries: [6, 26], about: 'Up a mountain while it erupts: hot air, ash wind, moving rock and one last dive',
    acts: [
      ['Base camp', [0.6, 0.66], 'P B N >70 lN uV rW N'],
      ['Black sand', [0.64, 0.72], 'N gN lW gV gN rW uN N'],
      ['Lava tube', [0.66, 0.74], 'V <110 V >110 lW V uV N'],
      ['Tremor', [0.68, 0.76], 'N M lW gM rN mH6 M N'],
      ['The vents', [0.7, 0.78], 'B uN uW uN<25 uN>25 uM uV N'],
      ['Obsidian', [0.72, 0.8], '[ W ] lW g[ ] rW W N'],
      ['Cinder cone', [0.72, 0.8], '(360 uN lW (360 gN W N'],
      ['Pumice', [0.74, 0.82], 'V H7 gN mH6 lW uH6<40 rN N'],
      ['Seismograph', [0.75, 0.84], '<60 >60 <90 >90 lW <60 >60 M N'],
      ['Ash wind', [0.76, 0.85], 'B gW gM gN<20 gW gV gM gW N'],
      ['Fault line', [0.78, 0.86], 'D lF uT gF D rF W uN N'],
      ['Lightning rod', [0.8, 0.87], 'S hS gS lW hS uS guM hS N'],
      ['Crater rim', [0.8, 0.88], 'B )360 gW uV >150 lM gW N'],
      ['Heat haze', [0.82, 0.89], 'N uW lW uM guN [ uN ] rW N'],
      ['The chimney', [0.84, 0.9], 'D guN D gW D uM D lW N'],
      ['Eruption', [0.85, 0.92], 'B gM mH7 guW <120 gM lW uH7 rW N'],
      ['Ring of fire', [0.86, 0.94], '<180 gW )360 lW uM (360 gW W N'],
      ['Ground zero', [0.88, 0.96], 'D*3 guN lW gM [ u] mH7 rW gM uW D W uV gW <120 N*1.3 N'],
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
