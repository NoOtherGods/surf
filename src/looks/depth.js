// Depth: ranges on the horizon that slide past one another, and things that
// stand right beside the course, so that every view has a near, a middle and a far.
import * as THREE from 'three';
import { AIR, air, dice, dress, mix, rgb, v } from './kit.js';
import { inCells } from './scenery.js';

const PROFILE = {
  peaks: (k) => `float a=0.,s=.55;vec2 q=p*${k};for(int i=0;i<5;i++){float r=1.-abs(2.*vnoise(q)-1.);a+=s*r*r;q=q*2.1+9.;s*=.48;}return a;`,
  hills: (k) => `return fbm2(p*${k})*1.05;`,
  mesa: (k) => `float n=fbm2(p*${k});return .16+.30*smoothstep(.40,.45,n)+.34*smoothstep(.52,.56,n)+.05*fbm2(p*${k}*9.);`,
  clouds: (k) => `float a=0.;vec2 q=p*${k};for(int i=0;i<3;i++){vec2 c=floor(q);float m=0.;for(int j=-1;j<2;j++)for(int l=-1;l<2;l++){vec2 o=c+vec2(float(j),float(l));float h=hash1(o);m=max(m,(.45+.55*h)*sqrt(max(0.,1.-pow(length(q-o-.5)/(.62+.5*h),2.))));}a=max(a,m*(1.-.2*float(i)));q=q*1.9+5.;}return .15+.8*a;`,
  city: () => `float g=atan(p.y,p.x)*57.2957795;float h=0.;for(int i=0;i<2;i++){float n=i==0?1.:3.;float c=floor(g*n);float b=hash1(vec2(c,3.+n));h=max(h,step(.12,fract(g*n))*(.18+.8*b*b*(.55+.75*vnoise(vec2(g*.13,2.)))));}return h;`,
};

/**
 * Ranges that go all the way round, nearest first. Each: { far, high, up, kind,
 * size, colour, haze, lights }. They stand at real places a long way beyond the
 * course, so the near ones pass in front of the far ones as you ride.
 */
export function horizon(way, layers) {
  const xs = way.path.map((s) => s.p[0]);
  const zs = way.path.map((s) => s.p[2]);
  const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const around = Math.hypot(Math.max(...xs) - c[0], Math.max(...zs) - c[1]);
  const list = layers.map((l, i) => ({ up: 0, size: 1, haze: 0.5, lights: 0, kind: 'peaks', ...l, i }));
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: { ...air, uAt: { value: new THREE.Vector2(...c) }, ...Object.fromEntries(list.map((l) => [`k${l.i}`, { value: rgb(l.colour) }])) },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;gl_Position.z*=.999999;}',
    fragmentShader: `${AIR}uniform vec2 uAt;uniform vec3 ${list.map((l) => `k${l.i}`).join()};varying vec3 d;
      ${list.map((l) => `float h${l.i}(vec2 p){${PROFILE[l.kind](l.size.toFixed(3))}}`).join('\n')}
      vec4 layer(vec4 c,vec3 k,float h,float h2,float y,float base,float high,float haze,float lights,float soft,float arc,vec2 p,vec3 a){
        float top=base+h*high,e=fwidth(y)*1.2;float in1=smoothstep(top+e,top-e,y);if(in1<.004)return c;
        float rel=clamp((y-base)/high,0.,1.);float lit=clamp(.5+(h-h2)*7.,0.,1.);
        // Relief: puffs in a cloud, ribs that run down a mountain.
        vec2 z=vec2(arc,y/high);
        if(soft>.5){vec2 q=z*vec2(9.,5.);float n=fbm2(q),n2=fbm2(q+vec2(sign(uSun.x)*.22,.30));lit=clamp(.55+(n-n2)*2.4+.45*(y-top)/high,0.,1.);}
        else if(lights<=0.){float drop=(top-y)/high;vec2 q=vec2(z.x*13.+(vnoise(vec2(z.x*4.,drop*5.))-.5)*2.2,drop*3.2);float n=vnoise(q)+.5*vnoise(q*2.3),n2=vnoise(q+vec2(.3,-.1))+.5*vnoise(q*2.3+vec2(.6,-.2));lit=clamp(.5+(n-n2)*1.1+(h-h2)*2.,0.,1.);}
        vec3 s=mix(k*.80,mix(k*1.12,uNear,.18),lit*smoothstep(0.,.35,rel));
        if(lights>0.){vec2 q=vec2(atan(p.y,p.x)*4200.,y/420.);float r=hash1(floor(q));vec2 f=abs(fract(q)-.5);float px=fwidth(q.y);s+=uNear*lights*step(.80,r)*mix(step(f.x,.25)*step(f.y,.3),.25,smoothstep(.3,.9,px))*step(rel,.85);}
        s=mix(s,a,haze);s=mix(mix(uMist,a,haze),s,smoothstep(0.,.32,rel));
        return vec4(mix(c.rgb,s,in1),max(c.a,in1*smoothstep(-.02,.10,(y-base)/high+.04)));}
      void main(){vec3 n=normalize(d);float l=length(n.xz);vec2 g=n.xz/l;float el=n.y/l;vec3 a=airAt(n);vec4 c=vec4(a,0.);
        vec2 o=cameraPosition.xz-uAt;float b=dot(o,g),q=dot(o,o);vec2 sn=normalize(uSun.xz+1e-4);
        ${list.map((l) => l).reverse().map((l) => {
    const R = (around + l.far).toFixed(1);
    return `{float t=-b+sqrt(max(0.,b*b-q+${R}*${R}));vec2 p=(o+g*t);float y=el*t,base=uFloor.x-cameraPosition.y+${l.up.toFixed(1)};p/=${(l.far * 0.2).toFixed(1)};
          if(y<base+${(l.high * 1.15).toFixed(1)}){float h=h${l.i}(p);vec2 w=vec2(-g.y,g.x);float h2=h${l.i}(p+w*sign(dot(w,sn)+1e-4)*.035);c=layer(c,k${l.i},h,h2,y,base,${l.high.toFixed(1)},${l.haze.toFixed(2)},${l.lights.toFixed(2)},${l.kind === 'clouds' ? '1.' : '0.'},atan(p.y,p.x)*${(((around + l.far) / l.high) * 0.55).toFixed(2)},p,a);}}`;
  }).join('\n')}
        if(c.a<.004)discard;gl_FragColor=vec4(c.rgb+(hash1(gl_FragCoord.xy)-.5)/255.,c.a);}`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(60000, 60000, 90000, 48, 1, true), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.5;
  return mesh;
}

