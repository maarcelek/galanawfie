import {T,abs,sin,cos,min,max,hypot,clamp} from './core.js';
import {HC} from './kid.js';
/* ================= FIZYKA UBRAŃ I WŁOSÓW =================
   clothStep(rigs,dt,t) raz na klatkę po ustawieniu póz. Opis kości daje kid() w rig.phys, stan trzymamy w rig.phys.s.
   Całość liczymy względem ruchomego punktu zaczepienia: jego (wygładzone) przyspieszenie działa jak bezwładność, a prędkość jak wiatr.
   Dzięki temu skoki pozy co 1/15 s ani klatki powtórki nie szarpią materiałem.
   rig.phys.on=false wyłącza fizykę postaci, clothReset(rig) ustawia ją w spoczynku. */
/* rodzaj: k sztywność (1/s²), c tłumienie (1/s), w opór powietrza, g grawitacja, fl łopot, tr: przesuwa kość zamiast ją obracać,
   lo/hi: miękkie granice wychylenia w osiach rodzica [m], n: oś „na zewnątrz” (łopot i rozchylanie dołu) */
const KIND={
  hemF:{k:230,c:6.5,w:3.2,g:8,fl:26,lo:[-.055,-.1,-.012],hi:[.055,.1,.085],n:[0,0,1]},
  hemB:{k:200,c:6,w:3.4,g:8,fl:34,lo:[-.055,-.1,-.105],hi:[.055,.1,.008],n:[0,0,-1]},
  hemL:{k:220,c:6.5,w:3,g:8,fl:26,lo:[-.075,-.1,-.06],hi:[.012,.1,.045],n:[-1,0,0]},
  hemR:{k:220,c:6.5,w:3,g:8,fl:26,lo:[-.012,-.1,-.06],hi:[.075,.1,.045],n:[1,0,0]},
  leg:{k:330,c:8,w:3,g:9,fl:26,lo:[-.028,-.1,-.036],hi:[.028,.1,.036],n:[0,0,1]},
  slv:{k:300,c:8,w:3,g:9,fl:26,lo:[-.016,-.1,-.018],hi:[.016,.1,.018],n:[0,0,1]},
  belly:{k:300,c:7,w:.4,g:5,fl:0,tr:1,lo:[-.02,-.03,-.012],hi:[.02,.026,.022],n:[0,0,1]},
  front:{k:320,c:9,w:1.4,g:4,fl:9,tr:1,lo:[-.014,-.014,-.008],hi:[.014,.014,.022],n:[0,0,1]},
  back:{k:260,c:7,w:2.6,g:5,fl:24,tr:1,lo:[-.02,-.016,-.045],hi:[.02,.02,.006],n:[0,0,-1]},
  fringe:{k:330,c:7,w:2.2,g:8,fl:16,lo:[-.034,-.03,-.012],hi:[.034,.06,.05],n:[0,0,1]},
  crown:{k:300,c:6,w:2.4,g:7,fl:16,tr:1,lo:[-.034,-.012,-.042],hi:[.034,.036,.034],n:[1,0,0]},
  nape:{k:300,c:7,w:2,g:7,fl:14,tr:1,lo:[-.026,-.02,-.034],hi:[.026,.03,.006],n:[0,0,-1]},
  side:{k:320,c:7,w:2,g:7,fl:12,tr:1,lo:[-.02,-.02,-.026],hi:[.02,.028,.02],n:[1,0,0]}};
