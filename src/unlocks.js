// Knives and gloves come out of cases, one for every finished level. Speed
// streaks are bought with stars: a gold medal is worth 3, silver 2, bronze 1,
// and each goal 1.

/** What a case can hold, plainest first. odds are chances in a hundred. */
export const TIERS = [
  { id: 'blue', name: 'Rare', odds: 33, colour: '#4b69ff' },
  { id: 'purple', name: 'Mythical', odds: 25, colour: '#8847ff' },
  { id: 'pink', name: 'Legendary', odds: 18, colour: '#d32ce6' },
  { id: 'red', name: 'Ancient', odds: 13, colour: '#eb4b4b' },
  { id: 'gold', name: 'Gold', odds: 10, colour: '#e8ae1c' },
  { id: 'unreal', name: 'Unreal', odds: 1, colour: '#b9c4ff' },
];

export const MODELS = [
  { id: 'butterfly', name: 'Butterfly' },
  { id: 'karambit', name: 'Karambit' },
  { id: 'bayonet', name: 'Bayonet' },
  { id: 'm9', name: 'M9 bayonet' },
  { id: 'paracord', name: 'Paracord' },
  { id: 'fin', name: 'Fin' },
  { id: 'prism', name: 'Prism' },
];

// hard: case hardened, where some patterns are blue all over. alive: the skin moves by itself, see alive.js. still: a pattern that does not, see
// plain.js. shine: true for a polished one, or how much of a mirror it is, where 1 is steel.
export const FINISHES = [
  { id: 'steel', name: 'Plain steel', tier: 0, blade: ['#c9d3dc'], grip: '#8b93a3', cord: '#6f7a4a' },
  { id: 'mint', name: 'Mint', tier: 0, blade: ['#dff7ee', '#8fe8cb'], grip: '#3fc9a0', cord: '#24584c' },
  { id: 'worn', name: 'Scratched up', tier: 0, blade: ['#aab0b6', '#8a8f96'], grip: '#6e7178', cord: '#7d7a70', still: 'worn' },
  { id: 'rust', name: 'Rusty', tier: 0, blade: ['#a8a49c', '#8a4a22', '#5a2c18'], grip: '#6a5a4c', cord: '#6b5a40', still: 'rust' },
  { id: 'primer', name: 'Grey primer', tier: 0, blade: ['#8d9094', '#c9ced2'], grip: '#707377', cord: '#5c5f63', still: 'paint' },
  { id: 'olive', name: 'Olive drab', tier: 0, blade: ['#5d6140', '#b4b8b0'], grip: '#3d402c', cord: '#4d5034', still: 'paint' },
  { id: 'sand', name: 'Desert tan', tier: 0, blade: ['#b89d74', '#c9c6bc'], grip: '#8a7352', cord: '#9c8662', still: 'paint' },
  { id: 'beige', name: 'Office beige', tier: 0, blade: ['#cfc6ae'], grip: '#b5ab92', cord: '#a39a84', shine: 0.5 },
  { id: 'night', name: 'Blackout', tier: 1, blade: ['#3b3f4c'], grip: '#23222b', cord: '#3a3440' },
  { id: 'dusk', name: 'Dusk', tier: 1, blade: ['#ffd36a', '#ff5a7d', '#6a3df0'], grip: '#d9c7ff', cord: '#7a3a6a' },
  { id: 'camo', name: 'Woodland', tier: 1, blade: ['#4a5a30', '#6e5a38', '#23281c'], grip: '#33391f', cord: '#4a4a2c', still: 'camo' },
  { id: 'stone', name: 'Stonewash', tier: 1, blade: ['#5a6068', '#9aa2aa'], grip: '#3a3e44', cord: '#4a4e54', still: 'stone' },
  { id: 'navy', name: 'Navy', tier: 1, blade: ['#1f3358', '#aab6c4'], grip: '#16233c', cord: '#d8d4c8', still: 'paint' },
  { id: 'hazard', name: 'Hazard', tier: 1, blade: ['#e8b41a', '#1c1b1a'], grip: '#26241f', cord: '#e0a81a', still: 'hazard' },
  { id: 'stripe', name: 'Racing stripe', tier: 1, blade: ['#e9ebee', '#c8242c'], grip: '#c8242c', cord: '#2a2c30', still: 'stripe' },
  { id: 'neon', name: 'Live wire', tier: 2, blade: ['#35f2ff', '#ff3caa'], grip: '#1b1548', cord: '#ff3caa', shine: true },
  { id: 'pearl', name: 'Pearl', tier: 2, blade: ['#fdf3ff', '#b8f2ee', '#ffd9ec'], grip: '#fffdf6', cord: '#d9c7e8' },
  { id: 'carbon', name: 'Carbon fibre', tier: 2, blade: ['#0c0d10', '#4a4e58'], grip: '#17181c', cord: '#c8242c', still: 'carbon' },
  { id: 'hex', name: 'Honeycomb', tier: 2, blade: ['#f0a01e', '#3a2408'], grip: '#2a1c0c', cord: '#d88a1a', still: 'hex' },
  { id: 'heat', name: 'Heat blued', tier: 2, blade: ['#d8a24a', '#8a3a9a', '#2a4ad0'], grip: '#3a3d48', cord: '#2c2f3a', still: 'heat' },
  { id: 'splat', name: 'Paintball', tier: 2, blade: ['#eceae4', '#ff3c78', '#22b8d8'], grip: '#33353c', cord: '#f0c62a', still: 'splat' },
  { id: 'arctic', name: 'Arctic camo', tier: 2, blade: ['#e4ecf2', '#9fb4c6', '#5a7288'], grip: '#c8d4de', cord: '#7f95a8', still: 'camo' },
  { id: 'lava', name: 'Magma', tier: 3, blade: ['#2a1014', '#ff4a1c', '#ffd24a'], grip: '#3a1518', cord: '#a8321c', shine: true, alive: 'lava' },
  { id: 'gem', name: 'Emerald', tier: 3, blade: ['#04382a', '#12c07a', '#b9ffd0'], grip: '#0f4a38', cord: '#0c6f52', shine: true, alive: 'gem' },
  { id: 'oil', name: 'Oil slick', tier: 3, blade: ['#2a2838', '#8a4aa8', '#3a4ab8'], grip: '#17161c', cord: '#33303c', shine: true, alive: 'oil' },
  { id: 'circuit', name: 'Circuit', tier: 3, blade: ['#0a2a30', '#36f0ff'], grip: '#0e1a20', cord: '#0f5a66', shine: true, alive: 'circuit' },
  { id: 'sakura', name: 'Sakura', tier: 3, blade: ['#7a1028', '#ffb0c4'], grip: '#2a0d18', cord: '#e58aa8', shine: true, alive: 'sakura' },
  { id: 'ink', name: 'Ink', tier: 3, blade: ['#e9e4d8', '#14131a'], grip: '#1a1a20', cord: '#8a2a2a', shine: true, alive: 'ink' },
  { id: 'venom', name: 'Venom', tier: 3, blade: ['#10180a', '#a4ff1e'], grip: '#141a10', cord: '#5a8a1a', shine: true, alive: 'venom' },
  { id: 'hard', name: 'Case hardened', tier: 3, blade: ['#1c4fb0', '#b98a3a', '#5a2a6a'], grip: '#3a3d46', cord: '#2a2c33', shine: true, still: 'hard', hard: true },
  { id: 'gold', name: 'Solid gold', tier: 4, blade: ['#ffe28a', '#f0a91e'], grip: '#f7c33a', cord: '#3a2a1a', shine: true, alive: 'gold' },
  { id: 'fade', name: 'Full fade', tier: 4, blade: ['#ffd24a', '#ff5a3c', '#e02cc0', '#5a3cff', '#35d2ff'], grip: '#f2dcff', cord: '#e02cc0', shine: true, alive: 'fade' },
  { id: 'storm', name: 'Thunderhead', tier: 4, blade: ['#2a3448', '#8fb4e8'], grip: '#262b38', cord: '#3b4a66', shine: true, alive: 'storm' },
  { id: 'aurora', name: 'Northern lights', tier: 4, blade: ['#0a1a3a', '#2ad890', '#7a3ad8'], grip: '#141d33', cord: '#2a6a5a', shine: true, alive: 'aurora' },
  { id: 'glass', name: 'Rose window', tier: 4, blade: ['#1a2ac0', '#6a2ac0', '#d82a3a'], grip: '#1b1a22', cord: '#2a2f7a', shine: true, alive: 'glass' },
  { id: 'outrun', name: 'Night drive', tier: 4, blade: ['#a01a9a', '#ff8a5a', '#2a0a5a'], grip: '#170b33', cord: '#ff3c9a', shine: true, alive: 'outrun' },
  { id: 'chrome', name: 'Mercury', tier: 4, blade: ['#c9ced8', '#f4f8ff'], grip: '#c9ced8', cord: '#3a3d47', shine: true, alive: 'chrome' },
  { id: 'blue', name: 'Blue fire', tier: 4, blade: ['#bfe8ff', '#1a6aff', '#0a1430'], grip: '#0f1424', cord: '#1d3f8a', shine: true, alive: 'blue' },
  { id: 'glitch', name: 'Glitch', tier: 4, blade: ['#14101e', '#ff2a6a', '#20e0e8'], grip: '#101014', cord: '#2ee6d0', shine: true, alive: 'glitch' },
  { id: 'frost', name: 'Permafrost', tier: 4, blade: ['#cfeeff', '#5ab4e8', '#0f3a5a'], grip: '#24465c', cord: '#a8d4ea', shine: true, alive: 'frost' },
  { id: 'damask', name: 'Living damascus', tier: 4, blade: ['#3a3c44', '#d4d8e0'], grip: '#4a2e1c', cord: '#6a4528', shine: true, alive: 'damask' },
  { id: 'space', name: 'Deep space', tier: 5, blade: ['#10143a', '#4a2a9a', '#9fb4ff'], grip: '#23264a', cord: '#3a3f8a', shine: true, alive: 'space' },
  { id: 'koi', name: 'Koi pond', tier: 5, blade: ['#0a3a44', '#ff6a2a', '#f4ece0'], grip: '#12303a', cord: '#c8452a', shine: true, alive: 'koi' },
  { id: 'sun', name: 'Solar flare', tier: 5, blade: ['#3a0a04', '#ff7a1a', '#fff0b0'], grip: '#1c0c0a', cord: '#c85a1a', shine: true, alive: 'sun' },
  { id: 'hole', name: 'Event horizon', tier: 5, blade: ['#08080e', '#ffa04a', '#2a1a4a'], grip: '#0a0a0e', cord: '#5a3214', shine: true, alive: 'hole' },
];

