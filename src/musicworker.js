// Renders the music away from the game, so making it never costs a frame.
import { LAYERS, render } from './synth.js';

self.onmessage = ({ data: { id, style, world } }) => {
  const layers = {};
  for (const layer of LAYERS) layers[layer] = render(style, world, layer);
  self.postMessage({ id, layers }, Object.values(layers).flat().map((c) => c.buffer));
};
