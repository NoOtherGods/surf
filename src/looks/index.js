// The looks of the worlds, by the name src/suits.js gives them. Each is only
// fetched when somebody goes there.
import { View } from './view.js';

const LOOKS = {
  pool: async () => (await import('./toybox.js')).toybox.pool,
  dusty: async () => (await import('./toybox.js')).toybox.dusty,
  owlcastle: async () => (await import('./toybox.js')).toybox.owlcastle,
  cobble: async () => (await import('./toybox.js')).toybox.cobble,
  camelot: async () => (await import('./toybox.js')).toybox.camelot,
  poolnight: async () => (await import('./toybox.js')).toybox.poolnight,
  deepdelve: async () => (await import('./toybox.js')).toybox.deepdelve,
  disco: async () => (await import('./toybox.js')).toybox.disco,
  wheel: async () => (await import('./toybox.js')).toybox.wheel,
  arcadia: async () => (await import('./worlds.js')).minimal.arcadia,
  nightline: async () => (await import('./worlds.js')).minimal.nightline,
  ember: async () => (await import('./worlds.js')).minimal.ember,
  blueprint: async () => (await import('./grid.js')).blueprint,
  prism: async () => (await import('./grid.js')).prism,
  prismx: async () => (await import('./grid.js')).prismx,
  prism0: async () => (await import('./grid.js')).prism0,
  prism3: async () => (await import('./grid.js')).prism3,
  prism5: async () => (await import('./grid.js')).prism5,
  prism2: async () => (await import('./grid.js')).prism2,
  afterglow: async () => (await import('./grid.js')).afterglow,
  rockets: async () => (await import('./rockets.js')).rockets,
  isles: async () => (await import('./paint.js')).isles,
  moonwood: async () => (await import('./paint.js')).moonwood,
  festival: async () => (await import('./festival.js')).festival,
  kingdom: async () => (await import('./kingdom.js')).kingdom,
  saltwind: async () => (await import('./real.js')).saltwind,
  ruins: async () => (await import('./real.js')).ruins,
  volcano: async () => (await import('./volcano.js')).volcano,
  storm: async () => (await import('./storm.js')).storm,
  starlit: async () => (await import('./hours.js')).starlit,
  ambercoast: async () => (await import('./hours.js')).ambercoast,
  firefly: async () => (await import('./hours.js')).firefly,
  rosewater: async () => (await import('./hours.js')).rosewater,
  firsttrain: async () => (await import('./hours.js')).firsttrain,
  nightlaunch: async () => (await import('./hours.js')).nightlaunch,
  reef: async () => (await import('./hours.js')).reef,
  bluecanyon: async () => (await import('./hours.js')).bluecanyon,
  snowmarket: async () => (await import('./hours.js')).snowmarket,
  highnoon: async () => (await import('./hours.js')).highnoon,
};

/** The world a look is drawn as. On Ultra Smooth most are made of blocks instead. */
export const lookOf = async (name, quality) => (quality === 'ultra' && (await import('./ultra.js')).ultra(name)) || LOOKS[name]();
export { View };
