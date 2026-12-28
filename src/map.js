import { add, forwardOf, rightOf, makeBrush, hullOffset, normalize, cross, dot } from './physics.js';

const rad = (d) => (d * Math.PI) / 180;
const UP = [0, 1, 0];

// heading: compass direction of the ramp in degrees, positive is left.
// side: 1 when the ramp is on your right, -1 when it is on your left.
// tilt: how steeply the ramp runs downhill. face: height of the surfable face.
// gap/lat/drop: where this ramp's entry sits relative to the last ramp's exit.
const SUNSET = [
  { heading: 0, side: 1, len: 3400, tilt: 15, face: 800, slope: 52, gap: 100, lat: 0, drop: 220 },
  { heading: 12, side: -1, len: 3400, tilt: 6, face: 760, slope: 53, gap: 220, lat: -60, drop: 190 },
  { heading: -8, side: 1, len: 3800, tilt: 5, face: 700, slope: 54, gap: 280, lat: 60, drop: 200 },
  { heading: -28, side: -1, len: 4200, tilt: 4, face: 660, slope: 55, gap: 340, lat: -20, drop: 210 },
  { heading: -8, side: 1, len: 4600, tilt: 4, face: 620, slope: 56, gap: 400, lat: 20, drop: 220 },
];

// One lesson per ramp. Falling between two ramps puts the player back on the
// earlier one, so each jump can be tried until it works.
const TUTORIAL = [
  { heading: 0, side: 1, len: 3000, tilt: 5, face: 1000, slope: 50, gap: 80, lat: 0, drop: 150,
    title: 'Hold on', text: 'Keep your thumb down. The ramp carries you.', tip: 'Aim for the painted line.' },
  { heading: 0, side: 1, len: 2400, tilt: 3, face: 1000, slope: 50, gap: 100, lat: 0, drop: 110,
    title: 'Steer', text: 'Drag towards the ramp to climb, away to drop.', tip: 'Small drags. Stay on the painted line.' },
  { heading: 0, side: -1, len: 2600, tilt: 3, face: 960, slope: 51, gap: 140, lat: 0, drop: 120,
    title: 'Switch sides', text: 'This ramp is on your left. Fly straight across.', tip: 'Leave the last ramp from its painted line.' },
  { heading: 0, side: 1, len: 2600, tilt: 3, face: 900, slope: 52, gap: 260, lat: 0, drop: 140,
    title: 'Longer jump', text: 'Climb a little just before the end, then fly.', tip: 'Leave higher up to fly further.' },
  { heading: 14, side: -1, len: 2700, tilt: 3, face: 860, slope: 52, gap: 280, lat: -20, drop: 140,
    title: 'Turn left in the air', text: 'One long, smooth drag. Turning gains speed.', tip: 'Start turning as soon as you leave the ramp.' },
  { heading: -6, side: 1, len: 2700, tilt: 3, face: 760, slope: 53, gap: 340, lat: 20, drop: 150,
    title: 'Turn right in the air', text: 'Same again, the other way.', tip: 'Turn the whole way across, not all at once.' },
  { heading: 8, side: -1, len: 2800, tilt: 3, face: 580, slope: 54, gap: 400, lat: -20, drop: 160,
    title: 'Smaller target', text: 'Less ramp to land on. Watch the landing ring.', tip: 'Put the ring on the painted line.' },
  { heading: -6, side: 1, len: 2900, tilt: 3, face: 620, slope: 54, gap: 380, lat: 20, drop: 190,
    title: 'Big jump', text: 'Speed carries you. Dive first, then climb and go.', tip: 'Drop low for speed, then climb before the end.' },
  { heading: 20, side: -1, len: 3000, tilt: 3, face: 580, slope: 55, gap: 440, lat: -40, drop: 190,
    title: 'Sharp turn', text: 'Keep turning until you touch down.', tip: 'Look at the next ramp, not at the gap.' },
  { heading: -10, side: 1, len: 3400, tilt: 3, face: 500, slope: 56, gap: 640, lat: 40, drop: 200,
    title: 'All together', text: 'Long, narrow and around a corner. Then the finish.', tip: 'Leave high, turn smoothly, land on the line.' },
];

function prism(section, axis, extra) {
  const n = section.length;
  const verts = [...section, ...section.map((v) => add(v, axis))];
  const faces = [
    section.map((_, i) => i),
    section.map((_, i) => n + i),
    ...section.map((_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i]),
  ];
  return makeBrush(verts, faces, extra);
}

function platform(centre, yaw, halfW, halfL, extra) {
  const f = forwardOf(yaw);
  const r = rightOf(yaw);
  const back = add(centre, f, -halfL);
  const section = [
    add(back, r, -halfW),
    add(back, r, halfW),
    add(add(back, r, halfW), UP, -48),
    add(add(back, r, -halfW), UP, -48),
  ];
  return prism(section, f.map((c) => c * halfL * 2), extra);
}

const COURSES = {
  sunset: { specs: SUNSET, height: 0 },
  tutorial: { specs: TUTORIAL, height: 400 }
};

export const SEA_Y = -3900;

