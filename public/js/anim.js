import {T,mergeGeometries,mergeVertices,nextSeed,$,B,FL,M,PI,R,REFL,S,W,abs,angLerp,at,atan2,ball,between,box,cam,clamp,clayMat,clayT,clayTexture,cos,floor,hypot,lerp,lump,max,mesh,min,pick,pill,random,rnd,sin,tube} from './core.js';
import {sst} from './kid.js';
import {isTrick,trickFoot} from './tricks.js';
import {carry} from './keeper.js';
/* Ruch zdjęty z nagrania prawdziwych meczów (śledzenie stawów 3D).
   Kolejność kątów: tułów x,y,z | prawa noga x,z,skręt,kolano | lewa noga | prawa ręka x,z,skręt,łokieć | lewa ręka.
   run: cykl sprintu jako szereg Fouriera [stała, cos1, sin1, cos2, sin2, cos3, sin3]; cut: nawrót; feint: zwód z ucieczką w lewo zawodnika (z powtórki od tyłu); shot: strzał. */
const MO={run:[[0.236,-0.0,0.0,0.008,0.021,-0.0,-0.0],[-0.0,0.015,-0.185,-0.0,0.0,-0.005,-0.008],[0.0,0.02,-0.072,0.0,0.0,-0.011,-0.012],[-0.262,-0.009,-0.426,-0.011,0.004,0.003,0.002],[0.053,0.013,-0.011,-0.028,-0.011,-0.005,-0.005],[-0.084,0.008,0.118,-0.019,0.01,0.004,0.005],[1.02,0.282,0.034,0.043,0.036,-0.015,-0.005],[-0.262,0.009,0.426,-0.011,0.004,-0.003,-0.002],[-0.053,0.013,-0.011,0.028,0.011,-0.005,-0.005],[0.084,0.008,0.118,0.019,-0.01,0.004,0.005],[1.02,-0.282,-0.034,0.043,0.036,0.015,0.005],[-0.214,0.1,0.305,0.09,-0.038,0.008,0.018],[-0.514,0.087,-0.059,0.068,-0.058,-0.017,-0.029],[0.296,0.01,-0.088,-0.049,-0.092,0.002,-0.0],[-0.805,0.09,0.158,-0.037,0.017,0.003,-0.002],[-0.214,-0.1,-0.305,0.09,-0.038,-0.008,-0.018],[0.514,0.087,-0.059,-0.068,0.058,-0.017,-0.029],[-0.296,0.01,-0.088,0.049,0.092,0.002,-0.0],[-0.805,-0.09,-0.158,-0.037,0.017,-0.003,0.002]],
 cut:[[0.35,-0.04,0.06,-0.08,0.25,0.33,0.89,0.02,-0.2,0.01,0.33,0.4,-1.04,-0.69,-0.4,0.08,0.89,0.08,-0.57],[0.37,-0.07,0.18,-0.32,0.31,0.39,0.77,0.09,-0.09,0.2,0.78,0.3,-1.03,-0.73,-0.43,-0.35,0.73,-0.15,-0.72],[0.35,-0.02,0.34,-0.46,0.21,0.17,0.8,0.04,0.38,0.05,1.61,-0.0,-1.06,-0.62,-0.5,-0.44,0.77,-0.05,-0.58],[0.14,0.02,0.29,-0.94,-0.22,-0.37,1.34,0.09,0.8,-0.33,0.91,0.19,-1.14,0.25,-1.02,0.07,-0.14,-0.09,-1.06],[0.09,0.07,0.32,-0.78,-0.42,-0.41,1.49,-0.41,0.88,-0.33,0.44,-0.68,-0.68,1.0,-0.87,-0.69,-0.55,-0.13,-0.61],[0.22,0.18,0.41,-0.44,-0.58,-0.48,1.53,-0.23,0.63,-0.24,0.6,-0.39,-0.14,0.99,-0.79,-0.34,-0.4,-0.05,-0.63],[0.41,0.3,0.38,-0.59,-0.54,-0.48,1.77,-0.05,0.48,-0.28,0.6,-0.28,0.01,1.01,-0.81,-0.29,0.25,0.0,-0.55],[0.31,0.26,0.33,-0.58,-0.42,-0.44,1.72,0.06,0.37,-0.48,0.7,-0.08,-0.31,0.38,-0.86,-0.01,0.84,0.09,-0.44],[0.39,0.12,0.23,-0.17,-0.2,-0.23,1.2,0.1,0.27,-0.4,0.96,-0.09,-0.73,0.21,-0.73,-0.22,0.68,0.15,-0.37],[0.5,0.1,0.22,0.17,0.01,0.03,0.78,-0.2,0.25,-0.25,1.02,-1.82,-0.63,0.86,-1.21,-0.79,0.05,-0.78,-0.78],[0.42,-0.05,0.25,0.01,0.15,-0.34,1.11,-0.08,0.21,0.12,1.13,-1.72,-0.98,0.11,-0.98,-1.04,-0.23,-0.75,-1.19]],
 feint:[[-0.02,-0.22,-0.04,-0.25,-0.2,0.09,0.24,-0.07,0.28,0.25,0.3,0.23,-0.25,-0.02,-0.16,-0.14,0.68,-0.29,-0.55],[-0.08,-0.14,-0.01,-0.33,-0.16,0.06,0.33,-0.01,0.34,0.21,0.25,0.1,-0.39,-0.21,-0.18,-0.35,0.88,-0.36,-1.03],[-0.1,-0.19,0.03,-0.36,-0.16,0.03,0.46,-0.22,0.51,0.36,0.5,0.22,-0.47,-0.29,-0.16,-0.09,0.75,0.13,-0.6],[-0.05,-0.27,0.12,-0.36,-0.3,0.23,0.89,-0.56,0.57,0.5,0.95,-0.01,-0.46,-0.27,-0.19,-0.45,0.45,-0.72,-0.86],[0.02,-0.18,0.07,-0.3,-0.54,0.17,0.53,-0.81,0.72,0.49,0.78,0.12,-0.33,0.15,-0.13,-0.22,0.62,-0.11,-0.57],[0.03,-0.1,-0.04,-0.09,-0.59,0.1,0.45,-1.2,0.73,0.41,1.25,0.07,-0.45,0.39,-0.3,-0.61,0.91,-0.16,-0.51],[0.12,-0.05,-0.01,-0.03,-0.54,-0.06,1.07,-0.73,0.51,0.43,1.92,-0.36,-0.93,-0.04,-0.79,-0.58,0.67,-0.44,-1.05],[0.21,-0.17,-0.12,-0.08,-0.45,-0.07,1.18,-0.4,0.32,0.44,1.76,0.03,-0.7,0.22,-0.61,0.03,-0.02,-1.01,-1.19],[0.44,-0.36,-0.2,-0.05,-0.41,-0.05,0.99,0.02,-0.13,0.21,1.08,-0.07,-0.63,0.11,-0.37,-0.53,0.43,-1.12,-1.25],[0.45,-0.44,-0.21,-0.17,-0.28,0.22,0.61,0.27,-0.19,0.36,0.65,0.16,-0.5,0.18,-0.23,-0.55,0.7,-0.92,-0.59],[0.48,-0.26,-0.02,0.03,-0.3,-0.4,0.62,0.19,-0.22,0.17,1.02,-0.01,-0.19,0.87,-0.68,0.02,0.36,-0.31,-0.19]],
 shot:[[0.15,-0.08,-0.01,-0.46,0.19,-0.05,0.52,0.24,-0.06,0.28,0.86,0.1,-0.46,0.49,-0.46,-0.74,0.78,-0.42,-0.66],[0.19,0.04,0.04,-0.36,0.03,0.02,1.11,-0.21,0.09,0.13,1.09,-0.04,-0.27,0.32,-0.71,-0.04,0.3,-0.22,-0.93],[0.1,0.25,-0.01,0.03,-0.11,-0.04,1.12,-0.78,-0.05,-0.14,1.11,-0.11,-0.15,0.37,-0.94,0.39,0.38,-0.02,-1.17],[0.0,0.32,-0.02,0.26,-0.04,-0.2,1.12,-0.87,-0.04,-0.12,0.69,-0.08,-0.09,0.43,-0.85,0.27,0.47,0.03,-1.05],[-0.01,0.14,0.05,-0.49,-0.09,-0.06,1.84,-0.77,0.11,-0.09,0.77,0.11,-0.26,0.3,-0.56,0.06,0.16,-0.32,-0.75],[0.1,0.04,0.11,-0.96,0.24,-0.29,0.97,-0.47,0.17,0.01,1.31,0.14,-0.4,0.39,-0.55,-0.08,0.37,-0.08,-0.89],[0.1,0.02,0.08,-1.03,0.36,-0.24,0.36,-0.26,0.18,0.09,1.46,0.23,-0.5,0.43,-0.67,-0.24,0.62,-0.11,-0.71],[0.2,0.03,0.23,-1.05,0.35,-0.28,0.56,-0.2,0.27,0.08,1.26,0.21,-0.53,0.47,-0.7,0.01,0.8,0.13,-0.63],[0.25,0.11,0.42,-1.09,0.32,-0.32,1.07,-0.57,0.4,-0.1,0.96,0.13,-0.56,0.22,-0.65,0.11,0.93,0.43,-0.75]]};
const IDLE=[.03,0,0,-.03,-.07,0,.06,-.03,.07,0,.06,.06,-.11,.3,-.3,.06,.11,-.3,-.3],vA=new Float32Array(19),NEG=[1,2,4,5,8,9,12,13,16,17],H7=new Float32Array(7);
const runKey=(q,a)=>{for(let i=0;i<4;i++){H7[i?i*2-1:0]=cos(i*q);if(i)H7[i*2]=sin(i*q)}const k=min(1,a*1.5);
  for(let j=0;j<19;j++){const c=MO.run[j];let o=0;for(let i=1;i<7;i++)o+=c[i]*H7[i];const g=j>2?.9+a:.8+.5*a;vA[j]=lerp(IDLE[j],c[0]+o*(j===6||j===10?g*1.5:g),k)}vA[6]=max(.05,vA[6]);vA[10]=max(.05,vA[10])};
const clipKey=(C,u,w=1)=>{u=clamp(u,0,1)*(C.length-1);const i=min(C.length-2,floor(u)),f=u-i;for(let j=0;j<19;j++)vA[j]=lerp(vA[j],lerp(C[i][j],C[i+1][j],f),w)};
const swp=(a,b)=>{const t=vA[a];vA[a]=vA[b];vA[b]=t},mirror=()=>{for(let i=0;i<4;i++){swp(3+i,7+i);swp(11+i,15+i)}for(const i of NEG)vA[i]*=-1};
function applyV(r){const v=vA;r.tor.rotation.set(v[0],v[1],v[2]);r.lL.rotation.set(v[3],v[5],v[4]);r.kL.rotation.set(v[6],0,0);r.lR.rotation.set(v[7],v[9],v[8]);r.kR.rotation.set(v[10],0,0);
  r.aL.rotation.set(v[11],v[13],v[12]);r.eL.rotation.set(v[14],0,0);r.aR.rotation.set(v[15],v[17],v[16]);r.eR.rotation.set(v[18],0,0);r.head.rotation.set(-v[0]*.6,-v[1]*.7,-v[2]*.6)}

