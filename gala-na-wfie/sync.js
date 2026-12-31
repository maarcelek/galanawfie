/* Stan meczu w paczce bajtów. Gospodarz wysyła go po każdym kroku gry, gość odtwarza z niego dokładnie tę samą sytuację.
   Pole równe 0 nie zajmuje miejsca (tylko bit w masce), reszta to liczby 16-bitowe ze skalą. */
const TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),pos=v=>Math.max(0,v);
/* [pole, skala, obróbka przed wysłaniem] */
const PF=[['x',2000],['z',2000],['vx',1000],['vz',1000],['sp',1000],['ang',1e4,wrap],['ph',500,v=>((v%(20*TAU/2))+20*TAU/2)%(20*TAU/2)],['at',1000,v=>Math.min(v,30)],
 ['mood',1],['cd',1000,pos],['sq',1e4],['fcd',1000,pos],['tcd',1000],['stam',3e4],['dir',1],['hi',1e4],['pw',1e4],['keep',1000,v=>Math.min(v,9)],
 ['ta',1e4,wrap],['tw',1e4],['fx',1],['fx2',1],['fx3',1],['sn',1],['bx',1e4],['by',1e4],['bz',1e4],
 ['rc',1000,pos],['rx',2000],['rz',2000],['rk',1e4],['pry',1000,pos],['hb',1000],['thr',1],['gx',1e4],['gy',1e4],['gz',1e4],['hT',1000],['arm',1],['want',1],['dx',1e4],['dz',1e4],['aim',1e4,wrap],['lx',2000],['lz',2000],['wt',1000],['ch',1e4]];
const ACTS=['','kick','cut','slide','fall','stumble','dive','ready','hold','throw','punt','feint','roulette','rainbow','cheer','sad','hips','point','whistle','wave','charge','sit'];
const STS=['ready','play','goal','replay','end','menu'],TK=['feint','roulette','rainbow'];
const buf=new ArrayBuffer(4096),W=new DataView(buf);let o=0;
const i16=(v,k)=>{v=Math.round((+v||0)*k);W.setInt16(o,v>32767?32767:v<-32767?-32767:v);o+=2},f32=v=>{W.setFloat32(o,v||0);o+=4},u8=v=>{W.setUint8(o++,v)},u32=v=>{W.setUint32(o,v);o+=4};
const ix=(P,p)=>{const i=p?P.indexOf(p):-1;return i<0?255:i};
/* g: {mid,tick,ack,st,tm,left,golden,score,scorer,slots:[{ctl,charge,swCD,eTap,tTap,inp}],bl,mr,P} */
export function pack(g){const P=g.P;o=0;u8(1);u8(g.mid);u32(g.tick);u32(g.ack);u8(STS.indexOf(g.st));f32(g.tm);f32(g.left);u8(g.golden?1:0);u8(g.score[0]);u8(g.score[1]);u8(ix(P,g.scorer));
  for(const s of g.slots){u8(ix(P,s.ctl));i16(s.charge,3e4);i16(Math.max(0,s.swCD),1000);i16(s.inp.x,3e4);i16(s.inp.z,3e4);u8((s.inp.run?1:0)|(s.inp.shoot?2:0)|(s.inp.ps?4:0)|(s.eTap?8:0)|(s.tTap?16:0));if(s.tTap){u8(TK.indexOf(s.tTap.a));u8(s.tTap.d+1);i16(s.tTap.t,1e4)}}
  const b=g.bl;f32(b.x);f32(b.y);f32(b.z);f32(b.vx);f32(b.vy);f32(b.vz);i16(b.sq,1e4);u8(b.bs?1:0);u8(ix(P,b.own));u8(ix(P,b.last));
  const m=g.mr;i16(m.x,2000);i16(wrap(m.ang),1e4);i16(m.sp,1000);u8(Math.max(0,ACTS.indexOf(m.act)));i16(Math.min(30,m.at),1000);u8(m.mood||0);
  u8(P.length);for(const p of P){u8(Math.max(0,ACTS.indexOf(p.act)));u8(ix(P,p.to));u8(ix(P,p.rp));i16(p.gt===undefined?-1:Math.min(3,p.gt),1000);
    const at=o;o+=8;const k=[0,0];for(let i=0;i<PF.length;i++){const[n,q,f]=PF[i];let v=+p[n]||0;if(f)v=f(v);if(Math.round(v*q)){k[i>>5]|=1<<(i&31);i16(v,q)}}W.setUint32(at,k[0]>>>0);W.setUint32(at+4,k[1]>>>0)}
  return buf.slice(0,o)}