const CH={k:52,c:3.6,w:2.1,g:9.8,fl:16,a:34,bend:1.15}; // warkocze; a: największe odczuwane przyspieszenie, bend: największe odejście od spoczynku (w długościach)
const H=1/120,FILT=32,AMAX=90,v1=new T.Vector3(),v2=new T.Vector3(),q1=new T.Quaternion(),mI=new T.Matrix4(),tI=new T.Matrix4(),aI=[new T.Matrix4(),new T.Matrix4()];
const world=(o,p)=>{o.updateMatrix();p?o.matrixWorld.multiplyMatrices(p.matrixWorld,o.matrix):o.matrixWorld.copy(o.matrix)};
const pose8=r=>{world(r.root);world(r.body,r.root);world(r.pel,r.body);world(r.tor,r.pel);world(r.head,r.tor);world(r.aL,r.tor);world(r.aR,r.tor);world(r.sL,r.tor);world(r.sR,r.tor);world(r.lL,r.pel);world(r.lR,r.pel)};
/* miękki ogranicznik: dla małych wychyleń przepuszcza bez zmian, dalej dochodzi do granicy */
let BO=1; // wzmocnienie ruchu na zewnątrz w ujęciu z daleka (granic „do ciała” nie ruszamy)
const soft=(x,lo,hi)=>{let l=x<0?-lo:hi;if(l>.0125){l*=BO;x*=BO}return x/Math.sqrt(1+x*x/(l*l))};

function init(r){const P=r.phys;
  P.s={x:0,z:0,first:true,tm:0};
  P.j.forEach((j,i)=>{j.K=KIND[j.k];j.o=j.b.position.toArray();j.x=new Float64Array(3);j.v=new Float64Array(3);j.T=new Float64Array(3);j.V=new Float64Array(3);j.A=new Float64Array(3);j.ph=i*1.9+r.off;j.L=hypot(...j.d)||1});
  for(const c of P.c){const n=c.nd.length;c.sd=abs(c.nd[0][0])>.1?Math.sign(c.nd[0][0]):0;c.R=c.nd.map(()=>new T.Vector3());c.x=c.nd.map(()=>new T.Vector3());c.o=c.nd.map(()=>new T.Vector3());c.v=c.nd.map(()=>new T.Vector3());c.T=new T.Vector3();c.V=new T.Vector3();c.A=new T.Vector3();
    c.S=c.nd.map(()=>0);c.L=c.nd.slice(1).map((p,i)=>hypot(p[0]-c.nd[i][0],p[1]-c.nd[i][1],p[2]-c.nd[i][2]));c.L.forEach((l,i)=>c.S[i+1]=c.S[i]+l);c.D=c.L.map((l,i)=>new T.Vector3(...c.nd[i+1]).sub(v1.set(...c.nd[i])).normalize());
    /* przeszkody nie mogą wypychać włosów z ułożenia spoczynkowego: węzeł bliżej niż przeszkoda dostaje własny, mniejszy promień */
    c.lim=c.nd.map(p=>[.98*headQ(P,c,v1.set(...p)),0,0]);const hs=r.head.scale.x;
    c.nd.forEach((p,i)=>{v1.set(p[0]*hs,p[1]*hs+r.head.position.y,p[2]*hs);c.lim[i]=[min(1,c.lim[i][0]),min(1,.98*torQ(P,c,v1)),min(1,.98*neckQ(c,v1))]});c.ph=r.off+n}}
/* odległości „na jedynkę” od elipsoidy włosów, tułowia z barkami i szyi */
const headQ=(P,c,p)=>hypot(p.x/(P.hair[0]+c.r),(p.y-HC-.042)/(P.hair[1]+c.r),(p.z+.012)/(P.hair[2]+c.r));
const torQ=(P,c,p)=>{const a=P.arm+.05+c.r,b=.2+c.r,e=.095*P.f+c.r;return Math.pow((p.x/a)**4+((p.y-.235)/b)**4+(p.z/e)**4,.25)};
const neckQ=(c,p)=>p.y<.38||p.y>.56?9:hypot(p.x,p.z)/(.056+c.r);

