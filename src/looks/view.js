// Draws the levels of the suits, each in the look of its world. src/scene.js
// draws everything else. Both use the same canvas, one at a time.
import * as THREE from 'three';
import { dot, rightOf, EYE, TICK } from '../physics.js';
import { Hands } from '../hands.js';
import { Effects } from '../effects.js';
import { AutoPitch } from '../camera.js';
import { HANDS, Markers, landingFor } from '../markers.js';
import { rims, signs } from './rims.js';
import { AIR, Way, air, dye, layRamps, paintedRamps, rgb, v } from './kit.js';
import { lighten } from './lod.js';
import { Scenery, still, twins } from './scenery.js';
import { streaks } from './wind.js';
import { specks } from './worlds.js';
import { horizon } from './depth.js';
import { gloveUp } from './hand.js';

export const QUALITY = {
  // error: by how many pixels something far away may be off. hand: how fine its
  // shape is, in centimetres, with a painted glove. Max works out every pixel.
  ultra: { ratio: 1.5, shadow: 0, error: 5, hand: 0.22 }, // and see ultra.js
  smooth: { ratio: 1.25, shadow: 0, error: 5, hand: 0.22 },
  balanced: { ratio: 2, shadow: 1536, error: 1.8, hand: 0.12 },
  max: { ratio: 3, shadow: 3072, error: 1 },
};

const light = (name) => name === 'smooth' || name === 'ultra';

/** The bars that turn in the gaps. Where they are is for the physics to say, so each is a thing of its own. */
function mills(map, world) {
  return (map.spinners ?? []).map((spinner, i) => {
    const mesh = new THREE.Group();
    const bright = new THREE.MeshBasicMaterial({ color: world.mill?.[0] ?? '#ffd23f' });
    const dark = new THREE.MeshBasicMaterial({ color: world.mill?.[1] ?? '#ff3a4a' });
    const bar = new THREE.BoxGeometry(spinner.r / 5, spinner.wide, 90);
    for (let k = 0; k < spinner.bars; k++) {
      const a = (k * 2 * Math.PI) / spinner.bars;
      for (let j = 0; j < 5; j++) {
        const part = new THREE.Mesh(bar, j % 2 ? dark : bright);
        const r = ((j + 0.5) * spinner.r) / 5;
        part.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        part.rotation.z = a;
        mesh.add(part);
      }
    }
    const hub = new THREE.Mesh(new THREE.BoxGeometry(330, 330, 200), dark);
    mesh.add(hub);
    mesh.position.fromArray(spinner.p);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = spinner.yaw;
    mesh.name = `mill ${i}`;
    return { spinner, mesh };
  });
}

// Worked with every picture, so they are made once.
const [AIM, SIDE, NOWHERE, UPWARD] = [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0), v(0, 1, 0)];
const [TURNED, BACK, LOOK] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()];

