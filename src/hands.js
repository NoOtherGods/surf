// The player's hands and butterfly knife. Drawn in their own small scene over
// the course, with their own camera, in centimetres. Purely for looks.
import * as THREE from 'three';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const GLOVE = '#33203f';
const TRIM = '#e8354a';
const SLEEVE = '#0c8c94';

// Animations are keyframes: seconds, then only what differs from the resting
// pose. blade and bite are the angles of the two moving parts, in half turns:
// blade 1 is folded into the handles. spin turns the whole knife round its
// pivot. open loosens the fingers and wave ripples them. x, y and z move the arm,
// in centimetres. tip, turn and roll bend the wrist, in radians.
const REST = { blade: 0, bite: 0, spin: 0, open: 0, wave: 0, x: 0, y: 0, z: 0, tip: 0, turn: 0, roll: 0 };
const ANGLES = ['blade', 'bite', 'spin'];
const clip = (hold, keys) => ({ hold, keys: keys.map(([t, pose]) => [t, { ...REST, ...pose }]) });

const DRAW = clip(null, [
  [0, { blade: 1, bite: 4, spin: -0.5, open: 0.6, x: 4, y: -14, tip: 0.7, turn: -1.1, roll: -1.1 }],
  [0.2, { blade: 1, bite: 3.6, spin: -0.3, open: 0.8, wave: 0.6, x: 0, y: -2, z: 2, tip: 0.3, turn: -0.9, roll: -0.9 }],
  [0.36, { blade: 0.1, bite: 2.7, spin: 0, open: 1, wave: 1, x: -2.5, y: 3.5, z: 3, tip: -0.35, turn: 0.2, roll: 0.75 }],
  [0.54, { blade: 0, bite: 1.5, spin: 0, open: 0.8, wave: 0.8, x: -1, y: 1.5, z: 2, tip: 0.15, turn: 0.75, roll: 0.1 }],
  [0.68, { bite: 0.15, open: 0.3, x: 0.6, y: 2.4, z: 0.5, tip: -0.25, turn: -0.35, roll: 0.45 }],
  [0.78, { x: 0.4, y: -1.8, tip: 0.3, turn: 0.1, roll: -0.35 }],
  [1.05, {}],
]);

// Held up and turned over while riding a ramp: a rollover, then show both
// sides. It stays on the last pose, and after a while does another flourish.
const SHOW = { x: -3, y: 4, z: 4, tip: -0.1, turn: 0.45, roll: 0.55 };
const INSPECT = clip(SHOW, [
  [0, {}],
  [0.2, { bite: -0.35, open: 0.6, wave: 0.5, x: 0.5, y: -1.5, z: 1, tip: 0.3, turn: -0.4, roll: -0.5 }],
  [0.42, { blade: 0.35, bite: -1.25, spin: 0.5, open: 1, wave: 1, x: -3, y: 4.5, z: 3, tip: -0.4, turn: -0.9, roll: 0.55 }],
  [0.6, { blade: 0.95, bite: -2, spin: 1.15, open: 1, wave: 1, x: -4, y: 6, z: 4, tip: -0.1, turn: -0.2, roll: 0.95 }],
  [0.78, { blade: 0.5, bite: -2.9, spin: 1.8, open: 1, wave: 1, x: -2.5, y: 4, z: 4, tip: 0.4, turn: 0.7, roll: 0.2 }],
  [0.94, { blade: 0, bite: -3.8, spin: 2, open: 0.5, wave: 0.4, x: -2, y: 5.4, z: 4, tip: -0.3, turn: 0.9, roll: -0.1 }],
  [1.06, { bite: -4, spin: 2, ...SHOW, y: 2.4, tip: 0.25, turn: 0.3, roll: 0.85 }],
  [1.35, { bite: -4, spin: 2, ...SHOW }],
]);
const AGAIN = 3.4; // seconds of holding before the next flourish
const SETTLE = 0.16; // seconds to blend from one animation into another

