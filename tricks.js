import {PI,abs,atan2,clamp,cos,hypot,lerp,max,min,pick,random,rnd,sin} from './core.js';
/* ================= ZWODY I SZTUCZKI =================
   Każda sztuczka to mała choreografia na "scenie": początek w miejscu zawodnika, +z = kierunek biegu z chwili startu (p.ta), +x = LEWA strona zawodnika.
   Ta sama tablica prowadzi ciało, piłkę i obie stopy, dlatego but zawsze jest tam, gdzie piłka.
   Zapis dla dir=+1 (w lewo); dir=-1 to lustro: x i skręty ze znakiem minus, stopy zamienione.
   Stopa 0 = lokalne x<0 (prawa), stopa 1 = lokalne x>0 (lewa). Odcinki stopy:
   ['p',t0,t1,x,z,skręt]        stoi na parkiecie
   ['f',t0,t1,x,y,z,pochył]     w powietrzu
   ['b',t0,t1,dx,y,dz,pochył]   jedzie z piłką: przesunięcie od środka piłki, y od jej spodu
   ostatnie pole (opcjonalne) to {h:wysokość przeniesienia, s:odchylenie toru w bok} PRZED odcinkiem. */
const BR=.2;
const track=(...k)=>{const n=k[0].length-1,t=k.map(a=>a[0]),v=k.map(a=>a.slice(1)),m=v.map((a,i)=>a.map((x,c)=>{
  if(!i)return(v[1][c]-x)/(t[1]-t[0]);if(i===v.length-1)return(x-v[i-1][c])/(t[i]-t[i-1]);
  const p=(x-v[i-1][c])/(t[i]-t[i-1]),q=(v[i+1][c]-x)/(t[i+1]-t[i]);return p*q<=0?0:2*p*q/(p+q)}));return{t,v,m,n}};
const ev=(K,u,o)=>{const t=K.t,l=t.length-1;u=clamp(u,t[0],t[l]);let i=0;while(i<l-1&&u>t[i+1])i++;const h=t[i+1]-t[i],x=(u-t[i])/h,y=x*x,z=y*x;
  for(let c=0;c<K.n;c++)o[c]=(2*z-3*y+1)*K.v[i][c]+(z-2*y+x)*h*K.m[i][c]+(3*y-2*z)*K.v[i+1][c]+(z-y)*h*K.m[i+1][c];return o};
export const TR={
 feint:{T:.62,cd:1.1,st:.16,hit:.2,ph:[PI+.23,.23],
  root:track([0,0,0,0],[.1,-.07,.33,-.12],[.2,-.17,.59,-.26],[.28,-.13,.76,-.08],[.36,.08,.95,.34],[.48,.54,1.33,.8],[.62,1.16,1.83,.88]), // x, z, skręt ciała
  ball:track([0,0,.2,.56],[.1,.05,.2,.8],[.2,.1,.2,.96],[.27,.15,.2,1.03],[.34,.36,.2,1.17],[.48,1,.2,1.66],[.62,1.6,.2,2.18]),
  feet:[[['p',-.3,-.1,-.1,-.45,0],['p',.13,.35,-.47,.66,-.35],['p',.55,.8,1.0,1.95,.85,{h:.17}]],
   [['p',-.2,.13,.1,.12,0],['b',.25,.35,-.235,.05,-.05,.12,{h:.07}],['p',.42,.56,.5,1.28,.75,{h:.05}],['p',.75,.9,1.6,2.5,.88,{h:.16}]]],
  snd:[[.13,'squeak'],[.26,'kick',.25]]},
 roulette:{T:.92,cd:2.2,st:.24,hit:.34,steer:.5,ph:[PI-.15,-.15],
  root:track([0,0,0,0],[.1,.03,.34,.05],[.22,.12,.62,1.15],[.34,.24,.8,2.5],[.46,.34,.98,3.65],[.56,.42,1.2,4.55],[.68,.48,1.6,5.55],[.8,.51,2.16,6.12],[.92,.53,2.84,2*PI]),
  ball:track([0,0,.2,.6],[.11,-.03,.2,.93],[.2,-.03,.2,.9],[.32,.01,.2,.7],[.42,.07,.2,.62],[.49,.1,.2,.68],[.57,.16,.2,1],[.66,.27,.2,1.6],[.8,.41,.2,2.56],[.92,.48,.2,3.4]),
  feet:[[['p',-.3,-.12,-.1,-.3,0],['b',.1,.385,0,.4,.02,.12,{h:.16}],['p',.45,.63,.55,1.0,3.9,{h:.05}],['p',.84,1.1,.42,2.95,6.28,{h:.18}]],
   [['p',-.2,-.02,.1,.1,0],['p',.07,.37,.33,.7,.5,{h:.08}],['b',.45,.635,0,.4,0,.1,{h:.1}],['p',.71,.85,.57,1.95,6.1,{h:.03}],['p',1.05,1.3,.6,3.8,6.28,{h:.16}]]],
  snd:[[.1,'kick',.08],[.2,'squeak'],[.45,'kick',.08],[.63,'kick',.2]]},
 rainbow:{T:.66,cd:3.2,st:.34,hit:.44,fly:.42,ph:[.1,PI+.1],
  root:track([0,0,0,0],[.08,0,.27,0],[.16,.01,.46,.03],[.26,.01,.62,.05],[.34,.01,.75,.03],[.42,0,.92,0],[.54,0,1.36,0],[.66,0,1.92,0]),
  ball:track([0,.02,.2,.54],[.08,.04,.2,.6],[.16,.05,.2,.61],[.25,.05,.225,.59],[.33,.05,.31,.575],[.38,.05,.42,.57],[.42,.04,.62,.565],[.46,.04,.86,.75]),
  feet:[[['p',-.3,.0,-.1,.08,0],['b',.12,.31,-.02,.08,-.27,.35,{h:.09}],['p',.36,.54,-.1,.86,0,{h:.03}],['p',.76,.95,-.08,2.7,0,{h:.18}]],
   [['p',-.3,-.06,.1,-.1,0],['p',.14,.31,.1,.9,.05,{h:.14,s:.16}],['b',.37,.42,0,-.06,.24,1.15,{h:0}],['f',.47,.48,.09,.5,.78,1.3,{h:.02}],['p',.6,.72,.09,1.95,0,{h:.06}],['p',.9,1.1,.1,3,0]]],
  snd:[[.15,'squeak'],[.4,'kick',.35]]}};
