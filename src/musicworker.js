// Makes the music away from the game, one section at a time, so it never costs a frame.
import { render } from './synth.js';

self.onmessage = ({ data: { id, style, index, world } }) => {
  const from = performance.now();
  const stems = render(style, index, world);
  self.postMessage({ id, stems, took: (performance.now() - from) / 1000 }, Object.values(stems).flat().map((c) => c.buffer));
};
