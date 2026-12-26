// Speed streaks in the air around the player, and sparks off the ramps.
import * as THREE from 'three';
import { add, cross, normalize, EYE, HULL_HALF } from './physics.js';

const STREAKS = 46;
const SPARKS = 36;

export class Effects {
  constructor(calm) {
    this.calm = calm;
    this.points = Array.from({ length: STREAKS }, () => null);
    this.sparks = Array.from({ length: SPARKS }, () => ({ life: 0, p: [0, 0, 0], v: [0, 0, 0] }));
    const n = STREAKS + SPARKS;
    this.position = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.colour = new THREE.BufferAttribute(new Float32Array(n * 16), 4).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('color', this.colour);
    geometry.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat());
    this.lines = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 6;
    this.turn = 0;
    this.setColours(['#ffffff']);
  }

  setColours(list) {
    this.colours = list.map((c) => new THREE.Color(c));
  }

  /** A ribbon from a to b that faces the eye, fading out towards b. */
  line(i, a, b, width, colour, alpha) {
    // Relative to the player, so far from the start the lines stay steady.
    const side = normalize(cross(add(b, a, -1), add(a, [0, EYE, 0], -1)));
    [a, b].forEach((p, k) => {
      for (const s of [-1, 1]) {
        const v = i * 4 + k * 2 + (s > 0 ? 1 : 0);
        this.position.setXYZ(v, ...add(p, side, s * width));
        this.colour.setXYZW(v, colour.r, colour.g, colour.b, k ? 0 : alpha);
      }
    });
  }

  update(game, pos, dt) {
    this.lines.position.set(...pos);
    const { vel } = game;
    const speed = Math.hypot(...vel);
    const strength = this.calm || game.state !== 'running' ? 0 : Math.max(0, Math.min(1, (speed - 1300) / 1200));
    const dir = vel.map((c) => c / Math.max(1, speed));
    // Two directions across the way we fly.
    const flat = Math.hypot(dir[0], dir[2]) || 1;
    const right = [-dir[2] / flat, 0, dir[0] / flat];
    const up = [-dir[0] * dir[1] / flat, flat, (-dir[2] * dir[1]) / flat];
    for (let i = 0; i < STREAKS; i++) {
      let p = this.points[i];
      const gone = p && add(p, pos, -1).reduce((s, c, k) => s + c * dir[k], 0);
      if (!p || gone < -100 || gone > 2600 || game.teleported) {
        const turn = Math.random() * Math.PI * 2;
        const wide = 130 + Math.random() * 420;
        const ahead = p && !game.teleported ? 1500 + Math.random() * 900 : Math.random() * 2400;
        p = [0, 1, 2].map((k) => pos[k] + dir[k] * ahead + (right[k] * Math.cos(turn) + up[k] * Math.sin(turn)) * wide);
        this.points[i] = p;
      }
      const a = add(p, pos, -1);
      this.line(i, a, add(a, dir, 60 + 260 * strength), 1.6, this.colours[i % this.colours.length], strength * 0.55);
    }
    const riding = !this.calm && game.state === 'running' && game.rampNormal && speed > 700;
    this.turn += riding ? dt * 55 : 0;
    this.sparks.forEach((s, i) => {
      if (s.life <= 0 && this.turn >= 1) {
        this.turn -= 1;
        s.life = 0.35 + Math.random() * 0.3;
        // Thrown up just ahead of the feet, where they can be seen.
        s.p = add(add(add(pos, dir, 170 + Math.random() * 160), game.rampNormal, 4 - HULL_HALF), right, (Math.random() - 0.5) * 60);
        s.v = [0, 1, 2].map((k) => vel[k] * 0.72 + game.rampNormal[k] * (90 + Math.random() * 190) + (Math.random() - 0.5) * 160);
      }
      s.life -= dt;
      s.v[1] -= 600 * dt;
      s.p = add(s.p, s.v, dt);
      const a = add(s.p, pos, -1);
      this.line(STREAKS + i, a, add(a, s.v, -0.018), 1.3, this.colours[i % this.colours.length], s.life > 0 ? Math.min(1, s.life * 4) : 0);
    });
    if (this.turn > 3) this.turn = 0;
    this.position.needsUpdate = this.colour.needsUpdate = true;
  }
}