function sample({ keys }, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  // Curves through the keys, so spins keep their speed across them.
  const before = keys[Math.max(0, i - 1)][1];
  const after = keys[Math.min(keys.length - 1, i + 2)][1];
  const out = {};
  for (const k in REST) {
    const m0 = i === 0 ? 0 : (b[k] - before[k]) / 2;
    const m1 = i === keys.length - 2 ? 0 : (after[k] - a[k]) / 2;
    const u2 = u * u;
    const u3 = u2 * u;
    out[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
  }
  return out;
}

/** A rounded, tapering limb through some points: fingers and forearms. */
function limb(points, from, to, sides = 9) {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = points.length * 4;
  const geo = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = geo.attributes.position;
  const c = v(0, 0, 0);
  const q = v(0, 0, 0);
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, c);
    const r = from + ((to - from) * i) / steps;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      q.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  geo.computeVertexNormals();
  const tip = new THREE.SphereGeometry(to, sides, 7).translate(...points.at(-1));
  const root = new THREE.SphereGeometry(from, sides, 7).translate(...points[0]);
  return [geo, tip, root];
}

const ball = (at, size, turn = [0, 0, 0]) =>
  new THREE.SphereGeometry(1, 14, 10).scale(...size).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);

/** Many shapes as one mesh, so each colour costs one draw call. loose: the same shapes in other poses. */
function solid(geos, material, loose) {
  const join = (list, name) => {
    const all = [];
    for (const g of list.flat()) {
      const flat = g.index ? g.toNonIndexed() : g;
      for (const x of flat.attributes[name].array) all.push(x);
    }
    return new THREE.Float32BufferAttribute(all, 3);
  };
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', join(geos, 'position'));
  out.setAttribute('normal', join(geos, 'normal'));
  if (loose) {
    out.morphAttributes.position = loose.map((l) => join(l, 'position'));
    out.morphAttributes.normal = loose.map((l) => join(l, 'normal'));
  }
  return new THREE.Mesh(out, material);
}

const extrude = (shape, depth) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -depth / 2);

/** Handle hangs down from its pivot at the origin. */
function handle(material, dark) {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.45).lineTo(0.5, 0.45).lineTo(0.55, -9.4).quadraticCurveTo(0.5, -10.4, 0, -10.4).quadraticCurveTo(-0.5, -10.4, -0.55, -9.4).lineTo(-0.5, 0.45);
  for (let i = 0; i < 5; i++) {
    const hole = new THREE.Path();
    hole.absellipse(0, -1.7 - i * 1.8, 0.24, 0.55, 0, Math.PI * 2);
    s.holes.push(hole);
  }
  const g = new THREE.Group();
  const pin = new THREE.CylinderGeometry(0.22, 0.22, 1.2, 10).rotateX(Math.PI / 2);
  g.add(solid([extrude(s, 0.75)], material), solid([pin], dark));
  return g;
}

export class Hands {
  constructor(calm) {
    this.calm = calm;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 1, 200);
    this.scene.add(new THREE.HemisphereLight('#fff1dc', '#7c4a78', 2.6));
    const sun = new THREE.DirectionalLight('#ffe2b0', 2.6);
    sun.position.set(-3, 6, 3);
    this.scene.add(sun);

    const lambert = (color) => new THREE.MeshLambertMaterial({ color });
    const glove = lambert(GLOVE);
    const trim = lambert(TRIM);
    const sleeve = lambert(SLEEVE);
    const steel = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#ffffff', shininess: 60, flatShading: true });
    const grip = new THREE.MeshPhongMaterial({ color: '#8b93a3', specular: '#ffe2b0', shininess: 40 });
    const dark = lambert('#2b2233');

    this.paint = { glove, trim, sleeve, steel, grip };
    this.right = this.fist(glove, trim, sleeve);
    this.left = this.open(glove, trim, sleeve);
    this.knife = this.balisong(steel, grip, dark);
    this.hand.add(this.knife);
    this.scene.add(this.right, this.left);

