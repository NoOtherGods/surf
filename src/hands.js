// The player's hands and butterfly knife. Drawn in their own small scene over
// the course, with their own camera, in centimetres. Purely for looks.
import * as THREE from 'three';
import { glove as GLOVE_MESH, sleeve as SLEEVE_MESH } from './handmesh.js';
import { DIGITS, WRIST } from './skeleton.js';
import { buildKnife, finish, paints } from './knives.js';
import { MOVES } from './moves/index.js';
import { ANGLES, REST, sample } from './moves/rig.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const GLOVE = '#33203f';
const TRIM = '#e8354a';
const SLEEVE = '#0c8c94';

// How the hands are held. Bends are in radians: three joints from the knuckle
// to the tip, then a lean sideways, gripping the knife and letting it swing.
const SLANT = 0.42;
const HELD = [0.4, -1.9, 2.55]; // where in the hand the knife's axis passes
const ARM = [7, -14, 17];
const LEFT_ARM = [-8, -9, 20];
const GRIP = [
  [[1.01, 1.85, 0.59, -0.05], [0.35, 0.35, 0.2, 0]],
  [[1.6, 1.74, 1.0, 0.1], [0.35, 0.35, 0.2, 0]],
  [[1.6, 1.53, 0.84, 0.1], [0.35, 0.35, 0.2, 0]],
  [[1.6, 1.22, 0.58, 0], [0.35, 0.35, 0.2, 0]],
  [[-0.36, 1, 1.3, -0.08], [-0.45, 0.68, 1.3, 0.17]],
];
// The thumb sticking out: how it lies against its rest, joint by joint.
const THUMB_OUT = [[0.05, 0, -0.55], [0.12, 0, 0], [-0.1, 0, 0]].map((turn) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'ZXY')));
const RELAXED = [
  [0.02, 0.3, 0.2, 0.05],
  [0.16, 0.38, 0.24, 0],
  [0.22, 0.42, 0.26, -0.03],
  [0.16, 0.4, 0.26, -0.1],
  [-0.05, 0.12, 0.25, 0],
];
const RING = new THREE.Vector3();
const SPOT = new THREE.Vector3();
const UPWARD = v(0, 1, 0);
// From the hand's own axes (fingers up, palm to the eye) to how it holds a knife.
const FRAME = new THREE.Matrix4()
  .makeRotationX(SLANT)
  .multiply(new THREE.Matrix4().makeBasis(v(0, 1, 0), v(0, 0, -1), v(-1, 0, 0)))
  .multiply(new THREE.Matrix4().makeTranslation(...HELD.map((c) => -c)));
// Where a ring goes on the index finger, and a point past its tip on the way there.
const ON_INDEX = v(3.25, 4.7, 0).applyMatrix4(FRAME);
const OFF_TIP = v(4.4, 12, 8).applyMatrix4(FRAME);
const STAND = 4.6; // height in the hand where the blade meets the handle
const TILT = [-0.55, 0.25, 0.42]; // how the whole right arm leans
// Turns the upright hold into the resting one: the blade reaches ahead, a little
// to the left, with its edge down, and the back of the hand is to the eye.
const ACROSS = (() => {
  const up = v(-0.84, 0.42, -0.34).normalize();
  const back = v(-0.3, -0.9, 0.2);
  back.addScaledVector(up, -back.dot(up)).normalize();
  const seen = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(back), up, back));
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(...TILT)).invert().multiply(seen);
})();
const ARM_ACROSS = v(0.4, -0.66, 0.64).normalize().applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...TILT)).invert());
const RESTING = { tall: v(-6.5, -1.5, 0), wide: v(-2, -1, 0) };
// How each handle sits in the closed hand: across it, along
// it, towards the wrist, and how
// much every finger gives, from index to thumb.
const SEAT = {
  butterfly: [-0.34, -0.11, 0.49, 0, 0, 0.06, 0, 0],
  karambit: [0, 0, 0, 0, 0, 0, 0, 0],
  bayonet: [0, 0.85, 0.3, 0, 0.1, 0.04, 0, 0],
  m9: [0, 1.6, 0.45, 0.02, 0.15, 0.09, 0, 0],
  paracord: [0, -0.15, 0.19, 0.12, 0.14, 0.06, 0, 0],
  fin: [0, 0.7, 0.22, 0.12, 0.09, 0.04, 0, 0],
  prism: [0, 1.2, 0, 0, 0.14, 0.04, 0.01, 0],
};
const GIVE = [0.1, 0.2, 0.2, 0.2, 0]; // how far each finger gives way while the knife turns in the hand
const BEND = new THREE.Quaternion();
const STRAIGHT = new THREE.Quaternion();
const EULER = new THREE.Euler();