/** Free places close to the course, on both sides by turns. */
export function besides(way, { every, from = 1500, off = [1150, 1700], radius = 60, low = -2500, high = 1200, room = 620, seed = 4 }) {
  const r = dice(seed);
  const out = [];
  let side = r() < 0.5 ? -1 : 1;
  for (let d = from; d < way.length - 800; d += every * (0.7 + r() * 0.6), side = r() < 0.8 ? -side : side) {
    for (let k = 0; k < 5; k++) {
      const s = way.beside(d, side * (mix(off[0], off[1], r()) + k * 260));
      if (!way.clear(s.p, radius, s.p.y + low, s.p.y + high, room)) continue;
      out.push({ ...s, side, d, r: r() });
      break;
    }
  }
  return out;
}

/** Cloth on poles, all of it in the wind. spots: { p (top of the pole), yaw }. */
export function cloth(spots, colours, { wide = 620, tall = 190, tail = 0.55, glow = 0 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 2).translate(0.5, -0.5, 0);
  const m = dress(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: `cloth${tail}${glow}`,
    vertex: 'attribute vec3 dye;varying vec3 vD;varying vec2 vU;',
    move: `vD=dye;vU=uv;{vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float k=o.x*.011+o.z*.017,x=position.x,t=uTime*(5.+sin(k))+k;
      transformed.y=position.y*mix(1.,${tail.toFixed(2)},x)-x*x*.35-(1.-${tail.toFixed(2)})*.5*x;transformed.z+=(sin(t-x*7.)*.16+sin(t*.63-x*3.)*.12)*x;transformed.y+=sin(t*.8-x*5.)*.10*x;}`,
    head: 'varying vec3 vD;varying vec2 vU;',
    body: `diffuseColor.rgb=pow(vD,vec3(2.2))*(.86+.2*sin(vU.x*16.-uTime*5.));light+=diffuseColor.rgb*${glow.toFixed(2)};`,
  });
  const mesh = new THREE.InstancedMesh(g, m, spots.length);
  const dye = new Float32Array(spots.length * 3);
  spots.forEach((s, i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(s.p, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), s.turn ?? 0.6), v(s.wide ?? wide, s.tall ?? tall, wide)));
    dye.set(rgb(colours[i % colours.length]).toArray(), i * 3);
  });
  g.setAttribute('dye', new THREE.InstancedBufferAttribute(dye, 3));
  return inCells(mesh, 20000, (i) => Math.max(spots[i].wide ?? wide, spots[i].tall ?? tall));
}

/** Tall poles with streamers, close by: the nearest layer of worlds that have little else there. */
export function banners(way, soup, unit, { colours, pole = '#ffffff', every = 1500, high = 900, deep = 9000, seed = 6, kind = 0, wide, tall, glow }) {
  const spots = besides(way, { every, radius: 50, low: -deep, high: high + 200, seed });
  for (const s of spots) soup.add(unit, s.p.clone().add(v(0, -deep, 0)), { scale: [26, deep + high * mix(0.55, 1, s.r), 26], colour: pole, kind });
  return cloth(spots.map((s) => ({ p: s.p.clone().add(v(0, high * mix(0.55, 1, s.r) - 20, 0)), turn: 0.5 + s.r * 0.5 })), colours, { wide, tall, glow });
}
