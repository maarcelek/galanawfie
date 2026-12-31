import {T,$,S,PI,abs,angLerp,atan2,clamp,cos,floor,hypot,lerp,max,min,rnd,sin} from './core.js';
/* Bramkarz z piłką w rękach: chwyt, chodzenie, rzut ręką, wykop, podgląd celu, odbicie od sylwetki.
   Reguły gry (P, bl, move, act...) dostaje w keeperInit(G) z index.html; animacje 'hold','throw','punt' są w anim.js. */

const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/* chwila wypuszczenia piłki i koniec ruchu [s] */
const OVER=.34,ROLL=.4,DROP=.27,KICK=.5,T_END=.82,P_END=1.08;
/* tor piłki w układzie bramkarza (jednostki jego wzrostu): [czas,x,y,z]. Dłonie w anim.js idą za tym samym torem. */
const HOLD=[0,.91,.36],
 OV=[[0,...HOLD],[.1,.14,1.06,.36],[.21,.33,1.27,-.04],[.27,.33,1.36,.08],[.34,.23,1.4,.5]],
 RO=[[0,...HOLD],[.12,.24,.7,.36],[.25,.37,.44,-.2],[.32,.33,.3,.12],[.4,.2,.235,.56]],
 PU=[[0,...HOLD],[.15,.05,.98,.5],[.27,.08,.93,.56]],
 DV=[[0,.3,.7,.35],[.12,.45,.8,.3],[.28,.66,.62,.22],[.45,.68,.28,.24],[.65,.55,.27,.32],[.85,.32,.5,.42],[1.05,...HOLD]];
const path=(K,t,o)=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h,0,1),p=K[max(0,i-1)],n=K[min(K.length-1,i+2)];
  for(let c=1;c<4;c++){const m=i?(b[c]-p[c])/(b[0]-p[0])*h:0,k=i<K.length-2?(n[c]-a[c])/(n[0]-a[0])*h:(b[c]-a[c]),u2=u*u,u3=u2*u;o[c-1]=(2*u3-3*u2+1)*a[c]+(u3-2*u2+u)*m+(3*u2-2*u3)*b[c]+(u3-u2)*k}};
/* gdzie jest piłka trzymana przez s; ff = tęgość (brzuch odsuwa piłkę) */
function carry(s,ff,o){const u=s.at||0,a=s.act;
  if(a==='throw')path(s.thr?RO:OV,u,o);
  else if(a==='punt'){path(PU,min(u,DROP),o);if(u>DROP){const t=u-DROP;o[1]-=6*t*t;o[2]+=.42*t}}
  else if(a==='dive'){path(DV,u,o);o[1]=max(o[1],.2);if(s.dir<0)o[0]*=-1}
  else{o[0]=HOLD[0];o[1]=HOLD[1]+.012*sin((s.ph||0)*2)*min(1,(s.sp||0)/2);o[2]=HOLD[2];const c=ss(0,.6,s.ch||0);o[1]+=.05*c;o[2]+=.05*c}
  o[2]+=max(0,ff-1)*.3*(a==='throw'||a==='punt'?1-ss(.1,.25,u):a==='dive'?.4:1);
  // chwyt: piłka dojeżdża z miejsca złapania do dłoni zamiast przeskakiwać
  const g=s.gt===undefined?0:Math.exp(-((s.gt/.05)**1.5));if(g>.004){o[0]+=s.gx*g;o[1]+=s.gy*g;o[2]+=s.gz*g}
  return o}

