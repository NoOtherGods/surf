// Skins that move by themselves. Each is a little shader laid over the metal of
// a knife or the panels of a glove. All share one clock, which runs faster and
// glows brighter with speed, and breathes with the bass.
import * as THREE from 'three';
import { MORE_BLADES } from './blades.js';
import { GEMS } from './gems.js';
import { HARD, PLAIN } from './plain.js';

const clamp = (x) => Math.max(0, Math.min(1, x));

/** What every moving skin shares: time: their own clock; heat: 0 slow to 1 flat out; bass: 0 to 1. */
export const live = { uT: { value: 0 }, uHeat: { value: 0 }, uBass: { value: 0 } };

/** Moves the clock on. Call once a frame. */
export function pulse(dt, speed = 0, beat = 0) {
  const heat = clamp((speed - 400) / 2200);
  live.uHeat.value += (heat - live.uHeat.value) * (1 - Math.exp(-1.6 * dt));
  live.uBass.value += (beat - live.uBass.value) * (1 - Math.exp(-(beat > live.uBass.value ? 14 : 4) * dt));
  live.uT.value = (live.uT.value + dt * (1 + 1.6 * live.uHeat.value)) % 7200;
}

/**
 * The colour each skin throws on the hand and on its own fittings, how strongly, and
 * whether a glint runs along the edge now and then.
 */
export const KINDS = {
  lava: { cast: '#ff5a1a', glow: 1 },
  gem: { cast: '#1fdc8a', glow: 0.7 },
  gold: { cast: '#ffb733', glow: 0.55, glint: true },
  fade: { cast: '#d65cff', glow: 0.6, glint: true },
  space: { cast: '#7a7dff', glow: 0.9, glint: true },
  oil: { cast: '#9a7dff', glow: 0.7 },
  circuit: { cast: '#36f0ff', glow: 0.7 },
  sakura: { cast: '#ff9cc0', glow: 0.7 },
  storm: { cast: '#7fb4ff', glow: 0.7, glint: true },
  aurora: { cast: '#4dffb0', glow: 0.7, glint: true },
  glass: { cast: '#4a4dff', glow: 0.7, glint: true },
  outrun: { cast: '#ff4fa8', glow: 0.7, glint: true },
  chrome: { cast: '#dfe8ff', glow: 0.7, glint: true },
  blue: { cast: '#3a9cff', glow: 0.7, glint: true },
  glitch: { cast: '#ff3c7a', glow: 0.7, glint: true },
  koi: { cast: '#ff9a5a', glow: 0.9, glint: true },
  ink: { cast: '#8a8f9c', glow: 0.4 },
  venom: { cast: '#9cff2a', glow: 0.8 },
  frost: { cast: '#8fdcff', glow: 0.7, glint: true },
  damask: { cast: '#cfd6e4', glow: 0.5, glint: true },
  sun: { cast: '#ff8a2a', glow: 1, glint: true },
  hole: { cast: '#ff9a4a', glow: 0.9, glint: true },
};

/** A pattern's own place in the noise, its size and its lean, from its number. hard: what is case hardened, a knife or 'hardened'. */
export function patternOf(seed = 0, hard = null) {
  const r = (k) => {
    const x = Math.sin((seed + 1) * (12.9898 + k * 37.719)) * 43758.5453;
    return x - Math.floor(x);
  };
  return new THREE.Vector4(r(1) * 40, r(2) * 40, 0.8 + r(3) * 0.55, hard && GEMS[seed] ? 1 + GEMS[seed][hard] : r(4) * 2 - 1);
}
/** Whether a pattern of a case hardened skin is a blue gem: 11 in 1000 are. */
export const isGem = (item) => !!item.hard && item.seed in GEMS;
/** Patterns are numbered from 0 to 999. */
export const PATTERNS = 1000;

const NOISE = `
uniform float uT,uHeat,uBass,uMid;uniform vec4 uSeed;
float ah(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float an(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ah(i),ah(i+vec2(1,0)),f.x),mix(ah(i+vec2(0,1)),ah(i+vec2(1,1)),f.x),f.y);}
float af(vec2 p){return an(p)*.55+an(p*2.1+7.3)*.3+an(p*4.3+3.1)*.15;}
// The slope of slow ripples on something thick and molten.
vec2 ripple(vec2 p,float t){vec2 w=p+.55*vec2(sin(p.y*1.3+t),cos(p.x*1.7-t*.8));
return vec2(cos(w.x*2.1+w.y*.9+t*1.1)+.6*cos(w.x*3.7-w.y*1.7-t*1.3),cos(w.y*1.6+w.x*.7-t*.9)+.6*sin(w.y*2.9-w.x*1.3+t*1.2));}`;

