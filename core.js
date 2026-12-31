import * as T from 'three';
import {mergeVertices,mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
/* wspólny rdzeń: matematyka, scena, materiał plasteliny, lepienie prostych brył */
const $=i=>document.getElementById(i),{sin,cos,abs,min,max,PI,hypot,atan2,floor}=Math;
/* RND.f: gość w grze online przewiduje przebieg bez losowania (rozstrzyga gospodarz) */
const RND={f:false},random=()=>RND.f?.5:Math.random();
const clamp=(v,a,b)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+random()*(b-a),pick=a=>a[floor(random()*a.length)];
const angLerp=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;

/* ================= SCENA ================= */
const R=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
/* Jaka to karta? GPU.lv = jakość na start (0-3), GPU.soft = przeglądarka rysuje bez karty graficznej.
   LOWPC: słaby komputer, więc postacie lepimy od razu z rzadszej siatki (szybsze wczytanie i dużo mniej trójkątów). */
const GPU=(()=>{let n='';try{const g=R.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER))}catch{}
  const soft=/swiftshader|llvmpipe|softpipe|basic render|software/i.test(n),weak=soft||/intel(?!.*arc)|\buhd\b|iris|hd graphics|mali|adreno|powervr|vega|radeon\(tm\) graphics|radeon graphics|radeon r[2-7]\b|radeon hd|radeon 5[0-9]0|\bmx ?\d{3}|geforce (gt|gtx) ?[4-9]\d\d|geforce gt |geforce 9\d\dm|quadro|nvs/i.test(n);
  let o={},sv;try{o=JSON.parse(localStorage.wfOpt||'{}');sv=localStorage.wfGpu;if(sv)sv=JSON.parse(sv)}catch{}
  let lv=weak?0:/apple/i.test(n)||!n||/^webkit|^mozilla/i.test(n)?2:3;if(sv&&sv.n===n&&sv.lv<lv)lv=sv.lv;if(matchMedia('(pointer:coarse)').matches)lv=min(lv,1);
  return{n,soft,lv,q:o.q||'auto'}})();
const LOWPC=GPU.q==='low'||GPU.q==='auto'&&GPU.lv===0;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;
const S=new T.Scene();S.background=new T.Color('#2a1a10');
const cam=new T.PerspectiveCamera(30,1,.3,90);S.add(cam);
{const pm=new T.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(),.04).texture;S.environmentIntensity=.38}

/* ---- tekstura plasteliny: odciski palców, wgniecenia, smugi ---- */
function clayTexture(){
  const N=512,h=new Float32Array(N*N),m=new Float32Array(N*N);
  const noise=(g)=>{const a=Array.from({length:g*g},random);return(x,y)=>{x*=g;y*=g;const i=floor(x),j=floor(y),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),q=(a_,b_)=>a[((b_%g)+g)%g*g+((a_%g)+g)%g];return lerp(lerp(q(i,j),q(i+1,j),u),lerp(q(i,j+1),q(i+1,j+1),u),v)}};
  const n1=noise(5),n2=noise(13),n3=noise(70),n4=noise(4),n5=noise(22);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,k=y*N+x;h[k]=n1(u,v)*1.5+n2(u,v)*.75+n3(u,v)*.07;m[k]=n4(u,v)*.6+n5(u,v)*.4}
  for(let f=0;f<17;f++){ // odciski
    const cx=random()*N,cy=random()*N,a=random()*PI,rx=rnd(34,52),ry=rx*1.35,ph=random()*9,wob=rnd(.15,.4);
    for(let y=-72;y<72;y++)for(let x=-72;x<72;x++){
      const u=(x*cos(a)+y*sin(a))/rx,v=(-x*sin(a)+y*cos(a))/ry,d=hypot(u,v);if(d>1)continue;
      const w=(1-d*d),k=((floor(cy+y)+N)%N)*N+(floor(cx+x)+N)%N;
      const r=hypot(u+wob*v*v,v*.8+.25*sin(u*3+ph));
      h[k]+=w*(sin(r*46+ph)*.17-.34);
    }}
  for(let f=0;f<26;f++){ // rysy od narzędzia
    let x=random()*N,y=random()*N,a=random()*7;const L=rnd(20,90);
    for(let i=0;i<L;i++){x+=cos(a);y+=sin(a);a+=rnd(-.06,.06);for(let j=-2;j<3;j++){const k=((floor(y+j*cos(a))+N)%N)*N+(floor(x-j*sin(a))+N)%N;h[k]-=.13*(1-abs(j)/3)}}}
  const d=new Uint16Array(N*N*4),H=T.DataUtils.toHalfFloat;
  for(let i=0;i<N*N;i++){d[i*4]=H(h[i]);d[i*4+1]=H(m[i]);d[i*4+3]=H(1)}
  const t=new T.DataTexture(d,N,N,T.RGBAFormat,T.HalfFloatType);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
