/* Menu, ustawienia i kadr sceny za menu.
   index.html podaje w menuInit(api) funkcje gry, a stąd bierze: OPT (zapamiętane ustawienia), menuShow(ekran), menuHide(), menuOpen(),
   menuPad(pad) co klatkę przy otwartym menu, menuStep(dt) (postacie wchodzące na scenę) i menuCam(tp,tt,asp,t) (kadr omijający panel). */
import {$,PI,abs,angLerp,atan2,clamp,cos,floor,hypot,max,min,sin} from './core.js';
import {phRate} from './anim.js';

/* ---------- ustawienia ---------- */
const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches,TOUCH=matchMedia('(pointer:coarse)').matches;
const OPT={lev:1,mood:0,n:4,len:150,vol:80,q:'auto',shake:!CALM,rep:true,mark:0};
const OKV={lev:[0,1,2],mood:[0,1,2],n:[3,4,5],len:[90,150,240],q:['auto','low','mid','high'],shake:[true,false],rep:[true,false],mark:[0,1,2]};
try{const o=JSON.parse(localStorage.wfOpt||'{}');if(!localStorage.wfOpt){o.lev=+(localStorage.wfLev??1);o.mood=+(localStorage.wfMood??0)}
  for(const k in OKV)if(OKV[k].includes(o[k]))OPT[k]=o[k];if(o.vol>=0&&o.vol<=100)OPT.vol=+o.vol}catch{}
const save=()=>{try{localStorage.wfOpt=JSON.stringify(OPT)}catch{}};

/* ---------- ekrany ---------- */
const menuScreen=()=>menuOpen()?cur:'';
let A,cur='main',from='main',lock=false,backTo=null;const syncs=[];
const menuOpen=()=>!$('menu').hidden;
const scr=()=>$('s-'+cur);
const rows=()=>[...scr().querySelectorAll('[data-r]')].filter(e=>e.offsetParent!==null);
const target=r=>r.matches('.seg')?r.querySelector('[aria-checked=true]'):r;
const typing=e=>e.target.matches?.('input[type=text]');
const rowOf=()=>document.activeElement?.closest?.('[data-r]');
const focus=(r,quiet)=>{if(!r)return;target(r).focus({preventScroll:true});r.scrollIntoView({block:'nearest'});if(!quiet)A.blip(0)};
function slab(e){const l=e.closest('.lst'),s=l.querySelector('.slab');if(l.sel!==e){l.sel?.classList.remove('sel');l.sel=e;e.classList.add('sel')}
  s.style.cssText=`width:${e.offsetWidth}px;height:${e.offsetHeight}px;transform:translate(${e.offsetLeft}px,${e.offsetTop}px)`;if(!CALM){s.firstChild.getAnimations().forEach(a=>a.cancel());s.firstChild.animate([{transform:'scale(.94,1.12)'},{transform:'scale(1.03,.95)',offset:.5},{transform:'none'}],{duration:320,easing:'ease-out'})}}
/* panel -> wolne miejsce na postacie, we współrzędnych ekranu -1..1 (mierzone bez trwających animacji) */
const FREE={x0:-1,x1:1,y0:-1,y1:1,tall:false};
function layout(){if(!menuOpen())return;for(const f of syncs)f();const s=scr(),w=innerWidth,h=innerHeight,tall=w/h<1.15,l=s.querySelector('.lst');if(l?.sel)slab(l.sel);
  let x=0,top=h;for(const e of s.children)if(e.id!=='ttl'||!tall){x=max(x,s.offsetLeft+e.offsetLeft+e.offsetWidth);top=min(top,s.offsetTop+e.offsetTop)}
  const head=tall&&cur==='main'?$('ttl').offsetTop+$('ttl').offsetHeight:h*.03;
  FREE.tall=tall;if(tall){FREE.x0=-.96;FREE.x1=.96;const a=min(head,h*.4),b=max(top,a+h*.2);FREE.y1=1-2*a/h;FREE.y0=1-2*b/h}
  else{FREE.x0=min(.1,2*x/w-1+.03);FREE.x1=.97;FREE.y0=-.86;FREE.y1=.86}
  $('menu').style.setProperty('--pw',x+'px');$('menu').style.setProperty('--pt',top+'px')}