const GLOVES = [
  { id: 'plum', name: 'Field', tier: 0, glove: '#30353e', trim: '#d8352f', sleeve: '#23262d' },
  { id: 'mono', name: 'Mono', tier: 0, glove: '#24262d', trim: '#f2f2ee', sleeve: '#5b6070' },
  { id: 'work', name: 'Work', tier: 0, glove: '#a8895c', trim: '#6b5236', sleeve: '#4a5a72' },
  { id: 'garden', name: 'Garden', tier: 0, glove: '#5a7a4a', trim: '#d8d2b8', sleeve: '#7a7464' },
  { id: 'grey', name: 'Gym grey', tier: 0, glove: '#8a8d92', trim: '#5a5d62', sleeve: '#a8aaae' },
  { id: 'surf', name: 'Wax', tier: 1, glove: '#f3e4c4', trim: '#2a78c0', sleeve: '#ffb23e' },
  { id: 'moss', name: 'Moss', tier: 1, glove: '#3b4a2c', trim: '#e6d58a', sleeve: '#6a5a3a' },
  { id: 'navy', name: 'Navy', tier: 1, glove: '#1f3358', trim: '#e8e4d8', sleeve: '#101a2e' },
  { id: 'hazard', name: 'Hazard', tier: 1, glove: '#26241f', trim: '#f0b41a', sleeve: '#e0a01a' },
  { id: 'mint', name: 'Mint', tier: 1, glove: '#e8f4ee', trim: '#3fc9a0', sleeve: '#2a6a58' },
  { id: 'city', name: 'After hours', tier: 2, glove: '#1b1548', trim: '#3cf0ff', sleeve: '#ff3caa' },
  { id: 'rose', name: 'Rose', tier: 2, glove: '#f7b8cc', trim: '#ffffff', sleeve: '#c2406e' },
  { id: 'arctic', name: 'Arctic', tier: 2, glove: '#dfe8ee', trim: '#3a7ab0', sleeve: '#8fa4b6' },
  { id: 'grape', name: 'Grape soda', tier: 2, glove: '#4a2a8a', trim: '#b8ff5a', sleeve: '#2a1a4a' },
  { id: 'coal', name: 'Coal', tier: 3, glove: '#2a1a1a', trim: '#ff8a2a', sleeve: '#8a2c34', stir: 'embers' },
  { id: 'crimson', name: 'Crimson weave', tier: 3, glove: '#b3121f', trim: '#f4efe8', sleeve: '#2a1420', stir: 'thread' },
  { id: 'kiln', name: 'Kiln', tier: 3, glove: '#4a4038', trim: '#e86a2a', sleeve: '#2a2622', stir: 'embers' },
  { id: 'hardened', name: 'Case hardened', tier: 3, glove: '#24509a', trim: '#1c1e25', sleeve: '#23262d', stir: 'hard', hard: true },
  { id: 'royal', name: 'Royal', tier: 4, glove: '#5a1230', trim: '#ffd24a', sleeve: '#fff3e2', stir: 'gleam' },
  { id: 'jade', name: 'Jade court', tier: 4, glove: '#0f4a3a', trim: '#f0cc6a', sleeve: '#e8e0c8', stir: 'gleam' },
  { id: 'midas', name: 'Midas', tier: 4, glove: '#e0a21c', trim: '#fff3c0', sleeve: '#3a1230', stir: 'melt' },
];

