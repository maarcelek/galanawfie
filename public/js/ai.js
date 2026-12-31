/* Myślenie zawodników z pola (kolegów gracza i rywali). Nie dotyka grafiki ani bramkarzy.
   makeAI(ctx) -> { step(p,dt) }, wołane z ai() w index.html dla każdego, kim nie steruje człowiek.
   Współrzędne taktyczne: u = x*s (u rośnie w stronę bramki rywala, własna bramka ma u=-LX), z bez zmian. */
const {sin,cos,abs,min,max,PI,hypot,atan2,exp,log,sign}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>atan2(sin(a),cos(a));

/* charaktery: v tempo, r opóźnienie reakcji, sh strzał, pa podanie, dr drybling, df chęć do obrony */
const DEF={v:1,r:1,sh:1,pa:1,dr:1,df:0};
const CHAR={
  Kuba:{v:1,r:.95,sh:1.05,pa:1,dr:1,df:0},Zuza:{v:1.05,r:.85,sh:.95,pa:1,dr:1.15,df:-.6},Seba:{v:.97,r:1,sh:1,pa:.95,dr:.85,df:1.4},Maja:{v:1.01,r:.9,sh:.95,pa:1.15,dr:1.05,df:-.2},
  Rudy:{v:1.04,r:.85,sh:.95,pa:.92,dr:1.25,df:-.4},Oliwka:{v:1.02,r:.9,sh:.95,pa:1.15,dr:1.05,df:-.2},Kujon:{v:.95,r:1.1,sh:.9,pa:1.22,dr:.8,df:1.4},Kacper:{v:.99,r:1.05,sh:1.2,pa:.92,dr:.95,df:-.6}};
/* poziomy: v mnożnik tempa z LV, re reakcja [s], th co ile decyzja [s], err błąd podania [rad], ns szum oceny, sh chęć strzału, aim celność, jo/st długość czajenia się i ataku w odbiorze [s],
   sl wślizg, ft zwód, sp mnożnik sprintu, pr: >0 dopada od razu po stracie, run: wyjścia za plecy */
const SKILL=[
  {v:1,re:.42,th:.32,err:.11,ns:.12,sh:.85,aim:.6,jo:1.05,st:.45,sl:.02,ft:.10,sp:1.12,pr:0,run:.16,gap:1.4},
  {v:1.008,re:.3,th:.24,err:.07,ns:.06,sh:.7,aim:.6,jo:.8,st:.55,sl:.045,ft:.24,sp:1.16,pr:.3,run:.28,gap:1.2},
  {v:.935,re:.27,th:.23,err:.065,ns:.05,sh:.62,aim:.58,jo:.8,st:.58,sl:.05,ft:.3,sp:1.15,pr:.4,run:.32,gap:1.15}];
const MATE={v:1,re:.22,th:.2,err:.05,ns:.04,sh:.9,aim:.9,jo:.55,st:.7,sl:.03,ft:.3,sp:1.22,pr:.6,run:.42,gap:1.1};
const SAFE=0,WIDE=1,HIGH=2,NT=22,TS=.1;

