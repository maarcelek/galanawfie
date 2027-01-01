/* Ekrany gry online: nick, pokój z kodem i linkiem, ustawienia meczu, rewanż, wyjście. Sam mecz: sekcja ONLINE w index.html. */
import {$} from './core.js';
import {OPT,menuShow,menuOpen,menuScreen,seg,layout} from './menu.js';
import {makeNet} from './net.js';

const VER=6,KEY='wfNet'; // VER: podbij przy każdej zmianie w tym, co gracze sobie wysyłają
let S={n:'',cfg:{n:4,mood:0,len:150}};try{const o=JSON.parse(localStorage[KEY]||'{}');if(typeof o.n==='string')S.n=o.n.slice(0,12);if(o.cfg&&[2,3,4,5].includes(o.cfg.n)&&[0,1,2].includes(o.cfg.mood)&&[90,150,240].includes(o.cfg.len))S.cfg=o.cfg}catch{}
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch{}};
const nick=()=>($('nk').value.replace(/\s+/g,' ').trim()||'').slice(0,12);
let A,N,cfg=S.cfg,oldV=false,his='',hisFps=0,busy=false,mid=0,again=[false,false],inGame=false;
const seat=()=>N.room?.i??0,CL=['5B','5C'],MODES={2:'Sam na sam',3:'3 na 3',4:'4 na 4',5:'5 na 5'},names=()=>seat()?[his,S.n]:[S.n,his];
const note=(id,t,bad)=>{const e=$(id);e.textContent=t;e.classList.toggle('bad',!!bad);layout()};

function draw(){if(!N.room)return;const host=!seat(),n=names(),two=N.peer&&his;
  $('rcode').textContent=N.room.c;for(const i of[0,1]){$('rp'+i).textContent=n[i]||'czekamy…';$('rp'+i).classList.toggle('off',!n[i])}
  $('rset').hidden=!host;$('rsum').hidden=host;$('rsum').textContent=two?`${MODES[cfg.n]}, ${A.moods[cfg.mood].toLowerCase()}, ${Math.floor(cfg.len/60)}:${String(cfg.len%60).padStart(2,'0')}`:'';
  $('rgo').hidden=!host;$('rgo').disabled=!two||oldV;$('rshare').hidden=!!two;
  $('rst').textContent=two&&oldV?'Macie różne wersje gry. Odświeżcie obaj stronę i wejdźcie jeszcze raz.':!two?(host?'Wyślij link albo podaj kod. Czekamy na drugą osobę.':'Łączę z gospodarzem…'):host?`${his} już tu jest.`:`Mecz zaczyna ${his}.`;
  $('rlink').textContent=two?N.direct?`Połączenie bezpośrednie${N.rtt?`, ${Math.round(N.rtt)} ms`:''}`:N.rtt?`Przez serwer, ${Math.round(N.rtt)} ms`:'Sprawdzam łącze…':'';layout()}
const url=()=>`${location.origin}/?pokoj=${N.room.c}`;
async function go(f,txt){if(busy)return;const n=nick();if(!n){note('nst','Wpisz, jak masz się nazywać w grze.',1);$('nk').focus();return}S.n=n;save();busy=true;note('nst',txt);const slow=setTimeout(()=>note('nst','Serwer się budzi, to może potrwać około minuty…'),5000);
  try{await f()}catch{busy=false;note('nst','Nie ma połączenia z serwerem. Spróbuj jeszcze raz.',1)}clearTimeout(slow)}
const create=()=>go(()=>N.create(),'Zakładam pokój…');
const join=()=>{const c=$('kod').value.toUpperCase().replace(/[^A-Z]/g,'');if(c.length!==4){note('nst','Kod ma 4 litery.',1);$('kod').focus();return}go(()=>N.join(c),'Wchodzę do pokoju…')};
const sendCfg=()=>{if(N.peer)N.sendR({k:'cfg',cfg})};
function setCfg(k,v){cfg={...cfg,[k]:v};S.cfg=cfg;save();if(k==='mood')A.mood(v);sendCfg();A.recast();draw()}
/* gospodarz pokoju wybiera, czyj komputer liczy mecz: ten płynniejszy */
function begin(){if(!N.peer||!his||oldV||seat())return;const mine=A.fps(),auth=(N.his.f||hisFps)>mine*1.3&&mine<50?1:0;mid=mid%250+1;const m={k:'start',cfg,auth,mid};N.sendR(m);launch(m)}
function launch(m){cfg=m.cfg;mid=m.mid;again=[false,false];inGame=true;A.begin({cfg,mid,auth:m.auth===seat(),me:seat(),names:names()})}
function leave(){N.leave();his='';busy=false;inGame=false;again=[false,false]}
/* druga osoba zniknęła */
function gone(){const n=his||'Rywal';his='';if(inGame&&A.alone(n)){inGame=false;leave();return}
  inGame=false;if(seat()||!N.room){leave();if(menuOpen()&&menuScreen()!=='main'){if(menuScreen()==='end')note('en-n','Druga osoba wyszła z pokoju.');else{menuShow('net',{from:'main'});note('nst','Gospodarz zamknął pokój.',1)}}}
  else{if(menuScreen()==='end')menuShow('room');draw()}}

