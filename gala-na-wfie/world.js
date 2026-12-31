import {T,M,PI,S,abs,at,ball,clamp,clayT,cos,floor,hypot,lerp,lump,max,mesh,min,random,rnd,sin} from './core.js';
/* Żywa sala: siatki, liny, kosze, lampy, kurz, ślady na parkiecie, szyby.
   Rzeczy ruchome dostaje z window.HALL (sekcja SALA w index.html), siatki i liny buduje sama.
   ctx: {P,bl,mr,BR,LX,LZ,GW,GH,burst,st,scorer,ql,mood} + opcjonalnie src (stany graczy użyte w tej klatce) i bp ([x,y,z] piłki w tej klatce).
   Wszystko dzieje się na podstawie położeń, więc powtórka odtwarza się tak samo jak gra na żywo. */
const H=1/120; // stały krok fizyki
let C=null,ballG=null,bg=null;

/* ================= MIĘKKIE RZECZY: masy i więzy (Verlet) =================
   Węzły połączone więzami, na nich rozpięte sznurki (rurki). Wierzchołki rurek jadą za węzłami po krzywej Catmulla-Roma. */
class Soft{
  constructor(o){Object.assign(this,{g:9,damp:.985,mem:.004,it:5,floorY:-9,slack:1},o);
    const n=this.n=o.nodes.length;this.p=new Float32Array(n*3);this.q=new Float32Array(n*3);this.r=new Float32Array(n*3);this.w=new Float32Array(n);
    o.nodes.forEach((a,i)=>{this.p.set([a[0],a[1],a[2]],i*3);this.w[i]=a[3]});this.q.set(this.p);
    const E=[];for(const s of o.strands)for(let i=1;i<s.length;i++)E.push(s[i-1],s[i]);
    this.e=new Uint16Array(E);this.l=new Float32Array(E.length/2);
    for(let i=0;i<this.l.length;i++){const a=E[i*2]*3,b=E[i*2+1]*3,p=this.p;this.l[i]=hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])*this.slack}
    // niech siatka najpierw obwiśnie pod własnym ciężarem: to jest jej kształt spoczynkowy
    const m=this.mem,it=this.it;this.mem=0;this.it=14;for(let i=0;i<(o.settle||0);i++)this.sub(H,null);this.mem=m;this.it=it;this.r.set(this.p);this.q.set(this.p);
    this.build(o);this.awake=0;this.write()}
  build(o){const sd=o.sides||4,sub=o.rings||[0,.2,.5,.8],col=new T.Color(o.color),off=[],nor=[],cols=[],idx=[],nd=[],wt=[];let v=0;
    const A=new T.Vector3(),U=new T.Vector3(),V=new T.Vector3(),up=new T.Vector3();
    for(const s of o.strands){let len=0;for(let k=0;k<s.length-1;k++){const a=s[k]*3,b=s[k+1]*3;A.set(this.r[b]-this.r[a],this.r[b+1]-this.r[a+1],this.r[b+2]-this.r[a+2]);const L=A.length();A.normalize();
        up.set(abs(A.y)>.7?1:0,abs(A.y)>.7?0:1,0);U.crossVectors(up,A).normalize();V.crossVectors(A,U);
        const last=k===s.length-2;for(let j=0;j<sub.length+(last?1:0);j++){const t=j<sub.length?sub[j]:1,t2=t*t,t3=t2*t;
          nd.push(s[max(0,k-1)],s[k],s[k+1],s[min(s.length-1,k+2)]);
          wt.push(-.5*t3+t2-.5*t,1.5*t3-2.5*t2+1,-1.5*t3+2*t2+.5*t,.5*t3-.5*t2);
          const knot=t===0||t===1,sh=rnd(.93,1.03);
          for(let i=0;i<sd;i++){const f=i/sd*2*PI,R=o.rad*(o.twist?1+.2*cos(3*f-(len+t*L)*o.twist):knot?o.knot||1:1),x=U.x*cos(f)+V.x*sin(f),y=U.y*cos(f)+V.y*sin(f),z=U.z*cos(f)+V.z*sin(f);
            off.push(x*R,y*R,z*R);nor.push(x,y,z);const c=sh*(o.twist?.86+.2*cos(3*f-(len+t*L)*o.twist):1);cols.push(col.r*c,col.g*c,col.b*c)}
          if(k||j)for(let i=0;i<sd;i++){const i2=(i+1)%sd,a0=v-sd;idx.push(a0+i,a0+i2,v+i,a0+i2,v+i2,v+i)}
          v+=sd}
        len+=L}}
    this.sd=sd;this.nd=new Uint16Array(nd);this.wt=new Float32Array(wt);this.off=new Float32Array(off);
    const g=new T.BufferGeometry();this.pos=new T.BufferAttribute(new Float32Array(v*3),3);this.pos.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.pos);g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(idx);
    this.mesh=new T.Mesh(g,M);this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false}
  sub(h,hit){const{p,q,r,w,n,e,l,mem,damp,floorY}=this,gy=-this.g*h*h;
    for(let i=0,j=0;i<n;i++,j+=3){if(!w[i])continue;
      const x=p[j],y=p[j+1],z=p[j+2];
      p[j]+=(x-q[j])*damp+(r[j]-x)*mem;p[j+1]+=(y-q[j+1])*damp+(r[j+1]-y)*mem+gy;p[j+2]+=(z-q[j+2])*damp+(r[j+2]-z)*mem;
      q[j]=x;q[j+1]=y;q[j+2]=z}
    if(hit)hit(this);
    for(let k=0;k<this.it;k++)for(let i=0;i<l.length;i++){const ia=e[i*2],ib=e[i*2+1],a=ia*3,b=ib*3,s=w[ia]+w[ib];if(!s)continue;
      const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],d2=dx*dx+dy*dy+dz*dz,L=l[i];if(d2<=L*L&&this.rope!==1)continue; // sznurek ciągnie, ale nie pcha
      const d=Math.sqrt(d2)||1e-4,f=(d-L)/d/s,fa=f*w[ia],fb=f*w[ib];
      p[a]+=dx*fa;p[a+1]+=dy*fa;p[a+2]+=dz*fa;p[b]-=dx*fb;p[b+1]-=dy*fb;p[b+2]-=dz*fb}
    if(floorY>-5)for(let j=1;j<n*3;j+=3)if(p[j]<floorY)p[j]=floorY}
  /* dt podzielone na stałe kroki; śpi, gdy nic się nie rusza */
  step(ns,hit){if(this.awake<=0)return;for(let i=0;i<ns;i++){this.k=(i+1)/ns;this.sub(H,hit)}
    this.awake-=ns*H;if(this.awake<=0&&!this.rope){let m=0;const{p,q}=this;for(let i=0;i<p.length;i++)m=max(m,abs(p[i]-q[i]));if(m>1.5e-4)this.awake=.4}
    this.write()}
  wake(s=1.5){this.awake=max(this.awake,s)}
  reset(){this.p.set(this.r);this.q.set(this.r);this.wake(.05)}
  write(){const{p,nd,wt,off,sd}=this,o=this.pos.array;let v=0;
    for(let k=0;k<nd.length;k+=4){const a=nd[k]*3,b=nd[k+1]*3,c=nd[k+2]*3,d=nd[k+3]*3,A=wt[k],B=wt[k+1],E=wt[k+2],D=wt[k+3];
      const x=p[a]*A+p[b]*B+p[c]*E+p[d]*D,y=p[a+1]*A+p[b+1]*B+p[c+1]*E+p[d+1]*D,z=p[a+2]*A+p[b+2]*B+p[c+2]*E+p[d+2]*D;
      for(let i=0;i<sd;i++,v+=3){o[v]=x+off[v];o[v+1]=y+off[v+1];o[v+2]=z+off[v+2]}}
    this.pos.needsUpdate=true}
}