/*
 * For a blade. In hand: p, the place on it in cm, x across and y towards the
 * point; n, the normal; view, the way to the eye. SHAPE may tilt n before the
 * light is worked out. PAINT then changes body, which the light falls on, lit,
 * which shines by itself, and shine, how much of a mirror it is.
 */
const BLADES = {
  lava: {
    shape: 'float cr=af(vec2(p.x*.9+uSeed.x+.5*sin(p.y*.4+uT*.25),p.y*.42-uT*.5+uSeed.y)*uSeed.z);float melt=smoothstep(.5,.64,cr+.05*uHeat+.03*uBass);n=normalize(n+vec3((cr-.5)*.7*(1.-melt),0.,0.));',
    paint: `float hot=clamp(melt*(.02+1.05*af(vec2(p.x*1.6-uSeed.y,p.y*.7-uT*.8)))+.3*melt*uHeat,0.,1.);
      vec3 flow=mix(vec3(.5,.02,.0),vec3(1.,.17,.015),smoothstep(.1,.5,hot));flow=mix(flow,vec3(1.,.5,.07),smoothstep(.5,.85,hot));
      float brim=smoothstep(.41,.53,cr)*(1.-melt);
      body=mix(vec3(.05,.022,.02)*(.7+.9*af(p*2.3+uSeed.xy)),vec3(.5,.08,.02),melt);
      lit=flow*melt*(.8+.35*uHeat+.45*uBass)+vec3(.75,.05,.0)*brim*(.5+.4*uBass);shine=mix(.8,.25,melt);`,
  },
  gem: {
    shape: 'n=normalize(n+vec3(.1*(an(p*.7+uSeed.xy)-.5),0.,0.));',
    paint: `vec2 into=vec2(p.x*.75,p.y*.3)*uSeed.z+view.xy*1.1-n.xy*.9+uSeed.xy;
      vec2 w=vec2(af(into+vec2(0.,uT*.12)),af(into.yx*1.2-vec2(uT*.1,3.)));
      float smoke=af(into*1.1+w*2.2);float veil=1.-abs(2.*af(into*1.3+w*2.6+vec2(uT*.07,-uT*.12)+9.)-1.);
      body=mix(vec3(.0,.055,.036),vec3(.006,.29,.13),smoothstep(.34,.66,smoke));body=mix(body,vec3(.05,.7,.33),.7*smoothstep(.58,.8,smoke));
      float light=pow(smoothstep(.72,1.,veil),2.5);
      lit=vec3(.12,.95,.5)*light*(.34+.3*uHeat+.32*uBass)+vec3(.0,.1,.055)*smoke;shine=1.05;`,
  },
  gold: {
    shape: 'vec2 slope=ripple(vec2(p.x*.62,p.y*.36)*uSeed.z+uSeed.xy,uT*.85);n=normalize(n+vec3(slope,0.)*(.25+.08*uHeat));',
    paint: `float deep=.5+.25*(slope.x+slope.y)*.6;body=mix(vec3(.4,.14,.01),vec3(1.,.62,.13),smoothstep(.1,.75,deep));
      lit=vec3(1.,.55,.12)*(.05+.1*uHeat+.14*uBass)*smoothstep(.4,1.,deep);shine=1.5;`,
  },
  fade: {
    shape: '',
    paint: `float turn=dot(n.xy,vec2(.9,1.3))+dot(view.xy,vec2(1.4,1.1));
      float h=p.y*.05*uSeed.z+p.x*.07*uSeed.w+turn*.55+uT*.075+.22*af(p*vec2(.35,.16)+uSeed.xy)+uSeed.x;
      body=foil(h);float weave=.5+.5*sin((p.x+p.y)*9.+turn*14.);float weave2=.5+.5*sin((p.x-p.y)*9.-turn*14.);
      float clean=1.-smoothstep(.4,1.4,fwidth((p.x+p.y)*9.));
      lit=foil(h+.18)*(pow(weave*weave2,3.)*.55*clean+.1)*(.55+.5*uHeat+.6*uBass);shine=1.3;`,
    more: `vec3 foil(float h){h=fract(h)*5.;vec3 a=vec3(1.,.55,.1),b=vec3(1.,.12,.07),c=vec3(.75,.03,.5),d=vec3(.12,.06,1.),e=vec3(.04,.6,1.);
      vec3 k=mix(a,b,smoothstep(0.,1.,h));k=mix(k,c,smoothstep(1.,2.,h));k=mix(k,d,smoothstep(2.,3.,h));k=mix(k,e,smoothstep(3.,4.,h));return mix(k,a,smoothstep(4.,5.,h));}`,
  },
  space: {
    shape: '',
    paint: `vec2 sky=vec2(p.x,p.y)*uSeed.z*.5+uSeed.xy;vec2 far=view.xy*1.6-n.xy*.5;
      vec2 q=sky*.62+far*.35+vec2(uT*.03,-uT*.055);vec2 w=vec2(af(q+4.),af(q.yx-2.+uT*.03));
      float cloud=smoothstep(.36,.8,af(q*1.25+w*1.8));float rose=smoothstep(.42,.75,af(q*1.5-w*1.5+11.));
      body=vec3(.004,.005,.018);
      lit=(mix(vec3(.05,.09,.55),vec3(.55,.06,.6),rose)*cloud*.95+vec3(.05,.5,.6)*pow(cloud*rose,2.)*.6)*(.75+.4*uHeat+.45*uBass);
      lit+=stars(sky*2.4+far*.5+vec2(0.,-uT*.09),0.)*vec3(.8,.9,1.)+stars(sky*4.2+far*.9+vec2(0.,-uT*.17),7.)*vec3(1.,.85,.75)*.7;lit+=vec3(.1,.13,.42)*vKeen*vKeen*(.5+.5*uBass);shine=.55;`,
    more: `float stars(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5;float r=ah(i+k);vec2 at=(vec2(ah(i+k+3.7),ah(i+k+9.1))-.5)*.6;
      float d=length(f-at);float size=.04+.075*fract(r*17.);float seen=max(size,fwidth(p.y)*.7);
      return step(.52,r)*smoothstep(seen,0.,d)*(size/seen)*(1.1+.9*sin(uT*(1.+3.*fract(r*31.))+r*40.));}`,
  },
};