export const isTrick=a=>a==='feint'||a==='roulette'||a==='rainbow';

const rt=[0,0,0],r0=[0,0,0],bt=[0,0,0],A=[0,0,0,0,0],Z=[0,0,0,0,0];
/* odcinek stopy w chwili t: o = x, y, z, pochylenie, skręt (skręt przy piłce idzie za ciałem) */
const segAt=(S,g,t,o)=>{if(g[0]==='p'){o[0]=g[3];o[1]=0;o[2]=g[4];o[3]=0;o[4]=g[5]}
  else if(g[0]==='f'){o[0]=g[3];o[1]=g[4];o[2]=g[5];o[3]=g[6];o[4]=0}
  else{ev(S.ball,t,bt);ev(S.root,t,r0);o[0]=bt[0]+g[3];o[1]=bt[1]-BR+g[4];o[2]=bt[2]+g[5];o[3]=g[6];o[4]=r0[2]}return o};
const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
/* cel stopy i dla js/anim.js: wynik w układzie ciała (F.gx, gz), wysokość, pochylenie, skręt i czy stoi */
export function trickFoot(s,i,F,size){
  const S=TR[s.act],d=s.dir<0?-1:1,t=s.at||0,L=S.feet[d>0?i:1-i];let k=0;while(k<L.length-1&&t>=L[k+1][1])k++;
  const a=L[k],b=L[k+1];segAt(S,a,t,A);F.non=a[0]==='p'&&t<=a[2];
  if(t>a[2]&&b){const x=(t-a[2])/(b[1]-a[2]),e=sm(x),q=b[b.length-1],h=typeof q==='object'?q:{},y=sin(PI*clamp(x,0,1));segAt(S,b,t,Z);for(let c=0;c<5;c++)A[c]=lerp(A[c],Z[c],e);
    A[0]+=(h.s||0)*y;A[1]+=(h.h??.1)*y;A[3]+=.6*sin(PI*Math.pow(clamp(x,0,1),.6))*(a[0]==='p'?1:.4)}
  ev(S.root,t,rt);const x=(A[0]-rt[0])*d,z=A[2]-rt[1],w=(s.ta??s.ang??0)-(s.ang||0),c=cos(w),q=sin(w);
  F.gx=x*c+z*q;F.gz=z*c-x*q;F.gy=A[1]/size;F.gp=A[3];F.ga=A[4]*d+w}

/* ---------------- logika ---------------- */
let X; // to, czego potrzebujemy z index.html: bl, P, lev(), act, say, snd, kick(), busy, event, LX
export const tricksInit=x=>{X=x};
const wrap=a=>atan2(sin(a),cos(a));
const inside=(x,z)=>abs(x)<X.LX-.35&&z>-6.95&&z<7.4;
/* najmniejszy skręt sceny, przy którym wyjście mieści się w sali (przy ścianie ucieczka idzie wzdłuż niej) */
function room(p,S,d){ev(S.root,S.T,rt);const s=p.rig.size,ax=(rt[0]*d)*s,az=(rt[1]+.7)*s;
  for(let k=0;k<17;k++)for(const g of[-d,d]){const f=k*.11*g,c=cos(p.ang+f),q=sin(p.ang+f);if(inside(p.x+ax*c+az*q,p.z+az*c-ax*q))return f}return 0}
