// The wind made visible: streaks that blow across a flight, and rise where the air does.
import * as THREE from 'three';
import { AIR, air, dice, rgb, v } from './kit.js';

const LINES = 90; // in every windy flight

/** cool and warm: the colours of a crosswind and of rising air. */
export function streaks(map, way, { cool = '#ffffff', warm = '#ffd9a0' } = {}) {
  const r = dice(47);
  const [from, dir, look, tint] = [[], [], [], []];
  const [c1, c2] = [rgb(cool), rgb(warm)];
  map.pieces.forEach(({ wind }, k) => {
    if (!wind) return;
    const inside = map.path.filter((s) => s.piece === k);
    const start = map.path[map.path.indexOf(inside[0]) - 1].at;
    const long = inside.at(-1).at - start;
    for (let i = 0; i < LINES; i++) {
      const up = wind.up && (!wind.side || i % 2);
      const s = way.at(start + long * (0.02 + 0.96 * r()));
      const p = s.p.addScaledVector(s.right, (r() - 0.5) * (up ? 2600 : 1400)).add(v(0, up ? -500 + r() * 500 : -650 + r() ** 0.7 * 1500, 0));
      const blow = Math.sign(wind.side);
      from.push(...p);
      dir.push(...(up ? [0, 1, 0] : s.right.multiplyScalar(blow).toArray()));
      // How far it goes, how fast, when, and how long it is.
      look.push(up ? 2100 : 4200, up ? 950 + r() * 500 : 1500 + Math.abs(wind.side) * 3 + r() * 900, r() * 9, up ? 170 + r() * 260 : 420 + r() * 620);
      tint.push(...(up ? c2 : c1), up ? 1 : 0);
    }
  });
  if (!from.length) return null;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 0.5, -1, 0, 0.5, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  for (const [name, list, size] of [['from', from, 3], ['dir', dir, 3], ['look', look, 4], ['tint', tint, 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
  g.instanceCount = from.length / 3;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: air,
    vertexShader: `uniform float uTime;attribute vec3 from,dir;attribute vec4 look,tint;varying vec2 q;varying vec4 c;varying vec3 w;
      vec3 way(float t){vec3 p=from+dir*(t-(tint.a>.5?.25:.5))*look.x;float a=t*9.+look.z*7.;
        return p+(tint.a>.5?vec3(cos(a),0.,sin(a))*70.:vec3(0.,sin(a*.7)*60.,0.));}
      void main(){float t=fract(uTime*look.y/look.x+look.z);float len=look.w/look.x;q=position.xy;
        vec3 a=way(t-len*(1.-q.x)),b=way(t-len*(1.-q.x)+.01);w=a;vec3 e=cameraPosition-a;float far=length(e);
        vec3 side=normalize(cross(b-a,e));w+=side*q.y*max(tint.a>.5?4.5:3.2,far*.0011);
        c=vec4(tint.rgb,sin(3.14159*clamp(t,0.,1.))*(1.-smoothstep(9000.,16000.,far))*smoothstep(60.,420.,far)*(tint.a>.5?.75:.62));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${AIR}varying vec2 q;varying vec4 c;varying vec3 w;void main(){gl_FragColor=vec4(mix(c.rgb,inAir(c.rgb,w),.4),c.a*smoothstep(0.,.75,q.x)*(1.-smoothstep(.92,1.,q.x)*.4)*(1.-q.y*q.y));}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}