/* ================= POZY KLUCZOWE =================
   Kanały: p biodra (położenie, obrót r), by wysokość najniższego punktu ciała nad podłogą, t tułów, h głowa,
   a/b lewa/prawa ręka (x,z,skręt t,łokieć e), l/m lewa/prawa noga (x,z,skręt t,kolano k,kostka f), wl/wr waga stóp na podłodze, ha/hb dłoń oparta o parkiet.
   Klatka dziedziczy z poprzedniej to, czego nie podano. Przejścia: krzywa Hermite'a, więc ruch ma naturalny rozpęd i dobieg. */
const CH=['px','py','pz','rx','ry','rz','by','tx','ty','tz','hx','hy','ax','az','at','ae','bx','bz','bt','be','lx','lz','lk','lf','mx','mz','mk','mf','wl','wr','ha','hb','lt','mt'],NC=CH.length,CI=Object.fromEntries(CH.map((c,i)=>[c,i]));
const KF=(...fr)=>{let p=new Float32Array(NC);p[1]=.74;const T_=[],V=[];for(const[t,o]of fr){p=p.slice();for(const k in o){if(!(k in CI))throw k;p[CI[k]]=o[k]}T_.push(t);V.push(p)}
  // styczne Catmulla-Roma; na skrajach i w ekstremach zero, żeby nic nie przestrzeliło przez podłogę
  const M_=V.map((v,i)=>v.map((x,c)=>{if(!i||i===V.length-1)return 0;const a=(x-V[i-1][c])/(T_[i]-T_[i-1]),b=(V[i+1][c]-x)/(T_[i+1]-T_[i]);return a*b<=0?0:2*a*b/(a+b)}));return{t:T_,v:V,m:M_}};
const kv=new Float32Array(NC);
const key=(K,u)=>{const t=K.t,n=t.length-1;u=clamp(u,t[0],t[n]);let i=0;while(i<n-1&&u>t[i+1])i++;const h=t[i+1]-t[i],x=(u-t[i])/h,y=x*x,z=y*x,a=K.v[i],b=K.v[i+1],m=K.m[i],k=K.m[i+1],c0=2*z-3*y+1,c1=(z-2*y+x)*h,c2=3*y-2*z,c3=(z-y)*h;for(let c=0;c<NC;c++)kv[c]=c0*a[c]+c1*m[c]+c2*b[c]+c3*k[c]};
const sw2=(a,b)=>{const t=kv[a];kv[a]=kv[b];kv[b]=t},flip=()=>{for(let i=0;i<4;i++){sw2(12+i,16+i);sw2(20+i,24+i)}sw2(28,29);sw2(30,31);sw2(32,33);kv[32]*=-1;kv[33]*=-1;for(const c of[0,4,5,8,9,11,13,14,17,18,21,25])kv[c]*=-1};
function applyK(r,n){const v=kv;r.body.rotation.set(0,0,0);r.pel.position.set(v[0],v[1],v[2]);r.pel.rotation.set(v[3],v[4],v[5]);r.tor.rotation.set(v[7],v[8],v[9]);r.head.rotation.set(v[10],v[11],0);
  r.aL.rotation.set(v[12],v[14],v[13]);r.eL.rotation.set(v[15],0,0);r.aR.rotation.set(v[16],v[18],v[17]);r.eR.rotation.set(v[19],0,0);
  r.lL.rotation.set(v[20],v[32],v[21]);r.kL.rotation.set(max(0,v[22]),0,0);r.fL.rotation.set(v[23],0,0);r.lR.rotation.set(v[24],v[33],v[25]);r.kR.rotation.set(max(0,v[26]),0,0);r.fR.rotation.set(v[27],0,0);
  n.by=v[6];n.gr=n.ly=1;n.w[0]=clamp(v[28],0,1);n.w[1]=clamp(v[29],0,1);n.pl[0]=n.w[0]>.5?1:0;n.pl[1]=n.w[1]>.5?1:0;
  hand(n,0,-.36,.045,v[2]-.34,clamp(v[30],0,1));hand(n,1,.36,.045,v[2]-.34,clamp(v[31],0,1))}
/* wślizg: opadnięcie na lewe biodro, prawa noga wyprostowana, podparcie z tyłu, wstanie przez podwiniętą nogę */
const SLIDE=KF([0,{py:.66,rx:-.3,rz:.08,tx:.45,ax:.5,az:-.6,ae:-.5,bx:-.9,bz:.5,be:-.7,lx:-.5,lk:1.1,lt:-.4,mx:-.8,mk:.7}],
 [.1,{rx:-.8,rz:.2,ry:-.3,tx:.45,tz:-.1,hx:.3,lx:-.85,lz:-.45,lk:1.9,lt:-1.15,lf:.7,mx:-.95,mz:.05,mk:.25,mf:.2,ax:.8,az:-.75,ae:-.35,ha:.8,bx:-1.5,bz:1,be:-.35}],
 [.24,{rx:-1,rz:.24,ry:-.38,tx:.5,hx:.4,lx:-.72,lz:-.5,lk:2.15,lt:-1.35,mx:-.55,mk:.06,mf:.45,ha:1,bx:-1.7,bz:1.2,be:-.25}],
 [.46,{rx:-.9,tx:.62,mx:-.62,mk:.1,mf:.1,bx:-1.35,bz:1.05,be:-.5}],
 [.6,{rx:-.4,rz:.2,ry:-.2,tx:.6,hx:.05,lx:-.9,lz:-.35,lk:2.2,lt:-.7,lf:.6,mx:-1.3,mk:1,mf:0,ha:.8,ax:.5,bx:-1.2,bz:.5,be:-.9,wr:.4}],
 [.74,{rx:.18,rz:.06,ry:0,tx:.5,tz:0,hx:-.3,lx:-.45,lz:-.12,lk:1.8,lt:0,lf:.6,mx:-1.5,mz:.1,mk:1.55,ha:0,ax:.1,az:-.45,ae:-.8,bx:-.7,bz:.35,be:-.9,wr:1,wl:.3,py:.58}],
 [.88,{rx:.2,rz:0,tx:.35,hx:-.25,lx:-.6,lk:1.1,lf:0,mx:-.8,mk:1,wl:1,wr:1,py:.66,ax:.3,bx:-.4,be:-.8}]);
/* upadek w przód: potknięcie, lot z młynkiem rąk, plask z odbiciem nóg, otrząśnięcie, podpór i wstanie */
const FALLF=KF([0,{rx:.2,tx:.35,hx:-.3,ax:-.9,az:-.7,ae:-.5,bx:-.4,bz:.8,be:-.6,lx:.35,lk:.9,lf:.4,mx:-.3,mk:.4,by:.02}],
 [.13,{rx:.72,tx:.15,hx:-.65,ax:-2.3,az:-.7,ae:-.35,bx:-1.7,bz:.9,be:-.3,lx:.55,lz:-.12,lk:1.2,lf:.7,mx:.2,mz:.15,mk:.8,mf:.6,by:.16,pz:.05}],
 [.27,{rx:1.45,tx:-.1,hx:-.75,ax:-2.5,az:-.55,ae:-.25,bx:-2.35,bz:.6,be:-.4,lx:.2,lk:1,mx:.25,mk:1.25,by:.015,pz:.12}],
 [.36,{rx:1.6,tx:-.05,hx:-.2,lx:.05,lz:-.3,lk:1.3,lf:.9,mz:.28,mx:.1,mk:.7,by:0}],
 [.5,{rx:1.53,hx:-.05,ax:-2.55,az:-.75,ae:-.7,bx:-2.6,bz:.75,be:-.55,lk:.12,mk:.1,mf:.9,by:0}],
 [.66,{hx:-.4,hy:.35}],[.77,{hx:-.55,hy:-.4,ax:-1.9,az:-.6,ae:-1.5,bx:-1.9,bz:.6,be:-1.5,lk:.25,mk:.2}],
 [.93,{rx:1.2,tx:.05,hy:.15,hx:-.6,ax:-1.35,az:-.2,ae:-.35,bx:-1.35,bz:.2,be:-.35,lx:-.75,lz:-.12,lk:1.7,lf:.7,mx:-.95,mz:.12,mk:2,mf:.5}],
 [1.12,{rx:.62,tx:.42,hy:0,hx:-.3,ax:-1,ae:-.3,bx:-.9,be:-.4,lx:-.45,lk:1.95,lf:.6,mx:-1.75,mk:1.75,mf:.1,wr:1,py:.52}],
 [1.27,{rx:.35,tx:.45,hx:-.1,lx:-.8,lk:1.35,lf:.2,mx:-1.15,mk:1.4,wl:1,py:.6,ax:-.3,az:-.3,ae:-.5,bx:-.4,bz:.3,be:-.5}],
 [1.4,{rx:.12,tx:.3,hx:.1,lx:-.3,lk:.5,mx:-.4,mk:.6,py:.7,pz:.05}]);
/* upadek w tył: nogi wyjeżdżają w górę, siad na pupie, przewrotka na plecy, siad z kręceniem głową, wstanie */
const FALLB=KF([0,{rx:-.2,tx:.3,ax:-1,az:-.8,ae:-.4,bx:-1.3,bz:.7,be:-.4,lx:-.6,lk:.5,mx:-.3,mk:.4,by:.02}],
 [.13,{rx:-.62,tx:.35,hx:.3,ax:-1.6,az:-1.1,bx:-1.7,bz:1.1,lx:-1.15,lz:-.15,lk:.35,lf:-.2,mx:-.85,mz:.2,mk:.55,by:.2,py:.7}],
 [.27,{rx:-.6,tx:.55,hx:.45,lx:-1.35,lk:.3,mx:-1.2,mk:.5,by:0,ax:-1.1,az:-1.2,bx:-1.1,bz:1.2,py:.6}],
 [.43,{rx:-1.5,tx:.2,hx:.35,lx:-1.35,lk:.6,mx:-1.05,mk:.9,ax:-.4,az:-1.45,ae:-.2,bx:-.4,bz:1.45,be:-.2}],
 [.62,{rx:-1.62,tx:.06,hx:.12,lx:-.5,lz:-.25,lk:.75,mx:-.3,mz:.25,mk:.45}],
 [.8,{rx:-.75,tx:.75,hx:.2,hy:.4,lx:-.95,lk:.75,mx:-.9,mk:.6,ax:.55,az:-.5,ae:-.2,bx:.55,bz:.5,be:-.2,ha:.9,hb:.9}],
 [.94,{rx:-.4,tx:.65,hy:-.4,lx:-1.35,lk:1.35,mx:-1.2,mk:1.1}],
 [1.12,{rx:.25,tx:.65,hy:0,hx:-.35,lx:-1.9,lz:-.2,lk:2.05,lf:-.1,mx:-1.8,mz:.2,mk:1.95,mf:-.1,ha:.3,hb:.3,ax:-.3,bx:-.3,wl:1,wr:1,py:.42}],
 [1.27,{rx:.35,tx:.45,lx:-1.1,lk:1.35,mx:-1.1,mk:1.35,ha:0,hb:0,ax:-.5,az:-.3,ae:-.5,bx:-.5,bz:.3,be:-.5,py:.58}],
 [1.4,{rx:.12,tx:.28,hx:.1,lx:-.4,lk:.55,mx:-.4,mk:.55,py:.7}]);
