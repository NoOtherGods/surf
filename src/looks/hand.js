// A real hand shape on the game's own hand skeleton, in a techwear glove with
// Counter-Strike's woven back, leather palm and stitched knuckles.
import * as THREE from 'three';
import { gloveCode, live, patternOf } from '../alive.js';
import { coarse } from './lod.js';

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return .5*n3(p)+.25*n3(p*2.03+17.)+.125*n3(p*4.1+31.);}`;

let data;
const load = async () => {
  const r = await fetch(new URL('./hand.bin', import.meta.url));
  if (!r.ok) throw new Error(`no gloves (${r.status})`);
  return read(await r.arrayBuffer());
};
/** The shape of the hand, as scripts/bake-hand.mjs packed it. */
export function read(b) {
  const size = new DataView(b).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, size)));
  const start = 4 + size;
  const get = (name, Kind) => new Kind(b, start + head.parts[name][0], head.parts[name][1]);
  const g = new THREE.BufferGeometry();
  const set = (name, array, n, scale) => g.setAttribute(name, new THREE.BufferAttribute(scale ? Float32Array.from(array, (x) => x / scale) : array, n, !scale && name !== 'skinIndex'));
  set('position', get('stretch', Int16Array), 3, 1e5);
  set('rest', get('rest', Int16Array), 3, 2e5);
  set('nail', get('nail', Int16Array), 3, 3000);
  set('normal', Float32Array.from(get('normal', Int8Array), (x) => x / 127), 3, 1);
  set('skinIndex', get('bones', Uint8Array), 4);
  set('skinWeight', get('weights', Uint8Array), 4);
  g.setIndex(new THREE.BufferAttribute(get('index', Uint16Array), 1));
  // How much each point faces the back of the hand, evened out over its
  // neighbours: the real skin is wrinkled, and a seam must not follow that.
  const [n, index] = [g.attributes.normal, g.index.array];
  const same = new Map();
  const first = Int32Array.from({ length: n.count }, (_, i) => {
    const q = g.attributes.rest;
    const id = `${q.getX(i)},${q.getY(i)},${q.getZ(i)}`;
    if (!same.has(id)) same.set(id, i);
    return same.get(id);
  });
  let face = Float32Array.from({ length: n.count }, (_, i) => n.getX(i));
  for (let k = 0; k < 140; k++) {
    const sum = new Float32Array(n.count);
    const count = new Float32Array(n.count);
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [first[index[t]], first[index[t + 1]], first[index[t + 2]]];
      const all = face[a] + face[b] + face[c];
      for (const i of [a, b, c]) {
        sum[i] += all;
        count[i] += 3;
      }
    }
    face = face.map((_, i) => sum[first[i]] / (count[first[i]] || 1));
  }
  set('face', face, 1, 1);
  const mirrored = g.clone();
  mirrored.setIndex(new THREE.BufferAttribute(index.slice().reverse(), 1));
  // The knuckles and joints, in the coordinates of the hand laid flat, in cm.
  return { g, mirrored, inverses: head.inverses.map((m) => new THREE.Matrix4().fromArray(m)) };
}

function joints(inverses) {
  const list = [];
  for (const d of [0, 1, 2, 3]) for (const k of [0, 1, 2]) list.push([2 + d * 3 + k]);
  list.push([15], [16]);
  return list.map(([i]) => new THREE.Vector3().applyMatrix4(inverses[i].clone().invert()).multiplyScalar(100));
}

const PLAIN = { piping: '#c9ced6', thread: '#e6dfcf', cuff: '#15171b' };

// The knife's light on the glove, and the glove's own moving skin, go on last.
function enliven(s, look, stir) {
  const code = gloveCode(stir);
  Object.assign(s.uniforms, live, { uSeed: look.seed, uCast: look.cast, uCastAt: look.castAt, gCloth: look.g1, gTrim: look.g2 });
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${code.common}`).replace('#include <opaque_fragment>', `${code.light}\n#include <opaque_fragment>`);
}

