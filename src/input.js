import { Flick } from './flick.js';

// Turns touches, mouse and keys into: radians of turn, thumb down, and A/D.
export class Input {
  constructor(el, handlers) {
    this.el = el;
    this.on = handlers; // { ready, press, second, release, thumb }
    this.mode = 'one';
    this.sens = 0.22; // degrees per CSS pixel
    this.flick = new Flick();
    this.turn = 0;
    this.steer = null; // pointer id of the steering thumb
    this.lastX = 0;
    this.strafes = new Map(); // pointer id -> -1 | 1 (pro mode)
    this.held = new Set(); // keyboard

    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(t, (e) => this.up(e));
    }
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS Safari ignores touch-action for pinch.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    addEventListener('keydown', (e) => this.held.add(e.code));
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.clear());
  }

  get locked() {
    return document.pointerLockElement === this.el;
  }

  get touching() {
    return this.steer !== null || this.locked;
  }

  /** null lets auto-strafe decide. */
  get keys() {
    if (this.mode === 'one') return null;
    let k = (this.held.has('KeyD') ? 1 : 0) - (this.held.has('KeyA') ? 1 : 0);
    for (const s of this.strafes.values()) k = s;
    return k;
  }

  clear() {
    this.steer = null;
    this.strafes.clear();
    this.held.clear();
    this.turn = 0;
  }

  takeTurn() {
    const t = this.turn;
    this.turn = 0;
    return t;
  }

  padFor(x) {
    const a = document.getElementById('padA').getBoundingClientRect();
    return x < a.right + 4 ? -1 : 1;
  }

  down(e) {
    if (e.button > 0) return;
    if (e.pointerType === 'mouse' && !this.locked) {
      // Desktop: capture the mouse if we may, otherwise dragging still works.
      try {
        this.el.requestPointerLock()?.catch?.(() => {});
      } catch {}
    }
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {}
    const left = e.clientX < this.el.clientWidth / 2;
    if (this.mode === 'pro' && e.pointerType !== 'mouse' && left && !this.on.ready()) {
      this.strafes.set(e.pointerId, this.padFor(e.clientX));
      return;
    }
    if (this.steer !== null && this.steer !== e.pointerId) {
      if (this.mode === 'one') this.on.second();
      return;
    }
    this.steer = e.pointerId;
    this.lastX = e.clientX;
    this.lastT = e.timeStamp;
    this.flick.reset();
    this.on.press();
    this.on.thumb(1, e);
  }

  move(e) {
    if (this.strafes.has(e.pointerId)) {
      this.strafes.set(e.pointerId, this.padFor(e.clientX));
      return;
    }
    let dx = 0;
    if (this.locked) dx = e.movementX;
    else if (e.pointerId === this.steer) {
      dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      // A mouse can already flick; a thumb runs out of glass.
      if (e.pointerType !== 'mouse') dx = this.flick.apply(dx, (e.timeStamp - this.lastT) / 1000);
      this.lastT = e.timeStamp;
      this.on.thumb(0, e);
    }
    this.turn -= (dx * this.sens * Math.PI) / 180;
  }

  up(e) {
    this.strafes.delete(e.pointerId);
    if (e.pointerId === this.steer) {
      this.steer = null;
      this.on.thumb(-1, e);
    }
    this.on.release();
  }
}
