// Makes src/looks/hand.bin: node scripts/bake-hand.mjs right.glb
// right.glb: generic-hand from @webxr-input-profiles/assets. Needs three and three-subdivide installed.
import fs from 'fs';import * as THREE from 'three';import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';import { LoopSubdivision } from 'three-subdivide';
import { WRIST, FINGERS } from '../src/skeleton.js';
globalThis.self??=globalThis;const v=(...a)=>new THREE.Vector3(...a);
const b=fs.readFileSync(process.argv[2]);const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');let m;g.scene.traverse(o=>{if(o.isSkinnedMesh)m=o});
const at={};m.skeleton.bones.forEach((o,i)=>{const M=m.skeleton.boneInverses[i].clone().invert();at[o.name]={i,p:v().setFromMatrixPosition(M),x:v().setFromMatrixColumn(M,0)}});
const P=n=>at[n].p;const frame=(o,y,x)=>{y=y.clone().normalize();x=x.clone().addScaledVector(y,-x.dot(y)).normalize();return new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y)).setPosition(o)};
const S=(...s)=>new THREE.Matrix4().makeScale(...s);
const kn=['index-finger','pinky-finger'].map(f=>P(f+'-phalanx-proximal')),mid=P('middle-finger-phalanx-proximal');
const gB=frame(P('wrist'),mid.clone().sub(P('wrist')),kn[0].clone().sub(kn[1])),gBi=gB.clone().invert();
const wr=v(...WRIST),oB=frame(wr,v(...FINGERS[1].at).sub(wr),v(...FINGERS[0].at).sub(v(...FINGERS[3].at)));
const sy=v(...FINGERS[1].at).distanceTo(wr)/mid.distanceTo(P('wrist')),sx=v(...FINGERS[0].at).distanceTo(v(...FINGERS[3].at))/kn[0].distanceTo(kn[1]),sz=Math.min(sx,sy)*.98;
const C=[],slot={};for(const k in at)slot[at[k].i]=1;C[0]=C[1]=oB.clone().multiply(S(sx,sy,sz)).multiply(gBi);
const nailOf={};
['index-finger','middle-finger','ring-finger','pinky-finger','thumb'].forEach((f,d)=>{const seg=f==='thumb'?['metacarpal','phalanx-proximal','phalanx-distal','tip']:['phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'];const L=[[4.4,2.7,2.1],[4.8,3,2.2],[4.5,2.8,2.1],[3.5,2.1,1.9],[3.9,2.8,2.1]][d],w=102;
 for(let k=0;k<3;k++){const a=at[`${f}-${seg[k]}`],e=at[`${f}-${seg[k+1]}`];const G=frame(a.p,e.p.clone().sub(a.p),a.x.clone().negate());const l=a.p.distanceTo(e.p),s=L[k]/l;const n=2+d*3+k;C[n]=S(w,k===2?Math.min(s,w*1.05):s,w).multiply(G.clone().invert());slot[a.i]=n;if(k===2){slot[e.i]=n;nailOf[n]={G:G.clone().invert(),l}}}});
const src=m.geometry,pos=src.attributes.position,si=src.attributes.skinIndex,sw=src.attributes.skinWeight,N=pos.count;
const W=[0,1,2,3,4,5].map(()=>new Float32Array(N*3)),nail=new Float32Array(N*3),st=new Float32Array(N*3),c=v(),a=v();
for(let i=0;i<N;i++){a.fromBufferAttribute(pos,i);const q=new Float32Array(17);for(let k=0;k<4;k++)q[slot[si.getComponent(i,k)]]+=sw.getComponent(i,k);
 c.copy(a).applyMatrix4(gBi);const wy=c.y*100,t=Math.min(1,Math.max(0,(1.2-wy)/2.6)),tt=t*t*(3-2*t);for(let k=1;k<17;k++)q[k]*=1-tt;q[0]=tt;
 const f=Math.max(0,-wy);c.y*=1+f*.55;c.x*=1+.02*f;c.applyMatrix4(gB).toArray(st,i*3);
 let best=0,who=-1;q.forEach((x,k)=>{if(x>best){best=x;who=k}});const n=nailOf[who];if(n){c.copy(a).applyMatrix4(n.G).multiplyScalar(1/n.l);c.toArray(nail,i*3)}else nail.set([9,9,9],i*3);
 const sum=q.reduce((x,y)=>x+y,0);q.forEach((x,k)=>W[(k/3)|0][i*3+k%3]=x/sum)}
let geo=new THREE.BufferGeometry();const set=(n,x,k)=>geo.setAttribute(n,new THREE.BufferAttribute(x,k));set('position',Float32Array.from(pos.array),3);set('stretch',st,3);set('nail',nail,3);W.forEach((x,k)=>set('w'+k,x,3));
const key=new Map(),map=[];for(let i=0;i<N;i++){const k=[0,1,2].map(q=>Math.round(pos.array[i*3+q]*1e5)).join();if(!key.has(k))key.set(k,i);map[i]=key.get(k)}geo.setIndex(Array.from(src.index.array,i=>map[i]));
geo=LoopSubdivision.modify(geo,2,{split:false,uvSmooth:false,preserveEdges:false,flatOnly:false});geo.deleteAttribute('normal');geo=mergeVertices(geo,1e-5);geo.computeVertexNormals();
const n=geo.attributes.position.count,I=geo.index.array;const A=geo.attributes;const idx=new Uint8Array(n*4),wt=new Uint8Array(n*4);
for(let i=0;i<n;i++){const q=[];for(let k=0;k<17;k++)q.push([A['w'+((k/3)|0)].array[i*3+k%3],k]);q.sort((x,y)=>y[0]-x[0]);const s=q.slice(0,4).reduce((x,y)=>x+y[0],0);let left=255;for(let k=3;k>=0;k--){const x=k?Math.round(q[k][0]/s*255):left;idx[i*4+k]=q[k][1];wt[i*4+k]=x;left-=x}}
const q16=(x,s)=>Int16Array.from(x,y=>Math.max(-32767,Math.min(32767,Math.round(y*s)))),bufs={rest:q16(A.position.array,2e5),stretch:q16(A.stretch.array,1e5),nail:q16(A.nail.array,3000),normal:Int8Array.from(A.normal.array,x=>Math.round(x*127)),bones:idx,weights:wt,index:Uint16Array.from(I)};
const head={count:n,inverses:C.map(x=>x.elements),parts:{}};let off=0;const B=[];for(const k in bufs){const x=Buffer.from(bufs[k].buffer);const pad=(4-off%4)%4;B.push(Buffer.alloc(pad));off+=pad;head.parts[k]=[off,bufs[k].length];B.push(x);off+=x.length}
let h=Buffer.from(JSON.stringify(head));h=Buffer.concat([h,Buffer.alloc((4-h.length%4)%4,32)]);const L=Buffer.alloc(4);L.writeUInt32LE(h.length);
fs.writeFileSync(new URL('../src/looks/hand.bin',import.meta.url),Buffer.concat([L,h,...B]));console.log(n,I.length/3,off,Math.max(...A.stretch.array.map(Math.abs)),Math.max(...A.position.array.map(Math.abs)));
