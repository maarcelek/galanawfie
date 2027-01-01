/* Płynność na każdym komputerze: rozpoznanie karty, dobór jakości w locie, pomiar czasu karty, przygotowanie shaderów, wniosek z diagnozy.
   Tuner nie dotyka przeglądarki (sam rachunek), więc można go sprawdzać w Node: tune.mjs. */
const {min,max,round,sqrt}=Math;

/* ---------- karta graficzna ----------
   lv: jakość na start 0-3, soft: rysuje procesor, ig: karta zintegrowana, ~: przeglądarka podaje tylko grupę kart.
   Firefox skraca nazwy do kilku worków („GeForce GTX 980, or similar” to każda karta od GTX 900 do RTX), więc tam startujemy śmiało, a resztę robi Tuner. */
export function gpuInfo(name){
  const n=String(name||'').toLowerCase().replace(/\((r|tm)\)/g,'').replace(/\s+/g,' '),has=r=>r.test(n),o=(lv,x={})=>({lv,soft:false,ig:false,...x});
  if(has(/swiftshader|llvmpipe|softpipe|basic render|software|gdi generic|svga3d|virtualbox|parallels/))return o(0,{soft:true});
  if(has(/or similar/)){if(has(/gtx 980|r9 200|arc/))return o(3);if(has(/apple/))return o(2,{ig:true});return o(0,{ig:has(/intel|hd 3200|adreno|mali|powervr/)})}
  if(has(/apple/))return o(2,{ig:true});
  if(has(/adreno x\d/))return o(1,{ig:true});
  if(has(/adreno|mali|powervr|xclipse|videocore|immortalis/))return o(0,{ig:true});
  if(has(/intel/)||has(/\b(uhd|iris|hd) graphics/)){if(has(/arc a\d{3}m?\b|arc b\d{3}\b/))return o(3);return has(/\barc\b/)?o(1,{ig:true}):o(0,{ig:true})}
  if(has(/nvidia|geforce|quadro|\bnvs\b/)){
    if(has(/rtx|titan/))return o(3);
    if(has(/\bmx ?\d{3}|geforce gt |geforce \d{3}m|nvs|geforce 8\d{3}|geforce 9\d{3} /))return o(0);
    const g=n.match(/gtx (\d{3,4})( ?m\b)?/);if(g){const k=+g[1];return k>=1000?o(3):k>=960&&!g[2]?o(2):k>=950||k>=770&&k<800?o(1):o(0)}
    if(has(/quadro (p[1-6]\d{3}|m[4-6]000|t\d)|\bt\d{3,4}\b/))return o(1);if(has(/quadro/))return o(0);return o(3)}
  if(has(/radeon|\bamd\b|\bati\b|firepro/)){
    if(has(/vega (\d|1[01])\b|vega \d+ (mobile|graphics)/)||has(/radeon graphics|\b(610m|r[2-7] graphics|vega graphics)/))return o(0,{ig:true}); // Ryzen bez osobnej karty
    if(has(/radeon [678]\d0m\b/))return o(1,{ig:true});
    if(has(/rx vega|vega (56|64|frontier)|r9 /))return o(2);
    if(has(/radeon hd|radeon r[57] |radeon (5[2-5]0|6[1-3]0)\b|firepro/))return o(0);return o(3)}
  return o(!n||/^(webkit|mozilla)/.test(n)?2:3)}

/* ---------- rozdzielczość i szczeble jakości ---------- */
const CAP=[1.1e6,1.3e6,2.2e6,3.8e6],PR=[.9,.85,1,1.5];
export const pixelRatio=(q,rs,w,h,dpr)=>min(dpr,PR[q],sqrt(CAP[q]/(w*h)))*rs;
/* względny koszt karty: piksele + geometria (z cost.py), i względny koszt procesora (cpu.py) */
const cost=(q,px)=>{const m=px/1e6;return q>1?2.65*m+.65:q?1.45*m+.6:.2*m+.1},CPU=[.4,.6,1,1];
const SPEC={auto:[[3,1],[3,.84],[3,.7],[3,.58],[1,1],[1,.8],[0,1],[0,.84],[0,.7],[0,.55]],high:[[3,1],[3,.84],[3,.7],[3,.58],[3,.48]],mid:[[2,1],[2,.84],[2,.7],[2,.58],[2,.48]],low:[[0,1],[0,.84],[0,.7],[0,.55]]};
export function rungs(mode,w,h,dpr){const out=[];for(const[q,rs]of SPEC[mode]){const pr=pixelRatio(q,rs,w,h,dpr),px=pr*pr*w*h,c=cost(q,px),l=out[out.length-1];
    if(l&&(c>l.c*.92||rs<1&&px<(q>1?mode==='auto'?9e5:4.5e5:q?4.5e5:2.2e5)))continue;out.push({q,rs,px,c})}return out}