export function unpack(ab,P){const D=new DataView(ab);let o=1;const u8=()=>D.getUint8(o++),i16=k=>{const v=D.getInt16(o)/k;o+=2;return v},f32=()=>{const v=D.getFloat32(o);o+=4;return v},u32=()=>{const v=D.getUint32(o);o+=4;return v},pl=()=>{const i=u8();return i===255?null:P[i]};
  const g={mid:u8(),tick:u32(),ack:u32(),st:STS[u8()],tm:f32(),left:f32(),golden:!!u8(),score:[u8(),u8()],scorer:pl(),slots:[],P:[]};
  for(let i=0;i<2;i++){const s={ctl:pl(),charge:i16(3e4),swCD:i16(1000),inp:{x:i16(3e4),z:i16(3e4)},tTap:null},f=u8();s.inp.run=!!(f&1);s.inp.shoot=!!(f&2);s.inp.ps=!!(f&4);s.eTap=!!(f&8);if(f&16)s.tTap={a:TK[u8()],d:u8()-1,t:i16(1e4)};g.slots.push(s)}
  g.bl={x:f32(),y:f32(),z:f32(),vx:f32(),vy:f32(),vz:f32(),sq:i16(1e4),bs:u8(),own:pl(),last:pl()};
  g.mr={x:i16(2000),ang:i16(1e4),sp:i16(1000),act:ACTS[u8()],at:i16(1000),mood:u8()};
  const n=u8();for(let j=0;j<n;j++){const p={act:ACTS[u8()],to:pl(),rp:pl()},gt=i16(1000);p.gt=gt<0?undefined:gt;const k=[u32(),u32()];for(let i=0;i<PF.length;i++)p[PF[i][0]]=k[i>>5]>>>(i&31)&1?i16(PF[i][1]):0;g.P.push(p)}
  return g}
/* Wejścia gościa: ostatnie kilkanaście kroków naraz, więc zgubiona paczka nic nie psuje. c = {q,x,z,run,shoot,e,t:{a,d}} */
export function packIn(mid,list,seen){const l=list.slice(-16);o=0;u8(2);u8(mid);u8(l.length);u32(seen);u32(l.length?l[l.length-1].q:0);for(const c of l){W.setInt8(o++,Math.round(c.x*127));W.setInt8(o++,Math.round(c.z*127));u8((c.run?1:0)|(c.shoot?2:0)|(c.e?4:0));u8(c.t?1+TK.indexOf(c.t.a)*3+c.t.d+1:0)}return buf.slice(0,o)}
export function unpackIn(ab){const D=new DataView(ab),n=D.getUint8(2),seen=D.getUint32(3),q=D.getUint32(7),r=[];if(n>16||ab.byteLength<11+n*4)return{mid:-1,list:r};for(let i=0;i<n;i++){const o=11+i*4,b=D.getUint8(o+2),t=D.getUint8(o+3)-1;r.push({q:q-n+1+i,x:D.getInt8(o)/127,z:D.getInt8(o+1)/127,run:!!(b&1),shoot:!!(b&2),e:!!(b&4),t:t<0||t>8?null:{a:TK[Math.floor(t/3)],d:t%3-1}})}return{mid:D.getUint8(1),seen,list:r}}
