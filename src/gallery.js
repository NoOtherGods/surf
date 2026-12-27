// Small pictures of knives and gloves, for the locker and for cases.
import * as THREE from 'three';
import { Hands } from './hands.js';
import { putOn } from './looks/hand.js';
import { buildKnife, finish, paints } from './knives.js';

const W = 240;
const H = 150;
const made = new Map(); // item id to image address

/** Draws whichever of these are not drawn yet, and gives all pictures by id. */
export function pictures(items) {
  const missing = [...new Set(items)].filter((i) => !made.has(i.id));
  if (missing.length) draw(missing);
  return made;
}

function draw(items) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#7c6a88', 3));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.6);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  camera.position.z = 90;
  const box = new THREE.Box3();
  const mid = new THREE.Vector3();
  const size = new THREE.Vector3();
  const shoot = (thing, id, seen = thing) => {
    scene.add(thing);
    thing.updateMatrixWorld(true);
    box.setFromObject(seen, true).getCenter(mid);
    box.getSize(size);
    const half = Math.max(size.x / 2, (size.y / 2) * (W / H)) * 1.08;
    Object.assign(camera, { left: mid.x - half, right: mid.x + half, top: mid.y + (half * H) / W, bottom: mid.y - (half * H) / W });
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    made.set(id, renderer.domElement.toDataURL());
    scene.remove(thing);
  };

  const p = paints();
  for (const model of new Set(items.filter((i) => i.model).map((i) => i.model))) {
    const knife = buildKnife(model, p);
    const turn = new THREE.Group();
    turn.add(knife.group);
    turn.rotation.set(0.3, 0.35, 0.95, 'ZYX');
    for (const item of items.filter((i) => i.model === model)) {
      finish(knife, p, item);
      shoot(turn, item.id);
    }
    turn.traverse((o) => o.geometry?.dispose());
  }

  const gloves = items.filter((i) => i.glove);
  if (gloves.length) {
    const hands = new Hands(true);
    hands.resize(1);
    hands.update({ rampNormal: null, vel: [0, 0, 0], state: 'ready' }, 0, 0.01);
    // Frame the hand alone, not the whole arm.
    let hand;
    const arm = new THREE.Group();
    if (putOn(hands)) arm.add((hand = hands.gloves[1]));
    else hands.left.traverse((o) => (hand ??= o.isSkinnedMesh ? o : undefined));
    arm.add(hands.left);
    for (const item of gloves) {
      hands.wear(item);
      shoot(arm, item.id, hand);
    }
    hands.scene.add(arm);
    hands.scene.traverse((o) => o.geometry?.dispose());
  }
  renderer.dispose();
  renderer.forceContextLoss();
}