function clothReset(r){const P=r.phys;if(!P)return;if(!P.s)init(r);P.s.first=true}
function jig(r,j,dt,n,first){
  const K=j.K,m=j.p.matrixWorld.elements,o=j.o,d=j.d,x=j.x,v=j.v,a0=o[0]+d[0],a1=o[1]+d[1],a2=o[2]+d[2],s=r.phys.s;
  let s2=0,am=0;const f=1-Math.exp(-FILT*dt);
  for(let i=0;i<3;i++){const t=m[i]*a0+m[4+i]*a1+m[8+i]*a2+m[12+i];if(first){x[i]=v[i]=j.V[i]=j.A[i]=0}else{const q=((t-j.T[i])/dt-j.V[i])*f;j.V[i]+=q;j.A[i]=q/dt;am+=j.A[i]**2}j.T[i]=t;s2+=j.V[i]**2}
  if(am>AMAX*AMAX){am=AMAX/Math.sqrt(am);for(let i=0;i<3;i++)j.A[i]*=am}
  const lx=hypot(m[0],m[1],m[2]),ly=hypot(m[4],m[5],m[6]),lz=hypot(m[8],m[9],m[10]),h=dt/n;
  // łopot: dwie niezależne fale, siła rośnie z kwadratem pędu powietrza
  const fl=K.fl*s2/(s2+14)*(sin(s.tm*1+j.ph)+.6*sin(s.tm*1.73+j.ph*2.3)),nx=K.n[0]/lx,ny=K.n[1]/ly,nz=K.n[2]/lz,sp=Math.sqrt(s2),dr=K.w*min(1,7/(sp+1e-6));
  for(let i=0;i<3;i++){const g=K.g*(m[4+i]/ly-(i===1?1:0)),F=g-j.A[i]-dr*j.V[i]+fl*(m[i]*nx+m[4+i]*ny+m[8+i]*nz);
    let X=x[i],Y=v[i];for(let q=0;q<n;q++){Y+=(F-K.k*X-K.c*Y)*h;X+=Y*h}x[i]=clamp(X,-.3,.3);v[i]=X===x[i]?Y:0}
  // wychylenie w osiach rodzica
  let ex=(m[0]*x[0]+m[1]*x[1]+m[2]*x[2])/(lx*lx),ey=(m[4]*x[0]+m[5]*x[1]+m[6]*x[2])/(ly*ly),ez=(m[8]*x[0]+m[9]*x[1]+m[10]*x[2])/(lz*lz);
  if(K.tr){j.b.position.set(o[0]+soft(ex,K.lo[0],K.hi[0]),o[1]+soft(ey,K.lo[1],K.hi[1]),o[2]+soft(ez,K.lo[2],K.hi[2]));return}
  if(j.hem){// ciało opada, materiał zostaje w górze: dół koszulki się rozchyla; uniesione udo wypycha go kolanem
    const up=max(0,ey)*.9;ex+=K.n[0]*up;ez+=K.n[2]*up;
    ex=soft(ex,K.lo[0],K.hi[0]);ez=soft(ez,K.lo[2],K.hi[2]);const l=s.lf,q=s.rf;
    if(j.k==='hemF')ez=max(ez,0)+(ez<0?ez*(1-min(1,max(l,q,0)*2)):0)+.05*max(0,l,q)*(1-min(1,max(0,ez)/.09))+.13*max(0,max(l,q)-.4);else if(j.k==='hemB')ez-=.035*max(0,-l,-q)*(1-min(1,max(0,-ez)/.1));else{const u=j.k==='hemL'?l:q;ez+=u*.03;ex+=K.n[0]*abs(u)*.012}
    j.b.scale.y=1-1.05*max(0,(j.k==='hemF'?max(l,q):j.k==='hemL'?l:j.k==='hemR'?q:0)-.42); // wysoko uniesione udo podciąga koszulkę
  }else{ex=soft(ex,K.lo[0],K.hi[0]);ey=soft(ey,K.lo[1],K.hi[1]);ez=soft(ez,K.lo[2],K.hi[2])}
  j.b.quaternion.setFromUnitVectors(v1.set(d[0]/j.L,d[1]/j.L,d[2]/j.L),v2.set(d[0]+ex,d[1]+(j.hem?0:ey),d[2]+ez).normalize())}