export const startRung=(list,lv)=>{const i=lv>2?0:list.findIndex(r=>lv>1?r.q>1&&r.px<=2.3e6||r.q<2:lv?r.q<2:r.q<1);return i<0?list.length-1:i};

/* ---------- Tuner ----------
   Budżet to odświeżanie monitora, a nie stały próg. Gdy karta nie wyrabia: najpierw równy podział odświeżania (144 -> 72 kl./s),
   potem mniej pikseli, na końcu prostszy obraz. O winie karty decyduje zmierzony czas, a bez pomiaru: próba, która musi pomóc,
   inaczej wracamy do poprzedniego obrazu. W górę tylko przy dużym zapasie i nie w to samo miejsce, które już raz nie wyszło. */
const MINFPS=58,med=a=>{if(!a.length)return 0;const s=Float64Array.from(a).sort();return s[s.length>>1]};
export class Tuner{
  constructor({list,start=0,top=0,hz=60,set=()=>{},save=()=>{}}){Object.assign(this,{hz,set,save,d:1});this.load(list,start,top)}
  load(list,start=0,top=0){this.list=list;this.i=min(start,list.length-1);this.top=top;this.d=1;this.ban=list.map(()=>0);this.tries=list.map(()=>0);this.dban=0;this.t=0;this.why='';this.clear(700);this.emit()}
  emit(){const r=this.list[this.i];this.set(r.q,r.rs,this.d)}
  clear(cool=350){this.iv=[];this.cp=[];this.gp=[];this.sum=0;this.cool=cool;this.ok=0;this.bad=0;this.lq=0;this.tr=null}
  get T(){return 1000*this.d/this.hz}
  get maxD(){return max(1,Math.floor(this.hz/MINFPS))}
  /* odstępy między wywołaniami rAF (także pominiętymi): najszybsze pokazują odświeżanie monitora */
  tickRaw(dt){const r=this.raw??=[];r.push(dt);if(r.length>=40){const s=Float64Array.from(r).sort(),q=s[8];r.length=0;if(q>2&&q<.85*1000/this.hz)this.hz=snap(1000/q)}}
  move(i,d,why,sure,m,late){const from=[this.i,this.d];this.i=i;this.d=d;this.why=why;this.clear();this.tr={from,m,late,sure,t:this.t,up:i<from[0]||d<from[1]};this.emit()}
  /* iv: odstęp od poprzedniej narysowanej klatki, cpu i gpu w ms (gpu null = brak pomiaru), play: trwa akcja */
  feed(iv,cpu,gpu,play){this.t+=iv;if(this.cool>0){this.cool-=min(iv,400);return}
    this.iv.push(iv);this.cp.push(cpu);if(gpu!=null)this.gp.push(gpu);this.sum+=iv;
    const k=this.iv.length;if(this.sum<400||k<8&&this.sum<900||k<3&&(k<2||this.sum<1300))return;
    this.judge(play)}
  judge(play){const{iv,T,hz}=this,n=iv.length,s=Float64Array.from(iv).sort(),m=s[n>>1],p80=s[Math.floor(n*.8)],late=iv.filter(x=>x>T*1.4).length/n,dur=this.sum,
      known=this.gp.length>=n*.4,g=known?med(this.gp):0,c=med(this.cp);this.iv=[];this.cp=[];this.gp=[];this.sum=0;this.g=known?g:null;this.c=c;
    const L=known?max(g,c):late>.12?max(m,c):c,sure=c>.65*T||known&&g>.65*T,tr=this.tr;this.lq=this.lq*.65+late*.35; // lq: drobne, ale stałe gubienie klatek
    if(late>.12||this.lq>.04&&(sure||!known&&late>.04)){this.ok=0;
      if(tr?.up&&this.t-tr.t<8e3){const j=tr.from,i0=this.i;if(j[0]!==i0)this.ban[i0]=++this.tries[i0]>1?1/0:this.t+6e4;else this.dban=this.t+6e4;this.move(j[0],j[1],'powrót',true);return}
      if(tr&&!tr.sure&&!tr.up){this.tr=null;if(m>tr.m*.9&&late>tr.late*.75){ // obniżenie nic nie dało: to nie karta. Wracamy; równe odstępy oznaczają odgórny limit klatek
          const cap=p80<m*1.2;[this.i,this.d]=tr.from;this.why='bez wpływu';if(cap){this.hz=snap(1000*this.d/m);this.d=1}this.clear();this.still=this.t+2e4;this.emit();return}}
      if(this.t<(this.still||0))return;
      if(++this.bad<2&&late<.3)return;
      if(known&&!sure&&p80<m*1.2&&m>T*1.4){this.hz=snap(1000/m);this.d=1;this.why='limit klatek';this.clear();this.emit();return} // karta i procesor odpoczywają, a odstępy równe: monitor albo oszczędzanie energii
      const md=this.maxD;for(let d=this.d+1;d<=md;d++)if(L<=(known?.85:1.1)*1000*d/hz){this.move(this.i,d,'co '+d+'. odświeżenie',sure,m,late);return}
      const D=max(this.d,md),need=.8*1000*D/hz/max(L,1),r=this.list[this.i],cb=c>g*1.1&&c>.65*T;let k=this.i+1;const last=this.list.length-1;
      if(this.i<last){while(k<last&&!(cb?CPU[this.list[k].q]<=max(need,.6)*CPU[r.q]&&CPU[this.list[k].q]<CPU[r.q]:this.list[k].c<=need*r.c))k++;this.move(k,D,cb?'procesor':'karta',sure,m,late);return}
      if(!this.saved){this.saved=true;this.save(r)} // niżej już się nie da, następnym razem zaczynamy stąd
      const e=Math.floor(hz/29);if(this.d<e&&m>1000*this.d/hz*1.2){this.move(this.i,min(e,max(this.d+1,Math.ceil(m*hz/1000-.2))),'równe tempo',true,m,late)}
      return}
    this.bad=0;this.ok+=dur;if(tr&&this.t-tr.t>8e3)this.tr=null;
    if(this.ok>1e4&&!this.saved){this.saved=true;this.save(this.list[this.i])}
    if(this.d>1&&this.ok>4e3&&this.t>this.dban&&(known?L<.7*1000*(this.d-1)/hz:this.ok>12e3&&!play&&!this.dt)){if(!known)this.dt=1;this.move(this.i,this.d-1,'zapas',true,m,late);return}
    const u=this.i-1;if(u<this.top||this.t<this.ban[u]||this.d>this.maxD)return;const a=this.list[this.i],b=this.list[u];
    if(play&&(a.q!==b.q||!known))return;if(known?this.ok>5e3&&g*b.c/a.c<.62*T&&c*CPU[b.q]/CPU[a.q]<.62*T:this.ok>12e3&&!this.tries[u]){this.saved=false;if(!known)this.tries[u]++;this.move(u,this.d,'zapas',true,m,late)}}
}
const snap=h=>{let b=h;for(const x of[30,50,60,72,75,90,100,120,144,165,180,200,240,280,360])if(Math.abs(h-x)<x*.045)b=x;return b};
/* odświeżanie monitora z pustych klatek na ekranie wczytywania */
export const probeHz=(n=14)=>new Promise(ok=>{const d=[];let l=0,t0=performance.now();setTimeout(()=>ok(0),1500);const f=t=>{if(l)d.push(t-l);l=t;if(d.length<n)requestAnimationFrame(f);else ok(snap(1000/d.sort((a,b)=>a-b)[n>>1]))};requestAnimationFrame(f)});