/* parada w prawo (+x): zejście w kolana, wybicie z zewnętrznej nogi, lot, lądowanie na boku, poślizg i klęk */
const DIVE=KF([0,{px:.06,py:.6,rz:-.3,tx:.35,tz:.1,hx:-.3,ax:-.9,az:-.4,ae:-.8,bx:-.9,bz:.6,be:-.8,lx:-.75,lz:-.3,lk:1.2,lf:-.4,mx:-1,mz:.15,mk:1.4,mf:-.4}],
 [.1,{px:.22,py:.68,rz:-.85,ry:.1,tx:.1,tz:-.12,ax:-2,az:.05,ae:-.6,bx:-2,bz:.35,be:-.5,lx:-.15,lz:-.28,lk:.12,lf:.5,mx:-1.05,mz:0,mk:1.3,mf:.4,by:.03}],
 [.25,{px:.38,rz:-1.38,ry:.2,tx:-.14,tz:-.16,hx:-.2,ax:-2.5,az:-.05,ae:-.1,bx:-2.62,bz:.22,be:-.06,lx:.12,lz:-.3,lk:.25,lf:.8,mx:-.7,mz:.05,mk:1.15,mf:.7,by:1}],
 [.42,{px:.42,rz:-1.62,tz:-.02,lx:-.05,lz:-.38,lk:.6,mx:-.35,mk:.7,by:.05,hx:-.1}],
 [.52,{rz:-1.6,ry:.3,tx:.12,tz:.1,by:0,ax:-2.3,az:0,ae:-.35,bx:-2.5,be:-.25,lz:-.5,lk:.35,mk:.5}],
 [.7,{ry:.42,tx:.35,hx:.1,lx:-.6,lz:-.12,lk:1,mx:-.7,mk:1.2,ax:-1.9,ae:-.9,bx:-1.9,be:-.8}],
 [.88,{px:.28,rz:-1,rx:.5,ry:.2,tx:.5,hx:-.2,lx:-1.1,lk:1.6,mx:-.9,mk:1.9,ax:-1.2,az:-.1,ae:-.6,bx:-1.1,bz:.3,be:-.3}],
 [1.06,{px:.14,rz:-.25,rx:.4,ry:0,tx:.45,tz:0,hx:-.45,lx:-1.45,lz:-.2,lk:1.7,lf:0,mx:-.5,mz:.1,mk:1.9,mf:.6,ax:-.8,az:-.4,ae:-.7,bx:-.8,bz:.4,be:-.7,wl:1,py:.55}]);

/* ruletka w lewo (+): podeszwa prawej, zejście w kolana, obrót z głową szukającą wyjścia, przejęcie lewą, wystrzał. Stopy prowadzi js/tricks.js */
const ROUL=KF([0,{rx:.12,tx:.12,ax:.3,az:-.5,ae:-.9,bx:-.4,bz:.5,be:-.9,lx:-.3,lk:.6,mx:-.1,mk:.5,py:.73}],
 [.12,{py:.7,rx:-.06,tx:.24,ty:-.25,hx:.2,ax:-.35,az:-.95,ae:-.55,bx:.25,bz:1,be:-.5,lx:-1,lk:1,mx:0,mk:.5}],
 [.24,{py:.66,rz:-.1,tx:.3,ty:.38,hx:.1,hy:.5,ax:-.6,az:-.95,ae:-.7,bx:.45,bz:1.15,be:-.45,lx:-.8,lk:1.1}],
 [.36,{py:.68,rz:-.14,rx:.04,tx:.26,ty:.45,hy:.85,hx:0,ax:-.75,az:-.6,ae:-1,bx:.2,bz:1.05,be:-.65,lx:-.4,lk:.9,mx:-.4,mk:.8,by:.035}],
 [.48,{py:.665,rz:-.12,tx:.32,ty:.3,hy:.95,ax:-.55,az:-.7,ae:-.95,bx:-.25,bz:.95,be:-.7,mx:-.9,mk:1.1,lx:-.1,lk:.6,by:0}],
 [.6,{py:.67,rz:.05,rx:.1,tx:.32,ty:-.1,hy:.45,hx:-.1,ax:.1,az:-.8,ae:-.8,bx:-.6,bz:.7,be:-.9,mx:-.7,mk:.9}],
 [.76,{py:.69,rz:0,rx:.2,tx:.3,ty:-.2,hy:.1,hx:-.25,ax:-.8,az:-.35,ae:-1.2,bx:.5,bz:.5,be:-1,mx:-.3,mk:.5,lx:-.6,lk:1.1}],
 [.92,{py:.7,rx:.16,tx:.22,ty:.15,hx:-.2,hy:0,ax:.45,az:-.4,ae:-1.1,bx:-.75,bz:.35,be:-1.2,lx:-.5,lk:.6,mx:.2,mk:.7}]);
/* tęcza (podbija lewa): krok przed piłkę, zwinięcie się nad nią, strzał piętą i wyprost, wzrok za piłką w górę */
const RAINB=KF([0,{rx:.12,tx:.12,ax:-.4,az:-.5,ae:-.9,bx:.3,bz:.5,be:-.9,lx:-.1,lk:.5,mx:-.4,mk:.7,py:.73}],
 [.16,{py:.665,rx:.05,tx:.4,hx:.32,hy:.15,ax:.2,az:-.95,ae:-.5,bx:-.1,bz:.95,be:-.5,lx:.1,lk:.9,mx:-.7,mk:.7}],
 [.3,{py:.64,tx:.6,ty:.12,hx:.38,hy:.3,ax:1,az:-.75,ae:-.35,bx:1,bz:.75,be:-.35,lx:.2,lk:.9,mx:-.4,mk:.6}],
 [.42,{py:.74,rx:.16,tx:.14,ty:.1,hx:-.05,hy:.15,ax:-.5,az:-1.6,ae:-.3,bx:-.4,bz:1.65,be:-.3,lx:-.1,lk:.4,mx:.4,mk:1.8,by:.05}],
 [.54,{py:.72,rx:.18,tx:.06,ty:-.15,hx:-.62,hy:0,ax:-.6,az:-1.15,ae:-.7,bx:.15,bz:1.15,be:-.7,lx:.2,lk:.5,mx:-.7,mk:1.1,by:.01}],
 [.66,{py:.7,rx:.16,tx:.12,ty:.15,hx:-.62,ax:.4,az:-.45,ae:-1.05,bx:-.6,bz:.45,be:-1.1,lx:-.6,lk:1,mx:0,mk:.5,by:0}]);
/* rzut znad barku: skręt z cofnięciem prawego barku, krok lewą, bat ręką i przeciągnięcie w dół przez ciało */
const OVERK=KF([0,{py:.71,tx:.16,hx:-.05,ax:-1.1,az:.1,at:-.25,ae:-.4,bx:-1.1,bz:-.1,bt:.25,be:-.4,wl:1,wr:1}],
 [.12,{py:.7,ry:.3,rx:-.04,ty:.25,tx:.02,ax:-1.3,az:-.2,ae:-.3,bx:-1,bz:.7,be:-1.4,lx:-.45,lk:.7,mx:.12,mk:.25,wl:0}],
 [.23,{py:.69,ry:.45,rx:-.1,ty:.4,tx:-.14,tz:.14,hy:-.6,ax:-1.6,az:-.15,ae:-.1,bx:-1.2,bz:1.2,be:-1.6,lx:-.75,lk:.4,lf:-.2,mx:.25,mk:.35,wl:.4}],
 [.34,{py:.67,ry:-.15,rx:.12,ty:-.3,tx:.2,tz:-.1,hy:.2,hx:-.12,ax:-.3,az:-.5,ae:-1.2,bx:-2.3,bz:.25,be:-.25,lx:-.55,lk:.45,lf:0,mx:.4,mk:.45,mf:.5,wl:1,wr:.6}],
 [.46,{py:.65,ry:-.35,rx:.2,ty:-.5,tx:.48,tz:-.12,hy:.4,hx:-.35,ax:.45,az:-.55,ae:-1.1,bx:-.9,bz:-.25,be:-.2,lx:-.7,lk:.75,mx:.45,mk:.9,mf:.7,wr:0}],
 [.62,{py:.67,ry:-.2,ty:-.25,tx:.32,hy:.2,hx:-.2,ax:.2,az:-.35,ae:-.8,bx:-.25,bz:0,be:-.4,lx:-.4,lk:.5,mx:-.1,mk:.9,mf:.3,wl:1}],
 [.82,{py:.72,ry:0,rx:0,ty:0,tx:.08,tz:0,hy:0,hx:0,ax:0,az:-.2,ae:-.35,bx:0,bz:.2,be:-.35,lx:-.08,lk:.12,mx:-.08,mk:.12,mf:0,wr:1}]);
/* turlanie do bliskiego kolegi: wykrok z niskim zejściem, ręka z tyłu i pchnięcie tuż nad parkietem */
const ROLLK=KF([0,{py:.71,tx:.16,hx:-.05,ax:-1.1,az:.1,at:-.25,ae:-.4,bx:-1.1,bz:-.1,bt:.25,be:-.4,wl:1,wr:1}],
 [.13,{py:.64,ry:.2,rx:.12,tx:.4,ty:.15,hx:-.35,ax:-.9,az:-.2,ae:-.4,bx:-.2,bz:.3,be:-.4,lx:-.7,lk:.8,mx:.05,mk:.5,wl:0}],
 [.27,{py:.52,ry:.28,rx:.3,tx:.62,ty:.2,tz:.1,hx:-.6,ax:-.7,az:-.4,ae:-.5,bx:.8,bz:.25,be:-.2,lx:-1.25,lk:1.15,mx:.2,mk:1.1,mf:.5,wl:1,wr:.8}],
 [.4,{py:.43,ry:-.05,rx:.4,tx:.78,ty:-.12,tz:-.1,hx:-.75,ax:.2,az:-.6,ae:-.5,bx:-.6,bz:.1,be:-.1,lx:-1.55,lk:1.6,mx:.15,mk:1.4,mf:.8}],
 [.53,{py:.46,ry:-.2,rx:.32,tx:.6,ty:-.25,hx:-.7,ax:.35,az:-.5,bx:-1.9,bz:.05,be:-.15,lx:-1.45,lk:1.5}],
 [.68,{py:.6,ry:-.1,rx:.15,tx:.36,ty:-.1,tz:0,hx:-.35,ax:0,az:-.3,bx:-.9,bz:.15,be:-.4,lx:-.8,lk:.95,mx:-.2,mk:.8,mf:.2,wr:.6}],
 [.82,{py:.71,ry:0,rx:0,tx:.1,ty:0,hx:0,ax:0,az:-.2,ae:-.35,bx:0,bz:.2,be:-.35,lx:-.1,lk:.15,mx:-.1,mk:.15,mf:0,wr:1}]);
