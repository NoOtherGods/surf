// Opening a case: a strip of items slides past and stops on the prize. The
// prize is already owned when the strip starts, so nothing is lost by leaving.
import { pictures } from './gallery.js';
import { make, parade } from './parade.js';
import { TIERS, patterned, reel } from './unlocks.js';

const LENGTH = 40;
const AT = 34; // where the prize lies
const TILE = 118; // width of a tile and its gap, in pixels
const SECONDS = 5.2;

function tile(item, shots) {
  const box = make('div', 'prize');
  box.style.setProperty('--tier', TIERS[item.tier].colour);
  box.append(Object.assign(new Image(), { src: shots.get(item.id), alt: '' }), make('b', '', item.finish), make('span', '', item.name));
  return box;
}

/**
 * Spins into box. on: { tick(), won(item), use(item), done() }. Tapping the
 * strip skips to the end. from: what slides past, if not anything at all.
 * Returns a function that stops it.
 */
export function spin(box, prize, on, from = null) {
  const strip = make('div', 'strip');
  const items = reel(prize, LENGTH, AT, Math.random, from?.filter((i) => i.id !== prize.id));
  const shots = pictures(items);
  strip.append(...items.map((i) => tile(i, shots)));
  const frame = make('div', 'reel');
  frame.append(strip);
  box.replaceChildren(frame);
  box.hidden = false;

  // Stops somewhere on the prize, not always dead centre.
  const end = (AT + 0.5) * TILE + (Math.random() - 0.5) * TILE * 0.7;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  let passed = 0;
  let going = true;
  let away = () => {};
  const reveal = () => {
    going = false;
    const big = tile(prize, shots);
    big.classList.add('won', TIERS[prize.tier].id);
    const use = make('button', 'use', 'Use it');
    const take = () => {
      on.use(prize);
      use.textContent = 'In use';
      use.disabled = true;
    };
    use.addEventListener('click', take);
    big.append(make('em', '', TIERS[prize.tier].name), use);
    box.replaceChildren(big);
    on.won(prize);
    if (patterned(prize)) away = parade(prize, { used: take, close: 'Not now', over: () => box.isConnected && box.scrollIntoView({ block: 'nearest' }) });
  };
  const step = (now) => {
    if (!going) return;
    const u = still ? 1 : Math.min(1, Math.max(0, now - start) / 1000 / SECONDS);
    const x = end * (1 - (1 - u) ** 4);
    strip.style.transform = `translateX(${-x}px)`;
    if (Math.floor(x / TILE) !== passed) {
      passed = Math.floor(x / TILE);
      on.tick();
    }
    if (u < 1) requestAnimationFrame(step);
    else setTimeout(() => going && reveal(), still ? 0 : 450);
  };
  frame.addEventListener('click', () => going && reveal());
  requestAnimationFrame(step);
  return () => {
    going = false;
    away();
    box.hidden = true;
    box.replaceChildren();
  };
}