    this.clock = 0;
    this.clip = null; // what the knife is doing, and for how long
    this.t = 0;
    this.pose = { ...REST };
    this.from = this.pose;
    this.blend = 1;
    this.riding = 0; // seconds on a ramp, or below zero since leaving it
    this.sway = 0;
    this.lift = 0;
    this.bump = 0;
    this.lastYaw = null;
    this.wasRiding = false;
  }

  arm(from, to, trim, sleeve) {
    const at = (t) => from.clone().lerp(to, t);
    return [solid([limb([at(0.12), at(0.17)], 3.15, 3.25, 14)], trim), solid([limb([at(0.19), at(0.6), at(1)], 3.05, 4.4, 14)], sleeve)];
  }

  /** Right hand, closed around the vertical axis. */
  fist(glove, trim, sleeve) {
    const g = new THREE.Group();
    const palm = ball([1.9, -0.2, 0.7], [1.5, 3.6, 2.1], [0, 0.4, 0]);
    const fingers = []; // each as [closed, loose]
    for (let i = 0; i < 4; i++) {
      const y = 2.6 - i * 1.75;
      const r = [1, 1.06, 1, 0.86][i];
      const closed = limb([v(2.2, y, -0.7), v(0.9, y + 0.1, -2.1 * r), v(-1, y, -1.9 * r), v(-1.9 * r, y - 0.1, -0.4), v(-1.3, y - 0.1, 0.95)], 0.98 * r, 0.76 * r);
      fingers.push([closed, limb([v(2.2, y, -0.7), v(1.3, y + 0.3, -2.9 * r), v(-0.4, y + 0.5, -4 * r), v(-2.4 * r, y + 0.5, -3.9 * r), v(-3.9 * r, y + 0.2, -2.9 * r)], 0.98 * r, 0.76 * r)]);
    }
    fingers.push([
      limb([v(2, 1.2, 2.2), v(1.3, 3, 2.3), v(0.1, 3.5, 1.9), v(-1.1, 3.1, 1.5)], 1.15, 0.8),
      limb([v(2, 1.2, 2.2), v(1.9, 3, 2.9), v(1.3, 4.4, 3), v(0.5, 5.3, 2.7)], 1.15, 0.8),
    ]);
    const wrist = v(2, -2.4, 1.6);
    // The hand bends at the wrist; the forearm only follows.
    this.wrist = new THREE.Group();
    this.wrist.position.copy(wrist);
    this.hand = new THREE.Group();
    this.hand.position.copy(wrist).negate();
    this.wrist.add(this.hand);
    const closed = fingers.map(([c]) => c);
    // One loose version per finger, so they can move one after another.
    const loose = fingers.map(([, l], i) => [palm, ...closed.map((c, j) => (i === j ? l : c))].flat());
    this.fingers = solid([palm, ...closed], glove, loose);
    this.hand.add(this.fingers, solid([0, 1, 2, 3].map((i) => ball([2.6, 2.6 - i * 1.75, -1.1], [0.62, 0.66, 0.62])), trim));
    g.add(this.wrist, solid([limb([wrist, v(2.2, -3.4, 2.2), v(2.6, -5, 3.4)], 2.05, 2.3, 12)], glove));
    g.add(...this.arm(wrist, v(9, -20, 17), trim, sleeve));
    return g;
  }

  /** Left hand, palm down and open for balance. */
  open(glove, trim, sleeve) {
    const g = new THREE.Group();
    const parts = [ball([0, 0, 0], [3.3, 1.25, 3.5])];
    const knuckles = [];
    for (let i = 0; i < 4; i++) {
      const x = 2.4 - i * 1.6;
      const long = [0.92, 1.05, 1, 0.8][i];
      const spread = (1.5 - i) * 0.55;
      const z = -2.3 - [0.1, 0.4, 0.3, -0.2][i];
      parts.push(limb([v(x, 0.1, z), v(x + spread * 0.5, 0.65, z - 2.2 * long), v(x + spread, 0.2, z - 4.2 * long), v(x + spread * 1.2, -1, z - 5.6 * long)], 0.95, 0.68));
      knuckles.push(ball([x, 0.75, z], [0.66, 0.5, 0.66]));
    }
    parts.push(limb([v(2.3, -0.2, 1.4), v(4.1, -0.1, -0.2), v(5, -0.2, -2), v(5, -0.7, -3.4)], 1.2, 0.78));
    const wrist = v(-0.4, -0.3, 3.8);
    parts.push(limb([v(0, 0, 1.6), wrist, v(-1.4, -1.8, 7)], 2.1, 2.3, 12));
    g.add(solid(parts, glove), solid(knuckles, trim), ...this.arm(wrist, v(-9, -13, 23), trim, sleeve));
    return g;
  }

  /** A plain butterfly knife: two handles that swing round a blade. */
  balisong(steel, grip, dark) {
    const g = new THREE.Group();
    this.blade = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-0.85, -0.5).lineTo(0.85, -0.5).lineTo(0.8, 1.2).lineTo(0.95, 1.6).lineTo(0.95, 6.4).quadraticCurveTo(0.7, 8.6, -0.75, 10.4).lineTo(-0.7, 7).lineTo(-0.85, 1.4).lineTo(-0.85, -0.5);
    this.edge = solid([extrude(s, 0.16)], steel);
    this.blade.add(this.edge);
    this.wear();
    this.safe = handle(grip, dark);
    this.bite = handle(grip, dark);
    this.safe.position.x = 0.62;
    this.bite.position.x = -0.62;
    g.add(this.blade, this.safe, this.bite);
    g.position.y = 4.6;
    return g;
  }

  /** Puts on a knife and a pair of gloves from the locker. The blade fades through its colours, base to tip. */
  wear({ blade = ['#c9d3dc'], grip = '#8b93a3', shine = false, glove = GLOVE, trim = TRIM, sleeve = SLEEVE } = {}) {
    const paint = this.paint;
    paint.grip.color.set(grip);
    paint.glove.color.set(glove);
    paint.trim.color.set(trim);
    paint.sleeve.color.set(sleeve);
    paint.steel.emissive.set(shine ? '#4a3a3a' : '#000000');
    const p = this.edge.geometry.attributes.position;
    const stops = blade.map((c) => new THREE.Color(c));
    const c = new THREE.Color();
    const out = [];
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(0.9999, (p.getY(i) + 0.5) / 10.9)) * (stops.length - 1);
      const k = Math.floor(t);
      c.copy(stops[k]).lerp(stops[Math.min(k + 1, stops.length - 1)], t - k);
      out.push(c.r, c.g, c.b);
    }
    this.edge.geometry.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  }

  resize(aspect) {
    this.aspect = aspect;
    this.camera.aspect = aspect;
    // Keep the hands the same share of a narrow or a wide screen.
    this.camera.fov = aspect < 1 ? 62 : 44;
    this.camera.updateProjectionMatrix();
    const size = aspect < 1 ? 0.8 : 0.9;
    this.right.scale.setScalar(size);
    this.left.scale.setScalar(size);
    this.reach = Math.tan((this.camera.fov * Math.PI) / 360) * 40 * aspect; // half the width, 40 cm out
  }

  play(next) {
    this.clip = next;
    this.t = 0;
    this.from = { ...this.pose };
    // Unwind whole turns, so blending never spins backwards through them.
    for (const k of ANGLES) this.from[k] -= Math.round(this.from[k] / 2) * 2;
    this.blend = 0;
  }

  /** Bring the knife out and flick it open. */
  draw() {
    if (this.calm) return;
    this.play(DRAW);
    this.blend = 1; // it comes from off screen
  }

  /** Inspect the knife on ramps, carry it normally in the air. */
  animate(onRamp, dt) {
    // Ramps come with small bumps, so ignore short changes either way.
    this.riding = onRamp ? Math.max(0, this.riding) + dt : Math.min(0, this.riding) - dt;
    this.t += dt;
    if (this.clip === DRAW && this.t > DRAW.keys.at(-1)[0]) this.clip = null;
    if (this.clip === null && this.riding > 0.12) this.play(INSPECT);
    if (this.clip === INSPECT && this.riding < -0.12) this.play(null);

    let goal = REST;
    if (this.clip) {
      const end = this.clip.keys.at(-1)[0];
      if (this.clip.hold && this.t > end) {
        // Holding it up: tilt it slowly to catch the light on both sides.
        const held = this.t - end;
        const e = Math.min(1, held / 0.5);
        goal = { ...sample(this.clip, end) };
        // Turn the wrist over, pause, and turn it back.
        const over = Math.max(-1, Math.min(1, Math.sin(held * 1.9) * 1.6));
        goal.turn += over * 0.85 * e;
        goal.tip += Math.sin(held * 1.9 + 0.6) * 0.28 * e;
        goal.roll += Math.cos(held * 1.9) * 0.18 * e;
        goal.y += Math.sin(held * 3.8) * 0.5 * e;
        goal.wave = 0.12 * e;
        if (held > AGAIN) this.play(INSPECT);
      } else goal = sample(this.clip, this.t);
    }
    this.blend = Math.min(1, this.blend + dt / SETTLE);
    const u = this.blend * this.blend * (3 - 2 * this.blend);
    for (const k in REST) this.pose[k] = this.from[k] + (goal[k] - this.from[k]) * u;
  }

  update(game, yaw, dt) {
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    this.clock += dt;

    const turned = this.lastYaw === null || this.calm ? 0 : Math.max(-3, Math.min(3, (yaw - this.lastYaw) / dt));
    this.lastYaw = yaw;
    this.sway += (turned - this.sway) * ease(7);
    const riding = !!game.rampNormal;
    this.lift += ((this.calm || riding || game.state !== 'running' ? 0 : Math.max(-1, Math.min(1, -game.vel[1] / 900))) - this.lift) * ease(5);
    if (!this.calm) this.animate(riding && game.state === 'running', dt);
    if (riding && !this.wasRiding && !this.calm) this.bump = 1;
    this.wasRiding = riding;
    this.bump *= Math.exp(-6 * dt);

    const breathe = this.calm ? 0 : Math.sin(this.clock * 1.7) * 0.25;
    const drop = breathe + this.lift * 1.8 - this.bump * 1.6;
    const slide = this.sway * 0.9;
    const out = Math.min(this.reach * 0.62, 17);
    const base = this.aspect < 1 ? -12.6 : -9.5;
    this.right.position.set(out + slide, base + drop, -38);
    this.right.rotation.set(-0.55 + this.lift * 0.12, 0.25 + this.sway * 0.03, 0.42 + this.sway * 0.05);
    this.left.position.set(-out + slide, base - 1 + drop * 1.2 + this.lift, -38);
    this.left.rotation.set(0.5 + this.lift * 0.2, -0.3 + this.sway * 0.03, 0.25 + this.sway * 0.05 - this.lift * 0.15);

    const p = this.pose;
    // On a tall screen a raised knife would cover where the player is heading.
    const tall = this.aspect < 1;
    this.right.position.x += tall && p.x < 0 ? p.x * 0.4 : p.x;
    this.right.position.y += tall && p.y > 0 ? p.y * 0.2 : p.y;
    this.right.position.z += p.z;
    this.wrist.rotation.set(p.tip, p.turn, p.roll);
    this.right.rotation.x += p.tip * 0.25;
    this.right.rotation.y += p.turn * 0.2;
    this.right.rotation.z += p.roll * 0.3;
    // The free hand counterbalances.
    this.left.position.x -= p.x * 0.35;
    this.left.position.y -= p.y * 0.3;
    this.left.rotation.z -= p.roll * 0.18;
    this.left.rotation.x += p.tip * 0.3;
    this.blade.rotation.z = p.blade * Math.PI;
    this.bite.rotation.z = p.bite * Math.PI;
    this.knife.rotation.z = p.spin * Math.PI;
    this.fingers.morphTargetInfluences.forEach((_, i, all) => {
      const ripple = p.wave * 0.45 * Math.sin(this.clock * 17 - i * 1.1);
      all[i] = Math.max(0, Math.min(1, p.open + ripple));
    });
  }
}