const clayT=clayTexture();
const REFL={uRef:{value:null},uRefPV:{value:new T.Matrix4()},uRefK:{value:0},uRefPx:{value:new T.Vector2()}};
function clayMat(scale,depth,rough,opt={},opt2={}){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:0,...opt});
  if(opt2.floor)mat.defines.FLOOR=1;if(opt2.wear)mat.defines.WEAR=1;if(opt2.skin)mat.defines.SKIN=opt2.skin; // różne definicje = osobne programy
  mat.userData.boil={value:new T.Vector2()};
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uClay:{value:clayT},uCS:{value:scale},uCD:{value:depth},uBoil:mat.userData.boil},REFL);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCP;varying vec3 vCN;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCP=position;vCN=normal;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vCP;varying vec3 vCN;varying vec3 vWP;uniform sampler2D uClay,uRef;uniform mat4 uRefPV;uniform float uRefK;uniform vec2 uRefPx;float gWear=0.;uniform float uCS,uCD;uniform vec2 uBoil;
vec2 cuv(vec3 p){vec3 n=abs(vCN);return (n.y>n.x&&n.y>n.z?p.xz:n.x>n.z?p.zy+.37:p.xy+.71)*uCS+uBoil;}`)
    .replace('#include <color_fragment>','#include <color_fragment>\nfloat cm=texture2D(uClay,cuv(vCP)*.6).g;diffuseColor.rgb*=.8+.42*cm;\n#ifdef WEAR\n{float n=texture2D(uClay,vWP.xy*.11+vWP.zy*.13).g,n2=texture2D(uClay,vWP.xy*.6+vWP.zy*.5).g;\nfloat d=smoothstep(1.1,0.,vWP.y)*smoothstep(.3,.75,n2)*.75+smoothstep(.55,.85,n)*.3+smoothstep(.62,.8,n2)*smoothstep(2.6,1.2,vWP.y)*.22;\nif(vWP.z>-9.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.3),clamp(d,0.,.8));}\n#endif\n#ifdef FLOOR\n{float n=texture2D(uClay,vWP.xz*.045).g,n2=texture2D(uClay,vWP.xz*.21+.3).g;float st=texture2D(uClay,vec2(vWP.x*.05+vWP.z*.33,vWP.z*.05-vWP.x*.31)).g;\nfloat path=smoothstep(7.,1.,abs(vWP.z))*.35+smoothstep(4.5,1.,length(vec2(abs(vWP.x)-10.5,vWP.z)))*.6;\ngWear=clamp(smoothstep(.42,.72,n)*(.45+path)+smoothstep(.66,.8,st)*.5,0.,1.);\ndiffuseColor.rgb*=mix(vec3(1.),vec3(.7,.64,.58),gWear*.75)*(.86+.3*n2);}\n#endif')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 px=dFdx(vCP),py=dFdy(vCP);float h=texture2D(uClay,cuv(vCP)).r;
vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float k=1./max(max(length(sx),length(sy)),1e-5);sx*=k;sy*=k;
float hx=(texture2D(uClay,cuv(vCP+px)).r-h)*uCD*k,hy=(texture2D(uClay,cuv(vCP+py)).r-h)*uCD*k;vec3 r1=cross(sy,normal),r2=cross(normal,sx);
float det=dot(sx,r1)*faceDirection;vec3 g=sign(det)*(hx*r1+hy*r2);vec3 nn=abs(det)*normal-g;float l=dot(nn,nn);if(l>1e-9&&l<1e6)normal=nn*inversesqrt(l);}`)
    // jeden piksel NaN rozlałby się przez bloom na cały ekran, więc go tu zatrzymujemy
    .replace('#include <opaque_fragment>',`
#ifdef SKIN
outgoingLight+=diffuseColor.rgb*float(SKIN)*vec3(1.1,.95,.85);
#endif
#ifdef FLOOR
if(uRefK>0.){vec4 rp=uRefPV*vec4(vWP.x,0.,vWP.z,1.);vec2 ru=rp.xy/rp.w*.5+.5;vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);ru+=wn.xz*vec2(.035,.05);
float ct=clamp(dot(normalize(vViewPosition),normal),0.,1.),fr=.09+.91*pow(1.-ct,2.6);vec3 rc=vec3(0.);float ww=0.;
for(int i=0;i<10;i++){float a=float(i)*2.39996,rr=sqrt((float(i)+.5)/10.)*(2.2+gWear*13.);vec3 q=texture2D(uRef,ru+vec2(cos(a),sin(a)*1.9)*rr*uRefPx).rgb;q=min(q,vec3(9.));float w=1./(1.+dot(q,vec3(.25)));rc+=q*w;ww+=w;}
outgoingLight=outgoingLight*(1.-fr*.55)*.86+rc/ww*fr*uRefK*(1.-gWear*.6);}
#endif
#include <opaque_fragment>
{vec3 q=gl_FragColor.rgb;gl_FragColor.rgb=vec3(q.r>=0.&&q.r<60.?q.r:.3,q.g>=0.&&q.g<60.?q.g:.2,q.b>=0.&&q.b<60.?q.b:.1);}`);
  };mat.userData.lite=()=>liteClay(mat,scale,opt,opt2);return mat}
