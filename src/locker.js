// The locker: what the player has, what it looks like up close, and what to wear.
import { isGem } from './alive.js';
import { keepReady, pictures, show } from './gallery.js';
import { PRICE, dressed, found, piles, spare, whole } from './inventory.js';
import { make, parade } from './parade.js';
import { ITEMS, TIERS, TRAILS, nextTrail, patterned, trailOf } from './unlocks.js';

const SHELVES = [['knife', 'Knives'], ['gloves', 'Gloves'], ['trail', 'Streaks'], ['trade', 'Trade']];
const ATONCE = 8; // pictures drawn between two frames, so the page never stands still

export class Locker {
  shelf = 'knife';
  by = 'rare';
  tier = null; // the tier being traded
  put = []; // the numbers of the copies put in
  every = false; // showing every skin there is, for whoever may use them all
  stops = [];
  turn = 0; // which filling is the latest
  end = () => {};

  /** has: { have(), wear(), open(), stars(), most(), choose(slot, what), seen(keys), worn(), trade(keys) } */
  constructor(box, has) {
    this.box = box;
    this.has = has;
  }

  /** Stops everything that moves. */
  still() {
    this.stops.forEach((stop) => stop());
    this.stops = [];
    this.turn++;
  }

  close() {
    keepReady(false);
    this.still();
    this.end();
    this.end = () => {};
  }

  choice(options, now, pick, label) {
    const row = make('div', 'picks');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    for (const [id, text] of options) {
      const b = make('button', '', text);
      b.setAttribute('aria-pressed', id === now);
      b.addEventListener('click', () => {
        pick(id);
        this.fill();
      });
      row.append(b);
    }
    return row;
  }

  fill() {
    keepReady(true);
    this.still();
    const { has, shelf } = this;
    const parts = [this.choice(SHELVES, shelf, (id) => (this.shelf = id), 'What to look at')];
    if (shelf === 'trail') parts.push(...this.trails());
    else if (shelf === 'trade') parts.push(...this.trading());
    else {
      const open = has.open();
      const every = open && this.every;
      const have = has.have();
      const [got, all] = found(shelf, have);
      if (open) parts.push(this.choice([[false, 'Yours'], [true, 'Every skin']], every, (on) => (this.every = on), 'Which skins'));
      if (!every) parts.push(this.choice([['rare', 'Rarest first'], ['new', 'Newest first']], this.by, (by) => (this.by = by), 'Order'));
      const list = every ? ITEMS.filter((i) => i.slot === shelf).sort((a, b) => b.tier - a.tier).map((i) => (patterned(i) ? { ...i, seed: 0 } : i)) : piles(shelf, have, this.by);
      const count = list.reduce((n, p) => n + (p.count ?? 1), 0);
      parts.push(make('p', '', every ? 'All open for you to try. Yours stay as they are.' : `${count} ${count === 1 ? 'item' : 'items'}, ${got} of ${all} kinds found`), this.tiles(list, every));
    }
    this.box.replaceChildren(...parts);
  }

  tiles(list, every) {
    const { has, shelf } = this;
    const grid = make('div', 'grid');
    const waiting = [];
    let now;
    const look = () => (now = dressed(shelf, has.wear()[shelf], has.have(), has.open()));
    const isHere = (item) => (every ? String(now.key).startsWith(`${item.id}#`) : item.keys.includes(now.key));
    const tiles = new Map();
    /** Only what has changed is made again: a phone feels it when hundreds are. */
    const put = (item) => {
      const tile = this.tile(item, isHere(item) ? { ...item, seed: now.seed } : item, isHere(item), every, waiting, (used) => {
        const old = list.filter(isHere);
        look();
        for (const i of new Set([item, ...(used ? [...old, ...list.filter(isHere)] : old)])) put(i);
        tiles.get(item).focus({ preventScroll: true });
        this.draw(waiting);
      });
      tiles.get(item)?.replaceWith(tile);
      tiles.set(item, tile);
      return tile;
    };
    look();
    grid.append(...list.map(put));
    this.draw(waiting);
    return grid;
  }

  /** One item. here: it is in use, and moves if it can. changed(used) is for after a closer look at it. */
  tile(item, shown, here, every, waiting, changed) {
    const { has, shelf } = this;
    const alive = here && patterned(item);
    const tile = make('button', `item${here ? ' here' : ''}`);
    tile.style.setProperty('--tier', TIERS[item.tier].colour);
    const picture = make(alive ? 'canvas' : 'img', '');
    if (alive) this.stops.push(show(picture, shown));
    else {
      picture.alt = '';
      waiting.push([picture, item]);
    }
    const under = [item.slot === 'knife' ? item.name : TIERS[item.tier].name, !every && item.seed != null && `#${item.seed}`, !every && isGem(item) && 'Blue gem'].filter(Boolean).join(' ');
    tile.append(picture, make('span', '', item.finish), make('small', '', here ? 'In use' : under));
    if (item.count > 1) tile.append(make('i', 'many', `×${item.count}`));
    else if (item.fresh) tile.append(make('i', 'many fresh', 'New'));
    tile.addEventListener('click', () => {
      if (item.fresh) has.seen(item.keys);
      item.fresh = false;
      this.still(); // only the big one moves
      let used = false;
      this.end = parade(shown, {
        worn: here,
        more: every,
        used: (it) => {
          used = true;
          has.choose(shelf, every ? `${it.id}#${it.seed ?? 0}` : item.keys[0]);
        },
        over: () => changed(used),
      });
    });
    return tile;
  }

