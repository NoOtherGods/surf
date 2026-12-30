import * as THREE from 'three';
import { add, dot, cross, normalize, rightOf, EYE } from './physics.js';
import { Hands } from './hands.js';
import { Effects } from './effects.js';
import { SEA_Y } from './map.js';
import { Route, routeFor } from './route.js';
import { AutoPitch } from './camera.js';
import { Markers, landingFor } from './markers.js';
import { gloveUp } from './looks/hand.js';

const HAZE = '#f9a878';
const SKY = { low: '#f9a878', mid: '#f06b66', high: '#3b6b85', glow: '#ffdb99', sun: '#fff2cc', at: [-0.16, 0.13, -1] };
/** A colour as the screen shows it, for shaders that write straight to it. */
const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
const PAINT = [
  ['#fff3e2', '#e8354a'],
  ['#fff3e2', '#0c8c94'],
  ['#fff3e2', '#f2a31b'],
  ['#fff3e2', '#7b2d6b'],
  ['#fff3e2', '#e8354a'],
];

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** One 512-unit length of ramp face, bottom to top. */
const rampTexture = ([base, paint]) =>
  canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    // Riding line through the middle, a solid foot and a thin lip.
    g.fillStyle = paint;
    g.fillRect(0, h * 0.44, w, h * 0.12);
    g.fillRect(0, h * 0.86, w, h * 0.14);
    g.fillRect(0, 0, w, h * 0.03);
    // Seams give the eye something to measure speed against.
    g.fillStyle = 'rgba(58,18,48,.55)';
    g.fillRect(0, 0, 10, h);
    g.fillStyle = 'rgba(58,18,48,.18)';
    for (let i = 1; i < 4; i++) g.fillRect((w * i) / 4, 0, 5, h);
    for (let i = 1; i < 6; i++) g.fillRect(0, (h * i) / 6, w, 3);
  });

const deckTexture = (paint) =>
  canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#fff3e2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = paint;
    g.fillRect(0, 0, w / 2, h / 2);
    g.fillRect(w / 2, h / 2, w / 2, h / 2);
  });

/** One geometry from many, so scenery costs one draw call. */
function merge(parts) {
  const flat = parts.map((g) => g.toNonIndexed());
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    out.setAttribute(name, new THREE.Float32BufferAttribute(flat.flatMap((g) => [...g.attributes[name].array]), size));
  }
  return out;
}

/** Flat-shaded mesh from a brush. uv(faceNormal, vertex) gives texture space. */
function brushMesh(brush, materialFor) {
  const group = new THREE.Group();
  const centre = brush.verts.reduce((s, v) => add(s, v, 1 / brush.verts.length), [0, 0, 0]);
  for (const f of brush.faces) {
    const v = f.map((i) => brush.verts[i]);
    let n = normalize(cross(add(v[1], v[0], -1), add(v[2], v[0], -1)));
    if (dot(n, add(v[0], centre, -1)) < 0) {
      n = n.map((c) => -c);
      v.reverse();
    }
    const { material, uv } = materialFor(n);
    const pos = [];
    const uvs = [];
    for (let i = 1; i < v.length - 1; i++) {
      for (const p of [v[0], v[i], v[i + 1]]) {
        pos.push(...p);
        uvs.push(...(uv ? uv(p) : [0, 0]));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, material));
  }
  return group;
}

export class View {
  constructor(canvas, map) {
    this.map = map;
    this.canvas = canvas;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.window = [];
    this.capped = false;
    this.fps = 0;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HAZE, 3000, 24000);
    this.camera = new THREE.PerspectiveCamera(80, 1, 4, 70000);
    this.camera.rotation.order = 'YXZ';
    this.autoPitch = new AutoPitch();
    this.roll = 0;
    this.fovKick = 0;

    this.scene.add(new THREE.HemisphereLight('#fff1dc', '#9c4a6b', 2.1));
    const sun = new THREE.DirectionalLight('#ffe2b0', 1.7);
    sun.position.set(-0.5, 0.7, -0.6);
    this.scene.add(sun);

