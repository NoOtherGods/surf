// The locker: what the player has, what it looks like up close, and what to wear.
import { pictures, show } from './gallery.js';
import { dressed, found, piles } from './inventory.js';
import { make, parade } from './parade.js';
import { ITEMS, TIERS, TRAILS, nextTrail, patterned, trailOf } from './unlocks.js';

const SHELVES = [['knife', 'Knives'], ['gloves', 'Gloves'], ['trail', 'Streaks']];
const ATONCE = 8; // pictures drawn between two frames, so the page never stands still

export class Locker {
  shelf = 'knife';
  by = 'rare';
  every = false; // showing every skin there is, for whoever may use them all
  stops = [];
  turn = 0; // which filling is the latest
  end = () => {};

  /** has: { have(), wear(), open(), stars(), most(), choose(slot, what), seen(keys) } */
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
    this.still();
    const { has, shelf } = this;
    const parts = [this.choice(SHELVES, shelf, (id) => (this.shelf = id), 'What to look at')];
    if (shelf === 'trail') parts.push(...this.trails());
    else {
      const open = has.open();
      const every = open && this.every;
      const have = has.have();
      const [got, all] = found(shelf, have);
      if (open) parts.push(this.choice([[false, 'Yours'], [true, 'Every skin']], every, (on) => (this.every = on), 'Which skins'));
      if (!every) parts.push(this.choice([['rare', 'Rarest first'], ['new', 'Newest first']], this.by, (by) => (this.by = by), 'Order'));
      const list = every ? ITEMS.filter((i) => i.slot === shelf).sort((a, b) => b.tier - a.tier).map((i) => (patterned(i) ? { ...i, seed: 7 } : i)) : piles(shelf, have, this.by);
      const count = list.reduce((n, p) => n + (p.count ?? 1), 0);
      parts.push(make('p', '', every ? 'All open for you to try. Yours stay as they are.' : `${count} ${count === 1 ? 'item' : 'items'}, ${got} of ${all} kinds found`), this.tiles(list, every));
    }
    this.box.replaceChildren(...parts);
  }

  tiles(list, every) {
    const { has, shelf } = this;
    const now = dressed(shelf, has.wear()[shelf], has.have(), has.open());
    const grid = make('div', 'grid');
    const waiting = [];
    for (const item of list) {
      const here = every ? String(now.key).startsWith(`${item.id}#`) : (item.keys.includes(now.key));
      const shown = here ? { ...item, seed: now.seed } : item;
      const alive = here && patterned(item);
      const tile = make('button', `item${here ? ' here' : ''}`);
      tile.style.setProperty('--tier', TIERS[item.tier].colour);
      const picture = make(alive ? 'canvas' : 'img', '');
      if (alive) this.stops.push(show(picture, shown));
      else {
        picture.alt = '';
        waiting.push([picture, item]);
      }
      const under = [item.slot === 'knife' ? item.name : TIERS[item.tier].name, !every && item.seed != null && `#${item.seed}`].filter(Boolean).join(' ');
      tile.append(picture, make('span', '', item.finish), make('small', '', here ? 'In use' : under));
      if (item.count > 1) tile.append(make('i', 'many', `×${item.count}`));
      else if (item.fresh) tile.append(make('i', 'many fresh', 'New'));
      tile.addEventListener('click', () => {
        if (item.fresh) has.seen(item.keys);
        this.still(); // only the big one moves
        this.end = parade(shown, {
          worn: here,
          more: every,
          used: (it) => has.choose(shelf, every ? `${it.id}#${it.seed ?? 0}` : item.keys[0]),
          over: () => this.fill(),
        });
      });
      grid.append(tile);
    }
    this.draw(waiting);
    return grid;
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
