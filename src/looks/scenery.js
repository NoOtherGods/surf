// Keeps the cost of a big world down without changing a pixel: what never moves
// is worked out once, and what is out of view is left alone.
import * as THREE from 'three';
import { STEPS } from './lod.js';

const m = new THREE.Matrix4();
const frustum = new THREE.Frustum();
const at = new THREE.Vector3();
const FALL = 24000; // as far as a shadow reaches: the depth of the light's own view
const SOFT = 80; // and how far beside the thing itself, with its soft edge
const FIELDS = 10; // place, turn and size

/** Says of a mesh that nothing will ever move it by itself. */
export const still = (mesh) => {
  mesh.userData.still = true;
  return mesh;
};

/** Copies in groups by where they stand, so that only the groups in view are drawn. room: how far they reach beyond their shape. */
export function inCells(mesh, size, room = () => 0) {
  const { geometry: geo, instanceMatrix } = mesh;
  mesh.userData.whole = true; // drawn as it is at any distance
  // A draw more costs more than so few triangles.
  if ((geo.index.count / 3) * mesh.count < 12000) {
    mesh.frustumCulled = false;
    return still(mesh);
  }
  const cells = new Map();
  for (let i = 0; i < mesh.count; i++) {
    const id = `${Math.round(instanceMatrix.array[i * 16 + 12] / size)} ${Math.round(instanceMatrix.array[i * 16 + 14] / size)}`;
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(i);
  }
  const out = new THREE.Group();
  for (const list of cells.values()) {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes)) {
      if (!a.isInstancedBufferAttribute) {
        g.setAttribute(name, a);
        continue;
      }
      const part = new a.array.constructor(list.length * a.itemSize);
      list.forEach((i, k) => part.set(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize), k * a.itemSize));
      g.setAttribute(name, new THREE.InstancedBufferAttribute(part, a.itemSize));
    }
    g.setIndex(geo.index);
    const one = new THREE.InstancedMesh(g, mesh.material, list.length);
    list.forEach((i, k) => one.setMatrixAt(k, mesh.getMatrixAt(i, m) ?? m));
    one.computeBoundingSphere();
    one.boundingSphere.radius += Math.max(...list.map(room));
    one.renderOrder = mesh.renderOrder;
    one.castShadow = mesh.castShadow;
    one.receiveShadow = mesh.receiveShadow;
    one.userData.whole = true;
    out.add(still(one));
  }
  return out;
}

/** A material for single shapes and another for copies: one for both is looked up anew at every change between them. */
export function twins(world) {
  const kinds = new Map();
  world.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const { material } = o;
    if (!kinds.has(material)) kinds.set(material, new Map());
    const known = kinds.get(material);
    const kind = o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0;
    if (!known.has(kind)) {
      let twin = material;
      if (known.size) {
        twin = material.clone();
        twin.onBeforeCompile = material.onBeforeCompile;
        twin.customProgramCacheKey = material.customProgramCacheKey;
        twin.userData = material.userData;
        if (material.uniforms) twin.uniforms = material.uniforms;
      }
      known.set(kind, twin);
    }
    o.material = known.get(kind);
  });
}

export class Scenery {
  constructor(world) {
    this.all = []; // everything that something might move, parents first
    this.seen = []; // what is looked for in the view, or gets simpler with distance
    const known = new Map();
    world.updateMatrixWorld(true);
    world.traverse((o) => {
      const part = { o, parent: known.get(o.parent) ?? null, moved: false };
      known.set(o, part);
      if (!o.matrixAutoUpdate) return;
      o.matrixAutoUpdate = false;
      if (!o.userData.still) this.all.push(part);
      if (!o.isMesh) return;
      const { ranges } = o.userData;
      const ours = o.frustumCulled && !o.userData.free;
      if (!ours && !ranges) return;
      if (o.isInstancedMesh ? !o.boundingSphere : !o.geometry.boundingSphere) (o.isInstancedMesh ? o : o.geometry).computeBoundingSphere();
      const ball = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
      const { center, radius } = ball.clone().applyMatrix4(o.matrixWorld);
      this.seen.push({ part, ball, ranges, ours, x: center.x, y: center.y, z: center.z, r: radius, step: -1, mask: -1, version: o.instanceMatrix?.version ?? 0 });
    });
    this.was = new Float64Array(this.all.length * FIELDS);
    this.all.forEach(({ o }, i) => this.keep(o, i * FIELDS));
    this.shadows = null;
  }

