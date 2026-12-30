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

/** Somewhere to draw things one at a time, filling a picture of w by h. */
class Booth {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#7c6a88', 3));
    const sun = new THREE.DirectionalLight('#fff0d8', 1.6);
    sun.position.set(-3, 6, 5);
    this.scene.add(sun);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.camera.position.z = 90;
    this.size = '';
  }

  /** Where the camera has to look to see all of something. */
  frame({ thing, seen = thing }) {
    this.scene.add(thing);
    thing.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(seen, true);
    this.scene.remove(thing);
    return { mid: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
  }

  shoot({ thing }, { mid, size }, w, h, room = 1.08) {
    if (this.size !== `${w} ${h}`) this.renderer.setSize(w, h, false);
    this.size = `${w} ${h}`;
    const half = Math.max(size.x / 2, (size.y / 2) * (w / h)) * room;
    Object.assign(this.camera, { left: mid.x - half, right: mid.x + half, top: mid.y + (half * h) / w, bottom: mid.y - (half * h) / w });
    this.camera.updateProjectionMatrix();
    this.scene.add(thing);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(thing);
    return this.renderer.domElement;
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
  const thing = new THREE.Group();
  const spun = new THREE.Group();
  spun.add(knife.group);
  thing.add(spun);
  thing.rotation.set(0.3, 0.35, 0.95, 'ZYX');
  return {
    thing,
    put: (item) => finish(knife, p, item),
    turn: (a) => {
      spun.rotation.y = a;
    },
    drop: () => {
      thing.traverse((o) => o.geometry?.dispose());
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
  if (putOn(hands)) thing.add((seen = hands.gloves[1]));
  else hands.left.traverse((o) => (seen ??= o.isSkinnedMesh ? o : undefined));
  thing.add(hands.left);
  const rest = hands.left.rotation.y;
  return {
    thing,
    seen,
    put: (item) => hands.wear({ ...item, weave: item.seed, model: 'butterfly', alive: null }),
    turn: (a) => {
      hands.left.rotation.y = rest + 0.45 * Math.sin(a);
    },
    drop: () => {
      hands.scene.add(thing);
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
const setUp = (item) => (item.model ? knifeUp(item.model) : gloveOn());

let still = null; // stays open a moment, as more pictures often follow
let closing = 0;

function draw(items) {
  still ??= new Booth();
  const booth = still;
  clearTimeout(closing);
  for (const kind of new Set(items.map((i) => i.model))) {
    const prop = kind ? knifeUp(kind) : gloveOn();
    for (const item of items.filter((i) => i.model === kind)) {
      prop.put(item);
      made.set(nameOf(item), booth.shoot(prop, booth.frame(prop), W, H).toDataURL());
    }
    prop.drop();
  }
  closing = setTimeout(() => {
    still.close();
    still = null;
  }, 1500);
}

const shows = new Set();
let booth = null;

/**
 * Keeps an item moving on a canvas, until the function it returns is called.
 * turning: it also turns slowly. All canvases share one drawing surface.
 */
export function show(canvas, item, { turning = false, room } = {}) {
  booth ??= new Booth();
  const prop = setUp(item);
  prop.put(item);
  const start = performance.now();
  const one = { canvas, prop, turning, room, start, view: booth.frame(prop), pen: canvas.getContext('2d') };
  if (!shows.size) requestAnimationFrame(step);
  shows.add(one);
  return () => {
    if (!shows.delete(one)) return;
    prop.drop();
    if (shows.size) return;
    booth.close();
    booth = null;
  };
}

function step(now) {
  if (!shows.size) return;
  requestAnimationFrame(step);
  const sharp = Math.min(2, devicePixelRatio);
  for (const { canvas, prop, turning, room, start, view, pen } of shows) {
    const [w, h] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)];
    if (!w || !h) continue;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    if (turning) {
      // It lingers on its flats and passes its edge sooner.
      const u = (now - start) / 1000 / 1.9;
      prop.turn(u - 0.36 * Math.sin(2 * u));
    }
    const shot = booth.shoot(prop, view, w, h, room);
    pen.clearRect(0, 0, w, h);
    pen.drawImage(shot, 0, 0);
  }
}