export class View {
  constructor(r) {
    this.renderer = r;
    this.canvas = r.domElement;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, 1, 6, 90000);
    this.camera.rotation.order = 'YXZ';
    this.autoPitch = new AutoPitch();
    [this.roll, this.fovKick, this.time, this.fps, this.window] = [0, 0, 0, 0, []];
    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 14;
    const box = 4600;
    Object.assign(this.sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 10, far: 24000 });
    this.box = box;
    this.world = new THREE.Group();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(80000, 48, 32));
    this.sky.renderOrder = 2;
    this.sky.frustumCulled = false;
    this.effects = new Effects(this.calm);
    // Shadows are drawn on a picture of their own. If the hands were on screen by then, the phone would
    // have to put away the whole screen and fetch it back, so they wait for the first thing after the shadows.
    this.first = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.first.frustumCulled = false;
    this.first.renderOrder = -1e9;
    this.first.onBeforeRender = () => this.begin?.();
    this.scene.add(this.first, this.hemi, this.sun, this.sun.target, this.world, this.sky, this.effects.lines);
    this.marks = new Markers(this.scene, '#ffffff', 1600);
    this.hands = new Hands(this.calm);
    this.hands.scene.children.filter((o) => o.isLight).forEach((o) => this.hands.scene.remove(o));
    this.handSun = new THREE.DirectionalLight();
    this.handBack = new THREE.DirectionalLight();
    this.handSky = new THREE.HemisphereLight();
    this.hands.scene.add(this.handSun, this.handBack, this.handBack.target, this.handSky);
    this.handSun.position.set(-3, 6, 3);
    this.handBack.position.set(-10, 8, -30);
    this.pmrem = new THREE.PMREMGenerator(r);
    new ResizeObserver(() => (this.stale = true)).observe(this.canvas);
    this.setQuality('balanced');
  }

  async ready() {
    await gloveUp(this.hands);
  }

  setQuality(name) {
    const q = QUALITY[name];
    this.quality = name;
    this.ratio = Math.min(devicePixelRatio || 1, q.ratio);
    this.fresh();
    this.sun.castShadow = !!q.shadow;
    if (q.shadow) this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = q.shadow ? shadowMap(q.shadow) : null;
    this.sun.shadow.camera.updateProjectionMatrix(); // three.js does so only when it makes the map itself
    this.stale = true;
    this.slant();
  }

  /** Pictures seen at a slant take many looks each to stay sharp, and rock and grass fill the screen: fewer on Smooth. */
  slant() {
    const most = Math.min(light(this.quality) ? 2 : 8, this.renderer.capabilities.getMaxAnisotropy());
    for (const t of this.assets?.all ?? []) {
      if (t.anisotropy === 1 || t.anisotropy === most) continue;
      t.anisotropy = most;
      t.needsUpdate = true;
    }
  }

  /** A new run starts sharp again: a phone that was hot may have cooled down. */
  again() {
    this.ratio = Math.min(devicePixelRatio || 1, QUALITY[this.quality].ratio);
    this.fresh();
  }

  /** Forgets how fast the last course ran. */
  fresh() {
    this.window = [];
    this.before = null;
    this.capped = false;
    this.slow = 0;
    this.stale = true;
  }

  /** Takes the world down and gives back its memory. */
  leave() {
    this.world.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
      o.dispose?.();
    });
    this.world.clear();
    this.assets?.all.forEach((t) => t.dispose());
    this.assets = null;
    delete this.world.userData.isles;
    this.ground = null;
    this.ticks = [];
    this.movers = [];
    this.mills = [];
    this.scenery = null;
  }

  /** Puts up a world's scenery round a course. */
  async show(world, map) {
    this.leave();
    this.map = map;
    this.marks.route = null;
    air.uLine.value = map.decks ? 1 : 0;
    this.look = world;
    this.fresh();
    this.way = new Way(map);
    this.floorAt = null;
    this.tour = null;
    const { renderer: r } = this;
    r.toneMapping = world.tone ?? THREE.NoToneMapping;
    r.toneMappingExposure = world.exposure ?? 1;
    this.sunAt = v(...world.sunAt).normalize();
    air.uSun.value.copy(this.sunAt);
    air.uNear.value.copy(rgb(world.near));
    air.uFar.value.copy(rgb(world.far));
    air.uMist.value.copy(rgb(world.mist));
    air.uDens.value = world.dens;
    this.sun.color.set(world.sunColour);
    this.sun.intensity = world.sunLight;
    this.hemi.color.set(world.hemi[0]);
    this.hemi.groundColor.set(world.hemi[1]);
    this.hemi.intensity = world.hemi[2];
    this.scene.environment = null;
    this.sky.material.dispose();
    const kit = { way: this.way, group: this.world, map, ticks: this.ticks, renderer: r, scene: this.scene, pmrem: this.pmrem, view: this };
    if (world.load) {
      this.assets = kit.assets = await world.load(kit);
      this.slant();
    }
    this.sky.material = world.skyMaterial?.(kit) ?? paintSky(world);
    this.movers = layRamps(map, world.rampMaterial?.(kit) ?? paintedRamps(world.ramp), this.world, world.shape, world.hue?.(map));
    this.addEnds(world, kit);
    this.mills = mills(map, world);
    this.mills.forEach(({ mesh }) => this.world.add(mesh));
    dye.with = world.dye ?? null;
    const land = world.build(kit);
    dye.with = null;
    world.extra?.(kit, land);
    this.ground = land?.height;
    if (world.horizon) this.world.add(horizon(this.way, world.horizon));
    if (world.specks && !this.calm) this.world.add(specks(world.specks));

    const wind = streaks(map, this.way, world.wind);
    if (wind) this.world.add(wind);
    lighten(this.world);
    twins(this.world);
    this.scenery = new Scenery(this.world);
    land?.settle?.();

    // Light for the hands, taken from the same sky.
    const dome = new THREE.Scene();
    const ball = this.sky.clone();
    if (world.envMaterial) ball.material = world.envMaterial(kit);
    dome.add(ball);
    this.env?.dispose();
    this.env = this.pmrem.fromScene(dome, 0.02, 10, 90000);
    if (world.environment) {
      this.scene.environment = this.env.texture;
      this.scene.environmentIntensity = world.environment;
    }
    this.hands.scene.environment = this.env.texture;
    this.hands.scene.environmentIntensity = world.handEnv ?? 0.7;
    this.handSun.color.set(world.sunColour);
    this.handSun.intensity = 2.4 * (world.handLight ?? 1);
    this.handBack.color.set(world.near);
    this.handBack.intensity = 2.2 * (world.handLight ?? 1);
    this.handSky.color.set(world.hemi[0]);
    this.handSky.groundColor.set(world.hemi[1]);
    this.handSky.intensity = 1.1 * (world.handLight ?? 1);
    // Shaders are made ahead of the first frame, but nobody waits for ever.
    const made = Promise.all([r.compileAsync(this.scene, this.camera), r.compileAsync(this.hands.scene, this.hands.camera)]);
    await Promise.race([made, new Promise((done) => setTimeout(done, 5000))]);
  }

  /**
   * Gives the phone every shape of the world now. Otherwise each one is sent the
   * first time it comes into view, in the middle of a run, and the frame waits for it.
   */
  handOver() {
    const { renderer: r } = this;
    const all = [];
    this.world.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const { start, count } = o.geometry.drawRange;
      all.push([o, o.frustumCulled, o.layers.mask, start, count]);
    });
    for (const [o] of all) {
      o.frustumCulled = false;
      o.layers.mask = 1;
      o.geometry.setDrawRange(0, 3); // a triangle of each is enough
    }
    if (this.sun.castShadow) r.initRenderTarget(this.sun.shadow.map);
    const shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setScissorTest(true);
    r.setScissor(0, 0, 1, 1);
    // What only shows up once riding: the next frame hides it again.
    const later = [this.effects.lines, this.marks.landing, this.marks.danger].filter((o) => !o.visible);
    for (const o of later) o.visible = true;
    r.render(this.scene, this.camera);
    for (const o of later) o.visible = false;
    this.handsOver();
    r.shadowMap.autoUpdate = shadows;
    // Backwards, because some of them share a shape.
    for (const [o, culled, mask, start, count] of all.reverse()) {
      o.frustumCulled = culled;
      o.layers.mask = mask;
      o.geometry.setDrawRange(start, count);
    }
  }

  /** The same for the hands and what they wear, which are first seen as a run starts. */
  handsOver() {
    const { renderer: r, hands } = this;
    const { hand } = QUALITY[this.quality];
    hands.ready?.(r, !!hand, hand);
    const { points } = hands.sparking();
    const before = [];
    hands.scene.traverse((o) => {
      before.push([o, o.frustumCulled]);
      o.frustumCulled = false;
    });
    points.visible = true;
    r.setScissorTest(true);
    r.setScissor(0, 0, 1, 1);
    r.render(hands.scene, hands.camera);
    r.setScissorTest(false);
    points.visible = false;
    for (const [o, culled] of before) o.frustumCulled = culled;
  }

  /** The ledge at the start and the gate at the finish. */
  addEnds(world, kit) {
    const start = this.way.at(0);
    const stone = world.stoneMaterial?.(kit) ?? new THREE.MeshLambertMaterial({ color: world.ramp.keel });
    const top = world.stoneMaterial?.(kit) ?? new THREE.MeshLambertMaterial({ color: world.ramp.face2 });
    const put = (geo, material, p, turn = 0) => {
      // The colour that stone takes, see stoneMaterial.
      geo.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [0.92, 0.89, 0.84, 0]).flat(), 4));
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.copy(p);
      mesh.rotation.y = turn;
      mesh.castShadow = mesh.receiveShadow = true;
      this.world.add(mesh);
      return mesh;
    };
    // A slab to stand on, and the rock under it.
    const deck = (p, wide, long, turn, keel) => {
      put(new THREE.BoxGeometry(wide, 50, long), top, p.clone().add(v(0, -25, 0)), turn);
      put(new THREE.CylinderGeometry(900, 60, 1500, 4, 1).rotateY(Math.PI / 4).scale(wide / 1930, keel, long / 1930), stone, p.clone().add(v(0, -50 - 750 * keel, 0)), turn);
    };
    if (this.map.decks) for (const d of this.map.decks) deck(v(...d.p), d.wide, d.long, d.yaw, d.wide / 2600);
    else deck(start.p.clone().add(v(0, 0, 350)), 2600, 700, 0, 1);
    const { p, yaw, size = 1 } = this.map.gate;
    const at = v(...p);
    const glow = new THREE.MeshBasicMaterial({ color: world.gate });
    // What to fly between: two posts for each gate, with a light down the inner side.
    const post = (material, wide, deep, k) => {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: 24 }, () => [0.92, 0.89, 0.84, 0]).flat(), 4));
      const { gates } = this.map;
      const mesh = new THREE.InstancedMesh(geo, material, gates.length * 2);
      gates.forEach((g, i) => [-1, 1].forEach((side, j) => {
        const x = side * (g.half + (k ? 6 : g.wide / 2));
        const c = v(...g.p).add(v(Math.cos(g.yaw) * x, (g.low + g.high) / 2, -Math.sin(g.yaw) * x));
        mesh.setMatrixAt(i * 2 + j, new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), g.yaw), v(wide ?? g.wide - 14, g.high - g.low, deep ?? g.deep)));
      }));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = !k;
      this.world.add(mesh);
    };
    if (this.map.gates?.length) {
      post(stone, null, null, 0);
      post(glow, 12, 190, 1);
    }
    // Floors of shafts, the light round their holes, and the towers of corkscrews.
    const { boxes = [], holes = [], locks = [] } = this.map;
    const cubes = (material, list, shadow) => {
      if (!list.length) return;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      geo.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: 24 }, () => [0.92, 0.89, 0.84, 0]).flat(), 4));
      const mesh = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((b, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(v(...b.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(b.lean ?? 0, b.yaw, 0, 'YXZ')), v(...b.size))));
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = shadow;
      this.world.add(mesh);
    };
    if (!world.ownBoxes) {
      cubes(stone, boxes, true);
      cubes(glow, rims(holes), false);
    }
    cubes(glow, signs(this.map), false);
    // An airlock is a field of light that slows whoever flies through it.
    for (const { p: at0, yaw: turn } of locks) {
      const field = put(new THREE.PlaneGeometry(3400, 3400), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, c: { value: rgb(world.gate) } },
        vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform vec3 c;uniform float uTime;varying vec2 q;void main(){float e=max(abs(q.x),abs(q.y));float f=abs(fract(e*7.+uTime*.8)-.5);float p=fwidth(e*7.);float l=1.-smoothstep(.06,.06+p,f);gl_FragColor=vec4(c,(.05+.42*l)*smoothstep(.12,.9,e)*step(e,1.));}',
      }), v(...at0), turn);
      field.castShadow = false;
      field.renderOrder = 4;
    }
    // A thin ring where each stage begins.
    if (this.map.stages) {
      const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1050, 13, 8, 64), glow, this.map.stages.length);
      this.map.stages.forEach((d, i) => {
        const s = this.way.at(d);
        rings.setMatrixAt(i, new THREE.Matrix4().compose(s.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), s.yaw), v(1, 1, 1)));
      });
      rings.frustumCulled = false;
      this.world.add(rings);
    }
    put(new THREE.TorusGeometry(1500, 42, 16, 96).scale(size, size, size), glow, at, yaw).castShadow = false;
    const sheet = put(new THREE.CircleGeometry(1470, 64).scale(size, size, size), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, c: { value: rgb(world.gate) } },
      vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 c;uniform float uTime;varying vec2 q;void main(){float r=length(q);float w=.5+.5*sin(r*26.+uTime*3.);gl_FragColor=vec4(mix(c,vec3(1.),.35),(.08+.5*pow(r,5.))+.12*w*r);}',
    }), at, yaw);
    sheet.castShadow = false;
    sheet.renderOrder = 4;
  }

  resize() {
    this.stale = false;
    const [w, h] = [this.canvas.clientWidth || 1, this.canvas.clientHeight || 1];
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.hands.resize(this.camera.aspect);
  }

  render(game, pos, yaw, ghostPos, dt, beat = 0, count = null) {
    this.adapt(this.real || dt, game.state === 'running');
    if (this.stale) this.resize();
    this.time += dt;
    const { speed } = game;
    const flying = game.state === 'running' && !game.rampNormal;
    const ticks = game.state === 'ready' ? 0 : game.ticks - 1 + (game.part ?? 1); // as far as pos is between two ticks
    const land = flying ? landingFor(this.map, pos, game.vel, ticks) : null;
    for (const { mover, mesh } of this.movers) mesh.position.fromArray(mover.shift(ticks));
    for (const { spinner, mesh } of this.mills) mesh.rotation.z = (ticks * TICK * 2 * Math.PI) / spinner.period;
    this.effects.update(game, pos, dt);
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    air.uTime.value = this.time;
    air.uBeat.value += (beat - air.uBeat.value) * ease(beat > air.uBeat.value ? 40 : 7);
    air.uCount.value = (count ?? this.time * 2) % 240; // without music, as if there were some
    air.uRush.value += (Math.min(1, Math.max(0, (speed - 900) / 1600)) - air.uRush.value) * ease(2);

    // The mist sinks along with the course.
    const [under, thick, amount = 1] = this.look.floor;
    const here = this.map.nearest(game.state === 'ready' && this.tour ? this.tour.p.toArray() : pos);
    const y = here.p[1];
    this.floorAt = this.floorAt === null || Math.abs(y - this.floorAt) > 4000 ? y : this.floorAt + (y - this.floorAt) * ease(1.2);
    air.uFloor.value.set(this.floorAt + under, Math.max(this.way.low, this.floorAt - 19000) + under * 1.5, thick, amount);
    for (const f of this.ticks) f(this.time, dt, this.floorAt, pos, here.at);

    const touring = game.state === 'ready';
    const pitch = touring ? -0.12 : this.autoPitch.update({ state: game.state, pos, vel: game.vel, land, flying, hopping: game.hopping }, dt);
    this.roll += ((this.calm ? 0 : game.rampNormal ? Math.sign(dot(rightOf(yaw), game.rampNormal)) * 0.03 : 0) - this.roll) * ease(2.5);
    this.fovKick += ((this.calm ? 0 : Math.min(12, speed / 160)) - this.fovKick) * ease(3);
    const { camera } = this;
    const vertical = (2 * Math.atan(Math.tan((92 * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
    camera.fov = Math.max(55, Math.min(88, vertical)) + this.fovKick;
    camera.updateProjectionMatrix();
    camera.position.set(pos[0], pos[1] + EYE, pos[2]);
    camera.rotation.set(pitch, yaw, this.roll);
    if (touring) {
      // Before a run: a slow flight beside the course.
      const s = this.way.at(this.way.length * (0.05 + 0.9 * ((this.time * 0.006) % 1)));
      const near = this.tour ??= { p: s.p.clone(), yaw: s.yaw };
      near.p.lerp(s.p, near.p.distanceTo(s.p) > 9000 ? 1 : ease(0.8));
      near.yaw += Math.atan2(Math.sin(s.yaw - near.yaw), Math.cos(s.yaw - near.yaw)) * ease(0.6);
      camera.position.copy(near.p).add(v(Math.cos(near.yaw), 0, -Math.sin(near.yaw)).multiplyScalar(-420)).add(v(0, 1050, 0));
      camera.rotation.set(-0.2, near.yaw + 0.12, 0);
    } else this.tour = null;
    this.sky.position.copy(camera.position);

    // Shadows cover what is ahead, in whole steps so that they never crawl.
    if (this.sun.castShadow) {
      const aim = AIM.copy(camera.position).addScaledVector(SIDE.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y)), this.box * 0.72);
      aim.y -= 500;
      const q = TURNED.setFromRotationMatrix(LOOK.lookAt(this.sunAt, NOWHERE, UPWARD));
      const texel = (this.box * 2) / this.sun.shadow.mapSize.x;
      aim.applyQuaternion(BACK.copy(q).invert());
      aim.x = Math.round(aim.x / texel) * texel;
      aim.y = Math.round(aim.y / texel) * texel;
      aim.applyQuaternion(q);
      this.sun.target.position.copy(aim);
      this.sun.position.copy(aim).addScaledVector(this.sunAt, 12000);
    } else this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunAt, 1000);

    // How far off one unit of change is as big as that many pixels.
    this.scenery?.follow();
    this.scenery?.pick(camera, (this.canvas.height || 1) / (2 * Math.tan((camera.fov * Math.PI) / 360) * QUALITY[this.quality].error), light(this.quality) ? air.uDens.value : 0, this.sun.castShadow, this.sunAt);
    this.marks.update(pos, land, ghostPos, !!this.showGuide && !touring);
    // The hands go first, into the nearest slice of the depth buffer, so that
    // no work goes into the scenery behind them.
    const { renderer: r } = this;
    const holding = this.showHands && game.state === 'running';
    if (holding) {
      const { hand } = QUALITY[this.quality];
      this.hands.ready?.(r, !!hand, hand);
      this.hands.update(game, yaw, dt);
    }
    const begin = () => {
      this.begin = null;
      r.clear();
      if (!holding) return;
      const gl = r.getContext();
      gl.depthRange(0, HANDS);
      r.render(this.hands.scene, this.hands.camera);
      gl.depthRange(0, 1);
    };
    if (this.sun.castShadow) this.begin = begin;
    else begin();
    r.render(this.scene, camera);
  }

  /** Trade sharpness for frame rate, but only while that actually helps, and never on Max. */
  adapt(dt, riding) {
    this.window.push(dt);
    if (this.window.length < 30) return;
    const typical = this.window.sort((a, b) => a - b)[15];
    // A phone saving power shows exactly 30 a second, however little there is to draw.
    const held = typical > 0.0325 && typical < 0.0342 && this.window[26] < 0.036 && this.window[3] > 0.0305;
    this.window = [];
    this.fps = Math.round(1 / typical);
    if (this.before) {
      if (typical > this.before.typical * 0.9) {
        this.capped = true;
        this.ratio = this.before.ratio;
        this.stale = true;
      }
      this.before = null;
    } else if (typical > 0.0195 && !held && this.ratio > 1 && !this.capped && this.quality !== 'max') {
      this.before = { typical, ratio: this.ratio };
      this.ratio = Math.max(1, this.ratio * 0.8);
      this.stale = true;
    } else if (riding) {
      // Half-seconds of riding below 50 frames a second, less the good ones.
      this.slow = Math.max(0, this.slow + (typical > 0.0195 && !held ? 1 : -1));
    }
  }

  /** Fewer pixels were not enough: this phone wants simpler graphics. */
  get struggling() {
    return this.slow >= 6;
  }
}

