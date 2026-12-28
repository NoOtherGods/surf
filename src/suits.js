// The suits: one for every art style, each with its own worlds. A world is a tier,
// from 1 to 5, and one long map (maps.js). Moonwood has short levels and marathons
// instead: it is the campaign, played from start to finish. The best short levels
// that other worlds once had are for practice.
import { addLevels, levelOf } from './levels.js';
import { IDEAS } from './ideas.js';
import { MAPS, mapOf } from './maps.js';
import { made } from './suitlevels.js';

export const SHORT = 14; // levels in a world
export const LONG = 2; // and marathons

// demo: a world to try something out in, apart from the tiers. key: names saved times. tier: how hard its map is. hard: from its first level to its last. What the
// levels are about is in ideas.js. css: the two colours of its card in the menu.
export const SUITS = [
  { key: 'minimal', name: 'Minimal', about: 'Clean shapes, strong colour', places: [
    { key: 'arc', tier: 1, name: 'Arcadia', look: 'arcadia', css: ['#bfe3e6', '#ff7a5c'] },
    { key: 'neo', tier: 2, name: 'Nightline', look: 'nightline', css: ['#2a1f63', '#ff6fc4'] },
    { key: 'ros', tier: 1, name: 'Rosewater', look: 'rosewater', css: ['#f7b9c4', '#c9566f'] },
    { key: 'fst', tier: 1, name: 'First Train', look: 'firsttrain', css: ['#7d86c9', '#ffb48a'] },
    { key: 'nit', tier: 2, name: 'Night Launch', look: 'nightlaunch', css: ['#12283f', '#ffb21f'] },
    { key: 'blu', tier: 2, name: 'Blue Canyon', look: 'bluecanyon', css: ['#1d2f6b', '#6fe3e8'] },
    { key: 'emb', tier: 4, name: 'Ember', look: 'ember', css: ['#c2453a', '#ffb45a'] },
    { key: 'blp', tier: 1, name: 'Blueprint', look: 'blueprint', css: ['#1f56b4', '#dcebff'] },
    { key: 'aft', tier: 3, name: 'Afterglow', look: 'afterglow', css: ['#140a1c', '#ff7a2e'] },
    { key: 'roc', tier: 3, name: 'Rocket Coast', look: 'rockets', css: ['#46a7ad', '#ffb21f'] },
  ] },
  { key: 'prism', name: 'Prism', about: 'Rooms of light in the dark, one for every tier', places: [
    { key: 'pr0', tier: 1, name: 'Prism Zero', look: 'prism0', css: ['#1a1636', '#ff9ab8'] },
    { key: 'pri', tier: 2, name: 'Prism', look: 'prism', css: ['#0b0b12', '#ff3b5c'] },
    { key: 'pr3', tier: 3, name: 'Prism Mirror', look: 'prism3', css: ['#0d0f18', '#c8f04a'] },
    { key: 'pr2', tier: 4, name: 'Prism II', look: 'prism2', css: ['#0b0b12', '#1fd0ff'] },
    { key: 'pr5', tier: 5, name: 'Prism Black', look: 'prism5', css: ['#000000', '#e8e8f0'] },
    { key: 'prx', demo: true, name: 'Prism Unlimited', look: 'prismx', css: ['#05050a', '#22e05a'] },
  ] },
  { key: 'painterly', name: 'Painterly', about: 'Brushwork, warm light, thick clouds', places: [
    { key: 'sky', tier: 1, name: 'Golden Isles', look: 'isles', css: ['#5b86c9', '#ffb765'] },
    { key: 'moon', campaign: true, name: 'Moonwood', look: 'moonwood', css: ['#1e3a63', '#ffc46b'], hard: [0.1, 0.9],
      words: ['Lantern', 'Blue moss', 'Firefly', 'Owl post', 'Glow worm', 'Mill pond', 'Foxglove', 'Will-o-wisp', 'Moth', 'Nightjar', 'Old growth', 'Black water', 'Wild hunt', 'Witching hour'], long: ['Midsummer night', 'Under the leaves'] },
    { key: 'sta', tier: 1, name: 'Starlit Isles', look: 'starlit', css: ['#16245a', '#ffe39a'] },
    { key: 'fir', tier: 1, name: 'Firefly Hollow', look: 'firefly', css: ['#2b4a2e', '#ffd257'] },
    { key: 'fes', tier: 2, name: 'Lantern Festival', look: 'festival', css: ['#2a2560', '#ff9a45'] },
    { key: 'ree', tier: 2, name: 'Bright Reef', look: 'reef', css: ['#25b4bd', '#ffd36a'] },
    { key: 'snw', tier: 2, name: 'Snow Market', look: 'snowmarket', css: ['#3c4f86', '#f4f7ff'] },
    { key: 'kin', tier: 3, name: 'Sunken Kingdom', look: 'kingdom', css: ['#0f5f86', '#ff9a86'] },
  ] },
  { key: 'realistic', name: 'Realistic', about: 'Real rock, real sea, real sky', places: [
    { key: 'sal', tier: 2, name: 'Saltwind', look: 'saltwind', css: ['#3f83b5', '#e9e2d0'] },
    { key: 'amb', tier: 1, name: 'Amber Coast', look: 'ambercoast', css: ['#7b6a86', '#ffa95c'] },
    { key: 'noo', tier: 2, name: 'High Noon', look: 'highnoon', css: ['#4f9ad6', '#f1dcae'] },
    { key: 'old', tier: 5, name: 'Old Arcadia', look: 'ruins', css: ['#6b6a86', '#e8b56a'] },
    { key: 'vol', tier: 5, name: 'Volcano Night', look: 'volcano', css: ['#1d1c26', '#ff5a1c'] },
    { key: 'sto', tier: 4, name: 'Storm Plains', look: 'storm', css: ['#3c4c54', '#d9a441'] },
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
  'emb-s2': 'Big drops', 'sto-w0': 'Crosswind', 'emb-w0': 'Rising air', 'old-s7': 'Forks after curves', 'sal-s8': 'Bends in the air', 'emb-s7': 'Drop and climb', 'fes-s10': 'Hop and step',
  'neo-s8': 'Slingshots', 'vol-w0': 'Thermals', 'neo-s10': 'Blocks round a corner', 'emb-s9': 'Needles and curves', 'neo-s7': 'Moving ramps', 'old-s11': 'Staircase', 'emb-s10': 'Drops onto walls',
  'sto-s12': 'No rest', 'fes-s12': 'Left, right, moving', 'old-s12': 'Crossfire',
};
export const PRACTICE = Object.entries(SKILLS).map(([id, name], i) => {
  const [place, slot] = id.split('-');
  const level = made[place][slot];
  return { ...level, id, place, name, practice: true, theme: 'saltwind', n: i + 1, about: IDEAS[level.idea][0] };
});

export const SUIT_LEVELS = [...PLACES.flatMap(levelsOf), ...PRACTICE];
addLevels(SUIT_LEVELS);
export const placeOf = (id) => PLACES.find((p) => p.key === levelOf(id)?.place);

// Courses from before there were worlds are drawn in one of them all the same.
const FIRST = { tutorial: 'arcadia', sunset: 'isles' };
/** The world that a course is drawn in. */
export const sceneOf = (id) => placeOf(id) ?? PLACES.find((p) => p.look === (levelOf(id)?.theme ?? FIRST[id]));
