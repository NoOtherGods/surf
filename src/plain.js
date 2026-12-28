// Patterns that sit still: paint, wear and tape for the plainer skins. Shader code
// for a blade, like the moving ones in alive.js, but nothing in here reads the
// clock. uA, uB and uC are the skin's own colours.

// Case hardened steel: blue in clouds, with straw, silver and a rim of purple between. How much of it
// is blue goes by the pattern, in uSeed.w from -1 to 1, and for a blue gem is 1 and how far
// the blue reaches, see gems.js.
export const HARD = `vec3 hardened(vec2 p,float keen){
  vec2 q=p*uSeed.z+uSeed.xy;q+=.9*(vec2(af(q*1.3+5.),af(q*1.1+19.))-.5);
  float f=af(q)*.8+af(q*2.7+31.)*.2;float s=min(1.,uSeed.w*.5+.5);float nice=smoothstep(.7,.97,s);float d=f-(uSeed.w>1.?uSeed.w-1.:mix(.29,.57,s*s*s*s))+.03*keen;
  float cloud=af(q*1.7+vec2(3.,41.));
  vec3 blue=mix(vec3(.004,.02,.17),vec3(.03,.2,.62),smoothstep(.3,.62,cloud));blue=mix(blue,vec3(.16,.5,.86),.75*smoothstep(.6,.78,cloud));
  vec3 warm=mix(vec3(.46,.2,.02),vec3(.44,.37,.24),smoothstep(.38,.62,af(q*2.2+53.)));
  // Most came out of the fire badly: drab grey and brown, stained, the blue gone dull.
  vec3 drab=mix(vec3(.13,.115,.09),vec3(.21,.2,.17),smoothstep(.35,.65,af(q*1.9+53.)));drab=mix(drab,vec3(.13,.07,.025),.8*smoothstep(.5,.7,af(q*2.6+71.)));
  warm=mix(drab,warm,nice);blue=mix(mix(vec3(dot(blue,vec3(.33))),blue,.45)*.8,blue,smoothstep(.45,.85,s));
  vec3 c=mix(blue,mix(vec3(.08,.05,.09),vec3(.17,.03,.27),nice),smoothstep(-.055,-.012,d));c=mix(c,mix(vec3(.1,.055,.03),vec3(.34,.08,.05),nice),smoothstep(-.008,.012,d));return mix(c,warm,smoothstep(.012,.045,d));}`;

export const PLAIN = {
  hard: 'body=hardened(p*vec2(.5,.34),vKeen);shine*=1.15;',
  // Steel somebody has opened tins with.
  worn: `float s=0.;for(int i=0;i<4;i++){float k=float(i);vec2 d=vec2(cos(k*1.1+.4),sin(k*1.1+.4));vec2 q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)));float r=ah(vec2(floor(q.x*4.5),k));s=max(s,step(.62,r)*smoothstep(.09,.0,abs(fract(q.x*4.5)-.5))*smoothstep(.45,.6,an(vec2(q.y*.6+r*20.,k))));}
    body=mix(uA,uB,smoothstep(.45,.75,af(p*vec2(.9,.5)+3.)));body=mix(body,vec3(.9),s*.55);shine*=.8;`,
  // Rust eating in from the edges.
  rust: `float r=af(p*vec2(1.1,.7)+5.)+.25*af(p*4.);float on=smoothstep(.52,.68,r);body=mix(uA,mix(uB,uC,af(p*3.1)),on);shine*=mix(.85,.22,on);`,
  // Flat paint with bare steel showing where it has rubbed off.
  paint: `float r=af(p*vec2(.8,.6)+9.)+.3*vKeen;float off1=smoothstep(.80,.84,r);body=mix(uA*(.94+.12*an(p*7.)),uB,off1);shine*=mix(.42,1.,off1);`,
  camo: `vec2 q=p*vec2(.62,.42);float a=af(q+2.),b=af(q*1.2+11.);body=mix(uA,uB,smoothstep(.49,.51,a));body=mix(body,uC,smoothstep(.55,.57,b));shine*=.5;`,
  // Tumbled with stones.
  stone: `float g=an(p*9.)*.5+an(p*21.)*.5;body=mix(uA,uB,smoothstep(.3,.72,g));shine*=.8;`,
  // One broad band down the blade with a thin one beside it.
  stripe: `float x=p.y*.8+p.x*.55;float w=fwidth(x);float t=fract(x/9.)*9.;float a=smoothstep(3.,3.+w,t)*smoothstep(5.4,5.4-w,t),b=smoothstep(5.9,5.9+w,t)*smoothstep(6.4,6.4-w,t);body=mix(uA,uB,max(a,b));shine*=.85;`,
  hazard: `float x=fract((p.y+p.x*1.3)/2.6);float w=fwidth((p.y+p.x*1.3)/2.6);body=mix(uA,uB,smoothstep(.5-w,.5+w,x)*smoothstep(1.,1.-w,x));float r=af(p*1.4+2.);body*=mix(1.,.6,smoothstep(.6,.75,r));shine*=.5;`,
  carbon: `vec2 q=p*2.6;vec2 i=floor(q),f=fract(q);float up=mod(i.x+i.y,2.);float t=up>.5?f.x:f.y;float far=smoothstep(.4,1.2,fwidth(q.y));float k=mix(.35+.65*sin(t*3.1416),.7,far);body=mix(uA,uB,k*(up>.5?1.:.55));shine*=1.05;`,
  hex: `vec2 q=p*1.15;vec2 s=vec2(1.,1.732);vec2 a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 h=abs(g);float d=.5-max(dot(h,s*.5),h.x);float w=fwidth(q.y);vec2 id=q-g;body=mix(uB,uA*(.75+.5*ah(floor(id*3.))),smoothstep(.04,.04+w,d));shine*=.95;`,
  splat: `float a=0.,b=0.;for(int k=0;k<2;k++){vec2 q=p*(k==0?.7:1.25)+float(k)*7.;vec2 i=floor(q),f=fract(q);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 o=vec2(float(x),float(y));float r=ah(i+o);vec2 c=o+.5+.6*(vec2(r,ah(i+o+4.))-.5)-f;float z=length(c)+.10*sin(atan(c.y,c.x)*7.+r*30.);float m=smoothstep(.03,-.03,z-.10-.32*r*r);if(r>.5)a=max(a,m);else b=max(b,m);}}body=mix(uA,uB,a);body=mix(body,uC,b);shine*=.7;`,
  // The colours steel turns when it is heated: straw, violet, blue.
  heat: `float h=clamp(p.y/11.+.35*(af(p*vec2(.5,.35)+4.)-.5)-.12*vKeen,0.,1.);body=mix(uA,uB,smoothstep(.12,.5,h));body=mix(body,uC,smoothstep(.45,.8,h));shine*=1.2;`,
};