  keep({ position: p, quaternion: q, scale: s }, k) {
    const { was } = this;
    was[k] = p.x; was[k + 1] = p.y; was[k + 2] = p.z;
    was[k + 3] = q.x; was[k + 4] = q.y; was[k + 5] = q.z; was[k + 6] = q.w;
    was[k + 7] = s.x; was[k + 8] = s.y; was[k + 9] = s.z;
  }

  /** Works out the place of what has moved since the last frame, and of nothing else. */
  follow() {
    const { all, was } = this;
    for (let i = 0, k = 0; i < all.length; i++, k += FIELDS) {
      const part = all[i];
      const { o } = part;
      const { position: p, quaternion: q, scale: s } = o;
      if (p.x === was[k] && p.y === was[k + 1] && p.z === was[k + 2]
        && q.x === was[k + 3] && q.y === was[k + 4] && q.z === was[k + 5] && q.w === was[k + 6]
        && s.x === was[k + 7] && s.y === was[k + 8] && s.z === was[k + 9]) {
        if (part.parent?.moved) part.moved = true;
        continue;
      }
      part.moved = true;
      o.updateMatrix();
      this.keep(o, k);
    }
  }

  /**
   * Picks what to draw in this frame, and how finely. reach: how many units away one unit of
   * change may be shown. dens: how thick the air is. What the mist has half hidden may be simpler still.
   */
  pick(camera, reach, dens, shadows, sun) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const { planes } = frustum;
    const eye = camera.position;
    for (const l of this.seen) {
      const { part } = l;
      const { o } = part;
      const moved = part.moved || (part.parent !== null && part.parent.moved) || (o.isInstancedMesh && o.instanceMatrix.version !== l.version);
      // Whatever throws a shadow may matter from out of view, and whatever moves is not where it was: three.js looks after those.
      const mine = l.ours && !moved && !(shadows && o.castShadow);
      if (l.ours) o.frustumCulled = !mine;
      if (l.ours && !moved && !mine) {
        // Nor does it matter if both it and all of its shadow are to one side of the view.
        let k = 0;
        for (; k < 6; k++) {
          const { normal: n, constant } = planes[k];
          const here = n.x * l.x + n.y * l.y + n.z * l.z + constant;
          if (here < -l.r - SOFT && here - FALL * (n.x * sun.x + n.y * sun.y + n.z * sun.z) < -l.r - SOFT) break;
        }
        if (k < 6) {
          if (l.mask) o.layers.mask = l.mask = 0;
          continue;
        }
      }
      if (mine) {
        let k = 0;
        while (k < 6 && planes[k].normal.x * l.x + planes[k].normal.y * l.y + planes[k].normal.z * l.z + planes[k].constant >= -l.r - 1) k++;
        if (k < 6) {
          if (l.mask) o.layers.mask = l.mask = 0;
          continue;
        }
      }
      let mask = 1;
      if (l.ranges) {
        let d;
        if (moved) d = at.copy(l.ball.center).applyMatrix4(o.matrixWorld).distanceTo(eye);
        else d = Math.sqrt((l.x - eye.x) ** 2 + (l.y - eye.y) ** 2 + (l.z - eye.z) ** 2);
        d = Math.max(0, d - l.ball.radius);
        d /= Math.max(0.2, Math.exp(-((d * dens) ** 1.25))); // as inAir in kit.js
        let k = 0;
        while (k < STEPS.length && STEPS[k] * reach * (k < l.step ? 0.92 : 1) < d) k++;
        if (k !== l.step) {
          l.step = k;
          o.geometry.setDrawRange(l.ranges[k][0], l.ranges[k][1]);
        }
        if (!l.ranges[k][1]) mask = 0; // nothing left of it from here
      }
      if (l.mask !== mask) o.layers.mask = l.mask = mask;
    }
  }
}
