// The later moving skins, each as shader code for a blade. See alive.js for how
// these are used and what they have to work with: p, n, view, body, lit, shine.
// uMid is the middle of the blade, for those with something in the middle.
const FLOW = 'vec2(p.x*.62,p.y*.36)*uSeed.z+uSeed.xy';

const STARS = `float stars(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5;float r=ah(i+k);vec2 at=(vec2(ah(i+k+3.7),ah(i+k+9.1))-.5)*.6;
      float d=length(f-at);float size=.04+.075*fract(r*17.);float seen=max(size,fwidth(p.y)*.7);
      return step(.52,r)*smoothstep(seen,0.,d)*(size/seen)*(1.1+.9*sin(uT*(1.+3.*fract(r*31.))+r*40.));}`;

export const MORE_BLADES = {
  // Ink let into water over rice paper: it blooms, thins out and blooms again.
  ink: {
    shape: '',
    paint: `vec2 q=p*vec2(.42,.26)*uSeed.z+uSeed.xy;vec2 w=vec2(af(q+vec2(0.,uT*.045)),af(q.yx+vec2(uT*.04,5.)));float a=af(q*1.3+w*2.4-uT*.03);float b=af(q*2.8+w*3.2+vec2(3.,-uT*.05));
      float wet=smoothstep(.40,.62,a+.05*uBass),rim=smoothstep(.36,.42,a)*(1.-smoothstep(.42,.50,a));body=vec3(.74,.70,.61)*(.92+.12*an(p*6.));body=mix(body,vec3(.20,.21,.26),.75*rim);body=mix(body,mix(vec3(.10,.11,.15),vec3(.006,.006,.012),smoothstep(.3,.62,b)),wet);
      shine=mix(.6,1.3,wet);lit=vec3(.25,.28,.4)*rim*(.05+.12*uHeat);`,
  },
  // Something green and alive under the steel: veins that pump, and drops that run off the edge.
  venom: {
    shape: 'float cell=af(p*vec2(.9,.5)*uSeed.z+uSeed.xy+.3*sin(uT*.3));n=normalize(n+vec3((cell-.5)*.55,0.,0.));',
    paint: `vec2 q=p*vec2(.8,.42)*uSeed.z+uSeed.xy;vec2 w=vec2(af(q+uT*.05),af(q.yx-uT*.04));float vein=1.-abs(2.*af(q*1.2+w*1.3)-1.);vein=smoothstep(.86,.985,vein);
      float pump=.45+.55*pow(.5+.5*sin(p.y*.8-uT*2.1+uSeed.x),4.);vec2 g=vec2(p.x*1.6+uSeed.y,p.y*.55+uT*.5);vec2 i=floor(g),f=fract(g)-.5;float r=ah(i);float drop=step(.72,r)*smoothstep(.2,.05,length(f*vec2(1.,.8+.7*step(0.,f.y))));
      body=mix(vec3(.012,.02,.008),vec3(.03,.07,.012),cell);lit=vec3(.42,1.,.04)*(vein*pump*(.75+.4*uHeat+.6*uBass)+drop*.55)+vec3(.10,.3,.01)*smoothstep(.5,.8,cell)*.3;lit+=vec3(.3,.8,.03)*vKeen*vKeen*.22;shine=mix(1.15,.5,vein);`,
  },
  // Clear ice with cracks deep inside, and frost that creeps in from the edge and melts back.
  frost: {
    shape: 'n=normalize(n+vec3(.16*(an(p*vec2(1.6,.8)+uSeed.xy)-.5),0.,0.));',
    more: 'float crack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 o=vec2(float(x),float(y));vec2 c=o+vec2(ah(i+o),ah(i+o+17.))-f;float d=dot(c,c);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}',
    paint: `vec2 far=view.xy*1.1-n.xy*.3;vec2 q=p*vec2(.75,.4)*uSeed.z+uSeed.xy;float c1=smoothstep(.07,.0,crack(q)),c2=smoothstep(.09,.0,crack(q*1.7+far*.9+5.));
      float deep=af(q*.8+far*.7+vec2(0.,uT*.03));body=mix(vec3(.01,.07,.16),vec3(.10,.42,.68),smoothstep(.3,.75,deep));
      float line=.42+.22*sin(uT*.35+uSeed.x)-.12*uHeat;float fr=smoothstep(line,line-.3,af(q*2.2)+.25-.75*vKeen);float needle=an(vec2(p.x*5.+p.y*3.,p.y*9.-p.x*4.));body=mix(body,vec3(.80,.92,1.)*(.7+.4*needle),fr*.85);
      float run=exp(-pow((fract(p.y*.05-uT*.09+uSeed.y)-.5)*9.,2.));lit=vec3(.45,.85,1.)*(c1*.3+c2*.16)*(.35+1.1*run+.4*uHeat+.6*uBass)*(1.-fr*.6)+vec3(.05,.14,.22)*deep*.5;shine=mix(1.35,.7,fr);`,
  },
  // Folded steel whose layers slowly flow.
  damask: {
    shape: 'vec2 dq=p*vec2(.5,.3)*uSeed.z+uSeed.xy;vec2 dw=vec2(af(dq+vec2(0.,uT*.06)),af(dq.yx+vec2(uT*.05,4.)));float lay=af(dq*1.1+dw*1.9)*9.+p.x*.5;float fold=sin(lay*6.2832);n=normalize(n+vec3(.10*cos(lay*6.2832),0.,0.));',
    paint: `float fade1=1.-smoothstep(.35,1.1,fwidth(lay));float k=.5+.5*fold*fade1;k=smoothstep(.2,.8,k);body=mix(vec3(.045,.047,.058),vec3(.62,.65,.70),k);
      float run=exp(-pow((fract(lay*.11-uT*.10)-.5)*8.,2.));lit=vec3(1.,.62,.28)*(1.-k)*run*(.16+.4*uHeat+.35*uBass);shine=mix(.85,1.4,k);`,
  },
  // The skin of a star: boiling grains, dark spots, and arcs that leap along the edge.
  sun: {
    shape: '',
    paint: `vec2 q=p*vec2(.7,.46)*uSeed.z+uSeed.xy;vec2 w=vec2(af(q*1.4+vec2(uT*.07,-uT*.12)),af(q.yx*1.4-vec2(uT*.09,uT*.05)));float g=af(q*2.6+w*2.6);float big=af(q*.7+w*.6-uT*.04);
      float grain=1.-abs(2.*an(q*7.+w*5.+uT*.2)-1.);float spot=smoothstep(.36,.26,big);float t=clamp(g*1.15+.16*grain-.75*spot+.12*uHeat,0.,1.);
      vec3 c=mix(vec3(.10,.006,.0),vec3(.95,.14,.01),smoothstep(.18,.46,t));c=mix(c,vec3(1.,.52,.06),smoothstep(.44,.66,t));c=mix(c,vec3(1.,.90,.55),smoothstep(.66,.88,t));
      float arc=pow(1.-abs(2.*af(vec2(p.y*.55-uT*.35,p.x*1.4+uSeed.y))-1.),9.);body=c*.25;lit=c*(.72+.3*uHeat+.4*uBass)+vec3(1.,.55,.15)*(vKeen*vKeen*(.35+.9*arc)+.35*arc*smoothstep(.5,.7,t));shine=.35;`,
  },
  // Oil sliding over black steel, its colours changing with the angle.
  oil: {
    shape: `vec2 slope=ripple(${FLOW},uT*.45);n=normalize(n+vec3(slope,0.)*.07);`,
    paint: `vec2 q=${FLOW};float film=af(q*1.3+slope*.12+uT*.05)*2.6+dot(view.xy,vec2(1.2,.9))+dot(n.xy,vec2(1.1,.8));vec3 rain=vec3(.52,.36,.56)+vec3(.46,.32,.42)*cos(6.283*(film+vec3(0.,.16,.42)));float thick=smoothstep(.34,.58,af(q*1.1-slope*.1-uT*.04+6.));body=mix(vec3(.025,.024,.032),rain*rain*.62,thick);lit=rain*rain*thick*(.03+.12*uHeat+.16*uBass);shine=1.25;`,
  },
  // Signals racing along the lines of a circuit board.
  circuit: {
    shape: '',
    paint: `vec2 q=vec2(p.x*1.9,p.y*1.15)*uSeed.z+floor(uSeed.xy*9.);vec2 i=floor(q),f=fract(q)-.5;float rn=ah(i);float fw=fwidth(q.y)*1.2;float d;float run;if(rn<.45){d=abs(f.x);run=q.y;}else if(rn<.72){d=abs(abs(f.x+f.y)-.5)*.7;run=q.y+q.x;}else if(rn<.86){d=min(abs(f.x),abs(f.y));run=q.y-q.x;}else{d=abs(length(f)-.2);run=q.y;}float line=smoothstep(.075+fw,.045,d);float col=ah(vec2(i.x,7.));float sig=pow(fract(run*.11-uT*(.35+.3*col)+col),9.);float pad=rn>.86?1.:0.;body=mix(vec3(.004,.016,.02),vec3(.0,.09,.1),line);lit=mix(vec3(.05,.85,1.),vec3(1.,.25,.75),step(.72,col))*line*(.07+1.35*sig+pad*(.25+.3*sin(uT*2.+rn*40.)+.5*uBass)+.15*uHeat);shine=.8;`,
  },
  // Cherry petals drifting down over red lacquer.
  sakura: {
    shape: '',
    more: `vec2 petal(vec2 p,float s,float k){p.y+=uT*(.35+.12*k);p.x+=.3*sin(p.y*.7+uT*.5+k*2.);vec2 q=p*s;vec2 i=floor(q);vec2 f=fract(q)-.5;float r=ah(i+k*13.);f-=(vec2(ah(i+3.),ah(i+8.))-.5)*.3;float t=r*6.28+uT*(r-.5)*1.6;f=mat2(cos(t),-sin(t),sin(t),cos(t))*f;f.x/=.6+.4*abs(cos(uT*(.5+r)+r*9.));float ax=abs(f.x);float d=max(length(vec2(ax*1.35+.03,f.y))-.27,(f.y-.17)-ax*1.1);return vec2(step(.38,r)*smoothstep(.03,-.02,d),r);}`,
    paint: `body=mix(vec3(.1,.004,.02),vec3(.32,.012,.05),smoothstep(-2.,11.,p.y)+.4*(af(p*.4+uSeed.xy)-.5));vec2 a=petal(p+uSeed.xy,.62*uSeed.z,1.),b=petal(p+uSeed.yx,.95*uSeed.z,2.),c=petal(p-uSeed.xy,1.5*uSeed.z,3.);lit=vec3(0.);body=mix(body,vec3(.6,.16,.28),c.x*.6);body=mix(body,vec3(.9,.42,.55),b.x*.85);body=mix(body,mix(vec3(1.,.62,.72),vec3(1.,.86,.88),a.y),a.x);lit=vec3(1.,.4,.58)*(a.x*.16+b.x*.1)*(1.+uHeat+1.5*uBass);shine=1.1;`,
  },
  // Rolling clouds, and a bolt down the blade every few seconds.
  storm: {
    shape: '',
    paint: `vec2 q=p*vec2(.5,.26)*uSeed.z+uSeed.xy;float c=af(q+vec2(uT*.05,-uT*.1)+af(q*1.6+uT*.06)*1.4);body=mix(vec3(.012,.018,.035),vec3(.16,.22,.34),smoothstep(.3,.72,c));
     lit=vec3(0.);for(int i=0;i<2;i++){float k=float(i);float beat=uT*.42+k*.53+uSeed.x;float id=floor(beat);float f=fract(beat);float on=exp(-f*9.)+.8*exp(-pow((f-.13)*32.,2.));float xx=mod(p.x+1.5,3.)-1.5;float wob=(an(vec2(p.y*.7+id*7.,k*5.))-.5)*2.6+(an(vec2(p.y*2.6+id*3.,k))-.5)*.9;float d=abs(xx-wob*.8);float br=abs(xx-wob*.8-(an(vec2(p.y*1.9,id+4.))-.3)*1.5*step(.5,an(vec2(p.y*.6,id))));lit+=vec3(.55,.75,1.)*on*(.05/(d+.03)+.02/(br+.03))*(.8+.5*uHeat)+vec3(.08,.14,.32)*on*c;}
     lit=min(lit,vec3(1.6));shine=.8;`,
  },
  // Curtains of light over a night sky.
  aurora: {
    shape: '',
    paint: `body=vec3(.004,.01,.03);lit=vec3(.0,.01,.03);for(int i=0;i<6;i++){float k=float(i);float y=p.y*.34*uSeed.z+k*.9+uSeed.x;float x=(af(vec2(y+uT*.07,k*4.+uT*.05))-.5)*5.+(an(vec2(y*2.6-uT*.16,k))-.5)*.9+(k-3.6)*1.05;float d=p.x-x;float veil=exp(-max(d,0.)*1.35)*smoothstep(-.12,.05,d);float ray=.55+.45*an(vec2(p.y*3.4-uT*.35+k*8.,k));vec3 c=mix(vec3(.05,1.,.45),vec3(.5,.12,1.),smoothstep(.1,1.5,d));lit+=c*veil*ray*(.42+.25*uHeat+.35*uBass);}shine=.5;`,
  },
  // After the north rose of Notre-Dame in Paris, about 1250: rings of panes around one eye, sixteen, then thirty-two, mostly blue and violet, and the sun going past behind it.
  glass: {
    shape: '',
    more: `vec3 pane(float k,float deep){vec3 c=k<.46?vec3(.01,.06,.85):k<.68?vec3(.19,.02,.62):k<.84?vec3(.01,.26,.72):k<.95?vec3(.85,.015,.04):vec3(1.,.5,.06);return c*(.55+.6*deep);}
      float line(float d,float w,float f){return smoothstep(w-f,w+f,abs(d));}`,
    paint: `vec2 q=(p-vec2(uMid,5.+.9*uSeed.w))*.56;float far=length(q);float turn=uT*.035+uSeed.x;float a=atan(q.x,q.y)+turn;float f=max(fwidth(q.x)+fwidth(q.y),.012)*.75;
      float lead=1.;vec3 g=vec3(0.);float w=.026;vec2 id=vec2(0.);
      // The eye, with its six small lobes, then the rings, each with its own number of panes.
      if(far<.42){float s=6.283/8.;float k=floor(a/s);float m=(fract(a/s)-.5)*s*far;id=vec2(k,1.);if(far<.15){g=vec3(1.,.7,.2);lead=line(far-.15,w,f);}else{vec2 u=vec2(m,far-.285);float d=length(u)-.105;g=d<0.?pane(ah(id),1.):vec3(.25,.02,.5);lead=line(d,w*.7,f)*line(far-.15,w,f);}lead*=line(far-.42,w*1.5,f);}
      else{float n=far<1.42?16.:32.;float s=6.283/n;float k=floor(a/s);float m=(fract(a/s)-.5)*s*far;float half2=s*far*.5;
        if(far<1.42){ // sixteen petals with round heads, a medallion in each
          float head=far-1.12;float wide=.5*s*1.12;float d=head>0.?length(vec2(m,head))-wide:abs(m)-half2;id=vec2(k,2.);float disc=length(vec2(m,far-1.1))-.13;float low=length(vec2(m,far-.76))-.095;
          g=d>0.?vec3(.75,.03,.08):disc<0.?mix(vec3(1.,.5,.12),pane(ah(id+3.),1.),.6):low<0.?pane(ah(id+7.),1.):mix(vec3(.01,.07,.85),vec3(.16,.03,.7),step(.5,fract((far*7.+abs(m)*9.))));
          lead=line(d,w,f)*line(disc,w*.7,f)*line(low,w*.7,f)*line(far-1.42,w*1.5,f)*line(far-.42,w*1.5,f);
        }else if(far<2.5){ // thirty-two, two rounds in each
          float head=far-2.24;float wide=.5*s*2.24;float d=head>0.?length(vec2(m,head))-wide:abs(m)-half2;id=vec2(k,3.);float one=length(vec2(m,far-1.72))-.125,two=length(vec2(m,far-2.16))-.15;
          g=d>0.?vec3(.95,.45,.06):two<0.?mix(vec3(.95,.1,.08),pane(ah(id+5.),1.),.55):one<0.?pane(ah(id+11.),1.):mix(vec3(.02,.13,.95),vec3(.01,.3,.75),step(.5,fract(far*6.+abs(m)*8.)));
          lead=line(d,w,f)*line(one,w*.7,f)*line(two,w*.7,f)*line(far-1.42,w*1.5,f)*line(far-2.5,w*1.5,f);
        }else{ // the lancets below and above it: diamonds between bars
          vec2 u=vec2(q.x*2.3+q.y*1.5,q.x*2.3-q.y*1.5);vec2 i=floor(u),e=abs(fract(u)-.5);id=i;g=pane(ah(i+uSeed.xy),1.);float gem=e.x+e.y;g=gem<.3?mix(g.bgr,vec3(.8,.1,.12),.35):g;lead=line(.5-max(e.x,e.y),.05,f*2.4)*line(gem-.3,.035,f*2.4)*line(far-2.5,w*1.5,f);}
      }
      // Old glass is never even; the sun passes slowly behind it.
      float old=.5+.6*an(p*2.6+id*3.)+.25*ah(id+2.);float sun=exp(-pow((fract(p.y*.045+p.x*.07-uT*.085+uSeed.x)-.5)*4.4,2.));
      body=mix(vec3(.012,.011,.014),g*.16,lead);lit=g*lead*old*(.2+.85*sun+.3*uHeat+.35*uBass);shine=mix(.6,.9,lead);`,
  },
  // A low sun, and a grid that comes at you faster with speed.
  outrun: {
    shape: '',
    more: STARS,
    paint: `p.x-=uMid;float hz=4.2+uSeed.w;vec3 sky=mix(vec3(1.,.18,.32),vec3(.07,.01,.22),smoothstep(hz,hz+5.5,p.y));vec2 s=vec2(p.x+.25*uSeed.w,p.y-hz-1.35);float disc=smoothstep(1.32,1.26,length(s));float cut=step(.0,sin((s.y)*13.-uT*.6)+.55+s.y*1.3);vec3 sun=mix(vec3(1.,.1,.45),vec3(1.,.8,.15),smoothstep(-1.2,1.2,s.y));float up=step(hz,p.y);float depth=1./(hz-p.y+.28);float gy=fract(depth*5.+uT*(.55+.9*uHeat));float gx=fract(p.x*depth*1.5+.5);float fx=fwidth(p.x*depth*1.5)*1.3,fy=.05+depth*.03;float grid=max(smoothstep(.05+fx,.0,min(gx,1.-gx)),smoothstep(fy+.06,.0,min(gy,1.-gy)));vec3 above=sky*.55+sun*disc*cut*(.85+.4*uBass)+stars(p*1.5+uSeed.xy,3.)*.5*smoothstep(hz+2.,hz+5.,p.y);vec3 below=vec3(.03,.0,.08)+vec3(.95,.08,.8)*grid*(.75+.5*uBass)*smoothstep(8.,1.,hz-p.y+.5)+vec3(1.,.2,.5)*exp(-(hz-p.y)*2.2)*.6;body=vec3(.02,.005,.04);lit=mix(below,above,up);shine=.45;`,
  },
  // Mercury: a mirror made of water.
  chrome: {
    shape: `vec2 slope=ripple(${FLOW},uT*1.1);n=normalize(n+vec3(slope,0.)*(.36+.1*uHeat+.08*uBass));`,
    paint: `float d=.5+.16*(slope.x+slope.y);body=mix(vec3(.16,.18,.24),vec3(.95,.98,1.05),smoothstep(.1,.85,d));lit=vec3(.7,.85,1.)*pow(smoothstep(.55,1.,d),3.)*.3;shine=1.5;`,
  },
  // Flames from the handle up, higher with speed.
  blue: {
    shape: '',
    paint: `float y=p.y*.5;vec2 q=vec2(p.x*1.1,p.y*.42-uT*1.25)*uSeed.z+uSeed.xy;float t=af(q+vec2(af(q*1.4+uT*.2)*1.3,0.));float high=9.+4.*uHeat+2.*uBass;float f=t*1.55-p.y/high+.12;float a=smoothstep(.24,.5,f),b=smoothstep(.46,.78,f),c=smoothstep(.72,1.02,f);body=vec3(.008,.012,.03);lit=vec3(.02,.1,.85)*a+vec3(.05,.55,.9)*b+vec3(.8,.75,.55)*c;lit*=.85+.3*uBass;shine=mix(.8,.3,a);`,
  },
  // A picture that breaks and mends: rows jump, colours part, blocks go bad.
  glitch: {
    shape: '',
    more: `vec3 card(vec2 p){vec2 u=vec2(p.x*.8+p.y*.45,p.y)*uSeed.z+uSeed.xy;float s=abs(fract(u.x*.55)-.5)*2.;vec3 c=mix(vec3(.015,.012,.03),vec3(.05,.03,.1),step(.5,fract(u.y*.4+.2)));
      c=mix(c,vec3(1.,.02,.32),step(.8,s));c=mix(c,vec3(.0,.85,.9),step(.62,s)*step(s,.72));float dash=step(.55,fract(u.y*1.6))*step(ah(floor(vec2(u.x*1.1,u.y*.4))),.3)*step(s,.4);return mix(c,vec3(.95,.95,1.),dash*step(.12,s));}`,
    paint: `float bad=smoothstep(.34,.6,an(vec2(uT*.75,uSeed.x)));bad=clamp(bad+.45*uHeat+.45*uBass,0.,1.);float t=floor(uT*11.);
      float row=floor(p.y*3.+ah(vec2(t,1.))*3.);float j=(ah(vec2(row,t))-.5)*step(1.-.6*bad,ah(vec2(row,t+9.)))*2.2*bad;vec2 q=p+vec2(j,0.);float part=.045+.2*bad+.12*abs(j);
      vec3 c=vec3(card(q+vec2(part,0.)).r,card(q).g,card(q-vec2(part,0.)).b);vec2 cell2=floor(p*vec2(1.5,3.4)+vec2(ah(vec2(t,4.)),ah(vec2(t,6.)))*4.);float rot=step(1.-.13*bad,ah(cell2+t));
      c=mix(c,ah(cell2+5.)<.5?vec3(.0,.95,1.):vec3(1.,.95,.1),rot*step(.35,fract(p.y*9.)));float roll=exp(-pow((fract(p.y*.07-uT*.16)-.5)*9.,2.));
      float scan=1.-.22*(.5+.5*sin(p.y*46.))*(1.-smoothstep(.4,1.4,fwidth(p.y*46.)));body=c*.3*scan;lit=c*scan*(.42+.45*roll+.35*uBass+.2*uHeat);shine=.7;`,
  },
  // Koi swimming up under dark water, other ones in every pattern.
  koi: {
    shape: '',
    more: `vec4 fish(vec2 p,float k){float sp=.5+.25*ah(vec2(k,2.));float y=mod(p.y-uT*sp+ah(vec2(k,uSeed.x))*16.,8.)-4.;float sway=sin(y*1.5+uT*2.2+k*2.);vec2 q=vec2(mod(p.x-(ah(vec2(k,uSeed.y))-.5)*1.5+1.7,3.4)-1.7-.35*sin(uT*.35+k*3.)-sway*.11*smoothstep(1.,-1.6,y),y);
       float w=.42*sqrt(max(0.,1.-pow((q.y-.15)/1.25,2.)))*(.75+.25*smoothstep(-1.2,.6,q.y));float a=smoothstep(.05,-.05,abs(q.x)-w)*step(.02,w);float tail=smoothstep(.06,-.04,abs(q.x)-(-q.y-1.)*.55)*step(q.y,-1.)*step(-1.95,q.y)*.75;float fin=smoothstep(.06,-.04,abs(abs(q.x)-.42)-.2*(1.-abs(q.y-.35)*2.6))*step(abs(q.y-.35),.4)*.6;
       float m=an(q*vec2(1.8,1.5)+k*9.+uSeed.xy);vec3 col=mix(vec3(.95,.9,.84),vec3(1.,.2,.03),smoothstep(.42,.52,m));col=mix(col,vec3(.03),smoothstep(.72,.78,an(q*2.6+k*5.)));return vec4(col,max(a,max(tail,fin)));}`,
    paint: `vec2 q=p*.9*uSeed.z;float wv=sin(q.x*3.+af(q*.9+uT*.12)*9.+uT*.5)*sin(q.y*1.3-uT*.4+af(q+9.)*8.);float net=pow(1.-abs(wv),7.);body=mix(vec3(.0,.045,.06),vec3(.0,.13,.15),af(q*.6+uSeed.xy));lit=vec3(.05,.3,.32)*net*.4;vec2 bent=p+vec2(wv*.05,0.);
      for(int i=0;i<3;i++){vec4 f=fish(bent,float(i)+1.);vec4 sh=fish(bent+vec2(.3,.35),float(i)+1.);body*=1.-.5*sh.a;lit*=1.-.7*sh.a*(1.-f.a);body=mix(body,f.rgb*.75,f.a);lit=mix(lit,f.rgb*(.22+.15*uBass+.1*uHeat)+net*.06,f.a);}shine=.95;`,
  },
  // A black hole, the light bent around it.
  hole: {
    shape: '',
    more: STARS,
    paint: `p.x-=uMid;vec2 at=vec2(.12*uSeed.w,5.2+1.2*uSeed.w)+view.xy*.25;vec2 q=p-at;float rr=length(q);float bend=1.+1.1/(rr*rr+.35);vec2 sky=(at+q*bend)*.8+uSeed.xy;body=vec3(.002,.002,.006);lit=stars(sky*2.+vec2(0.,-uT*.03),0.)*vec3(.85,.9,1.)+vec3(.1,.05,.22)*smoothstep(.45,.75,af(sky*.7));
      vec2 e=mat2(.94,-.34,.34,.94)*q;float el=length(vec2(e.x,e.y*2.7));float an2=atan(e.y*2.7,e.x);float sw=an(vec2(an2*2.+uT*1.8*(1.+uHeat)-el*3.4,el*4.))*.6+an(vec2(an2*5.+uT*3.-el*5.,el*9.))*.4;float disk=smoothstep(.85,1.15,el)*smoothstep(4.4,1.3,el);vec3 hot=mix(vec3(1.,.2,.03),vec3(1.,.82,.5),smoothstep(3.,1.,el));float side=1.+.6*sin(an2+.4);
      float hole2=smoothstep(.74,.66,rr);float ring=exp(-pow((rr-.82)*11.,2.))*1.1+.25*exp(-pow((rr-1.05)*4.,2.));lit*=1.-hole2;lit+=vec3(1.,.72,.42)*ring*(.9+.4*uBass);float front=step(e.y,0.);vec3 d3=hot*disk*(.25+1.2*sw*sw)*side*(1.+.4*uBass);lit+=d3*(1.-hole2*(1.-front));shine=.35;`,
  },
};
