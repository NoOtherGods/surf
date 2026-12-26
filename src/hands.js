// The player's hands and butterfly knife. Drawn in their own small scene over
// the course, with their own camera, in centimetres. Purely for looks.
import * as THREE from 'three';
import { glove as GLOVE_MESH, sleeve as SLEEVE_MESH } from './handmesh.js';
import { DIGITS, WRIST } from './skeleton.js';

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
const clip = (keys) => ({ keys: keys.map(([t, pose]) => [t, { ...REST, ...pose }]) });

// The loose handle and the blade only ever swing over the left, where the open
// fingers are behind them, and never through the palm.
const DRAW = clip([
  [0, { blade: 1, open: 1, x: 4, y: -16, tip: 0.5, turn: -0.5, roll: -0.7 }],
  [0.3, { blade: 1, open: 1, x: -1, y: 0, z: 1, tip: 0.05, turn: -0.1, roll: -0.15 }],
  [0.58, { blade: 0, bite: -1, open: 1, x: -1.5, y: 1.6, z: 1.5, tip: -0.12, turn: 0.05, roll: 0.12 }],
  [0.84, { open: 1, x: -0.6, y: 1, z: 1, tip: 0.02, turn: 0, roll: -0.08 }],
  [1.1, {}],
]);

// Now and then in the air: fold the knife shut, flip it open, then show one
// side and the other. Every move eases to a stop before the next begins, so the
// eye can follow it, and nothing cuts it short.
const UP = { x: -4, y: 6, z: 3 };
const FLOURISH = {
  steady: true,
  ...clip([
    [0, {}],
    [0.45, { ...UP, open: 1, roll: -0.1 }],
    [0.95, { ...UP, open: 1, bite: -1, roll: -0.18 }],
    [1.45, { ...UP, open: 1, blade: 1, roll: 0.05 }],
    [1.75, { ...UP, open: 1, blade: 1, y: 5, roll: 0.1 }],
    [2.2, { ...UP, open: 1, bite: -1, roll: -0.18 }],
    [2.65, { ...UP, open: 1, roll: 0 }],
    [2.95, { ...UP, roll: 0 }],
    [3.4, { ...UP, tip: -0.1, turn: 0.4, roll: 0.35 }],
    [3.75, { ...UP, tip: -0.1, turn: 0.4, roll: 0.35 }],
    [4.3, { ...UP, tip: -0.05, turn: -0.6, roll: 0.2 }],
    [4.65, { ...UP, tip: -0.05, turn: -0.6, roll: 0.2 }],
    [5.2, {}],
  ]),
};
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
const RELAXED = [
  [0.02, 0.3, 0.2, 0.05],
  [0.16, 0.38, 0.24, 0],
  [0.22, 0.42, 0.26, -0.03],
  [0.16, 0.4, 0.26, -0.1],
  [-0.05, 0.12, 0.25, 0],
];
const BEND = new THREE.Quaternion();
const EULER = new THREE.Euler();

const CHANCE = 0.12; // of a flourish at each take-off, which fills about a fifth of a run
const TAKEOFF = 0.12; // seconds off the ramp before it counts as flying
const SETTLE = 0.16; // seconds to blend from one animation into another

