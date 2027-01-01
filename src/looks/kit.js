// The drawing kit for the new looks: one shared air (haze, mist and sun), a
// painted material, ramps swept from a course's shapes, and a mesh collector.
import * as THREE from 'three';
import { handOff, listOf, setRanges, stepsOf } from './lod.js';
import { still } from './scenery.js';
import { mergeGeometries } from './merge.js';

export const v = (x, y, z) => new THREE.Vector3(x, y, z);
/** While `with` is set, all scenery that is made takes its colours from it: '#rrggbb' in, '#rrggbb' out. */
export const dye = { with: null };
/** A colour as the screen shows it. */
export const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt((dye.with?.(hex) ?? hex).slice(i, i + 2), 16) / 255));
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function dice(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const hash = (a, b) => {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [f, g] = [x - i, y - j];
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g);
}
export function fbm(x, y, n = 4) {
  let [s, a] = [0, 0.5];
  for (let i = 0; i < n; i++) {
    s += a * noise(x, y);
    [x, y] = [x * 1.6 - y * 1.2 + 13.7, x * 1.2 + y * 1.6 + 7.1];
    a *= 0.5;
  }
  return s;
}

/** What every material reads. One set for the whole scene. */
export const air = {
  uSun: { value: v(0, 1, 0) },
  uNear: { value: v(1, 1, 1) }, // haze towards the sun
  uFar: { value: v(1, 1, 1) }, // and away from it
  uMist: { value: v(1, 1, 1) },
  uDens: { value: 0.00004 },
  uFloor: { value: new THREE.Vector4(0, 0, 1500, 1) }, // mist height here, far away, how thick its edge is, and how much of it there is
  uTime: { value: 0 },
  uBeat: { value: 0 },
  uCount: { value: 0 }, // beats gone by, for what keeps to them exactly
  uRush: { value: 0 }, // 0 to 1 with speed
  uLine: { value: 0 }, // 1 where a line is painted along the ramps, to aim for
};

export const AIR = `
uniform vec3 uSun,uNear,uFar,uMist;uniform float uDens,uTime,uBeat,uCount,uRush,uLine;uniform vec4 uFloor;
vec3 airAt(vec3 d){float s=max(0.,dot(d,uSun));return mix(uFar,uNear,.85*pow(s,5.)+.15*s);}
vec3 inAir(vec3 c,vec3 w){
  vec3 d=w-cameraPosition;float l=length(d);d/=l;
  float f=1.-exp(-pow(l*uDens,1.25));
  float at=mix(uFloor.x,uFloor.y,smoothstep(0.,42000.,l));
  float m=smoothstep(at+uFloor.z*(1.+l*.00006),at,w.y)*uFloor.w;
  vec3 a=airAt(d);
  return mix(mix(c,mix(uMist,a,f),m),a,f);
}
float hash1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+17.;a*=.5;}return s;}
`;

/** Puts a lit three.js material into the shared air. body changes diffuseColor; glow adds light after shading. */
export function dress(material, { vertex = '', head = '', move = '', body = '', glow = '', normal = '', rough = '', uniforms = {}, key = '' } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWN;uniform float uTime;\n${vertex}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
        vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        #else
        vW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*normal);
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWN;${AIR}\n${head}`)
      .replace('#include <color_fragment>', `vec3 light=vec3(0.);${body}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <opaque_fragment>', `outgoingLight+=light;${glow}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=inAir(gl_FragColor.rgb,vW);');
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/**
 * The painted material: a colour per vertex, no textures. tint.a is what kind of
 * surface it is: 0 plain, 0.5 lit windows, 1 shining by itself.
 */
