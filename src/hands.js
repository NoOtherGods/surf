// The player's hands and butterfly knife. Drawn in their own small scene over
// the course, with their own camera, in centimetres. Purely for looks.
import * as THREE from 'three';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const GLOVE = '#33203f';
const TRIM = '#e8354a';
const SLEEVE = '#0c8c94';
const FLIP = 0.75; // seconds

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

/** Many shapes as one mesh, so each colour costs one draw call. */
function solid(geos, material) {
  const position = [];
  const normal = [];
  for (const g of geos.flat()) {
    const flat = g.index ? g.toNonIndexed() : g;
    for (const x of flat.attributes.position.array) position.push(x);
    for (const x of flat.attributes.normal.array) normal.push(x);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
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
    const steel = new THREE.MeshPhongMaterial({ color: '#c9d3dc', specular: '#ffffff', shininess: 60, flatShading: true });
    const grip = new THREE.MeshPhongMaterial({ color: '#8b93a3', specular: '#ffe2b0', shininess: 40 });
    const dark = lambert('#2b2233');

    this.right = this.fist(glove, trim, sleeve);
    this.left = this.open(glove, trim, sleeve);
    this.knife = this.balisong(steel, grip, dark);
    this.right.add(this.knife);
    this.scene.add(this.right, this.left);

    this.clock = 0;
    this.flipping = 1; // 0 to 1 through the flip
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
    const parts = [ball([1.9, -0.2, 0.7], [1.5, 3.6, 2.1], [0, 0.4, 0])];
    for (let i = 0; i < 4; i++) {
      const y = 2.6 - i * 1.75;
      const r = [1, 1.06, 1, 0.86][i];
      parts.push(limb([v(2.2, y, -0.7), v(0.9, y + 0.1, -2.1 * r), v(-1, y, -1.9 * r), v(-1.9 * r, y - 0.1, -0.4), v(-1.3, y - 0.1, 0.95)], 0.98 * r, 0.76 * r));
    }
    parts.push(limb([v(2, 1.2, 2.2), v(1.3, 3, 2.3), v(0.1, 3.5, 1.9), v(-1.1, 3.1, 1.5)], 1.15, 0.8));
    const wrist = v(2, -2.4, 1.6);
    parts.push(limb([v(1.9, -1, 1), wrist, v(2.6, -5, 3.4)], 1.9, 2.3, 12));
    g.add(solid(parts, glove), solid([0, 1, 2, 3].map((i) => ball([2.6, 2.6 - i * 1.75, -1.1], [0.62, 0.66, 0.62])), trim));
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
    this.blade.add(solid([extrude(s, 0.16)], steel));
    this.safe = handle(grip, dark);
    this.bite = handle(grip, dark);
    this.safe.position.x = 0.62;
    this.bite.position.x = -0.62;
    g.add(this.blade, this.safe, this.bite);
    g.position.y = 4.6;
    return g;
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

  /** Open the knife with a flourish. */
  flip() {
    if (!this.calm) this.flipping = 0;
  }

  update(game, yaw, dt) {
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    this.clock += dt;
    this.flipping = Math.min(1, this.flipping + dt / FLIP);

    const turned = this.lastYaw === null || this.calm ? 0 : Math.max(-3, Math.min(3, (yaw - this.lastYaw) / dt));
    this.lastYaw = yaw;
    this.sway += (turned - this.sway) * ease(7);
    const riding = !!game.rampNormal;
    this.lift += ((this.calm || riding || game.state !== 'running' ? 0 : Math.max(-1, Math.min(1, -game.vel[1] / 900))) - this.lift) * ease(5);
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

    // From folded to open, with one extra turn of the loose handle.
    const t = this.flipping;
    const e = t * t * (3 - 2 * t);
    this.blade.rotation.z = Math.PI * (1 - e);
    this.bite.rotation.z = Math.PI * 4 * (1 - e);
    this.right.rotation.z += Math.sin(t * Math.PI) * 0.25;
  }
}
