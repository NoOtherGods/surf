// Speed streaks in the air around the player, and sparks off the ramps.
import * as THREE from 'three';
import { EYE, HULL_HALF } from './physics.js';

const STREAKS = 46;
const SPARKS = 36;

export class Effects {
  constructor(calm) {
    this.calm = calm;
    this.points = Array.from({ length: STREAKS }, () => [0, 0, 0]);
    this.sparks = Array.from({ length: SPARKS }, () => ({ life: 0, p: [0, 0, 0], v: [0, 0, 0] }));
    const n = STREAKS + SPARKS;
    this.position = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.colour = new THREE.BufferAttribute(new Float32Array(n * 16), 4).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('color', this.colour);
    geometry.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat());
    this.lines = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 6;
    this.turn = 0;
    this.shown = 0; // how many there are to draw
    this.spread = false; // whether the streaks are about the player yet
    this.setColours(['#ffffff']);
  }

  setColours(list) {
    this.colours = list.map((c) => new THREE.Color(c));
  }

  /** The next ribbon: from a on along `way`, facing the eye and fading out towards its end. */
  line(ax, ay, az, wx, wy, wz, width, colour, alpha) {
    // Relative to the player, so far from the start the lines stay steady.
    const ey = ay - EYE;
    let sx = wy * az - wz * ey;
    let sy = wz * ax - wx * az;
    let sz = wx * ey - wy * ax;
    const l = Math.sqrt(sx * sx + sy * sy + sz * sz) / width || 1;
    sx /= l;
    sy /= l;
    sz /= l;
    const { array: p } = this.position;
    const { array: c } = this.colour;
    let k = this.shown * 12;
    let j = this.shown * 16;
    this.shown++;
    for (let end = 0; end < 2; end++) {
      const x = ax + wx * end;
      const y = ay + wy * end;
      const z = az + wz * end;
      for (let s = -1; s < 2; s += 2) {
        p[k++] = x + sx * s;
        p[k++] = y + sy * s;
        p[k++] = z + sz * s;
        c[j++] = colour.r;
        c[j++] = colour.g;
        c[j++] = colour.b;
        c[j++] = end ? 0 : alpha;
      }
    }
  }

  send(a, count) {
    const range = (a.range ??= { start: 0, count });
    range.count = count;
    a.updateRanges.length = 0;
    a.updateRanges.push(range);
    a.needsUpdate = true;
  }

  update(game, pos, dt) {
    const { vel } = game;
    const { points, sparks, colours, lines } = this;
    lines.position.set(pos[0], pos[1], pos[2]);
    this.shown = 0;
    const speed = Math.hypot(vel[0], vel[1], vel[2]);
    const strength = this.calm || game.state !== 'running' ? 0 : Math.max(0, Math.min(1, (speed - 1300) / 1200));
    const by = Math.max(1, speed);
    const dx = vel[0] / by;
    const dy = vel[1] / by;
    const dz = vel[2] / by;
    // Two directions across the way we fly.
    const flat = Math.hypot(dx, dz) || 1;
    const rx = -dz / flat;
    const rz = dx / flat;
    const ux = (-dx * dy) / flat;
    const uy = flat;
    const uz = (-dz * dy) / flat;
    // Too slow to see any: they are spread out anew once there is something to see.
    if (!strength) this.spread = false;
    else {
      const fresh = !this.spread || game.teleported;
      this.spread = true;
      const long = 60 + 260 * strength;
      for (let i = 0; i < STREAKS; i++) {
        const p = points[i];
        const gone = (p[0] - pos[0]) * dx + (p[1] - pos[1]) * dy + (p[2] - pos[2]) * dz;
        if (fresh || gone < -100 || gone > 2600) {
          const turn = Math.random() * Math.PI * 2;
          const wide = 130 + Math.random() * 420;
          const ahead = fresh ? Math.random() * 2400 : 1500 + Math.random() * 900;
          const c = Math.cos(turn) * wide;
          const s = Math.sin(turn) * wide;
          p[0] = pos[0] + dx * ahead + rx * c + ux * s;
          p[1] = pos[1] + dy * ahead + uy * s;
          p[2] = pos[2] + dz * ahead + rz * c + uz * s;
        }
        this.line(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2], dx * long, dy * long, dz * long, 1.6, colours[i % colours.length], strength * 0.55);
      }
    }
    const n = !this.calm && game.state === 'running' && speed > 700 ? game.rampNormal : null;
    this.turn += n ? dt * 55 : 0;
    for (let i = 0; i < SPARKS; i++) {
      const s = sparks[i];
      const { p, v } = s;
      if (s.life <= 0) {
        if (this.turn < 1 || !n) continue;
        this.turn -= 1;
        s.life = 0.35 + Math.random() * 0.3;
        // Thrown up just ahead of the feet, where they can be seen.
        const ahead = 170 + Math.random() * 160;
        const side = (Math.random() - 0.5) * 60;
        p[0] = pos[0] + dx * ahead + n[0] * (4 - HULL_HALF) + rx * side;
        p[1] = pos[1] + dy * ahead + n[1] * (4 - HULL_HALF);
        p[2] = pos[2] + dz * ahead + n[2] * (4 - HULL_HALF) + rz * side;
        for (let k = 0; k < 3; k++) v[k] = vel[k] * 0.72 + n[k] * (90 + Math.random() * 190) + (Math.random() - 0.5) * 160;
      }
      s.life -= dt;
      v[1] -= 600 * dt;
      for (let k = 0; k < 3; k++) p[k] += v[k] * dt;
      if (s.life > 0) this.line(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2], v[0] * -0.018, v[1] * -0.018, v[2] * -0.018, 1.3, colours[i % colours.length], Math.min(1, s.life * 4));
    }
    if (this.turn > 3) this.turn = 0;
    // Only what is to be seen goes to the graphics card.
    const { shown } = this;
    lines.visible = shown > 0;
    lines.geometry.setDrawRange(0, shown * 6);
    if (!shown) return;
    this.send(this.position, shown * 12);
    this.send(this.colour, shown * 16);
  }
}