export function painted({ rim = 0, windows = ['#ffd9a0', '#9fd8ff'], key = 'painted', ...rest } = {}) {
  return dress(new THREE.MeshLambertMaterial(rest), {
    key: `${key}${rim}`,
    vertex: 'attribute vec4 tint;varying vec4 vT;',
    move: 'vT=tint;',
    head: 'varying vec4 vT;uniform vec3 uWarm,uCool;',
    uniforms: { uWarm: { value: new THREE.Color(windows[0]) }, uCool: { value: new THREE.Color(windows[1]) } },
    body: `
      vec3 c=pow(vT.rgb,vec3(2.2));
      float shine=step(.9,vT.a);
      if(vT.a>.3&&vT.a<.8&&abs(vWN.y)<.5){
        // A wall of windows, some of them lit, fading to an average far away.
        vec2 q=vec2(dot(vW.xz,normalize(vec2(-vWN.z,vWN.x)+1e-4)),vW.y)/vec2(95.,150.);
        vec2 id=floor(q),f=fract(q);float px=max(fwidth(q.x),fwidth(q.y));
        float r=hash1(id+floor(vW.xz/2600.)*17.),blk=hash1(floor(id/vec2(5.,3.))+3.);
        float on=step(.62,r*.65+blk*.45);if(px>.95)on=0.;
        vec2 e=smoothstep(vec2(.16,.2),vec2(.16,.2)+px,f)*smoothstep(vec2(.84,.78),vec2(.84,.78)-px,f);
        float lit=mix(e.x*e.y*on,.17,smoothstep(.25,.9,px));
        float far=smoothstep(.25,.9,px);
        light+=lit*mix(uWarm,uCool,mix(step(.72,blk),.28,far))*mix(.55+.7*hash1(id+9.),.45,far);
      }
      light+=c*shine*1.15;
      diffuseColor.rgb=c*(1.-shine);`,
    glow: rim ? `float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=pow(airAt(normalize(vW-cameraPosition)),vec3(2.2))*edge*${rim.toFixed(2)};` : '',
  });
}

/** Collects coloured geometry and turns it into meshes by region, so far-off regions can be skipped. */
export class Soup {
  constructor(size = 7000) {
    this.size = size;
    this.cells = new Map();
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
  }