function sample({ keys, steady }, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  // Curves through the keys, so the arm keeps its speed across them.
  const before = keys[Math.max(0, i - 1)][1];
  const after = keys[Math.min(keys.length - 1, i + 2)][1];
  const out = {};
  for (const k in REST) {
    const still = steady || ANGLES.includes(k); // an overshoot would swing a handle into the palm
    const m0 = still || i === 0 ? 0 : (b[k] - before[k]) / 2;
    const m1 = still || i === keys.length - 2 ? 0 : (after[k] - a[k]) / 2;
    const u2 = u * u;
    const u3 = u2 * u;
    out[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
  }
  return out;
}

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

/** Many shapes as one mesh, so each colour costs one draw call. */
function solid(geos, material) {
  const join = (name) => new THREE.Float32BufferAttribute(geos.flatMap((g) => [...(g.index ? g.toNonIndexed() : g).attributes[name].array]), 3);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', join('position'));
  out.setAttribute('normal', join('normal'));
  return new THREE.Mesh(out, material);
}

/**
 * Brushed metal. There is no room to reflect, so the shader makes one up: a sky,
 * a floor and two soft lights that slide over the steel as it turns.
 */
function metal(color, { brush = 0, flat = false } = {}) {
  const material = new THREE.MeshLambertMaterial({ color, vertexColors: flat });
  material.polish = { value: 1 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.polish = material.polish;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float polish;\nvarying vec3 vRest;').replace(
      '#include <opaque_fragment>',
      `
      float grain = vRest.y * 46.0;
      float fine = 1.0 - smoothstep(0.3, 1.2, fwidth(grain));
      float scratch = (sin(grain + sin(vRest.x * 2.0)) + sin(grain * 2.7 + 1.3)) * 0.5 * fine * ${brush.toFixed(2)};
      // Real steel is never quite flat, so the light runs along it.
      vec3 n = normalize(normal + vec3(vRest.x * 0.12, scratch * 0.06 + (vRest.y - 4.0) * 0.035, 0.0));
      vec3 r = reflect(-normalize(vViewPosition), n);
      float room = mix(0.2, 0.62, smoothstep(-0.7, 0.5, r.y));
      room += 0.75 * smoothstep(0.2, 0.0, abs(r.x * 0.8 + r.y * 0.5 - 0.42)) + 0.5 * smoothstep(0.12, 0.0, abs(r.x * 0.9 - r.y * 0.3 + 0.55));
      vec3 warm = mix(vec3(0.86, 0.8, 1.05), vec3(1.12, 1.0, 0.86), smoothstep(-0.4, 0.8, r.y));
      float rim = pow(1.0 - saturate(dot(n, normalize(vViewPosition))), 4.0);
      outgoingLight = diffuseColor.rgb * (warm * (room * 1.25 + scratch * 0.05) * polish + 0.12) + rim * 0.22;
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `metal${brush}${flat}`;
  return material;
}

const mix = (a, b, t) => a + (b - a) * t;
const ease01 = (t) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const LONG = 10.9; // from the pivot to the point

/**
 * The blade, as strips running from base to point: the spine, the flats and the
 * ground bevels. Each strip is smooth along itself, with a crisp line between.
 */
function bladeShape() {
  const at = (y) => {
    const clip = Math.max(0, (y - 6.6) / (LONG - 6.6));
    const belly = Math.max(0, (y - 5.6) / (LONG - 5.6));
    const spine = mix(-0.84, -0.42, clip ** 1.6);
    const edge = y < 0.9 ? 0.8 : mix(0.8 + 0.14 * ease01((y - 0.9) / 0.5), -0.42, belly ** 2.5);
    const wide = edge - spine;
    const grind = y < 0.9 ? edge : edge - wide * 0.6 * ease01((y - 0.9) / 0.9);
    const swedge = spine + wide * 0.26 * ease01((y - 6.2) / 0.9);
    const thick = 0.17 * (1 - 0.75 * belly ** 2);
    return { y, spine, edge, grind, swedge, thick, top: mix(thick, 0.025, ease01((y - 6.2) / 0.9)), keen: y < 0.9 ? thick : mix(thick, 0.012, ease01((y - 0.9) / 0.9)) };
  };
  const rows = Array.from({ length: 73 }, (_, i) => at(mix(-0.75, LONG, i / 72)));
  const lines = [
    (a) => [a.spine, -a.top], (a) => [a.spine, a.top], (a) => [a.swedge, a.thick], (a) => [a.grind, a.thick],
    (a) => [a.edge, a.keen], (a) => [a.edge, -a.keen], (a) => [a.grind, -a.thick], (a) => [a.swedge, -a.thick],
  ];
  const strips = lines.map((line, k) => {
    const next = lines[(k + 1) % lines.length];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flatMap((a) => [line(a), next(a)].flatMap(([x, z]) => [x, a.y, z])), 3));
    geo.setIndex(rows.slice(1).flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((c) => i * 2 + c)));
    geo.computeVertexNormals();
    return geo;
  });
  return strips;
}

const slab = (shape, depth, z, bevel) =>
  new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, z - depth / 2 + bevel);

/** One handle, hanging down from its pivot at the origin: two plates with room for the blade between. */
function handle(material, dark, latch) {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0.52).lineTo(0.3, 0.52).quadraticCurveTo(0.52, 0.52, 0.52, 0.3).lineTo(0.5, -0.9);
  s.bezierCurveTo(0.42, -2.6, 0.42, -4, 0.5, -5.6).bezierCurveTo(0.56, -7, 0.54, -8.4, 0.5, -9.6).quadraticCurveTo(0.44, -10.4, 0, -10.4);
  s.quadraticCurveTo(-0.44, -10.4, -0.5, -9.6).bezierCurveTo(-0.54, -8.4, -0.56, -7, -0.5, -5.6).bezierCurveTo(-0.42, -4, -0.42, -2.6, -0.5, -0.9).lineTo(-0.52, 0.3).quadraticCurveTo(-0.52, 0.52, -0.3, 0.52);
  for (let i = 0; i < 5; i++) {
    const y = -1.75 - i * 1.6;
    const [w, h] = [0.2, 0.36];
    const hole = new THREE.Path();
    hole.moveTo(w, y + h).absarc(0, y + h, w, 0, Math.PI, false).lineTo(-w, y - h).absarc(0, y - h, w, Math.PI, Math.PI * 2, false).lineTo(w, y + h);
    s.holes.push(hole);
  }
  const g = new THREE.Group();
  const spacer = new THREE.CylinderGeometry(0.3, 0.3, 0.4, 20).rotateX(Math.PI / 2).translate(0, -9.55, 0);
  const parts = [slab(s, 0.19, 0.29, 0.045), slab(s, 0.19, -0.29, 0.045), spacer];
  if (latch) {
    const bar = new THREE.Shape();
    bar.moveTo(-0.16, 0).lineTo(0.16, 0).lineTo(0.2, -1.05).quadraticCurveTo(0, -1.3, -0.2, -1.05).lineTo(-0.16, 0);
    parts.push(slab(bar, 0.22, 0, 0.05).translate(0, -10.2, 0));
  }
  // Screws: a head proud of the plate, with a dark socket in it.
  const both = (make) => [1, -1].flatMap((side) => [0, -9.55].map((y) => make(y ? 0.72 : 1).rotateX(Math.PI / 2).translate(0, y, side * 0.41)));
  parts.push(...both((k) => new THREE.CylinderGeometry(0.27 * k, 0.27 * k, 0.1, 24)));
  g.add(solid(parts, material), solid(both((k) => new THREE.CylinderGeometry(0.13 * k, 0.13 * k, 0.115, 6)), dark));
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
    const glove = cloth(GLOVE, TRIM, 34);
    const sleeve = cloth(SLEEVE, TRIM, 22);
    const steel = metal('#ffffff', { brush: 1, flat: true });
    const grip = metal('#8b93a3', { brush: 0.4 });
    const dark = lambert('#2b2233');

    this.paint = { glove, sleeve, steel, grip };
    this.shapes = [unpack(GLOVE_MESH), unpack(SLEEVE_MESH)];
    this.right = this.fist();
    this.left = this.open();
    this.knife = this.balisong(steel, grip, dark);
    this.hand.add(this.knife);
    this.scene.add(this.right, this.left);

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
    const frame = new THREE.Matrix4()
      .makeRotationX(SLANT)
      .multiply(new THREE.Matrix4().makeBasis(v(0, 1, 0), v(0, 0, -1), v(-1, 0, 0)))
      .multiply(new THREE.Matrix4().makeTranslation(...HELD.map((c) => -c)));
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

  /** A plain butterfly knife: two handles that swing round a blade. */
  balisong(steel, grip, dark) {
    const g = new THREE.Group();
    this.blade = new THREE.Group();
    this.edge = solid(bladeShape(), steel);
    this.blade.add(this.edge);
    this.wear();
    this.safe = handle(grip, dark);
    this.bite = handle(grip, dark, true);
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
    paint.glove.trim.value.set(trim);
    paint.sleeve.trim.value.set(trim);
    paint.sleeve.color.set(sleeve);
    paint.steel.polish.value = shine ? 1.35 : 1;
    const p = this.edge.geometry.attributes.position;
    const stops = blade.map((c) => new THREE.Color(c));
    const c = new THREE.Color();
    const out = [];
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(0.9999, p.getY(i) / LONG)) * (stops.length - 1);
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

  /** Some take-offs start a flourish, which then plays to its end, landing or not. */
  animate(flying, dt) {
    const before = this.air;
    this.air = flying ? this.air + dt : 0;
    this.t += dt;
    if (this.clip && this.t > this.clip.keys.at(-1)[0]) {
      this.clip = null;
      // Whole turns look the same as none.
      for (const k of ANGLES) this.pose[k] -= Math.round(this.pose[k] / 2) * 2;
      this.from = { ...this.pose };
    }
    const tookOff = before < TAKEOFF && this.air >= TAKEOFF;
    if (tookOff && !this.clip && this.random() < CHANCE) this.play(FLOURISH);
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
    const ripple = (i) => p.wave * 0.45 * Math.sin(this.clock * 17 - i * 1.1);
    this.curl(this.fingers, DIGITS.map((_, i) => Math.max(0, Math.min(1, p.open + ripple(i)))));
    // The free hand is never quite still, and spreads as the player falls.
    this.bendLeft();
  }
  bendLeft() {
    this.spread.forEach((bones, i) => {
      const idle = this.calm ? 0 : Math.sin(this.clock * 1.3 - i * 0.5) * 0.05 + this.bump * 0.25 - this.lift * 0.12;
      bones.forEach((bone, k) => {
        BEND.setFromEuler(EULER.set(RELAXED[i][k] + idle, 0, k ? 0 : RELAXED[i][3] * (1 + Math.max(0, this.lift)), 'ZXY'));
        if (k === 0) bone.quaternion.copy(bone.userData.rest).multiply(BEND);
        else bone.quaternion.copy(BEND);
      });
    });
  }
}
