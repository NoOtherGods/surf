// Small pictures of knives and gloves, for the locker and for cases, and the
// same ones moving.
import * as THREE from 'three';
import { Hands } from './hands.js';
import { putOn } from './looks/hand.js';
import { buildKnife, finish, paints } from './knives.js';
import { ITEMS } from './unlocks.js';

const W = 240;
const H = 150;
const made = new Map(); // item and pattern to image address

// Every item is also in one ready picture, made by scripts/stills.mjs, as drawing
// many different moving skins at once would hold a phone up.
export const SHEET = { w: W, h: H, across: 12 };
// Phones keep the picture for a week, so its address says which one it is and in what
// order the items are. scripts/stills.mjs writes this line.
export const STILLS = '5d1e67b0b6f1';
let sheet = null;
/** Fetches the ready pictures. Until they are here, or without them, pictures are drawn. */
export function readyPictures() {
  if (sheet) return;
  sheet = new Image();
  sheet.src = new URL(`./looks/stills.webp?v=${STILLS}`, import.meta.url).href;
}
function cut(item) {
  const at = item.seed ? -1 : ITEMS.findIndex((i) => i.id === item.id);
  if (at < 0 || !sheet?.complete || sheet.naturalWidth !== W * SHEET.across || sheet.naturalHeight !== H * Math.ceil(ITEMS.length / SHEET.across)) return false;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  canvas.getContext('2d').drawImage(sheet, -(at % SHEET.across) * W, -Math.floor(at / SHEET.across) * H);
  made.set(nameOf(item), canvas.toDataURL());
  return true;
}

const nameOf = (item) => `${item.id}#${item.seed ?? 0}`;

/** Draws whichever of these are not drawn yet, and gives them all, by item id or by the item itself. */
export function pictures(items, each = false) {
  const missing = [...new Map(items.filter((i) => !made.has(nameOf(i)) && !cut(i)).map((i) => [nameOf(i), i])).values()];
  if (missing.length) draw(missing);
  return new Map(items.map((i) => [each ? i : i.id, made.get(nameOf(i))]));
}

/** Somewhere to draw things one at a time. There is only ever one: a phone has few drawing surfaces to give. */
class Booth {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(1);
    this.renderer.debug.checkShaderErrors = false; // asking makes the page wait
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#7c6a88', 3));
    const sun = new THREE.DirectionalLight('#fff0d8', 1.6);
    sun.position.set(-3, 6, 5);
    this.scene.add(sun);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    this.camera.position.z = 200;
    this.w = this.h = 0;
    this.renderer.domElement.addEventListener('webglcontextlost', () => {
      if (booth === this) booth = null; // the next picture gets a new one
    });
  }

  /** Draws w by h pixels of it onto pen. half: how much to see to either side of the middle. */
  shoot({ thing, mid }, half, w, h, pen) {
    const { renderer: r, camera } = this;
    // It only ever grows, as a new size is slow to get.
    if (w > this.w || h > this.h) r.setSize((this.w = Math.max(w, this.w)), (this.h = Math.max(h, this.h)), false);
    r.setViewport(0, 0, w, h);
    Object.assign(camera, { left: mid.x - half, right: mid.x + half, top: mid.y + (half * h) / w, bottom: mid.y - (half * h) / w });
    camera.updateProjectionMatrix();
    this.scene.add(thing);
    r.render(this.scene, camera);
    this.scene.remove(thing);
    pen.clearRect(0, 0, w, h);
    pen.drawImage(r.domElement, 0, this.h - h, w, h, 0, 0, w, h);
  }

  /** Makes the shaders of something without holding the page up. */
  prepare({ thing }) {
    return this.renderer.compileAsync(thing, this.camera, this.scene);
  }

  close() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** A knife on show. put(item) finishes it, turn(a) turns it about its own length. */
function knifeUp(model) {
  const p = paints();
  const knife = buildKnife(model, p);
  const held = new THREE.Group();
  const spun = new THREE.Group();
  spun.add(knife.group);
  held.add(spun);
  held.rotation.set(0.3, 0.35, 0.95, 'ZYX');
  return {
    thing: new THREE.Group(),
    held,
    seen: held,
    put: (item) => finish(knife, p, item),
    turn: (a) => {
      spun.rotation.y = a;
    },
    drop: () => {
      held.traverse((o) => o.geometry?.dispose());
      Object.values(p).forEach((m) => m.dispose());
    },
  };
}