/* ---------- czas karty graficznej na klatkę (gdy przeglądarka go udostępnia) ---------- */
export function gpuTimer(R){const gl=R.getContext(),X=gl.getExtension('EXT_disjoint_timer_query_webgl2'),free=[],wait=[];let cur=null,n=0;
  return{on:!!X,begin(){if(!X||cur||wait.length>5)return;cur=free.pop()||gl.createQuery();gl.beginQuery(X.TIME_ELAPSED_EXT,cur)},end(){if(!cur)return;gl.endQuery(X.TIME_ELAPSED_EXT);wait.push(cur);cur=null},
    /* ostatni gotowy wynik w ms albo null */
    read(){let v=null;while(wait.length&&gl.getQueryParameter(wait[0],gl.QUERY_RESULT_AVAILABLE)){const q=wait.shift();if(!gl.getParameter(X.GPU_DISJOINT_EXT)){v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;n++}free.push(q)}return v>0?v:null},get n(){return n}}}

/* ---------- materiały ----------
   Three.js przy każdym przejściu tego samego materiału między siatką zwykłą, z kośćmi, z mimiką i powielaną liczy od nowa ustawienia programu
   (kilkadziesiąt razy na klatkę). Osobna kopia dla każdego rodzaju siatki daje ten sam obraz i te same programy bez tej pracy. */
