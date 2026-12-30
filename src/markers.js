// What shows the way: where a flight will land, a cross where that would be a
// crash, darts along a good line, and the ghost of the best run.
import * as THREE from 'three';
import { add, HULL_HALF, HULL_HEIGHT } from './physics.js';
import { predictLanding } from './camera.js';

const GUIDE = '#12e6d2';
/** The nearest slice of the depth buffer, where the hands are drawn. */
export const HANDS = 0.1;
// Marks show through the world but not through the hands: they lie just past that slice.
const over = (material) => Object.assign(material, {
  onBeforeCompile: (s) => (s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\ngl_Position.z=${(2 * HANDS - 0.998).toFixed(4)}*gl_Position.w;`)),
});
const FACE = new THREE.Vector3(0, 0, 1);
const N = new THREE.Vector3();
const DART = new THREE.Object3D();
const apart = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** Where a flight ends, counting a moving ramp as staying where it is now. */
export function landingFor(map, pos, vel, ticks) {
  const still = predictLanding(map.brushes, pos, vel, map.windAt);
  const mover = map.movers?.length && map.moverAt(pos, 3000);
  if (!mover) return still;
  const shift = mover.shift(ticks);
  const land = predictLanding(mover.brushes, add(pos, shift, -1), vel, map.windAt && ((p) => map.windAt(add(p, shift))));
  if (!land || (still && still.time < land.time)) return still;
  return { ...land, point: add(land.point, shift) };
}

export class Markers {
  route = null; // a Route, for the darts

  /** ring: its colour. grow: how far away it starts to grow, so that it stays in sight. */
  constructor(scene, ring, grow = Infinity) {
    this.ring = ring;
    this.grow = grow;
    this.ghost = new THREE.Mesh(
      new THREE.CapsuleGeometry(HULL_HALF, HULL_HEIGHT - 2 * HULL_HALF, 4, 12),
      new THREE.MeshBasicMaterial({ color: '#fff3e2', transparent: true, opacity: 0.65 }),
    );
    this.landing = new THREE.Mesh(
      new THREE.RingGeometry(26, 36, 32),
      over(new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.85, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false })),
    );
    const dart = new THREE.ConeGeometry(30, 110, 4).rotateY(Math.PI / 4).scale(1, 1, 0.35).rotateX(-Math.PI / 2);
    this.darts = new THREE.InstancedMesh(dart, new THREE.MeshBasicMaterial({ color: GUIDE }), 14);
    this.darts.frustumCulled = false;
    const cross = new THREE.Shape();
    [[1, 0], [6, 5], [5, 6], [0, 1], [-5, 6], [-6, 5], [-1, 0], [-6, -5], [-5, -6], [0, -1], [5, -6], [6, -5]].forEach(([x, y], i) => cross[i ? 'lineTo' : 'moveTo'](x * 9, y * 9));
    this.danger = new THREE.Mesh(new THREE.ShapeGeometry(cross), over(new THREE.MeshBasicMaterial({ color: '#ff2036', side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false })));
    // Over everything, or the course covers them.
    this.landing.renderOrder = this.danger.renderOrder = 7;
    this.all = [this.ghost, this.landing, this.darts, this.danger];
    for (const m of this.all) m.visible = false;
    scene.add(...this.all);
  }

  update(pos, land, ghost, guide) {
    const { landing, danger, darts } = this;
    const far = land ? apart(land.point, pos) : 0;
    const crash = far > 120 && guide && land.lost > 0.35;
    landing.visible = far > 120 && !crash;
    danger.visible = crash;
    const colour = guide ? GUIDE : this.ring;
    if (colour !== this.colour) landing.material.color.set((this.colour = colour));
    if (far > 120) {
      const n = N.fromArray(land.normal);
      const mark = crash ? danger : landing;
      mark.position.fromArray(land.point).addScaledVector(n, 2 - HULL_HALF);
      mark.quaternion.setFromUnitVectors(FACE, n);
      mark.scale.setScalar(Math.max(1, far / (crash ? 700 : this.grow)));
    }
    this.ghost.visible = !!ghost && apart(ghost, pos) > 90;
    if (ghost) this.ghost.position.set(ghost[0], ghost[1] + HULL_HEIGHT / 2, ghost[2]);

    darts.visible = guide && !!this.route;
    if (!darts.visible) return;
    const line = this.route.ahead(pos, darts.count);
    const m = DART;
    for (let i = 0; i < darts.count; i++) {
      const p = line[i];
      const next = line[i + 1];
      const away = p && apart(p, pos);
      // Shrink away before they reach the camera; grow a little with distance.
      m.scale.setScalar(next ? Math.min(1, Math.max(0, (away - 250) / 350)) * Math.max(1, away / 1400) : 0);
      if (next) {
        m.position.set(p[0], p[1] + 14, p[2]);
        m.lookAt(p[0] * 2 - next[0], p[1] * 2 - next[1] + 14, p[2] * 2 - next[2]);
      }
      m.updateMatrix();
      darts.setMatrixAt(i, m.matrix);
    }
    darts.instanceMatrix.needsUpdate = true;
  }
}