export function onlineInit(api){A=api;
  N=makeNet({room(r){busy=false;note('nst','');cfg=S.cfg;if(!r.i)A.mood(cfg.mood);menuShow('room',{from:'net'});draw()},
    peer(){N.sendR({k:'hi',v:VER,n:S.n,fps:A.fps()});if(!seat())sendCfg();draw()},left:gone,state:draw,
    err(t){busy=false;leave();if(menuScreen()!=='net')menuShow('net',{from:'main'});note('nst',t,1)},
    fps:()=>A.fps(),diag:()=>A.diag(),u:ab=>A.u(ab),r(o){
      if(o.k==='hi'){his=String(o.n||'').slice(0,12)||'Ktoś';hisFps=+o.fps||60;oldV=o.v!==VER;A.blip(1);draw()}
      else if(o.k==='cfg'&&seat()){const c=o.cfg;if(c&&MODES[c.n]&&A.moods[c.mood]&&c.len>=30&&c.len<=600){const m=c.mood!==cfg.mood;cfg={n:c.n,mood:c.mood,len:c.len};if(m||!inGame)A.mood(cfg.mood);A.recast();draw()}}
      else if(o.k==='start'&&seat()&&o.cfg&&MODES[o.cfg.n]&&A.moods[o.cfg.mood])launch(o);
      else if(o.k==='again'){again[1]=true;rematch()}
      else A.r(o)}});
  seg('rsq',[[2,'Sam na sam'],[3,'3 na 3'],[4,'4 na 4'],[5,'5 na 5']],()=>cfg.n,v=>setCfg('n',v));
  seg('rmo',A.moods.map((m,i)=>[i,m]),()=>cfg.mood,v=>setCfg('mood',v));seg('rle',[[90,'1:30'],[150,'2:30'],[240,'4:00']],()=>cfg.len,v=>setCfg('len',v));
  $('nk').value=S.n;const on=(id,f)=>$(id).onclick=e=>{A.blip(2);f(e.currentTarget)};
  on('nnew',create);on('njoin',join);on('rgo',begin);
  on('rcopy',async e=>{let ok=false;try{if(navigator.share&&matchMedia('(pointer:coarse)').matches){await navigator.share({title:'Gała na WF-ie',url:url()});return}await navigator.clipboard.writeText(url());ok=true}catch{}
    if(!ok){const i=$('rurl');i.hidden=false;i.value=url();i.select();layout();return}e.textContent='Skopiowane';setTimeout(()=>e.textContent='Kopiuj link',1600)});
  $('nk').onkeydown=e=>{if(e.code==='Enter')($('kod').value?join:create)()};$('kod').onkeydown=e=>{if(e.code==='Enter')join()};$('kod').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4)};
  setInterval(()=>{if(menuOpen()&&menuScreen()==='room')draw()},1000);
  return{N,names,dead:gone,cfg:()=>cfg,mid:()=>mid,his:()=>his,leave,inRoom:()=>!!N.room,
    open(){menuShow('net',{from:'main',focus:S.n?$('nnew'):$('nk')});note('nst','')},
    /* wejście z linku */
    invited(){const c=(new URLSearchParams(location.search).get('pokoj')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);if(c.length!==4)return false;history.replaceState(null,'',location.pathname);menuShow('net',{from:'main',focus:S.n?$('njoin'):$('nk')});$('kod').value=c;note('nst','Zaproszenie do pokoju. Wpisz nick i kliknij „Dołącz”.');return true},
    again(){if(!N.peer)return false;again[0]=true;N.sendR({k:'again'});note('en-n',again[1]?'':`Czekamy, aż ${his} też kliknie „Rewanż”.`);rematch();return true}}}
function rematch(){if(again[0]&&again[1])begin();else if(again[1]&&menuScreen()==='end')note('en-n',`${his} chce rewanżu.`)}