/** A gloved hand on show, framed by the hand alone, not the whole arm. */
function gloveOn() {
  const hands = new Hands(true);
  hands.resize(1);
  hands.update({ rampNormal: null, vel: [0, 0, 0], state: 'ready' }, 0, 0.01);
  let seen;
  const thing = new THREE.Group();
  // The glove goes wherever its bones go, so it is only the bones that get turned.
  if (putOn(hands)) thing.add((seen = hands.gloves[1]));
  else hands.left.traverse((o) => (seen ??= o.isSkinnedMesh ? o : undefined));
  const rest = hands.left.rotation.y;
  return {
    thing,
    held: hands.left,
    seen,
    put: (item) => hands.wear({ ...item, weave: item.seed, model: 'butterfly', alive: null }),
    turn: (a) => {
      hands.left.rotation.y = rest + 0.45 * Math.sin(a);
    },
    drop: () => {
      hands.scene.add(thing, hands.left);
      const paint = new Set();
      hands.scene.traverse((o) => {
        // The shape of the glove is shared with the hands in the game.
        if (!hands.gloves?.includes(o)) o.geometry?.dispose();
        if (o.material) paint.add(o.material);
      });
      paint.forEach((m) => m.dispose());
    },
  };
}

/** Hangs it up so that it can be turned any way about its middle, and finds out how much room that takes. */
function hangUp(prop) {
  const { thing, held, seen } = prop;
  const [pivot, inner] = [new THREE.Group(), new THREE.Group()];
  inner.add(held);
  pivot.add(inner);
  thing.add(pivot);
  thing.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(seen, true);
  const mid = box.getCenter(new THREE.Vector3());
  // Some of its corners, to see whether all of it is still in the picture once it has been turned.
  const corners = [];
  seen.traverse((o) => {
    if (!o.isMesh) return;
    const { count } = o.geometry.attributes.position;
    const every = Math.max(1, Math.floor(count / 150));
    for (let i = 0; i < count; i += every) corners.push(o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(o.matrixWorld).sub(mid));
  });
  pivot.position.copy(mid);
  inner.position.copy(mid).negate();
  return Object.assign(prop, { pivot, mid, size: box.getSize(new THREE.Vector3()), corners, item: null });
}

let booth = null; // the one place to draw, and what hangs there: a prop for every kind of knife, and one for gloves
const props = new Map();
const shows = new Set();
let keeping = false;
let closing = 0;

const theBooth = () => (booth ??= new Booth());

/** The prop for an item, finished like it. */
function propFor(item) {
  if (!props.has(item.model)) props.set(item.model, hangUp(item.model ? knifeUp(item.model) : gloveOn()));
  const prop = props.get(item.model);
  if (prop.item !== item) prop.put(item);
  prop.item = item;
  return prop;
}

/** Everything stays ready while the locker is open, and is given back soon after. */
export function keepReady(on) {
  keeping = on;
  rest(4000);
}

function rest(wait = 20000) {
  clearTimeout(closing);
  if (keeping || shows.size) return;
  closing = setTimeout(() => {
    props.forEach((prop) => prop.drop());
    props.clear();
    const old = booth;
    booth = null;
    old?.close();
  }, wait);
}

const level = new THREE.Quaternion();
/** How much there is to see to either side when it hangs as it does in the small pictures. */
const plain = ({ size }, w, h, room = 1.08) => Math.max(size.x / 2, (size.y / 2) * (w / h)) * room;

function draw(items) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const pen = canvas.getContext('2d');
  for (const kind of new Set(items.map((i) => i.model))) {
    for (const item of items.filter((i) => i.model === kind)) {
      const prop = propFor(item);
      prop.pivot.quaternion.copy(level);
      prop.turn(0);
      theBooth().shoot(prop, plain(prop, W, H), W, H, pen);
      made.set(nameOf(item), canvas.toDataURL());
    }
  }
  rest();
}

/**
 * Keeps an item moving on a canvas, until the function it returns is called.
 * turning: it also turns slowly. grip: a Grip that turns it by hand.
 */