export function makeAI(C){
  const{P,bl,LX,GW}=C,rnd=(a,b)=>a+C.random()*(b-a),chance=x=>C.random()<x;
  const mem=new Map(),bx=new Float32Array(NT),bz=new Float32Array(NT),by=new Float32Array(NT);
  const TM=[0,1].map(t=>({t,s:t?-1:1,F:[],opp:[],phase:'',press:null,chase:null,cover:null,recv:null,recvT:0,side:1,gain:-9,lost:-9,k1:0,k1T:0}));
  let clock=-9,planT=0,own=null,size=0,actOf=null,actWas='';
  const fresh=()=>({c:DEF,tx:0,tz:0,has:false,v:0,dx:0,dz:0,idle:false,slack:.7,see:'',wait:0,th:0,role:-1,mark:null,run:0,rx:0,rz:0,hold:0,da:0,dt:0,burst:0,stab:0,jock:0,bite:0,bx:0,bz:0,sl:0,eta:9,sprint:false,face:false,turn:false,from:null});
  const S=p=>{let s=mem.get(p);if(!s){mem.set(p,s=fresh());s.c=CHAR[p.name]||DEF}return s};
  /* słabsza, zależna od poziomu wersja tylko dla 5C prowadzonej przez grę; koledzy człowieka myślą jednakowo */
  const cpu=p=>p.team&&!C.human(p.team),K=p=>cpu(p)?SKILL[C.lev]:MATE;
  const down=p=>p.act==='fall'||p.act==='stumble'||p.act==='slide';
  const pace=p=>4.7*(cpu(p)?C.LV[C.lev][1]*SKILL[C.lev].v:.95)*S(p).c.v;
  const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);

  /* ---------- wspólny obraz gry (raz na krok) ---------- */
  function reset(){size=P.length;planT=0;own=null;for(const p of P){const c=S(p).c;Object.assign(S(p),fresh());S(p).c=c}
    for(const m of TM){m.F=P.filter(p=>p.team===m.t&&!p.gk);m.opp=P.filter(p=>p.team!==m.t&&!p.gk);m.phase='';m.press=m.chase=m.cover=m.recv=null;m.gain=m.lost=-9;m.side=1}}
  function sync(dt){
    if(C.now===clock)return;const gap=C.now-clock;clock=C.now;if(gap>.2||gap<0||P.length!==size)reset();
    const o=bl.own;if(o!==own){own=o;planT=0;if(o){for(const m of TM)m.recv=null;S(o).hold=0;S(o).th=rnd(.5,1)*K(o).th;S(o).da=atan2(o.vx||sin(o.ang),o.vz||cos(o.ang));S(o).run=0}}
    if(o&&!o.gk&&o.act!==actWas||o!==actOf){actOf=o;actWas=o?o.act:'';if(o&&(actWas==='feint'||actWas==='roulette'||actWas==='rainbow'))fooled(o,actWas)}
    if(!o)predict();
    for(const m of TM)if(m.recv&&clock>m.recvT)m.recv=null;
    planT-=dt;if(planT<=0){planT=.1;for(const m of TM)plan(m)}}
  /* tor wolnej piłki: tarcie, kozły i odbicia od ścian jak w ballStep */
  function predict(){let x=bl.x,y=bl.y,z=bl.z,vx=bl.vx,vy=bl.vy,vz=bl.vz;
    for(let i=0;i<NT;i++){bx[i]=x;by[i]=y;bz[i]=z;const g=y<=.23&&abs(vy)<1.3,f=exp(-TS*(g?.75:.08));x+=vx*TS;z+=vz*TS;vx*=f;vz*=f;if(!g){vy-=12*TS;y+=vy*TS;if(y<.2){y=.2;vy*=-.62;if(vy<1.3)vy=0}}
      if(abs(z)>7.9){z=7.9*sign(z);vz*=-.72}if(abs(x)>13.25){x=13.25*sign(x);vx*=-.7}}}
  /* najwcześniejsza chwila, w której p dobiegnie do wolnej piłki */
  function eta(p){const v=pace(p)*1.05,late=down(p)?.7:p.cd>0?p.cd:.08;for(let i=0;i<NT;i++){if(by[i]>1)continue;const t=i*TS,ax=p.x+p.vx*.2,az=p.z+p.vz*.2;if(hypot(bx[i]-ax,bz[i]-az)-.5<=v*max(0,t-late))return i*TS}return NT*TS+hypot(bx[NT-1]-p.x,bz[NT-1]-p.z)/v}

  function plan(m){
    const o=bl.own,A=m.F;if(!A.length)return;let ph;
    if(o)ph=o.team===m.t?(o.gk?'gkA':'att'):(o.gk?'gkD':'def');
    else{ // wolna piłka: ten, kto będzie pierwszy
      let b=null,bv=99,e=99;for(const p of A){const st=S(p);st.eta=eta(p)-(p===m.chase?.15:0)-(p===m.recv?.45:0)-(p===C.ctlOf(m.t)?.3:0);if(st.eta<bv){bv=st.eta;b=p}}
      for(const q of m.opp)e=min(e,eta(q));m.chase=b;ph=m.recv||bv<e-.2?'att':bv>e+.2||!m.phase?'def':m.phase==='att'||m.phase==='gkA'?'att':'def'}
    if(ph!==m.phase){if((ph==='att')!==(m.phase==='att')){if(ph==='att')m.gain=clock;else if(ph==='def')m.lost=clock}m.phase=ph;
      for(const p of A){const st=S(p);if(st.see!==ph)st.wait=K(p).re*st.c.r*rnd(.6,1.4)}}
    if(ph==='att')attack(m,o||m.chase);else if(ph==='gkA')outlet(m);else defend(m,o)}

  /* przydział n ludzi do n zadań o najmniejszym koszcie (n<=4), COST[i*4+j] */
  const COST=new Float32Array(16),pick_=[0,0,0,0],bestP=[0,0,0,0];let bestC=0;
  function rec(i,n,c,u){if(c>=bestC)return;if(i===n){bestC=c;for(let k=0;k<n;k++)bestP[k]=pick_[k];return}for(let j=0;j<n;j++)if(!(u&1<<j)){pick_[i]=j;rec(i+1,n,c+COST[i*4+j],u|1<<j)}}
  const assign=n=>{bestC=1e9;rec(0,n,0,0)};
  const L_=[],AU=[0,0,0,0],AZ=[0,0,0,0],AR=[0,0,0,0];
  const anchor=(j,r,u,z)=>{AR[j]=r;AU[j]=u;AZ[j]=z};

  /* atak: prowadzący piłkę zajmuje swoje miejsce, reszta dopełnia ustawienie (romb / trójkąt / góra-dół) */
  function attack(m,c){if(!c)return;const s=m.s,cu=c.x*s,cz=c.z;if(abs(cz)>1.1)m.side=sign(cz);const d=m.side,fast=clock-m.gain<2.2?1.8:0;
    L_.length=0;for(const p of m.F)if(p!==c)L_.push(p);const n=L_.length;if(!n)return;
    if(n===1){ // 3 na 3: raz wyjście do przodu, raz podanie zwrotne; minimum 0,9 s przy jednej decyzji
      if(clock>m.k1T){const near=nearOpp(c,m.opp),w=near<1.7&&cu>-3||cu>6.5?1:0;if(w!==m.k1){m.k1=w;m.k1T=clock+.9}}
      if(m.k1)anchor(0,SAFE,clamp(cu-2.6,-7,6.2),-d*2.2);else anchor(0,HIGH,clamp(cu+4+fast,-3,9),-d*3.6)}
    else{
      const low=cu<-4.5,off=clamp((abs(cz)-1)/2.5,0,1); // off: 0 prowadzący w osi (partnerzy na oba skrzydła), 1 przy linii
      if(n===2){anchor(0,SAFE,low?cu+1:clamp(cu-3.4,-8.5,3.4),low?-d*4:lerp(d*3.8,cz*.25-d*.8,off));anchor(1,HIGH,clamp(cu+4+fast,-2,9),low?d*2.2:-d*4.9)}
      else{anchor(0,SAFE,low?cu+.8:clamp(cu-3.8,-8.5,3.6),low?-d*4.6:cz*.2);
        anchor(1,WIDE,low?cu+4.2:clamp(cu+1.4+fast,-4.5,7.4),low?d*5.3:-d*5.3);
        anchor(2,HIGH,clamp(cu+5.2+fast,1,9.2),cu>5?-d*1.6:low?-d*1.2:d*lerp(4.2,.9,off))}}
    for(let i=0;i<n;i++){const p=L_[i],st=S(p);for(let j=0;j<n;j++)COST[i*4+j]=hypot(p.x*s+p.vx*s*.3-AU[j],p.z+p.vz*.3-AZ[j])-(st.role===AR[j]?1.8:0)+(AR[j]===SAFE?-st.c.df:st.c.df*.4)}
    assign(n);for(let i=0;i<n;i++){const st=S(L_[i]),j=bestP[i];if(st.role!==AR[j]){st.role=AR[j];st.th=min(st.th,.12)}st.au=AU[j];st.az=AZ[j]}S(c).role=-1}
  /* nasz bramkarz ma piłkę: dwóch pokazuje się blisko po bokach, reszta wyżej */
  function outlet(m){const s=m.s,n=m.F.length,g=C.gkOf(m.t),d=g&&g.z>0?1:-1;
    if(n===1)anchor(0,WIDE,-6,d*3.5);else if(n===2){anchor(0,SAFE,-6.8,d*4);anchor(1,HIGH,-1.5,-d*3)}
    else{anchor(0,SAFE,-7.4,d*4.3);anchor(1,WIDE,-6.6,-d*4.6);anchor(2,HIGH,n===3?-.5:-2.6,n===3?d*.8:-d*.6);if(n===4)anchor(3,HIGH,3.4,d*3.2)}
    for(let i=0;i<n;i++){const p=m.F[i],st=S(p),w=p===C.ctlOf(m.t)?.35:1;for(let j=0;j<n;j++)COST[i*4+j]=w*hypot(p.x*s-AU[j],p.z-AZ[j])-(st.au===AU[j]?1.2:0)}
    assign(n);for(let i=0;i<n;i++){const st=S(m.F[i]),j=bestP[i];st.role=AR[j];st.au=AU[j];st.az=AZ[j]}}
  function nearOpp(p,opp){let d=99;for(const q of opp)if(!down(q))d=min(d,dist(p,q));return d}

  /* obrona: jeden naciska, reszta kryje; najmniej potrzebny z kryjących asekuruje środek */
  function defend(m,o){const s=m.s,A=m.F,ctl=C.ctlOf(m.t),gk=o&&o.gk;let car=o,pr=null,bv=99;
    if(!o){pr=m.chase;let b=9;for(const q of m.opp){const e=eta(q);if(e<b){b=e;car=q}}}
    else if(!gk){for(const p of A){const gx=o.x+o.vx*.3-s*.8,gz=o.z+o.vz*.3,behind=(p.x-o.x)*s>.3?1.6:0;let c=hypot(p.x-gx,p.z-gz)+behind+(down(p)?5:0)-(p===m.press?1.1:0);if(p===ctl&&(p.sp>1||dist(p,o)<1.3))c-=1.3;if(c<bv){bv=c;pr=p}}}
    m.press=gk?null:pr;L_.length=0;for(const p of A)if(p!==m.press)L_.push(p);const n=L_.length;if(!n)return;
    let k=0;for(const q of m.opp)if(q!==car&&k<n)MK[k++]=q;while(k<n)MK[k++]=null;
    let cv=-1,cw=9;for(let j=0;j<n;j++){const q=MK[j];const th=q?threat(q.x*-s,q.z):0;if(th<cw){cw=th;cv=j}markPos(m,q,j)}
    if(!gk&&car){ // asekuracja: na linii piłka–własna bramka, trochę w stronę swojego podopiecznego
      const bu=bl.x*s,q=MK[cv],l=hypot(-LX-bu,bl.z)||1,r=min(3,l*.45),w=q?(n===1?.5:.35):0,cu=bu+(-LX-bu)/l*r,cz=bl.z-bl.z/l*r;AU[cv]=lerp(cu,AU[cv],w);AZ[cv]=lerp(cz,AZ[cv],w)}
    const pu=m.press?m.press.x*s:bl.x*s,pz=m.press?m.press.z:bl.z;for(let j=0;j<n;j++){for(let i=0;i<n;i++)if(i!==j)apart(j,AU[i],AZ[i],2.5,.5);if(!gk)apart(j,pu,pz,2.1,1)}
    for(let i=0;i<n;i++){const p=L_[i],st=S(p),w=p===ctl?.3:1;for(let j=0;j<n;j++)COST[i*4+j]=w*hypot(p.x*s-AU[j],p.z-AZ[j])-(st.mark===MK[j]&&MK[j]?1.5:0)-(MK[j]?threat(MK[j].x*-s,MK[j].z)*1.5*w:0)-(j===cv?st.c.df*.5:0)}
    assign(n);m.cover=null;for(let i=0;i<n;i++){const p=L_[i],st=S(p),j=bestP[i];st.mark=MK[j];st.role=-1;st.au=AU[j];st.az=AZ[j];if(j===cv)m.cover=p}}
  function apart(j,u,z,r,f){let du=AU[j]-u,dz=AZ[j]-z;const d=hypot(du,dz);if(d>=r)return;if(d<.05){du=-1;dz=AZ[j]>0?-.5:.5}const k=(r-d)*f/max(d,.05);AU[j]=clamp(AU[j]+min(0,du*k)*.8+max(0,du*k)*.2,-LX+2.3,8);AZ[j]=clamp(AZ[j]+dz*k,-6.2,6.2)}
  const MK=[null,null,null,null];
  /* miejsce krycia: między rywalem a bramką, wychylone ku piłce; im dalej od piłki, tym luźniej i bardziej do środka */
  function markPos(m,q,j){const s=m.s,gk=bl.own&&bl.own.gk;if(!q){AU[j]=clamp(bl.x*s-4,-9,2);AZ[j]=bl.z*.3;return}
    const qu=q.x*s+q.vx*s*.25,qz=q.z+q.vz*.25,bu=bl.x*s,db=hypot(qu-bu,qz-bl.z)||1,dg=hypot(qu+LX,qz)||1,tight=clamp(1.25-(db-2)/9-(dg-4)/22,.25,1),g=lerp(2.6,.85,tight)*(gk?1.25:1);
    let u=qu+(-LX-qu)/dg*g+(bu-qu)/db*g*.6,z=qz-qz/dg*g+(bl.z-qz)/db*g*.6;z*=lerp(.78,1,tight);
    if(gk)u=min(u,2.4);else u=min(u,max(bu-.8,-8.5));AU[j]=clamp(u,-LX+2.3,8);AZ[j]=clamp(z,-6,6)}

  /* ---------- oceny ---------- */
  /* szansa bramkowa z punktu (u,z): widoczny kąt bramki i odległość */
  function threat(u,z){const d=max(.3,LX-u),a=atan2(GW-z,d)+atan2(GW+z,d);return clamp(a/1.15,0,1)*clamp(1.2-hypot(d,z)/11,0,1)}
  const val=(u,z)=>.12+.28*(u+LX)/(2*LX)+threat(u,z)*.75;
  /* prześwit linii (ax,az)->(x,z): najmniejszy zapas przeciwników, z czasem lotu piłki */
  function lane(ax,az,x,z,opp,v=9){const dx=x-ax,dz=z-az,l=hypot(dx,dz)||1;let m=9;
    for(const e of opp){if(down(e))continue;const k=clamp(((e.x-ax)*dx+(e.z-az)*dz)/(l*l),.12,1),t=k*l/v;m=min(m,hypot(ax+dx*k-e.x-e.vx*t*.4,az+dz*k-e.z-e.vz*t*.4)-.45-max(0,t-.22)*3)}return m}

  /* ---------- pojedynczy zawodnik ---------- */
  function step(p,dt){if(!(dt>0))return;sync(dt);const m=TM[p.team],st=S(p),k=K(p);p.aiT-=dt;st.th-=dt;st.run-=dt;st.burst-=dt;st.bite-=dt;st.sl-=dt;
    p.stam=clamp(p.stam+dt*(st.sprint?-.2:.11),0,1);
    if(st.see!==m.phase){st.wait-=dt;if(st.wait<=0){st.see=m.phase;st.th=0;st.idle=false}}
    if(bl.own===p){st.see=m.phase;onBall(p,m,st,k,dt);return}
    st.hold=0;
    if(!bl.own&&m.chase===p){chase(p,m,st,k,dt);return}
    if(st.see===''){go(p,st,p.x,p.z,0,dt);return}
    if(st.see==='att'||st.see==='gkA')support(p,m,st,k,dt);
    else if(m.press===p&&bl.own&&!bl.own.gk)press(p,m,st,k,dt);
    else guard(p,m,st,k,dt)}

  /* bieg do wolnej piłki: prosto w punkt przecięcia */
  function chase(p,m,st,k,dt){
    const hc=C.ctlOf(p.team);if(hc&&hc!==p&&dist(hc,bl)<1.6){guard(p,m,st,k,dt);return}
    let i=0,v=pace(p)*1.1;for(;i<NT-1;i++)if(by[i]<1&&hypot(bx[i]-p.x,bz[i]-p.z)-.35<=v*i*TS)break;
    const d=hypot(bx[i]-p.x,bz[i]-p.z);st.idle=false;st.role=-1;
    run(p,st,bx[i],bz[i],sprintable(p,st,d>2.2)?pace(p)*k.sp:pace(p)*(m.recv===p&&d<1.5?.75:1),dt,true)}

  /* bez piłki w ataku */
  function support(p,m,st,k,dt){const s=m.s,c=bl.own||m.recv||m.chase||p;
    if(st.th<=0){st.th=rnd(.28,.48);if(st.run<=0){
      // wybiegnięcie za plecy obrońcy: gdy prowadzący ma czas, a przed nami jest pusto
      const e=closest(p,m.opp),pu=p.x*s;if(c!==p&&!c.gk&&(st.role!==SAFE||m.F.length===2)&&p.stam>.45&&pu<7.5&&pu>c.x*s-2&&e&&dist(e,p)<3.6&&nearOpp(c,m.opp)>1.1&&chance(k.run)){
        const ru=min(9.4,pu+rnd(3,4.6)),rz=clamp(p.z*(ru>6?.55:.9)+(p.z>e.z?.8:-.8),-5.6,5.6);if(lane(c.x,c.z,ru*s,rz,m.opp,10)>.1&&crowd(p,ru*s,rz,m.F)>2.6){st.run=1.15;st.tx=ru*s;st.tz=rz;st.idle=false;st.has=true}}
      if(st.run<=0)findSpot(p,m,st,c)}}
    if(!st.has){st.tx=st.au*s||p.x;st.tz=st.az||0}
    if(st.run>0&&hypot(st.tx-p.x,st.tz-p.z)<.5)st.run=0;
    const d=hypot(st.tx-p.x,st.tz-p.z),V=pace(p),hot=st.run>0||clock-m.gain<2&&d>2.5&&st.role!==SAFE||d>6;
    go(p,st,st.tx,st.tz,sprintable(p,st,hot)?V*k.sp:d>3?V*.95:d>1.6?V*.74:V*.5,dt)}
  function closest(p,l){let b=null,d=99;for(const q of l){const e=dist(p,q);if(e<d){d=e;b=q}}return b}
  function crowd(p,x,z,F){let d=99;for(const q of F)if(q!==p){const st=S(q);d=min(d,hypot(q.x-x,q.z-z),q!==C.ctlOf(q.team)&&q!==bl.own&&st.has?hypot(st.tx-x,st.tz-z):99)}return d}
  /* najlepsze wolne miejsce w okolicy swojej roli */
  function spot(p,m,st,c,x,z){const s=m.s,u=x*s,gk=c.gk,dA=hypot(u-st.au,z-st.az),db=hypot(x-c.x,z-c.z),near=crowd(p,x,z,m.F);let e=9;for(const q of m.opp)e=min(e,hypot(q.x+q.vx*.3-x,q.z+q.vz*.3-z));
    const safe=st.role===SAFE&&!gk,ln=clamp((lane(c.x,c.z,x,z,m.opp)+.2)/1.3,0,1);
    return ln*(safe?.6:1)+min(e,3)*.2-(near<3.8?(3.8-near)*.6:0)-dA*(safe?.36:.33)-max(0,db-8.5)*.12*(gk?0:1)-(db<2.8?(2.8-db)*.5:0)+(u>2?threat(u,z)*.8:0)-max(0,abs(z)-5.9)*.9-max(0,u-10)*.8}
  function findSpot(p,m,st,c){const s=m.s,ax=st.au*s,az=st.az;if(!isFinite(ax+az)||st.au===undefined)return;let b=st.has?spot(p,m,st,c,st.tx,st.tz)+.28:-99,X=st.tx,Z=st.tz;const a0=C.random()*2;
    for(let i=0;i<13;i++){const r=i?i<6?1.3:2.6:0,a=a0+i*1.2566+(i>5?i*.4:0),x=clamp(ax+cos(a)*r,-LX+1.8,LX-1.8),z=clamp(az+sin(a)*r,-6.2,6.2),v=spot(p,m,st,c,x,z);if(v>b){b=v;X=x;Z=z}}
    st.tx=X;st.tz=Z;st.has=true}

  /* krycie i asekuracja */
  function guard(p,m,st,k,dt){if(st.au===undefined){go(p,st,p.x,p.z,0,dt);return}
    const s=m.s,x=st.au*s,z=st.az;st.has=false;st.run=0;if(st.th<=0||hypot(x-st.tx,z-st.tz)>1.6){st.th=rnd(.1,.18)+k.re*.4;st.tx=x+rnd(-.12,.12);st.tz=z+rnd(-.12,.12)}
    const d=hypot(st.tx-p.x,st.tz-p.z),V=pace(p),q=st.mark,late=(p.x-st.tx)*s>1.5&&bl.own&&!bl.own.gk,hot=late&&d>2.2||q&&q.sp>4.6&&d>1.8;
    go(p,st,st.tx,st.tz,sprintable(p,st,hot)?V*k.sp:d>2.6||late?V*1.02:d>1.2?V*.8:V*.5,dt)}

  /* nacisk na prowadzącego: dobiec od strony bramki, poczaić się, zaatakować piłkę */
  function press(p,m,st,k,dt){const o=bl.own,s=m.s,dx=bl.x-p.x,dz=bl.z-p.z,d=hypot(dx,dz)||.01,V=pace(p);st.has=false;st.idle=false;st.run=0;
    if(st.bite>0){run(p,st,p.x+st.bx*2,p.z+st.bz*2,V*.5,dt,false);return}
    const gl=hypot(-s*LX-bl.x,bl.z)||1,nx=(-s*LX-bl.x)/gl,nz=-bl.z/gl,bu=bl.x*s,past=(p.x-bl.x)*s>.5; // past: rywal już nas minął
    if(d<2.3){st.jock-=dt;if(st.jock<=0){st.stab=st.stab?0:1;st.jock=(st.stab?k.st:k.jo)*rnd(.7,1.3)*(st.stab||bu<-5||m.F.length<2?1:1.1)}}else{st.stab=0;st.jock=k.jo*rnd(.2,.7)}
    const hard=st.stab||past||bu<-7&&C.lev>0||k.pr>0&&clock-m.lost<1.2*k.pr,gap=d>2.6?.9:hard?.05:k.gap,ld=min(.45,d*.1+.08);
    const tx=bl.x+o.vx*ld+nx*gap,tz=bl.z+o.vz*ld+nz*gap,far=hypot(tx-p.x,tz-p.z);
    run(p,st,tx,tz,sprintable(p,st,d>3.2||past&&d>.8)?V*k.sp:hard||d>2.6?V*1.03:min(V*.95,max(1.2,far*3.2)),dt,true);
    if(d<2.6&&!past){p.jw=true;p.ang=C.angLerp(p.ang,atan2(bl.x-p.x,bl.z-p.z),.3)}
    // wślizg: tylko gdy piłka w zasięgu, nie w plecy i gdy ma to sens (zagrożenie albo ktoś asekuruje)
    if(st.sl<=0&&d>.75&&d<1.65){st.sl=.15;const ax=bl.x+o.vx*.18-p.x,az=bl.z+o.vz*.18-p.z,al=hypot(ax,az)||1,back=o.sp>2?(o.vx*ax+o.vz*az)/(o.sp*al):0,need=(past||bu<-6.5?1.6:m.cover&&!down(m.cover)?.7:.15)*(o.sp>3?1:.4);
      if(back<.72&&o.act!=='rainbow'&&p.cd<=0&&chance(k.sl*need)){p.ang=atan2(ax,az);C.slide(p);st.sl=2.5}}}
  /* zwód lub sztuczka: obrońca przy piłce daje się nabrać na chwilę i idzie w złą stronę; tęcza każe się cofać */
  function fooled(o,a){const m=TM[1-o.team];for(const p of m.F){if(p===C.ctlOf(p.team)||down(p))continue;const st=S(p),d=dist(p,o);if(d>2.5)continue;const k=K(p);
    st.stab=0;st.jock=k.jo;if(a==='rainbow'){st.bite=k.re*rnd(.6,1.2);st.bx=-m.s*.8;st.bz=0}else{const e=-(o.dir||1);st.bite=k.re*(a==='roulette'?1.25:.9)*rnd(.5,1.3);st.bx=cos(o.ang)*e;st.bz=-sin(o.ang)*e}}}

  /* ---------- z piłką ---------- */
  function onBall(p,m,st,k,dt){st.hold+=dt;const s=m.s,u=p.x*s,z=p.z,V=pace(p);let e=null,nd=99,fr=99; // nd najbliższy rywal, fr najbliższy z przodu
    for(const q of m.opp){if(down(q))continue;const d=dist(p,q);if(d<nd){nd=d;e=q}if((q.x-p.x)*s>-.3)fr=min(fr,d)}
    if(st.th<=0&&!p.act&&st.hold>.12){st.th=k.th*rnd(.8,1.25);if(decide(p,m,st,k,u,z,e,nd,fr))return}
    // kierunek prowadzenia: 16 promieni, wygrywa postęp bez wchodzenia w rywala i w ścianę
    st.dt-=dt;if(st.dt<=0){st.dt=.1;let b=-99,ba=st.da;const gu=9.6,gz=clamp(z*.25,-1.6,1.6),gl=hypot(gu-u,gz-z)||1,wx=(gu-u)/gl*s,wz=(gz-z)/gl,L=1.9;
      for(let i=-1;i<16;i++){const a=i<0?st.da:i*PI/8,cx=sin(a),cz=cos(a),x=p.x+cx*L,zz=z+cz*L,uu=x*s;let v=(cx*wx+cz*wz)*.9+cos(a-st.da)*.5;
        for(const q of m.opp){if(down(q))continue;const qx=q.x+q.vx*.25-p.x,qz=q.z+q.vz*.25-z,t=clamp((qx*cx+qz*cz)/L,0,1),d=hypot(cx*L*t-qx,cz*L*t-qz);if(d<1.6)v-=(1.6-d)*1.05}
        for(const q of m.F)if(q!==p){const d=hypot(q.x-x,q.z-zz);if(d<1.6)v-=(1.6-d)*.35}
        v-=max(0,abs(zz)-5.8)*1.5+max(0,uu-10.2)*1.6+max(0,-uu-9.5)*1.2;if(v>b){b=v;ba=a}}
      st.db=ba}
    st.da+=wrap((st.db??st.da)-st.da)*(1-exp(-dt*9));
    const open=fr>3.6,sp=sprintable(p,st,(st.burst>0||open&&u<7)&&abs(z)<6)?V*(1+(k.sp-1)*.75):V*(nd<1.7?.92:.96);st.v=lerp(st.v,sp,1-exp(-dt*7));
    C.move(p,sin(st.da),cos(st.da),st.v,dt)}
  function decide(p,m,st,k,u,z,e,nd,fr){const s=m.s,c=st.c,ns=()=>rnd(-k.ns,k.ns),tight=nd<1.25;
    // strzał
    let q=threat(u,z);if(q>.08)for(const o of m.opp){if(down(o)||(o.x-p.x)*s<.2)continue;const t=(o.x-p.x)/(s*LX-p.x);if(abs(p.z*(1-t)-o.z)<.5)q*=.55}
    const need=.36-min(.12,st.hold*.035)-(tight?.05:0);
    // podanie
    let bq=null,bp=-9,bX=0,bZ=0,bl_=0;
    for(const w of m.F){if(w===p||down(w))continue;const sw=S(w),d0=dist(p,w);if(d0<1.8||d0>14)continue;const v0=passV(d0),t=passT(d0,v0);let x,zz;
      if(sw.run>0&&w!==C.ctlOf(w.team)){const l=hypot(sw.tx-w.x,sw.tz-w.z)||1,r=min(l,pace(w)*1.15*t);x=w.x+(sw.tx-w.x)/l*r;zz=w.z+(sw.tz-w.z)/l*r}else{x=w.x+w.vx*t*.75;zz=w.z+w.vz*t*.75}
      x=clamp(x,-LX+1,LX-.9);zz=clamp(zz,-6.6,6.6);const cl=lane(bl.x,bl.z,x,zz,m.opp,v0),pr=clamp(.62+cl*.55,.02,.97),lob=cl<0&&d0>5.5&&nd>1?.5:0,P1=max(pr,lob),on=min(3,nearOpp(w,m.opp))/3,uu=x*s;
      const sc=P1*(val(uu,zz)+on*.16+(sw.run>0?.06:0))-(1-P1)*(u<-3?.32:.16)-(w===st.from&&st.hold<.8&&sw.run<=0?.05:0)+ns()*.7;if(sc>bp){bp=sc;bq=w;bX=x;bZ=zz;bl_=pr<lob?1:0}}
    bp*=.5+.5*c.pa;
    if(q*c.sh>need&&q*.75+.3>bp-.02&&chance(k.sh)){const g=C.gkOf(1-p.team),gz=g?g.z:0,far=abs(gz)>.25?-sign(gz):p.act?1:chance(.5)?1:-1;C.shoot(p,clamp(rnd(.45,.8)+(LX-u)*.02,.4,.95),far*rnd(.55,1)*k.aim+rnd(-.5,.5)*(1-k.aim));return true}
    const loss=fr<1.2?.42:fr<2?.24:nd<1.2?.2:.04,keep=val(min(u+1.6,10),z*.85)*(1-loss/(.4+.6*c.dr))+.1-max(0,st.hold-1.1)*.05-(abs(z)>5.8||u>10?.08:0)+ns()*.7;
    const rush=st.hold<.55&&nd>1.1&&S(bq||p).run<=0;
    if(bq&&!rush&&bp>keep+.05){pass(p,bq,bX,bZ,bl_,m,st,k,nd);return true}
    // zwód na obrońcę stojącego na drodze
    if(e&&nd>.7&&nd<1.75&&p.fcd<=0&&p.stam>.25&&((e.x-p.x)*sin(st.da)+(e.z-p.z)*cos(st.da))/nd>.35&&chance(k.ft*c.dr)){if(C.feint(p,nd)){st.burst=.8;return true}}
    // przyparty pod własną bramką: wybicie wzdłuż ściany
    if(u<-7.5&&nd<1&&st.hold>.5&&chance(.25)){const zz=(z>=0?1:-1);C.kickBall(p,s*10,3.2,zz*2.5);return true}
    return false}
  const passV=d=>clamp(6+d*.85,7.6,14),passT=(d,v)=>-log(max(.15,1-.75*d/v))/.75;
  /* podanie w tempo; podający od razu wychodzi na klepkę */
  function pass(p,q,x,z,lob,m,st,k,nd){let dx=x-bl.x,dz=z-bl.z;const d=hypot(dx,dz)||1,er=rnd(-1,1)*(k.err/st.c.pa+(nd<1?.03:0)),ca=cos(er),sa=sin(er),v=lob?clamp(d/.95,6,13):passV(d);
    const fx=(dx*ca-dz*sa)/d,fz=(dx*sa+dz*ca)/d;p.ang=atan2(fx,fz);C.kickBall(p,fx*v,lob?5.2:d>8?2.2:.6,fz*v);
    m.recv=m.chase=q;m.recvT=C.now+1.7;S(q).from=p;planT=0;st.hold=0;
    const u=p.x*m.s;if(u<7&&p.stam>.35&&chance(.35+k.run)&&(m.F.length<4||st.c.df<1)){st.run=1.2;st.has=true;st.tx=m.s*min(9.3,u+4);st.tz=clamp(p.z*.8,-5.5,5.5);st.idle=false}}

  /* ---------- ruch ---------- */
  function sprintable(p,st,want){const lo=cpu(p)?.08:.45;st.sprint=want&&(st.sprint?p.stam>lo:p.stam>lo+.12);return st.sprint}
  /* dojście na pozycję: rusza dopiero, gdy naprawdę trzeba, zwalnia przed celem, stojąc patrzy na piłkę */
  function go(p,st,x,z,v,dt){const d=hypot(x-p.x,z-p.z);if(st.idle){if(d<st.slack){st.sprint=false;st.v=0;hold(p,st,dt);return}st.idle=false}else if(d<.22){st.idle=true;st.slack=rnd(.55,.95);hold(p,st,dt);return}
    run(p,st,x,z,min(v,.7+d*2.6),dt,false)}
  function hold(p,st,dt){C.move(p,0,0,0,dt);const a=wrap(atan2(bl.x-p.x,bl.z-p.z)-p.ang);if(abs(a)>.3)st.turn=true;else if(abs(a)<.06)st.turn=false;if(st.turn)p.ang+=a*(1-exp(-dt*7))}
  /* bieg w stronę (x,z) z omijaniem innych; wolny bieg przodem do piłki */
  function run(p,st,x,z,v,dt,ball){let dx=x-p.x,dz=z-p.z;const d=hypot(dx,dz)||.001;dx/=d;dz/=d;const w=min(1,d/.35);
    for(const q of P){if(q===p||ball&&q===bl.own)continue;const ex=q.x+q.vx*.2-p.x-p.vx*.2,ez=q.z+q.vz*.2-p.z-p.vz*.2,e=hypot(ex,ez);if(e>(q.team===p.team?1.9:1.2)||e<.01)continue;const f=q.team===p.team?(1.9-e)*.9:(1.2-e)*.6,t=(dx*ez-dz*ex)>0?1:-1;
      dx+=-ex/e*f*.55+dz*t*f*.6;dz+=-ez/e*f*.55-dx*t*f*.6}
    const l=hypot(dx,dz)||1;dx/=l;dz/=l;const k=1-exp(-dt*(ball?14:7));st.dx+=(dx-st.dx)*k;st.dz+=(dz-st.dz)*k;const n=hypot(st.dx,st.dz)||1,a0=p.ang;
    st.v+=clamp(v-st.v,-15*dt,9*dt);C.move(p,st.dx/max(n,.5)*w,st.dz/max(n,.5)*w,st.v,dt);
    const b=atan2(bl.x-p.x,bl.z-p.z),mv=atan2(st.dx,st.dz),off=abs(wrap(b-mv));
    // wolno: przodem do piłki, szybko lub tyłem do kierunku: przodem do biegu; histereza, żeby się nie wiercił
    st.face=!ball&&(st.face?st.v<3.3&&(off<2.3||st.v<2):st.v<2.3&&(off<1.8||st.v<1.4));if(!ball)p.ang=a0+wrap((st.face?b:mv)-a0)*(1-exp(-dt*(st.face?5:7.5)))}
  return{step,state:S,team:TM}}