/* wykop z powietrza: krok, piłka wypuszczona z dłoni, zamach z cofniętym biodrem, trafienie w .5 s, noga wysoko, wyskok i zejście */
const PUNTK=KF([0,{py:.71,tx:.12,hx:0,ax:-1.1,az:.1,at:-.25,ae:-.4,bx:-1.1,bz:-.1,bt:.25,be:-.4,wl:1,wr:1}],
 [.14,{py:.7,rx:.06,ry:-.12,tx:.12,hx:.15,ax:-1.2,az:0,ae:-.25,bx:-1.2,bz:0,be:-.25,lx:.3,lk:.3,lf:.4,mx:-.5,mk:.55,wr:0}],
 [.27,{py:.7,rx:.02,ry:.12,tx:.1,hx:.3,lx:-.3,lk:.9,lf:.1,mx:-.1,mk:.25,wl:0,wr:1}],
 [.39,{py:.68,rx:-.12,ry:.45,ty:-.35,tx:.06,hx:.4,ax:-1.3,az:-.9,ae:-.2,bx:-.2,bz:1.1,be:-.3,lx:-.5,lk:.35,lf:0,mx:.75,mk:1.65,mf:.7,wl:1,wr:0}],
 [.5,{py:.7,rx:-.28,ry:-.2,ty:.2,tx:.28,hx:.3,ax:-1.1,az:-1.1,bx:.5,bz:.95,be:-.3,lx:-.1,lk:.18,lf:.1,mx:-.95,mk:.16,mf:.8}],
 [.6,{py:.74,rx:-.36,ry:-.45,ty:.5,tx:.4,hx:.05,ax:-1.5,az:-.6,ae:-.15,bx:.9,bz:.7,be:-.2,lx:.1,lk:.1,lf:.5,mx:-1.75,mk:.1,mf:.7,by:.02,wl:.6}],
 [.7,{py:.75,rx:-.3,ry:-.4,ty:.4,tx:.34,hx:-.05,mx:-1.65,mk:.4,mf:.6,lx:.12,lk:.25,lf:.6,by:.07,wl:0}],
 [.84,{py:.68,rx:.02,ry:-.15,ty:.1,tx:.28,hx:-.15,ax:-.5,az:-.7,ae:-.4,bx:.2,bz:.6,be:-.4,lx:-.15,lk:.5,lf:0,mx:-.8,mk:.7,mf:.1,by:0,wl:1}],
 [1.08,{py:.72,rx:0,ry:0,ty:0,tx:.08,hx:0,ax:0,az:-.2,ae:-.35,bx:0,bz:.2,be:-.35,lx:-.05,lk:.1,mx:-.1,mk:.12,mf:0,wr:1}]);

/* ================= STAN ANIMACJI POSTACI ================= */
const JN=['body','pel','tor','head','aL','aR','eL','eR','lL','lR','kL','kR','fL','fR'],NJ=JN.length,PAR=[-1,0,1,2,2,2,4,5,1,1,8,9,10,11];
const an=r=>r.an||(r.an={act:'',at:0,ct:0,tr:0,k:22,first:1,vr:0,st:0,
  J:JN.map(k=>r[k]),M:JN.map(()=>new T.Matrix4()),pq:JN.map(()=>new T.Quaternion()),off:new Float32Array(NJ*3),vel:new Float32Array(NJ*3),o:new Float32Array(NJ*3),
  pp:new Float32Array(6),po:new Float32Array(6),pv:new Float32Array(6),
  w:[1,1],pl:[-1,-1],fx:.1,fz:[0,0],fy:.2,W:[1,1],gr:0,ly:0,by:0,GR:0,hw:[0,0],hW:[0,0],hs:[0,0],hp:new Float32Array(6),hq:new Float32Array(6),hz:[0,0],lean:0,
  wx:0,wz:0,wa:0,vx:0,vz:0,sp:0,ho:[0,0],sg:new Float32Array(8),sv:new Float32Array(8),
  F:[0,1].map(()=>({on:1,u:1,mode:0,step:0,Lx:0,Lz:0,La:0,x:0,y:0,z:0,a:0,p:0,ox:0,oy:0,oz:0,oa:0,op:0,gx:0,gz:0,gy:0,gp:0,ga:0})),drop:0});
/* dłoń i do punktu (układ postaci albo tułowia) */
const hand=(n,i,x,y,z,w,s=0)=>{n.hw[i]=w;n.hs[i]=s;n.hp[i*3]=x;n.hp[i*3+1]=y;n.hp[i*3+2]=z};
const bump=(a,b,x)=>x<=a||x>=b?0:sin((x-a)/(b-a)*PI)**2;
/* tempo kroków (rad/s fazy ph) z prędkości: długość kroku rośnie razem z szybkością, więc stopy nie jadą po parkiecie */
const phRate=(sp,size=1,act='')=>{const v=sp/size;return(5*sst(0,.5,v)+1.5*v)*(act==='ready'?2:1)}; // bramkarz drobi