export const TRAILS = [
  { id: 'air', name: 'Air', stars: 0, colours: ['#ffffff'] },
  { id: 'cyan', name: 'Cyan', stars: 7, colours: ['#35f2ff'] },
  { id: 'ember', name: 'Sparks', stars: 24, colours: ['#ffd24a', '#ff6a2a'] },
  { id: 'pink', name: 'Hot pink', stars: 43, colours: ['#ff3caa', '#ffb3dd'] },
  { id: 'party', name: 'Confetti', stars: 88, colours: ['#35f2ff', '#ff3caa', '#ffd24a', '#7dff8a'] },
];

/** Everything a case can hold. */
export const ITEMS = [
  ...MODELS.flatMap((m) => FINISHES.map((f) => ({ ...f, id: `${m.id}/${f.id}`, slot: 'knife', model: m.id, name: m.name, finish: f.name }))),
  ...GLOVES.map((g) => ({ ...g, slot: 'gloves', name: 'Gloves', finish: g.name })),
];
export const itemOf = (id) => ITEMS.find((i) => i.id === id);

/** Whether every one that drops has a pattern of its own. */
export const patterned = (item) => !!(item.alive || item.stir || item.hard);

/** What everyone starts with. */
export const START = ['butterfly/steel', 'plum'];
const GLOVE_CHANCE = 0.3;

