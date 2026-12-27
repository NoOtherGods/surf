// The suits: one for every art style, each with its own worlds. Every world has
// short levels, easiest first, and marathons that get harder on the way.
import { addLevels } from './levels.js';
import { made } from './suitlevels.js';

export const SHORT = 24; // levels in a world
export const LONG = 3; // and marathons

// key: names saved times. hard: from its first level to its last. taste: how
// often each kind of ramp comes up (see levels.js).
export const SUITS = [
  { key: 'minimal', name: 'Minimal', about: 'Clean shapes, strong colour', places: [
    { key: 'arc', name: 'Arcadia', look: 'arcadia', hard: [0, 0.75], taste: { N: 6, V: 2, '<': 3, T: 1, '[': 2, H: 1, S: 1, W: 1 },
      words: ['First steps', 'White noon', 'Long shadow', 'Open door', 'Paper birds', 'Blue hour', 'Stairwell', 'Half arch', 'Clear air', 'Cornice', 'Drift', 'Cloud line', 'Plumb', 'Quiet hall', 'High window', 'Two circles', 'Keystone', 'Leap year', 'Empty plinth', 'Tall order', 'Broken ring', 'Thin air', 'Vertigo', 'Last light'], long: ['The long walk', 'Above it all', 'Arcadia, whole'] },
    { key: 'neo', name: 'Nightline', look: 'nightline', hard: [0.08, 0.85], taste: { N: 5, B: 3, V: 1.5, '<': 3, T: 1.5, F: 1.5, H: 1, M: 1 },
      words: ['Warm up', 'Green wave', 'Late bus', 'Rooftop', 'Side street', 'Coin laundry', 'Neon sign', 'Skybridge', 'Fire escape', 'Payphone', 'Overtime', 'Billboard', 'Low signal', 'Night shift', 'Freight lift', 'Static', 'Toll road', 'Black ice', 'Red eye', 'No exit', 'Third rail', 'Blackout', 'Terminal', 'Dead of night'], long: ['Dusk to dawn', 'City limits', 'The whole line'] },
    { key: 'emb', name: 'Ember', look: 'ember', hard: [0.15, 0.95], taste: { N: 5, D: 1.5, V: 2, '<': 3, W: 1.5, '[': 1.5, B: 1.5, H: 1 },
      words: ['Tinder', 'Red dust', 'Dry river', 'Switchback', 'Hot wind', 'Mesa', 'Hoodoo', 'Rim road', 'Rattler', 'Sunstroke', 'Coal seam', 'Arroyo', 'Blister', 'Narrows', 'Firebreak', 'Slot canyon', 'Dust devil', 'Buzzard', 'Scorch', 'Flashpoint', 'Kiln', 'Magma', 'Split moon', 'Burn out'], long: ['Badlands', 'Hundred degrees', 'To the moon'] },
    { key: 'wha', name: 'Whale Sky', look: 'whales', hard: [0.02, 0.8], taste: { N: 6, V: 1.5, '<': 4, T: 1, '[': 1, H: 1, S: 1, W: 1 },
      words: ['First breath', 'Calf', 'Pale harbour', 'Slow song', 'Slipstream', 'Mooring', 'White back', 'Drifter', 'Blowhole', 'Deep call', 'Long tail', 'Pod', 'Plankton', 'Fluke', 'Sounding', 'Barnacle', 'Undertow', 'Crossing', 'Old bull', 'Echo', 'Leviathan', 'Breach', 'Whalefall', 'Last song'], long: ['Migration', 'Follow the pod', 'The great swim'] },
  ] },
  { key: 'painterly', name: 'Painterly', about: 'Brushwork, warm light, thick clouds', places: [
    { key: 'sky', name: 'Golden Isles', look: 'isles', hard: [0.02, 0.8], taste: { N: 6, V: 2, '<': 3.5, T: 1.5, '[': 1, H: 1.5, S: 1, B: 1 },
      words: ['Honey', 'Morning wash', 'Kite string', 'Orchard', 'Gilded', 'Windmill', 'Tall grass', 'Cloud harbour', 'Amber', 'Loose canvas', 'Skylark', 'Terrace', 'Sun shower', 'Hanging garden', 'Old brass', 'Swallowtail', 'Thunderhead', 'Goldleaf', 'Balloonist', 'Updraft', 'Crow road', 'High summer', 'Storm glass', 'Evening gold'], long: ['A day out', 'Isle to isle', 'The golden road'] },
    { key: 'moon', name: 'Moonwood', look: 'moonwood', hard: [0.1, 0.9], taste: { N: 5, V: 2, '<': 3, W: 1.5, F: 1, H: 2, S: 1, M: 1 },
      words: ['Lantern', 'Blue moss', 'Hush', 'Firefly', 'Night garden', 'Owl post', 'Deep green', 'Glow worm', 'Mill pond', 'Fern gully', 'Foxglove', 'Silver birch', 'Will-o-wisp', 'Hollow oak', 'Moth', 'Toadstool', 'Nightjar', 'Briar', 'Old growth', 'Moonset', 'Black water', 'Thorn', 'Wild hunt', 'Witching hour'], long: ['Midsummer night', 'Under the leaves', 'Till morning'] },
    { key: 'fes', name: 'Lantern Festival', look: 'festival', hard: [0.06, 0.85], taste: { N: 5, V: 2, '<': 3.5, T: 1, '[': 1.5, H: 2, S: 1.5, F: 1 },
      words: ['Paper light', 'First drum', 'Tea house', 'River gate', 'Red bridge', 'Night market', 'Sparkler', 'Wishing tree', 'Silk road', 'Bamboo', 'Ferryman', 'Masks', 'Steamed buns', 'Pagoda', 'Gong', 'Rooftops', 'Dragon dance', 'Koi', 'Long table', 'Firecracker', 'Nine tiers', 'Stray spark', 'Crescendo', 'Grand finale'], long: ['Up the river', 'A thousand lanterns', 'Year of the dragon'] },
  ] },
  { key: 'realistic', name: 'Realistic', about: 'Real rock, real sea, real sky', places: [
    { key: 'sal', name: 'Saltwind', look: 'saltwind', hard: [0.05, 0.9], taste: { N: 6, W: 1, V: 1.5, '<': 3, T: 1.5, '[': 1.5, H: 1, F: 1 },
      words: ['Calm sea', 'Shoreline', 'Slipway', 'White cliffs', 'Tide pool', 'Gannet', 'Sea wall', 'Breakwater', 'Salt spray', 'Headland', 'Kelp', 'Swell', 'Crosswind', 'Sea stack', 'Cormorant', 'Rip', 'Squall', 'Undercliff', 'Landslip', 'Full sail', 'Spring tide', 'Storm surge', 'Gale nine', 'Lands end'], long: ['Coast road', 'Lighthouse run', 'The whole shore'] },
    { key: 'old', name: 'Old Arcadia', look: 'ruins', hard: [0.12, 0.95], taste: { N: 5, V: 1.5, '<': 3, '[': 2, H: 1.5, S: 1.5, W: 1, D: 1 },
      words: ['Warm stone', 'Aqueduct', 'Moss', 'Cistern', 'Broken road', 'Watchtower', 'Threshold', 'Fallen column', 'Goat path', 'Cloister', 'Vesper', 'Ivy', 'Bell tower', 'Gatehouse', 'Sundial', 'Rampart', 'Crypt', 'Lintel', 'Parapet', 'Siege', 'Buttress', 'Colossus', 'Sack of the city', 'Last stand'], long: ['Pilgrimage', 'Empire road', 'Fall of Arcadia'] },
    { key: 'vol', name: 'Volcano Night', look: 'volcano', hard: [0.15, 0.95], taste: { N: 5, D: 1.5, V: 1.5, '<': 3, W: 1.5, '[': 1.5, B: 1, H: 1 },
      words: ['Tremor', 'Base camp', 'Ash fall', 'Black sand', 'Fumarole', 'Obsidian', 'Red river', 'Lava tube', 'Seismograph', 'Sulphur', 'Crater rim', 'Basalt', 'Heat haze', 'Evacuation', 'Cinder cone', 'Vent', 'Lightning rod', 'Caldera', 'Pumice', 'Hot zone', 'Fault line', 'Pyroclast', 'Eruption', 'Ground zero'], long: ['Ring of fire', 'Night shift at the crater', 'Out before dawn'] },
  ] },
];

export const PLACES = SUITS.flatMap((s) => s.places);

/** A world's levels: the short ones by how often a human-like rider falls, then the marathons. */
export function levelsOf(place) {
  const all = Object.entries(made[place.key] ?? {});
  const pick = (kind) => all.filter(([slot]) => slot[0] === kind);
  // The slot sets the plan and the measured falls correct it.
  const short = pick('s').map(([slot, l]) => ({ ...l, slot, order: l.hard * 6 + l.ease })).sort((a, b) => a.order - b.order);
  const long = pick('m').map(([slot, l]) => ({ ...l, slot, marathon: true })).sort((a, b) => a.hard[1] - b.hard[1]);
  return [...short, ...long].map((l, i) => ({
    ...l, id: `${place.key}-${l.slot}`, place: place.key, theme: 'saltwind', n: i + 1,
    name: l.marathon ? place.long[i - short.length] : place.words[i],
  }));
}

export const SUIT_LEVELS = PLACES.flatMap(levelsOf);
addLevels(SUIT_LEVELS);