function menuShow(s,o={}){if(!menuOpen())backTo=document.activeElement;from=o.from||cur;cur=s;const m=$('menu');m.hidden=false;m.dataset.s=s;m.dataset.over=A.st()==='menu'?'':A.st()==='end'?'end':'game';
  for(const e of m.querySelectorAll('.scr'))e.hidden=e.id!=='s-'+s;scr().scrollTop=0;layout();
  let i=0;if(!CALM)for(const e of scr().querySelectorAll('[data-i]'))e.animate([{opacity:0,transform:'translateX(-28px)'},{opacity:1,transform:'none'}],{duration:380,delay:i++*45,easing:'cubic-bezier(.2,.9,.3,1.15)',fill:'backwards'});
  const f=o.focus||scr().querySelector('[data-f]')||rows()[0],l=scr().querySelector('.lst');if(l)slab(f.closest('.lst')?f:l.querySelector('button'));focus(f,true);
  if(A.st()==='menu')cast()}
function menuHide(){$('menu').hidden=true;cur='main';document.activeElement?.blur?.()}
function back(){if(cur==='net'){menuShow('main',{focus:$('gn')});return}if(cur==='room'){A.net.leave();menuShow('net',{from:'main',focus:$('nnew')});return}
  if(cur==='match'||cur==='train')menuShow('main',{focus:$(cur==='match'?'go':'gt')});
  else if(cur==='set'){const f=from;menuShow(f,{focus:$(f==='pause'?'pz-set':'gs'),from:'main'})}
  else if(cur==='pause')A.resume();else if(cur==='end')quit()}
