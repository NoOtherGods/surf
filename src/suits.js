// The suits: one for every art style, each with its own worlds. Every world has
// short levels, easiest first, and marathons that get harder on the way.
import { addLevels } from './levels.js';
import { IDEAS } from './ideas.js';
import { made } from './suitlevels.js';

export const SHORT = 14; // levels in a world
export const LONG = 2; // and marathons

// key: names saved times. hard: from its first level to its last. What the
// levels are about is in ideas.js.
export const SUITS = [
  { key: 'minimal', name: 'Minimal', about: 'Clean shapes, strong colour', places: [
    { key: 'arc', name: 'Arcadia', look: 'arcadia', hard: [0, 0.75],
      words: ['First steps', 'White noon', 'Open door', 'Blue hour', 'Half arch', 'Clear air', 'Drift', 'Plumb', 'High window', 'Keystone', 'Empty plinth', 'Broken ring', 'Vertigo', 'Last light'], long: ['The long walk', 'Above it all'] },
    { key: 'neo', name: 'Nightline', look: 'nightline', hard: [0.08, 0.85],
      words: ['Warm up', 'Green wave', 'Rooftop', 'Coin laundry', 'Skybridge', 'Fire escape', 'Overtime', 'Low signal', 'Freight lift', 'Toll road', 'Red eye', 'Third rail', 'Terminal', 'Dead of night'], long: ['Dusk to dawn', 'City limits'] },
    { key: 'emb', name: 'Ember', look: 'ember', hard: [0.15, 0.95],
      words: ['Tinder', 'Red dust', 'Switchback', 'Mesa', 'Rim road', 'Rattler', 'Coal seam', 'Blister', 'Firebreak', 'Dust devil', 'Scorch', 'Kiln', 'Split moon', 'Burn out'], long: ['Badlands', 'Hundred degrees'] },
    { key: 'roc', name: 'Rocket Coast', look: 'rockets', hard: [0.05, 0.9],
      words: ['Fuel up', 'Gantry', 'Two towers', 'Tank farm', 'Orbit', 'Stage one', 'Umbilical', 'Main engine', 'Downrange', 'Re-entry', 'Splashdown', 'Max Q', 'Go for launch', 'Liftoff'], long: ['Countdown', 'Moonshot'] },
  ] },
  { key: 'painterly', name: 'Painterly', about: 'Brushwork, warm light, thick clouds', places: [
    { key: 'sky', name: 'Golden Isles', look: 'isles', hard: [0.02, 0.8],
      words: ['Honey', 'Morning wash', 'Orchard', 'Windmill', 'Cloud harbour', 'Amber', 'Skylark', 'Sun shower', 'Old brass', 'Thunderhead', 'Balloonist', 'Crow road', 'Storm glass', 'Evening gold'], long: ['A day out', 'Isle to isle'] },
    { key: 'moon', name: 'Moonwood', look: 'moonwood', hard: [0.1, 0.9],
      words: ['Lantern', 'Blue moss', 'Firefly', 'Owl post', 'Glow worm', 'Mill pond', 'Foxglove', 'Will-o-wisp', 'Moth', 'Nightjar', 'Old growth', 'Black water', 'Wild hunt', 'Witching hour'], long: ['Midsummer night', 'Under the leaves'] },
    { key: 'fes', name: 'Lantern Festival', look: 'festival', hard: [0.06, 0.85],
      words: ['Paper light', 'First drum', 'River gate', 'Night market', 'Wishing tree', 'Silk road', 'Ferryman', 'Steamed buns', 'Gong', 'Dragon dance', 'Long table', 'Nine tiers', 'Crescendo', 'Grand finale'], long: ['Up the river', 'A thousand lanterns'] },
    { key: 'kin', name: 'Sunken Kingdom', look: 'kingdom', hard: [0.08, 0.9],
      words: ['Shallows', 'Pearl diver', 'Coral gate', 'Bubbles', 'Turtle road', 'Drowned stairs', 'Current', 'Nautilus', 'Sea glass', 'Mermaid lane', 'Angler', 'The trench', 'Pressure', 'Throne of tides'], long: ['Down to the palace', 'The long dive'] },
  ] },
  { key: 'realistic', name: 'Realistic', about: 'Real rock, real sea, real sky', places: [
    { key: 'sal', name: 'Saltwind', look: 'saltwind', hard: [0.05, 0.9],
      words: ['Calm sea', 'Shoreline', 'White cliffs', 'Gannet', 'Breakwater', 'Salt spray', 'Kelp', 'Crosswind', 'Cormorant', 'Squall', 'Landslip', 'Spring tide', 'Gale nine', 'Lands end'], long: ['Coast road', 'Lighthouse run'] },
    { key: 'old', name: 'Old Arcadia', look: 'ruins', hard: [0.12, 0.95],
      words: ['Warm stone', 'Aqueduct', 'Cistern', 'Watchtower', 'Fallen column', 'Goat path', 'Vesper', 'Bell tower', 'Sundial', 'Crypt', 'Parapet', 'Buttress', 'Sack of the city', 'Last stand'], long: ['Pilgrimage', 'Empire road'] },
    { key: 'vol', name: 'Volcano Night', look: 'volcano', hard: [0.15, 0.95],
      words: ['Tremor', 'Base camp', 'Black sand', 'Obsidian', 'Lava tube', 'Seismograph', 'Crater rim', 'Heat haze', 'Cinder cone', 'Lightning rod', 'Pumice', 'Fault line', 'Eruption', 'Ground zero'], long: ['Ring of fire', 'Night shift at the crater'] },
    { key: 'sto', name: 'Storm Plains', look: 'storm', hard: [0.12, 0.95],
      words: ['Wind chime', 'Wheat', 'Gust front', 'Crossroads', 'Open range', 'Hail', 'Barn dance', 'Weather vane', 'Siren', 'Supercell', 'Power lines', 'Funnel', 'Debris', 'Eye of the storm'], long: ['Storm chasers', 'Tornado alley'] },
  ] },
];

export const PLACES = SUITS.flatMap((s) => s.places);

/** A world's levels: by how often a human-like rider falls, with the finale last, then the marathons. */
export function levelsOf(place) {
  const all = Object.entries(made[place.key] ?? {});
  const pick = (kind) => all.filter(([slot]) => slot[0] === kind).map(([slot, l]) => ({ ...l, slot }));
  const last = (l) => (l.idea === 'finale' ? 99 : 0);
  const short = pick('s').sort((a, b) => a.ease + last(a) - b.ease - last(b));
  const long = pick('m').map((l) => ({ ...l, marathon: true })).sort((a, b) => a.hard[1] - b.hard[1]);
  return [...short, ...long].map((l, i) => ({
    ...l, id: `${place.key}-${l.slot}`, place: place.key, theme: 'saltwind', n: i + 1,
    about: l.marathon ? 'Every idea of this world, one chapter after another' : IDEAS[l.idea]?.[0],
    name: l.marathon ? place.long[i - short.length] : place.words[i],
  }));
}

export const SUIT_LEVELS = PLACES.flatMap(levelsOf);
addLevels(SUIT_LEVELS);