function gloveMaterial(inverses) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.7 });
  const col = (x) => ({ value: new THREE.Color(x) });
  m.look = { J: { value: joints(inverses) }, g1: col('#30353e'), g2: col('#d8352f'), g3: col(PLAIN.piping), g4: col(PLAIN.thread) };
  m.extra = { ...m.look, seed: { value: patternOf(0) }, cast: col('#000000'), castAt: { value: new THREE.Vector3(0, 0, -40) } };
  m.stir = null;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.look);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 rest,nail;attribute float face;varying float vF;varying vec3 vR,vRN;uniform vec3 J[14];
        float bump(vec3 p,vec3 c,float r){return smoothstep(r,r*.55,length((p-c)*vec3(.6,1.,1.05)));}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vR=rest*100.;vRN=normal;vF=face;float back=smoothstep(.15,.6,face);float lift=.12;
        for(int i=0;i<4;i++)lift+=.3*back*bump(vR,J[i*3]+vec3(.8,.35,0.),1.2);
        for(int i=0;i<12;i++){vec3 q=vR-J[i];if(i-(i/3)*3<2)lift+=.10*back*smoothstep(-2.4,-2.1,q.y)*smoothstep(-.75,-1.,q.y)*smoothstep(.95,.75,abs(q.z));}
        lift+=.10*back*smoothstep(-1.5,-1.2,vR.y)*smoothstep(3.1,2.8,vR.y)*smoothstep(2.6,2.3,abs(vR.z-1.6)+.18*max(0.,vR.y));
        lift+=.2*smoothstep(3.85,4.05,vR.y);
        `)
      // Outward after the bones have placed it, where a unit is a centimetre.
      .replace('#include <project_vertex>', 'transformed+=normalize(objectNormal)*lift;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vF;varying vec3 vR,vRN;uniform vec3 J[14],g1,g2,g3,g4;${NOISE}
        float line(float d,float w){float f=max(fwidth(d),.012);return 1.-smoothstep(w,w+f,abs(d));}
        float pad(vec3 p,int i){return length((p-J[i*3]-vec3(.8,.35,0.))*vec3(.6,1.,1.05));}
        float hgt(vec3 p,float f){vec2 k=vec2(p.y,p.z)*7.;float knit=.02*sin(k.x*3.14)*sin(k.y*3.14+k.x);
          float leather=.007*n3(p*11.)+.014*n3(p*3.);return mix(knit,leather,step(f,.2));}`)
      .replace('#include <color_fragment>', `
        float back=smoothstep(.1,.35,vF);float RO=.92,ME=0.;vec3 GL=vec3(0.);
        float skin=1.-smoothstep(.17,.2,vF); // leather round the palm and the sides
        float px=fwidth(vR.y)*7.;
        vec3 col=mix(g1*(.86+.28*sin((vR.y+vR.z)*22.)*(1.-smoothstep(.3,1.2,px))*.5+.1*fb(vR*2.)),vec3(.016,.0155,.018)*(.8+.4*n3(vR*2.6)+.2*n3(vR*11.)),skin);RO=mix(RO,.62,skin);
        // the palm side: a second, softer panel along the fingers and the palm, folded at the joints
        float inner=1.-smoothstep(-.44,-.41,vF);col=mix(col,vec3(.030,.029,.034)*(.8+.5*fb(vR*5.)),inner);RO=mix(RO,.82,inner);
        for(int i=0;i<14;i++){vec3 q=vR-J[i];if(length(q.xz)<1.3)col*=1.-.4*inner*line(q.y+.1*sin(q.z*3.),.05);}
        // a tape seam down between the knit and the leather, with stitches
        col*=1.-.6*line(vF-.185,.025)-.35*line(vF+.425,.02);
        float run=vR.y+vR.z*.6;col=mix(col,g4*.8,.8*line(vF-.05,.016)*step(.4,fract(run*2.8)));
        // finger shells
        float sh=0.;for(int i=0;i<12;i++){if(i-(i/3)*3>1)continue;vec3 q=vR-J[i];
          sh=max(sh,smoothstep(-2.3,-2.26,q.y)*smoothstep(-.86,-.9,q.y)*smoothstep(.84,.8,abs(q.z)));}
        // the shell on the back of the hand, narrower towards the wrist
        float wide=2.45-.18*max(0.,vR.y)-abs(vR.z-1.6);
        float plate=smoothstep(-1.42,-1.38,vR.y)*smoothstep(3.,2.96,vR.y)*smoothstep(0.,.04,wide);
        sh*=back;plate*=back;
        // fingers: ribbed leather with a stripe of colour across
        float gx=0.;for(int i=0;i<12;i++){if(i-(i/3)*3>1)continue;vec3 q=vR-J[i];if(q.y>-2.3&&q.y<-.86&&abs(q.z)<.84)gx=q.y;}
        float rib=.5+.5*sin(gx*15.7);vec3 lea=vec3(.030,.029,.033)*(.7+.6*rib)*(.8+.4*fb(vR*4.));
        lea=mix(lea,g2*(.75+.35*fb(vR*4.)),step(-1.28,gx)*step(gx,-1.02));
        col=mix(col,lea,sh);RO=mix(RO,.5,sh);
        // the back of the hand: a leather panel cut in two on the slant, piped and stitched all round
        float cutAt=vR.y-.75-(vR.z-1.6)*.62;vec3 pan=mix(vec3(.040,.039,.044),g2*.92,smoothstep(-.02,.02,cutAt))*(.78+.42*fb(vR*3.));
        pan=mix(pan,g3*.9,line(cutAt,.075));pan=mix(pan,g3*.9,line(cutAt+.34,.03));
        float rim=min(min(wide,vR.y+1.4),2.98-vR.y);pan*=1.-.6*(1.-smoothstep(.0,.07,rim));
        pan=mix(pan,g4,.9*line(rim-.17,.02)*step(.4,fract((vR.y+vR.z*.7)*2.7)));
        col=mix(col,pan,plate);RO=mix(RO,.48,plate);sh=max(sh,plate)*.6;
        // stitched knuckle pads
        float pd=9.;for(int i=0;i<4;i++)pd=min(pd,pad(vR,i));
        float on=smoothstep(1.02,.98,pd)*back;col=mix(col,g2*(.82+.3*fb(vR*3.)),on);RO=mix(RO,.46,on);col*=1.-.55*line(pd-1.03,.04)*back;
        for(int i=0;i<4;i++){float a=atan(vR.y-J[i*3].y-.35,vR.z-J[i*3].z);col=mix(col,g4,.9*back*line(pad(vR,i)-.86,.02)*step(.4,fract(a*4.2)));}
        // the strap
        float st=smoothstep(3.9,3.95,vR.y);col=mix(col,g1*.55,st);RO=mix(RO,.8,st);float tab=st*back*smoothstep(1.75,1.7,abs(vR.z-1.4))*smoothstep(6.5,6.45,vR.y);
        col=mix(col,g2,tab);col=mix(col,g4,tab*line(max(abs(vR.z-1.4)-1.5,abs(vR.y-5.2)-1.05),.02)*step(.4,fract((vR.z+vR.y)*2.4)));col*=1.-.55*line(vR.y-3.92,.05);
        diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(RO,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=ME;')
      .replace('#include <normal_fragment_maps>', `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float h0=hgt(vR,vF);
        float hx=hgt(vR+dFdx(vR),vF+dFdx(vF))-h0,hy=hgt(vR+dFdy(vR),vF+dFdy(vF))-h0;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);
        normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*1.4*(1.-sh)*(1.-smoothstep(.5,1.5,px)));}`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=GL;\n#include <opaque_fragment>');
    if (!s.bare) enliven(s, m.extra, m.stir);
  };
  m.customProgramCacheKey = () => `techcs${m.stir}`;
  return m;
}

// The pattern of the glove takes thousands of steps to work out for a pixel. So
// it is painted once, on pictures of the hand laid flat, seen from the back and
// from the palm, and then only looked up. x and y of both: where the hand lies.
const FLAT = { y: [-13.3, 8], z: [-8, 7], size: [1024, 1536] };
const LAID = `vec2 laid(vec3 p){return vec2((p.z-(${FLAT.z[0].toFixed(1)}))/${(FLAT.z[1] - FLAT.z[0]).toFixed(1)},(p.y-(${FLAT.y[0].toFixed(1)}))/${(FLAT.y[1] - FLAT.y[0]).toFixed(1)});}`;

function paintGlove(renderer, glove, shape, pictures) {
  const source = { bare: true, uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
  glove.onBeforeCompile(source);
  const pattern = source.fragmentShader;
  const cut = pattern.lastIndexOf('float back=smoothstep(.1,.35,vF)');
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...glove.look, way: { value: 1 } },
    vertexShader: `attribute vec3 rest;attribute float face;uniform float way;varying float vF;varying vec3 vR,vRN;${LAID}
      void main(){vR=rest*100.;vRN=normal;vF=face;gl_Position=vec4(laid(vR)*2.-1.,.5-way*vR.x*.03,1.);}`,
    fragmentShader: `${pattern.slice(0, cut)}\nvoid main(){vec4 diffuseColor=vec4(1.);${pattern.slice(cut)}
      float grain=(hgt(vR+vec3(0.,.03,.03),vF)-hgt(vR-vec3(0.,.03,.03),vF))*(1.-sh);gl_FragColor=vec4(sqrt(clamp(diffuseColor.rgb*(1.+3.*grain),0.,1.)),RO);}`,
  });
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(shape.g, m);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const [target, tone, colour, alpha] = [renderer.getRenderTarget(), renderer.toneMapping, renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(glove.look.g1.value, 0.7);
  const camera = new THREE.Camera();
  pictures.forEach((p, i) => {
    m.uniforms.way.value = i ? -1 : 1;
    renderer.setRenderTarget(p);
    renderer.clear();
    renderer.render(scene, camera);
  });
  renderer.setRenderTarget(target);
  renderer.toneMapping = tone;
  renderer.setClearColor(colour, alpha);
  m.dispose();
}

/** The same glove from the pictures. */
function flatGlove(glove, pictures) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => {
    glove.onBeforeCompile(s);
    Object.assign(s.uniforms, { over: { value: pictures[0].texture }, under: { value: pictures[1].texture } });
    s.fragmentShader = THREE.ShaderLib.standard.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vF;varying vec3 vR;uniform sampler2D over,under;${LAID}`)
      .replace('#include <color_fragment>', 'vec2 at=laid(vR);vec4 paint=mix(texture2D(under,at),texture2D(over,at),smoothstep(-.06,.06,vF));diffuseColor.rgb=paint.rgb*paint.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(paint.a,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=0.;');
    enliven(s, glove.extra, glove.stir);
  };
  m.customProgramCacheKey = () => `flatglove${glove.stir}`;
  return m;
}