Object.assign(BLADES, MORE_BLADES);

const GLINT = `{float at=mod(uT*7.+uSeed.x*3.,46.)-8.;float run=exp(-pow((p.y-at)*.75,2.))+.35*exp(-pow((p.y-at+1.7)*.4,2.));
  lit+=vec3(1.,.95,.85)*run*(.12+1.1*vKeen);}`;

/** The pieces of shader for a blade: what to put before the light is worked out, and after. */
export function bladeCode(kind) {
  if (PLAIN[kind]) return { common: `${NOISE}\nvarying float vKeen;uniform vec3 uA,uB,uC;${kind === 'hard' ? HARD : ''}`, shape: 'vec2 p=vRest.xy+vec2(0.,vRest.z*.6);', paint: `{${PLAIN[kind]}}` };
  const { shape, paint, more = '' } = BLADES[kind];
  return { common: `${NOISE}\nvarying float vKeen;${more}`, shape: `vec2 p=vRest.xy+vec2(0.,vRest.z*.6);vec3 view=normalize(vViewPosition);${shape}`, paint: `{${paint}}${KINDS[kind].glint ? GLINT : ''}` };
}

/*
 * For a glove: quieter than a blade. It looks for the panels by their colour,
 * so it works the same on the full pattern and on the picture of it. cloth is
 * the colour there, out the light leaving it, vR the place on the hand in cm.
 */
