import { trace, add, GRAVITY } from './physics.js';

const EYE = 64;
const STIFFNESS = 2.6; // how fast the camera follows; higher is snappier
const LOWEST = -0.32; // radians
const HIGHEST = 0.02;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Where the player lands if they fly straight, and when. Null if never. */
export function predictLanding(brushes, pos, vel) {
  let p = pos;
  let v = vel;
  const dt = 0.08;
  for (let i = 0; i < 20; i++) {
    const next = [p[0] + v[0] * dt, p[1] + v[1] * dt - (GRAVITY * dt * dt) / 2, p[2] + v[2] * dt];
    const hit = trace(brushes, p, next);
    if (hit.startSolid) return null;
    if (hit.normal) {
      return { point: add(p, add(next, p, -1), hit.fraction), normal: hit.normal, time: (i + hit.fraction) * dt };
    }
    p = next;
    v = [v[0], v[1] - GRAVITY * dt, v[2]];
  }
  return null;
}

/**
 * Looks up and down for the player. Touching down must not move the view, so
 * the glance at the landing fades out before contact, and the camera has
 * momentum: it can never change direction suddenly.
 */
export class AutoPitch {
  pitch = -0.2;
  rate = 0;

  update({ state, pos, vel, land }, dt) {
    let target = -0.2;
    if (state !== 'ready') {
      const speed = Math.hypot(vel[0], vel[2]);
      target = speed > 50 ? Math.atan2(vel[1], speed) * 0.35 - 0.1 : -0.1;
      if (land) {
        const look = Math.atan2(land.point[1] - pos[1] - EYE, Math.hypot(land.point[0] - pos[0], land.point[2] - pos[2]));
        target += (look - target) * 0.5 * clamp((land.time - 0.4) / 0.5, 0, 1);
      }
    }
    target = clamp(target, LOWEST, HIGHEST);
    // Critically damped spring, exact for any frame time.
    const k = STIFFNESS;
    const off = this.pitch - target;
    const push = (this.rate + k * off) * dt;
    const fade = Math.exp(-k * dt);
    this.pitch = target + (off + push) * fade;
    this.rate = (this.rate - k * push) * fade;
    return this.pitch;
  }
}