function pose(r,s,t){
  const n=an(r),{body:b,pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR}=r,act=s.act||'',a=min(s.sp/4.8,1.4),q=s.ph,o=r.off,u=s.at||0,f=n.ff||(n.ff=abs(r.lR.position.x)/.072);
  if(act!==n.act||act&&u<n.at-1e-3){ // nowa akcja: dobierz szybkość przejścia i wariant
    const was=n.act;n.act=act;n.ct=0;n.tr=1;
    n.k=act==='kick'?48:act==='dive'||act==='fall'?34:act==='slide'?30:act==='cut'||act==='stumble'?26:act==='feint'?24:act==='roulette'||act==='rainbow'?20:was==='roulette'||was==='rainbow'||was==='feint'?14:was==='fall'||was==='dive'||was==='slide'?13:was==='kick'?17:act==='cheer'||act==='sad'?12:act==='hold'?24:act==='throw'||act==='punt'?28:16;
    n.vr=-3}
  n.at=u;
  for(const j of n.J)j.rotation.set(0,0,0);
  b.position.set(0,0,0);b.scale.set(1,1,1);pel.position.set(0,.74,0);
  n.w[0]=n.w[1]=1;n.pl[0]=n.pl[1]=-1;n.fx=.092*f;n.fz[0]=n.fz[1]=0;n.fy=.2;n.gr=n.ly=0;n.by=0;n.hx=0;n.hw[0]=n.hw[1]=0;r.look(0);
  const run=sst(.2,.75,a),mv=min(1,a*2.2),still=1-sst(.05,.3,a);
  runKey(q,a);{const k=(r.phys.f-1)*.4*(1-run);if(k>0){vA[12]-=k;vA[16]+=k}} // przy brzuchu ręce wiszą szerzej
  if(s.jk>0){const k=s.jk;vA[0]+=.22*k;vA[12]-=.55*k;vA[16]+=.55*k;vA[11]-=.3*k;vA[15]-=.3*k;pel.position.y-=.075*k;n.fx+=.09*k}
  const kick=act==='kick',pw=clamp(s.pw??.85,.35,1);
  if(kick){clipKey(MO.shot,u<.05?lerp(.5,.62,u/.05):u<.15?lerp(.62,.82,(u-.05)/.1):lerp(.82,.93,(u-.15)/.27),u<.22?1:1-sst(.22,.42,u));
    const c=1-sst(.24,.42,u);vA[3]=lerp(vA[3],vA[3]*1.55*lerp(.55,1,pw),c);vA[0]+=.1*c}
  const wind=act==='charge'?sst(0,.55,s.ch||0):0,stop=1-sst(.12,.5,a);
  if(act==='charge'){clipKey(MO.shot,.12+.25*wind,.35+.55*wind);vA[3]=lerp(vA[3],.75+.25*wind,wind*stop);vA[6]=lerp(vA[6],1.25,wind*stop)}
  const jag=act==='cut'||act==='stumble',trk=n.tk=isTrick(act),L=act==='cut'?.4:.7,ku=u/L,jw=jag?min(1,min(ku/.12,(1-ku)/.25)):0;
  if(jag){if(s.dir>0)mirror();clipKey(MO.cut,(act==='cut'?.25:.08)+ku*.72,max(0,jw));if(s.dir>0)mirror()}
  if(act==='feint'){const w=sst(0,.1,u)*sst(.64,.5,u);if(s.dir<0)mirror();clipKey(MO.feint,u/.62,w);for(const i of[12,16])vA[i]*=1+.35*w;vA[2]*=1+w;if(s.dir<0)mirror()}
  if(!kick&&!jag&&!trk){const k=run*.42;vA[14]-=k;vA[18]-=k;vA[11]=lerp(vA[11],vA[11]*1.3+.12,run);vA[15]=lerp(vA[15],vA[15]*1.3+.12,run)} // ręce sprintera: łokcie mocniej zgięte
  applyV(r);
  // ---- bieg: biodra kontra barki, kołysanie nad nogą podporową, sprężyste odbicie ----
  const cq=cos(q),sq=sin(q),run1=mv*(kick||jag?.4:trk?.15:1);
  pel.rotation.y+=.2*sq*run1;tor.rotation.y-=.2*sq*run1;pel.rotation.z+=.075*cq*run1;tor.rotation.z-=.1*cq*run1;head.rotation.z+=.04*cq*run1;pel.position.x+=.026*cq*mv;
  pel.position.y-=.012+.03*mv+.028*run;pel.position.y+=(.03*mv+.035*run)*(sq*sq-.35)*(1-(s.jk||0)*.7);
  pel.rotation.x+=.12*run;tor.rotation.x+=.06*run;head.rotation.x-=.07*run+.05*cos(2*q+.6)*run;
  const lean=(s.lean||0)*(trk?.3:1.15),ac=s.acc||0;b.rotation.z=-lean;b.rotation.x=ac*(ac<0?1.15:1);
  if(ac<-.03){const h=min(1,-ac*4.5)*(kick||jag?0:1);pel.position.y-=.075*h;tor.rotation.x+=.3*h;head.rotation.x-=.1*h;aL.rotation.z-=.45*h;aR.rotation.z+=.45*h;n.fz[0]=n.fz[1]=.1*h}
  tor.rotation.z+=lean*.35;head.rotation.z+=lean*.75;head.rotation.y+=lean*-.8;
  {const e=1-min(1,a)*.03*cos(2*q);b.scale.set(1/e,e,1/e)}
  // ---- stanie: oddech, ciężar z nogi na nogę, drobne nawyki; każdy ma własny rytm ----
  const br=sin(t*(1.9+(o%1)*.7)+o*5);
  if(still>0){const full=act===''||act==='hips'||act==='wave'||act==='point'||act==='whistle'||act==='hold'?1:.35,k=still*full,W_=Math.tanh(2.4*sin(t*(.55+(o*3%1)*.4)+o*4)),k1=max(0,W_)*k,k2=max(0,-W_)*k;
    tor.rotation.x+=(.022*br+.02)*still;aL.rotation.z-=.018*br*still;aR.rotation.z+=.018*br*still;pel.position.y-=.004*(1-br)*still;head.rotation.x-=.02*br*still;
    pel.position.x+=.062*W_*k;pel.position.y-=.014*k;pel.rotation.z+=.15*W_*k;tor.rotation.z-=.2*W_*k;head.rotation.z+=.09*W_*k;pel.rotation.y+=.16*W_*k;tor.rotation.y-=.1*W_*k;
    n.fz[0]+=(.09*k1-.02);n.fz[1]+=(.09*k2-.02);n.fx+=(.012+.022*(o*5%1))*k;n.fy+=.22*(o*11%1)*k;aL.rotation.z-=.07*k1;aR.rotation.z+=.07*k2;
    aL.rotation.x+=.05*sin(t*1.1+o)*k;aR.rotation.x+=.05*sin(t*1.3+o*2)*k;
    if(act===''){const T0=5+(o*2%1)*2.5,c=(t+o*3)%T0,e=sst(0,.45,c)*sst(2.6,2.1,c),h=floor(o*7+floor((t+o*3)/T0))%5;r.look(sin(floor(t*.8+o)*2.4)*.22*still,0);
      if(e>0){const k=e*still;if(h===0){pel.position.y+=.03*abs(sin(t*9))*k-.02*k;aL.rotation.x-=.5*k;aR.rotation.x-=.5*k;eL.rotation.x-=(1.1+.2*sin(t*18))*k;eR.rotation.x-=(1.1-.2*sin(t*18))*k} // podskakuje w miejscu
        else if(h===1){hips(r,n,k,3)} // ręce na biodra
        else if(h===2){hand(n,1,.105,.83+.012*sin(t*16),.02,k,1);aR.rotation.z+=.9*k;head.rotation.z+=.14*k;head.rotation.x+=.08*k} // drapie się po głowie
        else if(h===3){aL.rotation.z-=(.35+.25*sin(t*13))*k;aR.rotation.z+=(.35+.25*sin(t*13+1))*k;head.rotation.z+=.22*sin(t*2.6)*k} // strzepuje ręce
        else{tor.rotation.y+=.35*sin(t*3)*k;aL.rotation.y+=.5*k;aR.rotation.y-=.5*k;aL.rotation.x-=.6*k;aR.rotation.x-=.6*k;eL.rotation.x-=1.3*k;eR.rotation.x-=1.3*k}}}} // skręty tułowia
  switch(act){
    case'kick':{ // zamach siedzi w pierwszych klatkach, potem przeciągnięcie, podskok na nodze podporowej i dociągnięcie
      const h=1-sst(.26,.42,u),c=sst(0,.07,u),d=sst(.08,.22,u);n.w[0]=u<.27?0:sst(.27,.4,u);n.pl[1]=u<.05?0:u<.17+.1*stop?1:-1;n.fz[1]=.1;
      fL.rotation.x=.75*h;pel.rotation.y+=lerp(-.5,.5,c)*h*pw;tor.rotation.y+=lerp(.35,-.6,c)*h*pw;pel.rotation.x+=lerp(.1,-.3,c)*h*pw;tor.rotation.x+=(.12+.42*d)*h*pw;pel.rotation.z+=.14*h;
      aL.rotation.x+=lerp(-.5,.9,c)*h*pw;aL.rotation.z-=.35*h;aR.rotation.x-=lerp(-.3,.9,c)*h*pw;aR.rotation.z+=.4*h;head.rotation.x+=(.25-.35*d)*h;head.rotation.y-=.1*h;
      pel.position.y+=(-.05*(1-c)+.085*bump(.09,.36,u)*pw);if(pw>.6&&u>.17&&u<.3)n.w[1]=.35;break}
    case'charge':{const k=wind*stop;n.w[0]=1-k;if(k>.3){n.pl[1]=1;n.pl[0]=0}n.fz[1]=.1*k;fL.rotation.x=.6*k;pel.rotation.y-=.42*wind;tor.rotation.y+=.2*wind;tor.rotation.x-=.05*wind;pel.position.y-=.04*wind;aR.rotation.x-=.5*wind;aR.rotation.z+=.45*wind;aL.rotation.z-=.4*wind;head.rotation.x+=.2*wind;head.rotation.y+=.2*wind;break}
    case'cut':{const k=bump(-.05,.4,u),d=s.dir;pel.position.y-=.11*k;pel.position.x+=d*.05*k;pel.rotation.z-=d*.3*k;tor.rotation.z+=d*.08*k;tor.rotation.y+=d*.3*k;head.rotation.y+=d*.35*k;head.rotation.z+=d*.16*k;(d>0?aL:aR).rotation.z-=d*.6*k;(d>0?aR:aL).rotation.z+=d*.35*k;n.fx+=.1*k;break}
    case'feint':{ // zamarkowanie: bark i całe ciało lecą w złą stronę, potem niskie, sprężyste wybicie w drugą
      const d=s.dir,k=bump(.0,.33,u),g=bump(.22,.6,u),c=bump(.06,.46,u);
      pel.position.y-=.085*c+.02*g;pel.rotation.z+=d*(.2*k-.24*g);tor.rotation.z+=d*(.24*k-.16*g);tor.rotation.y+=d*(-.4*k+.35*g);tor.rotation.x+=.12*c+.12*g;
      head.rotation.y+=d*(-.32*k+.3*g);head.rotation.z-=d*(.16*k-.16*g);head.rotation.x-=.22*g;(d>0?aL:aR).rotation.z-=d*.45*k;(d>0?aR:aL).rotation.z+=d*.5*g;break}
    case'roulette':case'rainbow':{key(act==='roulette'?ROUL:RAINB,u);if(s.dir<0)flip();applyK(r,n);n.gr=n.ly=0;n.w[0]=n.w[1]=1;n.pl[0]=n.pl[1]=0;break}
    case'stumble':{const d=s.dir,k=sst(0,.1,u)*sst(.7,.5,u),z=sin(u*17);pel.position.y-=.07*k;pel.rotation.z+=d*(.32*k*sst(.5,.1,u)-.12*z*k);tor.rotation.z+=d*(.28*z)*k;tor.rotation.x+=.25*k;aL.rotation.x+=-1.1*k+1.1*sin(u*21)*k;aR.rotation.x+=-1.1*k+1.1*sin(u*21+2.4)*k;aL.rotation.z-=.8*k;aR.rotation.z+=.8*k;head.rotation.y-=d*.5*k;head.rotation.z-=d*.2*z*k;n.fx+=.07*k;break}
    case'slide':key(SLIDE,u);applyK(r,n);break;
    case'fall':{key(n.vr>0?FALLB:FALLF,u);const m=n.vr>0?.27:.29,h=Math.exp(-(u-m)*9)*(u>m?1:0);applyK(r,n);{const e=1-.2*h*cos((u-m)*26);b.scale.set(1/Math.sqrt(e),e,1/Math.sqrt(e))}break}
    case'dive':{const h=clamp(s.hi??.6,.1,1.6);key(DIVE,u);kv[0]-=.42*sst(0,.2,u)*sst(1.04,.7,u);const fl=bump(.08,.44,u);kv[5]+=.3*fl*sst(.7,1.5,h);kv[6]*=clamp(h*.62-.08,.04,.8);if(s.dir<0)flip();applyK(r,n);if(s.hb)grip(n,s,r.size,1);const e=1-.16*Math.exp(-(u-.43)*10)*(u>.43?1:0);b.scale.set(1/Math.sqrt(e),e,1/Math.sqrt(e));break}
    case'hold':{const k=sst(.35,0,u),c=sst(.45,.8,u);tor.rotation.x=.16+.2*k;pel.position.y-=.02+.07*k;pel.rotation.x+=.04*k;head.rotation.x=.12*k-.05;head.rotation.y+=.45*sin(u*5.2)*c;aL.rotation.set(-1.1,-.25,.1);aR.rotation.set(-1.1,.25,-.1);eL.rotation.x=eR.rotation.x=-.4;
grip(n,s,r.size,1);{const c=sst(0,.6,s.ch||0);tor.rotation.x-=.16*c;pel.position.y-=.03*c;head.rotation.x+=.05*c}n.fx+=.04;break}
    case'throw':{key(s.thr?ROLLK:OVERK,u);applyK(r,n);const e=s.thr?.4:.34;if(u<e+.03){grip(n,s,r.size,1);const k=sst(.06,.2,u),g=.19/r.size; // prawa dłoń przechodzi za piłkę i ją pcha, lewa puszcza
        n.hp[3]=lerp(n.hp[3],CB[0]+.04,k);n.hp[4]=lerp(n.hp[4],CB[1]-(s.thr?.02:.08),k);n.hp[5]=lerp(n.hp[5],CB[2]-g*.93,k);n.hw[0]=1-sst(.1,.17,u);n.hw[1]=1-sst(e,e+.03,u)}break}
    case'punt':{key(PUNTK,u);applyK(r,n);if(u<.3){grip(n,s,r.size,1-sst(.25,.3,u))}break}
    case'ready':{const y=sin(t*7.5+o)*still;pel.position.y=.635+.012*y+.02*sq*sq*mv;tor.rotation.x=.42+.02*y;pel.rotation.x=.12;head.rotation.x=-.42;n.fx=.175;n.fy=.32;lL.rotation.set(-.8,-.2,-.25);lR.rotation.set(-.8,.2,.25);kL.rotation.x=kR.rotation.x=1.2;
      aL.rotation.set(-.62+.05*y,-.3,-.62);aR.rotation.set(-.62+.05*y,.3,.62);eL.rotation.x=eR.rotation.x=-.85+.06*sin(t*7.5+o+1);break}
    case'cheer':cheer(r,n,s,t,a);break;
    case'sad':sad(r,n,t);break;
    case'sit':sit(r,n,s,t);break;
    case'hips':hips(r,n,1,1);if(s.mood===2)head.rotation.y+=.3*sin(t*2.2);break;
    case'whistle':{const k=sst(0,.18,u)*sst(1.4,1.15,u),z=bump(.15,.95,u);hips(r,n,1,1);aR.rotation.set(lerp(aR.rotation.x,-1.15,k),lerp(aR.rotation.y,-.9,k),lerp(aR.rotation.z,.55,k));hand(n,1,lerp(.25,.1,k),lerp(.09,.555,k),lerp(.05,.21,k),1,1);tor.rotation.x+=-.14*z;head.rotation.x+=-.1*z+.05*k;pel.position.y+=.012*z;break}
    case'point':{const k=sst(.08,.24,u),e=bump(0,.22,u),z=Math.exp(-max(0,u-.24)*5)*sin(max(0,u-.24)*22)*.14;hips(r,n,1,1);n.hw[1]=1-sst(0,.12,u);
      aR.rotation.set(-.5*e*(1-k)-1.62*k+z,-.2*k,.5-.2*k);eR.rotation.x=-1.9*e*(1-k)-.06*k;tor.rotation.y+=.25*e-.32*k;tor.rotation.x+=.1*k;pel.position.x-=.02*k;head.rotation.x+=.05*k;break}
    case'wave':{const z=sin(t*8);tor.rotation.z+=.07+.03*z;aR.rotation.set(-2.75,-.2,.5+.16*z);eR.rotation.set(-.35-.15*sin(t*8+.8),0,.28*sin(t*8-.7));aL.rotation.z=-.3;head.rotation.z-=.1;pel.position.y+=.008*z;hips(r,n,1,2);break}
  }
  if(s.sq>0){const k=s.sq;b.scale.set(1+k*.45,1-k*.45,1+k*.45)}
  face(r,n,s,t)}

/* obie dłonie po bokach piłki trzymanej przez bramkarza (ten sam tor co w keeper.js) */
const CB=[0,0,0];
function grip(n,s,size,w){carry(s,n.ff,CB);const g=.185/size;hand(n,0,CB[0]-g,CB[1]-.035,CB[2]-.045,w);hand(n,1,CB[0]+g,CB[1]-.035,CB[2]-.045,w);n.hx=1}

/* dłonie na biodrach: bit 1 lewa, bit 2 prawa (m=1 obie z zapasem na brzuch, m=2 tylko lewa) */
function hips(r,n,k,m){const x=r.phys.hip+.02;
  r.aL.rotation.set(lerp(r.aL.rotation.x,.35,k),lerp(r.aL.rotation.y,1.25,k),lerp(r.aL.rotation.z,-.85,k));r.eL.rotation.x=lerp(r.eL.rotation.x,-1.5,k);hand(n,0,-x,.075,.05,k,1);
  if(m===2)return;r.aR.rotation.set(lerp(r.aR.rotation.x,.35,k),lerp(r.aR.rotation.y,-1.25,k),lerp(r.aR.rotation.z,.85,k));r.eR.rotation.x=lerp(r.eR.rotation.x,-1.5,k);hand(n,1,x,.075,.05,k,1)}