/* tania plastelina do niskiej jakości: światło Lamberta, jeden odczyt tekstury, bez odcisków; barwienie kadru od razu w materiale */
const GRADE={gSh:{value:new T.Vector3(1,1,1)},gHl:{value:new T.Vector3(1,1,1)}};
function liteClay(m,scale,opt,o2){const l=new T.MeshLambertMaterial({vertexColors:m.vertexColors,color:m.color,side:m.side,map:m.map,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity});
  if(scale)l.defines={CLAY:1};if(o2?.floor)l.defines.FLOOR=1;if(o2?.wear)l.defines.WEAR=1;if(o2?.skin)l.defines.SKIN=o2.skin;
  l.onBeforeCompile=s=>{Object.assign(s.uniforms,{uClay:{value:clayT},uCS:{value:scale||1},uBoil:m.userData.boil||{value:new T.Vector2()}},GRADE);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCP,vCN,vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCP=position;vCN=normal;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCP,vCN,vWP;uniform sampler2D uClay;uniform float uCS;uniform vec2 uBoil;uniform vec3 gSh,gHl;')
    .replace('#include <color_fragment>',`#include <color_fragment>
#ifdef CLAY
{vec3 n=abs(vCN);vec2 q=(n.y>n.x&&n.y>n.z?vCP.xz:n.x>n.z?vCP.zy+.37:vCP.xy+.71)*uCS+uBoil;vec4 t=texture2D(uClay,q*.6);diffuseColor.rgb*=.8+.42*t.g+clamp((t.r-1.)*.1,-.06,.06);}
#endif
#ifdef WEAR
{float n=texture2D(uClay,vWP.xy*.11+vWP.zy*.13).g;float d=smoothstep(1.1,0.,vWP.y)*.3+smoothstep(.55,.85,n)*.3;if(vWP.z>-9.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.3),d);}
#endif
#ifdef FLOOR
{float n=texture2D(uClay,vWP.xz*.045).g;diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.73,.68),smoothstep(.42,.72,n));}
#endif`).replace('#include <opaque_fragment>',`
#ifdef SKIN
outgoingLight+=diffuseColor.rgb*float(SKIN)*vec3(1.1,.95,.85);
#endif
#include <opaque_fragment>`).replace('#include <dithering_fragment>',`#include <dithering_fragment>
{vec3 c=gl_FragColor.rgb;float l=dot(c,vec3(.3,.59,.11));c*=mix(gSh,gHl,smoothstep(.12,.7,l));gl_FragColor.rgb=mix(vec3(l),mix(c,c*c*(3.-2.*c),.2),.86)*1.04;}`)};
  l.userData=m.userData;return l}