    this.addSky();
    this.movers = [];
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.addCourse();
    this.marks = new Markers(this.scene, '#3a1230');
    this.marks.route = new Route(...routeFor(map.id));
    this.setLook();
    this.hands = new Hands(this.calm);
    this.effects = new Effects(this.calm);
    this.scene.add(this.effects.lines);
    this.renderer.autoClear = false;
    new ResizeObserver(() => (this.stale = true)).observe(canvas);
    this.resize();
    this.warmUp();
  }

  /** Puts the detailed gloves on, once they are here. */
  async ready() {
    await gloveUp(this.hands);
    this.lightHands();
    this.renderer.compile(this.hands.scene, this.hands.camera);
  }

  /** The hands catch the light of the sky they are under. */
  lightHands() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const dome = new THREE.Scene();
    dome.add(this.sky.clone());
    this.light?.dispose();
    this.light = pmrem.fromScene(dome, 0.02, 10, 60000);
    this.hands.scene.environment = this.light.texture;
    this.hands.scene.environmentIntensity = 0.7;
    pmrem.dispose();
  }

  /** Compile shaders and upload textures now, not mid-run. */
  warmUp() {
    this.scene.traverse((o) => o.material?.map && this.renderer.initTexture(o.material.map));
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.hands.scene, this.hands.camera);
  }

  addSky() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(40000, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: Object.fromEntries(['low', 'mid', 'high', 'glow', 'sun', 'at'].map((k) => [k, { value: new THREE.Vector3() }])),
        vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
        fragmentShader: `uniform vec3 low,mid,high,glow,sun,at;varying vec3 d;void main(){
          vec3 n=normalize(d);float h=n.y;
          vec3 c=mix(low,mid,smoothstep(.02,.30,h));
          c=mix(c,high,smoothstep(.26,.85,h));
          float s=dot(n,at);
          c=mix(c,glow,.55*pow(max(s,0.),24.));
          c=mix(c,sun,smoothstep(.9925,.9932,s));
          gl_FragColor=vec4(c,1.);}`,
      }),
    );
    // Near things draw first so hidden sky and sea pixels are never shaded.
    sky.renderOrder = 3;
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);

    const waves = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#0d7780';
      g.fillRect(0, 0, w, h);
      g.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = i % 4 ? '#12909a' : '#ffc79a';
        g.lineWidth = i % 4 ? 5 : 2;
        const x = (i * 97) % 200;
        const y = 8 + ((i * 53) % 240);
        g.beginPath();
        g.moveTo(x + 8, y);
        g.quadraticCurveTo(x + 26, y - 7, x + 46, y);
        g.stroke();
      }
    });
    waves.repeat.set(90, 90);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(100000, 100000), new THREE.MeshBasicMaterial({ map: waves }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, SEA_Y, -12000);
    sea.renderOrder = 2;
    this.sea = sea;
    this.rocks = new THREE.Group();
    this.scene.add(sea, this.rocks);

    // Sea stacks either side of the course, for parallax.
    const rock = new THREE.MeshLambertMaterial({ color: '#8d3f5c', flatShading: true });
    const grass = new THREE.MeshLambertMaterial({ color: '#2f7f63', flatShading: true });
    const rocks = [];
    const caps = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const r = 500 + ((i * 379) % 900);
      const h = 1500 + ((i * 733) % 3600);
      const x = side * (4200 + ((i * 1511) % 6500)) + (i > 13 ? 1800 : 0);
      const z = 2500 - i * 1150;
      rocks.push(new THREE.CylinderGeometry(r * 0.72, r * 1.15, h, 9).rotateY(i).translate(x, SEA_Y + h / 2, z));
      caps.push(new THREE.CylinderGeometry(r * 0.6, r * 0.8, 140, 9).rotateY(i).translate(x, SEA_Y + h + 60, z));
    }
    for (const [parts, material] of [[rocks, rock], [caps, grass]]) {
      const mesh = new THREE.Mesh(merge(parts), material);
      mesh.renderOrder = 1;
      this.rocks.add(mesh);
    }
  }

  addCourse() {
    if (this.map.meshes) {
      this.addMeshes();
      return;
    }
    const shade = new THREE.MeshLambertMaterial({ color: '#6b2850' });
    for (const brush of this.map.brushes) {
      if (brush.kind === 'ramp') {
        const ramp = this.map.ramps[brush.index];
        const face = new THREE.MeshLambertMaterial({ map: rampTexture(PAINT[brush.index % PAINT.length]) });
        const slope = ramp.bottomStart;
        const height = Math.max(...brush.verts.map((v) => v[1])) - slope;
        this.world.add(
          brushMesh(brush, (n) =>
            n[1] > 0.3 && n[1] < 0.9
              ? {
                  material: face,
                  uv: (p) => {
                    const d = ramp.along(p);
                    return [d / 512, (p[1] - (slope + ramp.axisDir[1] * d)) / height];
                  },
                }
              : { material: shade },
          ),
        );
      } else {
        const deck = new THREE.MeshLambertMaterial({ map: deckTexture(brush.kind === 'start' ? '#e8354a' : '#0c8c94') });
        this.world.add(
          brushMesh(brush, (n) =>
            n[1] > 0.9 ? { material: deck, uv: (p) => [p[0] / 160, p[2] / 160] } : { material: shade },
          ),
        );
      }
    }
    // Finish gate.
    const { centre, yaw } = this.map.finish;
    const gate = new THREE.Mesh(
      new THREE.TorusGeometry(620, 46, 12, 48),
      new THREE.MeshLambertMaterial({ color: '#e8354a' }),
    );
    gate.position.set(centre[0], centre[1] + 180, centre[2]);
    gate.rotation.y = yaw;
    this.world.add(gate);
  }

  /** A converted map: baked light and flat colour, with panel lines for speed. */
  addMeshes() {
    const material = (extra = {}) =>
      new THREE.ShaderMaterial({
        uniforms: { haze: { value: this.map.sky ? rgb(this.map.sky.low) : new THREE.Color(HAZE) }, lift: { value: new THREE.Vector3(...(this.map.ramp ?? [0.36, 0.24, 0.13])) } },
        vertexShader: `attribute vec3 tint;varying vec3 c;varying vec3 p;varying vec3 n;varying float far;
          void main(){c=tint;p=position;n=normal;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform vec3 haze;uniform vec3 lift;varying vec3 c;varying vec3 p;varying vec3 n;varying float far;
          float lines(vec2 q,float size){vec2 w=fwidth(q)*1.2+1.5;vec2 g=abs(fract(q/size-.5)-.5)*size;
            vec2 l=(1.-smoothstep(w*.5,w*1.5,g))*clamp(size*.12/w,0.,1.);return max(l.x,l.y);}
          void main(){vec3 a=abs(n);
            vec2 q=a.y>a.x&&a.y>a.z?p.xz:a.x>a.z?vec2(p.z,p.y):vec2(p.x,p.y);
            // Lift the slopes that can be surfed out of the walls around them.
            float slope=step(.25,n.y)*step(n.y,.7);
            vec3 k=mix(c,c*.7+lift,slope)*(1.-.45*lines(q,256.));
            k=mix(k,haze,smoothstep(3000.,20000.,far)*.8);
            gl_FragColor=vec4(k,OPACITY);}`.replace('OPACITY', extra.transparent ? '.28' : '1.'),
        ...extra,
      });
    const solid = material();
    const clear = material({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // Black tiles with an edge that shines, and light spilling from it.
    const neon = new THREE.ShaderMaterial({
      vertexShader: `attribute vec3 tint;attribute vec2 tile;varying vec3 c,n,e;varying vec2 q;varying float far;
        void main(){c=tint;q=tile;n=normal;e=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 c,n,e;varying vec2 q;varying float far;
        void main(){vec2 g=.5-abs(fract(q)-.5),w=fwidth(q);
          vec2 l=(1.-smoothstep(vec2(.0176),vec2(.0176)+max(w*1.3,vec2(.0005)),g));
          // Too far off to tell the tiles apart, only their share of light is left.
          l=mix(l,vec2(.06),smoothstep(.25,.9,w));
          float line=1.-(1.-l.x)*(1.-l.y);float near=min(g.x,g.y);
          float spill=exp(-near*26.)*.30+.035;float edge=pow(1.-abs(dot(normalize(e),normalize(n))),3.);
          vec3 k=c*(line+spill*(1.-line)+edge*.10)+vec3(line*.10);
          if(c.r+c.g+c.b<.01)k=.55+.45*cos(6.2832*(q.y+vec3(0.,.33,.67))); // black stands for a rainbow
          gl_FragColor=vec4(k*(1.-.6*smoothstep(5000.,22000.,far)),1.);}`,
    });
    const place = (list, group) => {
      for (const m of list) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
        geo.setAttribute('tint', new THREE.BufferAttribute(m.colour, 3, true));
        geo.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3, true));
        if (m.tile) geo.setAttribute('tile', new THREE.BufferAttribute(m.tile, 2));
        geo.setIndex(new THREE.BufferAttribute(m.index, 1));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, m.tile ? neon : m.kind ? clear : solid);
        mesh.renderOrder = m.kind && !m.tile ? 4 : 0;
        group.add(mesh);
      }
    };
    place(this.map.meshes, this.world);
    this.movers = (this.map.movers ?? []).map((mover) => {
      const group = new THREE.Group();
      place(mover.meshes, group);
      this.world.add(group);
      return { mover, group };
    });
  }

  /** Sky, sea and haze for the course. */
  setLook() {
    const { sky, sea, meshes } = this.map;
    const look = { ...SKY, ...sky };
    const u = this.sky.material.uniforms;
    for (const k of ['low', 'mid', 'high', 'glow', 'sun']) u[k].value.copy(rgb(look[k]));
    u.at.value.set(...look.at).normalize();
    this.scene.fog.color.set(look.low);
    this.rocks.visible = !meshes;
    this.sea.visible = !meshes || sea != null;
    this.sea.position.set(0, sea ?? SEA_Y, -12000);
  }

  /** Takes the course down, to make room for another view. */
  leave() {
    this.world.traverse((o) => o.geometry?.dispose());
    this.world.clear();
    this.movers = [];
  }

  setMap(map) {
    this.leave();
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.stale = true;
    this.window = [];
    this.map = map;
    this.marks.route = new Route(...routeFor(map.id));
    this.setLook();
    this.addCourse();
    if (this.light) this.lightHands();
    this.warmUp();
  }

  resize() {
    this.stale = false;
    this.width = this.canvas.clientWidth || 1;
    this.height = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.hands.resize(this.camera.aspect);
  }

  render(game, pos, yaw, ghostPos, dt) {
    // A new size wipes the canvas, so it may only change right before drawing.
    this.adapt(this.real || dt);
    if (this.stale) this.resize();
    const speed = game.speed;
    const flying = game.state === 'running' && !game.rampNormal;
    const ticks = game.state === 'ready' ? 0 : game.ticks - 1 + (game.part ?? 1); // as far as pos is between two ticks
    const land = flying ? landingFor(this.map, pos, game.vel, ticks) : null;
    for (const { mover, group } of this.movers) group.position.set(...mover.shift(ticks));
    this.effects.update(game, pos, dt);

    const pitch = this.autoPitch.update({ state: game.state, pos, vel: game.vel, land, flying, hopping: game.hopping }, dt);
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    this.roll += ((this.calm ? 0 : game.rampNormal ? Math.sign(dot(rightOf(yaw), game.rampNormal)) * 0.03 : 0) - this.roll) * ease(2.5);
    this.fovKick += ((this.calm ? 0 : Math.min(12, speed / 160)) - this.fovKick) * ease(3);

    // Aim for a wide horizontal view, within what a tall phone can show.
    const aspect = this.camera.aspect;
    const vertical = (2 * Math.atan(Math.tan((92 * Math.PI) / 360) / aspect) * 180) / Math.PI;
    this.camera.fov = Math.max(55, Math.min(88, vertical)) + this.fovKick;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(pos[0], pos[1] + EYE, pos[2]);
    this.camera.rotation.set(pitch, yaw, this.roll);
    this.sky.position.copy(this.camera.position);
    if (this.map.sea != null) {
      // The sea follows along, a whole number of waves at a time.
      const tile = 100000 / 90;
      this.sea.position.x = Math.round(pos[0] / tile) * tile;
      this.sea.position.z = Math.round(pos[2] / tile) * tile;
    }

    this.marks.update(pos, land, ghostPos, !!this.showGuide);

    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.showHands && game.state !== 'finished') {
      this.hands.update(game, yaw, dt);
      this.renderer.clearDepth(); // hands never poke into the world
      this.renderer.render(this.hands.scene, this.hands.camera);
    }
  }

  /** Trade sharpness for frame rate, but only while that actually helps. */
  adapt(dt) {
    this.window.push(dt);
    if (this.window.length < 30) return;
    const typical = this.window.sort((a, b) => a - b)[15];
    this.window = [];
    this.fps = Math.round(1 / typical);
    if (this.before) {
      // Fewer pixels, same speed: the phone is capping frames (low power mode).
      if (typical > this.before.typical * 0.9) {
        this.capped = true;
        this.ratio = this.before.ratio;
        this.resize();
      }
      this.before = null;
    } else if (typical > 0.0195 && this.ratio > 0.75 && !this.capped) {
      this.before = { typical, ratio: this.ratio };
      this.ratio = Math.max(0.75, this.ratio * 0.75);
      this.resize();
    }
  }
}
