import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
const $=s=>document.querySelector(s);
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,30);
const stage=new T.Group();scene.add(stage);
scene.add(new T.HemisphereLight(0xc8d7dc,0x434037,1.4));
const key=new T.DirectionalLight(0xffe6c6,3);key.position.set(3,5,4);scene.add(key);
const rim=new T.DirectionalLight(0x9ac4d2,2.4);rim.position.set(-2,3,-4);scene.add(rim);
const floor=new T.Mesh(new T.CircleGeometry(1.05,64),new T.MeshStandardMaterial({color:0x303b3c,roughness:.96}));floor.rotation.x=-Math.PI/2;floor.position.y=-.018;scene.add(floor);
const bones=[], world=[], parts=[];
function bone(name,parent,p){const b=new T.Bone();b.name=name;const i=bones.length;bones.push(b);world.push(p);b.position.set(...p);if(parent>=0){b.position.sub(new T.Vector3(...world[parent]));bones[parent].add(b);}return i;}
const hip=bone('pelvis',-1,[0,.99,0]),spine=bone('spine',hip,[0,1.16,0]),chest=bone('chest',spine,[0,1.44,.015]),neck=bone('neck',chest,[.025,1.65,.03]),head=bone('head',neck,[.025,1.77,.035]);
const suit=0x777b69,pants=0x354044,shirt=0x593638,skin=0x929987,dark=0x252b28,boot=0x302b25;
function ell(i,p,r,c,kind='plain'){parts.push({i,p,r,c,kind});}
function limb(i,a,b,r,c,kind='plain'){const p=a.map((v,k)=>(v+b[k])/2);const v=b.map((v,k)=>v-a[k]),len=Math.hypot(...v),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...v).normalize());parts.push({i,p,r:[r[0],len/2+r[1],r[2]],c,kind,inv:q.invert()});}
ell(hip,[0,1.00,0],[.177,.155,.112],pants,'denim');
ell(spine,[0,1.19,.004],[.177,.235,.127],shirt,'cloth');
ell(chest,[0,1.43,.018],[.224,.226,.139],suit,'cloth');
ell(chest,[-.12,1.31,.11],[.107,.245,.052],suit,'cloth');
ell(chest,[.128,1.32,.11],[.099,.244,.056],suit,'cloth');
ell(neck,[.025,1.67,.04],[.070,.111,.066],skin);
ell(head,[.027,1.79,.035],[.112,.153,.104],skin);
ell(head,[.027,1.72,.081],[.087,.078,.073],skin);
ell(head,[.027,1.79,.143],[.024,.048,.031],skin);
ell(head,[.027,1.89,.007],[.117,.067,.111],0x3f3c32,'hair');
for(const s of [-1,1]){
 ell(head,[.027+s*.103,1.79,.028],[.023,.037,.023],skin);
 ell(head,[.027+s*.044,1.817,.118],[.044,.023,.020],skin);
}
const legs=[],arms=[];
for(const s of [-1,1]){
 const th=bone('thigh'+s,hip,[s*.101,.98,0]),kn=bone('knee'+s,th,[s*.105,.565,.005]),ank=bone('ankle'+s,kn,[s*.105,.135,0]);
 limb(th,world[th],world[kn],[.094,.06,.098],pants,'denim');
 limb(kn,world[kn],world[ank],[.071,.035,.075],pants,'denim');
 ell(ank,[s*.105,.075,.065],[.081,.073,.151],boot,'cloth');
 legs.push({s,th,kn,ank});
 const sh=bone('shoulder'+s,chest,[s*.228,1.52+s*.024,0]),el=bone('elbow'+s,sh,[s*.33,1.22,0]),wr=bone('wrist'+s,el,[s*.373,.94,.015]);
 limb(sh,world[sh],world[el],[.086,.036,.088],suit,'cloth');
 limb(el,world[el],world[wr],[.068,.022,.068],suit,'cloth');
 ell(wr,[s*.382,.895,.028],[.047,.080,.035],skin);
 for(let j=0;j<4;j++)ell(wr,[s*.382+(j-1.5)*.021,.829+Math.abs(j-1.5)*.008,.032],[.013,.044,.014],skin);
 ell(wr,[s*.382-s*.047,.888,.061],[.019,.043,.018],skin);
 arms.push({s,sh,el,wr});
}
// Smooth implicit union. A single continuous surface follows the full skeleton.
const v=new T.Vector3();
function dist(p,x,y,z){v.set(x-p.p[0],y-p.p[1],z-p.p[2]);if(p.inv)v.applyQuaternion(p.inv);const a=Math.hypot(v.x/p.r[0],v.y/p.r[1],v.z/p.r[2]);return (a-1)*Math.min(...p.r);}
function field(x,y,z){let d=1e3;for(const p of parts){const b=dist(p,x,y,z),k=.021,h=Math.max(k-Math.abs(d-b),0)/k;d=Math.min(d,b)-h*h*k*.25;}return d;}
const step=.026,min=[-.55,-.03,-.27],nx=44,ny=82,nz=23,vals=new Float32Array(nx*ny*nz);
const id=(x,y,z)=>(y*nz+z)*nx+x;
function point(i){const x=i%nx,z=Math.floor(i/nx)%nz,y=Math.floor(i/(nx*nz));return [min[0]+x*step,min[1]+y*step,min[2]+z*step];}
for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)vals[id(x,y,z)]=field(min[0]+x*step,min[1]+y*step,min[2]+z*step);
const pos=[],colors=[],indices=[],weights=[],joints=[],cache=new Map();
function vertex(a,b){const k=a<b?a+':'+b:b+':'+a;if(cache.has(k))return cache.get(k);const A=point(a),B=point(b),t=vals[a]/(vals[a]-vals[b]),p=A.map((v,i)=>v+(B[i]-v)*t);const [x,y,z]=p;
 let nearest=parts[0],best=Infinity;const scores=new Map();
 for(const part of parts){const d=dist(part,x,y,z);if(d<best){best=d;nearest=part;}scores.set(part.i,Math.min(scores.get(part.i)??Infinity,d));}
 const ranked=[...scores].sort((a,b)=>a[1]-b[1]).slice(0,4);const ws=ranked.map(q=>Math.exp(-(q[1]-ranked[0][1])/.023));const total=ws.reduce((a,b)=>a+b,0);for(let i=0;i<4;i++){joints.push(ranked[i]?.[0]??0);weights.push((ws[i]??0)/total);}
 const c=new T.Color(nearest.c),noise=Math.sin(x*193+y*97+z*131)*Math.sin(y*311-z*217),fold=Math.sin(x*33+y*12+Math.sin(z*45)*.5);
 c.multiplyScalar(.88+.09*noise+.08*fold);
 if(nearest.kind==='cloth'&&y>1.02&&y<1.6&&z>.07&&Math.abs(x)>.04){const a=Math.sin(x*38),b=Math.sin(y*42);if(a>.45||b>.48)c.multiplyScalar(.67);if(a<-.8&&b<-.8)c.lerp(new T.Color(0xa6a38c),.2);}
 const i=pos.length/3;pos.push(...p);colors.push(c.r,c.g,c.b);cache.set(k,i);return i;}