export function show(canvas, item, { turning = false, room, grip = null } = {}) {
  const one = { canvas, item, turning, room, grip, start: performance.now(), pen: canvas.getContext('2d'), ready: false, half: 0 };
  if (!shows.size) requestAnimationFrame(step);
  shows.add(one);
  clearTimeout(closing);
  // Not in this frame, so that whatever was pressed answers first.
  requestAnimationFrame(() => {
    if (!shows.has(one)) return;
    const go = () => (one.ready = true);
    theBooth().prepare(propFor(item)).then(go, go);
  });
  return () => {
    if (shows.delete(one)) rest();
  };
}

const EASE = 0.12; // seconds
let before = 0;

function step(now) {
  if (!shows.size) return;
  requestAnimationFrame(step);
  const dt = Math.min(0.05, Math.max(0, now - before) / 1000);
  before = now;
  const sharp = Math.min(2, devicePixelRatio);
  for (const one of shows) {
    const { canvas, item, turning, room, grip, pen } = one;
    const [w, h] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)];
    if (!w || !h || !one.ready) continue;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const prop = propFor(item);
    grip?.step(dt);
    if (grip?.busy) one.start += dt * 1000; // it waits in the hand that holds it
    // It lingers on its flats and passes its edge sooner.
    const u = turning ? Math.max(0, now - one.start) / 1000 / 1.9 : 0;
    prop.turn(u - 0.36 * Math.sin(2 * u));
    prop.pivot.quaternion.copy(grip?.turned ?? level);
    let half = plain(prop, w, h, room);
    if (grip?.used) {
      // Further away where it would not fit any more.
      let [x, y] = [0, 0];
      for (const c of prop.corners) {
        at.copy(c).applyQuaternion(grip.turned);
        x = Math.max(x, Math.abs(at.x));
        y = Math.max(y, Math.abs(at.y));
      }
      half = Math.max(half, Math.max(x, y * (w / h)) * (room ?? 1.08));
    }
    one.half = one.half ? one.half + (half - one.half) * (1 - Math.exp(-dt / EASE)) : half;
    theBooth().shoot(prop, one.half, w, h, pen);
  }
}

const at = new THREE.Vector3();
const by = new THREE.Quaternion();
const axis = new THREE.Vector3();
const PER_PIXEL = 0.011; // radians
const COAST = 0.45; // seconds in which a flick dies down
const AGAIN = 2500; // ms until it turns by itself again

/** Turns something by finger or mouse: it follows the drag, any way, and coasts when let go. */
export class Grip {
  turned = new THREE.Quaternion();
  used = false;
  speed = [0, 0]; // pixels a second
  held = null;
  let = 0;

  constructor(canvas) {
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (this.held !== null || e.button > 0) return;
      this.held = e.pointerId;
      this.last = [e.clientX, e.clientY, e.timeStamp];
      this.speed = [0, 0];
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.held) return;
      const [x, y, t] = this.last;
      const [dx, dy, ms] = [e.clientX - x, e.clientY - y, Math.max(4, e.timeStamp - t)];
      this.last = [e.clientX, e.clientY, e.timeStamp];
      this.used = true;
      this.turn(dx, dy);
      const k = Math.min(1, ms / 40);
      this.speed = [this.speed[0] + ((dx / ms) * 1000 - this.speed[0]) * k, this.speed[1] + ((dy / ms) * 1000 - this.speed[1]) * k];
    });
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(kind, (e) => {
        if (e.pointerId !== this.held) return;
        this.held = null;
        this.let = performance.now();
        if (e.timeStamp - this.last[2] > 80) this.speed = [0, 0]; // held still before letting go
      });
    }
  }

  get busy() {
    return this.held !== null || (this.used && performance.now() - this.let < AGAIN);
  }

  turn(dx, dy) {
    const far = Math.hypot(dx, dy);
    if (far) this.turned.premultiply(by.setFromAxisAngle(axis.set(dy / far, dx / far, 0), far * PER_PIXEL)).normalize();
  }

  step(dt) {
    if (this.held !== null || !this.used) return;
    this.turn(this.speed[0] * dt, this.speed[1] * dt);
    const k = Math.exp(-dt / COAST);
    this.speed = this.speed.map((s) => s * k);
  }
}