/* strona bez wskazania przez gracza: wychylenie gałki w bok, a jak go nie ma, to od najbliższego rywala */
export function autoSide(p,ix=0,iz=0){const lx=cos(p.ang),lz=-sin(p.ang),v=ix*lx+iz*lz;if(abs(v)>.35)return v>0?1:-1;
  let e,n=4;for(const q of X.P)if(q.team!==p.team&&!q.gk){const d=hypot(q.x-p.x,q.z-p.z);if(d<n){n=d;e=q}}
  const w=e?(e.x-p.x)*lx+(e.z-p.z)*lz:0;return abs(w)<.05?pick([-1,1]):w>0?-1:1}
/* start; dir: 1 = w lewo zawodnika, -1 = w prawo, 0 = sam wybiera. Zwraca, czy się udało zacząć. */
export function trick(p,a,dir=0){const S=TR[a];
  if(!S||p.act&&p.act!=='cut'||p.fcd>0&&p.act!=='cut'||p.tcd>0||X.bl.own!==p||p.gk||a!=='feint'&&p.stam<S.st)return false;
  const d=dir||autoSide(p); // ruletka: obrót i wyjście stroną, po której nie ma rywala, plecami do niego
  X.act(p,a);p.dir=d;p.ta=p.ang;p.tw=room(p,S,d);p.fx=p.fx2=0;p.fx3=false;p.sn=0;p.tcd=S.cd+S.T;p.stam=max(0,p.stam-S.st);
  // piłka i ciało zaczynają stamtąd, gdzie są: różnica wygasa w pierwszych klatkach
  ev(S.ball,0,bt);const s=p.rig.size,c=cos(p.ta),q=sin(p.ta),x=(X.bl.x-p.x),z=(X.bl.z-p.z);p.bx=x*c-z*q-bt[0]*d*s;p.bz=x*q+z*c-bt[2]*s;p.by=X.bl.y-BR;return true}
/* szansa, że rywal się nabierze: zależy od poziomu i odległości, nie od strony */
function fool(p,S){if(X.guest())return;const a=p.act,R=a==='rainbow'?2.7:2.2,c0=cos(p.ta),s0=sin(p.ta);
  for(const q of X.P){if(q.team===p.team||q.gk||X.busy(q)||q===p)continue;const dx=q.x-p.x,dz=q.z-p.z,D=hypot(dx,dz);if(D>R)continue;
    const back=(dx*s0+dz*c0)<-.5,base=(p.team&&!X.human(p.team)?.45:.82-X.lev()*.16)*(a==='feint'?1:a==='roulette'?1.08:1.12)*(back?.45:1);
    if(random()>base*clamp(1.25-D*.25,.55,1))continue;
    const vx=-c0*p.dir*2.8,vz=s0*p.dir*2.8;X.act(q,'stumble');q.dir=cos(q.ang)*vx-sin(q.ang)*vz>0?1:-1;q.vx=vx;q.vz=vz;q.cd=.75;
    if(random()<.6)X.say(q,pick(a==='rainbow'?['Gdzie piłka?!','Nad głową?!','Ej, to nie fair!']:['Gdzie on jest?!','No nie…','Zakręciło mnie!']))}}
const fin=p=>{const S=TR[p.act];p.ph=S.ph[p.dir>0?0:1];p.act='';p.fcd=max(p.fcd,.3)};
/* ruch zawodnika w czasie sztuczki; ix, iz = trzymany kierunek (gracz) */
export function trickStep(p,dt,ix=0,iz=0){const S=TR[p.act],u=p.at,b=X.bl;
  if(b.own!==p&&!p.fx2){p.act='';p.cd=max(p.cd,.25);return}
  // skręt sceny: najpierw ucieczka od ściany, potem (ruletka) wyjście tam, gdzie trzyma gracz
  if(p.tw&&u>.12){const k=min(1,dt*9);p.ta+=p.tw*k;p.tw-=p.tw*k}
  if(S.steer&&u>S.steer&&hypot(ix,iz)>.3){const w=clamp(wrap(atan2(ix,iz)-p.ta),-1.5,1.5);p.ta+=clamp(w,-dt*4.2,dt*4.2)}
  ev(S.root,u,rt);const x1=rt[0],z1=rt[1],yw=rt[2];ev(S.root,max(0,u-dt),rt);
  const d=p.dir,s=p.rig.size/dt,x=(x1-rt[0])*d*s,z=(z1-rt[1])*s,c=cos(p.ta),q=sin(p.ta),k=1-Math.exp(-dt*(u<.14?16:45));
  p.vx=lerp(p.vx,x*c+z*q,k);p.vz=lerp(p.vz,z*c-x*q,k);p.ang=p.ta+yw*d;
  while(p.sn<S.snd.length&&u>=S.snd[p.sn][0]){const e=S.snd[p.sn++];X.snd[e[1]](e[2])}
  if(!p.fx&&u>=S.hit){p.fx=1;fool(p,S)}
  if(S.fly&&!p.fx2&&u>=S.fly)launch(p,S,ix,iz);
  if(u>=S.T){fin(p);p.fx2=0}}