/** The same course the way src/looks draws one: a path, and the outlines of its ramps along it. */
function drawn(start, ramps, finish) {
  const path = [];
  const pieces = [];
  const shapes = [];
  const lay = (type, a, b, yaw, steps) => {
    pieces.push({ type });
    for (let i = path.length ? 1 : 0; i <= steps; i++) {
      const p = add(a, add(b, a, -1), i / steps);
      const last = path.at(-1);
      path.push({ p, yaw, piece: pieces.length - 1, at: last ? last.at + Math.hypot(...add(p, last.p, -1)) : 0 });
    }
  };
  let from = add(start.pos, forwardOf(0), 160);
  for (const ramp of ramps) {
    const [low, top, top2, far] = ramp.brush.verts;
    const axis = ramp.axisDir.map((c) => c * ramp.len);
    // The path runs under the ridge, at half its height.
    const middle = [top[0], (low[1] + top[1]) / 2, top[2]];
    lay('gap', from, middle, ramp.yaw, 3);
    const steps = Math.ceil(ramp.len / 420);
    lay('ridge', middle, add(middle, axis), ramp.yaw, steps);
    const outline = (ramp.side > 0 ? [low, top, far] : [far, top2, low]);
    for (let i = 0; i < steps; i++) shapes.push({ piece: pieces.length - 1, lane: 0, a: outline.map((v) => add(v, axis, i / steps)), b: outline.map((v) => add(v, axis, (i + 1) / steps)) });
    from = add(middle, axis);
  }
  lay('end', from, add(finish.centre, UP, 180), finish.yaw, 5);
  const nearest = (pos) => {
    let [best, gap] = [path[0], Infinity];
    for (const q of path) {
      const d = (q.p[0] - pos[0]) ** 2 + (q.p[1] - pos[1]) ** 2 + (q.p[2] - pos[2]) ** 2;
      if (d < gap) [best, gap] = [q, d];
    }
    return best;
  };
  const decks = [{ p: add(start.pos, UP, -1), yaw: 0, wide: 320, long: 320 }, { p: finish.centre, yaw: finish.yaw, wide: 2000, long: 2800 }];
  return { path, pieces, shapes, nearest, decks, gate: { p: add(finish.centre, UP, 180), yaw: finish.yaw, size: 0.42 } };
}

export function buildMap(id = 'sunset') {
  const { specs, height } = COURSES[id];
  const start = { pos: [0, height + 1, 0], yaw: 0 };
  const brushes = [platform([0, height, 0], 0, 160, 160, { kind: 'start' })];
  const ramps = [];
  let from = [0, height, -160];
  let lastYaw = 0;

  specs.forEach((spec, index) => {
    const yaw = rad(spec.heading);
    const mid = (yaw + lastYaw) / 2;
    const f = forwardOf(yaw);
    const into = rightOf(yaw).map((c) => c * spec.side);
    // Entry: the middle of the face, where the rider should land.
    const entry = add(
      add(add(from, forwardOf(mid), spec.gap), rightOf(mid), spec.lat),
      UP,
      -spec.drop,
    );
    const axisDir = [f[0], -Math.tan(rad(spec.tilt)), f[2]];
    const axis = axisDir.map((c) => c * spec.len);
    const halfRun = spec.face / 2 / Math.tan(rad(spec.slope));
    const low = add(add(entry, into, -halfRun), UP, -spec.face / 2);
    const top = add(add(entry, into, halfRun), UP, spec.face / 2);
    const top2 = add(top, into, 16);
    const far = add(add(top2, into, halfRun * 2), UP, -spec.face);
    const brush = prism([low, top, top2, far], axis, { kind: 'ramp', index });
    brushes.push(brush);

    let normal = normalize(cross(axisDir, add(top, low, -1)));
    if (normal[1] < 0) normal = normal.map((c) => -c);
    // Slide the feet out of the face until the hull just clears it.
    const clearance = (2 - hullOffset(normal)) / -dot(normal, into);
    const line = add(entry, into, -clearance);

    const ramp = {
      index, yaw, side: spec.side, len: spec.len, axisDir, into, normal, brush, entry, line, killY: 0,
      lesson: spec.title && { title: spec.title, text: spec.text, tip: spec.tip },
      bottomStart: low[1],
      bottomEnd: low[1] + axis[1],
      /** Ideal feet position a given distance along the ramp. */
      at: (d) => add(line, axisDir, d),
      /** Distance along the ramp of a world position. */
      along: (p) => dot([p[0] - line[0], 0, p[2] - line[2]], f),
    };
    ramps.push(ramp);
    from = add(entry, axis);
    lastYaw = yaw;
  });

  const f = forwardOf(lastYaw);
  const centre = add(add(from, f, 1900), UP, -560);
  brushes.push(platform(centre, lastYaw, 1000, 1400, { kind: 'finish' }));
  const finish = { centre, yaw: lastYaw };

  ramps.forEach((r, i) => {
    const next = ramps[i + 1];
    r.killY = Math.min(r.bottomEnd, next ? next.bottomStart : centre[1]) - 250;
  });
  return { id, start, brushes, ramps, finish, sea: SEA_Y, sections: ramps.length, ...drawn(start, ramps, finish) };
}
