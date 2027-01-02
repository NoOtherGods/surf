// Source-style player movement. Units are Source units, Y is up, yaw is in
// radians and increases when turning left. No rendering or DOM in here, so the
// same code runs in the game and in the tests.

export const TICK = 0.01; // 100 tick
export const GRAVITY = 800;
export const AIR_ACCEL = 150;
export const AIR_CAP = 30;
export const WISH_SPEED = 250;
export const MAX_VELOCITY = 3500; // where Counter-Strike stops, on each axis: here only on the first Prism, in Demo
export const FRICTION = 4;
export const WALKABLE = 0.7; // surfaces with normal.y below this are surfed
// Source uses 16 and 72 with the eye at 64. On a phone that much unseen body
// below the camera kept hitting things the player thought they had cleared.
export const HULL_HALF = 10;
export const HULL_HEIGHT = 48;
export const EYE = 40;
const EPS = 0.03125;

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const forwardOf = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
export const rightOf = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
export const yawOf = (v) => Math.atan2(-v[0], -v[2]);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Distance from the player's origin (feet) to the hull corner deepest along -n. */
export const hullOffset = (n) =>
  -Math.abs(n[0]) * HULL_HALF - Math.abs(n[2]) * HULL_HALF + (n[1] < 0 ? n[1] * HULL_HEIGHT : 0);

// Every brush has these six, so they share them.
const AXES = [0, 1, 2].flatMap((axis) => [1, -1].map((s) => [0, 1, 2].map((k) => (k === axis ? s : 0))));

/** Convex brush from its faces (each a list of at least 3 points). */
export function makeBrush(verts, faces, extra = {}) {
  const centre = verts.reduce((s, v) => add(s, v, 1 / verts.length), [0, 0, 0]);
  const planes = [];
  const push = (n, d) => {
    if (!planes.some((p) => dot(p.n, n) > 0.99999)) planes.push({ n, d: d - hullOffset(n) });
  };
  for (const f of faces) {
    const [a, b, c] = f.map((i) => verts[i]);
    let n = normalize(cross(add(b, a, -1), add(c, a, -1)));
    if (dot(n, centre) > dot(n, a)) n = [-n[0], -n[1], -n[2]];
    push(n, dot(n, a));
  }
  // Axial bevels keep the swept box from catching on phantom corners.
  for (const n of AXES) push(n, Math.max(...verts.map((v) => dot(v, n))));
  return { verts, faces, planes, ...extra };
}

/** Sweep the player hull from a to b. */
export function trace(brushes, a, b) {
  // Asked hundreds of times a second, so nothing is made on the way but the answer.
  let first = 1;
  let on = null;
  let met = null;
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  const list = brushes.near ? brushes.near(a, b) : brushes;
  for (let i = 0; i < list.length; i++) {
    const brush = list[i];
    const { planes } = brush;
    let enter = -1;
    let leave = 1;
    let normal = null;
    let startOut = false;
    let miss = false;
    for (let k = 0; k < planes.length; k++) {
      const { n, d } = planes[k];
      const d1 = ax * n[0] + ay * n[1] + az * n[2] - d;
      const d2 = bx * n[0] + by * n[1] + bz * n[2] - d;
      if (d1 > 0) startOut = true;
      if (d1 > 0 && (d2 >= EPS || d2 >= d1)) {
        miss = true;
        break;
      }
      if (d1 <= 0 && d2 <= 0) continue;
      if (d1 > d2) {
        const f = Math.max(0, (d1 - EPS) / (d1 - d2));
        if (f > enter) {
          enter = f;
          normal = n;
        }
      } else {
        leave = Math.min(leave, (d1 + EPS) / (d1 - d2));
      }
    }
    if (miss) continue;
    if (!startOut) return { fraction: 0, normal: null, brush, startSolid: true };
    if (normal && enter < leave && enter < first) {
      first = enter;
      on = normal;
      met = brush;
    }
  }
  return { fraction: first, normal: on, brush: met, startSolid: false };
}

