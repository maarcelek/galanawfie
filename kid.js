import {LOWPC,coarse,T,mergeGeometries,mergeVertices,nextSeed,$,B,FL,M,PI,R,REFL,S,W,abs,angLerp,at,atan2,ball,between,box,cam,clamp,clayMat,clayT,clayTexture,cos,floor,hypot,lerp,lump,max,mesh,min,pick,pill,random,rnd,sin,tube} from './core.js';
/* ================= LUDZIKI ================= */
const digit={1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abfgcd'},SG={a:[-1,2,1,2],b:[1,2,1,0],c:[1,0,1,-2],d:[-1,-2,1,-2],e:[-1,0,-1,-2],f:[-1,2,-1,0],g:[-1,0,1,0]};
/* ---- rzeźbienie: pole odległości (SDF) zamieniane na gładką siatkę metodą surface nets ---- */
const Smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25},Smax=(a,b,k)=>-Smin(-a,-b,k),sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const Ell=(x,y,z,a,b,c)=>{const p=x/a,q=y/b,r=z/c,k0=hypot(p,q,r),k1=hypot(p/a,q/b,r/c);return k1<1e-6?-min(a,b,c):k0*(k0-1)/k1};
const Cone=(x,y,z,ax,ay,az,bx,by,bz,r1,r2)=>{const dx=bx-ax,dy=by-ay,dz=bz-az,px=x-ax,py=y-ay,pz=z-az,t=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz),0,1);return hypot(px-dx*t,py-dy*t,pz-dz*t)-r1-(r2-r1)*t};
function sculpt(f,lo,hi,h,color,weight){
  const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h/4)*4+1),[nx,ny,nz]=n,V=new Float32Array(nx*ny*nz).fill(9),id=(i,j,k)=>i+nx*(j+ny*k);
  const act=[];for(let k=0;k<nz-1;k+=4)for(let j=0;j<ny-1;j+=4)for(let i=0;i<nx-1;i+=4)if(abs(f(lo[0]+(i+2)*h,lo[1]+(j+2)*h,lo[2]+(k+2)*h))<h*6.5)act.push([i,j,k]);
  for(const[i,j,k]of act)for(let c=0;c<5;c++)for(let b=0;b<5;b++)for(let a=0;a<5;a++){const q=id(i+a,j+b,k+c);if(V[q]===9)V[q]=f(lo[0]+(i+a)*h,lo[1]+(j+b)*h,lo[2]+(k+c)*h)}
  const vi=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[];
  for(const[bi,bj,bk]of act)for(let k=bk;k<bk+4;k++)for(let j=bj;j<bj+4;j++)for(let i=bi;i<bi+4;i++){let m=0;const v=[];for(let c=0;c<8;c++){const q=V[id(i+(c&1),j+(c>>1&1),k+(c>>2))];v.push(q);if(q<0)m|=1<<c}if(!m||m===255)continue;
    let x=0,y=0,z=0,w=0;for(let c=0;c<8;c++)for(const b of[1,2,4])if(!(c&b)){const d=c|b;if((v[c]<0)===(v[d]<0))continue;const t=v[c]/(v[c]-v[d]);x+=(c&1)+(b===1?t:0);y+=(c>>1&1)+(b===2?t:0);z+=(c>>2)+(b===4?t:0);w++}
    vi[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+x/w)*h,lo[1]+(j+y/w)*h,lo[2]+(k+z/w)*h)}
  const S1=[1,nx,nx*ny];for(const[bi,bj,bk]of act)for(let k=bk;k<bk+4;k++)for(let j=bj;j<bj+4;j++)for(let i=bi;i<bi+4;i++){const q=id(i,j,k),s=V[q]<0;for(let a=0;a<3;a++){if((V[q+S1[a]]<0)===s)continue;const u=S1[(a+1)%3],v=S1[(a+2)%3];if(q-u-v<0)continue;const A=vi[q],B=vi[q-u],C=vi[q-u-v],D_=vi[q-v];if(A<0||B<0||C<0||D_<0)continue;s?I.push(A,B,C,A,C,D_):I.push(A,C,B,A,D_,C)}}
  const g=new T.BufferGeometry(),N=P.length/3,col=new Float32Array(N*3),nor=new Float32Array(N*3),si=new Uint16Array(N*4),sw=new Float32Array(N*4),c=new T.Color(),e=h*.45;
  for(let i=0;i<N;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];const n1=f(x+e,y-e,z-e),n2=f(x-e,y-e,z+e),n3=f(x-e,y+e,z-e),n4=f(x+e,y+e,z+e),gx=n1-n2-n3+n4,gy=n3-n1-n2+n4,gz=n2-n1-n3+n4,l=hypot(gx,gy,gz)||1;nor.set([gx/l,gy/l,gz/l],i*3);color(x,y,z,c);col.set([c.r,c.g,c.b],i*3);if(weight){const w=weight(x,y,z);for(let k=0;k<w.length;k++){si[i*4+k]=w[k][0];sw[i*4+k]=w[k][1]}}}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));if(weight){g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4))}g.setIndex(I);return g}
function mirrorX(g,map){const m=g.clone(),p=m.attributes.position,n=m.attributes.normal,s=m.attributes.skinIndex;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i));if(s)for(let k=0;k<4;k++)s.array[i*4+k]=map[s.array[i*4+k]]}const I=m.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}return m}
/* głowa: czaszka, żuchwa, łuki brwiowe, oczodoły, powieki, nos, uszy, otwarte usta domykane mimiką */
const HC=.2,CLAYS=[];
/* wałek o zmiennej grubości (zaostrzone końce) */
function roll(pts,rf,seg=18,q=9,flat=1){const cu=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),g=new T.TubeGeometry(cu,seg,1,q,false),p=g.attributes.position,c=new T.Vector3();for(let i=0;i<=seg;i++){cu.getPointAt(i/seg,c);const r=max(.0004,rf(i/seg));for(let j=0;j<=q;j++){const k=i*(q+1)+j;p.setXYZ(k,c.x+(p.getX(k)-c.x)*r,c.y+(p.getY(k)-c.y)*r*flat,c.z+(p.getZ(k)-c.z)*r)}}return g}
const endT=(a,b,p=.5)=>t=>lerp(a,b,Math.pow(sin(PI*clamp(t,0,1)),p));
/* tęczówka malowana włókno po włóknie */
function eyeTex(col){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),b=new T.Color(col),css=(k,a=1)=>`rgba(${[b.r,b.g,b.b].map(v=>floor(255*Math.pow(clamp(v*k,0,1),1/2.2))).join()},${a})`;
  g.fillStyle='#fbf6ec';g.fillRect(0,0,512,512);let q=g.createRadialGradient(256,256,120,256,256,256);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(214,150,130,.55)');g.fillStyle=q;g.fillRect(0,0,512,512);
  const R_=112;g.fillStyle=css(.35);g.beginPath();g.arc(256,256,R_+5,0,7);g.fill();g.fillStyle=css(1);g.beginPath();g.arc(256,256,R_-5,0,7);g.fill();
  for(let i=0;i<260;i++){const a=random()*7,r0=rnd(44,60),r1=rnd(80,R_-4);g.strokeStyle=random()<.5?css(rnd(1.5,2.6),.35):css(rnd(.3,.6),.35);g.lineWidth=rnd(1,3.4);g.beginPath();g.moveTo(256+cos(a)*r0,256+sin(a)*r0);g.lineTo(256+cos(a+.05)*r1,256+sin(a+.05)*r1);g.stroke()}
  q=g.createRadialGradient(256,300,10,256,290,R_);q.addColorStop(0,'rgba(255,240,200,.38)');q.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=q;g.beginPath();g.arc(256,256,R_-4,0,7);g.fill();
  g.strokeStyle=css(.18,.85);g.lineWidth=9;g.beginPath();g.arc(256,256,R_,0,7);g.stroke();g.fillStyle='#0d0807';g.beginPath();g.arc(256,256,50,0,7);g.fill();
  g.fillStyle='rgba(60,30,24,.35)';g.fillRect(0,0,512,95);g.fillStyle='#fff';g.beginPath();g.arc(222,206,21,0,7);g.fill();g.globalAlpha=.55;g.beginPath();g.arc(296,300,9,0,7);g.fill();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