const CHANCE = 0.12; // of a flourish at each take-off, which fills about a fifth of a run
const TAKEOFF = 0.12; // seconds off the ramp before it counts as flying
const SETTLE = 0.16; // seconds to blend from one animation into another

/** Unpacks what scripts/sculpt.mjs wrote. */
function unpack(mesh) {
  const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(mesh.position)), (c) => c / 800), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(mesh.normal)), 3, true));
  geo.setAttribute('looks', new THREE.BufferAttribute(new Int8Array(bytes(mesh.looks)), 3, true));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(mesh.index)), 1));
  if (mesh.bones) {
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bytes(mesh.bones)), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bytes(mesh.weights)), 4, true));
  }
  return geo;
}

/**
 * Cloth with sewn-on patches. looks holds, for every point, how far it is
 * inside a trim patch and a leather patch, and how much light gets to it.
 */
function cloth(color, trim, weave) {
  const material = new THREE.MeshLambertMaterial({ color });
  material.trim = { value: new THREE.Color(trim) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.trim = material.trim;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 looks;\nvarying vec3 vLooks;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLooks = looks;\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 trim;\nvarying vec3 vLooks;\nvarying vec3 vRest;')
      .replace(
        '#include <color_fragment>',
        `
        vec2 patches = clamp(vLooks.xy / max(fwidth(vLooks.xy), 1e-4) + 0.5, 0.0, 1.0);
        vec3 fabric = diffuseColor.rgb;
        // A knit that fades out before it would shimmer.
        vec2 knit = vRest.xy * ${weave.toFixed(1)};
        float seen = 1.0 - smoothstep(0.25, 0.9, max(fwidth(knit.x), fwidth(knit.y)));
        fabric *= 1.0 + 0.16 * seen * sin(knit.x + 1.2 * sin(knit.y)) * sin(knit.y * 0.5);
        vec3 leather = mix(fabric * 0.5, vec3(0.03, 0.02, 0.035), 0.3);
        // A seam runs round the leather, with stitches beside it.
        float seam = 1.0 - smoothstep(0.02, 0.07, abs(vLooks.y));
        vec3 look = mix(fabric, leather, patches.y);
        look *= 1.0 - 0.45 * seam;
        look = mix(look, trim * (0.82 + 0.18 * smoothstep(0.0, 0.3, vLooks.x)), patches.x);
        look *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.09, abs(vLooks.x)));
        diffuseColor.rgb = look * mix(vec3(0.3, 0.24, 0.4), vec3(1.0), smoothstep(0.1, 1.0, vLooks.z));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += (0.05 + diffuseColor.rgb * 0.9) * edge * smoothstep(-0.4, 0.8, normal.y) * vLooks.z;
        // Leather and trim catch a soft highlight.
        float gloss = pow(saturate(dot(normal, normalize(vec3(-0.35, 0.75, 0.55)))), 18.0);
        outgoingLight += gloss * vLooks.z * vec3(1.0, 0.86, 0.7) * mix(0.03, 0.16, max(patches.x, patches.y));
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `cloth${weave}`;
  return material;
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

    this.paint = { glove: cloth(GLOVE, TRIM, 34), sleeve: cloth(SLEEVE, TRIM, 22) };
    this.steel = paints();
    this.shapes = [unpack(GLOVE_MESH), unpack(SLEEVE_MESH)];
    this.right = this.fist();
    this.left = this.open();
    this.wear();
    this.scene.add(this.right, this.left);

    this.size = 1;
    this.clock = 0;
    this.clip = null; // what the knife is doing, and for how long
    this.t = 0;
    this.pose = { ...REST };
    this.from = this.pose;
    this.blend = 1;
    this.air = 0; // seconds since touching a ramp
    this.random = Math.random;
    this.sway = 0;
    this.lift = 0;
    this.bump = 0;
    this.lastYaw = null;
    this.wasRiding = false;
  }

  /**
   * A gloved hand and its sleeve. still holds the arm and moving the hand, both
   * in the skeleton's own axes. The arm runs from the wrist towards toward.
   */
  limb(still, moving, toward) {
    const joint = new THREE.Group();
    joint.position.set(...WRIST);
    joint.quaternion.setFromUnitVectors(v(0, -1, 0), toward.clone().normalize());
    const arm = new THREE.Bone();
    arm.position.set(...WRIST).negate();
    joint.add(arm);
    still.add(joint);
    const palm = new THREE.Bone();
    moving.add(palm);
    const bones = [arm, palm];
    const inverses = [new THREE.Matrix4(), new THREE.Matrix4()];
    const digits = DIGITS.map(({ axes, joints, bones: lengths }) => {
      const base = new THREE.Matrix4().makeBasis(...axes.map((a) => v(...a)));
      return joints.slice(0, 3).map((at, k) => {
        const bone = new THREE.Bone();
        if (k === 0) {
          bone.position.set(...at);
          bone.quaternion.setFromRotationMatrix(base);
          bone.userData.rest = bone.quaternion.clone();
          palm.add(bone);
        } else {
          bone.position.y = lengths[k - 1];
          bones.at(-1).add(bone);
        }
        bones.push(bone);
        inverses.push(base.clone().setPosition(...at).invert());
        return bone;
      });
    });
    const mesh = new THREE.SkinnedMesh(this.shapes[0], this.paint.glove);
    mesh.frustumCulled = false;
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
    still.add(mesh);
    const sleeve = new THREE.Mesh(this.shapes[1], this.paint.sleeve);
    sleeve.frustumCulled = false;
    arm.add(sleeve);
    return digits;
  }

  /** Right hand, closed around the knife, which stands on the vertical axis. */
  fist() {
    const g = new THREE.Group();
    // Fingers go away from the eye, the palm faces left, and the wrist sits
    // lower than the knuckles, so the handles cross the palm at a slant.
    const frame = FRAME;
    const place = (o) => {
      frame.decompose(o.position, o.quaternion, o.scale);
      return o;
    };
    const wrist = v(...WRIST).applyMatrix4(frame);
    // The hand bends at the wrist; the arm only follows.
    this.wrist = new THREE.Group();
    this.wrist.position.copy(wrist);
    this.hand = new THREE.Group();
    this.hand.position.copy(wrist).negate();
    this.wrist.add(this.hand);
    const still = place(new THREE.Group());
    const moving = place(new THREE.Group());
    this.hand.add(moving);
    g.add(this.wrist, still);
    const toward = v(...ARM).transformDirection(frame.clone().invert());
    this.fingers = this.limb(still, moving, toward);
    this.sleeve = { joint: still.children[0], frame: still.quaternion, up: v(...ARM).normalize() };
    this.curl(this.fingers, [0, 0, 0, 0, 0]);
    return g;
  }

  /** Bends the fingers of the knife hand, each from gripping (0) to loose (1). */
  curl(digits, loose) {
    digits.forEach((bones, i) => {
      const [grip, free] = GRIP[i];
      bones.forEach((bone, k) => {
        const [a, side = 0] = [grip[k] + (free[k] - grip[k]) * loose[i], k === 0 ? grip[3] + (free[3] - grip[3]) * loose[i] : 0];
        BEND.setFromEuler(EULER.set(a, 0, side, 'ZXY'));
        if (k === 0) bone.quaternion.copy(bone.userData.rest).multiply(BEND);
        else bone.quaternion.copy(BEND);
      });
    });
  }

  /** Points the arm where it goes, rolled along with the hand so the sleeve never wrings. */
  twist() {
    const { joint, frame, up } = this.sleeve;
    const toward = up.clone().lerp(ARM_ACROSS, this.pose.hold).normalize();
    const hand = this.wrist.quaternion.clone().multiply(frame);
    const down = v(0, -1, 0).applyQuaternion(hand);
    BEND.setFromUnitVectors(down, toward).multiply(hand);
    joint.quaternion.copy(frame).invert().multiply(BEND);
  }

  /** Left hand, palm down and open for balance. */
  open() {
    const g = new THREE.Group();
    // The same hand, mirrored.
    const still = new THREE.Group();
    const frame = new THREE.Matrix4().makeBasis(v(1, 0, 0), v(0, 0, -1), v(0, -1, 0)).multiply(new THREE.Matrix4().makeTranslation(0, 4.5, 0));
    still.matrixAutoUpdate = false;
    still.matrix.copy(frame);
    g.add(still);
    const toward = v(...LEFT_ARM).transformDirection(frame.clone().invert());
    this.spread = this.limb(still, still, toward);
    return g;
  }

  /** Puts on a knife, its finish and a pair of gloves from the locker. */
  wear({ model = 'butterfly', glove = GLOVE, trim = TRIM, sleeve = SLEEVE, ...look } = {}) {
    const { paint } = this;
    paint.glove.color.set(glove);
    paint.glove.trim.value.set(trim);
    paint.sleeve.trim.value.set(trim);
    paint.sleeve.color.set(sleeve);
    if (this.knife?.id !== model) {
      this.knife?.group.traverse((o) => o.geometry?.dispose());
      this.knife?.group.removeFromParent();
      this.knife = buildKnife(model, this.steel);
      this.hand.add(this.knife.group);
      // A curved blade is held higher, so that its point still aims ahead.
      this.across = ACROSS.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), this.knife.lean ?? 0));
      const [, , , ...slack] = SEAT[model];
      this.seat = SEAT[model];
      this.slack = slack;
      this.clip = null;
      this.pose = { ...REST };
      this.moveKnife(REST);
    }
    finish(this.knife, this.steel, look);
  }

  /** Moves the knife and its parts to match a pose. */
  moveKnife(p) {
    const { group, pivot, flips, bite, floats, shards } = this.knife;
    // Turned about its ring, which is in the hand or slides over the fingertip.
    group.rotation.set(SLANT * p.hook + p.kp, p.kw, (p.spin + p.flip) * Math.PI);
    // At rest the edge runs along the knuckles; a raised hand shows the flat.
    group.rotateY((p.whirl - (this.knife.trick === 'swing' ? 0 : p.hold / 2)) * Math.PI);
    const centre = p.flip || p.at || p.by ? [p.by, p.at] : pivot;
    const u = p.hook;
    const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
    RING.set(centre[0], STAND + centre[1] + (floats ? 0 : p.rise), 0).multiplyScalar(a).addScaledVector(OFF_TIP, b).addScaledVector(ON_INDEX, c);
    group.position.copy(RING).sub(v(...centre, 0).applyEuler(group.rotation));
    const [sx, sy, sz] = this.seat;
    group.position.x += p.kx + sx * p.hold;
    group.position.y += p.ky + sy * (p.hold + 3 * p.hold * (1 - p.hold));
    group.position.z += p.kz + sz * p.hold;
    if (flips) flips.rotation.z = p.blade * Math.PI;
    if (bite) bite.rotation.z = p.bite * Math.PI;
    if (floats) {
      floats.position.set(0, p.rise + (this.calm ? 0 : Math.sin(this.clock * 2.2) * 0.12), 0);
      floats.rotation.set(0, p.twist * Math.PI, 0);
      if (p.free) {
        // Where they would be if the handle had never moved.
        const [at, turned] = [floats.position.clone(), floats.quaternion.clone()];
        const back = group.quaternion.clone().invert();
        at.y += STAND;
        floats.position.lerp(at.sub(group.position).applyQuaternion(back), p.free);
        floats.quaternion.slerp(back.multiply(turned), p.free);
      }
    }
    shards?.forEach(({ part, home, away, tumble }, i) => {
      const s = p[`s${i}`];
      const wide = Math.max(0, s);
      const size = Math.min(1, Math.max(0.001, 1 + s)) + (i ? wide * 0.3 : 0);
      part.scale.setScalar(size);
      part.rotation.set(tumble[0] * wide, (i ? p.orbit * Math.PI : 0) + tumble[1] * wide, tumble[2] * wide);
      RING.set(...home).multiplyScalar(Math.min(1, 1 + s)).addScaledVector(SPOT.set(...away), wide);
      RING.applyAxisAngle(UPWARD, p.orbit * Math.PI);
      part.position.copy(RING).sub(SPOT.set(...home).multiplyScalar(size).applyEuler(part.rotation));
    });
  }

  resize(aspect) {
    this.aspect = aspect;
    this.camera.aspect = aspect;
    // Keep the hands the same share of a narrow or a wide screen.
    this.camera.fov = aspect < 1 ? 62 : 44;
    this.camera.updateProjectionMatrix();
    this.full = aspect < 1 ? 0.8 : 0.9; // scale at a size of 1
    this.floor = Math.tan((this.camera.fov * Math.PI) / 360) * 40;
    this.reach = this.floor * aspect; // half the width, 40 cm out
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
    this.play(MOVES[this.knife.id].draw);
    this.blend = 1; // it comes from off screen
  }

  /** Show the knife off: any of its inspects, but not the same one twice running. */
  inspect(n) {
    const all = MOVES[this.knife.id].inspects;
    const fresh = all.filter((c) => c !== this.last || all.length === 1);
    this.last = all[n] ?? fresh[Math.floor(this.random() * fresh.length)] ?? fresh[0];
    this.play(this.last);
  }

  /** Some take-offs start a flourish, which then plays to its end, landing or not. */
  animate(flying, dt) {
    const before = this.air;
    this.air = flying ? this.air + dt : 0;
    this.t += dt;
    if (this.clip && this.t > this.clip.length) {
      this.clip = null;
      // Whole turns look the same as none.
      for (const k of ANGLES) this.pose[k] -= Math.round(this.pose[k] / 2) * 2;
      this.from = { ...this.pose };
    }
    const tookOff = before < TAKEOFF && this.air >= TAKEOFF;
    if (tookOff && !this.clip && this.random() < CHANCE) this.inspect();
    const goal = this.clip ? sample(this.clip, this.t) : REST;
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
    if (!this.calm) this.animate(!riding && game.state === 'running', dt);
    if (riding && !this.wasRiding && !this.calm) this.bump = 1;
    this.wasRiding = riding;
    this.bump *= Math.exp(-6 * dt);

    const breathe = this.calm ? 0 : Math.sin(this.clock * 1.7) * 0.25;
    const drop = breathe + this.lift * 1.8 - this.bump * 1.6;
    const slide = this.sway * 0.9;
    const out = Math.min(this.reach * 0.62, 17);
    const base = this.aspect < 1 ? -12.6 : -9.5;
    this.right.position.set(out + slide, base + drop, -38);
    this.right.rotation.set(TILT[0] + this.lift * 0.12, TILT[1] + this.sway * 0.03, TILT[2] + this.sway * 0.05);
    this.left.position.set(-out + slide, base - 1 + drop * 1.2 + this.lift, -38);
    this.left.rotation.set(0.5 + this.lift * 0.2, -0.3 + this.sway * 0.03, 0.25 + this.sway * 0.05 - this.lift * 0.15);

    const p = this.pose;
    // On a tall screen a raised knife would cover where the player is heading.
    const tall = this.aspect < 1;
    this.right.position.x += tall && p.x < 0 ? p.x * 0.4 : p.x;
    this.right.position.y += tall && p.y > 0 ? p.y * 0.2 : p.y;
    this.right.position.y += p.lift;
    this.right.position.z += p.z;
    this.wrist.quaternion.setFromEuler(EULER.set(p.tip, p.turn, p.roll, 'XYZ')).multiply(BEND.identity().slerp(this.across, p.hold));
    this.right.position.addScaledVector(RESTING[tall ? 'tall' : 'wide'], p.hold);
    this.twist();
    this.right.rotation.x += p.tip * 0.25;
    this.right.rotation.y += p.turn * 0.2;
    this.right.rotation.z += p.roll * 0.3;
    // The free hand counterbalances.
    this.left.position.x -= p.x * 0.35;
    this.left.position.y -= p.y * 0.3;
    this.left.rotation.z -= p.roll * 0.18;
    this.left.rotation.x += p.tip * 0.3;
    this.left.position.x += p.lx;
    this.left.position.y += p.ly;
    this.left.position.z += p.lz;
    this.left.rotation.z += p.lr;
    this.left.rotation.x += p.lp;
    this.left.rotation.y += p.lw;
    // Smaller hands shrink towards their own corner of the screen.
    const s = this.size;
    for (const [arm, side] of [[this.right, 1], [this.left, -1]]) {
      arm.scale.setScalar(this.full * s);
      arm.position.x = side * this.reach + (arm.position.x - side * this.reach) * s;
      arm.position.y = (arm.position.y + this.floor) * s - this.floor;
    }
    if (p.meet) {
      // Where the left hand is from the right one on a phone with the usual size of hands.
      const scale = this.full * s;
      SPOT.set(
        p.lx - 0.35 * p.x - (p.x < 0 ? 0.4 * p.x : p.x) - 19.3 - RESTING.tall.x * p.hold,
        p.ly - 0.3 * p.y - (p.y > 0 ? 0.2 * p.y : p.y) - 1 - p.lift - RESTING.tall.y * p.hold,
        (p.lz - p.z) * 1.25,
      ).multiplyScalar(1.25 * scale);
      this.left.position.lerp(SPOT.add(this.right.position), p.meet);
    }
    this.moveKnife(p);
    const turning = this.knife.trick === 'swing' ? 0 : Math.max(0, 4 * p.hold * (1 - p.hold));
    const ripple = (i) => p.wave * 0.45 * Math.sin(this.clock * 17 - i * 1.1);
    this.curl(this.fingers, DIGITS.map((_, i) => Math.max(0, Math.min(1, p.open + p[`f${i}`] + ripple(i) + Math.max(this.slack[i], GIVE[i] * turning)))));
    // The index finger alone can point.
    if (p.point > 0) this.fingers[0].forEach((bone, k) => bone.quaternion.slerp(k ? STRAIGHT : BEND.copy(bone.userData.rest), p.point));
    if (p.thumb > 0) this.fingers[4].forEach((bone, k) => bone.quaternion.slerp(k ? THUMB_OUT[k] : BEND.copy(bone.userData.rest).multiply(THUMB_OUT[0]), p.thumb));
    // The free hand is never quite still, and spreads as the player falls.
    this.bendLeft();
  }
  bendLeft() {
    this.spread.forEach((bones, i) => {
      const idle = this.calm ? 0 : Math.sin(this.clock * 1.3 - i * 0.5) * 0.05 + this.bump * 0.25 - this.lift * 0.12;
      bones.forEach((bone, k) => {
        BEND.setFromEuler(EULER.set(RELAXED[i][k] + idle + this.pose.lf * (i < 4 ? 1.1 : 0.4), 0, k ? 0 : RELAXED[i][3] * (1 + Math.max(0, this.lift)), 'ZXY'));
        if (k === 0) bone.quaternion.copy(bone.userData.rest).multiply(BEND);
        else bone.quaternion.copy(BEND);
      });
    });
  }
}