// Leave a surface by a hair. Without this, rounding can leave the clipped
// velocity pointing into the surface, and the rest of the tick is lost to
// hitting it again: the player freezes in place for that tick.
const NUDGE = 1e-4;

export function clipVelocity(v, n) {
  return add(v, n, NUDGE - dot(v, n));
}

/** The fastest way on along the edge between two of the planes that none of them stops, if there is one. */
function alongCrease(planes, v) {
  let best = null;
  let most = 1;
  planes.forEach((a, i) => planes.slice(0, i).forEach((b) => {
    const line = cross(a, b);
    const long = Math.hypot(...line);
    if (long < 0.05) return; // as good as one plane
    const dir = line.map((c) => c / long);
    const way = dir.map((c) => c * dot(dir, v));
    const speed = Math.hypot(...way);
    if (speed > most && planes.every((n) => dot(way, n) > -0.02 * speed)) {
      most = speed;
      best = way;
    }
  }));
  // A hair off all of them, so that the next step is not spent on hitting them again.
  return best && planes.reduce((w, n) => add(w, n, Math.max(0, NUDGE - dot(w, n))), best);
}

/** Slide along everything we hit this tick. Returns the contacts. */
export function slideMove(brushes, p, dt) {
  const contacts = [];
  const planes = [];
  const primal = p.vel;
  let original = p.vel;
  let left = dt;
  for (let bump = 0; bump < 4 && left > 0; bump++) {
    const tr = trace(brushes, p.pos, add(p.pos, p.vel, left));
    if (tr.startSolid) {
      p.vel = [0, 0, 0];
      break;
    }
    if (tr.fraction > 0) {
      p.pos = add(p.pos, p.vel, left * tr.fraction);
      original = p.vel;
      planes.length = 0;
    }
    if (tr.fraction === 1) break;
    contacts.push(tr);
    left *= 1 - tr.fraction;
    planes.push(tr.normal);

    let resolved = false;
    for (const n of planes) {
      const v = clipVelocity(original, n);
      if (planes.every((m) => m === n || dot(v, m) >= 0)) {
        p.vel = v;
        resolved = true;
        break;
      }
    }
    if (!resolved) {
      if (planes.length !== 2) {
        // At the bottom of a tunnel, where two stretches of it meet: on along the crease, not to a dead stop.
        p.vel = alongCrease(planes, original);
        if (!p.vel) {
          p.vel = [0, 0, 0];
          break;
        }
      } else {
        const dir = normalize(cross(planes[0], planes[1]));
        p.vel = dir.map((c) => c * dot(dir, p.vel));
      }
    }
    if (dot(p.vel, primal) <= 0) {
      p.vel = [0, 0, 0];
      break;
    }
  }
  return contacts;
}

/** The whole trick of surfing: only 30 u/s counts, but it counts every tick. */
export function airAccelerate(vel, wishDir, dt) {
  const room = Math.min(WISH_SPEED, AIR_CAP) - dot(vel, wishDir);
  if (room <= 0) return vel;
  return add(vel, wishDir, Math.min(AIR_ACCEL * WISH_SPEED * dt, room));
}

/** Advance one tick in the air or on a ramp. strafe: -1 is A, 1 is D. */
export function airTick(brushes, p, yaw, strafe, dt = TICK) {
  p.vel = [p.vel[0], p.vel[1] - (GRAVITY * dt) / 2, p.vel[2]];
  if (strafe) {
    const r = rightOf(yaw);
    p.vel = airAccelerate(p.vel, [r[0] * strafe, 0, r[2] * strafe], dt);
  }
  const contacts = slideMove(brushes, p, dt);
  const cap = p.cap ?? Infinity;
  p.vel = p.vel.map((c) => Math.max(-cap, Math.min(cap, c)));
  p.vel[1] -= (GRAVITY * dt) / 2;
  return contacts;
}