const like = (c) => `smoothstep(.955,.985,dot(normalize(cloth+1e-4),normalize(${c}+1e-4)))*smoothstep(.02,.09,max(cloth.r,max(cloth.g,cloth.b)))`;
const GLOVES = {
  // Coals that breathe one after another.
  embers: `float on=${like('gTrim')};float c=af(vR.yz*vec2(.8,.9)+uSeed.xy+vec2(uT*.1,0.));float slow=.5+.5*sin(uT*1.05+an(vR.yz*.9+uSeed.yx)*9.);
    float burn=smoothstep(.34,.76,c+.16*slow);out3=mix(out3,out3*mix(.4,1.,burn)+vec3(1.,.2,.02)*burn*(.2+.2*slow+.2*uHeat+.2*uBass),on);`,
  // A thread of light through the weave.
  thread: `float on=${like('gCloth')};float a=pow(.5+.5*sin((vR.y+vR.z)*1.1-uT*1.05+uSeed.x+an(vR.yz*.7)*2.),14.);float strand=.45+.55*sin((vR.y-vR.z)*15.)*sin((vR.y+vR.z)*15.);
    out3+=vec3(1.,.13,.1)*on*a*strand*(.75+.3*uHeat+.3*uBass);`,
  // Light that follows the gold.
  gleam: `float on=${like('gTrim')};float a=exp(-pow((fract((vR.y*.8+vR.z*.45+uSeed.x)/14.-uT*.12)-.5)*11.,2.));out3+=vec3(1.,.72,.3)*on*(a*(.8+.25*uBass)+.05+.08*uHeat);`,
  // Case hardened panels.
  hard: `float on=${like('gCloth')};vec3 h=hardened(vR.yz*vec2(.42,.42),0.);float shade=dot(out3,vec3(.33))/max(.02,dot(cloth,vec3(.33)));out3=mix(out3,h*(.35+shade*1.1),on);`,
  // Thick, melted gold.
  melt: `float on=max(${like('gCloth')},.6*${like('gTrim')});vec2 s=ripple(vR.yz*vec2(.62,.7)*uSeed.z+uSeed.xy,uT*.8);float d=.5+.22*(s.x+s.y);
    float hi=smoothstep(.72,.95,d);out3=mix(out3,out3*mix(.42,1.3,smoothstep(.2,.8,d))+vec3(1.,.62,.2)*hi*(.34+.16*uHeat+.18*uBass),on);`,
};

/** The glow of the knife on the glove that holds it, and the moving skin of the glove itself, if it has one. */
export function gloveCode(stir) {
  return {
    common: `${NOISE}\nuniform vec3 uCast,uCastAt,gCloth,gTrim;${stir === 'hard' ? HARD : ''}`,
    light: `{vec3 cloth=diffuseColor.rgb;vec3 out3=outgoingLight;${stir ? GLOVES[stir] : ''}
      vec3 to=uCastAt+vViewPosition;float near=dot(to,to);out3+=uCast*(cloth*1.6+.035)*(.35+.65*saturate(dot(normal,normalize(to))))/(1.+near*.022);outgoingLight=out3;}`,
  };
}

/** Sparks that come off a moving knife while it is shown off. A few, and only then. */
export class Sparks {
  constructor(count = 14) {
    this.all = Array.from({ length: count }, () => ({ left: 0, long: 1, at: new THREE.Vector3(), go: new THREE.Vector3() }));
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.geo.setAttribute('fresh', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.points = new THREE.Points(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { hue: { value: new THREE.Color() }, size: { value: 1 } },
      vertexShader: 'attribute float fresh;uniform float size;varying float vA;void main(){vA=fresh;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.,size*(.4+.6*fresh)/-m.z);}',
      fragmentShader: 'uniform vec3 hue;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(mix(hue,vec3(1.),a*a*.7)*a*min(1.,vA*2.),1.);}',
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.due = 0;
  }

  /** from(): a place on the blade, asked for only when a spark is born. Null when none should be. */
  update(dt, from, hue, pixels) {
    if (from) this.due -= dt;
    let any = false;
    const { position, fresh } = this.geo.attributes;
    this.all.forEach((s, i) => {
      if (s.left <= 0 && from && this.due <= 0) {
        this.due = 0.1 + Math.random() * 0.22;
        s.left = s.long = 0.45 + Math.random() * 0.5;
        from(s.at);
        s.go.set(Math.random() - 0.5, 0.35 + Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(6);
      }
      if (s.left > 0) {
        s.left -= dt;
        s.go.y -= 5 * dt;
        s.at.addScaledVector(s.go, dt);
        any = true;
      }
      position.setXYZ(i, s.at.x, s.at.y, s.at.z);
      fresh.setX(i, Math.max(0, s.left / s.long));
    });
    this.points.visible = any;
    if (!any) return;
    position.needsUpdate = fresh.needsUpdate = true;
    this.points.material.uniforms.hue.value.set(hue);
    this.points.material.uniforms.size.value = pixels;
  }
}