/* rzadsza siatka: wierzchołki z jednej kostki (o podobnym kierunku) sklejają się w jeden */
function coarse(g,cell){const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,ix=g.index?g.index.array:Array.from({length:p.count},(_,i)=>i),map=new Map(),to=new Uint32Array(p.count),keep=[];
  for(let i=0;i<p.count;i++){const k=[floor(p.getX(i)/cell),floor(p.getY(i)/cell),floor(p.getZ(i)/cell),n.getX(i)>.0,n.getY(i)>.0,n.getZ(i)>.0,c?floor(c.getX(i)*5):0,c?floor(c.getY(i)*5):0].join();let j=map.get(k);if(j===undefined){j=keep.length;map.set(k,j);keep.push(i)}to[i]=j}
  const I=[];for(let i=0;i<ix.length;i+=3){const a=to[ix[i]],b=to[ix[i+1]],d=to[ix[i+2]];if(a!==b&&b!==d&&a!==d)I.push(a,b,d)}
  const cut=a=>{const s=a.itemSize,A=new a.array.constructor(keep.length*s);keep.forEach((q,j)=>{for(let k=0;k<s;k++)A[j*s+k]=a.array[q*s+k]});return new T.BufferAttribute(A,s,a.normalized)};
  const o=new T.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,cut(g.attributes[k]));for(const k in g.morphAttributes)o.morphAttributes[k]=g.morphAttributes[k].map(cut);o.morphTargetsRelative=g.morphTargetsRelative;o.setIndex(I);return o}
/* zamiana materiałów całej sceny w jedną albo drugą stronę */
const litePair=new Map();
function setLite(on){S.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(on){if(!m.isMeshStandardMaterial)return;let l=litePair.get(m);if(!l){l=m.userData.lite?m.userData.lite():liteClay(m);litePair.set(m,l)}o.userData.full=m;o.material=l}else if(o.userData.full){o.material=o.userData.full;o.userData.full=null}})}
const M=clayMat(1.5,.011,.5),W=clayMat(.42,.034,.62,{},{wear:1}),FL=clayMat(.42,.02,.42,{},{floor:1}),B=clayMat(1.8,.012,.45);

/* ---- lepienie: każda bryła dostaje nierówności i kolor, potem sklejamy ---- */
let seed=1;
function lump(geo,color,amp=.012,freq=6){
  geo.deleteAttribute('uv');geo.deleteAttribute('normal');let g=mergeVertices(geo,1e-4);g.computeVertexNormals();
  const p=g.attributes.position,n=g.attributes.normal,s=(seed=(seed*16807)%2147483647)%97,col=new Float32Array(p.count*3),c=new T.Color(color);
  for(let i=0;i<p.count;i++){const x=p.getX(i)*freq+s,y=p.getY(i)*freq+s*1.7,z=p.getZ(i)*freq-s;
    const d=amp*(sin(x*1.1+sin(y*.9)*1.3)+sin(y*1.3+sin(z)*1.2)+sin(z*1.2+sin(x*.8)))*.6;
    p.setXYZ(i,p.getX(i)+n.getX(i)*d,p.getY(i)+n.getY(i)*d,p.getZ(i)+n.getZ(i)*d);col.set([c.r,c.g,c.b],i*3)}
  g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();const m=g.attributes.normal;for(let i=0;i<m.count;i++)if(!(hypot(m.getX(i),m.getY(i),m.getZ(i))>.5))m.setXYZ(i,0,1,0);return g}
const at=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));
const ball=(r,q=18)=>new T.SphereGeometry(r,q,floor(q*.7)),pill=(r,l,q=12)=>new T.CapsuleGeometry(r,l,5,q,4),box=(x,y,z,r=.05,q=2)=>new RoundedBoxGeometry(x,y,z,q,min(r,min(x,y,z)*.49));
const between=(r,a,b,q=8)=>{const A=new T.Vector3(...a),V=new T.Vector3(...b).sub(A),L=V.length();const g=new T.CapsuleGeometry(r,L,3,q,max(1,floor(L*3)));g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),V.clone().normalize()));g.translate(A.x+V.x/2,A.y+V.y/2,A.z+V.z/2);return g};
const tube=(pts,r,closed=false,seg=40)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed),seg,r,8,closed);
const mesh=(parts,mat=M,cast=true)=>{const m=new T.Mesh(mergeGeometries(parts),mat);m.castShadow=cast;m.receiveShadow=true;return m};

const nextSeed=()=>seed=(seed*16807)%2147483647;
export {coarse,GPU,LOWPC,GRADE,setLite,RND,T,mergeGeometries,mergeVertices,nextSeed,$,B,FL,M,PI,R,REFL,S,W,abs,angLerp,at,atan2,ball,between,box,cam,clamp,clayMat,clayT,clayTexture,cos,floor,hypot,lerp,lump,max,mesh,min,pick,pill,random,rnd,sin,tube};
