// One item on its own, big, turning slowly over everything else.
import { PATTERNS, isGem } from './alive.js';
import { Grip, show } from './gallery.js';
import { TIERS, patterned } from './unlocks.js';

export const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

let up = 0;
/** Whether something covers the whole screen, so that nothing behind it needs drawing. */
export const covered = () => up > 0;

/**
 * Shows an item until a button is pressed. used(item) is for "Use it", over() for
 * when it has gone. worn: it is in use already. more: other patterns can be
 * looked at too. Returns a function that ends it at once.
 */
export function parade(item, { used, over = () => {}, worn = false, more = false, close = 'Close' }) {
  const tier = TIERS[item.tier];
  const before = document.activeElement;
  const all = make('div', `parade ${tier.id}`);
  all.setAttribute('role', 'dialog');
  all.setAttribute('aria-modal', 'true');
  all.setAttribute('aria-label', `${item.finish} ${item.name}`);
  all.style.setProperty('--tier', tier.colour);
  const canvas = make('canvas', '');
  const about = make('div', 'about');
  const line = make('p', '');
  about.append(make('em', '', tier.name), make('h2', '', item.finish), line);
  const pair = make('div', 'pair');
  const use = make('button', 'main', worn ? 'In use' : 'Use it');
  use.disabled = worn;
  const later = make('button', 'main later', close);
  pair.append(use, later);
  if (more && patterned(item)) {
    const next = make('button', 'main later', 'New pattern');
    const change = (fits) => {
      do item = { ...item, seed: Math.floor(Math.random() * PATTERNS) };
      while (!fits(item));
      use.disabled = false;
      use.textContent = 'Use it';
      hang();
    };
    next.addEventListener('click', () => change(() => true));
    pair.prepend(next);
    if (item.hard) {
      const gem = make('button', 'main later', 'Blue gem');
      gem.addEventListener('click', () => change(isGem));
      pair.prepend(gem);
    }
  }
  const grip = new Grip(canvas);
  all.append(canvas, make('small', 'hint', 'Drag to turn it'), about, pair);
  canvas.addEventListener('pointermove', () => grip.used && all.classList.add('turned'));
  document.body.append(all);
  up++;
  let stop = () => {};
  const hang = () => {
    stop();
    line.textContent = item.name + (patterned(item) ? `, pattern ${item.seed}` : '') + (isGem(item) ? ', blue gem' : '');
    stop = show(canvas, item, { turning: !matchMedia('(prefers-reduced-motion: reduce)').matches, room: item.slot === 'knife' ? 1.1 : 1.3, grip });
  };
  hang();
  const end = () => {
    if (!all.isConnected) return;
    up--;
    stop();
    stop = () => {};
    all.remove();
    if (before?.isConnected) before.focus({ preventScroll: true });
  };
  use.addEventListener('click', () => {
    end();
    used(item);
    over();
  });
  later.addEventListener('click', () => {
    end();
    over();
  });
  (worn ? later : use).focus({ preventScroll: true });
  return end;
}