export function splitMaterials(T,S){const by=new Map(),depth={};let n=0;
  S.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const g=o.geometry,a=g.attributes,k=[!!o.isSkinnedMesh,!!o.isInstancedMesh,!!o.instanceColor,g.morphAttributes.position?.length|0,a.color?.itemSize|0,!!a.uv].join();
    const m=o.material;let e=by.get(m);if(!e)by.set(m,e=new Map([[k,m]]));let c=e.get(k);
    if(!c){c=m.clone();if(m.defines)c.defines={...m.defines};c.userData=m.userData;c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;e.set(k,c);n++}o.material=c;
    if(o.castShadow&&(o.isSkinnedMesh||o.isInstancedMesh||g.morphAttributes.position)&&!o.customDepthMaterial)o.customDepthMaterial=depth[k]??=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})});return n}

/* ---------- wniosek z diagnozy: [waga, jedno zdanie] ---------- */
export function verdict(d,who){const u=who?`u gracza ${who}`:'na tym komputerze',say=(w,t)=>[w,'Wniosek: '+t];if(!d||d.kl==null)return say(1,`za mało danych ${u}, zagraj kilkanaście sekund.`);
  const T=1000/min(60,d.hz||60),slow=d.kl<1000/T*.88;
  if(d.soft)return say(9,`wąskie gardło ${u}: przeglądarka nie używa karty graficznej (włącz akcelerację sprzętową).`);
  if(slow){if(d.gpu!=null&&d.gpu>.75*T&&d.gpu>=d.cpu)return say(8,`wąskie gardło ${u}: karta graficzna${d.ig?' zintegrowana (jeśli jest druga, wybierz ją dla przeglądarki w ustawieniach grafiki systemu)':''}.`);
    if(d.cpu>.7*T)return say(8,`wąskie gardło ${u}: procesor.`);
    if(d.kl>27&&d.kl<32&&d.dl<60)return say(6,`${u} coś ogranicza obraz do 30 kl./s (oszczędzanie energii albo monitor).`);
    if(d.gpu!=null)return say(7,`${u} gra ma zapas, a mimo to gubi klatki, więc przeszkadza coś innego (nagrywanie, inny program, ustawienia przeglądarki).`);
    return say(7,`wąskie gardło ${u}: najpewniej karta graficzna.`)}
  if(d.komp>0&&d.dl>150)return say(6,`zacięcia ${u} od przygotowywania grafiki w trakcie meczu.`);
  if(d.pingMax>250||d.ping>140)return say(5,`obraz ${u} jest płynny, opóźnia łącze.`);
  if(d.zac>=3)return say(4,`${u} średnia płynność jest dobra, ale zdarzają się krótkie zacięcia.`);
  if(d.hz<45)return say(2,`${u} monitor albo oszczędzanie energii ogranicza obraz do ${d.hz} kl./s.`);
  return say(0,`${u} wszystko działa płynnie.`)}
