// The looks of the worlds, by the name src/suits.js gives them. Each is only
// fetched when somebody goes there.
import { View } from './view.js';

const LOOKS = {
  arcadia: async () => (await import('./worlds.js')).minimal.arcadia,
  nightline: async () => (await import('./worlds.js')).minimal.nightline,
  ember: async () => (await import('./worlds.js')).minimal.ember,
  rockets: async () => (await import('./rockets.js')).rockets,
  isles: async () => (await import('./paint.js')).isles,
  moonwood: async () => (await import('./paint.js')).moonwood,
  festival: async () => (await import('./festival.js')).festival,
  kingdom: async () => (await import('./kingdom.js')).kingdom,
  saltwind: async () => (await import('./real.js')).saltwind,
  ruins: async () => (await import('./real.js')).ruins,
  volcano: async () => (await import('./volcano.js')).volcano,
  storm: async () => (await import('./storm.js')).storm,
};

export const lookOf = (name) => LOOKS[name]();
export { View };
