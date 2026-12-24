// Élévation cotée : planche à l'échelle, cotes LiDAR et cotes estimées, export PDF et PNG.
// Toutes les longueurs du modèle sont en mètres, celles de la planche en millimètres papier.
const $=i=>document.getElementById(i),NS='http://www.w3.org/2000/svg';
const ETAGES=[['RDC',1.7],['R+1',4.4],['R+2',7.1],['R+3',9.8],['R+4',12.45],['R+5',15.1],['R+6',17.85]];
const TRAVEES={chanzy:[3.95,11.5,22.6],angle:[5.35,11.2,17.2,22.95],chateau:[4.74,15.93,17.92]};
const LIDAR={chateau:[4.74,15.93,17.92]}; // angles du modèle : cotes relevées, non estimées
const NOM={chanzy:'Façade rue du Général Chanzy',angle:'Façade sur la place (développée)',chateau:'Façade rue du Petit Château (développée)',valmy:'Façade rue de Valmy (développée)'};
const FMT=[['A3',420,297],['A2',594,420],['A1',841,594]],ECH=[100,200];
const num=(n,s)=>(s&&n>0?'+':'')+n.toFixed(2).replace('.',',').replace('-0,00','0,00');
const r2=n=>Math.round(n*100)/100;

export function cotes({rim,front,F,st,commit,say,give,bake,uid,ro}){
  let open=false,fid='chanzy',V=null,S=null,tool=false,pend=null,hov=null,drag=null;
  const c=$('c4'),svg=$('s4'),box=$('p4');

  /* Données : valeurs par défaut, complétées par ce que la personne a réglé */
  const opt=()=>({fond:'pale',etat:'État existant',adr:'86 rue du Petit Château, 94220 Charenton-le-Pont',...st().coteOpt});
  const def=f=>({levels:ETAGES.filter(e=>e[1]<tops(f)[tops(f).length-1]-1.5).map(([n,z])=>({n,z})),us:(TRAVEES[f]||[]).slice(),dims:[],sure:0});
  const get=f=>st().cotes?.[f]||def(f);
  function edit(fn){const s=st(),d=JSON.parse(JSON.stringify(get(fid)));fn(d);d.levels.sort((a,b)=>a.z-b.z);d.us.sort((a,b)=>a-b);s.cotes={...s.cotes,[fid]:d}}
  const setOpt=(k,v)=>{st().coteOpt={...st().coteOpt,[k]:v};commit();refresh()};
  const T={};
  function tops(f){geom(f);return T[f].tops}
  /* Contour de la façade, terrain et hauteurs relevées */
  function geom(id){const f=F[id],fl=f.fl;if(T[id]&&T[id].fl===fl)return T[id];const n3=fl?fl.length/9:f.uv.length/6,at=i=>fl?[fl[i*3],fl[i*3+1]]:[f.uv[i*2]*f.w,f.uv[i*2+1]*f.h],tri=[],E=new Map,k=p=>p.map(n=>Math.round(n*50)).join();
    for(let i=0;i<n3;i++){const t=[0,1,2].map(j=>at(i*3+j)),a=(t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]);if(Math.abs(a)<1e-4)continue;if(a<0)t.reverse();tri.push(t);
      for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],n=[k(a),k(b)].sort().join('|');E.has(n)?E.get(n).c++:E.set(n,{a,b,c:1})}}
    const zs=tri.flat().map(p=>p[1]),low=Math.min(...zs),up=zs.filter(z=>z>16).sort((a,b)=>a-b),tp=[];for(const z of up)tp.length&&z-tp[tp.length-1]<.6?tp[tp.length-1]=z:tp.push(z);
    // les sommets isolés (jonctions de combles) ne sont pas des égouts
    const edges=[...E.values()].filter(e=>e.c===1),flat=tp.filter(z=>edges.some(e=>Math.abs(e.a[1]-z)<.55&&Math.abs(e.b[1]-z)<.55&&Math.abs(e.a[0]-e.b[0])>1));
    // Contour : on retire les bords communs à deux murs, sauf les angles relevés (trait fin)
    const inn=(u,z)=>tri.some(t=>t.every((p,j)=>{const q=t[(j+1)%3];return(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(u-p[0])>=-1e-6})),out=[];
    for(const{a,b}of edges){const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.15)),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l*.06,ny=(a[0]-b[0])/l*.06;let o=null;
      for(let i=0;i<n;i++){const P=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],m=P((i+.5)/n),fin=inn(m[0]+nx,m[1]+ny)&&inn(m[0]-nx,m[1]-ny);if(fin&&!(LIDAR[id]||[]).some(u=>Math.abs(u-m[0])<.05)){o=null;continue}if(o&&o.fin===fin)o.b=P((i+1)/n);else out.push(o={a:P(i/n),b:P((i+1)/n),fin})}}
    // cadre : la façade d'origine, ou ce qu'en font les transformations
    const us=tri.flat().map(p=>p[0]),l=fl?Math.min(...us):0,r=fl?Math.max(...us):f.w,hi=fl?Math.max(...zs):f.h,B=fl?{x:l,y:hi,w:r-l,h:hi-low}:{x:0,y:f.h,w:f.w,h:f.h};
    return T[id]={fl,out,tri,low,l,r,B,tops:flat.length?flat:[Math.max(...zs)],edges,eu:fl&&(l>.02||r<f.w-.02||l<-.02||r>f.w+.02)?'~':''}}

  /* Mise en page */
  function layout(){const f=F[fid],g=geom(fid),H=g.tops[g.tops.length-1];let L;
    for(const e of ECH){for(const[n,w,h]of FMT){const k=1000/e;L={e,k,n,w,h,H,f,g};if((g.r-g.l)*k+72<=w&&(H-g.low)*k+82<=h){L.x=(w-(g.r-g.l)*k)/2+6;L.y=(h-52+18+(H-g.low)*k)/2;L.X=u=>L.x+(u-g.l)*k;L.Y=z=>L.y-(z-g.low)*k;return L}}}
    L.x=36;L.y=L.h-52;L.X=u=>L.x+(u-L.g.l)*L.k;L.Y=z=>L.y-(z-L.g.low)*L.k;return L}

  /* Image de façade détourée */
  function image(L){const f=L.f,o=opt(),B=L.g.B,s=L.g.fl?front(f.id,B):f.cv,m=document.createElement('canvas');m.width=s.width;m.height=s.height;const x=m.getContext('2d'),P=f.ppm;
    if(o.fond==='trait'){const q=x;q.fillStyle='#fff';q.fillRect(0,0,m.width,m.height);q.filter='blur(.7px)';q.drawImage(s,0,0);q.filter='none';const W=m.width,H=m.height,d=q.getImageData(0,0,W,H),p=d.data,g=new Float32Array(W*H);for(let i=0;i<g.length;i++)g[i]=p[i*4]*.3+p[i*4+1]*.59+p[i*4+2]*.11;
      for(let y=0;y<H;y++)for(let X=0;X<W;X++){const i=y*W+X;let v=255;if(X&&y&&X<W-1&&y<H-1){const gx=g[i+1]-g[i-1],gy=g[i+W]-g[i-W],e=Math.hypot(gx,gy);v=255-Math.min(215,Math.max(0,e-14)*4.2)}p[i*4]=p[i*4+1]=p[i*4+2]=v;p[i*4+3]=255}q.putImageData(d,0,0)}
    else{x.fillStyle='#fff';x.fillRect(0,0,m.width,m.height);x.globalAlpha=o.fond==='pale'?.5:1;x.drawImage(s,0,0);x.globalAlpha=1}
    const k=document.createElement('canvas');k.width=m.width;k.height=m.height;const y=k.getContext('2d');y.beginPath();for(const t of L.g.tri){t.forEach((p,i)=>y[i?'lineTo':'moveTo']((p[0]-B.x)*P,(B.y-p[1])*P));y.closePath()}y.fill();y.lineWidth=1.5;y.stroke();
    x.globalCompositeOperation='destination-in';x.drawImage(k,0,0);x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,m.width,m.height);x.globalCompositeOperation='source-over';return m}

  /* Dessin commun à l'écran et au PDF. p : {img,line,text} en mm */
  const INK='#1d242c',SOFT='#6b7580',ACC='#b3402a';
  function plan(p,L){const{X,Y,g,f}=L,D=get(fid),o=opt(),lo=g.low,e=D.sure?'':'~',top=g.tops[g.tops.length-1];
    p.line(5,5,L.w-5,5,.35,INK);p.line(L.w-5,5,L.w-5,L.h-5,.35,INK);p.line(L.w-5,L.h-5,5,L.h-5,.35,INK);p.line(5,L.h-5,5,5,.35,INK);
    p.img(L.img,X(g.B.x),Y(g.B.y),g.B.w*L.k,g.B.h*L.k);
    for(const s of g.out)p.line(X(s.a[0]),Y(s.a[1]),X(s.b[0]),Y(s.b[1]),s.fin?.15:.35,INK);
    p.line(X(g.l)-8,Y(lo),X(g.r)+8,Y(lo),.25,INK);
    const tick=(x,y)=>p.line(x-1,y+1,x+1,y-1,.4,INK);
    const vd=(x,a,b,t,col=INK)=>{p.line(x,Y(a),x,Y(b),.18,col);tick(x,Y(a));tick(x,Y(b));if(Math.abs(Y(a)-Y(b))>7)p.text(x-1.2,(Y(a)+Y(b))/2,t,2.8,'c',90,col);else p.text(x-1.5,(Y(a)+Y(b))/2+1,t,2.3,'r',0,col)};
    const hd=(y,a,b,t,col=INK)=>{p.line(X(a),y,X(b),y,.18,col);tick(X(a),y);tick(X(b),y);p.text((X(a)+X(b))/2,y-1.2,t,X(b)-X(a)<9?2.1:2.8,'c',0,col)};
    // niveaux (gauche)
    const z0=D.levels[0]?.z??lo,xl=X(g.l)-9,ls=D.levels;
    for(const l of ls){p.line(X(g.l)-7,Y(l.z),X(g.r),Y(l.z),.16,ACC,[2.2,1.2]);p.text(X(g.l)-13.5,Y(l.z)-.7,l.n,2.8,'r',0,ACC);p.text(X(g.l)-13.5,Y(l.z)+2.6,(l===ls[0]?'±0,00':e+num(l.z-z0,1)),2.4,'r',0,ACC)}
    const ch=[lo,...ls.map(l=>l.z),g.tops.find(t=>t>(ls[ls.length-1]?.z??0)+.3)??top];for(let i=1;i<ch.length;i++)if(ch[i]-ch[i-1]>.05)vd(xl,ch[i-1],ch[i],e+num(ch[i]-ch[i-1]));
    p.text(X(g.l)-13.5,Y(lo)+1,'TN',2.4,'r',0,INK);
    // hauteurs relevées (droite)
    const R=[lo,...g.tops];for(let i=1;i<R.length;i++)vd(X(g.r)+9,R[i-1],R[i],num(R[i]-R[i-1]));if(R.length>2)vd(X(g.r)+17,lo,top,num(top-lo));
    for(const t of g.tops)p.line(X(g.r)+1,Y(t),X(g.r)+19,Y(t),.12,SOFT);
    // longueurs (bas)
    const U=[g.l,...D.us.filter(u=>u>g.l+.1&&u<g.r-.1),g.r],li=[...(g.eu?[]:[g.l,g.r]),...(LIDAR[fid]||[])],sur=u=>li.some(v=>Math.abs(v-u)<.011);
    for(const u of U)p.line(X(u),Y(lo)+2,X(u),Y(lo)+(U.length>2?17:9),.12,SOFT);
    if(U.length>2)for(let i=1;i<U.length;i++)hd(Y(lo)+8,U[i-1],U[i],(sur(U[i])&&sur(U[i-1])?'':'~')+num(U[i]-U[i-1]));
    hd(Y(lo)+(U.length>2?15:8),g.l,g.r,g.eu+num(g.r-g.l));
    // zones en relief et cotes libres
    for(const z of st().relief||[])if(z.f===fid&&!z.i&&(z.d||z.t||z.k||z.m||z.p||z.r||z.b))for(const[a,b]of rim(z))p.line(X(a[0]),Y(a[1]),X(b[0]),Y(b[1]),.25,INK);
    for(const d of[...D.dims,...(L.tmp?[L.tmp]:[])])free(p,L,d);
    // cartouche
    const y=L.h-24;p.line(5,y,L.w-5,y,.35,INK);p.line(L.w-92,y,L.w-92,L.h-5,.2,INK);
    p.text(10,y+6.5,NOM[fid]+', '+o.etat.toLowerCase(),4.4,'l',0,INK,1);p.text(10,y+12,o.adr,3,'l',0,INK);
    p.text(L.w-88,y+6.5,'Échelle 1/'+L.e+' · format '+L.n,3.4,'l',0,INK,1);p.text(L.w-88,y+12,'Édité le '+new Date().toLocaleDateString('fr-FR'),3,'l',0,INK);
    p.text(10,L.h-7.4,'Cotes en mètres. Sans signe : relevé LiDAR HD IGN ou mesure saisie. ~ : estimé sur photo, à vérifier sur place. TN : terrain le plus bas au pied de la façade.',L.w>500?2.6:2.25,'l',0,SOFT);
    const bx=L.w-92-58;if(L.w>400){for(let i=0;i<5;i++)p.line(bx+i*L.k*1,y+7,bx+(i+1)*L.k*1,y+7,i%2?.35:1.3,INK);p.text(bx,y+11.5,'0',2.4,'c',0,INK);p.text(bx+5*L.k,y+11.5,'5 m',2.4,'c',0,INK)}}
  const horiz=d=>Math.abs(d.b[0]-d.a[0])>=Math.abs(d.b[1]-d.a[1]);
  const val=d=>horiz(d)?Math.abs(d.b[0]-d.a[0]):Math.abs(d.b[1]-d.a[1]);
  function free(p,L,d){const h=horiz(d),{X,Y}=L,x0=X(d.a[0]),y0=Y(d.a[1]),x1=h?X(d.b[0]):x0,y1=h?y0:Y(d.b[1]),t=d.v?num(d.v):'~'+num(val(d));
    p.line(x0,y0,x1,y1,.35,ACC);for(const[x,y]of[[x0,y0],[x1,y1]])p.line(x-1,y+1,x+1,y-1,.55,ACC);p.text((x0+x1)/2-(h?0:1.3),(y0+y1)/2-(h?1.3:0),t,3,'c',h?0:90,ACC,1,1)}

  /* Rendu écran */
  const FONT='Helvetica,Arial,sans-serif';
  function pen(x,k){return{img:(i,a,b,w,h)=>x.drawImage(i,a*k,b*k,w*k,h*k),
    line(a,b,c,d,w,col,dash){x.strokeStyle=col;x.lineWidth=Math.max(w*k,.6);x.setLineDash((dash||[]).map(n=>n*k));x.beginPath();x.moveTo(a*k,b*k);x.lineTo(c*k,d*k);x.stroke();x.setLineDash([])},
    text(a,b,t,s,al,rot,col,bold,halo){x.save();x.translate(a*k,b*k);x.rotate(-rot*Math.PI/180);x.font=(bold?'bold ':'')+s*k+'px '+FONT;x.textAlign={l:'left',c:'center',r:'right'}[al];if(halo){x.strokeStyle='#fff';x.lineWidth=.9*k;x.lineJoin='round';x.strokeText(t,0,0)}x.fillStyle=col;x.fillText(t,0,0);x.restore()}}}
  function sheet(k,tmp){const L=layout();L.img=S?.img&&S.fid===fid&&S.fresh?S.img:image(L);L.tmp=tmp;const m=document.createElement('canvas');m.width=L.w*k;m.height=L.h*k;const x=m.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,m.width,m.height);plan(pen(x,k),L);return{L,m,k,fid,img:L.img,fresh:1}}
  function refresh(keep){if(!open)return;if(!keep&&S)S.fresh=0;S=sheet(5,tool&&pend&&hov?{a:pend,b:hov}:null);show()}
  function fit(){const r=box.getBoundingClientRect(),L=layout(),z=Math.min(r.width/L.w,r.height/L.h)*.97;V={z,x:(r.width-L.w*z)/2,y:(r.height-L.h*z)/2,k:fid+L.n}}
  function show(){if(!open||!S)return;const r=box.getBoundingClientRect(),dp=Math.min(2,devicePixelRatio);if(!V||V.k!==fid+S.L.n)fit();c.width=r.width*dp;c.height=r.height*dp;const x=c.getContext('2d');x.setTransform(dp*V.z,0,0,dp*V.z,dp*V.x,dp*V.y);x.imageSmoothingQuality='high';x.drawImage(S.m,0,0,S.L.w,S.L.h);handles()}
  const scr=(u,z)=>[S.L.X(u)*V.z+V.x,S.L.Y(z)*V.z+V.y];
  const mod=e=>{const r=box.getBoundingClientRect(),L=S.L;return[((e.clientX-r.left-V.x)/V.z-L.x)/L.k+L.g.l,L.g.low-((e.clientY-r.top-V.y)/V.z-L.y)/L.k]};
  function handles(){svg.replaceChildren();const D=get(fid),L=S.L,add=(k,p,s)=>{const g=document.createElementNS(NS,'g');g.setAttribute('class','h');g.dataset.c=k;g.setAttribute('transform',`translate(${p})`);g.innerHTML='<circle r="15" fill="transparent"/>'+(s?'<rect x="-4.500" y="-4.500" width="9" height="9" fill="#ff5a36" stroke="#fff" stroke-width="2"/>':'<circle r="6" fill="#fff" stroke="#ff5a36" stroke-width="3"/>');svg.append(g)};
    if(tool||ro())return;D.levels.forEach((l,i)=>add('L'+i,scr(L.g.r+3/L.k,l.z),1));D.us.forEach((u,i)=>{const p=scr(u,L.g.low);p[1]+=2*V.z;add('U'+i,p,1)});
    D.dims.forEach((d,i)=>{const h=horiz(d);add('A'+i,scr(...d.a));add('B'+i,h?scr(d.b[0],d.a[1]):scr(d.a[0],d.b[1]))})}
  /* Accroche sur niveaux, égouts, repères, bords et arêtes des zones transformées */
  const folds=()=>(st().relief||[]).filter(z=>z.f===fid&&!z.i&&(z.d||z.t||z.k||z.m||z.p||z.r||z.b)).flatMap(z=>rim(z).flat().map(p=>p[0]));
  function snap([u,z]){const D=get(fid),g=geom(fid),n=(v,l)=>l.find(x=>Math.abs(x-v)<6/(V.z*S.L.k))??r2(v);return[n(u,[g.l,g.r,...D.us,...folds()]),n(z,[g.low,...g.tops,...D.levels.map(l=>l.z)])]}

  /* Souris et tactile */
  const pts=new Map;let mv=0,pd=0;
  svg.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-c]');if(!h||e.button)return;e.preventDefault();drag={k:h.dataset.c[0],i:+h.dataset.c.slice(1),id:e.pointerId};svg.setPointerCapture(e.pointerId)});
  svg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const p=mod(e),{k,i}=drag,g=geom(fid);
    const s=st(),D=JSON.parse(JSON.stringify(get(fid)));
    if(k==='L'){const a=(D.levels[i-1]?.z??g.low-.5)+.1,b=(D.levels[i+1]?.z??g.tops[g.tops.length-1])-.1;D.levels[i].z=r2(Math.max(a,Math.min(b,p[1])))}
    if(k==='U')D.us[i]=r2(Math.max((D.us[i-1]??g.l)+.1,Math.min((D.us[i+1]??g.r)-.1,p[0])));
    if(k==='A'||k==='B'){const q=snap(p),d=D.dims[i],h=horiz(d);if(k==='A')d.a=q;else d.b=q;if(h&&k==='B')d.b[1]=d.a[1];if(!h&&k==='B')d.b[0]=d.a[0];if(k==='A')h?d.b[1]=q[1]:d.b[0]=q[0];delete d.v}
    s.cotes={...s.cotes,[fid]:D};refresh(true)});
  for(const n of['pointerup','pointercancel'])svg.addEventListener(n,()=>{if(drag){drag=null;commit();form()}});
  c.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);if(pts.size===1)mv=0;else mv=99;pd=0});
  const D2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  c.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o){if(tool&&pend&&S){hov=snap(mod(e));refresh(true)}return}const n=[e.clientX,e.clientY];mv+=D2(o,n);if(pts.size===1&&mv>5){V.x+=n[0]-o[0];V.y+=n[1]-o[1]}pts.set(e.pointerId,n);
    if(pts.size===2){const[a,b]=[...pts.values()],r=box.getBoundingClientRect(),d=D2(a,b);if(pd)zoom(d/pd,[(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top]);pd=d}show()});
  c.addEventListener('pointercancel',e=>pts.delete(e.pointerId));
  c.addEventListener('pointerup',e=>{pts.delete(e.pointerId);if(!tool||mv>5)return;const p=snap(mod(e));if(!pend){pend=p;hov=null;tip();return}
    const d={id:uid(),a:pend,b:p};pend=hov=null;if(val(d)<.05){tip();return refresh(true)}if(horiz(d))d.b=[p[0],d.a[1]];else d.b=[d.a[0],p[1]];edit(D=>D.dims.push(d));commit();setTool(false);form()});
  function zoom(k,m){const z=Math.max(.4,Math.min(60,V.z*k));k=z/V.z;V.x=m[0]-(m[0]-V.x)*k;V.y=m[1]-(m[1]-V.y)*k;V.z=z}
  box.addEventListener('wheel',e=>{e.preventDefault();if(!V)return;const r=box.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.0015),[e.clientX-r.left,e.clientY-r.top]);show()},{passive:false});
  const tip=()=>$('tip4').textContent=ro()?'Glisser : déplacer · molette : zoom':tool?(pend?'Cliquez le second point. Échap : annuler':'Cliquez le premier point à mesurer'):'Carrés : ajuster niveaux et repères · glisser : déplacer · molette : zoom';
  function setTool(v){tool=v;pend=hov=null;$('k-add').setAttribute('aria-pressed',v);c.style.cursor=v?'crosshair':'grab';tip();refresh(true)}
  addEventListener('keydown',e=>{if(open&&e.key==='Escape'&&tool)setTool(false)});

  /* Réglages */
  const inp=(v,al,fn,type='number')=>{const i=document.createElement('input');i.type=type;if(type==='number')i.step='0.01';else i.maxLength=24;i.value=v;i.setAttribute('aria-label',al);i.onchange=()=>{const n=type==='number'?parseFloat(i.value):i.value.trim();if(type==='number'?Number.isFinite(n):n){fn(n);commit();refresh(true)}form()};return i};
  const bt=(t,al,fn)=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-label',al);b.onclick=()=>{fn();commit();form();refresh(true)};return b};
  const row=(...a)=>{const r=document.createElement('div');r.className='kr';r.append(...a);return r},sp=t=>{const s=document.createElement('span');s.textContent=t;return s};
  function form(){if(!open)return;const D=get(fid),o=opt(),g=geom(fid),z0=D.levels[0]?.z??g.low;$('k-fac').value=fid;$('k-fond').value=o.fond;$('k-etat').value=o.etat;$('k-adr').value=o.adr;$('k-sure').checked=!!D.sure;
    $('k-lev').replaceChildren(...D.levels.map((l,i)=>row(inp(l.n,'Nom du niveau',v=>edit(d=>d.levels[i].n=v),'text'),inp(r2(i?l.z-z0:l.z-g.low),i?'Hauteur au-dessus du premier niveau':'Hauteur au-dessus du terrain',v=>edit(d=>{if(i)d.levels[i].z=r2(z0+v);else{const k=g.low+v-l.z;d.levels.forEach(x=>x.z=r2(x.z+k))}})),bt('×','Supprimer '+l.n,()=>edit(d=>d.levels.splice(i,1))))).reverse());
    $('k-us').replaceChildren(...D.us.map((u,i)=>row(sp('Repère '+(i+1)),inp(r2(u),'Position depuis la gauche',v=>edit(d=>d.us[i]=Math.max(geom(fid).l+.1,Math.min(geom(fid).r-.1,v)))),bt('×','Supprimer le repère '+(i+1),()=>edit(d=>d.us.splice(i,1))))));
    $('k-dims').replaceChildren(...D.dims.map((q,i)=>row(sp(horiz(q)?'Largeur':'Hauteur'),inp(r2(q.v||val(q)),'Valeur mesurée',v=>edit(d=>{if(v>0)d.dims[i].v=v})),bt('×','Supprimer la cote',()=>edit(d=>d.dims.splice(i,1))))));
    $('k-none').hidden=!!D.dims.length}
  $('k-fac').onchange=()=>face($('k-fac').value);$('k-fond').onchange=()=>setOpt('fond',$('k-fond').value);$('k-etat').onchange=()=>setOpt('etat',$('k-etat').value);$('k-adr').onchange=()=>setOpt('adr',$('k-adr').value.trim());
  $('k-sure').onchange=()=>{edit(d=>d.sure=$('k-sure').checked?1:0);commit();refresh(true)};
  $('k-app').onclick=()=>{const v=parseFloat($('k-h').value);if(!(v>1.8&&v<6))return say('Hauteur d’étage attendue entre 1,80 et 6 m');edit(d=>d.levels.forEach((l,i)=>l.z=r2(d.levels[0].z+i*v)));commit();form();refresh(true)};
  $('k-lad').onclick=()=>{edit(d=>{const l=d.levels[d.levels.length-1],t=geom(fid).tops.at(-1);d.levels.push({n:'Niveau '+(d.levels.length+1),z:r2(l?Math.min(l.z+2.7,(l.z+t)/2):geom(fid).low+1)})});commit();form();refresh(true)};
  $('k-uad').onclick=()=>{edit(d=>{const g=geom(fid),a=[g.l,...d.us,g.r];let j=1;for(let i=1;i<a.length;i++)if(a[i]-a[i-1]>a[j]-a[j-1])j=i;d.us.push(r2((a[j]+a[j-1])/2))});commit();form();refresh(true)};
  $('k-add').onclick=()=>setTool(!tool);
  $('k-res').onclick=()=>{const s=st(),n={...s.cotes};delete n[fid];s.cotes=n;commit();form();refresh(true)};
  function face(id){fid=id;V=null;tool&&setTool(false);form();refresh()}

  /* Exports */
  const file=e=>'elevation_cotee_'+fid+'.'+e;
  $('k-png').onclick=async()=>{bake(fid);const q=sheet(8);q.m.toBlob(async b=>{if(await give(file('png'),b))say('Image exportée')},'image/png')};
  $('k-pdf').onclick=async()=>{bake(fid);const L=layout();L.img=image(L);const b=await new Promise(r=>L.img.toBlob(r,'image/jpeg',.92));if(await give(file('pdf'),pdf(L,new Uint8Array(await b.arrayBuffer()))))say('PDF exporté : imprimer à 100 %')};
  function pdf(L,jpg){const U=72/25.4,n=v=>+(v*U).toFixed(3),y=v=>n(L.h-v),rgb=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255).toFixed(3)).join(' '),W={'–':'\x96','’':'\x92','…':'\x85','œ':'\x9c'};
    const esc=t=>[...t].map(q=>W[q]||(q.charCodeAt(0)<256?q:'?')).join('').replace(/[\\()]/g,'\\$&'),mc=document.createElement('canvas').getContext('2d');let s='';
    plan({img:(i,a,b,w,h)=>s+=`q ${n(w)} 0 0 ${n(h)} ${n(a)} ${y(b+h)} cm /I Do Q\n`,
      line:(a,b,c,d,w,col,dash)=>s+=`${rgb(col)} RG ${n(w)} w [${(dash||[]).map(n).join(' ')}] 0 d ${n(a)} ${y(b)} m ${n(c)} ${y(d)} l S\n`,
      text(a,b,t,z,al,rot,col,bold,halo){mc.font=(bold?'bold ':'')+'100px '+FONT;const w=mc.measureText(t).width/100*z,o=al==='c'?-w/2:al==='r'?-w:0,[dx,dy]=rot?[0,o]:[o,0],m=`${rot?'0 1 -1 0':'1 0 0 1'} ${n(a+dx)} ${y(b-dy)} Tm (${esc(t)}) Tj`,f=`BT /F${bold?2:1} ${n(z)} Tf `;if(halo)s+=`q 1 1 1 RG ${n(.9)} w [] 0 d 1 j 1 Tr ${f}${m} ET Q\n`;s+=`0 Tr ${rgb(col)} rg ${f}${m} ET\n`}},L);
    const by=t=>Uint8Array.from(t,q=>q.charCodeAt(0)),st=by(s),out=[],off=[];let p=0;const w=d=>{d=typeof d==='string'?by(d):d;out.push(d);p+=d.length},ob=(i,...d)=>{off[i]=p;w(i+' 0 obj\n');d.forEach(w);w('\nendobj\n')};
    w('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');ob(1,'<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>');ob(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');
    ob(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(L.w)} ${n(L.h)}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R>>/XObject<</I 7 0 R>>>>>>`);
    ob(4,`<</Length ${st.length}>>stream\n`,st,'\nendstream');for(const[i,f]of[[5,'Helvetica'],[6,'Helvetica-Bold']])ob(i,`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`);
    ob(7,`<</Type/XObject/Subtype/Image/Width ${L.img.width}/Height ${L.img.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`,jpg,'\nendstream');
    const x=p;w('xref\n0 8\n0000000000 65535 f \n'+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer<</Size 8/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(out,{type:'application/pdf'})}
  tip();new ResizeObserver(()=>{if(open){V=null;show()}}).observe(box);
  return{face,refresh,form,get open(){return open},pdf:()=>{const L=layout();L.img=image(L);return new Promise(r=>L.img.toBlob(async b=>r(pdf(L,new Uint8Array(await b.arrayBuffer()))),'image/jpeg',.92))},
    toggle(v,id){open=v;tip();box.hidden=!v;document.querySelector('aside').classList.toggle('cot',v);if(v)face(NOM[id]?id:fid);else if(tool)setTool(false)}}
}