/** Opens a case. The same thing can come out more than once. */
export const openCase = (random = Math.random) => {
  const tier = roll(random);
  return pick(ITEMS.filter((i) => i.tier === tier), random);
};

function roll(random) {
  let at = random() * TIERS.reduce((s, t) => s + t.odds, 0);
  const tier = TIERS.findIndex((t) => (at -= t.odds) < 0);
  return tier < 0 ? 0 : tier;
}
function pick(items, random) {
  const slot = random() < GLOVE_CHANCE ? 'gloves' : 'knife';
  const some = items.filter((i) => i.slot === slot);
  const from = some.length ? some : items;
  return from[Math.floor(random() * from.length)];
}

/** The strip of items that slides past, with the prize at the given place. from: only these slide past. */
export function reel(prize, length, at, random = Math.random, from = null) {
  return Array.from({ length }, (_, i) => {
    if (i === at) return prize;
    if (from) return from[Math.floor(random() * from.length)];
    const tier = roll(random);
    return pick(ITEMS.filter((x) => x.tier === tier && x !== prize), random);
  });
}

// Before there were cases, stars opened these.
const ONCE = { mint: 5, night: 14, dusk: 28, neon: 48, lava: 75, pearl: 105, gold: 150 };
const ONCE_GLOVES = { mono: 9, surf: 20, city: 38, coal: 62, royal: 125 };
export const earnedBefore = (stars) => [
  ...START,
  ...Object.keys(ONCE).filter((id) => ONCE[id] <= stars).map((id) => `butterfly/${id}`),
  ...Object.keys(ONCE_GLOVES).filter((id) => ONCE_GLOVES[id] <= stars),
];

export const trailOf = (id, stars) => TRAILS.find((t) => t.id === id && t.stars <= stars) ?? TRAILS[0];
export const newTrails = (before, after) => TRAILS.filter((i) => i.stars > before && i.stars <= after);
export const nextTrail = (stars) => TRAILS.find((i) => i.stars > stars);
