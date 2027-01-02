import { trace, add, dot, GRAVITY, EYE } from './physics.js';

const STIFFNESS = 2.6; // how fast the camera follows; higher is snappier
const CLIMB_STIFFNESS = 4; // quicker when following a climb
const LOWEST = -0.45; // radians
const HIGHEST = 0.24;
const FALLING = 350; // u/s of fall before the landing gets its full glance
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const P = [0, 0, 0];
const Q = [0, 0, 0];
const V = [0, 0, 0];

/** Where the player lands if they fly straight, when, and the
 * share of speed the impact takes. Null if never. windAt: how the air pushes at a place. */
export function predictLanding(brushes, pos, vel, windAt = null) {
  // Every picture asks this, up to 40 steps ahead, so the steps share their lists.
  let p = P;
  let next = Q;
  for (let k = 0; k < 3; k++) {
    p[k] = pos[k];
    V[k] = vel[k];
  }
  const dt = 0.08;
  for (let i = 0; i < 40; i++) {
    const wind = windAt?.([...p]); // a list of its own: a map knows a place again by its list
    if (wind) for (let k = 0; k < 3; k++) V[k] += (wind[k] * dt) / 2;
    next[0] = p[0] + V[0] * dt;
    next[1] = p[1] + V[1] * dt - (GRAVITY * dt * dt) / 2;
    next[2] = p[2] + V[2] * dt;
    const hit = trace(brushes, p, next);
    if (hit.startSolid) return null;
    if (hit.normal) {
      const into = [V[0], V[1] - GRAVITY * dt * hit.fraction, V[2]];
      const speed = Math.hypot(...into);
      const lost = 1 - Math.sqrt(Math.max(0, 1 - (dot(into, hit.normal) / speed) ** 2));
      return { point: add(p, add(next, p, -1), hit.fraction), normal: hit.normal, time: (i + hit.fraction) * dt, lost };
    }
    [p, next] = [next, p];
    V[1] -= GRAVITY * dt;
    if (wind) for (let k = 0; k < 3; k++) V[k] += (wind[k] * dt) / 2;
  }
  return null;
}

/**
 * Looks up and down for the player. It follows a climb upwards and only comes
 * down once the player is falling. Touching down must not move the view, so
 * the glance at the landing fades out before contact, and the camera has
 * momentum: it can never change direction suddenly.
 */
export class AutoPitch {
  pitch = -0.2;
  rate = 0;

  update({ state, pos, vel, land, flying, hopping = false }, dt) {
    let target = -0.2;
    if (state !== 'ready') {
      const speed = Math.hypot(vel[0], vel[2]);
      const path = speed > 50 ? Math.atan2(vel[1], speed) : 0;
      target = path * (path > 0 ? 0.7 * clamp(speed / 800, 0, 1) : 0.35) - 0.08;
      // Bouncing over blocks: look steadily at the ones ahead.
      if (hopping) target = -0.16;
      else if (land) {
        const look = Math.atan2(land.point[1] - pos[1] - EYE, Math.hypot(land.point[0] - pos[0], land.point[2] - pos[2]));
        target += (look - target) * 0.6 * clamp((land.time - 0.4) / 0.5, 0, 1) * clamp(-vel[1] / FALLING, 0, 1);
      }
    }
    // Never pull the view down while the player is still going up.
    const rising = flying && !hopping && vel[1] > 0;
    if (rising) target = Math.max(target, this.pitch);
    target = clamp(target, LOWEST, HIGHEST);
    if (rising) this.rate = Math.max(0, this.rate);
    // Critically damped spring, exact for any frame time.
    const k = !hopping && vel[1] > 0 && target > this.pitch ? CLIMB_STIFFNESS : STIFFNESS;
    const off = this.pitch - target;
    const push = (this.rate + k * off) * dt;
    const fade = Math.exp(-k * dt);
    this.pitch = target + (off + push) * fade;
    this.rate = (this.rate - k * push) * fade;
    return this.pitch;
  }
}