function keeperInit(G){
  const{P,bl,inp,SQ,LX,GW,BR,act,move,say,snd,kickBall,setCtl,bg}=G,O=[0,0,0],V=[0,0,0],W={x:0,z:0},CD=.08,q1=new T.Quaternion(),AY=new T.Vector3(0,1,0);
  const D=(a,b)=>hypot(a.x-b.x,a.z-b.z),fat=p=>p.kf||(p.kf=abs(p.rig.lR.position.x)/.078),sd=p=>p.team?1:-1,fw=p=>-sd(p)*PI/2,mine=p=>G.human(p.team); // mine: drużyna prowadzona przez człowieka
  /* do kogo wolno zagrać: koledzy z pola, a gdy ich nie ma (trening) jedyny gracz na sali */
  const mate=(p,q)=>!q.gk&&q!==p&&(q.team===p.team||SQ.mode==='training');
  /* swoboda kolegi: odległość najbliższego rywala od niego i od linii podania */
  function free(p,q){let m=3;const dx=q.x-p.x,dz=q.z-p.z,d2=dx*dx+dz*dz||1;for(const e of P)if(e.team!==p.team&&e!==q&&!e.gk){const u=clamp(((e.x-p.x)*dx+(e.z-p.z)*dz)/d2,0,1);m=min(m,D(e,q),u>.12?hypot(p.x+dx*u-e.x,p.z+dz*u-e.z)*1.5:3)}return m}
  function target(p,ax,az){const l=hypot(ax,az),dir=l>.25;let b=null,bs=-1e9;for(const q of P)if(mate(p,q)){const dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)||1;
      const s=dir?(dx*ax+dz*az)/d/l*3+min(free(p,q),1.5)*.12-abs(d-6)*.015+(q===p.to?.12:0):min(free(p,q),2.2)-abs(d-6)*.05+(q===p.to?.25:0);if(s>bs){bs=s;b=q}}return b}
  /* cel gracza: ostatni wskazany kierunek, a bez wskazania najlepiej ustawiony kolega */
  function aimed(p){if(hypot(inp.x,inp.z)>.25){p.dx=inp.x;p.dz=inp.z}return target(p,p.dx||0,p.dz||0)}
  /* prędkość początkowa, żeby po T sekundach piłka była w (x,y,z): grawitacja 12 i opór jak w ballStep */
  function lob(x,y,z,t){const h=(1-Math.exp(-CD*t))/CD;V[0]=(x-bl.x)/h;V[2]=(z-bl.z)/h;V[1]=(y-bl.y)/t+6*t+.1}
  /* miejsce lądowania wykopu; nigdy pod samą bramką rywala ani w ścianie */
  function land(p,ch,a){const dx=sin(a),dz=cos(a),f=-sd(p);let d=lerp(6.5,17.5,ch);if(abs(dz)>.01)d=min(d,(6.5-p.z*Math.sign(dz))/abs(dz));if(dx*f>.01)d=min(d,(5.8-p.x*f)/(dx*f));d=max(3,d);W.x=p.x+dx*d;W.z=p.z+dz*d;return d}
  const airT=d=>lerp(1.02,1.6,clamp((d-5)/12,0,1));

  function grab(p){const dv=p.act==='dive';bl.own=p;bl.last=p;if(!dv)act(p,'hold');p.hb=1;p.hT=0;p.wt=rnd(.7,1.4);p.arm=p.want=p.dx=p.dz=0;p.to=null;p.gt=undefined;G.clear(p.team);
    carry(p,fat(p),O);const s=p.rig.size,c=cos(p.ang),q=sin(p.ang),x=(bl.x-p.x)/s,z=(bl.z-p.z)/s;p.gx=clamp(x*c-z*q-O[0],-.8,.8);p.gz=clamp(x*q+z*c-O[2],-.8,.8);p.gy=clamp(bl.y/s-O[1],-.9,.9);p.gt=0}
  /* piłka w dłoniach (wołane z ballStep) */
  function hold(p,dt){if(p.gt!==undefined)p.gt+=dt;p.ch=mine(p)?G.chargeOf(p.team):0;carry(p,fat(p),O);const s=p.rig.size,c=cos(p.ang),q=sin(p.ang);bl.x=p.x+(O[0]*c+O[2]*q)*s;bl.z=p.z+(O[2]*c-O[0]*q)*s;bl.y=max(BR,O[1]*s);bl.vx=bl.vy=bl.vz=0;
    const da=p.ang-(p.pa??p.ang);p.pa=p.ang;if(da)bg.quaternion.premultiply(q1.setFromAxisAngle(AY,da))}
  function closest(p,x,z){let q=null,n=99;for(const m of P)if(m.team===p.team&&!m.gk){const l=hypot(m.x-x,m.z-z);if(l<n){n=l;q=m}}return q}
  function toss(p,q){if(!q)return;const d=D(p,q);p.to=q;act(p,'throw');p.thr=d<4.6&&free(p,q)>.9?1:0;if(mine(p))G.charge=0}
  function punt(p,x,z){p.lx=x;p.lz=z;act(p,'punt');const q=closest(p,x,z);if(q)receive(q,x,z,airT(hypot(x-p.x,z-p.z))+KICK+.25,0,p);if(mine(p))G.charge=0;snd.squeak()}
  function pass(p){if(p.act==='dive'){p.want=1;return}if(p.act!=='hold')return;toss(p,aimed(p))}
  /* odbiorca dobiega do piłki; gracz może to w każdej chwili przebić kierunkiem */
  function receive(q,x,z,t,k,p){q.rc=t;q.rx=x;q.rz=z;q.rk=k;q.rp=p}
  function give(p,q,t){if(mine(p)&&q&&q.team===p.team){setCtl(q);G.swCD=max(1,t)}}
  function release(p){p.hb=0;p.pa=undefined;p.hT=0;p.gt=undefined;const at=p.at,a=p.act;
    if(a==='throw'){const q=p.to,r=p.thr;let t=.5,x=q.x,z=q.z;for(let i=0;i<3;i++){const d=hypot(x-bl.x,z-bl.z);t=r?-Math.log(max(.2,1-.75*d/(5+.95*d)))/.75:.3+d*.058;const k=min(t,.8)*.8;x=clamp(q.x+q.vx*k,-LX+.6,LX-.6);z=clamp(q.z+q.vz*k,-6.4,6.8)}
      if(r){const d=hypot(x-bl.x,z-bl.z)||1,v=5+.95*d;V[0]=(x-bl.x)/d*v;V[2]=(z-bl.z)/d*v;V[1]=0}else lob(x,.5,z,t);
      bl.own=null;bl.last=p;bl.vx=V[0];bl.vy=V[1];bl.vz=V[2];p.cd=.55;snd.throw?.();receive(q,x,z,t+.35,q.team===p.team?.75:0,p);give(p,q,t);return}
    const e=mine(p)?.25:1.1,d=hypot(p.lx-p.x,p.lz-p.z),t=airT(d),x=p.lx+rnd(-e,e),z=clamp(p.lz+rnd(-e,e),-6.8,6.8);lob(x,BR,z,t);kickBall(p,V[0],V[1],V[2]);p.act=a;p.at=at;p.pw=1;p.cd=.6;bl.bs=1;
    for(const m of P)m.rc=0;const q=closest(p,x,z);if(q)receive(q,x,z,t+.25,0,p);give(p,q,t+.3)}
  /* decyzja bez gracza: wolny kolega dostaje rzut, przy kryciu wszystkich leci wykop na najbardziej wysuniętego */
  function decide(p,force){const q=target(p,0,0),f=q?free(p,q):0;if(q&&(f>1.15||SQ.mode==='training'||force&&f>.7)){toss(p,q);return}
    if(p.hT<p.wt+1.3&&!force)return;const w=-sd(p);let b=null,bs=-99;for(const m of P)if(mate(p,m)){const s=m.x*w*.35+free(p,m);if(s>bs){bs=s;b=m}}
    if(b){land(p,clamp((D(p,b)+1.2-6.5)/11,.1,1),atan2(b.x+w*1.2-p.x,b.z-p.z));punt(p,W.x,W.z)}}
  /* pole bramkowe: łagodne ściągnięcie do środka zamiast skoku */
  function area(p,dt){const s=sd(p),dx=p.x-s*LX,r=hypot(dx,p.z),m=dt*4;if(r>3.6){const k=min(m,r-3.6)/r;p.x-=dx*k;p.z-=p.z*k}const e=abs(p.x)-(LX-.7);if(e>0)p.x-=Math.sign(p.x)*min(m,e)}

  /* co krok gry; true = bramkarz jest zajęty piłką */
  function step(p,dt){
    if(p.act==='throw'||p.act==='punt'){const th=p.act==='throw',re=th?(p.thr?ROLL:OVER):KICK;
      if(bl.own===p){const a=th?atan2(p.to.x-p.x,p.to.z-p.z):atan2(p.lx-p.x,p.lz-p.z),v=th?(p.at>.08?1.1:0):p.at<.36?1.9:.6,k=1-Math.exp(-dt*12);p.ang=angLerp(p.ang,a,1-Math.exp(-dt*(p.at<.3?15:4)));p.vx=lerp(p.vx,sin(p.ang)*v,k);p.vz=lerp(p.vz,cos(p.ang)*v,k);area(p,dt);if(p.at>=re)release(p)}
      else{move(p,0,0,0,dt);if(p.at>(th?T_END:P_END))p.act=''}return true}
    if(bl.own!==p)return false;
    if(p.act!=='hold')act(p,'hold');p.hT=(p.hT||0)+dt;
    if(!mine(p)){const w=sin(p.hT*1.7+p.wt*9);move(p,.25,w*.5,1.6,dt);p.ang=angLerp(p.ang,fw(p)+w*.35,.12);area(p,dt);if(p.hT>p.wt)decide(p);return true}
    const l=hypot(inp.x,inp.z);if(!inp.shoot)p.arm=1;
    if(p.arm&&inp.shoot){ // ładowanie wykopu: stoi, kierunek obraca celem
      if(!G.charge)p.aim=fw(p)+clamp(atan2(sin(p.ang-fw(p)),cos(p.ang-fw(p))),-1,1);
      G.charge=min(1,G.charge+dt*.95);if(l>.3){const a=clamp(atan2(sin(atan2(inp.x,inp.z)-fw(p)),cos(atan2(inp.x,inp.z)-fw(p))),-1.15,1.15);p.aim=angLerp(p.aim,fw(p)+a,1-Math.exp(-dt*5))}
      move(p,0,0,0,dt);p.ang=angLerp(p.ang,p.aim,1-Math.exp(-dt*12));land(p,G.charge,p.aim);p.lx=W.x;p.lz=W.z}
    else if(G.charge>0){punt(p,p.lx,p.lz);return true}
    else{move(p,inp.x,inp.z,2.7,dt);if(l<.2&&cos(p.ang-fw(p))<.6)p.ang=angLerp(p.ang,fw(p),1-Math.exp(-dt*5));p.to=aimed(p)}
    area(p,dt);if(p.want){p.want=0;pass(p);return true}
    const r=8-p.hT,b=r+dt;if(r<3&&r>0&&floor(b)!==floor(r))say(p,String(floor(r)+1),.85);if(r<=0){G.charge=0;decide(p,1);if(p.act==='hold')toss(p,p.to)}
    return true}
  /* rywale trzymają dystans od bramkarza z piłką w rękach */
  function calm(dt){const o=bl.own;if(!o||!o.gk)return;for(const e of P)if(e.team!==o.team&&!e.gk&&e!==G.ctlOf(e.team)){const dx=e.x-o.x,dz=e.z-o.z,d=hypot(dx,dz)||1,k=clamp(2.3-d,0,1);if(k>0){e.vx+=dx/d*k*dt*42;e.vz+=dz/d*k*dt*42;if(e.act==='slide'&&d<1.2){e.vx*=.8;e.vz*=.8}}}}
  /* kierunek biegu sterowanego: gdy leci do niego piłka od bramkarza, sam trafia w miejsce odbioru */
  function recv(p,dt,x,z){W.x=x;W.z=z;if(!(p.rc>0))return W;p.rc-=dt;if(bl.own?bl.own!==p.rp:bl.last!==p.rp){p.rc=0;return W}const l=hypot(x,z),k=l>.25?p.rk:1,dx=p.rx-p.x,dz=p.rz-p.z,m=max(.35,hypot(dx,dz));if(l>.25&&!p.rk)return W;W.x=lerp(x,dx/m,k);W.z=lerp(z,dz/m,k);return W}
  function runTo(p,dt){if(!(p.rc>0))return false;recv(p,dt,0,0);if(p.rc<=0)return false;move(p,W.x,W.z,4.6,dt);if(hypot(W.x,W.z)<.4)p.ang=angLerp(p.ang,atan2(bl.x-p.x,bl.z-p.z),.2);return true}

  /* ---- sylwetka: piłka odbija się od ciała, a nie od środka postaci ---- */
  const N=[0,0,0];let nd=0,Rb=0;
  function near(p,x,y,z){const s=p.rig.size,c=cos(p.ang),q=sin(p.ang);let ax=0,ay=.25,az=.04,ex=0,ey=1.2,ez=.06;Rb=.17*fat(p)*s+BR;
    if(p.act==='dive'){const k=ss(.02,.22,p.at)*ss(1.02,.8,p.at),h=clamp((p.hi||.5)*.62-.08,.04,.8)*4*clamp(p.at/.5,0,1)*(1-clamp(p.at/.5,0,1)),d=p.dir;ax=-.45*d*k;ay=lerp(.25,.2+h,k);ex=.62*d*k;ey=lerp(1.2,.28+h,k);ez=.14*k}
    const wx=p.x+(ax*c+az*q)*s,wz=p.z+(az*c-ax*q)*s,ux=((ex-ax)*c+(ez-az)*q)*s,uz=((ez-az)*c-(ex-ax)*q)*s,uy=(ey-ay)*s,t=clamp(((x-wx)*ux+(y-ay*s)*uy+(z-wz)*uz)/(ux*ux+uy*uy+uz*uz||1),0,1);
    N[0]=x-wx-ux*t;N[1]=y-ay*s-uy*t;N[2]=z-wz-uz*t;nd=hypot(N[0],N[1],N[2])||1e-3;return nd<Rb}
  /* odbicie: cofnij piłkę po torze do miejsca, w którym dotknęła ciała */
  function parry(p,ox,oz){const x1=bl.x,z1=bl.z;for(let i=0;i<=8;i++){const u=i/8,x=lerp(ox,x1,u),z=lerp(oz,z1,u);if(near(p,x,bl.y,z)){bl.x=x;bl.z=z;break}}p.pry=.45;body(p,0)}
  /* po odbiciu ciało bramkarza dalej jest twarde */
  function body(p,dt){p.pry-=dt;if(!near(p,bl.x,bl.y,bl.z))return;const f=-sd(p);if(N[0]*f<.05){N[0]=f*max(.05,abs(N[0]));nd=hypot(N[0],N[1],N[2])}const k=(Rb-nd)/nd;if(k>0){bl.x+=N[0]*k;bl.y=max(BR,bl.y+N[1]*k*.6);bl.z+=N[2]*k}
    const v=(bl.vx*N[0]+bl.vz*N[2])/nd;if(v<0){bl.vx-=1.4*v*N[0]/nd;bl.vz-=1.4*v*N[2]/nd}}

  /* ---- podgląd: kółko pod kolegą, kropki na parkiecie, łuk i miejsce lądowania ---- */
  const mat=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false}),nd_=26,dots=new T.InstancedMesh(new T.IcosahedronGeometry(.062,2),mat('#ffffff',.92),nd_*2+2),C1=new T.Color('#fff1d6'),C2=new T.Color('#4a2413'),rg=new T.Mesh(new T.TorusGeometry(.42,.035,8,36).rotateX(PI/2),mat('#fff1d6',.95)),rg2=new T.Mesh(new T.TorusGeometry(.42,.05,8,36).rotateX(PI/2),mat('#f0672c',.95)),guide=new T.Group(),m4=new T.Matrix4();
  for(const[r,w]of[[rg,.035],[rg2,.05]]){const m=new T.Mesh(new T.TorusGeometry(.42,w*1.9,6,36).rotateX(PI/2).scale(1,.1,1),mat('#4a2413',.7));m.position.y=-.012;m.renderOrder=-1;r.add(m)} // ciemna obwódka, żeby było widać w słońcu
  for(let i=0;i<nd_*2+2;i++)dots.setColorAt(i,C1);dots.frustumCulled=false;guide.add(dots,rg,rg2);guide.visible=false;S.add(guide);
  const pill=document.createElement('div');pill.className='clay';pill.id='gkh';pill.hidden=true;pill.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:8px 16px;font-size:15px;white-space:nowrap;pointer-events:none';pill.innerHTML='<kbd>E</kbd> podaj ręką &nbsp; <kbd>Spacja</kbd> przytrzymaj i puść: wykop';document.body.append(pill);
  let lab=0;const cam={x:0,z:0};
  const put=(i,x,y,z,s,f)=>{m4.makeScale(s,s*f,s).setPosition(x,y,z);dots.setMatrixAt(i,m4);dots.setColorAt(i,s*f<.42&&y<.02?C2:C1)};
  function draw(dt,t){const p=bl.own,on=G.st==='play'&&p&&p.gk&&p.team===G.me,f=G.me?-1:1,h=on&&p.act==='hold',ch=h&&G.charge>0||on&&p.act==='punt',q=on&&!ch?p.to:null;
    pill.hidden=!(on&&p.act==='hold')||G.touch;if(G.touch&&lab!==(on?1:0)){lab=on?1:0;const b=$('bs');if(b)b.textContent=on?'Wykop':'Strzał'}
    // kamera: przy bramkarzu z piłką widać boisko przed nim, przy celowaniu miejsce lądowania
    {const fly=bl.bs&&!bl.own&&G.st==='play',k=1-Math.exp(-dt*(ch?7:3.5)),x0=clamp(bl.x*.72,-6.6,6.6),x=f*(ch?max(2.6,f*((bl.x+p.lx)/2-x0)+1.2):on?2.6:0),z=ch?.16+.24*clamp((f*(p.lx-bl.x)-8)/7,0,1):fly?.3:on?.1:0;cam.x=lerp(cam.x,x,k);cam.z=lerp(cam.z,z,k);if(dt>.2){cam.x=x;cam.z=z}}
    guide.visible=!!(ch||q&&(h||p.act==='throw'));if(!guide.visible)return;rg.visible=!ch;rg2.visible=ch;let n=0;
    if(ch){const d=hypot(p.lx-p.x,p.lz-p.z),a=airT(d),x0=p.x+sin(p.ang)*.5,z0=p.z+cos(p.ang)*.5,vy=(BR-.5)/a+6*a;for(let i=1;i<nd_;i++){const u=(i+(t*1.6)%1)/nd_;if(u>.97)continue;put(n++,lerp(x0,p.lx,u),.5+vy*u*a-6*u*u*a*a,lerp(z0,p.lz,u),lerp(.65,1.15,u),1)}
      const s=1.15+.1*sin(t*9);rg2.position.set(p.lx,.03,p.lz);rg2.scale.set(s,.6,s);put(n++,p.lx,.03,p.lz,1.5,.3)}
    else{const r=q.rig.root.position,s=1+.07*sin(t*7);rg.position.set(r.x,.025,r.z);rg.scale.set(s,.6,s);const x0=p.rig.root.position.x,z0=p.rig.root.position.z,dx=r.x-x0,dz=r.z-z0,d=hypot(dx,dz)||1,L=d-1.2,c=clamp(floor(L/.42),0,nd_);for(let i=0;i<c;i++){const u=(i+(t*1.8)%1)/c,g=min(1,min(u,1-u)*6),x=x0+dx/d*(.65+L*u),z=z0+dz/d*(.65+L*u);put(n++,x,.012,z,1.6*g,.12);put(n++,x,.028,z,1.05*g,.3)}}
    dots.count=n;dots.instanceMatrix.needsUpdate=dots.instanceColor.needsUpdate=true}
  return{grab,hold,step,pass,calm,recv,runTo,parry,body,draw,guide,cam,target,free}}
export {keeperInit,carry};
