// How to play surf_utopia. The map itself is not in this repository: it belongs
// to its author and is licensed CC BY-NC-ND 4.0. See CREDITS.md.
import { readMap } from './bsp.js';

// Written in the map's own coordinates (Z up), as [x, y, z] bounds. The route
// splits left and right twice, and both sides mirror each other.
const SECTIONS = [
  [[13000, -3500, 6500], [14400, 3500, 8300]], // first split
  [[3000, 14000, 4000], [9500, 16000, 6000]], // far straight
  [[-6500, -600, 1900], [-5000, 600, 3300]], // back to the middle
  [[-14000, 14000, 0], [-10500, 16000, 1500]], // second far turn
  [[-7000, -600, -1500], [-5500, 600, -200]], // middle again
  [[12000, -600, -5000], [14300, 600, -3000]], // turn for home
  [[-6000, -600, -8300], [-1000, 600, -7000]], // last straight
];

// Not in the original. The turn after the glass ramps needs about 2500 to cross,
// which is a lot to ask of a thumb, so those ramps bring slower players up to it.
const boost = (side) => {
  const y = side > 0 ? [3300, 4400] : [-4400, -3300];
  const lo = [-y[1], -3080, -8700];
  const hi = [-y[0], -1700, -7250];
  const planes = [0, 1, 2].flatMap((a) => [1, -1].map((s) => ({ n: [0, 1, 2].map((i) => (i === a ? s : 0)), d: s > 0 ? hi[a] : -lo[a] })));
  return { planes, lo, hi, speed: 2500, rate: 15, dir: [0, 0, -1] };
};

export function buildUtopia(buffer) {
  const { brushes, triggers, meshes } = readMap(buffer);
  const teleports = triggers.filter((t) => t.class === 'trigger_teleport');
  // The ending rooms are at the far end, below everything else. Any other
  // teleport means the player dropped out of the course.
  const isEnd = (t) => t.hi[2] > 14330 && t.lo[1] < -4200;
  return {
    id: 'utopia',
    start: { pos: [-272, 12818, 13840], yaw: 0 },
    run: 400,
    respawnSpeed: 2500,
    brushes,
    meshes,
    ends: teleports.filter(isEnd),
    fails: teleports.filter((t) => !isEnd(t)),
    pushes: triggers
      .filter((t) => t.class === 'trigger_push' && t.speed)
      .map((t) => {
        const yaw = (Number(t.dir.split(' ')[1]) * Math.PI) / 180;
        return { ...t, speed: Number(t.speed), dir: [-Math.sin(yaw), 0, -Math.cos(yaw)] };
      })
      .concat(boost(1), boost(-1)),
    sections: SECTIONS.length,
    /** The furthest section the player is in, or -1. */
    sectionAt([px, py, pz]) {
      const [x, y, z] = [-pz, Math.abs(px), py];
      return SECTIONS.findIndex(([lo, hi]) => x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2]);
    },
  };
}