/* cieszynki: samolot, kolana, podskoki z pięścią, taniec, wiatrak radości. Wybór stały dla postaci. */
function cheer(r,n,s,t,a){
  const{body:b,pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR}=r,o=r.off,u=max(s.at||0,n.ct),V=floor(o*2.7)%5,mv=sst(.15,.4,a);
  if(V===0||mv>.5&&V>2){ // samolot: skrzydła, przechyły w wirażach, drobny trucht
    const z=sin(t*2.6+o),e=sst(0,.3,u);tor.rotation.set(.32*e,.25*z,.34*z*e);pel.rotation.z+=.1*z;pel.position.y-=.035;aL.rotation.set(-.08,0,-1.5*e+.12*sin(t*7));aR.rotation.set(-.08,0,1.5*e-.12*sin(t*7+1));eL.rotation.x=eR.rotation.x=-.06;head.rotation.set(-.38,.3*z,-.2*z);
    if(mv<.5){const h=t*7+o;pel.position.y+=.03*abs(sin(h));b.rotation.y=.35*sin(t*1.3+o);n.w[0]=n.w[1]=0;n.gr=1;lL.rotation.x=-.1-.75*max(0,sin(h));kL.rotation.x=.2+1.3*max(0,sin(h));lR.rotation.x=-.1-.75*max(0,-sin(h));kR.rotation.x=.2+1.3*max(0,-sin(h));fL.rotation.x=.5*max(0,sin(h));fR.rotation.x=.5*max(0,-sin(h));n.pl[0]=n.pl[1]=0}
    return}
  if(V===1){ // rozbieg i wślizg na kolanach, wygięcie w łuk, pięści w górę
    const k=mv>.5&&u<.5?0:sst(0,.32,u-(mv>.5?.5:.12)),h=u<.12?u/.12:1,z=sin(t*9+o),ar=k*(.75+.25*sin(t*2.2+o));
    if(k===0){pel.position.y-=.1*h*(1-mv);tor.rotation.x+=.25*h;aL.rotation.set(.7*h,0,-.4);aR.rotation.set(.7*h,0,.4);eL.rotation.x=eR.rotation.x=-1;return}
    n.gr=k;n.w[0]=n.w[1]=1-sst(0,.4,k);n.pl[0]=n.pl[1]=n.w[0]>.5?1:0;n.by=.1*bump(0,1,k);pel.position.set(0,lerp(.7,.5,k),0);pel.rotation.set(-.38*ar,0,.05*z*k);tor.rotation.set(-.24*ar,0,-.04*z*k);head.rotation.set(-.3*ar,.12*sin(t*2.6),0);
    for(const[l,kn,f,i]of KNEE(r)){l.rotation.set(.12*k,0,i*.24*k);kn.rotation.x=1.78*k+.2;f.rotation.x=1.05*k}
    aL.rotation.set(-2.25*k-.12*z,.3,-.72*k);aR.rotation.set(-2.25*k-.12*z,-.3,.72*k);eL.rotation.x=eR.rotation.x=-.75-.4*max(0,z);return}
  if(V===2){ // podskoki z pięścią: przysiad, wybicie, wyrzut, miękkie lądowanie
    const P_=.78,c=(u/P_)%1,cr=bump(-.25,.34,c)+bump(.72,1.25,c),ju=c>.22&&c<.76?(c-.22)/.54:0,j=ju?4*ju*(1-ju):0,up=sst(.12,.36,c)*sst(1,.72,c);
    n.w[0]=n.w[1]=ju?0:1;n.pl[0]=n.pl[1]=ju?0:1;n.gr=ju?1:0;n.by=j*.3;pel.position.y=.735-.15*cr;pel.rotation.y=.18*up;tor.rotation.set(.34*cr-.12*up,-.3*up,.12*up);head.rotation.set(-.3*up+.1*cr,.1,0);
    lL.rotation.x=-.45*cr-.75*j;kL.rotation.x=.9*cr+1.35*j;lR.rotation.x=-.45*cr+.1*j;kR.rotation.x=.9*cr+.75*j;fL.rotation.x=fR.rotation.x=.75*min(1,j*2.5);
    aR.rotation.set(lerp(.55,-2.9,up),0,lerp(.25,.42,up));eR.rotation.x=lerp(-1.9,-.22,up);aL.rotation.set(lerp(.5,.25,up),0,-.35);eL.rotation.x=-1.35;return}
  if(V===3){ // taniec: biodra w bok, ręce tną na zmianę w przód i w tył, przysiad na każdy akcent
    const w=t*7.2+o,z=Math.tanh(1.8*sin(w)),y=abs(cos(w)),c=sin(w*.25)>0?1:-1,d=Math.tanh(3*sin(w*.25));
    n.fx+=.07;pel.position.x+=.095*z;pel.position.y-=.045+.05*y;pel.rotation.z+=.24*z;pel.rotation.y+=.18*z;tor.rotation.set(.08,-.2*z,-.3*z);head.rotation.set(-.12+.1*y,.18*z,.12*z);
    aL.rotation.set(lerp(-.35*z,-2.5-.25*y,max(0,d)),0,-.35*z*(1-max(0,d))-.5*max(0,d)-.1);aR.rotation.set(lerp(-.35*z,-2.5-.25*y,max(0,-d)),0,-.35*z*(1-max(0,-d))+.5*max(0,-d)+.1);eL.rotation.x=lerp(-.25,-.7-.5*y,max(0,d));eR.rotation.x=lerp(-.25,-.7-.5*y,max(0,-d));
    n.fz[0]=.03;return}
  { // wiatrak: przeskakuje z nogi na nogę z rękami w górze
    const h=t*7.8+o,c=sin(h),y=abs(c),L_=max(0,c),R_=max(0,-c);n.gr=1;n.w[0]=n.w[1]=0;n.pl[0]=n.pl[1]=0;n.by=.17*y*y;pel.position.x=.05*c;pel.rotation.z=.12*c;tor.rotation.set(-.06,.12*c,-.2*c);head.rotation.set(-.28,.1*c,.1*c);
    lL.rotation.set(-1.05*L_-.05,0,-.14-.2*L_);kL.rotation.x=.25+1.2*L_;lR.rotation.set(-1.05*R_-.05,0,.14+.2*R_);kR.rotation.x=.25+1.2*R_;fL.rotation.x=.55*min(1,y*1.6)-.15*(1-y);fR.rotation.x=.55*min(1,y*1.6)-.15*(1-y);
    aL.rotation.set(-2.75-.2*c,0,-.6-.2*sin(h*2));aR.rotation.set(-2.75+.2*c,0,.6+.2*sin(h*2));eL.rotation.x=-.35-.3*sin(h*2+.9);eR.rotation.x=-.35+.3*sin(h*2+.9)}}
const KNEE=r=>r.an.kn||(r.an.kn=[[r.lL,r.kL,r.fL,-1],[r.lR,r.kR,r.fR,1]]);

/* smutek: zwieszona głowa, ręce na głowie, kucnięcie z twarzą w dłoniach, dłoń na czole */
function sad(r,n,t){const{pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR}=r,o=r.off,V=floor(o*3.3)%4,u=n.ct,k=sst(.05,.6,u),s1=sin(t*1.4+o);
  // najpierw opadają barki, potem głowa
  tor.rotation.x=.34*k+.03*s1;head.rotation.x=.5*sst(.2,.9,u);head.rotation.y=.16*sin(t*1.1+o)*k;aL.rotation.set(-.34*k,0,-.05);aR.rotation.set(-.34*k,0,.05);eL.rotation.x=eR.rotation.x=-.12;pel.position.y-=.03*k;
  if(V===0){const c=(u+o)%3.2,z=bump(1.6,2.1,c);head.rotation.y+=.25*sin(t*3.4)*bump(.2,1.5,c);lR.rotation.x-=.5*z;n.w[1]=1-z;kR.rotation.x=.1+.35*z;r.fR.rotation.x=.3*z}
  else if(V===1){const e=sst(.1,.5,u);tor.rotation.x=.05-.1*e+.03*s1;head.rotation.x=.12*e+.25*sst(1.2,1.8,u);head.rotation.y=.3*sin(t*2.1+o)*e;aL.rotation.set(-2.2*e,-.4,-.9*e);aR.rotation.set(-2.2*e,.4,.9*e);eL.rotation.x=eR.rotation.x=-1.9*e;hand(n,0,-.105,.865,.0,e,1);hand(n,1,.105,.865,.0,e,1)}
  else if(V===2){const e=sst(.15,.65,u);pel.position.set(0,.74-.4*e-.02*bump(.5,.85,u),-.05*e);pel.rotation.x=.3*e;tor.rotation.x=.5*e+.02*s1;head.rotation.x=.3*e;head.rotation.y=.08*sin(t*5)*e;n.fx+=.05*e;n.fy=.4;lL.rotation.set(-1.75*e,0,-.25*e);lR.rotation.set(-1.75*e,0,.25*e);kL.rotation.x=kR.rotation.x=2*e;aL.rotation.set(-1.5*e,-.3,-.1);aR.rotation.set(-1.5*e,.3,.1);eL.rotation.x=eR.rotation.x=-1.8*e;hand(n,0,-.075,.66,.225,e,1);hand(n,1,.075,.66,.225,e,1)}
  else{const e=sst(.25,.6,u);head.rotation.x=.36*e;head.rotation.y=.2*sin(t*2.6)*e;aR.rotation.set(-1.7*e,.2,.5*e);eR.rotation.x=-1.9*e;hand(n,1,.045,.78,.235,e,1);hips(r,n,sst(.4,.9,u),2)}}

/* ławka: majtanie nogami, wiercenie się, oklaski z całym ciałem */
function sit(r,n,s,t){const{body:b,pel,tor,head,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR}=r,o=r.off,V=floor(o*2.3)%3,w=t*(2.2+(o%1)*1.2)+o,c=n.cl=n.cl??0,z=sin(t*.7+o*2),j=c*abs(sin(t*4.6+o));
  b.position.set(0,0,0);b.rotation.set(0,0,0);n.w[0]=n.w[1]=0;n.pl[0]=n.pl[1]=0;pel.position.set(.012*z,.712+.035*j,0);pel.rotation.set(-.06,.08*z,.035*z);
  tor.rotation.set(.16+.03*sin(t*1.9+o)-.1*c+.05*z,.1*z,-.05*z+.05*c*sin(t*4.6+o));head.rotation.set(-.08-.1*c,0,.08*sin(t*.9+o)*(1-c)+.1*c*sin(t*4.6+o));
  const g=.32+.25*c;lL.rotation.set(-1.44-.05*sin(w),.05,-.13);lR.rotation.set(-1.44+.05*sin(w),-.05,.13);
  if(V===1&&c<.5){kL.rotation.x=1.35+.06*sin(w);kR.rotation.x=1.6;lR.rotation.z=-.06;lL.rotation.z=.02}else{kL.rotation.x=1.35+g*sin(w*1.5);kR.rotation.x=1.35-g*sin(w*1.5)}
  fL.rotation.x=.3-.25*cos(w*1.5);fR.rotation.x=.3+.25*cos(w*1.5);
  aL.rotation.set(-.35,.15,-.18);aR.rotation.set(-.35,-.15,.18);eL.rotation.x=eR.rotation.x=-.75;
  const hc=sst(.35,.8,c),hs=.95*(1-sst(0,.35,c));if(c>.35){const y=abs(sin(t*9.2+o)),x=.022+.15*y;aL.rotation.set(-1.1,-.2,-.35);aR.rotation.set(-1.1,.2,.35);eL.rotation.x=eR.rotation.x=-1.2;hand(n,0,-x,.32+.05*j,.3,hc,1);hand(n,1,x,.32+.05*j,.3,hc,1)}
  else if(V===0){hand(n,0,-.235,.0,.0,hs,1);hand(n,1,.235,.0,.0,hs,1);tor.rotation.x-=.06} // oparty o ławkę
  else if(V===1){hand(n,0,-.1,.02,.3,hs,1);hand(n,1,.1,.02,.3,hs,1);tor.rotation.x+=.14} // dłonie na kolanach
  else{tor.rotation.x+=.36;head.rotation.x-=.34;hand(n,0,-.07,.55,.2,hs,1);hand(n,1,.07,.55,.2,hs,1);aL.rotation.set(-1.2,-.2,-.1);aR.rotation.set(-1.2,.2,.1);eL.rotation.x=eR.rotation.x=-1.9}} // broda na pięściach

