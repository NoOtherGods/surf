// What a player has: every copy that came out of a case, each with a number of
// its own and, where the skin moves, a pattern of its own.
import { PATTERNS } from './alive.js';
import { ITEMS, START, TIERS, itemOf, patterned } from './unlocks.js';

const roll = (random) => Math.floor(random() * PATTERNS);

/** Adds a copy of an item, and gives it. have: { copies: [{ key, id, seed }], next, shut }. */
export function add(have, id, random = Math.random) {
  const copy = { key: have.next, id, ...(patterned(itemOf(id)) && { seed: roll(random) }) };
  have.next++;
  have.copies = [...have.copies, copy];
  return copy;
}

/**
 * Brings what was saved up to date. Once it was a list of item ids, never two of
 * a kind, with the patterns beside it. Something no longer made turns back into a case.
 */
export function upgrade(saved, random = Math.random) {
  const have = { copies: [], next: 1, shut: saved.shut ?? 0 };
  if (saved.copies) {
    have.copies = saved.copies.filter((c) => itemOf(c.id));
    have.next = Math.max(saved.next ?? 1, ...have.copies.map((c) => c.key + 1));
    have.shut += saved.copies.length - have.copies.length;
  } else {
    for (const id of saved.owned ?? []) {
      if (!itemOf(id)) {
        have.shut++;
        continue;
      }
      const copy = add(have, id, random);
      if (saved.patterns?.[id] != null && patterned(itemOf(id))) copy.seed = saved.patterns[id];
    }
  }
  // Nobody goes without a knife and gloves.
  for (const id of START) if (!have.copies.some((c) => c.id === id)) add(have, id, random);
  return have;
}

/** The item a copy is of, with its pattern and number. */
export const whole = (copy) => ({ ...itemOf(copy.id), key: copy.key, ...(copy.seed != null && { seed: copy.seed }), ...(copy.fresh && { fresh: true }) });

/**
 * What to wear. chosen is the number of a copy, or the id of an item, as saved
 * before there were numbers. With every skin open it may also be "id#pattern".
 */
export function dressed(slot, chosen, have, open = false) {
  const [id, seed] = String(chosen ?? '').split('#');
  if (open && seed != null && itemOf(id)?.slot === slot) return { ...itemOf(id), key: chosen, ...(patterned(itemOf(id)) && { seed: +seed || 0 }) };
  const fits = have.copies.filter((c) => itemOf(c.id).slot === slot);
  return whole(fits.find((c) => c.key === chosen) ?? fits.find((c) => c.id === id) ?? fits.find((c) => START.includes(c.id)) ?? fits[0]);
}

/**
 * The copies for one slot, for a shelf. Copies nobody could tell apart lie in one
 * pile, with how many there are. by: 'rare' or 'new'.
 */
export function piles(slot, have, by = 'rare') {
  const out = new Map();
  for (const copy of have.copies) {
    const item = whole(copy);
    if (item.slot !== slot) continue;
    const name = item.seed == null ? item.id : item.key;
    const pile = out.get(name);
    if (pile) Object.assign(pile, { count: pile.count + 1, keys: [...pile.keys, item.key], fresh: pile.fresh || item.fresh });
    else out.set(name, { ...item, count: 1, keys: [item.key] });
  }
  const last = (p) => p.keys.at(-1);
  const place = (p) => ITEMS.findIndex((i) => i.id === p.id);
  return [...out.values()].sort((a, b) => (by === 'new' ? 0 : b.tier - a.tier || place(a) - place(b)) || last(b) - last(a));
}

/** How many different items of a slot there are, and how many of them the player has. */
export function found(slot, have) {
  return [new Set(have.copies.filter((c) => itemOf(c.id).slot === slot).map((c) => c.id)).size, ITEMS.filter((i) => i.slot === slot).length];
}

/** How many of one tier make one of the next. */
export const PRICE = 5;

/** The copies that may be traded away: not what is worn, nor the last of what everyone starts with. */
export function spare(have, worn) {
  return have.copies.filter((c) => !worn.includes(c.key) && !(START.includes(c.id) && have.copies.find((o) => o.id === c.id) === c));
}

/** What five copies could turn into: the next tier, in the knives, or the gloves, that went in. */
export function chances(copies) {
  const items = copies.map((c) => itemOf(c.id));
  const next = ITEMS.filter((i) => i.tier === items[0]?.tier + 1);
  // Each copy brings what it stands for; gloves bring any knife where the next tier has no gloves.
  return items.map((i) => {
    const same = next.filter((n) => n.slot === i.slot && n.model === i.model);
    return same.length ? same : next;
  });
}

/** Trades copies, by number, for one of the next tier, and gives it. Null, and nothing changes, if they won't do. */
export function trade(have, keys, worn, random = Math.random) {
  const free = spare(have, worn);
  const copies = [...new Set(keys)].map((k) => free.find((c) => c.key === k));
  if (copies.length !== PRICE || copies.includes(undefined)) return null;
  const { tier } = itemOf(copies[0].id);
  if (tier >= TIERS.length - 1 || copies.some((c) => itemOf(c.id).tier !== tier)) return null;
  const one = chances(copies)[Math.floor(random() * PRICE)];
  const { id } = one[Math.floor(random() * one.length)];
  have.copies = have.copies.filter((c) => !copies.includes(c));
  return add(have, id, random);
}