  /** colour: '#rrggbb', or (x, y, z, nx, ny, nz) => '#rrggbb' in the geometry's own space. */
  add(geo, at, { turn = 0, scale = 1, colour = '#ffffff', kind = 0, tip = null } = {}) {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const q = tip ? new THREE.Quaternion().setFromEuler(new THREE.Euler(tip[0], turn, tip[1], 'YXZ')) : new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn);
    this.m.compose(at.isVector3 ? at : v(...at), q, v(...s));
    this.nm.getNormalMatrix(this.m);
    const id = `${Math.round(this.m.elements[12] / this.size)} ${Math.round(this.m.elements[14] / this.size)}`;
    if (!this.cells.has(id)) this.cells.set(id, []);
    this.cells.get(id).push({ geo, m: this.m.clone(), nm: this.nm.clone(), colour, kind, s });
  }

  build(material, group) {
    const solid = material?.solid; // some take only the shape
    for (const all of this.cells.values()) {
      // Leaves have holes. What has none is drawn by itself, which is much less work for a phone.
      const some = solid ? all.filter(({ kind }) => kind >= 0.35 && kind <= 0.5) : [];
      const parts = !solid ? [[all, material]] : [[some.length ? all.filter((x) => !some.includes(x)) : all, solid], [some, material]].filter(([l]) => l.length);
      const made = parts.map(([list, m]) => this.one(list, m, group));
      const places = made.map(({ geometry }) => geometry.attributes.position);
      // Both get simpler at the same distance, as if they were one.
      if (made.length > 1) {
        const box = new THREE.Box3();
        for (const p of places) box.union(new THREE.Box3().setFromBufferAttribute(p));
        const ball = new THREE.Sphere(box.getCenter(v(0, 0, 0)), 0);
        const at = v(0, 0, 0);
        for (const p of places) for (let i = 0; i < p.count; i++) ball.radius = Math.max(ball.radius, at.fromBufferAttribute(p, i).distanceTo(ball.center));
        for (const { geometry } of made) geometry.boundingSphere = ball.clone();
      }
    }
    this.cells.clear();
  }

  one(list, material, group) {
    const verts = list.reduce((s, { geo }) => s + geo.attributes.position.count, 0);
    // What goes about in one piece is always seen whole; the rest gets simpler with distance.
    const steps = list.map(({ geo, s }) => (this.size < 1e8 ? stepsOf(geo, s) : [geo.index ? geo.index.array : Uint32Array.from({ length: geo.attributes.position.count }, (_, i) => i)]));
    const ranges = [];
    let faces = 0;
    for (let k = 0; k < steps[0].length; k++) {
      if (k && steps.every((l) => l[k] === l[k - 1])) {
        ranges.push(ranges[k - 1]); // nothing changes here
        continue;
      }
      const count = steps.reduce((sum, l) => sum + l[k].length, 0);
      ranges.push([faces, count]);
      faces += count;
    }
    const [p, n, t, idx] = [new Float32Array(verts * 3), new Int8Array(verts * 4), new Uint8Array(verts * 4), listOf(faces, verts)];
    const [a, b] = [v(0, 0, 0), v(0, 0, 0)];
    const seen = new Map();
    const bytes = (hex) => seen.get(hex) ?? (seen.set(hex, rgb(hex).toArray().map((x) => Math.round(x * 255))), seen.get(hex));
    let o = 0;
    const firsts = [];
    for (const { geo, m, nm, colour, kind } of list) {
      const { position, normal } = geo.attributes;
      for (let i = 0; i < position.count; i++) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(normal, i);
        const c = bytes(typeof colour === 'function' ? colour(a.x, a.y, a.z, b.x, b.y, b.z) : colour);
        t.set([...c, Math.round(kind * 255)], (o + i) * 4);
        a.applyMatrix4(m).toArray(p, (o + i) * 3);
        b.applyMatrix3(nm).normalize();
        n.set([b.x * 127, b.y * 127, b.z * 127, 0], (o + i) * 4);
      }
      firsts.push(o);
      o += position.count;
    }
    let k = 0;
    for (let step = 0; step < ranges.length; step++) if (ranges[step] !== ranges[step - 1]) steps.forEach((l, item) => {
      for (const i of l[step]) idx[k++] = firsts[item] + i;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(p, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    out.setAttribute('tint', new THREE.BufferAttribute(t, 4, true));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    // Shapes in one piece are small, and others are made from them.
    if (this.size < 1e8) [...Object.values(out.attributes), out.index].forEach(handOff);
    const mesh = new THREE.Mesh(out, material);
    if (ranges.length > 1) setRanges(mesh, ranges);
    if (this.size < 1e8) still(mesh);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
}

// --- Ramps -----------------------------------------------------------------

/** Joins a course's stretches into whole ramps. */
export function runsOf(map) {
  const runs = [];
  const open = new Map();
  for (const s of map.shapes) {
    if (s.hop) {
      if (s.first) open.set('hop', { hop: true, mover: s.mover, list: [] });
      open.get('hop').list.push(s);
      if (s.last) runs.push(open.get('hop'));
      continue;
    }
    const id = `${s.piece} ${s.lane}`;
    const boost = map.pieces[s.piece].boost;
    if (!open.has(id)) {
      const piece = map.pieces[s.piece];
      const lane = piece.lanes?.findIndex((l) => l + (piece.off ?? 0) === s.lane);
      const run = { list: [], mover: s.mover, boost: s.boost ?? (!!boost && (piece.slim === undefined || lane === piece.slim)), tint: s.tint, type: piece.type };
      open.set(id, run);
      runs.push(run);
    }
    open.get(id).list.push(s);
  }
  return runs;
}

/**
 * One ramp as a mesh. What can be ridden is exactly what the physics has; the
 * keel under it is for looks. uv.x runs along it, uv.y up each face. part: 0
 * the faces, 1 their edges, 2 the keel.
 */
export function rampGeometry(run, { keel = 0.34, lip = 46 } = {}) {
  const rows = run.list.map((s) => s.a).concat([run.list.at(-1).b]).map((r) => r.map((p) => v(...p)));
  const out = { p: [], n: [], uv: [], part: [], i: [] };
  const roof = rows[0].length === 3 && !run.hop;
  let far = 0;
  const along = rows.map((r, i) => (i ? (far += r[1].distanceTo(rows[i - 1][1])) : 0));
  const down = v(0, -1, 0);
  const sections = rows.map((r, i) => {
    const near = rows[Math.min(i + 1, rows.length - 1)][1].clone().sub(rows[Math.max(i - 1, 0)][1]).normalize();
    const taper = run.hop ? 1 : 0.35 + 0.65 * smooth(0, 700, Math.min(along[i], far - along[i]) + 60);
    const list = []; // each: from, to, part, v0, v1
    if (roof) {
      const [l, top, rr] = r;
      const face = top.y - l.y;
      const low = lip;
      const mid = l.clone().lerp(rr, 0.5).addScaledVector(down, face * keel * taper + low);
      const [l2, r2] = [l, rr].map((q) => q.clone().addScaledVector(down, low));
      const [l3, r3] = [l2, r2].map((q) => q.clone().lerp(mid, 0.12).addScaledVector(down, 0));
      list.push([l, top, 0, 0, 1], [top, rr, 0, 1, 0], [rr, r2, 1, 0, 1], [r2, r3, 1, 0, 1], [r3, mid, 2, 0, 1], [mid, l3, 2, 1, 0], [l3, l2, 1, 1, 0], [l2, l, 1, 1, 0]);
    } else if (run.hop) {
      const [l, rr] = [r[0], r[1]];
      const low = 40;
      const [l2, r2] = [l, rr].map((q) => q.clone().addScaledVector(down, low));
      const c = l.clone().lerp(rr, 0.5);
      const [l3, r3] = [l2, r2].map((q) => q.clone().lerp(c, 0.45).addScaledVector(down, 150));
      list.push([l, rr, 0, 0, 1], [rr, r2, 1, 0, 1], [r2, r3, 2, 0, 1], [r3, l3, 2, 1, 1], [l3, l2, 2, 1, 0], [l2, l, 1, 1, 0]);
    } else {
      const [foot, top, back] = r;
      const face = top.y - foot.y;
      const outw = back.clone().sub(top).setY(0).normalize();
      const f2 = foot.clone().addScaledVector(down, lip);
      const b1 = top.clone().addScaledVector(outw, 40);
      const b2 = b1.clone().addScaledVector(down, lip);
      const mid = foot.clone().lerp(top, 0.62).addScaledVector(outw, face * 0.3 * taper).addScaledVector(down, face * 0.34 * taper + lip);
      list.push([foot, top, 0, 0, 1], [top, b1, 1, 0, 1], [b1, b2, 1, 0, 1], [b2, mid, 2, 0, 1], [mid, f2, 2, 1, 0], [f2, foot, 1, 1, 0]);
    }
    return { list, near };
  });
  const centre = (s) => s.list.reduce((c, [a]) => c.addScaledVector(a, 1 / s.list.length), v(0, 0, 0));
  const count = sections[0].list.length;
  for (let e = 0; e < count; e++) {
    const base = out.p.length / 3;
    let flip = false;
    sections.forEach((s, i) => {
      const [a, b, part, v0, v1] = s.list[e];
      const n = b.clone().sub(a).cross(s.near).normalize();
      if (i === 0) flip = n.dot(a.clone().add(b).multiplyScalar(0.5).sub(centre(s))) < 0;
      if (flip) n.negate();
      for (const [q, h] of [[a, v0], [b, v1]]) {
        out.p.push(...q);
        out.n.push(...n);
        out.uv.push(along[i], h);
        out.part.push(part);
      }
      if (i) {
        const k = base + i * 2;
        if (flip) out.i.push(k - 2, k, k - 1, k - 1, k, k + 1);
        else out.i.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    });
  }
  for (const [s, way] of [[sections[0], -1], [sections.at(-1), 1]]) {
    const base = out.p.length / 3;
    const c = centre(s);
    const n = s.near.clone().multiplyScalar(way);
    const ring = s.list.map(([a]) => a);
    for (const q of [c, ...ring]) {
      out.p.push(...q);
      out.n.push(...n);
      out.uv.push(0, 0.5);
      out.part.push(2);
    }
    ring.forEach((q, i) => {
      const j = (i + 1) % ring.length;
      const turn = q.clone().sub(c).cross(ring[j].clone().sub(c)).dot(n);
      out.i.push(base, base + 1 + (turn > 0 ? i : j), base + 1 + (turn > 0 ? j : i));
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute('part', new THREE.Float32BufferAttribute(out.part.map((p) => p + (run.boost ? 10 : 0) + (run.hop ? 20 : 0)), 1));
  g.setIndex(out.i);
  return g;
}

/** Shared by every kind of ramp: which part a pixel is in, and crisp lines by distance. */
export const RAMP_HEAD = `
varying vec2 vR;varying float vP;
float lineAt(float x,float w){float p=fwidth(x);return (1.-smoothstep(w,w+p,abs(x)))*clamp(w*2.5/p,0.,1.);}
`;

/** look: { face, face2, edge, keel, seam, boost, hop, hop2, glow } */
export function paintedRamps(look, seams = 512, over = {}) {
  const c = (x) => ({ value: new THREE.Color(x) });
  const u = { kF: c(look.face), kF2: c(look.face2), kE: c(look.edge), kK: c(look.keel), kS: c(look.seam), kB: c(look.boost), kH: c(look.hop), kH2: c(look.hop2), kG: { value: look.glow ?? 0 }, kSeam: { value: look.seamAmount ?? 0.35 } };
  return dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: `ramp${look.self ?? 0}${over.key ?? ''}`,
    vertex: 'attribute float part;varying vec2 vR;varying float vP;',
    move: 'vR=uv;vP=part;',
    head: `${RAMP_HEAD}uniform vec3 kF,kF2,kE,kK,kS,kB,kH,kH2;uniform float kG,kSeam;${over.head ?? ''}`,
    uniforms: { ...u, ...over.uniforms },
    body: `
      float hop=step(15.,vP),q=vP-20.*hop,boost=step(5.,q);q-=10.*boost;
      vec3 c;
      if(q>1.5)c=kK;
      else if(q>.5){c=kE;light+=kE*kG*(.55+.75*uBeat);}
      else if(hop>.5){
        c=mix(kH,kH2,step(.5,fract(vR.x/340.)));
        float e=max(1.-smoothstep(.07,.07+fwidth(vR.y),vR.y),smoothstep(.93-fwidth(vR.y),.93,vR.y));c=mix(c,kE,e);light+=kE*kG*e*.8;
      }else{
        c=mix(kF,kF2,smoothstep(0.,1.,vR.y));
        // Panels, each with a tone of its own, laid like bricks.
        float row=floor(vR.y*3.),px=vR.x/${seams.toFixed(1)}+.5*mod(row,2.),tone=hash1(vec2(floor(px),row+1.));
        c*=mix(.93+.14*tone,1.,smoothstep(.12,.5,fwidth(px)));
        c=mix(c,kS,kSeam*lineAt((fract(px+.5)-.5)*${seams.toFixed(1)},4.));
        c=mix(c,kS,kSeam*.7*lineAt((fract(vR.y*3.+.5)-.5)*300.,2.5));
        float rail=max(1.-smoothstep(.022,.022+fwidth(vR.y),vR.y),smoothstep(.978-fwidth(vR.y),.978,vR.y));
        if(boost>.5){
          float w=fract((vR.x-uTime*900.)/420.-abs(vR.y-.5)*.9);float p=fwidth((vR.x)/420.)+.01;
          float ch=smoothstep(0.,p,w)*smoothstep(.42+p,.42,w)*smoothstep(.06,.12,vR.y)*smoothstep(.94,.88,vR.y);
          ch=mix(ch,.42,smoothstep(.3,.8,p));c=mix(c,kB,ch*.85);light+=kB*ch*(.25+kG*.5);
        }
        rail=max(rail,uLine*(1.-smoothstep(.016,.016+fwidth(vR.y),abs(vR.y-.5)))*step(fract(vR.x/480.),.72));
        c=mix(c,kE,rail);light+=kE*kG*rail*(.55+.75*uBeat);
      }
      ${over.body ?? ''}
      light+=c*${(look.self ?? 0).toFixed(2)};diffuseColor.rgb=c;`,
  });
}

/** Every ramp of a course, the still ones merged by where they are. Returns the ones that move. */
export function layRamps(map, material, group, shape, hue) {
  const near = new Map();
  const movers = new Map();
  for (const run of runsOf(map)) {
    const g = rampGeometry(run, shape);
    // A colour for each part of the map, in the worlds that have one.
    if (hue) g.setAttribute('hue', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tinted(hue(run.list[0].piece ?? 0), run.tint).toArray()).flat(), 3));
    if (run.mover) {
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = mesh.receiveShadow = true;
      movers.set(run.mover, [...(movers.get(run.mover) ?? []), mesh]);
      group.add(mesh);
      continue;
    }
    const [x, , z] = run.list[0].a[0];
    const id = `${Math.round(x / 14000)} ${Math.round(z / 14000)}`;
    near.set(id, [...(near.get(id) ?? []), g]);
  }
  for (const list of near.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(still(mesh));
  }
  return [...movers].flatMap(([mover, meshes]) => meshes.map((mesh) => ({ mover, mesh })));
}

// --- Where things are --------------------------------------------------------

const SIGNS = { green: '#2fe06a', yellow: '#ffd83a', red: '#ff3a4a', gold: '#ffc22a' };
/** The colour of one of several ways through: one of its own, or next to that of the others. */
function tinted(hue, tint) {
  if (!tint) return hue;
  if (SIGNS[tint]) return rgb(SIGNS[tint]);
  const c = new THREE.Color(...hue.toArray());
  const { h, s, l } = c.getHSL({});
  c.setHSL((h + 0.42 * tint) % 1, Math.max(0.55, s), clamp(l, 0.45, 0.68));
  return v(c.r, c.g, c.b);
}

/** Answers about a course's path, for placing scenery that never gets in the way. */
const CELL = 4000;
export class Way {
  constructor(map) {
    this.path = map.path;
    this.length = map.path.at(-1).at;
    this.low = Math.min(...map.path.map((s) => s.p[1]));
    // Where ramps stand side by side a course needs more room than elsewhere.
    this.wide = map.pieces.map((p) => Math.max(0, Math.abs(p.twin ?? 0) - 400, ...(p.routes ?? []).flatMap((r) => r.legs.map((l) => Math.max(...[0, 1].map((t) => Math.abs(typeof l.off === 'function' ? l.off(t) : l.off))) + l.face * 0.78 - 500))));
    this.widest = Math.max(...this.wide);
    this.size = this.length / 45000; // scenery is planned for a course this long
    // Points by where they are, so that long courses stay quick to ask about.
    this.cells = new Map();
    for (const s of map.path) {
      const id = `${Math.floor(s.p[0] / CELL)} ${Math.floor(s.p[2] / CELL)}`;
      if (!this.cells.has(id)) this.cells.set(id, []);
      this.cells.get(id).push(s);
    }
  }

  /** Points of the path in the squares that a circle touches. */
  around(x, z, reach) {
    const out = [];
    for (let i = Math.floor((x - reach) / CELL); i <= (x + reach) / CELL; i++) {
      for (let j = Math.floor((z - reach) / CELL); j <= (z + reach) / CELL; j++) {
        const list = this.cells.get(`${i} ${j}`);
        if (list) for (const s of list) out.push(s);
      }
    }
    return out;
  }

  /** A place for something huge ahead of the start or the end: as near to where it was wanted as leaves the course free. */
  landmark(s, ahead, right, up, radius, low, high) {
    let p;
    for (let k = 0; k < 40; k++) {
      p = s.p.clone().addScaledVector(s.ahead, ahead).addScaledVector(s.right, right + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1500).add(v(0, up, 0));
      if (this.clear(p, radius, p.y + low, p.y + high, 1500)) break;
    }
    return p;
  }

  at(d) {
    const { path } = this;
    let [i, top] = [1, path.length - 1];
    while (i < top) {
      const mid = (i + top) >> 1;
      if (path[mid].at < d) i = mid + 1;
      else top = mid;
    }
    const [a, b] = [path[i - 1], path[i]];
    const t = clamp((d - a.at) / (b.at - a.at || 1));
    const yaw = mix(a.yaw, b.yaw, t);
    return { p: v(...a.p).lerp(v(...b.p), t), yaw, right: v(Math.cos(yaw), 0, -Math.sin(yaw)), ahead: v(-Math.sin(yaw), 0, -Math.cos(yaw)) };
  }

  /** A point beside the path. */
  beside(d, right, up = 0) {
    const s = this.at(d);
    return { ...s, p: s.p.clone().addScaledVector(s.right, right).add(v(0, up, 0)) };
  }

  /** Whether something round, from low to high, stays out of the riders' way. */
  clear(p, radius, low, high, room = 1150) {
    return this.around(p.x, p.z, radius + room + this.widest).every(({ p: q, piece }) => {
      const d = Math.hypot(p.x - q[0], p.z - q[2]);
      return d > radius + room + (this.wide[piece] ?? 0) || q[1] - 1300 > high || q[1] + 1900 < low;
    });
  }

  /** The nearest stretch, seen from above: how far, and how high the path is there. */
  near(x, z) {
    let [best, y] = [Infinity, 0];
    const close = this.around(x, z, 6000);
    for (const { p } of close.length ? close : this.path) {
      const d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (d < best) [best, y] = [d, p[1]];
    }
    return { d: Math.sqrt(best), y };
  }
}
