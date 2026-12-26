import * as THREE from 'three';
import { add, dot, cross, normalize, trace, GRAVITY } from './physics.js';

const EYE = 64;
const SEA_Y = -3900;
const HAZE = '#f9a878';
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
  t.anisotropy = 8;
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
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HAZE, 3000, 24000);
    this.camera = new THREE.PerspectiveCamera(80, 1, 4, 70000);
    this.camera.rotation.order = 'YXZ';
    this.pitch = -0.1;
    this.roll = 0;
    this.fovKick = 0;
    this.slow = 0;

    this.scene.add(new THREE.HemisphereLight('#fff1dc', '#9c4a6b', 2.1));
    const sun = new THREE.DirectionalLight('#ffe2b0', 1.7);
    sun.position.set(-0.5, 0.7, -0.6);
    this.scene.add(sun);

    this.addSky();
    this.addCourse();
    this.addMarkers();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  addSky() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(40000, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d;void main(){
          vec3 n=normalize(d);float h=n.y;
          vec3 c=mix(vec3(.976,.66,.47),vec3(.94,.42,.40),smoothstep(.02,.30,h));
          c=mix(c,vec3(.23,.42,.52),smoothstep(.26,.85,h));
          float s=dot(n,normalize(vec3(-.16,.13,-1.)));
          c=mix(c,vec3(1.,.86,.60),.55*pow(max(s,0.),24.));
          c=mix(c,vec3(1.,.95,.80),smoothstep(.9925,.9932,s));
          gl_FragColor=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = -1;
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
    this.scene.add(sea);

    // Sea stacks either side of the course, for parallax.
    const rock = new THREE.MeshLambertMaterial({ color: '#8d3f5c', flatShading: true });
    const grass = new THREE.MeshLambertMaterial({ color: '#2f7f63', flatShading: true });
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const r = 500 + ((i * 379) % 900);
      const h = 1500 + ((i * 733) % 3600);
      const x = side * (4200 + ((i * 1511) % 6500)) + (i > 13 ? 1800 : 0);
      const z = 2500 - i * 1150;
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 1.15, h, 9, 3), rock);
      stack.position.set(x, SEA_Y + h / 2, z);
      stack.rotation.y = i;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.8, 140, 9), grass);
      cap.position.set(x, SEA_Y + h + 60, z);
      cap.rotation.y = i;
      this.scene.add(stack, cap);
    }
  }

  addCourse() {
    const shade = new THREE.MeshLambertMaterial({ color: '#6b2850' });
    for (const brush of this.map.brushes) {
      if (brush.kind === 'ramp') {
        const ramp = this.map.ramps[brush.index];
        const face = new THREE.MeshLambertMaterial({ map: rampTexture(PAINT[brush.index % PAINT.length]) });
        const slope = ramp.bottomStart;
        const height = Math.max(...brush.verts.map((v) => v[1])) - slope;
        this.scene.add(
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
        this.scene.add(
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
    this.scene.add(gate);
  }

  addMarkers() {
    this.ghost = new THREE.Mesh(
      new THREE.CapsuleGeometry(16, 40, 4, 12),
      new THREE.MeshBasicMaterial({ color: '#fff3e2', transparent: true, opacity: 0.65 }),
    );
    this.ghost.visible = false;
    this.landing = new THREE.Mesh(
      new THREE.RingGeometry(26, 36, 32),
      new THREE.MeshBasicMaterial({ color: '#3a1230', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }),
    );
    this.landing.visible = false;
    this.scene.add(this.ghost, this.landing);
  }

  resize() {
    this.width = this.canvas.clientWidth || 1;
    this.height = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
  }

  /** Where the player lands if they fly straight, or null. */
  predict(pos, vel) {
    let p = pos;
    let v = vel;
    const dt = 0.08;
    for (let i = 0; i < 20; i++) {
      const next = [p[0] + v[0] * dt, p[1] + v[1] * dt - (GRAVITY * dt * dt) / 2, p[2] + v[2] * dt];
      const hit = trace(this.map.brushes, p, next);
      if (hit.startSolid) return null;
      if (hit.normal) return { point: add(p, add(next, p, -1), hit.fraction), normal: hit.normal };
      p = next;
      v = [v[0], v[1] - GRAVITY * dt, v[2]];
    }
    return null;
  }

  render(game, pos, yaw, ghostPos, dt) {
    const speed = game.speed;
    const flying = game.state === 'running' && !game.rampNormal;
    const land = flying ? this.predict(pos, game.vel) : null;

    let pitch = -0.1;
    if (game.state === 'ready') pitch = -0.2;
    else if (land) {
      pitch = Math.atan2(land.point[1] - pos[1] - EYE, Math.hypot(land.point[0] - pos[0], land.point[2] - pos[2])) * 0.7;
    } else if (speed > 50) pitch = Math.atan2(game.vel[1], speed) * 0.6 - 0.06;
    pitch = Math.max(-0.55, Math.min(0.1, pitch));
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    this.pitch += (pitch - this.pitch) * ease(5);
    this.roll += ((this.calm ? 0 : -game.key * (game.rampNormal ? 0.05 : 0.02)) - this.roll) * ease(7);
    this.fovKick += ((this.calm ? 0 : Math.min(12, speed / 160)) - this.fovKick) * ease(3);

    // Aim for a wide horizontal view, within what a tall phone can show.
    const aspect = this.camera.aspect;
    const vertical = (2 * Math.atan(Math.tan((92 * Math.PI) / 360) / aspect) * 180) / Math.PI;
    this.camera.fov = Math.max(55, Math.min(88, vertical)) + this.fovKick;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(pos[0], pos[1] + EYE, pos[2]);
    this.camera.rotation.set(this.pitch, yaw, this.roll);
    this.sky.position.copy(this.camera.position);

    this.landing.visible = !!land && Math.hypot(...add(land.point, pos, -1)) > 120;
    if (this.landing.visible) {
      const n = new THREE.Vector3(...land.normal);
      this.landing.position.set(...land.point).addScaledVector(n, -14);
      this.landing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    }
    this.ghost.visible = !!ghostPos && Math.hypot(...add(ghostPos, pos, -1)) > 90;
    if (ghostPos) this.ghost.position.set(ghostPos[0], ghostPos[1] + 36, ghostPos[2]);

    this.renderer.render(this.scene, this.camera);

    // Trade sharpness for frame rate on slower phones.
    this.slow = dt > 0.022 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.4);
      this.slow = 0;
      this.resize();
    }
  }
}