/* cyfry kreślone jednym pociągnięciem */
const DG={1:[[-.55,.55],[.1,1],[.1,0],[.1,-1]],2:[[-.7,.55],[-.35,.95],[.35,.95],[.68,.45],[.2,-.2],[-.7,-.98],[-.1,-.98],[.72,-.98]],3:[[-.65,.8],[0,1],[.6,.7],[.45,.2],[-.05,.05],[.55,-.15],[.68,-.6],[.2,-1],[-.65,-.8]],4:[[.35,-1],[.35,0],[.35,1],[-.2,.3],[-.75,-.4],[0,-.4],[.75,-.4]],5:[[.65,.98],[0,.98],[-.55,.98],[-.62,.2],[.1,.3],[.68,-.2],[.5,-.85],[-.05,-1],[-.65,-.78]],6:[[.5,.95],[-.1,.75],[-.6,.05],[-.6,-.6],[-.05,-1],[.58,-.7],[.55,-.15],[0,.08],[-.52,-.25]],7:[[-.7,.95],[0,.95],[.7,.95],[.25,.1],[-.15,-1]],8:[[.02,.06],[-.52,.45],[-.4,.9],[.05,1],[.48,.8],[.45,.35],[0,.04],[-.58,-.35],[-.5,-.85],[0,-1],[.55,-.8],[.56,-.35],[.02,.06]],9:[[.55,.3],[0,-.05],[-.55,.2],[-.55,.75],[0,1],[.55,.75],[.58,.1],[.35,-.6],[-.2,-1]]};
function kid(o){
  const {skin='#f0b48a',hair='#5a3218',style=0,shirt='#fff3e2',shorts='#d8432f',sock='#fff3e2',shoe='#3a6ea5',fat=1,size=1,num,bib,adult,cast,glove,trim}=o;
  const F={jaw:1,nose:1,nl:1,ear:1,eye:1,iris:'#5b7f9c',freck:0,girl:0,brow:1,lip:1,...o.face},hs=adult?.86:1.06,EX=!!o.lq||LOWPC;
  const G=()=>new T.Group(),root=G(),body=G(),pel=G(),tor=G(),head=G();root.add(body);body.add(pel);pel.add(tor);tor.add(head);
  const sd=nextSeed()%97,C=c=>new T.Color(c),sk=C(skin),red=C(skin).multiply(C('#ff9880')),f=fat,ff=1+(f-1)*.55;
  /* budowa ciała: sh barki, ch klatka, wa talia, hi biodra, arm/leg grubość kończyn, bel brzuch (0..1); własne wartości w o.build */
  const Q={sh:1,ch:1,wa:1,hi:1,arm:1,leg:1,bel:f>1.15?1:0,...(F.girl?{sh:.95,ch:.96,wa:.95,hi:1.03,arm:.92,leg:.96}:{}),...o.build},ak=Q.arm*(1+(f-1)*.7),lk=Q.leg*(1+(f-1)*.7);
  // własne odciski palców dla każdej postaci
  const own=(...a)=>{const m=clayMat(...a);m.userData.base=[random(),random()];m.userData.boil.value.set(...m.userData.base);CLAYS.push(m);return m};
  const MC=own(2.3,.0052,.6,{},{skin:'0.07'}),MH=own(2.5,.0013,.47,{},{skin:'0.17'}),MR=own(2.1,.0042,.42,{},{skin:'0.05'});
  const TH=.72,B0=.74,sx=.13*Q.sh*ff,lx=.072*ff; // TH: odchylenie rąk przy lepieniu
  const lim=s=>{const a=G(),e=G(),l=G(),k=G();a.position.set(s*sx,.385,0);e.position.y=-.235;a.add(e);tor.add(a);l.position.set(s*lx,-.02,0);k.position.y=-.34;l.add(k);pel.add(l);return[a,e,l,k]};
  const[aL,eL,lL,kL]=lim(-1),[aR,eR,lR,kR]=lim(1);pel.position.y=.74;head.position.y=.472;head.scale.setScalar(hs);const fL=G(),fR=G();fL.position.y=fR.position.y=-.3;kL.add(fL);kR.add(fR);
  const sy=B0+.385,dx=sin(TH),dy=-cos(TH),ly=B0-.02,kn=ly-.34;
  const mir=[0,1,4,5,2,3,8,9,6,7,11,10,12,13,15,14,17,16,19,18,20,21,23,22,25,24,27,26],armT=(x,y)=>(x-sx)*dx+(y-sy)*dy,armQ=(x,y)=>-(x-sx)*dy+(y-sy)*dx,px=-dy,py=dx,pt=(t,q=0)=>[sx+dx*t+px*q,sy+dy*t+py*q];
  /* zgięcie stawu: rodzic -> kość pośrednia (połowa obrotu) -> dziecko, dzięki temu łokcie, kolana i barki się nie zapadają */
  const jnt=(p,a,h,b)=>p<.5?[[h,2*p],[a,1-2*p]]:[[b,2*p-1],[h,2-2*p]];
  const wArm=(x,y)=>jnt(sst(.19,.28,armT(x,y)),4,25,5),wLeg=y=>{const t=ly-y,q=sst(.6,.67,t);return q>0?[[11,q],[9,1-q]]:jnt(sst(.285,.395,t),8,27,9)};
  /* rękaw nie skręca się razem z ramieniem: sL/sR to samo wychylenie ręki od pozy lepienia, bez obrotu wokół jej osi */
  const sL=G(),sR=G(),tw=[G(),G(),G(),G()];if(adult)tw.forEach((b,i)=>{b.position.copy((i>1?aR:aL).position);tor.add(b)}); // tw: skręt długiego rękawa rozłożony na 1/3 i 2/3 (dorosły)
  sL.position.copy(aL.position);sR.position.copy(aR.position);tor.add(sL,sR);
  const D0=[-1,1].map(s=>new T.Vector3(s*dx,dy,0)),QT=[-1,1].map(s=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),s*TH)),dv=new T.Vector3(),TQ=new T.Quaternion(),half=(b,q)=>b.quaternion.set(q.x,q.y,q.z,q.w+(q.w<0?-1:1)).normalize();
  const fix=()=>{for(let i=0;i<2;i++){const s=i?sR:sL,q=s.quaternion;q.setFromUnitVectors(D0[i],dv.set(0,-1,0).applyQuaternion((i?aR:aL).quaternion));half(sec[10+i],q);q.multiply(QT[i]);if(adult){TQ.copy(q).invert().multiply((i?aR:aL).quaternion);const a=atan2(TQ.y,TQ.w),b=a>PI/2?a-PI:a<-PI/2?a+PI:a;for(let k=1;k<3;k++){const g=b*k/3;tw[i*2+k-1].quaternion.copy(q).multiply(TQ.set(0,sin(g),0,cos(g)))}}half(sec[12+i],(i?eR:eL).quaternion);half(sec[14+i],(i?kR:kL).quaternion)}};
  /* kości wtórne (fizyka w cloth.js): 12-15 dół koszulki przód/tył/lewo/prawo, 16-17 nogawki, 18-19 rękawy, 20 brzuch, 21 plecy.
     W spoczynku jadą sztywno z rodzicem, więc przejmują jego wagę i nie zmieniają postaci stojącej. */
  const fb=1+(f-1)*.75,fatty=f>1.15;
  /* profil tułowia: [wysokość nad biodrami, połowa szerokości, głębokość z przodu, z tyłu] -> tablica co 5 mm */
  const PR=[[-.1,.133*Q.hi,.095,.103],[-.03,.129*Q.hi,.092,.103],[.03,.12*(Q.hi+Q.wa)/2,.087,.093],[.1,.112*Q.wa,.083,.077],[.18,.115*(Q.ch+Q.wa)/2,.087,.081],[.26,.122*Q.ch,.091,.09],[.32,.118*Q.ch,.084,.091],[.37,.1*Q.sh,.068,.079],[.41,.074,.054,.062],[.45,.05,.045,.05],[.5,.045,.04,.045]];
  const PT=[1,2,3].map(c=>new Float32Array(122).map((_,i)=>{const v=-.1+i*.005;let k=0;while(k<PR.length-2&&v>PR[k+1][0])k++;const T0=PR[k],T1=PR[k+1],u=clamp((v-T0[0])/(T1[0]-T0[0]),0,1),A=PR[max(0,k-1)],D=PR[min(PR.length-1,k+2)],h=T1[0]-T0[0],m0=(T1[c]-A[c])/(T1[0]-A[0])*h,m1=(D[c]-T0[c])/(D[0]-T0[0])*h,u2=u*u,u3=u2*u;
    const w=(2*u3-3*u2+1)*T0[c]+(u3-2*u2+u)*m0+(3*u2-2*u3)*T1[c]+(u3-u2)*m1,g=sst(.2,.36,v);return w*lerp(c===1?f:fb,c===1?ff:1+(f-1)*.5,g)}));
  const prof=(c,v)=>{const u=clamp((v+.1)*200,0,120.99),i=floor(u);return PT[c][i]+(PT[c][i+1]-PT[c][i])*(u-i)};
  const HA=prof(0,-.05),HB=(prof(1,-.05)+prof(2,-.05))/2+.02*Q.bel,BN=(p,x=0,y=0,z=0)=>{const b=G();b.position.set(x,y,z);p.add(b);return b};
  const sec=[BN(pel,0,.13,HB),BN(pel,0,.13,-HB),BN(pel,-HA,.13),BN(pel,HA,.13),BN(lL),BN(lR),BN(sL),BN(sR),BN(tor,0,.11,HB),BN(tor,0,.2,-HB),
    BN(tor,-sx,.385),BN(tor,sx,.385),BN(aL,0,-.235),BN(aR,0,-.235),BN(lL,0,-.34),BN(lR,0,-.34)]; // 22-23 pół barku, 24-25 pół łokcia, 26-27 pół kolana
  const w4=a=>{a=a.filter(w=>w[1]>1e-4).sort((p,q)=>q[1]-p[1]).slice(0,4);const s=a.reduce((q,w)=>q+w[1],0);return a.map(w=>[w[0],w[1]/s])};
  const rS=.041*ak,rE=(adult?.043:.052)*ak,Slv=(X,y,z)=>Cone(X,y,z,sx-.002,sy-.01,0,...pt(.2),0,rS,rE);
  const wShirt=(x,y,z)=>{const X=abs(x),v=y-B0,s=x>0,t=armT(X,y),a=sst(-.03,max(-.005,.03-.3*max(0,t)),Tor(X,y,z)-Slv(X,y,z))*sst(-.06,.085,t),sh=2*min(a,1-a),fu=max(0,2*a-1),p=sst(.13,-.03,v)*(1-a)*.75,
    qx=(x/HA)**2,qz=(z/HB)**2,h=qx/(qx+qz+1e-9),T_=max(0,1-fu-sh-p),k=z/HB,
    bl=k>0?sst(.1,.75,k)*(fatty?.95*sst(-.12,.06,v)*sst(.32,.14,v):.6*sst(-.1,.04,v)*sst(.33,.16,v)):sst(-.1,-.75,k)*.85*sst(-.08,.08,v)*sst(.4,.22,v);
    if(adult&&t>.05&&a>.5){if(t>.19)return jnt(sst(.19,.28,t),s?4:2,s?25:24,s?5:3);const B_=s?[19,30,31,4]:[18,28,29,2],q=clamp((t-.05)/.14,0,1)*3,i=min(2,floor(q));if(a>.999)return[[B_[i],1-q+i],[B_[i+1],q-i]];const o=w4([[B_[i],fu*(1-q+i)],[B_[i+1],fu*(q-i)],[s?23:22,sh],[1,T_]]);return o}
    return w4([[s?19:18,fu],[s?23:22,sh],[1,T_*(1-bl)],[k>0?20:21,T_*bl],[s?15:14,p*h],[k>0?12:13,p*(1-h)]])};
  const wShorts=(x,y)=>{const t=ly-y,w=sst(-.03,.13,t),s=sst(-.03,.03,x),n=sst(.05,.19,t);return w4([[0,1-w],[8,w*s*(1-n)],[17,w*s*n],[6,w*(1-s)*(1-n)],[16,w*(1-s)*n]])};
  const skinG=(g,w)=>{const p=g.attributes.position,n=p.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4);for(let i=0;i<n;i++)w(p.getX(i),p.getY(i),p.getZ(i)).forEach(([b,v],k)=>{si[i*4+k]=b;sw[i*4+k]=v});g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));g.deleteAttribute('uv');return g};
  // ---- pola odległości ubrania ----
  const Tor=(x,y,z,inf=0)=>{const v=y-B0,a=prof(0,v)+inf,b=prof(z>0?1:2,v)+inf;let d=(hypot(x/a,z/b)-1)*min(a,b)*.95;d=max(d,v-.445-inf);
    if(Q.bel)d=Smin(d,Ell(x,v-.08,z-.05,.133*f+inf,.135,.1*f*Q.bel+inf),.07);return d};
  /* fałdy: poprzeczne marszczenia nad biodrami, ukośne od pach, pionowe przy dole */
  const fold=(x,y,z)=>{const v=y-B0,X=abs(x);return .0032*sin(v*50+sin(x*15+sd)*2.2+z*8)*sst(.2,.07,v)*sst(-.05,.03,v)+.0034*sin((v*.75+X*1.15)*56+sd)*sst(.14,.27,v)*sst(.03,.1,X)*sst(.37,.3,v)+.003*sin(atan2(x,z)*7+sd)*sst(.07,-.07,v)};
  const sl=(X,y)=>{const t=armT(X,y);return .0028*sin(t*80+armQ(X,y)*30+sd)*sst(.03,.07,t)*(adult?1+sst(.12,.24,t)*.6:sst(.15,.115,t))},SL=adult?.415:.15;
  const Yoke=(X,y,z,i=0)=>Cone(X,y,z,.02,sy+.029,-.006,sx-.008,sy-.019,-.002,.041+i,.04*ak+i);
  const Shirt=(x,y,z)=>{const X=abs(x),v=y-B0;let d=Smin(Tor(x,y,z),Yoke(X,y,z),.04);const t=armT(X,y);let q=Slv(X,y,z);if(adult)q=Smin(q,Cone(X,y,z,...pt(.18),0,...pt(.42),0,rE,.031*ak),.02);d=Smin(d,max(q+sl(X,y),t-SL),.028);d+=fold(x,y,z);return Smax(d,-(v+.075+.005*sin(x*24+z*17+sd)),.012)};
  const Bib=(x,y,z)=>{const v=y-B0,X=abs(x);let d=Smin(Tor(x,y,z,.01),Yoke(X,y,z,.01),.04)+fold(x,y,z);d=max(d,X-(prof(0,.27)*.9+.05*sst(.2,.05,v)));d=max(d,-(v+.03+.004*sin(x*26)));return max(d,-hypot(X*.95,v-.462,z-.072)+.076)};
  const bodyGeo=(LQ,fine)=>{const parts=[],both=g=>{parts.push(g,mirrorX(g,mir))};
   {// ręka: przedramię i osobno, drobniej lepiona, rozluźniona dłoń
    const[ex,ey]=pt(.235),gl=glove?1.24:1,zg=glove?1.18:1,far=LQ>1.4,fn=[],T0=adult?.36:.115;
    for(let i=0;i<4;i++){const z=(.0262-i*.0172)*zg,L=[.049,.055,.051,.041][i],r=[.0104,.0108,.0104,.0093][i]*gl*(far?1.15:1),cu=.005+i*.0022,z1=z*(1.05-.03*i);fn.push([...pt(.49,.001),z,...pt(.49+L*.55,-cu),z1,r,r*.96],[...pt(.49+L*.55,-cu),z1,...pt(.49+L*.96,-cu*3.1),z1*.96,r*.96,r*.84])}
    const th=[[...pt(.446,-.004),.02*zg,...pt(.477,-.013),.0415*zg,.0128*gl,.0116*gl],[...pt(.477,-.013),.0415*zg,...pt(.506,-.021),.046*zg,.0116*gl,.0092*gl]];
    const arm=(x,y,z)=>{const t=armT(x,y),q=armQ(x,y);let d=Smin(Cone(x,y,z,sx,sy,0,ex,ey,0,.036*ak,.0275*ak),Cone(x,y,z,ex,ey,0,...pt(.44),0,.0275*ak,.0192*(.5+.5*ak)),.02);d=Smin(d,Ell(t-.295,q-.002,z-.003,.062,.0285*ak,.0315*ak),.03);return Smin(d,Ell(t-.238,q-.004,z+.018*ak,.02,.014,.013),.016)};
    const dl=(x,y,z)=>{let d=arm(x,y,z);const t=armT(x,y),q=armQ(x,y);d=Smin(d,Ell(t-.466,q,z,.041,.0165*gl,.0335*zg),.02);for(const a of fn)d=Smin(d,Cone(x,y,z,...a),far?.012:.0045);for(const a of th)d=Smin(d,Cone(x,y,z,...a),.01);if(glove)d=Smin(d,max(Cone(x,y,z,...pt(.395),0,...pt(.44),0,.032*ak**.5,.029*ak**.5),abs(t-.418)-.02),.006);return d};
    const cg=C(glove||skin),wh=C('#fbf3e4'),cf=s=>(x,y,z,k)=>{const t=armT(x,y);if(cast&&s>0&&t>.2&&t<.47)k.copy(wh);else if(t>.43)k.copy(cg).lerp(red,glove?0:.26*sst(.5,.55,t));else k.copy(sk).lerp(red,.28*sst(.035,0,hypot(t-.24,z+.03)));if(glove&&t>.398&&t<.438)k.copy(wh)};
    const lo=(t,m)=>{const p=pt(t);return[p[0]-m,p[1]-m,-.075]},hi=(t,m)=>{const p=pt(t);return[p[0]+m,p[1]+m,.085]};
    const mk=s=>{const A=lo(.435,.07),B_=hi(T0,.07);if(far)return sculpt((x,y,z)=>max(dl(x,y,z),T0-armT(x,y)),[pt(T0)[0]-.06,pt(.56)[1]-.045,A[2]],[pt(.56)[0]+.055,B_[1],B_[2]],.0066*LQ,cf(s),wArm);return mergeGeometries([sculpt((x,y,z)=>{const t=armT(x,y);return max(arm(x,y,z)-(cast&&s>0?.007*sst(.19,.21,t):0),T0-t,t-.408)},[pt(T0)[0]-.06,A[1],A[2]],[pt(.435)[0]+.06,B_[1],B_[2]],.0092*LQ,cf(s),wArm),sculpt((x,y,z)=>max(dl(x,y,z),.398-armT(x,y)),[pt(.4)[0]-.055,pt(.56)[1]-.045,-.055],[pt(.56)[0]+.055,pt(.4)[1]+.055,.075],.006*LQ,cf(s),wArm)])};if(cast){parts.push(mk(1),mirrorX(mk(-1),mir))}else both(mk(1))}
   {const c1=adult?C(shorts):sk;
    // noga: udo zwężone ku kolanu, rzepka, dołek podkolanowy; pod nogawką i skarpetą nie lepimy nic
    both(sculpt((x,y,z)=>{const X=x-lx;let d;if(adult){d=Smin(Cone(x,y,z,lx,ly-.02,0,lx,kn,.006,.078*lk,.055*lk),Cone(x,y,z,lx,kn,.004,lx,kn-.3,-.006,.055*lk,.05*lk),.04);return d+.0045*sin(y*52+sin(x*30+sd)*2)*(.35+sst(kn-.14,kn-.3,y)+.5*sst(.05,0,abs(y-kn)))}
      d=Smin(Cone(x,y,z,lx,ly-.02,0,lx,kn,.003,.053*lk,.0335*lk),Cone(x,y,z,lx,kn,.003,lx,kn-.3,-.006,.0335*lk,.024*lk),.03);d=Smin(d,Ell(X,y-kn-.15,z-.012,.043*lk,.11,.044*lk),.03);d=Smin(d,Ell(X,y-kn-.002,z-.024*lk,.0215*lk,.026,.0165),.018);d=Smin(d,Ell(X,y-kn+.115,z+.014,.034*lk,.07,.034*lk),.03);return max(d,kn-.135-y,y-ly+.125)},[lx-.11,kn-(adult?.34:.16),-.11],[lx+.11,ly+(adult?.05:-.1),.11],.0108*LQ,(x,y,z,k)=>k.copy(c1).lerp(red,adult?0:.42*sst(.036,0,hypot(y-kn,z-.042,x-lx))),(x,y)=>wLeg(y)));
    if(!adult){const c2=C(sock),c3=C(trim||shorts);both(sculpt((x,y,z)=>{const t=kn-y,X=x-lx;let d=Cone(x,y,z,lx,kn-.1,-.005,lx,kn-.33,-.002,.0385*lk,.0305*(.5+.5*lk));d=Smin(d,Ell(X,t-.135,z+.017,.0385*lk,.072,.036*lk),.03);d-=.0013*sin(atan2(X,z)*24)*sst(.135,.125,t)+.0035*sst(.131,.125,t)+.0024*sin(t*80+sin(x*40+sd))*sst(.235,.29,t);return max(d,.094-t)},[lx-.08,kn-.38,-.09],[lx+.08,kn-.07,.08],.0092*LQ,(x,y,z,k)=>{const t=kn-y;k.copy(t>.14&&t<.16||t>.174&&t<.193?c3:c2)},(x,y)=>{const q=sst(.26,.33,kn-y);return[[11,q],[9,1-q]]}))}
    const cs=C(shoe),cw=C('#fdf1dc'),cd=C(shoe).multiplyScalar(.68),sk_=adult?1.1:1+(lk-1)*.35;
    // but: smukła cholewka z zapiętkiem i noskiem, cienka podeszwa z lekko uniesionym czubkiem, sznurówki
    const sho=(x,y,z)=>{const X=(x-lx)/sk_,Y=y-kn-.05*max(0,z-.07);let d=Ell(X,Y+.332,z+.012,.0365,.046,.05);d=Smin(d,Cone(X,Y,z,0,-.322,.01,0,-.352,.1,.037,.027),.03);d=Smin(d,Ell(X-.002,Y+.35,z-.085,.0425,.0265,.056),.02);d=Smin(d,Cone(X,Y,z,0,-.27,-.013,0,-.315,-.004,.0365,.0385),.02);d=Smin(d,Cone(X,Y,z,0,-.258,.022,0,-.292,.048,.0165,.02),.008);d=max(d,-Y-.366);
      const w=lerp(lerp(.0375,.036,sst(-.06,.02,z)),.0475,sst(.01,.085,z)),so=max((hypot(X/w,(z-.033)/.1165)-1)*.038,abs(Y+.3665)-.0118);d=Smin(d,so-.0025,.003);for(let i=0;i<4;i++)d=min(d,Cone(X,Y,z,-.018,-.287-i*.0092,.047+i*.0145,.018,-.2895-i*.0092,.0495+i*.0145,.0042,.0042));return d*.97};both(sculpt(sho,[lx-.075,kn-.395,-.105],[lx+.075,kn-.215,.175],.0074*LQ,(x,y,z,k)=>{const X=(x-lx)/sk_,Y=y-kn-.05*max(0,z-.07),lace=abs(X)<.0225&&z>.04&&z<.106&&Y>-.292-(z-.045)*.64;k.copy(Y<-.352?cw:lace?cw:z>.108&&Y<-.318?cw:Y>-.268?cd:cs)},()=>[[11,1]]));
    // paski na bokach buta z cienkich wałeczków
    if(!adult)for(const s of[-1,1])for(let i=0;i<(fine?2:1);i++)both(skinG(lump(roll([0,.33,.66,1].map(u=>{const y=kn-.302-.044*u,z=.03-.03*u+i*.019;let x=s*.07;for(let k=0;k<30;k++){const d=sho(lx+x,y,z);if(d<.0008)break;x-=s*d*.8}return[lx+x,y,z]}),endT(.002,.0052),fine?10:5,6),cw,0),()=>[[11,1]]))}
   if(!adult){const c=C(shorts),c2=C(trim&&trim!==shorts?trim:'#fff3e2');parts.push(sculpt((x,y,z)=>{const X=abs(x),t=ly-y;let d=Ell(x,y-B0,z+.002,.117*Q.hi*f,.088,.09*fb);d=Smin(d,Cone(X,y,z,lx*.95,ly+.01,-.003,lx*1.1,ly-.225,.004,.0635*lk,.0735*lk),.055);d=Smin(d,Cone(0,y,z,0,ly,-.004,0,ly-.066,-.002,.05*lk,.036*lk)+X*.55,.03);d+=.0032*sin(t*40+sin(X*26+sd)*2.2+z*17)*sst(0,.1,t)+.0032*sin(atan2(X-lx,z)*6+sd)*sst(.07,.2,t);d=Smax(d,t-.2-.006*sin(x*40+z*30),.01);d+=.027*sst(.1,.04,t); /* pod koszulką węższe, żeby nie przebijały */ return LQ>1.4?d:max(d,-Cone(X,y,z,lx*1.1,ly-.17,.004,lx*1.1,ly-.31,.004,.045*lk,.068*lk))},[-.25*f,ly-.24,-.17*f],[.25*f,B0+.11,.17*f],.0108*LQ,(x,y,z,k)=>{const t=ly-y;k.copy(t>.183?c2:abs(z)<.013&&abs(x)>lx*1.25&&t>.02?c2:c);if(t>.13&&Cone(abs(x),y,z,lx*1.1,ly-.1,.004,lx*1.1,ly-.3,.004,.058*lk,.058*lk)<0)k.multiplyScalar(.5)},wShorts))}
   {const c=C(shirt),t2=C(trim||shirt);parts.push(sculpt(Shirt,[-pt(SL)[0]-.075,B0-.1,-.16*f],[pt(SL)[0]+.075,B0+.48,.19*f],.0106*LQ,(x,y,z,k)=>{k.copy(c).multiplyScalar(1+.05*sin(x*31+y*23)*sin(z*37));if(adult&&abs(x)<.01&&z>0)k.copy(t2);if(y<B0-.062&&Tor(x,y,z)<-.012||!adult&&armT(abs(x),y)>SL-.006&&Slv(abs(x),y,z)<-.011)k.multiplyScalar(.42)},wShirt))} // na końcu cień we wnętrzu koszulki i rękawa
   if(bib){const cb=C(bib);parts.push(sculpt(Bib,[-.19*f,B0-.06,-.17*f],[.19*f,B0+.49,.19*f],.0102*LQ,(x,y,z,k)=>k.copy(cb).multiplyScalar(1+.05*sin(y*40+x*20)),wShirt))}
   // lamówki: kołnierzyk, rękawy
   const ring=(pf,r,col,w,fl=1)=>{const n=fine?30:16,a=[];for(let i=0;i<n;i++)a.push(pf(i/n*2*PI));const g=new T.TubeGeometry(new T.CatmullRomCurve3(a.map(p=>new T.Vector3(...p)),true),fine?64:28,r,fine?9:6,true);parts.push(skinG(lump(g,col,.0012,22),w))};
   const out=(fn,x,y,z,ax,ay,az)=>{let r=0;for(let i=0;i<60;i++){const d=fn(x+ax*r,y+ay*r,z+az*r);if(d>-.0008)break;r-=d*.8}return r};
   const tc=trim||(adult?'#fff6e6':shirt),tcs=bib?'#f0dfc4':tc;
   ring(a=>{const X=sin(a)*.056*(1+(ff-1)*.6)*(adult?1.08:1),Z=cos(a)*.054*(1+(ff-1)*.6)*(adult?1.08:1)-.004;let y=B0+.52;for(let i=0;i<50;i++){const d=Shirt(X,y,Z);if(d<.0006)break;y-=d*.8}return[X,y+.003-.004*cos(a),Z]},.0092,tcs,()=>[[1,1]]);
   if(!adult)for(const s of[-1,1])ring(a=>{const q=cos(a),z=sin(a),c0=pt(.145),r=out((x,y,zz)=>Slv(x,y,zz)+sl(x,y),c0[0],c0[1],0,px*q,py*q,z);return[s*(c0[0]+px*q*r),c0[1]+py*q*r,z*r]},.0072,tcs,wShirt);
   // numery
   const surf=(x,y,s)=>{let z=s*.35;for(let i=0;i<40;i++){const d=min(Shirt(x,y,z),bib?Bib(x,y,z):9);if(d<.0012)break;z-=s*d*.8}return z};
   if(num)for(const s of[1,-1]){const k=s>0?.05:.074,y0=B0+(s>0?.235:.25),cn=bib||glove?'#fff6e6':'#d23c2a',cu=new T.CatmullRomCurve3(DG[num].map(p=>new T.Vector3(p[0],p[1],0)),false,'catmullrom',.4),P3=cu.getSpacedPoints(fine?26:14).map(p=>{const X=s*p.x*k*.62,Y=y0+p.y*k;return[X,Y,surf(X,Y,s)+s*.001]});parts.push(skinG(lump(roll(P3,()=>s>0?.0095:.0135,fine?46:22,fine?9:6),cn,.0012,20),wShirt))}
   if(adult){for(const s of[-1,1])parts.push(skinG(lump(roll([.375,.35,.32,.29,.25,.2,.15,.1,.05,0,-.045].map(v=>[s*.1*f,B0+v,surf(s*.1*f,B0+v,1)+.003]),()=>.009,24),'#fff6e6',.001),wShirt));const wz=surf(0,B0+.2,1);parts.push(skinG(at(lump(box(.055,.036,.036),'#e2342a',.002),0,B0+.19,wz+.02),wShirt));for(const s of[-1,1])parts.push(skinG(lump(tube([[s*.075,B0+.42,.03],[s*.06,B0+.35,surf(s*.06,B0+.35,1)+.006],[0,B0+.21,wz+.012]],.006),'#2a2020',.001),wShirt))}
   return mergeGeometries(parts.map(g=>{g.deleteAttribute('uv');return g}))};
  aL.rotation.z=-TH;aR.rotation.z=TH;fix();root.updateMatrixWorld(true);
  const skl=new T.Skeleton([pel,tor,aL,eL,aR,eR,lL,kL,lR,kR,fL,fR,...sec,...(adult?tw:[])]),lod=[[],[]];
  const skM=(g,l)=>{const m=new T.SkinnedMesh(g,MC);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;body.add(m);m.updateMatrixWorld(true);m.bind(skl);lod[l].push(m)};
  const cz=(g,c)=>LOWPC?coarse(g,c):g;skM(cz(bodyGeo(LOWPC?2.3:EX?1.5:adult?1.15:1,!EX),.0155),0);if(!EX)skM(bodyGeo(1.9,false),1);aL.rotation.z=aR.rotation.z=0;fix();

  // ================= GŁOWA =================
  const jw=F.jaw*(1+(f-1)*.55),E={x:.0605*F.eye,y:.004,z:.108,r:.0432},my=-.101,MW=.0355*F.lip,mo_={u:.0085,l:.0235};
  const myc=my-(mo_.l-mo_.u)/2,mh=(mo_.l+mo_.u)/2,mhx=x=>{const t=x/MW;return t*t<1?mh*Math.pow(1-t*t,.85):0};
  const HdB=(x,y,z)=>{const X=abs(x);let d=Ell(x,y-.042,z+.012,.146,.15,.158);d=Smin(d,Ell(x,y+.058,z-.03,.112*jw,.118,.112),.06);d=Smin(d,Ell(x,y+.158,z-.084,.041*jw,.03,.034),.045);d=Smin(d,Ell(X-.066*jw,y+.05,z-.086,.046*jw,.041,.04),.035);
    if(f>1.15)d=Smin(d,Ell(x,y+.155,z-.03,.1,.05,.09),.05);
    d=Smin(d,Cone(X,y,z,.02,.047,.134,.09,.047,.108,.015,.012),.034);
    d=Smax(d,-Ell(X-E.x,y-E.y,z-.16,.049,.035,.032),.02);
    return Smin(d,Ell(x,y+.1,z-.12,.044,.03,.026),.03)};
  const Hd=(x,y,z)=>{y-=HC;const X=abs(x);let d=HdB(x,y,z);
    const nl=F.nl,nw=F.nose*1.14;d=Smin(d,Cone(x,y,z,0,.032,.128,0,-.041*nl,.158+.012*nl,.0112*nw,.019*nw),.018);d=Smin(d,Ell(x,y+.046*nl,z-.164-.012*nl,.0185*nw,.0165*nw,.0195*nw),.008);d=Smin(d,Ell(X-.0205*nw,y+.053*nl,z-.152,.0125*nw,.012*nw,.0165),.006);d=Smax(d,-Ell(X-.0115*nw,y+.0655*nl,z-.16,.0062*nw,.006,.0085),.004);
    d=Smax(d,-Cone(x,y,z,0,-.07*nl,.166,0,-.084,.158,.0045,.0055),.006); // rynienka nad ustami
    const ex=X-E.x,e=hypot(ex,y-E.y,z-E.z)-.0482,q=y-E.y;d=Smin(d,max(e,.0252-10.5*ex*ex-q),.006);d=Smin(d,max(e,q+.0245-6.5*ex*ex),.007);
    const er=F.ear;let u=Ell(X-.153,y+.002,z+.012,.019*er,.047*er,.033*er);u=Smax(u,-Ell(X-.172,y-.003,z-.004,.0145*er,.034*er,.021*er),.006);u=Smin(u,Ell(X-.163,y+.006,z+.004,.007,.017*er,.007),.006);d=Smin(d,u,.01);
    // wargi jako wałek wokół otwartych ust i jama
    const zs=.151;{const t=clamp(x/MW,-1,1),h=mhx(x),up=y>myc,yy=up?myc+h:myc-h,lr=(up?.0068:.0088)*F.lip*(1-.45*t*t),dl=hypot(max(0,X-MW),y-yy,(z-zs+.012*t*t+(up?0:.002))*.8)-lr;d=Smin(d,dl,.012)}
    d=Smax(d,-max((abs(y-myc)-mhx(x)*.93)*.8,X-MW,.1-z),.003);
    return Smin(d,Cone(x,y,z,0,-.1,-.018,0,-.252,-.016,.042*(adult?1.42:ff),.041*(adult?1.42:ff)),.03)};
  const hz0=(x,y,fn=Hd)=>{let z=.3;for(let i=0;i<60;i++){const d=fn(x,y,z);if(d<.0008)break;z-=d*.7}return z};
  /* mimika: [krzywizna kącików, szerokość, rozwarcie 0..1, uniesienie policzków] */
  const MOODS=[[.0125,1.16,0,.8],[.007,1.02,1,.55],[-.0105,.88,0,-.25],[.012,1.2,.42,1]];
  const mimic=([cv,wd,op,ck])=>(x,y,z)=>{y-=HC;const X=abs(x);if(z>.03&&y<.0&&y>-.24&&X<.13){const zf=sst(.03,.09,z),h=mhx(x),t=min(1.25,X/MW),y0=my-.002+cv*(t*t-.35),up=myc+h,lo=myc-h,xf=sst(MW+.034,MW,X)*zf;let dy;const tu=lerp(y0+.0012,up+cv*t*t*.8,op),tl=lerp(y0-.0012,lo+cv*t*t*.8,op);
      if(y>=up)dy=(tu-up)*sst(.036,0,y-up);else if(y<=lo)dy=(tl-lo)*sst(.085,.0,lo-y);else{const k=h>1e-5?(y-lo)/(up-lo):.5;dy=lerp(tl,tu,k)-y;z-=.0045*(1-op)}
      y+=dy*xf;x+=Math.sign(x)*(wd-1)*min(X,MW)*xf*sst(.05,0,abs(y-my));const g=Math.exp(-((X-.071)**2+(y+.05)**2)/.0011)*zf;y+=.0065*ck*g;z+=.0055*ck*g}return[x,y+HC,z]};
  const lipC=C(skin).multiply(C(F.girl?'#ec9a8e':'#eda396')),cav=C('#3a0f0d'),cm_=C();
  const hcol=(x,y,z,k)=>{y-=HC;const X=abs(x);const r=.5*sst(.047,.0,hypot(X-.075*jw,y+.05,(z-.1)*.6))+.6*sst(.03,0,hypot(x,y+.045*F.nl,z-.182))+.6*sst(.05,.0,hypot(X-.168,y,z+.01))+.35*sst(.04,0,hypot(x,y+.165,z-.11));k.copy(sk).lerp(red,min(.9,r));k.multiplyScalar(1+.035*sin(x*70+y*50+sd)*sin(z*60+y*30));
    const t=clamp(x/MW,-1,1),h=mhx(x),yy=y>myc?myc+h:myc-h,ld=hypot(max(0,X-MW),y-yy);if(z>.1)k.lerp(lipC,.75*sst(.0125,.006,ld)*(y>myc?1:.9));if(X<MW&&abs(y-myc)<h*.96&&HdB(x,y,z)<.0025&&z>.06)k.lerp(cav,sst(.003,-.004,HdB(x,y,z)+(abs(y-myc)-h*.9)*.6));
    const sh=sst(.06,.04,hypot(X-E.x,y-E.y,(z-E.z)*.9));if(sh>0)k.multiplyScalar(1-.09*sh);if(X>.158&&hypot(y,z+.01)<.026)k.multiplyScalar(.82)};
  const applyM=(g,m)=>{const p=g.attributes.position,q=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)q.set(m(p.getX(i),p.getY(i),p.getZ(i)),i*3);// wygładzenie kącików ust
    const I=g.index.array,W_=new Float32Array(p.count);let any=[];for(let i=0;i<p.count;i++){const X=abs(p.getX(i)),Y=p.getY(i)-HC,Z=p.getZ(i);const w=Z>.09?sst(.6*MW,.85*MW,X)*sst(1.75*MW,1.3*MW,X)*sst(.03,.016,abs(Y-my+.004)):0;W_[i]=w}
    for(let it=0;it<7;it++){const A=new Float32Array(p.count*3),c=new Uint8Array(p.count);for(let t=0;t<I.length;t+=3)for(let e=0;e<3;e++){const a=I[t+e],b=I[t+(e+1)%3];if(W_[a]>0){A[a*3]+=q[b*3];A[a*3+1]+=q[b*3+1];A[a*3+2]+=q[b*3+2];c[a]++}if(W_[b]>0){A[b*3]+=q[a*3];A[b*3+1]+=q[a*3+1];A[b*3+2]+=q[a*3+2];c[b]++}}for(let i=0;i<p.count;i++)if(W_[i]>0&&c[i])for(let k=0;k<3;k++)q[i*3+k]=lerp(q[i*3+k],A[i*3+k]/c[i],.65*W_[i])}
    const h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(q,3));h.setIndex(g.index);h.computeVertexNormals();return h};
  const headGeo=(LQ,n)=>{const g=sculpt(Hd,[-.2,HC-.28,-.2],[.2,HC+.21,.23],.0072*LQ,hcol);const v=MOODS.slice(0,n).map(m=>applyM(g,mimic(m)));g.morphAttributes.position=v.map(h=>h.attributes.position);g.morphAttributes.normal=v.map(h=>h.attributes.normal);g.deleteAttribute('uv');return g};
  const moodM=[];const hM=(g,l,mat)=>{const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;head.add(m);if(l!=null)lod[l].push(m);return m};
  const setMouth=i=>{for(const m of moodM)for(let k=0;k<m.morphTargetInfluences.length;k++)m.morphTargetInfluences[k]=k===i?1:0;teeth.visible=i===1||i===3;teeth.position.y=i===3?-.0:0;tongue.visible=i===1};
  moodM.push(hM(headGeo(LOWPC?2:EX?1.45:.86,4),0,MH));if(!EX)moodM.push(hM(headGeo(1.75,4),1,MH));
  const teeth=hM(mergeGeometries([at(lump(box(MW*1.35,.013,.014,.005,3),'#fffaf0',.0004),0,HC+my+.0055,.139)]),null,MH);teeth.castShadow=false;
  const tongue=hM(mergeGeometries([at(lump(ball(1,16),'#d5655c',0),0,HC+myc-mh*.62,.132,0,0,0,.02,.009,.018)]),null,MH);tongue.castShadow=false;
  const hz=(x,y)=>hz0(x,y);
  const ext=[];
  if(F.freck)for(let i=0;i<30;i++){const s=i%2?1:-1,x=s*(.03+.05*random()),y=HC-.03-.03*random();ext.push(at(lump(ball(.0028+.0018*random(),6),'#c0713f',0),x,y,hz(x,y)+.0004,0,0,0,1,1,.6))}
  // gładkie krawędzie powiek i rzęsy
  for(const s of[-1,1]){const ed=(fn,r)=>[-1,-.75,-.4,0,.4,.75,1].map(t=>{const e=t*.0385,q=fn(e),z=Math.sqrt(max(.0001,r*r-e*e-q*q));return[s*(E.x+e),HC+E.y+q,E.z+z]});const lc=C(skin).multiply(C('#f6d8ca')),U=e=>.0252-10.5*e*e,L_=e=>-.0245+6.5*e*e;
    ext.push(lump(roll(ed(U,.0484),endT(.0018,.0042),22,8),lc,0),lump(roll(ed(L_,.048),endT(.0014,.003),22,8),lc,0));
    ext.push(lump(roll(ed(e=>U(e)+.0112-2*e*e,.0474),endT(.0006,.0024),18,7),C(skin).multiply(C('#efcbb9')),0));
    if(F.girl){ext.push(lump(roll(ed(e=>U(e)-.001,.0497),t=>.0011+.0028*sst(0,.9,s>0?t:t),22,7),'#2a1610',0));for(let i=0;i<2;i++){const e=.029+i*.005,q=U(e);ext.push(lump(roll([[s*(E.x+e),HC+E.y+q,E.z+.036-i*.006],[s*(E.x+e+.008),HC+E.y+q+.006,E.z+.038-i*.006],[s*(E.x+e+.011),HC+E.y+q+.0095,E.z+.034-i*.007]],t=>.0021*(1-t)+.0005,8,6),'#2a1610',0))}}}
  // ---- włosy ----
  const hc=C(hair),hd2=C(hair).multiplyScalar(.66),hl2=C(hair).lerp(C('#ffd9a0'),.16),K=[],tails=[];let Kt=K;const cone=(...a)=>Kt.push(a);let gk=.014,line=.02,slp=.9,nape=-.1,gro=.0045,gf=34,cut=null,kk=.0068;
  const rnh=i=>{const v=sin(i*127.1+sd*3.3)*43758.5;return v-floor(v)};
  const lock=(a,b,c,r1,r2,r3)=>{cone(...a,...b,r1,r2);cone(...b,...c,r2,r3)};
  if(style===0){for(let i=0;i<13;i++){const u=(i-6)/6,w=rnh(i);lock([u*.075,.178-u*u*.03,.05],[u*.112+.018,.152-u*u*.036+.012*w,.122-abs(u)*.034],[u*.128+.04+.01*w,.108-u*u*.03+.03*w,.15-abs(u)*.045],.024,.018,.0045)}
    for(let i=0;i<38;i++){const a=i*2.4,r=.28+.74*(i/38),x=cos(a)*r*.13,z=sin(a)*r*.135-.03,y=.182-r*r*.07,w=rnh(i+3);lock([x,y-.02,z],[x*1.14+.012,y+.012,z*1.1+.006],[x*1.28+.034,y+.024+.03*w,z*1.16+.02],.022,.016,.0035)}}
  if(style===1){gk=.012;nape=-.075;gf=44;kk=.0055;for(let i=0;i<15;i++){const u=(i-7)/7,w=rnh(i);lock([u*.1,.168-u*u*.03,.06],[u*.13,.125-u*u*.03,.133-u*u*.07],[u*.136,.084-u*u*.022+.017*w,.144-u*u*.084],.02,.0165,.006)}for(const s of[-1,1])for(let i=0;i<6;i++)lock([s*.128,.115,.04-i*.032],[s*.149,.066,.036-i*.034],[s*.154,.02-.045*(i>2?1:0)-.016*rnh(i),.032-i*.035],.018,.0145,.005);for(let i=0;i<14;i++){const a=i*.45+.2;lock([.01,.194,-.03],[cos(a)*.078,.166,sin(a)*.088-.028],[cos(a)*.135,.112-.03*rnh(i),sin(a)*.146-.02],.013,.0155,.005)}}
  if(style===2){gk=.006;gro=0;kk=.0045;for(let i=0;i<190;i++){const y=1-i/190*1.35,r=Math.sqrt(max(0,1-y*y)),a=i*2.4,x=cos(a)*r*.153,z=sin(a)*r*.163-.012,Y=.045+y*.156;if(z>.02+(Y-.03)*.85||Y<-.078)continue;const q=.0125+.0065*rnh(i),t=rnh(i+50)*7,c=.0115;K.push([x+cos(t)*c,Y+.003,z+sin(t)*c,x*1.05-cos(t)*c,Y+sin(t*2)*.009,z*1.05-sin(t)*c,q,q*.85])}}
  if(style===3||style===6){gk=.018;gf=40;gro=.0045;line=.03;slp=.86;const m=style===3?0:.02;for(let i=0;i<7;i++){const w=rnh(i);lock([m-.04,.188,.05],[m-.058-i*.007,.158-i*.007,.118-i*.008],[-.075-i*.013,.112-i*.014,.136-i*.017],.02,.021,.007);lock([m-.036,.188,.055-i*.01],[m+.01+i*.012,.168-i*.003,.128-i*.012],[.045+i*.019,.126-.003*i*i+.006*w,.148-i*.016],.021,.022,.0075)}
    // warkocze i kucyk lepimy osobno: każdy ma własny łańcuch węzłów (nd), po którym jadą kości
    if(style===3)for(const s of[-1,1]){Kt=[];tails.push({K:Kt,r:.024,nd:[[s*.15,.034,-.047],...[.1,.35,.6,.85].map(u=>[s*(.172+.05*sin(u*2.3)),.022-u*.2,-.045+.03*u]),[s*.197,-.236,-.011]]});let q=[s*.166,.022,-.045];cone(s*.13,.05,-.05,...q,.03,.021);for(let i=0;i<7;i++){const u=(i+1)/7,cx=s*(.172+.05*sin(u*2.3)),cy=.022-u*.2,cz=-.045+.03*u,w=.0245-.008*u;for(const e of[-1,1])Kt.push([cx+e*w*.62,cy+.017,cz+.007*e,cx-e*w*.3,cy-.012,cz-.006*e+(i%2?.006:-.006),w*.68,w*.5])}for(let i=0;i<5;i++){const a=i*1.26;cone(s*.2,-.185,-.014,s*.196+cos(a)*.017,-.232-.012*rnh(i),-.01+sin(a)*.017,.0125,.0035)}}
    else{Kt=[];tails.push({K:Kt,r:.03,nd:[[0,.1,-.18],[.002,.052,-.22],[.008,0,-.225],[.012,-.05,-.222],[.017,-.1,-.211],[.02,-.165,-.2]]});for(let i=0;i<11;i++){const a=i*.571,w=rnh(i);lock([0,.112,-.165],[.03*cos(a),.055,-.222+.026*sin(a)],[.03*cos(a)+.012,-.055,-.222+.024*sin(a)],.018,.019,.017);cone(.03*cos(a)+.012,-.055,-.222+.024*sin(a),.016*cos(a)+.02,-.145-.035*w,-.2+.012*sin(a),.017,.004)}}Kt=K}
  if(style===4){gk=.0065;gro=.0011;gf=70;line=.03}
  if(style===7){gk=.014;gf=46;for(let i=0;i<14;i++){const u=i/13,w=rnh(i);lock([-.078,.17-.012*u,.075-u*.15],[.0,.196-.014*u,.105-u*.155],[.108+.02*sin(u*3),.146-.04*u+.012*w,.112-u*.155],.02,.026,.008);if(i%2)lock([-.078,.168,.065-u*.14],[-.12,.132,.06-u*.14],[-.15,.07,.045-u*.14],.017,.019,.008)}lock([-.06,.175,.085],[.0,.19,.135],[.07,.15,.158],.022,.027,.007)}
  if(style===5){gk=.016;cut=y=>y-.03;nape=-.09;for(const s of[-1,1])for(let i=0;i<8;i++)lock([s*.143,.03,.004-i*.021],[s*.158,.012,-.004-i*.022],[s*.172,-.022+.02*rnh(i),-.014-i*.023],.014,.015,.005)}
  // prostokąty graniczne kosmyków: liczymy tylko te w pobliżu
  const KB=K.map(k=>{const r=max(k[6],k[7])+.022;return[min(k[0],k[3])-r,max(k[0],k[3])+r,min(k[1],k[4])-r,max(k[1],k[4])+r,min(k[2],k[5])-r,max(k[2],k[5])+r]});
  const Hr=(x,y,z)=>{y-=HC;let d=Ell(x,y-.042,z+.012,.146+gk,.15+gk,.158+gk);if(gro){const a=atan2(x,z+.02+y*.4);d+=gro*(sin(a*gf+y*20+sd)*.7+sin(a*gf*2.3+y*33)*.35)}d=Smax(d,(z-line-(y-.02)*slp)*.74,.012);d=Smax(d,nape-y,.012);if(cut)d=Smax(d,cut(y),.015);
    d=Smax(d,-Ell(abs(x)-.16,y+.004,z+.005,.035*F.ear,.05*F.ear,.036*F.ear),.008);let far=.03;for(let i=0;i<K.length;i++){const b=KB[i];if(x<b[0]||x>b[1]||y<b[2]||y>b[3]||z<b[4]||z>b[5])continue;d=Smin(d,Cone(x,y,z,...K[i]),kk)}return d};
  // siatka włosów potrzebuje dalekich odległości, by nie pominąć wystających kosmyków
  const HrF=(x,y,z)=>{const d=Hr(x,y,z);if(d<.02)return d;let m=d;for(const k of K)m=min(m,Cone(x,y-HC,z,...k));return m};
  const hcl=(x,y,z,k)=>{y-=HC;const a=atan2(x,z+.03),g=.5+.5*sin(a*46+y*52+sin(y*30)*1.5+sd),h=.5+.5*sin(a*17+y*21+sd*2);k.copy(hc).lerp(hd2,.6*g).lerp(hl2,.55*h*sst(.05,.2,y))};
  /* kości włosów: 0 głowa, 1 grzywka, 2 czubek, 3 tył, 4-5 boki, dalej po 5 na warkocz; krótko ścięty (4) nie ma czym machać */
  const hb=style===4?[]:[BN(head,0,HC+.165,.08),BN(head,0,HC+.17,-.02),BN(head,0,HC+.04,-.15),BN(head,-.14,HC+.08,0),BN(head,.14,HC+.08,0)];
  const soft=[.9,.75,.8,0,0,.7,.45,.9][style]; // ile włosów jest luźnych
  const wHair=(x,y,z)=>{y-=HC;const X=abs(x),e=Ell(x,y-.042,z+.012,.146+gk,.15+gk,.158+gk),q=sst(-.002,.03,e),fr=sst(.03,.1,z)*sst(.18,.1,y),up=sst(.1,.17,y)*q*(1-fr),bk=sst(-.03,-.12,z)*(.7*q+.3*sst(.05,-.06,y))*(1-up),sd_=sst(.115,.15,X)*sst(.1,.0,y)*(.4+.6*q)*(1-bk)*(1-fr);
    const a=[[1,fr],[2,up],[3,bk],[x<0?4:5,sd_]].sort((p,q)=>q[1]-p[1]).slice(0,3),n=max(1,a.reduce((q,w)=>q+w[1],0));let h=1;for(const w of a){w[1]*=soft/n;h-=w[1]}return[[0,h],...a]};
  tails.forEach((t,j)=>{t.b0=6+j*5;t.nd.forEach((p,i)=>{p[1]+=HC;if(i<5)hb.push(BN(head,...p))});
    // położenie wzdłuż warkocza -> dwie sąsiednie kości (przed pierwszą jest głowa)
    t.w=(x,y,z)=>{let b=9,s=0;for(let i=0;i<5;i++){const[p,q]=[t.nd[i],t.nd[i+1]],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],u=clamp(((x-p[0])*dx+(y-p[1])*dy+(z-p[2])*dz)/(dx*dx+dy*dy+dz*dz),0,1),d=hypot(x-p[0]-dx*u,y-p[1]-dy*u,z-p[2]-dz*u);if(d<b-1e-6){b=d;s=i+u}}
      const i=min(4,floor(s)),u=s-i,B=k=>k<0?0:t.b0+k;return u<.5?[[B(i),.5+u],[B(i-1),.5-u]]:i<4?[[B(i),1.5-u],[B(i+1),u-.5]]:[[B(i),1]]};
    t.f=(x,y,z)=>{y-=HC;let d=9;for(const k of t.K)d=Smin(d,Cone(x,y,z,...k),kk);return d};
    t.lo=[0,1,2].map(a=>min(...t.K.map(k=>min(k[a],k[a+3])-max(k[6],k[7])))-.02+(a===1?HC:0));t.hi=[0,1,2].map(a=>max(...t.K.map(k=>max(k[a],k[a+3])+max(k[6],k[7])))+.02+(a===1?HC:0))});
  // gumki jadą na kościach razem z włosami
  const gum=[];if(style===3)[-1,1].forEach((s,j)=>gum.push([at(lump(new T.TorusGeometry(.021,.0105,8,18),'#e2342a',.001),s*.163,HC+.022,-.045,0,PI/2-s*.5),tails[j].w],[at(lump(new T.TorusGeometry(.013,.0065,8,14),'#e2342a',.0006),s*.2,HC-.181,-.015,PI/2),tails[j].w]));
  if(style===6)gum.push([at(lump(new T.TorusGeometry(.026,.012,8,20),'#f6b92c',.001),0,HC+.108,-.18,.6),()=>[[0,1]]]);
  const hairGeo=LQ=>{const h=(style===4?.0085:.0078)*LQ,w=hb.length?wHair:null,L=[sculpt(HrF,[-.29,HC-.27,-.29],[.29,HC+.29,.24],h,hcl,w)];
    for(const t of tails)L.push(sculpt(t.f,t.lo,t.hi,min(h,.0105),hcl,t.w));for(const[g,fn]of gum)L.push(skinG(g.clone(),fn));L.forEach(g=>g.deleteAttribute('uv'));return mergeGeometries(L)};
  root.updateMatrixWorld(true);const hsk=hb.length&&new T.Skeleton([head,...hb]);
  const hairM=(g,l)=>{if(!hsk)return hM(g,l,MR);const m=new T.SkinnedMesh(g,MR);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;head.add(m);m.updateMatrixWorld(true);m.bind(hsk);lod[l].push(m)};
  hairM(cz(hairGeo(LOWPC?2.1:EX?1.5:style===2?.84:.9),.017),0);if(!EX)hairM(hairGeo(1.7),1);
  if(style===5)for(const s of[-1,1])for(let i=0;i<6;i++)ext.push(lump(roll([[s*.003,HC-.073-i*.0012,.17],[s*(.024+i*.003),HC-.079-i*.0042,.165],[s*(.05+i*.005),HC-.094-i*.007,.139]],t=>.0085*(1-t*.75),14,8),i%2?hair:C(hair).multiplyScalar(.85),.001,30));
  if(o.band){const cb=C(o.band),cw=C('#fff3e2');ext.push(sculpt((x,y,z)=>{y-=HC;return Smax(abs(Ell(x,y-.042,z+.012,.159,.163,.171)+.0012*sin(atan2(x,z)*60))-.0085,abs(y-.108+z*.1)-.019,.01)},[-.19,HC+.02,-.21],[.19,HC+.19,.2],EX?.0095:.0066,(x,y,z,k)=>k.copy(cb)))}
  if(o.glass){for(const s of[-1,1])ext.push(at(lump(new T.TorusGeometry(.047,.0058,9,36),'#22303f',.0003),s*E.x,HC+E.y-.002,.171,0,s*.12),lump(roll([[s*.106,HC+.01,.163],[s*.14,HC+.013,.09],[s*.163,HC+.012,-.005],[s*.166,HC-.012,-.03]],()=>.0045,16,7),'#22303f',0));ext.push(lump(roll([[-.0155,HC+.004,.176],[0,HC+.011,.18],[.0155,HC+.004,.176]],()=>.005,10,8),'#22303f',0))}
  ext.forEach(g=>{for(const n of['uv'])g.deleteAttribute(n)});const exm=hM(cz(mergeGeometries(ext),.011),null,MH);
  if(o.glass){const gm=new T.MeshPhysicalMaterial({color:'#ffffff',transparent:true,opacity:.13,roughness:.03,envMapIntensity:4});for(const s of[-1,1]){const m=new T.Mesh(new T.CircleGeometry(.046,28),gm);m.position.set(s*E.x,HC+E.y-.002,.171);m.rotation.y=s*.12;head.add(m)}}
  // gałki oczne z malowaną tęczówką
  const eyes=G();head.add(eyes);const em=new T.MeshPhysicalMaterial({map:eyeTex(F.iris),roughness:.22,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.6});
  const eg=new T.SphereGeometry(E.r,LOWPC?16:30,LOWPC?12:22);{const p=eg.attributes.position,u=eg.attributes.uv;for(let i=0;i<p.count;i++)p.getZ(i)>-.004?u.setXY(i,.5+p.getX(i)/E.r*.5,.5+p.getY(i)/E.r*.5):u.setXY(i,.03,.03)}
  const eb=[-1,1].map(s=>{const m=new T.Mesh(eg,em);m.position.set(s*E.x,HC+E.y,E.z);m.receiveShadow=true;eyes.add(m);return m});const look=(x,y=0)=>eb.forEach((m,i)=>m.rotation.set(y,x+(i?-.05:.05),0));look(0);
  const lid=hM(mergeGeometries([-1,1].flatMap(s=>[at(lump(ball(.0466,22),skin,0),s*E.x,HC+E.y,E.z),lump(roll([-1,-.5,0,.5,1].map(t=>{const e=t*.036,q=-.008-.008*(1-t*t);return[s*(E.x+e),HC+E.y+q,E.z+Math.sqrt(.047**2-e*e-q*q)]}),endT(.0008,.0026),14,7),'#4a2a1c',0)])),null,MH);lid.visible=false;
  const br=adult?.012:F.girl?.0062:.0092*F.brow,brow=hM(mergeGeometries([-1,1].flatMap(s=>{const P=[[.027,.0615],[.046,.0695],[.071,.0725],[.099,.06]].map(([x,y])=>[s*x,HC+y,hz(s*x,HC+y)+.0012]);const L=[lump(roll(P,t=>br*(.35+.8*sin(PI*min(1,t*.95+.05)))*(1-t*.35),20,9,.8),new T.Color(hair).multiplyScalar(.78),.0011,34)];return L})),null,MR);
  setMouth(0);root.scale.setScalar(size);S.add(root);
  const setLod=l=>{if(EX)return;lod[0].forEach(m=>m.visible=!l);lod[1].forEach(m=>m.visible=!!l);phys.far=!!l};
  /* opis dla cloth.js. kość: [rodzaj, kość, rodzic, wektor od osi do końca]; łańcuch: węzły w układzie głowy + kości */
  const phys={f,hip:prof(0,.07)+.012*Q.bel,fat:fatty,arm:sx,j:[['hemF',0,pel,[0,-.2,0]],['hemB',1,pel,[0,-.2,0]],['hemL',2,pel,[0,-.2,0]],['hemR',3,pel,[0,-.2,0]],...(adult?[]:[['leg',4,lL,[0,-.21,0]],['leg',5,lR,[0,-.21,0]],['slv',6,sL,[0,-.16,0]],['slv',7,sR,[0,-.16,0]]]),[fatty?'belly':'front',8,tor,[0,0,0]],['back',9,tor,[0,0,0]]].map(([k,i,p,d])=>({k,b:sec[i],p,d})).concat(hb.slice(0,5).map((b,i)=>({k:['fringe','crown','nape','side','side'][i],b,p:head,d:[[0,-.06,.06],[0,.06,0],[0,-.05,-.03],[0,-.05,0],[0,-.05,0]][i]}))),
    c:tails.map(t=>({nd:t.nd,r:t.r,b:hb.slice(t.b0-1,t.b0+4)})),hair:[.146+gk,.15+gk,.158+gk]};setLod(0);
  return{root,body,pel,tor,head,eyes,brow,setMouth,look,setLod,lid,aL,aR,eL,eR,lL,lR,kL,kR,fL,fR,sL,sR,fix,size,off:random()*9,phys,skl}}
const ORD=r=>{for(const k of['tor','aL','aR','lL','lR'])r[k].rotation.order='XZY'};

export {kid,ORD,CLAYS,sculpt,roll,endT,sst,Smin,Smax,Ell,Cone,HC};