/* piłka prowadzona choreografią */
export function trickBall(p,b,dt){const S=TR[p.act];ev(S.ball,p.at,bt);ev(S.root,p.at,rt);const s=p.rig.size,e=Math.exp(-p.at*26),c=cos(p.ta),q=sin(p.ta);
  const x=(bt[0]-rt[0])*p.dir*s+p.bx*e,z=(bt[2]-rt[1])*s+p.bz*e;b.x=p.x+x*c+z*q;b.z=p.z+z*c-x*q;b.y=max(BR,bt[1]+p.by*e);b.vx=p.vx;b.vz=p.vz;b.vy=0;b.last=p}
/* tęcza: wybicie piętą. Rywal na plecach, brak tchu albo pech = piłka ucieka */
const G=12;
function launch(p,S,ix,iz){const b=X.bl;p.fx2=1;let a=p.ta;const c=cos(a),q=sin(a);if(hypot(ix,iz)>.3)a+=clamp(wrap(atan2(ix,iz)-a),-.35,.35);
  let r;for(const e of X.P)if(e.team!==p.team){const x=e.x-p.x,z=e.z-p.z,f=x*q+z*c;if(f<-.1&&f>-1.05&&abs(x*c-z*q)<.45)r=e}
  const bad=r||random()<(p.stam<.2?.2:.07)+(p.team&&!X.human(p.team)?.06:0);b.own=null;b.last=p;b.sq=.45;p.fx3=!bad;p.cd=bad?.7:1.3;
  const v=bad?(r?-1.6:2.4):5.15*p.rig.size,sd=bad?rnd(-1.4,1.4):0;b.vx=sin(a)*v+cos(a)*sd;b.vz=cos(a)*v-sin(a)*sd;b.vy=bad?rnd(2.6,4):6.5;
  X.event('kick',{x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,p});X.flown(p);if(bad&&random()<.7)X.say(p,pick(['Ups…','Za słabo!','Prawie!']))}
/* bieg za własną tęczą: dobiega dokładnie tam, gdzie piłka spadnie. true = przejął sterowanie */
export function chase(p,ix,iz,go,dt){const b=X.bl;if(!p.fx3)return false;
  if(b.own||b.last!==p){p.fx3=false;p.cd=min(p.cd,.2);return false}
  const y=max(0,b.y-.55),t=(b.vy+Math.sqrt(max(0,b.vy*b.vy+2*G*y)))/G;
  if(b.vy<0&&b.y<.95){p.cd=0;if(hypot(b.x-p.x,b.z-p.z)>1.5||b.y<.21)p.fx3=false}
  const x=b.x+b.vx*t,z=b.z+b.vz*t,l=hypot(ix,iz),v=hypot(b.vx,b.vz)||1;if(l>.3&&(ix*b.vx+iz*b.vz)/l/v<.3)return false; // gracz woli gdzie indziej
  const dx=x-p.x,dz=z-p.z,D=hypot(dx,dz);if(D<.1)return false;go(p,dx/D,dz/D,clamp(D/max(t,.1),1.5,6),dt);return true}
/* AI: rzadko, na wyższym poziomie częściej i śmielej */
export function aiTrick(p,nd){const l=p.team&&!X.human(p.team)?X.lev():1,r=random(),wide=abs(p.z)<4.5&&abs(p.x)<7;
  if(r<.05*l&&wide&&nd>.8&&trick(p,'rainbow'))return true;if(r<.12+.1*l&&trick(p,'roulette'))return true;return trick(p,'feint')}
/* odliczanie przerw (kondycję zawodników AI prowadzi js/ai.js, gracza human()) */
export const trickTick=(p,dt)=>{p.tcd=max(0,(p.tcd||0)-dt)};
export const trickOver=p=>isTrick(p.act)&&p.at>TR[p.act].T+.05;