/* wypchnięcie punktu (układ świata względem zaczepu) z bryły o mierze Q w układzie M */
function push(p,T0,M,I,Q,P,c,lim,cy,flat){v1.copy(p).add(T0).applyMatrix4(I);const q=Q(P,c,v1);if(q>=lim||q<1e-4)return;const k=lim/q;v1.x*=k;v1.z*=k;if(!flat)v1.y=cy+(v1.y-cy)*k;p.copy(v1.applyMatrix4(M)).sub(T0)}
const neckP=(P,c,p)=>neckQ(c,p);
/* uniesione ramię odsuwa warkocz */
function pushArm(p,T0,M,I,r){v1.copy(p).add(T0).applyMatrix4(I);if(v1.y>.02||v1.y<-.25)return;const q=hypot(v1.x,v1.z);if(q>=r||q<1e-4)return;v1.x*=r/q;v1.z*=r/q;p.copy(v1.applyMatrix4(M)).sub(T0)}
function chain(r,c,dt,n,first){
  const P=r.phys,s=P.s,M=r.head.matrixWorld,m=M.elements,N=c.nd.length,h=dt/n,f=1-Math.exp(-FILT*dt);
  v2.fromArray(c.nd[0]).applyMatrix4(M);if(first){c.V.set(0,0,0);c.A.set(0,0,0)}else{v1.copy(v2).sub(c.T).divideScalar(dt).sub(c.V).multiplyScalar(f);c.V.add(v1);c.A.copy(v1).divideScalar(dt).clampLength(0,CH.a)}c.T.copy(v2);
  for(let i=0;i<N;i++){c.R[i].fromArray(c.nd[i]).applyMatrix4(M).sub(c.T);if(first){c.x[i].copy(c.R[i]);c.v[i].set(0,0,0)}}
  const sc=hypot(m[4],m[5],m[6]),sp=c.V.length(),dr=CH.w*min(1,7/(sp+1e-6)),fl=CH.fl*sp*sp/(sp*sp+14),gx=CH.g*m[4]/sc,gy=CH.g*(m[5]/sc-1),gz=CH.g*m[6]/sc;
  const sx=(m[0]*fl)/sc,sz=(m[2]*fl)/sc,damp=Math.exp(-CH.c*h);
  for(let q=0;q<n;q++){
    for(let i=1;i<N;i++){const x=c.x[i],v=c.v[i],R=c.R[i],k=CH.k*(i===1?5:i===2?1.6:1),w=i/(N-1),b=(sin(s.tm*.8+c.ph-i*.9)+.5*sin(s.tm*1.37+c.ph*2-i*1.3))*w,e=.35+.65*w;
      v.x=(v.x+(k*(R.x-x.x)+gx-c.A.x-dr*e*c.V.x+sx*b)*h)*damp;v.y=(v.y+(k*(R.y-x.y)+gy-c.A.y-dr*e*c.V.y+fl*.35*b)*h)*damp;v.z=(v.z+(k*(R.z-x.z)+gz-c.A.z-dr*e*c.V.z+sz*b)*h)*damp;
      v.clampLength(0,9);c.o[i].copy(x);x.addScaledVector(v,h)}
    for(let it=0;it<3;it++){
      for(let i=1;i<N;i++){const a=c.x[i-1],b=c.x[i],L=c.L[i-1]*sc,dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=hypot(dx,dy,dz)||1e-6,e=(l-L)/l,wa=i===1?0:.35,wb=1-wa;a.x+=dx*e*wa;a.y+=dy*e*wa;a.z+=dz*e*wa;b.x-=dx*e*wb;b.y-=dy*e*wb;b.z-=dz*e*wb}
      for(let i=1;i<N;i++){const x=c.x[i],l=c.lim[i];push(x,c.T,M,mI,headQ,P,c,l[0],HC+.042);push(x,c.T,r.tor.matrixWorld,tI,torQ,P,c,l[1],.235);push(x,c.T,r.tor.matrixWorld,tI,neckP,P,c,l[2],0,true);
        if(s.armUp){pushArm(x,c.T,r.aL.matrixWorld,aI[0],.045+c.r*.8);pushArm(x,c.T,r.aR.matrixWorld,aI[1],.045+c.r*.8)}
        // warkocz zostaje po swojej stronie głowy, nie kładzie się na twarzy
        if(c.sd){v1.copy(x).add(c.T).applyMatrix4(mI);const g=.125*clamp((v1.z-.02)/.08,0,1);if(v1.z>.02&&v1.y>0&&v1.x*c.sd<g){v1.x=c.sd*g;x.copy(v1.applyMatrix4(M)).sub(c.T)}}
        v1.copy(x).sub(c.R[i]);{const l=v1.length(),L=CH.bend*c.S[i]*sc;if(l>L)x.addScaledVector(v1,L/l-1)}
        if(x.y+c.T.y<c.r)x.y=c.r-c.T.y}}
    for(let i=1;i<N;i++)c.v[i].copy(c.x[i]).sub(c.o[i]).divideScalar(h)}
  // kości: położenie węzła + obrót przenoszony wzdłuż łańcucha (bez skręcania się warkocza)
  q1.identity();for(let i=0;i<N;i++)c.o[i].copy(c.x[i]).add(c.T).applyMatrix4(mI);
  for(let i=0;i<N-1;i++){const b=c.b[i];v1.copy(c.D[i]).applyQuaternion(q1);v2.copy(c.o[i+1]).sub(c.o[i]).normalize();b.quaternion.setFromUnitVectors(v1,v2).multiply(q1);q1.copy(b.quaternion);b.position.copy(c.o[i])}}