/* ================= WAHADŁA: sztywne rzeczy drgające wokół osi ================= */
const jolts=[];
function pivot(x,y,z,w,zt,...ms){const g=new T.Group();g.position.set(x,y,z);for(const m of ms){m.position.set(-x,-y,-z);g.add(m)}S.add(g);
  const j={g,x,y,z,w,c:2*zt*w,a:0,b:0,va:0,vb:0,cd:0,mx:.2,on:false};jolts.push(j);return j}
const kick=(j,va,vb)=>{j.va+=va;j.vb+=vb;j.on=true};
function joltStep(j,dt){if(j.cd>0)j.cd-=dt;if(!j.on)return false;const n=max(1,Math.ceil(dt/H)),h=dt/n;
  for(let i=0;i<n;i++){j.va+=(-j.w*j.w*j.a-j.c*j.va)*h;j.vb+=(-j.w*j.w*j.b-j.c*j.vb)*h;j.a=clamp(j.a+j.va*h,-j.mx,j.mx);j.b=clamp(j.b+j.vb*h,-j.mx,j.mx)}
  if(abs(j.a)+abs(j.b)+(abs(j.va)+abs(j.vb))/j.w<2e-4){j.a=j.b=j.va=j.vb=0;j.on=false}return true}

/* ================= DROBINKI: T.Points (GTAO pomija punkty, więc nie psują cieni kontaktowych) ================= */
const PVS=`attribute vec4 aC;attribute vec2 aS;varying vec4 vC;varying float vK,vY,vR;uniform float uH;
void main(){vC=aC;vK=aS.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;vY=position.y;vR=aS.x;
gl_PointSize=min(aS.x*projectionMatrix[1][1]*uH*.5/max(gl_Position.w,.1),400.);if(aC.a<=.001)gl_Position=vec4(2.,2.,2.,1.);}`;
const PFS=`varying vec4 vC;varying float vK,vY,vR;uniform vec3 uL;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;vec3 c=vC.rgb;float a=vC.a;
if(vK<.5){float s=1.-r;a*=s*s*smoothstep(0.,.1,vY-p.y*vR*.5);c*=uL;} // miękki pył, wygaszony przy podłodze
else if(vK<1.5){float l=.35+.75*max(0.,dot(vec3(p.x,-p.y,sqrt(1.-r)),vec3(.35,.8,.48)));a*=smoothstep(1.,.75,r);c*=uL*l;} // okruszek plasteliny
else if(vK<2.5){float h=smoothstep(.35,0.,length(p-vec2(-.25,-.35)));a*=.35+.65*h;c=mix(c*uL,uL*2.2,h);} // kropelka z odblaskiem
else{a*=(1.-r);} // pyłek w słońcu
gl_FragColor=vec4(c,a);}`;
const uL={value:new T.Color(1,1,1)};
class Dots{constructor(n){this.n=n;this.i=0;for(const k of['x','y','z','vx','vy','vz','l','L','s','s1','r','g','b','a','k'])this[k]=new Float32Array(n);
    const g=new T.BufferGeometry();this.P=new T.BufferAttribute(new Float32Array(n*3),3);this.C=new T.BufferAttribute(new Float32Array(n*4),4);this.Z=new T.BufferAttribute(new Float32Array(n*2),2);
    for(const a of[this.P,this.C,this.Z])a.setUsage(T.DynamicDrawUsage);g.setAttribute('position',this.P);g.setAttribute('aC',this.C);g.setAttribute('aS',this.Z);
    const m=new T.ShaderMaterial({uniforms:{uH:{value:720},uL},vertexShader:PVS,fragmentShader:PFS,transparent:true,depthWrite:false});
    const o=this.o=new T.Points(g,m);o.frustumCulled=false;o.renderOrder=3;S.add(o);
    o.onBeforeRender=r=>{const t=r.getRenderTarget();m.uniforms.uH.value=t?t.height:r.domElement.height;m.uniformsNeedUpdate=true}}
  add(k,x,y,z,vx,vy,vz,life,s0,s1,c,a){const i=this.i=(this.i+1)%this.n;this.k[i]=k;this.x[i]=x;this.y[i]=y;this.z[i]=z;this.vx[i]=vx;this.vy[i]=vy;this.vz[i]=vz;this.l[i]=this.L[i]=life;this.s[i]=s0;this.s1[i]=s1;this.r[i]=c.r;this.g[i]=c.g;this.b[i]=c.b;this.a[i]=a}
  clear(){this.l.fill(0);this.live=1}}
/* czy punkt leży w smudze światła z okna: cofamy się po promieniu do ściany (z=-8.1) i sprawdzamy, czy trafia w szybę */
function inSun(x,y,z){const k=z+8.1,y0=y+.66*k;if(k<0||y0<4.05||y0>7.7)return 0;const x0=x-.48*k+10.36,i=Math.round(x0/5.18);if(i<0||i>4)return 0;const d=1.95-abs(x0-i*5.18);return clamp(d*4,0,1)*clamp(min(y0-4.05,7.7-y0)*4,0,1)}
const col=c=>new T.Color(c),CD=col('#d8bf98'),CW=col('#fff1da'),CO=col('#a87c50'),CB=col('#b9dcf2'),SKIN=col('#eeb48c'),TEAM=[col('#f6ead6'),col('#ee8a1e')],SUNC=[col('#ffd08a'),col('#b9cdea'),col('#b4c6f2')],tc=new T.Color();
let fx,motes;const MN=420;

