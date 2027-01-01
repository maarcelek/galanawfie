import {T,LOWPC,cam,clamp,clayMat,min,random} from './core.js';
import {CLAYS} from './kid.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
/* ================= POSTAĆ Z PLIKU (model z Meshy) =================
   Plik robi tools/meshy/zrob.py: jedna siatka na poziom szczegółów (ciało, włosy, buzia, powieki, numer razem), osobno oczy.
   Wagi odnoszą się do tych samych kości, które ma postać lepiona w kid.js, więc animacje i fizyka ubrań działają bez zmian.
   Kolejność kości: 0-27 jak w kid.js, 28 głowa, 29-33 włosy (grzywka, czubek, tył, boki), 34-35 palce stóp. */
const TH=.72,EYE=.2,EYM=.085; // kąt rąk przy lepieniu; ruch tęczówki [uv na radian] i jego granica
const loadMeshy=async url=>{try{const g=await new GLTFLoader().loadAsync(url),m={};g.scene.traverse(o=>{if(o.isMesh)m[o.name]=o});
  if(!m.lod0||!m.lod1||!m.lod2||!m.oczy)throw Error('niepełny plik');return{m,ex:g.parser.json.extras}}catch(e){console.info('Model postaci niedostępny, zostaje ulepiony. '+(e?.message||e));return null}};

/* przebiera gotową postać r w wczytany model G */
function wear(r,G){
  const{m,ex}=G,{root,body,pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR,sL,sR,skl,phys}=r,old=[];
  root.traverse(o=>{if(o.isMesh)old.push(o)});
  // poza lepienia: wszystko wyzerowane, ręce pod kątem TH
  for(const b of[body,pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR]){b.rotation.set(0,0,0);b.scale.setScalar(b===head?head.scale.x:1)}
  body.position.set(0,0,0);pel.position.set(0,.74,0);root.position.set(0,0,0);root.rotation.y=0;
  const B=skl.bones;for(const b of B.slice(12,28))b.quaternion.identity(),b.scale.setScalar(1);if(phys.s)for(const j of phys.j)j.b.position.fromArray(j.o);
  for(const b of[aL,aR,sL,sR,B[22],B[23]])b.position.y=ex.bark[1];
  aL.rotation.z=-TH;aR.rotation.z=TH;r.fix();
  const hair=phys.j.filter(j=>j.p===head).map(j=>j.b),toe=[fL,fR].map(f=>{const b=new T.Group();b.position.set(0,ex.palec[1]-.08,ex.palec[2]);f.add(b);return b});
  root.updateMatrixWorld(true);const sk=new T.Skeleton([...B.slice(0,28),head,...hair,...toe]);
  const clay=(s,o)=>{const c=clayMat(1.7,s,.62,o,{skin:'0.05'});c.userData.base=[random(),random()];c.userData.boil.value.set(...c.userData.base);CLAYS.push(c);return c};
  const tex=(k,n)=>m[k].material[n],near=clay(.0011,{map:tex('lod0','map'),normalMap:tex('lod0','normalMap')}),far=clay(.0011,{map:tex('lod2','map')});near.map.anisotropy=4;
  const W=new Array(ex.miny.length).fill(0),ix=Object.fromEntries(ex.miny.map((n,i)=>[n,i]));
  const lod=['lod0','lod1','lod2'].map((k,i)=>{if(LOWPC?i===0:i===2)return null;const s=new T.SkinnedMesh(m[k].geometry,i===2?far:near);s.morphTargetInfluences=W;s.castShadow=s.receiveShadow=true;s.frustumCulled=false;body.add(s);s.updateMatrixWorld(true);s.bind(sk);return s}).filter(Boolean);
  // oczy: tęczówka to przesuwana tekstura na nieruchomej gałce
  const em=new T.MeshStandardMaterial({map:tex('oczy','map'),vertexColors:true,roughness:.16,envMapIntensity:1.7}),eye=new T.Mesh(m.oczy.geometry,em);eye.receiveShadow=true;head.add(eye);
  eye.matrixAutoUpdate=false;eye.matrix.copy(head.matrixWorld).invert().multiply(body.matrixWorld);
  for(const o of old){o.parent.remove(o);o.geometry.dispose()}
  aL.rotation.z=aR.rotation.z=0;r.fix();
  // ---- mimika ----
  const goal=new Float32Array(W.length);let lidK=0,want=0,sad=0;
  r.lid={visible:false};r.brow=new T.Object3D();r.eyes=eye;r.mo=undefined;
  r.look=(x,y=0)=>{em.map.offset.set(-clamp(x*EYE,-EYM,EYM),clamp(-y*EYE,-EYM,EYM))};
  r.setMouth=i=>{want=i;sad=i===2?1:0;goal[ix.radosc]=i===1?1:0;goal[ix.smutek]=sad;goal[ix.usmiech]=i===3?1:0;goal[ix.brwiS]=sad};
  const slow=[ix.radosc,ix.smutek,ix.usmiech,ix.brwiG,ix.brwiS,ix.brwiZ];
  r.face=dt=>{
    // brwi: wysiłek je ściąga, radość i zaskoczenie unoszą
    const b=r.brow.position.y;goal[ix.brwiG]=sad?0:clamp(b/.011,0,1);goal[ix.brwiZ]=sad?0:clamp(-b/.0055,0,1);
    const k=1-Math.exp(-dt*15);for(const i of slow){W[i]+=(goal[i]-W[i])*k;if(W[i]<.002)W[i]=0}
    // powieka zjeżdża po gałce przez trzy klatki: 24%, 60%, 100%
    const c=r.lid.visible?1:0;lidK+=clamp(c-lidK,-dt*13,dt*24);const a=lidK;
    W[ix.pow1]=a<=.24?a/.24:a<.6?(.6-a)/.36:0;W[ix.pow2]=a<=.24?0:a<.6?(a-.24)/.36:(1-a)/.4;W[ix.pow3]=a<.6?0:(a-.6)/.4;
    // czubek buta zgina się, gdy stopa odrywa piętę
    const n=r.an;if(n)for(let i=0;i<2;i++){const F=n.F[i],f=F.on&&n.W[i]>.5?-clamp(F.q||0,0,.9):0,q=toe[i].rotation;q.x+=(f-q.x)*(1-Math.exp(-dt*(f<q.x?60:22)))}
    if(LOWPC){const q=cam.position.distanceTo(root.position)*Math.tan(cam.fov*Math.PI/360)>2.6;lod[0].visible=!q;lod[1].visible=q}}; // słaby komputer: gęstsza siatka tylko w dużym zbliżeniu
  r.setLod=l=>{if(!LOWPC){lod[0].visible=!l;lod[1].visible=!!l}phys.far=!!l};r.setLod(phys.far?1:0);r.face(0);
  r.model=lod}
export {loadMeshy,wear};