/** As three.js makes it, but with next to no room for the colours, which nobody looks at. */
function shadowMap(size) {
  const map = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.format = THREE.DepthFormat;
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  map.depthTexture = depth;
  return map;
}

function paintSky(world) {
  const { sky } = world;
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...air, high: { value: rgb(sky.high) }, mid: { value: rgb(sky.mid) }, sun: { value: rgb(sky.sun) }, bands: { value: rgb(sky.bands) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader: `${AIR}uniform vec3 high,mid,sun,bands;varying vec3 d;void main(){
      vec3 n=normalize(d);float h=n.y;vec3 a=airAt(n);
      vec3 c=mix(a,mid,smoothstep(.0,.3,h));c=mix(c,high,smoothstep(.22,.85,h));
      float s=dot(n,uSun),r=acos(clamp(s,-1.,1.));
      c+=uNear*.16*exp(-r*2.6);
      ${sky.stars ? `vec3 g=n*150.,id=floor(g);float st=step(.986,hash1(id.xy+id.z*7.3))*smoothstep(.32,.04,length(fract(g)-.5))*smoothstep(.12,.45,h);c+=st*${sky.stars.toFixed(2)}*(.5+.5*sin(uTime*2.+id.x));` : ''}
      // Long thin banks of cloud.
      vec2 q=vec2(atan(n.x,-n.z)*2.2+uTime*.002,h*11.);float b=fbm2(q*vec2(1.,1.)+vec2(3.,9.));
      float cl=smoothstep(.52,.6,b)*smoothstep(.02,.09,h)*smoothstep(.6,.2,h);c=mix(c,mix(a,bands,.6),cl*.5);
      ${sky.sunSize ? `float e=fwidth(r);c=mix(c,sun,smoothstep(${sky.sunSize.toFixed(4)}+e,${sky.sunSize.toFixed(4)},r));` : ''}
      // Looking down: a slow sea of mist.
      vec2 m=cameraPosition.xz+n.xz/max(.04,-h)*3200.;float heap=fbm2(m/2600.+vec2(uTime*.012,0.));float fine=fbm2(m/700.+heap*2.);
      vec3 low=uMist*(.9+.2*heap+.08*fine);low=mix(low,uNear,.35*smoothstep(.5,.75,heap));
      c=mix(c,mix(a,low,smoothstep(.02,-.3,h)),smoothstep(.0,-.12,h)*uFloor.w);
      gl_FragColor=vec4(c+(hash1(gl_FragCoord.xy)-.5)/255.,1.);}`,
  });
}