/* ================= ŚLADY NA LAKIERZE ================= */
const SN=220;let sm,smI=0;const smL=new Float32Array(SN),smA=new Float32Array(SN*2);
/* przezroczyste siatki trójkątów nie mogą trafić do przebiegu normalnych GTAO (tam podmieniany jest materiał): wtedy rysują zero trójkątów */
const noAO=m=>{m.onBeforeRender=(r,s,c,g,mat)=>g.setDrawRange(0,mat===m.material?Infinity:0);return m};
function smearInit(){const W=64,L=256,d=new Uint8Array(W*L*4),row=new Float32Array(W),dk=new Uint8Array(W);let v=0,dn=0;for(let i=0;i<W;i++){if(random()<.45){v=random()<.35?.12:rnd(.45,1);dn=random()<.42?1:0}row[i]=v;dk[i]=dn}
  for(let y=0;y<L;y++)for(let x=0;x<W;x++){const u=x/(W-1),e=min(1,min(u,1-u)*5),n=.62+.38*sin(y/L*2*PI*3+x*.21)*sin(y/L*2*PI*5+x*.5),k=(y*W+x)*4;{const q=dk[x];d[k]=q?84:255;d[k+1]=q?50:255;d[k+2]=q?28:255} /* rysy na przemian jasne i ciemne, żeby ślad było widać i w słońcu, i w cieniu */ d[k+3]=255*clamp(e*(row[x]*.75+(row[(x+1)%W]+row[(x+W-1)%W])*.25)*n*(.85+random()*.3),0,1)}
  const t=new T.DataTexture(d,W,L);t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;
  const g=new T.BufferGeometry(),nor=new Float32Array(SN*12),ix=[];for(let i=0;i<SN;i++){for(let k=0;k<4;k++)nor[i*12+k*3+1]=1;ix.push(i*4,i*4+2,i*4+1,i*4+1,i*4+2,i*4+3)}
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(SN*12),3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(SN*8),2));g.setAttribute('color',new T.BufferAttribute(new Float32Array(SN*16),4));g.setIndex(ix);
  sm=noAO(new T.Mesh(g,new T.MeshStandardMaterial({map:t,vertexColors:true,transparent:true,depthWrite:false,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));sm.receiveShadow=true;sm.frustumCulled=false;sm.visible=false;S.add(sm)}
/* odcinek śladu od (x0,z0) do (x1,z1); a0,a1 – krycie na końcach */
function smear(x0,z0,x1,z1,w,v0,a0,a1,life,c){const g=sm.geometry,i=smI=(smI+1)%SN,p=g.attributes.position,u=g.attributes.uv,q=g.attributes.color,L=hypot(x1-x0,z1-z0)||1,nx=(z1-z0)/L*w/2,nz=-(x1-x0)/L*w/2,y=.026;
  p.setXYZ(i*4,x0-nx,y,z0-nz);p.setXYZ(i*4+1,x0+nx,y,z0+nz);p.setXYZ(i*4+2,x1-nx,y,z1-nz);p.setXYZ(i*4+3,x1+nx,y,z1+nz);
  for(let k=0;k<4;k++){u.setXY(i*4+k,k&1,v0+(k>1?L*.8:0));q.setXYZW(i*4+k,c.r,c.g,c.b,0)}
  smA[i*2]=a0;smA[i*2+1]=a1;smL[i]=life;p.needsUpdate=u.needsUpdate=true;sm.visible=true}
function smearStep(dt){if(!sm.visible)return;const q=sm.geometry.attributes.color,o=q.array;let any=false;
  for(let i=0;i<SN;i++){if(smL[i]<=0)continue;smL[i]-=dt;any=true;const f=clamp(smL[i]/3,0,1),k=i*16;o[k+3]=o[k+7]=smA[i*2]*f;o[k+11]=o[k+15]=smA[i*2+1]*f}
  q.needsUpdate=true;sm.visible=any}

/* ================= SZYBY: krople w ulewie, szron zimą ================= */
let panes;
function panesInit(){const g=new T.PlaneGeometry(3.98,3.7),p=[];for(let i=0;i<5;i++){const h=g.clone();h.translate(-10.36+i*5.18,5.86,-8.24);const a=new Float32Array(4).fill(i);h.setAttribute('aI',new T.BufferAttribute(a,1));p.push(h)}
  const G=new T.BufferGeometry(),P=[],U=[],I=[],X=[];p.forEach((h,i)=>{P.push(...h.attributes.position.array);U.push(...h.attributes.uv.array);I.push(...h.attributes.aI.array);for(const k of h.index.array)X.push(k+i*4)});
  G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('uv',new T.Float32BufferAttribute(U,2));G.setAttribute('aI',new T.Float32BufferAttribute(I,1));G.setIndex(X);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tm:{value:0},md:{value:0},nz:{value:clayT},uL},vertexShader:'attribute float aI;varying vec2 u;varying float vI;void main(){u=uv;vI=aI;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 u;varying float vI;uniform float tm,md;uniform sampler2D nz;uniform vec3 uL;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
/* warstwa kropel: x = blask, y = cień, z = mokry ślad */
vec3 drops(vec2 p,float s,float sp){p*=vec2(s,s*.32);float c=floor(p.x),r=h1(vec2(c,vI+s));p.y+=tm*sp*(.5+r)+r*9.;p.y+=.28*sin(tm*(.6+r)+r*40.);
 float rw=floor(p.y),q=h1(vec2(c+vI*7.,rw));vec2 f=vec2(fract(p.x)-.5,fract(p.y)-.35);if(q<.45)return vec3(0.);
 f.x+=.22*sin(p.y*5.+r*30.)*.6+(q-.7)*.5;vec2 d=f*vec2(1.,3.1);float R=.1+.13*q,l=length(d);
 float body=smoothstep(R,R*.7,l),hi=smoothstep(R*.5,0.,length(d-vec2(-.3,.35)*R)),dk=body*smoothstep(-.2,1.,d.y/R);
 float tr=smoothstep(R*.45,0.,abs(f.x))*smoothstep(0.,.05,f.y)*smoothstep(.62,.1,f.y);return vec3(hi+body*.25*smoothstep(.4,-1.,d.y/R),dk,tr);}
void main(){vec2 e=min(u,1.-u)*vec2(3.98,3.7);vec2 m=vec2(abs(u.x-.5)*3.98,abs(u.y-.675)*3.7);
 if(md<1.5){vec3 a=drops(u*vec2(3.98,3.7),5.,.55),b=drops(u*vec2(3.98,3.7)+3.7,9.,.3);vec2 sg=u*vec2(110.,102.),sf=fract(sg)-.5;float sr=h1(floor(sg)+vI),st=step(.72,sr)*smoothstep(.34,.12,length(sf-(sr-.86)*1.2))*.22;
  float hi=a.x+b.x*.7,dk=a.y+b.y*.7,tr=a.z*.16+b.z*.08+st;float al=clamp(hi*.85+dk*.45+tr,0.,.9);gl_FragColor=vec4(mix(vec3(.05,.08,.12),vec3(1.05,1.25,1.5),clamp((hi+tr*.7)/(hi+dk+tr+.001),0.,1.)),al);}
 else{float n=texture2D(nz,u*.55+vI*.21).g,n2=texture2D(nz,u*2.1+vI*.4).g,n3=texture2D(nz,u*vec2(7.,9.)+n2*.5).g,n4=texture2D(nz,u*vec2(17.,13.)-n2*.7).g;
  float d=min(min(e.x,e.y),min(m.x,m.y)*2.4),f=smoothstep(.55,0.,d-(n-.5)*.8);
  float ig=pow(1.-abs(n3*2.-1.),5.)*.7+pow(1.-abs(n4*2.-1.),7.)*.6;float al=f*(.22+.6*ig)*(.6+.8*n2)+f*f*.18+.04; // igiełki szronu gęstniejące ku ramie
  gl_FragColor=vec4(mix(vec3(.36,.5,.82),vec3(.85,.98,1.2),clamp(ig*f*1.4,0.,1.)),clamp(al,0.,.72));}}`});
  panes=noAO(new T.Mesh(G,m));panes.visible=false;panes.renderOrder=2;S.add(panes)}

/* ================= BUDOWA ================= */
const nets=[],ropes=[],hoops=[],goals=[],props=[];let lamps=[],trees=null;const LM=new T.Matrix4(),LQ=new T.Quaternion(),LE=new T.Euler(),LV=new T.Vector3(),L1=new T.Vector3(1,1,1);
function goalNet(s){const{LX,GW,GH}=C,D=.95,nodes=[],st=[],NZ=19,NR=3,NB=10,NV=NR+NB+1,id=(i,j)=>j*NZ+i;
  // dach i tył jako jeden płat od poprzeczki do podłogi
  for(let j=0;j<NV;j++)for(let i=0;i<NZ;i++){const z=lerp(-GW,GW,i/(NZ-1)),k=j<=NR?j/NR:(j-NR)/NB,x=j<=NR?lerp(0,D-.25,k):lerp(D-.25,D,k),y=j<=NR?lerp(GH,GH-.1,k):lerp(GH-.1,.045,k);nodes.push([s*(LX+x),y,z,j===0||i===0||i===NZ-1?0:j===NV-1?0:1])}
  for(let j=1;j<NV;j++)st.push(Array.from({length:NZ},(_,i)=>id(i,j)));for(let i=1;i<NZ-1;i++)st.push(Array.from({length:NV},(_,j)=>id(i,j)));
  // boki
  const nb=nodes.length;for(const zs of[-1,1]){const b=nodes.length,NX=5,NY=11,k=(i,j)=>b+j*NX+i;
    for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const f=j/(NY-1),X=lerp(D,D-.25,f);nodes.push([s*(LX+X*i/(NX-1)),lerp(.05,GH-.1*i/(NX-1),f),zs*GW,i===0||i===NX-1||j===0||j===NY-1?0:1])}
    for(let j=1;j<NY-1;j++)st.push(Array.from({length:NX},(_,i)=>k(i,j)));for(let i=1;i<NX-1;i++)st.push(Array.from({length:NY},(_,j)=>k(i,j)))}
  const n=new Soft({nodes,strands:st,rad:.0125,knot:1.75,color:'#f7efdc',slack:1.012,g:5,settle:300,floorY:.02,damp:.985,mem:.003});for(let i=1;i<NZ-1;i++)n.w[id(i,NV-1)]=.3; // dolny brzeg leży luzem, ale ciężej
  n.s=s;n.nb=nb;n.roof=NZ*NR;return n}
function rope(x){const nodes=[],n=15;for(let i=0;i<n;i++)nodes.push([x+sin(i)*.012,10.1-i*.65,-7.6,i?1:0]);
  const r=new Soft({nodes,strands:[nodes.map((_,i)=>i)],rad:.062,sides:9,rings:[0,.167,.333,.5,.667,.833],twist:24,color:'#dcc08a',rope:1,g:15,damp:.9968,mem:0,it:14});
  r.w[n-1]=.45;r.x=x;r.end=(n-1)*3;r.knob=mesh([at(lump(ball(.13,14),'#c9a468',.01,8)),at(lump(new T.TorusGeometry(.075,.03,6,14),'#a8442f',.004,8),0,.13,0,PI/2)]);S.add(r.mesh,r.knob);r.awake=1e9;return r}
function hoopNet(s){const x=s*(13.2-.75),K=12,R=6,nodes=[],st=[];for(let r=0;r<R;r++)for(let k=0;k<K;k++){const a=(k+r*.5)/K*2*PI,q=lerp(.41,.23,(r/(R-1))**.7);nodes.push([x+cos(a)*q,4.14-r*.128,sin(a)*q,r?1:0])}
  for(let k=0;k<K;k++){st.push(Array.from({length:R},(_,r)=>r*K+k));st.push(Array.from({length:R},(_,r)=>r*K+(k-r+K)%K))}
  return new Soft({nodes,strands:st,rad:.0165,knot:1.4,rings:[0,.25,.5,.75],color:'#fff8ea',g:3,mem:.006,damp:.988,it:4})}

function worldInit(ctx){C=ctx;const A=window.HALL;ballG=S.children.find(o=>o.isGroup&&o.children[0]===window.GAME?.bg)||null;
  fx=new Dots(460);motes=new Dots(MN);for(let i=0;i<MN;i++){motes.x[i]=rnd(-13,13);motes.y[i]=random()**1.4*6.5+.05;motes.z[i]=rnd(-7.6,8);motes.s[i]=rnd(.016,.036);motes.a[i]=random()*6.28;motes.k[i]=3}
  smearInit();panesInit();if(!A)return;
  A.goals.forEach((m,i)=>{const s=i?1:-1,n=goalNet(s),j=pivot(s*C.LX,0,0,31,.055,m,n.mesh);j.mx=.03;nets.push(n);goals.push(j)});
  A.hoops.forEach((m,i)=>{const s=i?1:-1,n=hoopNet(s),j=pivot(s*13.45,4.6,0,23,.05,m,n.mesh);j.mx=.05;j.n=n;hoops.push(j)});
  ropes.push(rope(-6.2),rope(6.2));
  A.ladders.forEach((m,i)=>{const j=pivot([-10.6,-8.3,8.3,10.6][i],1.8,-8.05,46,.07,m);j.mx=.02;props.push({j,r:1.1,f:.045})});
  A.balls.forEach((m,i)=>{const p=[[-11.4,-7.4],[-10.8,-7.5],[11,-7.45]][i],j=pivot(p[0],.25,p[1],5.5,.16,m);j.mx=.17;j.roll=1;props.push({j,r:.62,f:.13})});
  A.mats.forEach(m=>{const j=pivot(12.1,0,-5.6,15,.13,m);j.mx=.05;j.sq=1;props.push({j,r:1.25,f:.06})});
  if(A.trees){trees={m:A.trees,r:A.trees.geometry.attributes.position.array.slice(),t:-1};A.trees.geometry.attributes.position.setUsage(T.DynamicDrawUsage);S.add(A.trees)}
  if(A.lamps){lamps=A.lamps.map(([x,z])=>({x,z,a:0,b:0,va:0,vb:0,f:1}));A.shades.frustumCulled=A.bulbs.frustumCulled=false;for(let i=0;i<lamps.length;i++)A.bulbs.setColorAt(i,tc.setRGB(1,1,1));lampStep(0,0)}}

/* ================= RUCH ================= */
/* lampy: długie wahadła; żarówka mruga po grzmocie, a kierunek światła lekko płynie za ich wychyleniem */
let blink=0;
function lampStep(dt,t){const A=window.HALL;let sx=0,sz=0;lamps.forEach((l,i)=>{
    l.va+=(-2.85*l.a-.16*l.va+sin(t*.5+i*1.7)*.006)*dt;l.vb+=(-2.85*l.b-.16*l.vb+cos(t*.43+i*2.1)*.006)*dt;l.a+=l.va*dt;l.b+=l.vb*dt;sx+=l.b;sz-=l.a;
    LM.compose(LV.set(l.x,11,l.z),LQ.setFromEuler(LE.set(l.a,0,l.b)),L1);A.shades.setMatrixAt(i,LM);A.bulbs.setMatrixAt(i,LM);
    if(blink>0||l.f<1){l.f=blink>0?.45+.55*abs(sin(t*31+i*2.3)*sin(t*17+i)):1;A.bulbs.setColorAt(i,tc.setScalar(l.f));A.bulbs.instanceColor.needsUpdate=true}});
  if(blink>0)blink-=dt;A.shades.instanceMatrix.needsUpdate=A.bulbs.instanceMatrix.needsUpdate=true;if(A.lampL)A.lampL.target.position.set(sx*1.6,0,sz*1.6)}
function shakeLamps(x,z,f){for(const l of lamps){const dx=l.x-x,dz=l.z-z,d=hypot(dx,dz)||1,k=f/(1+d*.28);l.va+=dz/d*k+rnd(-.3,.3)*k;l.vb-=dx/d*k+rnd(-.3,.3)*k}}

/* piłka „widoczna": w bramce leci dalej za punkt, w którym zatrzymuje ją kod gry, i dopiero siatka ją wyhamowuje.
   Różnicę dajemy na bg (dziecko ballG), więc rozgrywka jej nie widzi. */
const B={x:0,y:.2,z:0,px:0,py:.2,pz:0,vx:0,vy:0,vz:0,ax:0,ay:0,az:0,acc:0,on:false,s:1,X:0,Z:0,ux:0,uz:0,t:0,ox:0,oz:0,hit:false,new:true,wc:0};
const lx={x:0,y:0,z:0}; // poprzednie położenie widocznej piłki
function ballTrack(bx,by,bz,dt){
  B.px=B.x+B.ox;B.py=B.y;B.pz=B.z+B.oz;const jump=hypot(bx-B.x,by-B.y,bz-B.z);
  if(B.new||jump>max(1.6,dt*60)){B.x=B.ax=B.px=bx;B.y=B.ay=B.py=by;B.z=B.az=B.pz=bz;B.vx=B.vy=B.vz=B.ox=B.oz=B.acc=0;B.on=B.new=false;return}
  // w powtórce położenie może stać przez klatkę, dlatego prędkość liczymy dopiero, gdy się zmieni
  const pvx=B.vx,pvy=B.vy,pvz=B.vz;B.acc+=dt;const dx=bx-B.ax,dy=by-B.ay,dz=bz-B.az;let upd=false;if(hypot(dx,dy,dz)>1e-4){upd=true;B.vx=dx/B.acc;B.vy=dy/B.acc;B.vz=dz/B.acc;B.ax=bx;B.ay=by;B.az=bz;B.acc=0}else if(B.acc>.12)B.vx=B.vy=B.vz=0;
  B.x=bx;B.y=by;B.z=bz;const s=bx>0?1:-1,X=abs(bx),{LX,GW,GH}=C;
  if(!B.on&&X>LX+C.BR*.6&&X<LX+.9&&abs(bz)<GW&&by<GH){const u=max(s*pvx,s*B.vx);if(u>2){B.on=true;B.hit=false;B.t=0;B.s=s;B.X=X;B.Z=bz;B.ux=min(u,22);B.uz=abs(pvz)>abs(B.vz)?pvz:B.vz}}
  if(B.on){B.t+=dt;const n=max(1,Math.ceil(dt/(H/2))),h=dt/n,lim=LX+.75-by*.1,base=X;
    for(let i=0;i<n;i++){const pen=B.X-lim;if(pen>0&&!B.hit){B.hit=true;netHit(s,by,B.Z,B.ux,B.uz)}
      if(pen>0){B.ux-=(pen*330*(1+(pen/.32)**2)+B.ux*11)*h;B.uz-=B.uz*14*h}
      if(B.hit&&base>lim-.35||B.t>.5){const k=pen>0?18:60;B.ux-=((B.X-base)*k+B.ux*(pen>0?0:9))*h;B.uz-=((B.Z-bz)*60+B.uz*14)*h}
      B.X+=B.ux*h;B.Z=clamp(B.Z+B.uz*h,-GW+.14,GW-.14)}
    if(B.X<base){B.X=base;if(B.ux<0)B.ux=0}
    B.ox=s*(B.X-base);B.oz=B.Z-bz;if(B.t>.25&&abs(B.ox)+abs(B.oz)<.004||B.t>3){B.on=false;B.ox=B.oz=0}}
  return upd?pvx:NaN}
/* fala po siatce od miejsca uderzenia */
function netHit(s,y,z,u,uz){const n=nets[s>0?1:0];if(!n)return;n.wake(2.5);const a=min(u,22)*H*.32;for(let i=0,j=0;i<n.nb;i++,j+=3)if(n.w[i]){const d2=(n.p[j+1]-y)**2+(n.p[j+2]-z)**2;n.q[j]-=s*a*Math.exp(-d2*3.5)}
  const g=goals[s>0?1:0];kick(g,0,-s*u*.012);for(let i=0;i<5;i++)fx.add(0,s*(C.LX+.95),y+rnd(-.2,.2),z+rnd(-.3,.3),rnd(-.3,.3),rnd(-.1,.3),rnd(-.5,.5),rnd(.5,.9),.08,.4,CD,.05)}
/* piłka wypycha węzły siatki; k = ułamek klatki */
const RB=.222;
function pushNet(n){const k=n.k,bx=lerp(B.px,B.x+B.ox,k),by=lerp(B.py,B.y,k),bz=lerp(B.pz,B.z+B.oz,k),s=n.s,{LX,GW,GH}=C,X=s*bx,p=n.p;if(X<LX-.3||abs(bz)>GW+.5||by>GH+.5)return;
  const inside=abs(bz)<GW-.02&&by<GH&&X>LX-.05;
  for(let i=0,j=0;i<n.n;i++,j+=3){if(!n.w[i])continue;const dx=p[j]-bx,dy=p[j+1]-by,dz=p[j+2]-bz;
    if(inside&&i<n.nb&&i>=n.roof){const l=dy*dy+dz*dz;if(l<RB*RB){const m=Math.sqrt(RB*RB-l)+X;if(s*p[j]<m)p[j]=s*m}}
    else if(inside&&i>=n.nb){if(p[j+2]*bz>0){const l=dx*dx+dy*dy;if(l<RB*RB){const m=Math.sqrt(RB*RB-l)+abs(bz),g=bz>0?1:-1;if(g*p[j+2]<m)p[j+2]=g*m}}}
    else{const d2=dx*dx+dy*dy+dz*dz;if(d2<RB*RB){const f=RB/(Math.sqrt(d2)||1)-1;p[j]+=dx*f;p[j+1]+=dy*f;p[j+2]+=dz*f}}}}
function pushRope(r){const k=r.k,bx=lerp(B.px,B.x,k),by=lerp(B.py,B.y,k),bz=lerp(B.pz,B.z,k),p=r.p;if(abs(bx-r.x)<1.6&&bz<-6)for(let j=3;j<p.length;j+=3){const e=j===r.end,R=e?.33:.27,dx=p[j]-bx,dy=clamp(by-p[j+1],-.33,.33)+p[j+1]-by,dz=p[j+2]-bz,d2=dx*dx+dy*dy+dz*dz;if(d2<R*R){const f=(R/(Math.sqrt(d2)||1)-1)*.2;p[j]+=dx*f;p[j+2]+=dz*f}}
  for(let j=3;j<p.length;j+=3)if(p[j+2]<-7.8)p[j+2]=-7.8} // ściana za liną
/* rozbujanie liny: im niżej, tym mocniej */
const swing=(r,vx,vz,y=.8)=>{const p=r.p;for(let j=3;j<p.length;j+=3){const k=Math.exp(-max(0,p[j+1]-y)*.55);r.q[j]-=vx*H*k;r.q[j+2]-=vz*H*k}};
function hoopShake(j,f){kick(j,rnd(-.3,.3)*f,f*(random()<.5?1:-1));const n=j.n,a=f*H*2.2,x=rnd(-1,1),z=rnd(-1,1);n.wake(2.5);for(let i=0;i<n.n;i++)if(n.w[i]){n.q[i*3]-=a*x;n.q[i*3+1]-=a*.8;n.q[i*3+2]-=a*z}}

/* ---- uderzenia ---- */
function wallHit(x,y,z,v){const f=clamp(v/16,.2,1.2),ez=abs(z)>7.6,sx=x>0?1:-1;
  shakeLamps(x,z,f*.16);const nx=ez?0:-sx,nz=ez?-Math.sign(z):0,m=C.ql>1?1:.5;
  for(let i=0;i<9*f*m;i++)fx.add(0,x+nx*.12+rnd(-.1,.1),y+rnd(-.1,.12),z+nz*.12+rnd(-.1,.1),nx*rnd(.2,1.1)+(ez?rnd(-.8,.8):0),rnd(-.2,.7),nz*rnd(.2,1.1)+(ez?0:rnd(-.8,.8)),rnd(.8,1.6),.14,rnd(.5,1),CD,.34*f);
  for(let i=0;i<34*f*m;i++)fx.add(3,x+rnd(-.5,.5)+nx*.3,y+rnd(-.3,.8),z+rnd(-.5,.5)+nz*.3,nx*rnd(.1,1.5)+rnd(-.5,.5),rnd(0,1.1),nz*rnd(.1,1.7)+rnd(-.5,.5),rnd(2.5,4.5),rnd(.018,.034),0,CW,1);
  if(!ez&&abs(z)<3&&hoops.length)hoopShake(hoops[x>0?1:0],f*.35*clamp(y/2,.3,1.4))}
function postHit(x,y,z,v){const i=x>0?1:0,s=i?1:-1,n=nets[i],f=clamp(v/15,.3,1.2);if(!n)return;kick(goals[i],Math.sign(z||1)*(abs(z)>C.GW-.3?.12:0)*f,-s*.62*f);n.wake(2);
  for(let k=0,j=0;k<n.n;k++,j+=3)if(n.w[k]){const d=hypot(n.p[j]-x,n.p[j+1]-y,n.p[j+2]-z),a=H*f*1.5*Math.exp(-d*.7)*cos(d*5);n.q[j]-=s*a;n.q[j+1]+=a*.5;n.q[j+2]-=a*.4}
  if(hoops[i])hoopShake(hoops[i],.3*f);shakeLamps(x,z,.03*f);
  for(let k=0;k<6;k++)fx.add(0,x,y+rnd(-.1,.1),z,rnd(-.7,.7),rnd(-.2,.5),rnd(-.7,.7),rnd(.4,.8),.08,.42,CW,.16)}
function crash(x,z,vx,vz,c){const m=C.ql>1?1:.5; // zderzenie: kropelki potu, okruszki, kłąb kurzu przy podłodze
  for(let i=0;i<9*m;i++){const a=random()*6.28,q=rnd(.5,1.9);fx.add(2,x+cos(a)*.15,rnd(.75,1.25),z+sin(a)*.15,cos(a)*q+vx*.35,rnd(.6,2.4),sin(a)*q+vz*.35,1.2,rnd(.03,.055),.02,CB,.9)}
  for(let i=0;i<9*m;i++){const a=random()*6.28,q=rnd(.4,1.6);fx.add(1,x+cos(a)*.18,rnd(.15,.7),z+sin(a)*.18,cos(a)*q+vx*.4,rnd(.5,2),sin(a)*q+vz*.4,rnd(1.4,2.6),rnd(.03,.065),0,random()<.4?SKIN:c,1)}
  for(let i=0;i<8*m;i++){const a=random()*6.28;fx.add(0,x+cos(a)*.25,.1,z+sin(a)*.25,cos(a)*rnd(.5,1.2)+vx*.2,rnd(.1,.45),sin(a)*rnd(.5,1.2)+vz*.2,rnd(.7,1.3),.16,rnd(.6,1),CD,.2)}}

/* ---- buty na parkiecie: wszystko z zapisu ruchu, więc działa też w powtórce ---- */
const tr=Array.from({length:10},()=>({x:0,z:0,vx:0,vz:0,act:'',e:0,sx:0,sz:0,sl:0,sa:0,on:false,new:true,wk:0}));
function feet(dt){const src=C.src||(C.st==='replay'?null:C.P);if(!src)return;const lo=C.ql<=1;
  for(let i=0;i<C.P.length;i++){const s=src[i],q=tr[i],d=hypot(s.x-q.x,s.z-q.z);if(q.new||d>max(.8,dt*25)){q.x=s.x;q.z=s.z;q.vx=q.vz=q.e=0;q.act=s.act;q.on=q.new=false;continue}
    const k=1-Math.exp(-dt*18),ovx=q.vx,ovz=q.vz;q.vx+=((s.x-q.x)/dt-q.vx)*k;q.vz+=((s.z-q.z)/dt-q.vz)*k;q.x=s.x;q.z=s.z;const sp=hypot(q.vx,q.vz),ux=sp>.1?q.vx/sp:sin(s.ang),uz=sp>.1?q.vz/sp:cos(s.ang),st=s.act!==q.act;q.act=s.act;
    // wślizg i padnięcie: ciągła smuga i kurz spod biodra
    const sl=s.act==='slide'||(s.act==='dive'&&s.at>.32)||(s.act==='fall'&&s.at>.25);
    if(sl&&sp>.6){if(!q.on){q.on=true;q.sx=s.x;q.sz=s.z;q.sl=random();q.sa=0}
      const L=hypot(s.x-q.sx,s.z-q.sz);if(L>.11){const a=clamp(sp/6,0,1)*(s.act==='slide'?.85:.5);smear(q.sx,q.sz,s.x,s.z,s.act==='slide'?.4:.5,q.sl,q.sa,a,7,CW);q.sl+=L*.8;q.sa=a;q.sx=s.x;q.sz=s.z}
      q.e+=dt*sp*(lo?4:7);while(q.e>1){q.e--;const n=random()-.5;fx.add(0,s.x+ux*.2-uz*n*.5,.1,s.z+uz*.2+ux*n*.5,q.vx*.28-uz*n*1.6,rnd(.1,.55),q.vz*.28+ux*n*1.6,rnd(.7,1.3),.14,rnd(.5,.95),CD,.34);
        if(random()<.55)fx.add(1,s.x+ux*.35,.06,s.z+uz*.35,q.vx*rnd(.3,.8)-uz*n*2.4,rnd(.5,1.7),q.vz*rnd(.3,.8)+ux*n*2.4,rnd(.8,1.6),rnd(.026,.055),0,random()<.3?TEAM[i>3?1:0]:CO,1)}}
    else{q.on=false;
      if(st&&(s.act==='cut'||s.act==='feint')&&hypot(ovx,ovz)>1.5){const v=hypot(ovx,ovz),X=ovx/v,Z=ovz/v; // zaparcie się butem: krótki ślad i drobinki w stronę starego biegu
        const fx0=s.x+X*.16,fz=s.z+Z*.16;smear(fx0-X*.22,fz-Z*.22,fx0+X*.12,fz+Z*.12,.1,random(),.1,.62,5,CO);
        for(let n=0;n<(lo?3:7);n++)fx.add(1,fx0+X*.12,.05,fz+Z*.12,X*rnd(.8,2.6)+rnd(-.6,.6),rnd(.5,1.7),Z*rnd(.8,2.6)+rnd(-.6,.6),rnd(.8,1.5),rnd(.026,.05),0,CO,1);
        for(let n=0;n<(lo?2:5);n++)fx.add(0,fx0,.09,fz,X*rnd(.4,1.5)+rnd(-.4,.4),rnd(.1,.4),Z*rnd(.4,1.5)+rnd(-.4,.4),rnd(.55,1),.12,rnd(.42,.75),CD,.32)}
      else if(!s.act){const br=s.acc<-.09&&sp>1.4;q.e+=dt*(br?16:sp>4.2?2.2:0)*(lo?.5:1);while(q.e>1){q.e--; // hamowanie i zwykłe odbicia w biegu
          fx.add(0,s.x+(br?ux*.15:-ux*.1)+rnd(-.1,.1),.08,s.z+(br?uz*.15:-uz*.1)+rnd(-.1,.1),ux*(br?1.1:-.2),rnd(.08,.3),uz*(br?1.1:-.2),rnd(.45,.85),.1,rnd(.32,.55),CD,br?.2:.09);
          if(br&&random()<.6)fx.add(1,s.x+ux*.2,.05,s.z+uz*.2,ux*rnd(.6,2)+rnd(-.4,.4),rnd(.4,1.3),uz*rnd(.6,2)+rnd(-.4,.4),rnd(.7,1.3),rnd(.024,.044),0,CO,1)}}}
    if(C.st==='replay'&&st&&s.act==='fall')crash(s.x,s.z,ovx,ovz,TEAM[i>3?1:0]);
    for(const r of ropes){const dx=s.x-r.x;if(s.z<-5.9&&abs(dx)<.75&&sp>.8)swing(r,q.vx*dt*1.6,-abs(q.vz)*dt*.5-dt*.5*sp)}}
  const m=C.mr;for(const r of ropes)if(abs(m.x-r.x)<.45&&m.sp>.5&&C.st!=='replay')swing(r,(m.ang>0?1:-1)*m.sp*dt*1.3,-dt*.8)}

/* smuga za mocno kopniętą piłką: gęsty rząd miękkich, szybko gasnących punktów */
let trailD=0;
function trail(dt){const X=B.x+B.ox,Z=B.z+B.oz,d=hypot(X-B.px,B.y-B.py,Z-B.pz),v=d/dt;if(v<11||v>45){trailD=0;return}const a=clamp((v-11)/9,0,1),st=C.ql>1?.07:.15;
  for(trailD+=d;trailD>st;trailD-=st){const k=1-trailD/d;if(k<0)continue;fx.add(0,lerp(B.px,X,k),lerp(B.py,B.y,k),lerp(B.pz,Z,k),0,0,0,.24,.36,.12,CW,.2*a*(st/.09))}}

/* fizyka i rysunek drobinek */
function fxStep(dt,t){const F=fx,{P,C:Q,Z}=F,p=P.array,c=Q.array,z=Z.array,sc=SUNC[C.mood];let live=0;
  for(let i=0,j=0,k=0;i<F.n;i++,j+=3,k+=4){if(F.l[i]<=0){c[k+3]=0;continue}live++;F.l[i]-=dt;const ty=F.k[i],u=1-F.l[i]/F.L[i];
    if(ty===1||ty===2){F.vy[i]-=(ty===1?10:9)*dt;if(F.y[i]<.03&&F.vy[i]<0){if(ty===2){F.l[i]=min(F.l[i],.12);F.vx[i]=F.vz[i]=F.vy[i]=0}else{F.y[i]=.03;F.vy[i]*=-.32;F.vx[i]*=.55;F.vz[i]*=.55}}}
    else{const d=Math.exp(-dt*(ty===3?1.5:3.2));F.vx[i]*=d;F.vz[i]*=d;F.vy[i]=F.vy[i]*d+(ty===3?-.03*dt:.02*dt)}
    F.x[i]+=F.vx[i]*dt;F.y[i]=max(.02,F.y[i]+F.vy[i]*dt);F.z[i]+=F.vz[i]*dt;
    p[j]=F.x[i];p[j+1]=F.y[i];p[j+2]=F.z[i];let r=F.r[i],g=F.g[i],b=F.b[i],a=F.a[i];
    if(ty===0){z[i*2]=lerp(F.s[i],F.s1[i],1-(1-u)*(1-u));const s=1+1.1*inSun(F.x[i],F.y[i],F.z[i])*(C.mood?.3:1);r*=s;g*=s;b*=s;a*=(1-u)*min(1,u*12+.3)} // w słońcu pył świeci
    else if(ty===3){z[i*2]=F.s[i];const s=.12+2.6*inSun(F.x[i],F.y[i],F.z[i])*(C.mood?.35:1);r=sc.r*s;g=sc.g*s;b=sc.b*s;a=min(1,(1-u)*2)*min(1,u*8)*.8}
    else{z[i*2]=F.s[i]*min(1,F.l[i]*4);a*=min(1,F.l[i]*6)}
    z[i*2+1]=ty;c[k]=r;c[k+1]=g;c[k+2]=b;c[k+3]=a}
  F.o.visible=live>0;if(live||F.live)P.needsUpdate=Q.needsUpdate=Z.needsUpdate=true;F.live=live}
/* kurz w powietrzu: wisi, a biegnący i piłka porywają go i zawijają za sobą */
function motesStep(dt,t){const F=motes,n=C.ql>1?MN:MN>>1,p=F.P.array,c=F.C.array,z=F.Z.array,sc=SUNC[C.mood],mk=C.mood?.4:1,dr=Math.exp(-dt*1.15),bv=min(14,hypot(B.vx,B.vy,B.vz));
  for(let i=0,j=0,k=0;i<n;i++,j+=3,k+=4){let x=F.x[i],y=F.y[i],zz=F.z[i];
    if(y<2.1)for(let m=0;m<tr.length;m++){const q=tr[m],dx=x-q.x,dz=zz-q.z,d2=dx*dx+dz*dz;if(d2>1.44)continue;const sp=abs(q.vx)+abs(q.vz);if(sp<1.2)continue;
      const f=(1-d2/1.44)*dt*3.2,w=(q.vx*dz-q.vz*dx)>0?1:-1;F.vx[i]+=(q.vx*.55-w*q.vz*.5)*f;F.vz[i]+=(q.vz*.55+w*q.vx*.5)*f;F.vy[i]+=sp*.16*f} // unoszenie i wir po bokach
    if(bv>5){const dx=x-B.x,dy=y-B.y,dz=zz-B.z,d2=dx*dx+dy*dy+dz*dz;if(d2<.8){const f=(1-d2/.8)*dt*5;F.vx[i]+=(B.vx*.4+dx*bv)*f;F.vy[i]+=(B.vy*.3+dy*bv)*f;F.vz[i]+=(B.vz*.4+dz*bv)*f}}
    const e=F.a[i];F.vx[i]=F.vx[i]*dr+sin(t*.31+e+y)*.022*dt;F.vz[i]=F.vz[i]*dr+cos(t*.27+e*2+x*.5)*.022*dt;F.vy[i]=F.vy[i]*dr+(sin(t*.4+e*3)*.02-.012)*dt;
    x+=F.vx[i]*dt+sin(t*.2+e)*.03*dt;y+=F.vy[i]*dt-.012*dt;zz+=F.vz[i]*dt;
    if(y<.04)y=6.4;else if(y>6.6)y=.3;if(x<-13.2)x=13;else if(x>13.2)x=-13;if(zz<-7.9)zz=7.8;else if(zz>8)zz=-7.7;
    F.x[i]=x;F.y[i]=y;F.z[i]=zz;p[j]=x;p[j+1]=y;p[j+2]=zz;const s=(.16+2.8*inSun(x,y,zz)*mk)*(.75+.25*sin(t*1.7+e*5));z[i*2]=F.s[i];z[i*2+1]=3;c[k]=sc.r*s;c[k+1]=sc.g*s;c[k+2]=sc.b*s;c[k+3]=.75}
  F.o.geometry.setDrawRange(0,n);F.P.needsUpdate=F.C.needsUpdate=F.Z.needsUpdate=true}
/* drzewa za oknem: wiatr zależny od pogody, „na dwójkach" jak reszta plasteliny */
function treeStep(t){const k=floor(t*12);if(k===trees.t||C.ql<1)return;trees.t=k;const a=trees.m.geometry.attributes.position,o=a.array,r=trees.r,w=[.09,.3,.06][C.mood],g=.6+.4*sin(t*.37)+.25*sin(t*.91);
  for(let i=0;i<o.length;i+=3){const x=r[i],y=r[i+1],h=max(0,y-1)*.3,f=t*(C.mood===1?2.6:1.5)+floor((x+27)/6)*1.9;o[i]=x+w*h*(g*.8+sin(f)*.7+.35*sin(f*2.3+y*1.6));o[i+1]=y+w*h*.18*sin(f*1.7+x*1.3)}a.needsUpdate=true}

/* ================= CO KLATKĘ ================= */
let lastSt='',acc=0,thunder=0,LS=0;
function resetAll(){fx.clear();smL.fill(0);sm.visible=false;for(const q of tr)q.new=true;for(const n of nets)n.reset();B.new=true;trailD=0;for(const j of jolts){j.a=j.b=j.va=j.vb=0;j.on=true}}
function worldStep(dt,t,ctx){C=ctx;if(!ballG){const g=window.GAME?.bg;if(!g)return;ballG=g.parent;bg=g}else if(!bg)bg=ballG.children[0];if(!(dt>0))return;dt=min(dt,.05);
  const rep=ctx.st==='replay';if(ctx.st!==lastSt){if(rep||lastSt==='replay'||ctx.st==='end')resetAll();lastSt=ctx.st}
  if(LS!==ctx.mood+1){LS=ctx.mood+1;uL.value.setRGB(...[[.62,.5,.36],[.34,.33,.34],[.33,.29,.3]][ctx.mood]);panes.visible=ctx.mood>0;panes.material.uniforms.md.value=ctx.mood}
  const p=ctx.bp,b=ctx.bl;const ov=p?ballTrack(p[0],p[1],p[2],dt):ballTrack(b.x,b.y,b.z,dt);bg.position.set(B.ox,0,B.oz);
  if(rep&&ov===ov)replayHits(ov);
  acc=min(acc+dt,H*6);const ns=floor(acc/H);acc-=ns*H;
  feet(dt);trail(dt);
  if(ns){for(const n of nets){const X=n.s*(B.x+B.ox);if(X>C.LX-.2&&abs(B.z)<C.GW+.5&&B.y<C.GH+.5&&hypot(B.vx,B.vy,B.vz)+abs(B.ox)>.02)n.wake(.6);n.it=C.ql>1?5:3;n.step(ns,pushNet)}
    for(const h of hoops)h.n.step(ns,null);
    for(const r of ropes){r.q[r.end]-=sin(t*.6+r.x)*2.2e-6;r.q[r.end+2]-=cos(t*.47+r.x)*1.6e-6;r.step(ns,pushRope);const e=r.end,a=r.p;r.knob.position.set(a[e],a[e+1]-.08,a[e+2]);r.knob.rotation.set((a[e-1]-a[e+2])*-1.4,0,(a[e-3]-a[e])*1.4)}}
  const bv=hypot(B.vx,B.vy,B.vz);if(bv>2)for(const q of props){const j=q.j,dx=j.x-B.x,dz=j.z-B.z;if(j.cd<=0&&B.y<3.4&&dx*dx+dz*dz<q.r*q.r){j.cd=.35;const f=min(bv,16)*q.f;kick(j,(B.vz/bv)*f+rnd(-.2,.2)*f,-(B.vx/bv)*f+rnd(-.2,.2)*f)}}
  for(const j of jolts)if(joltStep(j,dt)){if(j.roll){j.g.position.set(j.x-j.b,j.y,max(j.z-.1,j.z+j.a));j.g.rotation.set(j.a*3.8,0,j.b*3.8)}else{j.g.rotation.set(j.a,0,j.b);if(j.sq){const q=clamp((j.va+j.vb)*.05,-.05,.05);j.g.scale.set(1-q*.4,1+q,1-q*.4)}}}
  const A=window.HALL;if(A&&A.thunder){A.thunder=0;thunder=.55;blink=.9}if(thunder>0&&(thunder-=dt)<=0)shakeLamps(rnd(-9,9),-12,.14);
  if(lamps.length)lampStep(dt,t);if(trees)treeStep(t);
  smearStep(dt);fxStep(dt,t);motesStep(dt,t);if(panes.visible)panes.material.uniforms.tm.value=t%600}
/* w powtórce nie ma zdarzeń z gry: odbicia rozpoznajemy po nagłej zmianie prędkości */
function replayHits(ov){const{LX,GW,GH}=C,X=abs(B.x),s=B.x>0?1:-1;if(ov*s>4&&B.vx*s<ov*s*.2){if(abs(X-LX)<.35&&(abs(abs(B.z)-GW)<.35||abs(B.y-GH)<.35))postHit(B.x,B.y,B.z,abs(ov));else if(X>12.6&&!(abs(B.z)<GW&&B.y<GH))wallHit(B.x,B.y,B.z,abs(ov))}}
/* zdarzenia z gry na żywo: 'goal','post','wall','slide','cut','kick','fall' z danymi {x,y,z,vx,vy,vz,p} */
function worldEvent(type,d){if(!C||!fx)return;const v=hypot(d.vx||0,d.vy||0,d.vz||0);
  if(type==='wall')wallHit(d.x,d.y,d.z,v);
  else if(type==='post')postHit(d.x,d.y,d.z,v);
  else if(type==='fall')crash(d.x,d.z,d.vx,d.vz,TEAM[d.p?.team?1:0]);
  else if(type==='kick'&&v>12)for(let i=0;i<4;i++)fx.add(0,d.x+rnd(-.1,.1),.1,d.z+rnd(-.1,.1),d.vx*.05+rnd(-.4,.4),rnd(.1,.4),d.vz*.05+rnd(-.4,.4),rnd(.5,.9),.12,.55,CD,.18)}
window.WORLD={step:(dt,t)=>worldStep(dt,t,C),get sm(){return sm},smL,smA,nets,ropes,hoops,goals,jolts,B,get lamps(){return lamps},get fx(){return fx}}; // podgląd do testów
export {worldInit,worldStep,worldEvent};