/* mimika: usta z nastroju, a przy wysiłku chwilowo zaciśnięte lub otwarte; mruganie w nierównym rytmie, brwi */
function face(r,n,s,t){const o=r.off,c=s.act,u=s.at||0;let mo=s.mood??0;
  if(c==='kick'&&u<.3&&mo===0||c==='punt'&&u>.35&&u<.8||c==='dive'&&u<.6||c==='fall'&&u<.5||c==='stumble'&&u<.45)mo=1;else if(c==='slide'&&mo===0)mo=3;
  if(r.mo!==mo){r.mo=mo;r.setMouth(mo)}
  const T0=2.6+(o%1)*1.6,k=floor((t+o)/T0),c1=(t+o)%T0,p=.3+(sin(k*7.3+o)*.5+.5)*(T0-1),bl=c1-p;r.lid.visible=bl>0&&bl<.11||k%3===0&&bl>.24&&bl<.33||c==='fall'&&(u>.24&&u<.62)||c==='kick'&&u>.03&&u<.09||c==='dive'&&u>.42&&u<.52;
  const e=c==='kick'||c==='charge'||c==='slide'||c==='punt'||c==='throw'?-.005:c==='dive'||c==='stumble'?.012:0;r.brow.position.y=(mo===1?.008:mo===2?-.004:0)+e+.002*sin(t*1.7+o)*(mo?0:1);r.brow.rotation.z=.03*sin(t*.6+o*3)}
const setPos=(r,x,y,z,a)=>{r.root.position.set(x,y,z);r.root.rotation.y=a};

/* ================= PO POZIE: przejścia, bezwładność, stopy i dłonie =================
   wywoływane w każdej klatce po pose(); s = stan postaci (x,z,ang,sp,ph,act,at,...) */
const qa=new T.Quaternion(),qb=new T.Quaternion(),qc=new T.Quaternion(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),Mi=new T.Matrix4(),AX=new T.Vector3(1,0,0),AY=new T.Vector3(0,1,0),ONE=new T.Vector3(1,1,1);
const wrap=a=>atan2(sin(a),cos(a));
/* wektor obrotu z kwaternionu i odwrotnie */
const rv=(q,A,i,k=1)=>{const s=q.w<0?-1:1,h=hypot(q.x,q.y,q.z),g=h<1e-7?2*k:2*atan2(h,q.w*s)/h*s*k;A[i]=q.x*g;A[i+1]=q.y*g;A[i+2]=q.z*g};
const vr=(A,i,q)=>{const h=hypot(A[i],A[i+1],A[i+2]),g=h<1e-7?.5:sin(h/2)/h;q.set(A[i]*g,A[i+1]*g,A[i+2]*g,cos(h/2))};
/* zanik przesunięcia: sprężyna krytycznie tłumiona */
const decay=(X,V,i,w,dt,e)=>{const j=(V[i]+w*X[i])*dt;X[i]=(X[i]+j)*e;V[i]=(V[i]-w*j)*e};
/* opóźnione podążanie: sprężyna z lekkim dobiegiem, zwraca różnicę względem celu */
const lag=(n,i,x,w,z,dt,lim,ang)=>{if(n.first){n.sg[i]=x;n.sv[i]=0;return 0}if(ang)n.sg[i]=x+wrap(n.sg[i]-x);for(let k=0,m=dt>.02?2:1,h=min(dt,.05)/m;k<m;k++){n.sv[i]+=(w*w*(x-n.sg[i])-2*z*w*n.sv[i])*h;n.sg[i]+=n.sv[i]*h}const d=n.sg[i]-x;if(abs(d)>lim){n.sg[i]=x+clamp(d,-lim,lim)}return clamp(d,-lim,lim)};
/* macierze stawów w układzie postaci (bez skali i położenia korzenia) */
const fk1=(n,i)=>{const j=n.J[i],m=n.M[i];m.compose(j.position,j.quaternion,j.scale);if(PAR[i]>=0)m.premultiply(n.M[PAR[i]])};
/* punkty podparcia ciała: staw, y, z, promień */
const PTS=[[1,-.03,-.03,.1],[2,.1,-.02,.1],[2,.33,0,.095],[2,.15,.04,.09],[3,.24,-.01,.17],[4,0,0,.06],[5,0,0,.06],[6,0,0,.042],[7,0,0,.042],[6,-.24,0,.035],[7,-.24,0,.035],[10,0,0,.052],[11,0,0,.052],[12,-.04,-.075,.04],[13,-.04,-.075,.04],[12,-.055,.13,.027],[13,-.055,.13,.027]];
const lowest=n=>{let l=9;const f=n.fat;for(const p of PTS){const e=n.M[p[0]].elements,y=e[5]*p[1]+e[9]*p[2]+e[13]-p[3]*(p[0]<3?f:1);if(y<l)l=y}return l};
/* kończyna z dwóch kości do celu (cel w vb, układ rodzica kończyny); zgięcie zostaje w swojej płaszczyźnie */
function limb(up,lo,L1,L2,sg){vb.sub(up.position);const D=vb.length();if(D<1e-4)return;const d=clamp(D,abs(L1-L2)+.05,(L1+L2)*.9985),k=Math.acos(clamp((d*d-L1*L1-L2*L2)/(2*L1*L2),-1,1))*sg;lo.quaternion.setFromAxisAngle(AX,k);
  va.set(0,-L1-L2*cos(k),-L2*sin(k)).applyQuaternion(up.quaternion).normalize();vb.multiplyScalar(1/D);qa.setFromUnitVectors(va,vb);up.quaternion.premultiply(qa)}
/* wysokość kostki nad podłogą i jej cofnięcie względem punktu podparcia przy pochyleniu stopy p */
const ankY=p=>{const c=cos(p),s=sin(p);return max(.04+.04*c-.075*s,.027+.055*c+.13*s)},ankZ=p=>p>=0?.08*sin(p)-.1*cos(p):-.175+.08*sin(p)+.075*cos(p);
const LEG=.6385;

/* cel stopy i w układzie postaci: g.x/y/z punkt podparcia, gp pochylenie, ga skręt */
function footGoal(r,n,s,i,F,dirx,dirz){
  if(n.tk){trickFoot(s,i,F,r.size);F.gw=1;F.nm=2;F.nu=.5;return}
  const sd=i?1:-1,v=n.sp,pl=n.pl[i],mode=pl>=0?2:v>.3?1:0;let on,u=1,x=sd*n.fx,z=.1+n.fz[i],y=0,p=0,w=1,ya=sd*n.fy;
  if(mode===1){const D=n.act==='ready'?.45:lerp(.6,.36,sst(1.4,4.6,v)),run=sst(1.2,4.2,v),rate=max(1,phRate(v,1,n.act)),tr=min(1.05,v*2*PI*D/rate),ph=s.ph+(i?PI:0),e=wrap(ph-PI),hd=PI*D;let al;ya*=1-.6*run;x*=1-.42*run*abs(dirz);
    on=abs(e)<hd;const off=.55+.35*run,ld=-.22*(1-run);
    if(on){const k=(e/hd+1)/2;al=.5-k;p=ld*(1-sst(0,.22,k))+off*sst(.5,1,k)}
    else{u=(e>0?e-hd:e+2*PI-hd)/(2*PI-2*hd);const m=-(1-D)/D*.55,u2=u*u,u3=u2*u;al=-.5+3*u2-2*u3+m*(u3-2*u2+u+u3-u2);y=(.05+.17*run)*sin(PI*Math.pow(u,.72))**1.3;p=lerp(off+(.25+.35*run)*bump(-.15,.75,u),ld,sst(.3,.92,u));w=1-.55*run*sin(PI*u)**2}
    x+=dirx*al*tr;z+=dirz*al*tr-.05*run}
  else if(mode===2){on=pl===1}
  else on=!F.step;
  F.gx=x;F.gy=y;F.gz=z;F.gp=p;F.ga=ya;F.gw=w;F.nm=mode;F.non=on;F.nu=u}

