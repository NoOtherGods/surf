import { add, forwardOf, rightOf, makeBrush, hullOffset, normalize, cross, dot } from './physics.js';

const rad = (d) => (d * Math.PI) / 180;
const UP = [0, 1, 0];

// heading: compass direction of the ramp in degrees, positive is left.
// side: 1 when the ramp is on your right, -1 when it is on your left.
// tilt: how steeply the ramp runs downhill. face: height of the surfable face.
// gap/lat/drop: where this ramp's entry sits relative to the last ramp's exit.
const RAMPS = [
  { heading: 0, side: 1, len: 3400, tilt: 15, face: 800, slope: 52, gap: 100, lat: 0, drop: 220 },
  { heading: 12, side: -1, len: 3400, tilt: 6, face: 760, slope: 53, gap: 220, lat: -60, drop: 190 },
  { heading: -8, side: 1, len: 3800, tilt: 5, face: 700, slope: 54, gap: 280, lat: 60, drop: 200 },
  { heading: -28, side: -1, len: 4200, tilt: 4, face: 660, slope: 55, gap: 340, lat: -20, drop: 210 },
  { heading: -8, side: 1, len: 4600, tilt: 4, face: 620, slope: 56, gap: 400, lat: 20, drop: 220 },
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

export function buildMap() {
  const start = { pos: [0, 1, 0], yaw: 0 };
  const brushes = [platform([0, 0, 0], 0, 160, 160, { kind: 'start' })];
  const ramps = [];
  let from = [0, 0, -160];
  let lastYaw = 0;

  RAMPS.forEach((spec, index) => {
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
  return { id: 'sunset', start, brushes, ramps, finish, sections: ramps.length };
}