/** The hand with fewer triangles: corners closer than so many centimetres become one. */
function fewer(shape, mirrored, cm) {
  const { g } = shape;
  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', g.attributes.rest);
  flat.setAttribute('normal', g.attributes.normal);
  flat.setIndex(g.index);
  const index = Uint16Array.from(coarse(flat, [cm / 100, cm / 100, cm / 100], true));
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  out.setIndex(new THREE.BufferAttribute(mirrored ? index.reverse() : index, 1));
  return out;
}

function sleeveMaterial(plain = false, look = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.7, side: THREE.DoubleSide });
  const col = (x) => ({ value: new THREE.Color(x) });
  m.look = look ?? { c1: col('#23262d'), c2: col(PLAIN.cuff), c3: col('#d8352f') };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.look);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vR;uniform vec3 c1,c2,c3;${NOISE}
        float hgt(vec3 p){float a=atan(p.z,p.x);float cuff=smoothstep(-14.4,-14.1,p.y);float rib=sin(a*40.)*.05;
          return mix(.5*fb(vec3(p.x*.35,p.y*.5+.5*n3(p*.4),p.z*.35)),rib,cuff)+.1*smoothstep(-14.5,-14.2,p.y);}`)
      .replace('#include <color_fragment>', `float cuff=smoothstep(-14.4,-14.3,vR.y);float a=atan(vR.z,vR.x);
        vec3 k=mix(c1,c2,cuff)*(.8+.35*fb(vR*1.3))*mix(1.,.75+.25*sin(a*40.),cuff*.8);
        k=mix(k,c3,(1.-smoothstep(.12,.14,abs(vR.y+15.6))));diffuseColor.rgb=k*(1.-.5*smoothstep(.16,.0,abs(vR.y+14.4)));`)
      .replace('#include <normal_fragment_maps>', plain ? '#include <normal_fragment_maps>' : `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float h0=hgt(vR);
        float hx=hgt(vR+dFdx(vR))-h0,hy=hgt(vR+dFdy(vR))-h0;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2));}`);
  };
  m.customProgramCacheKey = () => `techsleeve${plain}`;
  return m;
}

/** Swaps the hands of a Hands object for these, in whatever colours it wears. */
export async function gloveUp(hands) {
  data ??= await load();
  putOn(hands, data);
}

/** The same without waiting: false if they are not here yet. */
export function putOn(hands, shape = data) {
  if (!shape) return false;
  const glove = gloveMaterial(shape.inverses);
  const sleeve = sleeveMaterial();
  const plain = sleeveMaterial(true, sleeve.look);
  hands.scene.updateMatrixWorld(true);
  hands.gloves = [hands.fingers, hands.spread].map(({ mesh }) => {
    mesh.visible = false;
    // A mirrored hand turns its triangles inside out: that one gets them reversed.
    const own = new THREE.SkinnedMesh(mesh.skeleton.bones[1].matrixWorld.determinant() < 0 ? shape.mirrored : shape.g, glove);
    own.frustumCulled = false;
    own.bindMode = THREE.DetachedBindMode;
    own.bind(new THREE.Skeleton(mesh.skeleton.bones, shape.inverses), new THREE.Matrix4());
    // The bones place it by themselves, wherever this hangs.
    hands.scene.add(own);
    return own;
  });
  const sleeves = [];
  hands.scene.traverse((o) => {
    if (o.isMesh && o.geometry === hands.shapes[1]) sleeves.push(o);
  });
  sleeves.forEach((o) => (o.material = sleeve));
  let pictures = null;
  let flat = null;
  let stale = true;
  let was = null;
  const whole = hands.gloves.map((o) => o.geometry);
  /** Call before drawing. simple: the glove from pictures; cm: how fine its shape is, 0 for all of it. */
  hands.ready = (renderer, simple, cm = 0) => {
    if (simple && stale) {
      pictures ??= [0, 1].map(() => new THREE.WebGLRenderTarget(...FLAT.size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, depthBuffer: true }));
      flat ??= flatGlove(glove, pictures);
      paintGlove(renderer, glove, shape, pictures);
      stale = false;
    }
    if (was === `${simple} ${cm}`) return;
    was = `${simple} ${cm}`;
    hands.gloves.forEach((o, i) => {
      if (o.geometry !== whole[i]) o.geometry.dispose();
      o.material = simple ? flat : glove;
      o.geometry = cm ? fewer(shape, whole[i] === shape.mirrored, cm) : whole[i];
    });
    sleeves.forEach((o) => (o.material = simple ? plain : sleeve));
  };
  hands.dress = (look) => {
    stale = true;
    if (glove.stir !== (look.stir ?? null)) {
      glove.stir = look.stir ?? null;
      glove.needsUpdate = true;
      if (flat) flat.needsUpdate = true;
    }
    glove.extra.seed.value.copy(patternOf(look.weave, look.stir === 'hard' ? 'hardened' : null));
    glove.look.g1.value.set(look.glove);
    glove.look.g2.value.set(look.trim);
    sleeve.look.c1.value.set(look.sleeve);
    sleeve.look.c2.value.set(look.sleeve).multiplyScalar(0.45);
    sleeve.look.c3.value.set(look.trim);
  };
  hands.cast = glove.extra; // where the light of the knife falls from
  hands.dress(hands.dressed);
  return true;
}