function tri(a,b,c,inside){const A=new T.Vector3(...pos.slice(a*3,a*3+3)),B=new T.Vector3(...pos.slice(b*3,b*3+3)),C=new T.Vector3(...pos.slice(c*3,c*3+3));const n=B.sub(A).cross(C.sub(A));if(n.dot(new T.Vector3(...inside).sub(A))>0)indices.push(a,c,b);else indices.push(a,b,c);}
const tets=[[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
for(let y=0;y<ny-1;y++)for(let z=0;z<nz-1;z++)for(let x=0;x<nx-1;x++){const cube=[id(x,y,z),id(x+1,y,z),id(x,y+1,z),id(x+1,y+1,z),id(x,y,z+1),id(x+1,y,z+1),id(x,y+1,z+1),id(x+1,y+1,z+1)];let n=0;for(const i of cube)n+=vals[i]<0;if(n===0||n===8)continue;for(const tet of tets){const ins=[],outs=[];for(const j of tet)(vals[cube[j]]<0?ins:outs).push(cube[j]);if(ins.length===1){const a=ins[0];tri(...outs.map(b=>vertex(a,b)),point(a));}else if(ins.length===3){const a=outs[0];tri(...ins.map(b=>vertex(a,b)),point(ins[0]));}else if(ins.length===2){const [a,b]=ins,[c,d]=outs;const ac=vertex(a,c),ad=vertex(a,d),bc=vertex(b,c),bd=vertex(b,d);tri(ac,ad,bc,point(a));tri(ad,bd,bc,point(a));}}}
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setIndex(indices);geo.computeVertexNormals();
const model=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));model.add(bones[hip]);stage.add(model);model.updateMatrixWorld(true);model.bind(new T.Skeleton(bones));model.frustumCulled=false;
// Small non-graphic facial features and seams follow the same skeleton.
function feature(i,p,r,color){const o=new T.Mesh(new T.SphereGeometry(1,14,9),new T.MeshStandardMaterial({color,roughness:.85}));o.position.set(...p).sub(new T.Vector3(...world[i]));o.scale.set(...r);bones[i].add(o);return o;}
for(const s of [-1,1]){feature(head,[.027+s*.044,1.813,.139],[.032,.014,.009],0x313a30);feature(head,[.027+s*.044,1.814,.147],[.012,.009,.006],0xb8c1ad);}
feature(head,[.027,1.718,.144],[.033,.007,.006],0x44483e);
for(let j=0;j<5;j++)feature(chest,[.035,1.13+j*.084,.144],[.008,.008,.005],0x77705e);
let walk=true,angle=.32,zoom=4.4,t=0,last=performance.now();
function size(){const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(size).observe(renderer.domElement);size();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;t+=walk?dt:0;const p=t*4.4,g=walk?1:0;stage.rotation.y=angle;
 bones[hip].position.y=.99-.025*g+.018*g*Math.cos(2*p);
 bones[hip].rotation.z=.055+.035*g*Math.sin(p);
 bones[spine].rotation.set(.105, .055*g*Math.sin(p),-.06);
 bones[chest].rotation.set(.105+.027*g*Math.sin(2*p),-.08*g*Math.sin(p),.07);
 bones[neck].rotation.set(-.04,.07*g*Math.sin(.5*p),-.11);
 bones[head].rotation.set(-.075+.05*g*Math.sin(p),.06*g*Math.cos(.6*p),.13+.09*g*Math.sin(p+.8));
 for(const {s,th,kn,ank} of legs){const phase=p+(s===1?0:Math.PI+.19),hipAng=g*s*.29*Math.sin(p+(s===-1?.19:0)),k=g*(.05+Math.max(0,Math.cos(phase))*.57);bones[th].rotation.x=-hipAng;bones[kn].rotation.x=k;bones[ank].rotation.x=hipAng-k;}
 for(const {s,sh,el,wr} of arms){bones[sh].rotation.set(-.10+s*g*.12*Math.sin(p),0,-s*.24+.05*g*Math.sin(p+.2));bones[el].rotation.x=-.14+s*.07+g*.055*Math.cos(p);bones[wr].rotation.z=s*.07+g*.04*Math.sin(p);}
 camera.position.set(0,1.0,zoom);camera.lookAt(0,1.02,0);renderer.render(scene,camera);requestAnimationFrame(frame);}
$('output').textContent=(pos.length/3).toLocaleString('ru-RU')+' вершин · '+bones.length+' костей';
$('#walk').onclick=()=>{walk=!walk;$('#walk').textContent=walk?'Пауза':'Ходьба';};
$('#side').onclick=()=>{angle=Math.PI/2;};$('#front').onclick=()=>{angle=0;};$('#zoom').oninput=e=>zoom=Number(e.target.value);
let x;const canvas=renderer.domElement;canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX;};canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){angle+=(e.clientX-x)*.012;x=e.clientX;}};
requestAnimationFrame(frame);
