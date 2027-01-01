/* Połączenie dwóch graczy. Serwer trzyma pokój i poznaje graczy ze sobą, potem dane lecą wprost między przeglądarkami (WebRTC).
   Dopóki połączenia bezpośredniego nie ma (albo sieć je blokuje), te same dane idą przez serwer.
   u = szybkie paczki bez powtórek (stan gry, wejścia), r = wiadomości, które muszą dojść i to po kolei. */
const ICE=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
const Q=new URLSearchParams(location.search),DBG={lag:+Q.get('lag')||0,jit:+Q.get('jit')||0,loss:+Q.get('loss')||0,relay:Q.has('relay')}; // próby: ?lag=40&jit=10&loss=3 (w jedną stronę) albo ?relay
export function makeNet(H){ // H: room(kod,miejsce), peer(), u(ab), r(obj), left(), err(tekst), state()
  let ws,pc,du,dr,room=null,open=false,rs=0,rr=1,hold=new Map(),holdT=0,cand=[],alive=true,heard=0,rtt=0,rts=[],base=0,his={},wsT=0,retry=0,peer=false;
  const now=()=>performance.now();
  const N={get rtt(){return rtt},get base(){return base||60},get his(){return his},get path(){return path},get direct(){return du?.readyState==='open'},get peer(){return peer},get room(){return room},get quiet(){return peer?now()-heard:0},get online(){return ws?.readyState===1}};
  const later=f=>{if(!DBG.lag&&!DBG.jit)f();else setTimeout(f,DBG.lag+Math.random()*DBG.jit)};
  const wsSend=o=>{if(ws?.readyState===1)ws.send(typeof o==='string'||o instanceof ArrayBuffer?o:JSON.stringify(o))};
  function link(first){return new Promise((ok,no)=>{const s=ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws');s.binaryType='arraybuffer';let done=false;
    s.onopen=()=>{done=true;ok()};s.onerror=()=>{if(!done)no(new Error('ws'))};
    s.onmessage=e=>{if(s!==ws)return;if(typeof e.data!=='string'){gotU(e.data);return}let m;try{m=JSON.parse(e.data)}catch{return}onWs(m)};
    s.onclose=()=>{if(s!==ws||!alive||!room)return;clearTimeout(wsT);wsT=setTimeout(rejoin,Math.min(8000,700*2**retry++))}})}
  /* gra leci dalej bez serwera, ale pokój chcemy odzyskać */
  async function rejoin(){if(!room||!alive)return;try{await link();wsSend({t:'re',c:room.c,k:room.k})}catch{clearTimeout(wsT);if(alive&&room)wsT=setTimeout(rejoin,Math.min(8000,700*2**retry++))}}
  function onWs(m){
    if(m.t==='room'){room={c:m.c,k:m.k,i:m.i};retry=0;H.room(room)}
    else if(m.t==='peer'){heard=now();if(!peer){peer=true;rs=0;rr=1;hold.clear();rtc();H.peer()}}
    else if(m.t==='re'){retry=0}
    else if(m.t==='sig')sig(m.d);
    else if(m.t==='r')gotR(m.d);
    else if(m.t==='left')drop();
    else if(m.t==='gone'){if(!N.direct){room=null;drop()}} // serwer zapomniał pokoju
    else if(m.t==='err'){H.err(m.m)}}
  function drop(){if(!peer)return;peer=false;shutRtc();H.left()}
  function gotU(ab){heard=now();const k=new Uint8Array(ab)[0];if(k===3){const b=new Uint8Array(ab.slice(0));b[0]=4;sendU(b.buffer)}else if(k===4){const t=now()-new DataView(ab).getFloat64(1);rts.push(t);base=base?Math.min(base+.5,t):t;if(rts.length>5)rts.shift();rtt=[...rts].sort((a,b)=>a-b)[rts.length>>1]}else H.u(ab)}
  function gotR(d){heard=now();if(!d||typeof d.n!=='number')return;if(d.n<rr)return;hold.set(d.n,d.o);flush();if(hold.size&&!holdT)holdT=setTimeout(()=>{holdT=0;if(hold.size){rr=Math.min(...hold.keys());flush()}},600)}
  function flush(){while(hold.has(rr)){const o=hold.get(rr);hold.delete(rr++);if(o.k==='bye'){drop();return}if(o.k==='hb')his={...his,...o};else H.r(o)}}
  function sendU(ab){if(DBG.loss&&Math.random()*100<DBG.loss)return;later(()=>{if(du?.readyState==='open'){if(du.bufferedAmount<4e3)du.send(ab)}else if(ws?.readyState===1&&ws.bufferedAmount<4e3)ws.send(ab)})}
  function sendR(o){const d={n:++rs,o};later(()=>{if(dr?.readyState==='open')dr.send(JSON.stringify(d,short));else wsSend(JSON.stringify({t:'r',d},short))})}
  const short=(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v;
  function ping(){const b=new ArrayBuffer(9);new DataView(b).setUint8(0,3);new DataView(b).setFloat64(1,now());sendU(b)}
  /* ---- połączenie bezpośrednie ---- */
  function shutRtc(){try{du?.close();dr?.close();pc?.close()}catch{}pc=du=dr=null;cand=[];rtt=0;rts=[];base=0}
  function rtc(){shutRtc();if(DBG.relay||!window.RTCPeerConnection)return;try{const c=pc=new RTCPeerConnection({iceServers:ICE});let tried=0;
      du=c.createDataChannel('u',{negotiated:true,id:1,ordered:false,maxRetransmits:0});dr=c.createDataChannel('r',{negotiated:true,id:2,ordered:true});du.binaryType='arraybuffer';
      du.onmessage=e=>{if(c===pc)gotU(e.data)};dr.onmessage=e=>{if(c===pc)try{gotR(JSON.parse(e.data))}catch{}};du.onopen=du.onclose=()=>{rtt=0;rts=[];base=0;H.state()};
      c.onicecandidate=e=>{if(e.candidate)wsSend({t:'sig',d:{c:e.candidate}})};
      const offer=async re=>{await c.setLocalDescription(await c.createOffer(re?{iceRestart:true}:{}));wsSend({t:'sig',d:{s:c.localDescription}})};
      c.onconnectionstatechange=()=>{if(c===pc&&c.connectionState==='failed'&&room?.i===0&&tried++<3)offer(true).catch(()=>{})};
      if(room.i===0)offer().catch(()=>{})}catch{pc=null}}
  async function sig(d){const c=pc;if(!c||!d)return;try{if(d.s){await c.setRemoteDescription(d.s);for(const x of cand.splice(0))await c.addIceCandidate(x);if(d.s.type==='offer'){await c.setLocalDescription(await c.createAnswer());wsSend({t:'sig',d:{s:c.localDescription}})}}
      else if(d.c){if(c.remoteDescription)await c.addIceCandidate(d.c);else cand.push(d.c)}}catch(e){console.info('rtc',e.message)}}
  /* bicie serca idzie też z karty w tle; serwer dostaje je rzadko, żeby nie zasnął w trakcie meczu */
  let path='';async function route(){const c=pc;if(!c||du?.readyState!=='open'){path=c?'WebRTC: '+c.iceConnectionState:'bez WebRTC';return}try{const s=await c.getStats();let p;s.forEach(x=>{if(x.type==='candidate-pair'&&(x.nominated||x.selected)&&x.state==='succeeded')p=x});const a=p&&s.get(p.localCandidateId),b=p&&s.get(p.remoteCandidateId);path=p?`${a?.candidateType}/${b?.candidateType} ${a?.protocol} ${a?.networkType||''}`.trim():''}catch{}}
  let hb=0;setInterval(()=>{if(!room)return;if(peer){sendR(hb%3?{k:'hb',f:Math.round(H.fps())}:{k:'hb',f:Math.round(H.fps()),d:H.diag()});if(hb%3===0)route();ping()}if(++hb%20===0)wsSend({t:'hb'})},1000);
  addEventListener('pagehide',()=>{if(room)N.leave()});
  Object.assign(N,{sendU,sendR,
    async create(){await N.enter({t:'new'})},async join(c){await N.enter({t:'join',c})},
    async enter(m){N.leave();alive=true;retry=0;let t;await Promise.race([link(),new Promise((_,no)=>t=setTimeout(()=>no(new Error('czas')),70000))]).finally(()=>clearTimeout(t));wsSend(m)},
    leave(){if(peer)try{const d={n:++rs,o:{k:'bye'}};if(dr?.readyState==='open')dr.send(JSON.stringify(d))}catch{}wsSend({t:'bye'});alive=false;clearTimeout(wsT);const s=ws;ws=null;room=null;peer=false;setTimeout(()=>{s?.close()},60);const c=pc;pc=du=dr=null;setTimeout(()=>c?.close(),120);rtt=0},
    lost(){if(peer){peer=false;shutRtc();wsSend({t:'bye'});alive=false;room=null;ws?.close()}}});
  return N}
