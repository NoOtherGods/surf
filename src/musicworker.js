// Renders the music away from the game, so making it never costs a frame.
import { renderAll } from './synth.js';

// style: a piece's id, such as 'l1'.
self.onmessage = ({ data: { id, style, world } }) => {
  const layers = renderAll(style, world);
  self.postMessage({ id, layers }, Object.values(layers).flat().map((c) => c.buffer));
};