function feet(r,s,n,dt){
  const S_=r.size,ca=cos(s.ang||0),sa=sin(s.ang||0),v=n.sp;let dx=0,dz=1;const vl=hypot(n.vx,n.vz);if(vl>.25){dx=n.vx/vl;dz=n.vz/vl}
  for(let i=0;i<2;i++){const F=n.F[i],G=n.F[1-i];footGoal(r,n,s,i,F,dx,dz);
    // cel w świecie
    const wx=s.x+(F.gx*ca+F.gz*sa)*S_,wz=s.z+(F.gz*ca-F.gx*sa)*S_,wa=(s.ang||0)+F.ga;
    if(n.first){F.ox=F.oy=F.oz=F.oa=F.op=0;F.step=0;F.on=0;F.mode=F.nm;F.u=F.nu;F.x=wx;F.z=wz;F.a=wa;F.y=F.gy;F.p=F.gp}
    if(F.nm!==F.mode){F.ox=F.x-wx;F.oz=F.z-wz;F.oy=F.y-F.gy;F.oa=wrap(F.a-wa);F.op=F.p-F.gp;F.mode=F.nm;F.u=min(F.nu,.99);if(F.nm===0&&!F.on){F.step=1e-3;F.non=false}else F.step=0}
    let arc=0;
    if(F.mode===0){ // stanie: dostawienie stopy, gdy ciało odjechało albo się obróciło
      if(F.step>0){const a=F.step;F.step=min(1,F.step+dt/.22);const k=(1-sst(0,1,F.step))/max(1e-4,1-sst(0,1,a));F.ox*=k;F.oz*=k;F.oa*=k;arc=.055*sin(PI*F.step)*min(1,hypot(F.sx||0,F.sz||0)*9);F.non=F.step>=1;if(F.non)F.step=0}
      else{const e=hypot(F.x-wx,F.z-wz)/S_,ea=abs(wrap(F.a-wa));if((e>.095||ea>.5)&&(!G.step||e>.3)){F.step=1e-3;F.non=false;F.sx=(F.x-wx)/S_+(ea>.5?.1:0);F.sz=(F.z-wz)/S_;F.ox=F.x-wx;F.oz=F.z-wz;F.oa=wrap(F.a-wa)}}}
    if(F.non){if(!F.on){F.Lx=F.x;F.Lz=F.z;F.La=F.a}
      F.ox=F.Lx-wx;F.oz=F.Lz-wz;F.oa=wrap(F.La-wa);const d=hypot(F.ox,F.oz)/S_,lim=F.mode===1?.17:F.mode===2?.34:.32;if(d>lim){const k=lim/d;F.ox*=k;F.oz*=k;F.Lx=wx+F.ox;F.Lz=wz+F.oz}
      if(abs(F.oa)>.7){F.oa=clamp(F.oa,-.7,.7);F.La=wa+F.oa}}
    else if(F.mode===1){const e0=sst(0,.85,F.nu>=F.u?F.u:F.nu),k=(1-sst(0,.85,F.nu))/max(.02,1-e0);const m=clamp(k,0,1);F.ox*=m;F.oz*=m;F.oa*=m;F.u=F.nu}
    else if(F.mode===2){const e=Math.exp(-dt*32);F.ox*=e;F.oz*=e;F.oa*=e}
    {const e=Math.exp(-dt*(F.non?30:16));F.oy*=e;F.op*=e}
    F.on=F.non?1:0;if(F.on)F.u=0;F.x=wx+F.ox;F.z=wz+F.oz;F.a=wa+F.oa;F.y=max(0,F.gy+F.oy)+arc;F.p=clamp(F.gp+F.op+arc*5,-.5,1.35)}
  // cele w układzie postaci
  const J=n.J;let drop=0;
  for(let i=0;i<2;i++){const F=n.F[i],x=(F.x-s.x)/S_,z=(F.z-s.z)/S_;F.lx=x*ca-z*sa;F.lz=x*sa+z*ca;F.la=wrap(F.a-(s.ang||0));
    if(n.W[i]>.5&&F.on){const h=va.copy(J[8+i].position).applyMatrix4(n.M[1]);let lo=F.p,hi=1.1;F.q=lo;
      if(reach(F,h,lo)>LEG){if(reach(F,h,hi)>LEG){F.q=hi;const c=ank(F,hi),hz=hypot(h.x-vc.x,h.z-vc.z);if(hz<LEG)drop=max(drop,h.y-vc.y-Math.sqrt(LEG*LEG-hz*hz));else drop=max(drop,h.y-vc.y-.2)}
        else{for(let k=0;k<7;k++){const m=(lo+hi)/2;reach(F,h,m)>LEG?lo=m:hi=m}F.q=hi}}}
    else F.q=F.p}
  drop=clamp(drop,0,.22);n.drop=drop>n.drop?lerp(n.drop,drop,1-Math.exp(-dt*45)):lerp(n.drop,drop,1-Math.exp(-dt*9));
  if(n.drop>1e-4){J[1].position.y-=n.drop;fk1(n,1)}
  const Mp=n.M[1];Mi.copy(Mp).invert();qc.multiplyQuaternions(J[0].quaternion,J[1].quaternion);
  for(let i=0;i<2;i++){const F=n.F[i],up=J[8+i],lo=J[10+i],ft=J[12+i],w=n.W[i]*F.gw;
    // stopa z samej pozy (FK)
    vb.set(0,-.3,0).applyQuaternion(lo.quaternion);vb.y-=.34;vb.applyQuaternion(up.quaternion).add(up.position).applyMatrix4(Mp);
    qa.multiplyQuaternions(qc,up.quaternion).multiply(lo.quaternion).multiply(ft.quaternion);const fp=Math.asin(clamp(2*(qa.y*qa.z-qa.w*qa.x),-1,1))*-1; // pochylenie palców w dół
    ank(F,F.q);let x=lerp(vb.x,vc.x,w),y=lerp(vb.y,vc.y,w),z=lerp(vb.z,vc.z,w),mn=ankY(lerp(fp,F.q,w));const lift=!n.ly&&y<mn;
    if(w<.002&&!lift)continue;if(lift)y=mn;
    vb.set(x,y,z).applyMatrix4(Mi);limb(up,lo,.34,.3,1);
    // ustawienie stopy względem podudzia
    qa.multiplyQuaternions(qc,up.quaternion).multiply(lo.quaternion).invert();const fq=qb.setFromAxisAngle(AY,F.la).multiply(qB2.setFromAxisAngle(AX,F.q));qa.multiply(fq);
    {const a=2*Math.acos(min(1,abs(qa.w)));ft.quaternion.slerp(qa,w*(a>1.15?1.15/a:1))}}}
const qB2=new T.Quaternion();
/* kostka dla pochylenia p -> vc */
const ank=(F,p)=>{const z=ankZ(p);vc.set(F.lx+sin(F.la)*z,F.y+ankY(p),F.lz+cos(F.la)*z);return vc},reach=(F,h,p)=>ank(F,p).distanceTo(h);

function animAfter(r,s,dt,t){
  const n=an(r),J=n.J;if(!n.fat)n.fat=.6+.4*n.ff**1.7;dt=dt>0?dt:0;const big=dt>.2,sz=r.size,px=s.x,pz=s.z,ang=s.ang||0;
  if(n.act===''&&n.first&&!J[1].position.y)return;
  // teleportacja (rozpoczęcie, powtórka, koniec meczu): bez rozciągniętych przejść
  const jx=px-n.wx,jz=pz-n.wz;if(hypot(jx,jz)>max(.6,dt*11))n.first=1;if(big)n.first=1;
  n.ct+=dt;if(s.clap!==undefined||n.cl!==undefined)n.cl=lerp(n.cl||0,s.clap?1:0,1-Math.exp(-dt*5));
  if(n.first)n.vx=n.vz=0;else if(dt>0){const c=cos(ang),q=sin(ang),k=1-Math.exp(-dt*16),x=jx/dt/sz,z=jz/dt/sz;n.vx=lerp(n.vx,x*c-z*q,k);n.vz=lerp(n.vz,x*q+z*c,k)}
  // kierunek upadku: wariant wybiera ruch ciała tuż po uderzeniu (w przód albo na plecy)
  if(n.act==='fall'&&n.vr<0&&dt>0&&(abs(jx)+abs(jz)>1e-5||n.ct>.1)&&++n.vr===-1){const v=(jx*sin(ang)+jz*cos(ang))/dt;n.vr=v<-.35||abs(v)<=.35&&floor(r.off*5)%2?1:0;if(n.vr)n.tr=1}
  n.wx=px;n.wz=pz;n.wa=ang;n.sp=(s.sp||0)/sz;
  // głowa i przedramiona gonią ciało z opóźnieniem
  const[body,pel,tor,head,aL,aR,eL,eR]=J;
  {const yb=ang+pel.rotation.y+tor.rotation.y,h=head.rotation;h.y=clamp(h.y+lag(n,0,yb+h.y,15,.75,dt,.5,1),-1.25,1.25);
    const pb=body.rotation.x+pel.rotation.x+tor.rotation.x,zb=body.rotation.z+pel.rotation.z+tor.rotation.z;h.x+=lag(n,1,pb+h.x,17,.6,dt,.28);h.z+=lag(n,2,zb+h.z,17,.6,dt,.25);
    eL.rotation.x+=lag(n,3,eL.rotation.x+aL.rotation.x*.45,24,.42,dt,.5);eR.rotation.x+=lag(n,4,eR.rotation.x+aR.rotation.x*.45,24,.42,dt,.5);
    const bob=pel.position.y+n.by;const l=lag(n,5,bob,20,.4,dt,.12)*1.6;aL.rotation.z-=l;aR.rotation.z+=l;h.x+=l*.5;if(eL.rotation.x>-.02)eL.rotation.x=-.02;if(eR.rotation.x>-.02)eR.rotation.x=-.02}
  // przejścia między akcjami: różnica względem nowej pozy wygasa z zachowaniem rozpędu
  const O=n.off,V=n.vel,P=n.pp,PO=n.po,PV=n.pv;
  if(n.first){O.fill(0);V.fill(0);PO.fill(0);PV.fill(0);n.o.fill(0);n.tr=0}
  else if(n.tr){n.tr=0;for(let i=0;i<NJ;i++){qa.copy(J[i].quaternion).invert().premultiply(n.pq[i]);rv(qa,O,i*3);for(let c=0;c<3;c++){V[i*3+c]=clamp(n.o[i*3+c],-14,14)*.7}}
    P_(n,J,PV);for(let c=0;c<6;c++){PO[c]=P[c]-PV[c];PV[c]=0}}
  const w=n.k,e=Math.exp(-w*dt);
  for(let i=0;i<NJ;i++){const k=i*3;decay(O,V,k,w,dt,e);decay(O,V,k+1,w,dt,e);decay(O,V,k+2,w,dt,e);if(abs(O[k])+abs(O[k+1])+abs(O[k+2])>1e-5){vr(O,k,qa);J[i].quaternion.premultiply(qa)}
    if(dt>0){qa.copy(n.pq[i]).invert().premultiply(J[i].quaternion);rv(qa,n.o,k,1/dt)}n.pq[i].copy(J[i].quaternion)}
  for(let c=0;c<6;c++)decay(PO,PV,c,w,dt,e);
  pel.position.x+=PO[0];pel.position.y+=PO[1];pel.position.z+=PO[2];body.position.x+=PO[3];n.by+=PO[4];body.position.z+=PO[5];
  P[0]=pel.position.x;P[1]=pel.position.y;P[2]=pel.position.z;P[3]=body.position.x;P[4]=n.by;P[5]=body.position.z;
  const kw=n.first?1:1-Math.exp(-dt*(n.act==='kick'||n.act==='dive'||n.act==='slide'||n.act==='fall'?34:16));
  for(let i=0;i<2;i++){n.W[i]=lerp(n.W[i],n.w[i],kw);
    // dłoń najpierw puszcza stary punkt, dopiero potem łapie nowy w innym układzie
    const sw=n.hz[i]!==n.hs[i],free=n.hW[i]<.03||n.first;if(sw&&free)n.hz[i]=n.hs[i];const ok=!sw||free,e=free||n.hx?1:1-Math.exp(-dt*45);n.hW[i]=n.first?n.hw[i]:lerp(n.hW[i],ok?n.hw[i]:0,1-Math.exp(-dt*(ok?n.hx?32:18:32)));if(ok&&(n.hw[i]>0||free))for(let c=i*3;c<i*3+3;c++)n.hq[c]=lerp(n.hq[c],n.hp[c],e)}
  n.GR=lerp(n.GR,n.gr,kw);
  // ciało kładzie się dokładnie na parkiecie
  body.position.y=n.by*(1-n.GR);
  if(n.GR>.002){body.position.y=0;for(let i=0;i<NJ;i++)fk1(n,i);body.position.y=lerp(n.act==='slide'||n.act==='fall'?0:n.by,n.by-lowest(n),n.GR)}
  fk1(n,0);fk1(n,1);
  feet(r,s,n,dt);
  // dłonie do celu
  if(n.hW[0]>.01||n.hW[1]>.01){fk1(n,1);fk1(n,2);for(let i=0;i<2;i++){const k=n.hW[i];if(k<.01)continue;const up=J[4+i],lo=J[6+i];vb.set(n.hq[i*3],n.hq[i*3+1],n.hq[i*3+2]);if(!n.hz[i])vb.applyMatrix4(Mi.copy(n.M[2]).invert());
    qb.copy(up.quaternion);qc.copy(lo.quaternion);limb(up,lo,.235,.235,-1);if(k<.999){up.quaternion.slerp(qb,1-k);lo.quaternion.slerp(qc,1-k)}}}
  n.first=0}
const P_=(n,J,A)=>{A[0]=J[1].position.x;A[1]=J[1].position.y;A[2]=J[1].position.z;A[3]=J[0].position.x;A[4]=n.by;A[5]=J[0].position.z};
export {pose,setPos,animAfter,phRate};
