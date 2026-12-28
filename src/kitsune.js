// How to play surf_kitsune. The map itself is not in this repository: it belongs
// to its author and is licensed CC BY-NC-ND 4.0. See CREDITS.md.
import { readMap } from './bsp.js';

// Each stage is a room of its own, named after its colour. A doorway at the far
// end leads to the next, where everyone starts again.
const ROOMS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'white'];
const DOOR = 230; // units tall. What leads back to the start of a room is a whole floor.

export function buildKitsune(buffer) {
  const { brushes, triggers, meshes, spots } = readMap(buffer);
  const rooms = ROOMS.map((name) => {
    const { pos, angle } = spots.find((s) => s.class === 'info_teleport_destination' && s.name.toLowerCase() === name);
    return { pos, yaw: (angle * Math.PI) / 180 };
  });
  const flat = ({ lo, hi }) => hi[1] - lo[1] < DOOR && Math.min(hi[0] - lo[0], hi[2] - lo[2]) < 40;
  const all = triggers.filter((t) => t.class === 'trigger_teleport');
  const doors = [];
  const fails = [];
  for (const t of all) {
    const to = ROOMS.indexOf(t.target.toLowerCase());
    if (to > 0 && flat(t)) doors.push({ ...t, to });
    else if (to >= 0 && !flat(t)) fails.push(t);
  }
  return {
    id: 'kitsune',
    start: rooms[0],
    run: 800, // more than in the original: clear of the ledge, which would take a thumb's speed away
    bottom: -20000,
    brushes,
    meshes,
    rooms,
    doors,
    fails,
    ends: all.filter((t) => t.target.toLowerCase() === 'start' && flat(t)),
    pushes: [],
    sections: rooms.length,
    /** Only a door leads to another room, so this is where the last one led. */
    sectionAt: () => -1,
    ramp: [0, 0, 0],
    sky: { low: '#050308', mid: '#030206', high: '#010103', glow: '#050308', sun: '#050308', at: [0, -1, 0] }, // black, as it was
  };
}