function clothStep(rigs,dt,t){
  for(const r of rigs){if(!r.root.visible)continue;if(r.fix)r.fix();if(r.face)r.face(dt>0?min(dt,.2):0);const P=r.phys;if(!P||P.on===false)continue;if(!P.s){init(r);for(const j of P.j)j.hem=j.k.startsWith('hem')}const s=P.s;BO=P.far?1.35:1;
    if(!(dt>0)&&!s.first)continue; // pauza: zostaje ostatni układ
    pose8(r);const p=r.root.position,first=s.first||dt>.2||hypot(p.x-s.x,p.z-s.z)>.35+10*dt,d=max(1e-4,min(dt||H,.2)),n=max(1,Math.ceil(d/H-.01));
    const sp=hypot(p.x-s.x,p.z-s.z)/d;s.x=p.x;s.z=p.z;s.tm=(s.tm+d*(first?0:17+min(9,sp)*2.2))%6283.18;
    // wychylenie ud do przodu (+) i do tyłu (-) w układzie miednicy
    const e=r.pel.matrixWorld.elements,fw=l=>{const m=l.matrixWorld.elements;return -(m[4]*e[8]+m[5]*e[9]+m[6]*e[10])/(hypot(m[4],m[5],m[6])*hypot(e[8],e[9],e[10]))};s.lf=fw(r.lL);s.rf=fw(r.lR);
    for(const j of P.j)jig(r,j,d,n,first);
    if(P.c.length){mI.copy(r.head.matrixWorld).invert();tI.copy(r.tor.matrixWorld).invert();const up=a=>a.matrixWorld.elements[5]<.25;s.armUp=up(r.aL)||up(r.aR);if(s.armUp){aI[0].copy(r.aL.matrixWorld).invert();aI[1].copy(r.aR.matrixWorld).invert()}
      for(const c of P.c){chain(r,c,d,n,first);if(!isFinite(c.x[c.x.length-1].x+c.x[1].y))s.bad=true}}
    s.first=false;for(const j of P.j)if(!isFinite(j.x[0]+j.x[1]+j.x[2]))s.bad=true;
    if(s.bad){s.bad=false;s.first=true;for(const j of P.j){j.x.fill(0);j.v.fill(0);j.V.fill(0);j.b.quaternion.identity();j.b.position.fromArray(j.o)}for(const c of P.c)c.b.forEach((b,i)=>{b.quaternion.identity();b.position.fromArray(c.nd[i])})}}}
export {clothStep,clothReset};