/* plastelinowa kurtyna: zakrywa ekran, pod nią zmienia się scena */
function wipe(fn,e,must){if(CALM||!e){fn();return}if(lock){if(must)setTimeout(()=>wipe(fn,e,must),100);return}lock=true;const w=$('wipe'),r=e.getBoundingClientRect(),R=hypot(innerWidth,innerHeight);
  w.hidden=false;w.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;width:${R*2.1}px;height:${R*2.1}px`;
  const a=w.animate([{transform:'translate(-50%,-50%) scale(0)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:340,easing:'cubic-bezier(.5,0,.8,.6)',fill:'forwards'});
  setTimeout(()=>{fn();w.style.left='50%';w.style.top='50%';setTimeout(()=>{a.cancel();lock=false;w.animate([{transform:'translate(-50%,-50%) scale(1)'},{transform:'translate(-50%,-50%) scale(0)'}],{duration:420,easing:'cubic-bezier(.3,.5,.3,1)'});setTimeout(()=>{if(!lock)w.hidden=true},410)},90)},350)}
const play=(m,e)=>wipe(()=>{menuHide();A.start(m)},e);
const quit=e=>wipe(()=>{cur='main';A.quit()},e);

/* ---------- kontrolki ---------- */
function seg(id,items,key,set){const el=$(id);el.classList.add('seg');el.setAttribute('role','radiogroup');el.dataset.r='';el.style.setProperty('--n',items.length);
  const th=document.createElement('i');th.className='clay thumb';el.append(th);
  const bs=items.map(([v,t,i])=>{const b=document.createElement('button');b.type='button';b.innerHTML=t;if(i)b.id=i;b.setAttribute('role','radio');b.onclick=()=>{if(get()!==v)A.blip(1);set(v);all();b.focus({preventScroll:true})};el.append(b);return b});
  const get=typeof key==='function'?key:()=>OPT[key];
  const sync=()=>{const v=get();let on=max(0,items.findIndex(i=>i[0]===v));bs.forEach((b,i)=>{b.setAttribute('aria-checked',i===on);b.tabIndex=i===on?0:-1});const b=bs[on];th.style.cssText=`width:${b.offsetWidth}px;height:${b.offsetHeight}px;transform:translate(${b.offsetLeft}px,${b.offsetTop}px)`};
  syncs.push(sync);el.nudge=d=>{const i=bs.findIndex(b=>b.tabIndex===0),n=clamp(i+d,0,bs.length-1);if(n!==i)bs[n].click()}}
const all=()=>syncs.forEach(f=>f());
function toggle(id,key,set){const e=$(id);e.dataset.r='';e.setAttribute('role','switch');const f=()=>e.setAttribute('aria-checked',!!OPT[key]);const go=v=>{if(v===OPT[key])return;OPT[key]=v;save();f();A.blip(1);set?.()};e.onclick=()=>go(!OPT[key]);e.nudge=d=>go(d>0);syncs.push(f)}
/* sterowanie: jedna lista, trzy urządzenia */
const KEYS={kb:[['Bieg','WASD lub strzałki'],['Sprint','Shift'],['Strzał','Spacja, przytrzymaj po więcej siły'],['Wślizg','Spacja bez piłki'],['Podanie','E'],['Zmiana gracza','E bez piłki'],['Zwód','Q w lewo, R w prawo'],['Ruletka','F'],['Tęcza nad głową','C'],['Wznowienie bramkarza','E ręką, Spacja wykop'],['Nowa piłka (trening)','T'],['Pauza','Esc lub P']],
 pad:[['Bieg','Lewa gałka'],['Sprint','RB lub RT'],['Strzał','X lub B, przytrzymaj'],['Wślizg','X lub B bez piłki'],['Podanie','A'],['Zmiana gracza','A bez piłki'],['Zwód','Y i kierunek albo prawa gałka'],['Ruletka','LB'],['Tęcza nad głową','LT'],['Wznowienie bramkarza','A ręką, X wykop'],['Nowa piłka (trening)','Select'],['Pauza','Start']],
 touch:[['Bieg','Lewy kciuk na kółku'],['Sprint','Kółko do oporu'],['Strzał','Strzał, przytrzymaj'],['Wślizg','Strzał bez piłki'],['Podanie','Podaj'],['Zmiana gracza','Podaj bez piłki'],['Zwód','Przeciągnij po „Zwód” w bok'],['Ruletka','Przeciągnij po „Zwód” w dół'],['Tęcza nad głową','Przeciągnij po „Zwód” w górę'],['Wznowienie bramkarza','Podaj ręką, Strzał wykop'],['Nowa piłka (trening)','Przycisk „Nowa piłka”'],['Pauza','Przycisk w rogu']]};
let tab='game',dev=TOUCH?'touch':'kb';
function drawKeys(){$('keys').innerHTML=KEYS[dev].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}

function menuInit(api){A=api;const lv=A.levels,md=A.moods;
  // litery tytułu, każda ulepiona osobno
  $('ttl').innerHTML=['Gała','na WF-ie'].map(l=>`<span aria-hidden="true">${[...l].map(c=>c===' '?'<i class="sp"></i>':`<i>${c}</i>`).join('')}</span>`).join('');
  if(!CALM)[...$('ttl').querySelectorAll('i')].forEach((e,i)=>e.animate([{transform:'translateY(-60vh) rotate(-20deg)'},{transform:'translateY(0) scale(1.18,.72)',offset:.62},{transform:'translateY(-7%) scale(.95,1.07)',offset:.8},{transform:'none'}],{duration:720,delay:120+i*50,easing:'ease-in',fill:'backwards'}));
  const setLev=v=>{OPT.lev=v;save();A.lev(v)},setMood=v=>{OPT.mood=v;save();A.mood(v)};
  seg('sqn',[3,4,5].map(n=>[n,`${n} na ${n}`,'n'+n]),'n',v=>{OPT.n=v;save();squadTxt();cast()});
  seg('lev',lv.map((l,i)=>[i,l,'l'+i]),'lev',setLev);seg('por',md.map((l,i)=>[i,l,'m'+i]),'mood',setMood);
  seg('len',[[90,'1:30'],[150,'2:30'],[240,'4:00']],'len',v=>{OPT.len=v;save()});
  seg('tlev',lv.map((l,i)=>[i,l]),'lev',setLev);seg('tpor',md.map((l,i)=>[i,l]),'mood',setMood);
  seg('tabs',[['game','Gra'],['keys','Sterowanie']],()=>tab,v=>{tab=v;$('t-game').hidden=v!=='game';$('t-keys').hidden=v!=='keys';layout()});
  seg('dev',[['kb','Klawiatura'],['pad','Pad'],['touch','Dotyk']],()=>dev,v=>{dev=v;drawKeys()});drawKeys();
  seg('qual',[['auto','Auto'],['low','Niska'],['mid','Średnia'],['high','Wysoka']],'q',v=>{OPT.q=v;save();A.quality();$('qnt').hidden=!(A.lowpc&&v!=='low'&&v!=='auto')});
  seg('ind',[[0,'Strzałka i krąg'],[1,'Sam krąg'],[2,'Brak']],'mark',v=>{OPT.mark=v;save()});
  toggle('o-sh','shake');toggle('o-rep','rep');
  const vs=()=>{const r=$('vol');r.value=OPT.vol;r.style.setProperty('--v',OPT.vol/100);$('volv').textContent=OPT.vol?OPT.vol+'%':'wycisz.'};syncs.push(vs);
  $('vol').oninput=e=>{OPT.vol=+e.target.value;save();vs();A.vol()};$('vol').onchange=()=>A.blip(1);$('vol').nudge=d=>{OPT.vol=clamp(OPT.vol+d*5,0,100);save();vs();A.vol();A.blip(1)};
  // pełny ekran tylko tam, gdzie przeglądarka w ogóle pozwala
  const fs=$('o-fs');if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){fs.hidden=false;const f=()=>fs.setAttribute('aria-checked',!!document.fullscreenElement);document.addEventListener('fullscreenchange',f);
    fs.onclick=()=>{const no=()=>{$('fsn').textContent='Przeglądarka tu na to nie pozwala'};try{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())?.catch?.(no)}catch{no()}}}
  const on=(id,f)=>$(id).onclick=e=>{A.blip(2);f(e.currentTarget)};
  on('go',()=>menuShow('match'));on('gt',()=>menuShow('train'));on('gs',()=>menuShow('set',{from:'main'}));
  on('play',e=>play('match',e));on('tplay',e=>play('training',e));
  on('pz-go',()=>A.resume());on('pz-re',e=>wipe(()=>{menuHide();A.start(A.mode())},e));on('pz-set',()=>menuShow('set',{from:'pause'}));on('pz-out',quit);
  on('en-re',e=>{if(!A.net?.again())play('match',e)});on('en-out',quit);
  for(const b of document.querySelectorAll('#menu .back'))b.onclick=()=>{A.blip(2);back()};
  // mysz: najechanie przesuwa plastelinową płytkę i fokus
  for(const l of document.querySelectorAll('.lst'))for(const b of l.querySelectorAll('button')){b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!lock&&document.activeElement!==b)b.focus({preventScroll:true})});b.addEventListener('focus',()=>{if(l.sel!==b){slab(b);A.blip(0)}})}
  $('menu').addEventListener('pointerdown',()=>{A.audio();$('menu').dataset.in='ptr'});
  addEventListener('keydown',onKey,true);addEventListener('resize',()=>layout());document.fonts?.ready.then(()=>layout());squadTxt()}
function squadTxt(){for(const t of[0,1]){const l=A.ALL.filter(p=>p.team===t).slice(0,OPT.n).map(p=>p.name);$('sq'+t).textContent=l.slice(1).join(', ')+', w bramce '+l[0]}}

/* ---------- klawiatura i pad ---------- */
function nav(dx,dy){const r=rows(),e=rowOf(),i=r.indexOf(e);$('menu').dataset.in='key';if(dy)focus(r[i<0?0:(i+dy+r.length)%r.length]);else if(e?.nudge)e.nudge(dx)}
const DIR={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]};
/* klawisz wciśnięty jeszcze w menu nie może po jego zamknięciu wpaść do gry jako powtórzenie */
const held=new Set;addEventListener('keyup',e=>held.delete(e.code),true);
function onKey(e){if(!menuOpen()){if(e.repeat&&held.has(e.code)){e.preventDefault();e.stopImmediatePropagation()}else if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)A.newBall();return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;if(typing(e)&&!['ArrowUp','ArrowDown','Escape'].includes(e.code)){A.audio();$('menu').dataset.in='key';if(e.code==='Enter')held.add(e.code);return}held.add(e.code);e.stopImmediatePropagation();if(lock){e.preventDefault();return}A.audio();$('menu').dataset.in='key';
  const d=DIR[e.code];if(d){e.preventDefault();nav(...d)}
  else if(e.repeat&&(e.code==='Enter'||e.code==='Space'))e.preventDefault();
  else if((e.code==='Escape'||e.code==='Backspace')&&!e.repeat){e.preventDefault();if(cur!=='main')A.blip(2);if(cur!=='end')back()}
  else if(e.code==='KeyP'&&cur==='pause'&&!e.repeat)A.resume()}
let pd='',pt=0,pb=true;
function menuPad(g,t){const b=i=>g.buttons[i]?.pressed,x=g.axes[0]||0,y=g.axes[1]||0,d=b(12)||y<-.55?'u':b(13)||y>.55?'d':b(14)||x<-.55?'l':b(15)||x>.55?'r':'';
  let go=false;if(d!==pd){pd=d;pt=t+.38;go=!!d}else if(d&&t>pt){pt=t+.13;go=true}
  if(go&&!lock)nav(d==='l'?-1:d==='r'?1:0,d==='u'?-1:d==='d'?1:0);
  const any=b(0)||b(1)||b(9);if(any&&!pb&&!lock){$('menu').dataset.in='key';if(b(9)&&cur==='pause')A.resume();else if(b(1)){if(cur!=='end')back()}else document.activeElement?.closest?.('#menu')?document.activeElement.click():focus(rows()[0])}pb=any}
const padSync=()=>{pb=true;pd=''};

/* ---------- postacie za menu ----------
   Każdy ma swoje miejsce na danym ekranie i sam na nie biegnie; reszta czeka poza kadrem. [x,z,poza,kąt,nastrój] */
const POS={main:{1:[-.62,.8,'wave',.06,1],2:[.45,.4,'',-.1,1],0:[1.5,.1,'ready',-.2,0],3:[.45,-2.6,'cheer',.1,1],6:[3.6,-2.7,'cheer',-.2,1],7:[2.05,-3,'',-.1,0],mr:[5.6,-5]},
 match:{1:[-.62,.7,'hips',.55,0],2:[-1.48,.3,'',.5,1],0:[-2.36,-.1,'ready',.4,0],3:[-1.06,-.95,'cheer',.4,1],4:[-1.95,-1.2,'wave',.35,1],6:[.62,.7,'hips',-.55,0],7:[1.48,.3,'',-.5,0],5:[2.36,-.1,'ready',-.4,0],8:[1.06,-.95,'',-.4,0],9:[1.95,-1.2,'cheer',-.35,1],mr:[0,-3.2]},
 train:{1:[9.9,1.3,'hips',-2,1],5:[11.2,-.55,'ready',-PI/2,0]}};
/* w wysokim oknie kamera stoi na wprost, więc drugi rząd ma inne luki do wypełnienia */
const BACK=[[.45,2.05,3.3,5.6],[-.45,1.22,2.7,-1.7]];
/* kadry: środek, obrót kamery, szerokość i wysokość grupy, wysokość środka, kąt widzenia */
const VIEW={main:{c:[.42,.4],a:0,W:3.3,H:1.95,y:.86,f:32},match:{c:[0,.1],a:0,W:5.9,H:2,y:.84,f:32},train:{c:[10.4,.2],a:-PI/2,W:4.2,H:2.5,y:1.12,f:34},end:{c:[2,1.6],a:0,W:5,H:2.1,y:.9,f:30}};
let act='main',ball=[.02,1.35];
function cast(){const s=cur==='room'?'match':cur==='match'||cur==='train'?cur:cur==='set'?act:'main',nn=cur==='room'?A.net.cfg().n:OPT.n,ch=s!==act;act=s;backRow();const big=s==='train';ball=s==='train'?[9.1,.65]:s==='match'?[0,1]:[.02,1.4];
  A.empty(big);A.ALL.forEach((p,i)=>{const on=POS[s][i]&&(s!=='match'||p.no<nn),v=p.rig.root.visible;
    if(on){const t=POS[s][i];if(!v||ch&&hypot(p.x-t[0],p.z-t[1])>4){const q=s==='train'?[t[0]-2.2,t[1]+(i===1?1.6:0)]:[t[0]+(p.team?5:-5)*(v?.4:1),t[1]-1.2];p.x=q[0];p.z=q[1];p.sp=2}p.go=t;p.rig.root.visible=true}
    else{p.go=null;if(big||ch&&s==='main')p.rig.root.visible=v&&!big}});
  A.bl(ball[0],ball[1])}
/* pierwsze ustawienie: wszyscy od razu na miejscach */
const backRow=()=>{const b=BACK[FREE.tall?1:0],M=POS.main;M[3][0]=b[0];M[7][0]=b[1];M[6][0]=b[2];M.mr[0]=b[3]};
function menuPlace(){FREE.tall=innerWidth/innerHeight<1.15;backRow();act=cur==='match'||cur==='train'?cur:'main';A.ALL.forEach((p,i)=>{const t=POS[act][i];p.go=t||null;p.rig.root.visible=!!t;p.sp=p.lean=p.acc=p.jk=p.vx=p.vz=0;p.at=0;if(t){[p.x,p.z,p.act,p.ang,p.mood]=t}else{p.x=p.team?7:-7;p.z=-1;p.act=''}});const m=POS.main.mr;A.mr.x=m[0];A.mr.z=m[1];A.mr.act='hips';A.mr.ang=.1;A.empty(act==='train');A.bl(ball[0],ball[1])}
function walk(p,x,z,a,ac,v,dt){const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz);p.at+=dt;if(d>.04){const s=min(v,.35+d*3.2);p.sp+=(s-p.sp)*min(1,dt*10);const k=min(d,p.sp*dt)/d;p.x+=dx*k;p.z+=dz*k;if(d>.35){p.ang=angLerp(p.ang,atan2(dx,dz),1-Math.exp(-dt*9));if(p.act)p.act=''}else p.ang=angLerp(p.ang,a,1-Math.exp(-dt*8))}
  else{p.sp*=Math.exp(-dt*14);if(p.sp<.02)p.sp=0;p.ang=angLerp(p.ang,a,1-Math.exp(-dt*7));if(p.act!==ac){p.act=ac;p.at=0}}
  p.ph+=phRate(p.sp,p.rig.size,p.act)*dt}
function menuStep(dt){A.ALL.forEach(p=>{if(p.go){walk(p,p.go[0],p.go[1],p.go[3],p.go[2],4.8,dt);p.mood=p.go[4]}
    else if(p.rig.root.visible){const s=p.team?1:-1;walk(p,s*7.5,-1.6,0,'',5,dt);p.mood=0;if(abs(p.x)>7.2)p.rig.root.visible=false}});
  const m=POS[act].mr;if(m)walk(A.mr,m[0],m[1],.05,'hips',1.6,dt)}
/* kadr: grupa ma się zmieścić w wolnej części ekranu */
function menuCam(tp,tt,asp,t){const end=A.st()==='end',V=end?VIEW.end:VIEW[act];if(end){const n=A.n(),w=(n-1)*(n>4?1:1.2);V.c[0]=.15+w/2;V.W=w+1.7}
  const F=FREE,h=Math.tan(V.f*PI/360),rw=(F.x1-F.x0)/2,rh=(F.y1-F.y0)/2,d=clamp(max(V.W/2/(rw*h*asp),V.H/2/(rh*h)),3.4,19),cx=(F.x0+F.x1)/2,cy=(F.y0+F.y1)/2,o=-cx*d*h*asp+sin(t*.22)*.3,s=sin(V.a),c=cos(V.a);
  const ty=V.y-cy*d*h;tt.set(V.c[0]+c*o,ty,V.c[1]-s*o);tp.set(tt.x+s*d,max(1.3,V.y+d*.075)+sin(t*.17)*.06,tt.z+c*d);menuCam.fo=d-.55;return V.f}

/* ---------- koniec meczu ---------- */
function menuEnd(r){const w=r.score[r.me]>r.score[1-r.me];$('en-n').textContent='';$('en-5b').textContent=r.names[0];$('en-5c').textContent=r.names[1];$('en-t').textContent=w?'Wygrana!':'Przegrana';$('en-p').textContent='Dzwonek! Piłkę do kantorka odnosi '+(r.score[0]>r.score[1]?'5C.':'5B.');$('en-a').textContent=r.score[0];$('en-b').textContent=r.score[1];
  const s=r.pos[0]+r.pos[1],p=s?Math.round(r.pos[0]/s*100):50,row=(n,a,b)=>`<tr><td>${a}</td><th scope="row">${n}</th><td>${b}</td></tr>`;
  const who=t=>{const c=new Map;for(const g of r.goals)if(g.t===t){const n=g.n+(g.own?' (sam.)':'');c.set(n,(c.get(n)||0)+1)}return[...c].map(([n,k])=>k>1?`${n} ${k}`:n).join('<br>')||'brak'};
  $('en-s').innerHTML=row('Strzały',max(r.sh[0],r.score[0]),max(r.sh[1],r.score[1]))+row('Przy piłce',p+'%',100-p+'%')+row('Gole',who(0),who(1));menuShow('end')}

export {OPT,TOUCH,seg,layout,cast,wipe,menuScreen,menuInit,menuShow,menuHide,menuOpen,menuPad,padSync,menuStep,menuPlace,menuCam,menuEnd};
