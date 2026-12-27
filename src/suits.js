// The suits: one for every art style, each with its own worlds. A world is a tier,
// from 1 to 5, and one long map (maps.js). Those whose map is not built yet still
// have their short levels, easiest first, and marathons. Moonwood keeps its levels:
// it is the campaign, played from start to finish. The best short levels of the
// worlds that have their map are for practice.
import { addLevels, levelOf } from './levels.js';
import { IDEAS } from './ideas.js';
import { MAPS, mapOf } from './maps.js';
import { made } from './suitlevels.js';

export const SHORT = 14; // levels in a world
export const LONG = 2; // and marathons

// key: names saved times. tier: how hard its map is. hard: from its first level to its last. What the
// levels are about is in ideas.js. css: the two colours of its card in the menu.
export const SUITS = [
  { key: 'minimal', name: 'Minimal', about: 'Clean shapes, strong colour', places: [
    { key: 'arc', tier: 1, name: 'Arcadia', look: 'arcadia', css: ['#bfe3e6', '#ff7a5c'] },
    { key: 'neo', tier: 2, name: 'Nightline', look: 'nightline', css: ['#2a1f63', '#ff6fc4'] },
    { key: 'emb', tier: 4, name: 'Ember', look: 'ember', css: ['#c2453a', '#ffb45a'], hard: [0.15, 0.95],
      words: ['Tinder', 'Red dust', 'Switchback', 'Mesa', 'Rim road', 'Rattler', 'Coal seam', 'Blister', 'Firebreak', 'Dust devil', 'Scorch', 'Kiln', 'Split moon', 'Burn out'], long: ['Badlands', 'Hundred degrees'] },
    { key: 'roc', tier: 3, name: 'Rocket Coast', look: 'rockets', css: ['#46a7ad', '#ffb21f'], hard: [0.05, 0.9],
      words: ['Fuel up', 'Gantry', 'Two towers', 'Tank farm', 'Orbit', 'Stage one', 'Umbilical', 'Main engine', 'Downrange', 'Re-entry', 'Splashdown', 'Max Q', 'Go for launch', 'Liftoff'], long: ['Countdown', 'Moonshot'] },
  ] },
  { key: 'painterly', name: 'Painterly', about: 'Brushwork, warm light, thick clouds', places: [
    { key: 'sky', tier: 1, name: 'Golden Isles', look: 'isles', css: ['#5b86c9', '#ffb765'] },
    { key: 'moon', campaign: true, name: 'Moonwood', look: 'moonwood', css: ['#1e3a63', '#ffc46b'], hard: [0.1, 0.9],
      words: ['Lantern', 'Blue moss', 'Firefly', 'Owl post', 'Glow worm', 'Mill pond', 'Foxglove', 'Will-o-wisp', 'Moth', 'Nightjar', 'Old growth', 'Black water', 'Wild hunt', 'Witching hour'], long: ['Midsummer night', 'Under the leaves'] },
    { key: 'fes', tier: 2, name: 'Lantern Festival', look: 'festival', css: ['#2a2560', '#ff9a45'] },
    { key: 'kin', tier: 3, name: 'Sunken Kingdom', look: 'kingdom', css: ['#0f5f86', '#ff9a86'], hard: [0.08, 0.9],
      words: ['Shallows', 'Pearl diver', 'Coral gate', 'Bubbles', 'Turtle road', 'Drowned stairs', 'Current', 'Nautilus', 'Sea glass', 'Mermaid lane', 'Angler', 'The trench', 'Pressure', 'Throne of tides'], long: ['Down to the palace', 'The long dive'] },
  ] },
  { key: 'realistic', name: 'Realistic', about: 'Real rock, real sea, real sky', places: [
    { key: 'sal', tier: 2, name: 'Saltwind', look: 'saltwind', css: ['#3f83b5', '#e9e2d0'] },
    { key: 'old', tier: 5, name: 'Old Arcadia', look: 'ruins', css: ['#6b6a86', '#e8b56a'], hard: [0.12, 0.95],
      words: ['Warm stone', 'Aqueduct', 'Cistern', 'Watchtower', 'Fallen column', 'Goat path', 'Vesper', 'Bell tower', 'Sundial', 'Crypt', 'Parapet', 'Buttress', 'Sack of the city', 'Last stand'], long: ['Pilgrimage', 'Empire road'] },
    { key: 'vol', tier: 5, name: 'Volcano Night', look: 'volcano', css: ['#1d1c26', '#ff5a1c'], hard: [0.15, 0.95],
      words: ['Tremor', 'Base camp', 'Black sand', 'Obsidian', 'Lava tube', 'Seismograph', 'Crater rim', 'Heat haze', 'Cinder cone', 'Lightning rod', 'Pumice', 'Fault line', 'Eruption', 'Ground zero'], long: ['Ring of fire', 'Night shift at the crater'] },
    { key: 'sto', tier: 4, name: 'Storm Plains', look: 'storm', css: ['#3c4c54', '#d9a441'], hard: [0.12, 0.95],
      words: ['Wind chime', 'Wheat', 'Gust front', 'Crossroads', 'Open range', 'Hail', 'Barn dance', 'Weather vane', 'Siren', 'Supercell', 'Power lines', 'Funnel', 'Debris', 'Eye of the storm'], long: ['Storm chasers', 'Tornado alley'] },
  ] },
];

export const PLACES = SUITS.flatMap((s) => s.places);

/** A world's levels: its map, or by how often a human-like rider falls, with the finale last, then the marathons. */
export function levelsOf(place) {
  if (MAPS[place.key]) return [{ ...mapOf(place), n: 1 }];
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

// One skill each, easiest first.
const SKILLS = {
  'sky-s0': 'Curves', 'arc-s3': 'Twin ridges', 'sal-s1': 'Zigzag', 'neo-s0': 'Boosts', 'neo-s2': 'Forks', 'arc-s7': 'Half circles', 'fes-s2': 'Tunnels',
  'arc-s4': 'Walls', 'sky-s4': 'Blocks', 'arc-s6': 'Steps', 'sal-s2': 'Long flights', 'sky-s8': 'Spirals', 'sal-s6': 'Needles', 'fes-s8': 'Wall to curve',
  'sal-s8': 'Bends in the air', 'fes-s10': 'Hop and step', 'neo-s8': 'Slingshots', 'neo-s10': 'Blocks round a corner', 'neo-s7': 'Moving ramps', 'fes-s12': 'Left, right, moving',
};
export const PRACTICE = Object.entries(SKILLS).map(([id, name], i) => {
  const [place, slot] = id.split('-');
  const level = made[place][slot];
  return { ...level, id, place, name, practice: true, theme: 'saltwind', n: i + 1, about: IDEAS[level.idea][0] };
});

export const SUIT_LEVELS = [...PLACES.flatMap(levelsOf), ...PRACTICE];
addLevels(SUIT_LEVELS);
export const placeOf = (id) => PLACES.find((p) => p.key === levelOf(id)?.place);