  /** Draws the pictures a few at a time. */
  draw(waiting) {
    const { turn } = this;
    const step = () => {
      if (turn !== this.turn || !waiting.length) return;
      const some = waiting.splice(0, ATONCE);
      const shots = pictures(some.map(([, item]) => item), true);
      some.forEach(([picture, item]) => (picture.src = shots.get(item)));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Five of a tier in, one of the next out. */
  trading() {
    const { has } = this;
    const all = spare(has.have(), has.worn()).map(whole);
    const last = TIERS.length - 1;
    const of = (n) => all.filter((i) => i.tier === n);
    this.tier ??= Math.max(0, TIERS.findIndex((_, n) => n < last && of(n).length >= PRICE));
    const list = of(this.tier);
    this.put = this.put.filter((key) => list.some((i) => i.key === key));
    const next = TIERS[this.tier + 1];
    const tiers = this.choice(TIERS.slice(0, last).map((t, n) => [n, `${t.name} ${of(n).length}`]), this.tier, (n) => {
      this.tier = n;
      this.put = [];
    }, 'Which tier to trade');
    tiers.classList.add('tiers');
    [...tiers.children].forEach((b, n) => b.style.setProperty('--tier', TIERS[n].colour));

    const slots = make('div', 'slots');
    const go = make('button', 'main', '');
    const fill = make('button', 'plain', 'Pick for me');
    const grid = make('div', 'grid');
    const tiles = new Map();
    const waiting = [];
    const mark = () => {
      const full = this.put.length === PRICE;
      slots.replaceChildren(...Array.from({ length: PRICE }, (_, n) => {
        const item = list.find((i) => i.key === this.put[n]);
        const slot = make('span', item ? 'full' : '');
        slot.style.setProperty('--tier', TIERS[this.tier].colour);
        if (item) slot.append(Object.assign(new Image(), { src: pictures([item], true).get(item), alt: `${item.finish} ${item.name}` }));
        return slot;
      }));
      tiles.forEach((tile, key) => {
        const on = this.put.includes(key);
        tile.classList.toggle('here', on);
        tile.setAttribute('aria-pressed', on);
        tile.disabled = full && !on;
      });
      go.disabled = !full;
      go.textContent = full ? `Trade ${PRICE} for 1 ${next.name}` : `Pick ${PRICE - this.put.length} more`;
      fill.hidden = full || list.length < PRICE;
    };
    for (const item of list.sort((a, b) => b.key - a.key)) {
      const tile = make('button', 'item');
      tile.style.setProperty('--tier', TIERS[item.tier].colour);
      const picture = make('img', '');
      picture.alt = '';
      waiting.push([picture, item]);
      tile.append(picture, make('span', '', item.finish), make('small', '', item.seed == null ? item.name : `${item.name} #${item.seed}${isGem(item) ? ' Blue gem' : ''}`));
      tile.addEventListener('click', () => {
        this.put = this.put.includes(item.key) ? this.put.filter((k) => k !== item.key) : [...this.put, item.key].slice(0, PRICE);
        mark();
      });
      tiles.set(item.key, tile);
      grid.append(tile);
    }
    // What there is most of goes first.
    const many = (i) => list.filter((o) => o.id === i.id).length;
    fill.addEventListener('click', () => {
      const more = list.filter((i) => !this.put.includes(i.key)).sort((a, b) => many(b) - many(a) || a.id.localeCompare(b.id));
      this.put = [...this.put, ...more.map((i) => i.key)].slice(0, PRICE);
      mark();
    });
    go.addEventListener('click', () => {
      const keys = this.put;
      go.disabled = true; // one tap, one trade
      this.put = [];
      has.trade(keys);
    });
    mark();
    this.draw(waiting);
    const about = make('p', '', `${PRICE} ${TIERS[this.tier].name} make 1 ${next.name}. It comes out as one of the types you put in, so ${PRICE} karambits always make a karambit.`);
    const none = list.length < PRICE ? make('p', '', `You have ${list.length} to spare. What you're wearing and your first knife and gloves don't count.`) : '';
    return [tiers, about, slots, go, fill, none, grid].filter(Boolean);
  }

  trails() {
    const { has } = this;
    const [stars, most] = [has.stars(), has.most()];
    const ahead = nextTrail(most);
    const now = trailOf(has.wear().trail, most);
    const grid = make('div', 'grid');
    for (const item of TRAILS) {
      const tile = make('button', `item${item === now ? ' here' : ''}`);
      tile.disabled = item.stars > most;
      const swatch = make('i', 'swatch');
      swatch.style.background = item.colours.length > 1 ? `linear-gradient(90deg,${item.colours.join()})` : item.colours[0];
      tile.append(swatch, make('span', '', item.name), make('small', '', tile.disabled ? `${item.stars} stars` : item === now ? 'In use' : 'Use'));
      tile.addEventListener('click', () => {
        has.choose('trail', item.id);
        this.fill();
      });
      grid.append(tile);
    }
    return [make('p', '', `${stars} stars${ahead ? `, ${ahead.stars - stars} more for ${ahead.name}` : ''}`), grid];
  }
}
