// What a run on a map that forks was worth: which way was taken at every fork, a medal for
// the line as a whole, and the ways that are not on the plan.

const WORTH = { safe: 0, fast: 1, expert: 2 };
const NAMES = { expert: 'red', fast: 'yellow', safe: 'green' };
const secret = (piece) => piece.name === 'Skip' || piece.name === 'Hidden door';

/** The forks of a map: { piece, kind } in order. kind: 'secret' where there is a way to be found, 'line' where there are lanes to pick. */
export const forksOf = (map) => (map.pieces ?? []).flatMap((p, piece) => (!p.routes ? [] : secret(p) ? [{ piece, kind: 'secret' }] : p.name === 'Three lanes' ? [{ piece, kind: 'line' }] : []));

/** The medal for the lanes of a run, and how many of each there were: { medal, text }, or null where there are none to pick. */
export function lineOf(map, ways) {
  const forks = forksOf(map).filter((f) => f.kind === 'line');
  if (!forks.length) return null;
  const tags = forks.map(({ piece }) => ways[piece]?.tag ?? 'safe');
  const share = tags.reduce((s, t) => s + WORTH[t], 0) / (2 * forks.length);
  const medal = share > 0.99 ? 'gold' : share >= 0.5 ? 'silver' : 'bronze';
  return { medal, text: Object.entries(NAMES).map(([tag, name]) => [name, tags.filter((t) => t === tag).length]).filter(([, n]) => n).map(([name, n]) => `${n} ${name}`).join(', ') };
}

/** Which secrets have been found, as the bits of a number, with those of one more run. */
export function found(map, ways, before = 0) {
  return forksOf(map).filter((f) => f.kind === 'secret').reduce((bits, { piece }, i) => (['expert', 'secret'].includes(ways[piece]?.tag) ? bits | (1 << i) : bits), before);
}
export const howMany = (bits = 0) => bits.toString(2).replaceAll('0', '').length;
/** How many there are, by the recipe of a level alone. */
export const secretsIn = (level) => (level.recipe?.match(/(^| )[a-z]*J\d/g) ?? []).length;
