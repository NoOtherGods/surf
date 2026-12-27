// Checks the knife animations: node scripts/moves.mjs [knife] [draw|0|1...]
// Prints how deep the knife ever goes into the glove, and when. The held grip
// presses in a little, so only what goes deeper than that is listed.
import * as THREE from 'three';
import { Hands } from '../src/hands.js';
import { MOVES } from '../src/moves/index.js';

const SLABS = 28;

/** Boxes round every part of a knife, sliced along its length. */
export function boxes(knife) {
  const out = [];
  const p = new THREE.Vector3();
  knife.group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const at = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    const tall = (max.y - min.y) / SLABS;
    const slabs = Array.from({ length: SLABS }, () => new THREE.Box3());
    const count = index ? index.count : at.count;
    const corner = (i) => new THREE.Vector3().fromBufferAttribute(at, index ? index.getX(i) : i);
    for (let i = 0; i < count; i += 3) {
      const c = [corner(i), corner(i + 1), corner(i + 2)];
      for (let e = 0; e < 3; e++) {
        const [a, b] = [c[e], c[(e + 1) % 3]];
        const steps = Math.ceil(Math.abs(a.y - b.y) / tall) * 2 + 1;
        for (let k = 0; k <= steps; k++) {
          p.lerpVectors(a, b, k / steps);
          slabs[Math.min(SLABS - 1, Math.floor((p.y - min.y) / tall))].expandByPoint(p);
        }
      }
    }
    // A ring is hollow: leave it out.
    const [x, y] = knife.pivot;
    const ring = y ? (b) => b.max.y < y + 1.9 && b.min.x < x + 2 : () => false;
    out.push({ mesh, slabs: slabs.filter((b) => !b.isEmpty() && !ring(b)) });
  });
  return out;
}

/** The deepest any glove point is inside the knife, in the hand's current pose. */
export function depth(hands, parts, every = 4) {
  let glove;
  hands.right.traverse((o) => (glove = o.isSkinnedMesh ? o : glove));
  hands.scene.updateMatrixWorld(true);
  glove.skeleton.update();
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const inverses = parts.map(({ mesh }) => mesh.matrixWorld.clone().invert());
  let deep = 0;
  for (let i = 0; i < glove.geometry.attributes.position.count; i += every) {
    glove.getVertexPosition(i, p).applyMatrix4(glove.matrixWorld);
    parts.forEach(({ slabs }, k) => {
      q.copy(p).applyMatrix4(inverses[k]);
      for (const { min, max } of slabs) {
        if (q.y < min.y || q.y > max.y) continue;
        deep = Math.max(deep, Math.min(q.x - min.x, max.x - q.x, q.z - min.z, max.z - q.z));
      }
    });
  }
  return deep;
}

/** Plays an animation, calling back after every step of dt seconds. */
export function run(hands, clip, dt, each) {
  hands.play(clip);
  hands.blend = 1;
  hands.t = 0;
  for (let t = 0; t <= clip.length; t += dt) {
    hands.update({ rampNormal: [1, 0, 0], vel: [0, 0, 0], state: 'running' }, 0, dt);
    each(t + dt, hands);
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [, , only, which] = process.argv;
  for (const [id, { draw, inspects }] of Object.entries(MOVES)) {
    if (only && only !== id) continue;
    const hands = new Hands(false);
    hands.resize(0.46);
    hands.wear({ model: id });
    const parts = boxes(hands.knife);
    hands.update({ rampNormal: [1, 0, 0], vel: [0, 0, 0], state: 'running' }, 0, 0.01);
    const rest = depth(hands, parts, 1);
    console.log(`${id}: at rest ${rest.toFixed(2)} cm`);
    for (const [name, clip] of [['draw', draw], ...inspects.map((c, i) => [String(i), c])]) {
      if (which && which !== name) continue;
      const bad = [];
      run(hands, clip, 0.02, (t) => bad.push([t, depth(hands, parts)]));
      const worst = bad.reduce((a, b) => (b[1] > a[1] ? b : a));
      const over = bad.filter(([, d]) => d > Math.max(rest, 0.36) + 0.06).map(([t, d]) => `${t.toFixed(2)}:${d.toFixed(2)}`);
      console.log(`  ${name} (${clip.length.toFixed(2)} s) worst ${worst[1].toFixed(2)} at ${worst[0].toFixed(2)} s; deeper than at rest at ${over.filter((_, i) => i % 3 === 0).join(' ') || 'never'}`);
    }
  }
}
