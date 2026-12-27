import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {sq2q,app as ap,convex,dist,size,warp,zip,unzip,lerp} from './warp.js';
import {cotes} from './cotes.js';
const $=i=>document.getElementById(i),clone=o=>JSON.parse(JSON.stringify(o)),NS='http://www.w3.org/2000/svg',KEY='facades3d-v1';
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);return c};
const mkI=(w,h)=>new ImageData(w,h),slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,'_').replace(/^_|_$/g,'').toLowerCase();
const M=await(await fetch('db/default.json')).json();
const F=Object.fromEntries(M.facades.map(f=>[f.id,f])),PH={};
let tool='',zs=null,zd=null,st,sel=null,pane='',mode='size',saved='',und=[],red=[],admin=false,local=false;
const cur=()=>st?.decals.find(d=>d.id===sel),say=t=>$('stat').textContent=t;

const OPP={b:'t',t:'b',l:'r',r:'l'}; // bord opposé à la charnière

/* Serveur (api.php) */
async function api(a,opt){const r=await fetch('api.php?a='+a,opt&&{...opt,headers:{'X-App':'1',...opt.headers}});if(!r.ok)throw Object.assign(new Error((await r.json().catch(()=>({}))).error||'Erreur '+r.status),{status:r.status});return r.json()}
const post=(a,o)=>api(a,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
const upload=async(b,src)=>{const f=new FormData;f.append('photo',b,'photo');if(src)f.append('original',src,'original');return(await api('upload',{method:'POST',body:f})).id},assetUrl=id=>'photos/'+encodeURIComponent(id);

/* Photos */
async function pic(url){const im=new Image;im.src=url;await im.decode();return im}
function reg(id,name,im,extra={}){const k=Math.min(1,2600/Math.max(im.width,im.height)),c=mk(im.width*k|0,im.height*k|0),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,c.width,c.height);
  return PH[id]={id,name,w:c.width,h:c.height,c,px:x.getImageData(0,0,c.width,c.height).data,...extra}}
let nl=0;
await Promise.all(M.photos.map(async p=>{reg(p.id,p.id.replace(/_/g,' '),await pic('photos/'+p.id+'.jpg'));$('lp').value=++nl/M.photos.length*.6}));
async function extras(list=[]){for(const p of list)if(!PH[p.id])try{let u=p.data;if(!u){u=assetUrl(p.asset)}reg(p.id,p.name,await pic(u),{user:1})}catch{say('Photo « '+p.name+' » introuvable')}}

/* Scène */
const ren=new THREE.WebGLRenderer({canvas:$('c3'),antialias:true,alpha:true});ren.setPixelRatio(Math.min(2,devicePixelRatio));
const sc=new THREE.Scene,cam=new THREE.PerspectiveCamera(38,1,.5,600),ctl=new OrbitControls(cam,$('c3'));ctl.mouseButtons.MIDDLE=THREE.MOUSE.ROTATE;ctl.maxPolarAngle=1.62;ctl.minDistance=4;ctl.maxDistance=220;ctl.addEventListener('change',()=>draw());
sc.add(new THREE.HemisphereLight(0xffffff,0xd8d2c8,2.5));const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(30,60,70);sc.add(sun);
const Y=(x,y,z)=>new THREE.Vector3(x,z,-y),grp=new THREE.Group;sc.add(grp);
function geo(pos,uv){const g=new THREE.BufferGeometry,p=[];for(let i=0;i<pos.length;i+=3)p.push(pos[i],pos[i+2],-pos[i+1]);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
const wires=[];
for(const f of M.facades){f.ppm0=f.ppm;f.cv=mk(Math.round(f.w*f.ppm),Math.round(f.h*f.ppm));f.tx=new THREE.CanvasTexture(f.cv);f.tx.colorSpace=THREE.SRGBColorSpace;f.tx.anisotropy=8;
  f.mesh=new THREE.Mesh(geo(f.pos,f.uv),new THREE.MeshLambertMaterial({map:f.tx,side:2}));f.mesh.name=f.id;f.mat=f.mesh.material;f.fk=new Map;f.sk=new Map;f.mesh.userData.f=f.id;grp.add(f.mesh)}
const step=new THREE.Mesh(geo(M.step),new THREE.MeshLambertMaterial({color:0x6d747c,side:2}));step.name='decroches';grp.add(step);
for(const m of grp.children.slice()){const l=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry,12),new THREE.LineBasicMaterial({color:0xb3402a}));l.visible=false;sc.add(l);wires.push(l)}
const gr=new THREE.Mesh(new THREE.CircleGeometry(62,72),new THREE.MeshLambertMaterial({color:0xb9b6ae,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2}));gr.rotation.x=-Math.PI/2;gr.position.y=.3;sc.add(gr);
function street(t,x,y,a,w=17){const c=mk(1024,128),g=c.getContext('2d');g.font='600 78px Archivo,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#4a4f55';g.fillText(t,512,64);const m=new THREE.Mesh(new THREE.PlaneGeometry(w*1.4,w*.175),new THREE.MeshBasicMaterial({map:Object.assign(new THREE.CanvasTexture(c),{colorSpace:THREE.SRGBColorSpace}),transparent:true}));m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,a,0);m.position.copy(Y(x,y,.42));sc.add(m)}
street('Rue du Petit Château',-23,-17,-.69);street('Rue du Général Chanzy',34,-14,.81);street('Rue de Valmy',-37,18,.64);
/* (u,v) d'une façade -> point 3D */
function P3(f,u,v){if(f.id==='toit'){return Y(u-36,v-17,20.12)}
  const L=f.line;f.S??=L.reduce((a,p,i)=>(i&&a.push(a[i-1]+dist(p,L[i-1])),a),[0]);let k=0;while(k<L.length-2&&u>f.S[k+1])k++;
  const l=f.S[k+1]-f.S[k],t=(u-f.S[k])/l,nx=(L[k+1][1]-L[k][1])/l,ny=-(L[k+1][0]-L[k][0])/l;return Y(lerp(L[k][0],L[k+1][0],t)+nx*.06,lerp(L[k][1],L[k+1][1],t)+ny*.06,v)}
/* Même point, sur la surface transformée (la plus saillante) ; hors du modèle, sur le mur d'origine */
function S3(f,u,v){if(band(u)>=0)return K3(f,u,v);if(!f.fl)return P3(f,u,v);const g=f.mesh.geometry.attributes,t=f.wuv,x=g.position.array,U=u/f.w,W=v/f.h;let m=-1e9,r=null;
  for(let i=0,n=0;i<t.length;i+=6,n+=9){const a=t[i],b=t[i+1],c=t[i+2]-a,d=t[i+3]-b,e=t[i+4]-a,h=t[i+5]-b,D=c*h-d*e;if(Math.abs(D)<1e-9)continue;const p=((U-a)*h-(W-b)*e)/D,q=(c*(W-b)-d*(U-a))/D,o=1-p-q;if(p<-1e-4||q<-1e-4||o<-1e-4)continue;
    const s=f.fl[n+2]*o+f.fl[n+5]*p+f.fl[n+8]*q;if(s>m){m=s;r=[0,1,2].map(j=>x[n+j]*o+x[n+3+j]*p+x[n+6+j]*q)}}
  return r?new THREE.Vector3(...r):P3(f,u,v)}
function look(id){const f=F[id];let t,p;
  if(id==='toit'){t=new THREE.Vector3(0,14,0);p=new THREE.Vector3(-6,88,42)}
  else{const L=f.line,a=L[0],b=L[L.length-1],n=[b[1]-a[1],a[0]-b[0]],l=Math.hypot(...n),m=id==='cour'?[2,4]:[(a[0]+b[0])/2,(a[1]+b[1])/2];let nx=n[0]/l,ny=n[1]/l;if(id==='cour'){nx=.1;ny=1}
    const w=id==='cour'?62:Math.max(l,18),D=Math.max(w/(2*Math.tan(19*Math.PI/180)*Math.max(.4,cam.aspect)),32)*1.12;t=Y(m[0],m[1],id==='cour'?6:10);p=Y(m[0]+nx*D,m[1]+ny*D,id==='cour'?42:13)}
  ctl.target.copy(t);cam.position.copy(p);ctl.update();draw()}
let raf=0;function draw(){raf||=requestAnimationFrame(()=>{raf=0;ren.render(sc,cam);over()})}

/* Vue vers la texture d ou le flanc visé : de trois quarts pour un flanc, sinon toute sa façade */
function lookAt({facade,k}){const f=F[facade],s=f.fk.get(k);if(!s)return look(facade);const n=axes(f,k)[0],w=axes(f,s.w)[0],N=w.map((x,i)=>x*.8+n[i]),l=Math.hypot(...N)||1,c=K3(f,(s.u0+s.u1)/2,(s.v0+s.v1)/2),D=Math.max(9,Math.max(s.u1-s.u0,s.v1-s.v0)*2.6/Math.max(.5,Math.min(1,cam.aspect)));
  ctl.target.copy(c);cam.position.copy(c).addScaledVector(Y(...N.map(x=>x/l)),D);cam.position.y=Math.max(1.5,cam.position.y);ctl.update();draw()}

/* Textures des flancs. Une texture dont le centre est dans la bande d'un flanc (voir band) l'habille, à la place du bord étiré du mur. Le flanc a alors son image et son matériau.
   f.fk : flancs affichés, rang -> { u0, v0, u1, v1, w : pan de mur prolongé, t : triangles { n : rang, p : place, x : place sur le mur } } ; f.sk : leurs images */
const kOf=d=>{const b=band((d.dst[0][0]+d.dst[1][0]+d.dst[2][0]+d.dst[3][0])/4);return b<0?-1:1000+b},onWall=(d,fid)=>d.facade===fid&&kOf(d)<0;
const bary=(T,u,v)=>{const[a,b,c]=T,x=b[0]-a[0],y=b[1]-a[1],z=c[0]-a[0],w=c[1]-a[1],D=x*w-y*z;if(Math.abs(D)<1e-9)return null;const p=((u-a[0])*w-(v-a[1])*z)/D,q=(x*(v-a[1])-y*(u-a[0]))/D;return[1-p-q,p,q]};
/* Place d'un flanc -> point 3D ; au-delà de ses bords, dans le plan de son plus proche triangle */
function K3(f,u,v){const s=f.fk.get(1000+band(u));if(!s)return null;let m=-1e9,r=null;for(const t of s.t){const b=bary(t.p,u,v);if(b&&Math.min(...b)>m){m=Math.min(...b);r=[t,b]}}if(!r)return null;const x=f.mesh.geometry.attributes.position.array,n=r[0].n*9;return new THREE.Vector3(...[0,1,2].map(j=>r[1][0]*x[n+j]+r[1][1]*x[n+3+j]+r[1][2]*x[n+6+j]))}
/* Point visé h -> k : flanc ou -1, p : place sur ce flanc ou sur le mur, m : place sur l'image du mur */
function texAt(h){const f=F[h.object.userData.f],n=h.faceIndex,x=h.object.geometry.attributes.position.array,V=[0,3,6].map(i=>new THREE.Vector3(x[n*9+i],x[n*9+i+1],x[n*9+i+2])),b=THREE.Triangle.getBarycoord(h.point,...V,new THREE.Vector3)||new THREE.Vector3(1,0,0),mix=T=>[0,1].map(j=>T[0][j]*b.x+T[1][j]*b.y+T[2][j]*b.z),w=f.wuv||h.object.geometry.attributes.uv.array;
  const m=mix([0,2,4].map(i=>[w[n*6+i]*f.w,w[n*6+i+1]*f.h]));for(const[k,s]of f.fk){const t=s.t.find(t=>t.n===n);if(t)return{f,k,p:mix(t.p),m}}return{f,k:-1,p:m,m}}
/* Image d'un flanc : d'abord le bord étiré du mur, puis ses textures */
function skin(f,k,q){const s=f.fk.get(k),m=Math.min(f.ppm,4096/Math.max(s.u1-s.u0,s.v1-s.v0)),W=Math.max(1,Math.ceil((s.u1-s.u0)*m)),H=Math.max(1,Math.ceil((s.v1-s.v0)*m));let o=f.sk.get(k);
  if(!o){const cv=mk(W,H),tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;f.sk.set(k,o={cv,tx,mat:Object.assign(f.mat.clone(),{map:tx})})}
  if(o.cv.width!==W||o.cv.height!==H){o.cv.width=W;o.cv.height=H;o.tx.dispose()}
  const x=o.cv.getContext('2d',{willReadFrequently:true}),im=mkI(W,H),D=im.data,P=s.t.flatMap(t=>t.x),b=bbox([P]),fx=n=>lim(Math.floor(n),0,1e9),X0=Math.min(fx(b.u0*f.ppm),f.cv.width-1),Y0=Math.min(fx((f.h-b.v1)*f.ppm),f.cv.height-1),w=lim(Math.ceil(b.u1*f.ppm)-X0,1,f.cv.width-X0),h=lim(Math.ceil((f.h-b.v0)*f.ppm)-Y0,1,f.cv.height-Y0),S=f.cv.getContext('2d').getImageData(X0,Y0,w,h).data;
  for(const t of s.t){const T=t.p.map(([u,v])=>[(u-s.u0)*W/(s.u1-s.u0),(s.v1-v)*H/(s.v1-s.v0)]),B=bbox([T]),A=Math.abs(areaP(T))*2;if(A<.01)continue;const e=1.5*Math.max(...T.map((a,i)=>dist(a,T[(i+1)%3])))/A; // un pixel et demi de marge : pas de joint visible
    for(let j=lim(Math.floor(B.v0)-1,0,H);j<Math.min(H,B.v1+1);j++)for(let i=lim(Math.floor(B.u0)-1,0,W);i<Math.min(W,B.u1+1);i++){const n=(j*W+i)*4,c=bary(T,i+.5,j+.5);if(!c)break;const l=Math.min(...c);if(l<-e||l<0&&D[n+3])continue;const g=a=>c[0]*t.x[0][a]+c[1]*t.x[1][a]+c[2]*t.x[2][a],z=(lim(Math.floor((f.h-g(1))*f.ppm)-Y0,0,h-1)*w+lim(Math.floor(g(0)*f.ppm)-X0,0,w-1))*4;D[n]=S[z];D[n+1]=S[z+1];D[n+2]=S[z+2];D[n+3]=255}}
  x.putImageData(im,0,0);for(const d of st.decals)if(d.facade===f.id&&d.on&&kOf(d)===k){const l=layer(d,d.id===sel?q:1);if(l?.c)x.drawImage(l.c,l.b[0]/l.q,l.b[1]/l.q,l.c.width/l.q,l.c.height/l.q)}
  o.tx.needsUpdate=true;return o}
/* Matériaux de la façade : celui du mur, puis un par flanc habillé */
function dress(f,q=1){const L=[...new Set(st.decals.filter(d=>d.facade===f.id&&d.on&&PH[d.photo]).map(kOf))].filter(k=>f.fk.has(k)),g=f.mesh.geometry;for(const[k,o]of f.sk)if(!L.includes(k)){o.tx.dispose();o.mat.dispose();f.sk.delete(k)}
  if(!L.length&&!g.groups.length)return;const uv=g.attributes.uv,a=uv.array,n=a.length/6,of=new Uint16Array(n);a.set(f.wuv);g.clearGroups();
  L.forEach((k,i)=>{const s=f.fk.get(k);skin(f,k,q);for(const t of s.t){of[t.n]=i+1;t.p.forEach(([u,v],j)=>{a[t.n*6+j*2]=(u-s.u0)/(s.u1-s.u0);a[t.n*6+j*2+1]=(v-s.v0)/(s.v1-s.v0)})}});
  uv.needsUpdate=true;if(L.length)for(let i=0,b=0;i<n;i++)if(i===n-1||of[i+1]!==of[i]){g.addGroup(b*3,(i+1-b)*3,of[i]);b=i+1}
  f.mesh.material=L.length?[f.mat,...L.map(k=>f.sk.get(k).mat)]:f.mat;tint(f)}
/* Bouton « Textures » : image ou couleur unie */
function tint(f){const v=$('tex').getAttribute('aria-pressed')==='true';for(const[m,t]of[[f.mat,f.tx],...[...f.sk.values()].map(o=>[o.mat,o.tx])]){const x=v?t:null;if(m.map!==x){m.map=x;m.needsUpdate=true}m.color.set(v?0xffffff:f.id==='toit'?0xb5542a:0xe6e0d6)}}

/* Composition des textures par façade */
const LC=new Map,kbox=(f,k)=>{const s=f.fk.get(k);return s&&{u0:s.u0,v0:s.v0,w:s.u1-s.u0,h:s.v1-s.v0,m:Math.min(f.ppm,4096/Math.max(s.u1-s.u0,s.v1-s.v0))}};
function layer(d,q=1){const f=F[d.facade],ph=PH[d.photo];if(!ph||!convex(d.dst)||!convex(d.src))return null;
  const n=kOf(d),S=n<0?{u0:0,v0:0,w:f.w,h:f.h,m:f.ppm}:kbox(f,n);if(!S)return null;
  const k=q+JSON.stringify([d.src,d.dst,d.facade,d.photo,d.lum,d.temp,d.op,d.feather,d.sky,d.tile,n<0?0:S]),c=LC.get(d.id);if(c&&c.k===k)return c;
  const s=S.m*q,W=S.w*s,H=S.h*s,Q=n<0?d.dst:d.dst.map(p=>[p[0]-S.u0,p[1]-S.v0]),xs=Q.map(p=>p[0]*s),ys=Q.map(p=>H-p[1]*s),b=[Math.max(0,Math.floor(Math.min(...xs))),Math.max(0,Math.floor(Math.min(...ys))),Math.min(W|0,Math.ceil(Math.max(...xs))),Math.min(H|0,Math.ceil(Math.max(...ys)))],im=warp(n<0?d:{...d,dst:Q},ph,s,S.h,b,mkI);
  let o={k,q,b,c:null};if(im){o.c=mk(im.width,im.height);o.c.getContext('2d').putImageData(im,0,0)}LC.set(d.id,o);return o}
function bake(fid,q=1){const f=F[fid],x=f.cv.getContext('2d');x.fillStyle=fid==='toit'?'#c9b89c':'#cfc6b2';x.fillRect(0,0,f.cv.width,f.cv.height);
  for(const d of st.decals)if(onWall(d,fid)&&d.on){const l=layer(d,d.id===sel?q:1);if(l&&l.c)x.drawImage(l.c,l.b[0]/l.q,l.b[1]/l.q,l.c.width/l.q,l.c.height/l.q)}
  f.tx.needsUpdate=true;dress(f,q);if(q===1)seen(fid);draw();if(pane)draw2()}
/* Textures réellement visibles : du dessus vers le dessous, à 8 px par mètre, dans le contour des murs */
const US=new Map;
function seen(fid){const f=F[fid],w=Math.ceil(f.w*8),h=Math.ceil(f.h*8),k=8/f.ppm,x=mk(w,h).getContext('2d',{willReadFrequently:true}),px=()=>x.getImageData(0,0,w,h).data;
  if(!f.msk){x.beginPath();const t=f.wuv||f.mesh.geometry.attributes.uv.array;for(let i=0;i<t.length;i+=6){for(let j=0;j<6;j+=2)x[j?'lineTo':'moveTo'](t[i+j]*f.w*8,(1-t[i+j+1])*f.h*8);x.closePath();x.fill();x.beginPath()}const p=px();f.msk=Float32Array.from({length:w*h},(_,i)=>p[i*4+3]>250?1:0)}
  const free=f.msk.slice();
  for(const d of st.decals)if(d.facade===fid&&kOf(d)>=0){const s=f.fk.get(kOf(d)),l=d.on?layer(d):null;let on=false;
    if(l?.c){const m=l.q*kbox(f,kOf(d)).m,a=l.c.getContext('2d').getImageData(0,0,l.c.width,l.c.height).data,W=l.c.width;for(let y=0;y<l.c.height&&!on;y+=8)for(let x=0;x<W&&!on;x+=8)on=a[(y*W+x)*4+3]>76&&s.t.some(t=>{const c=bary(t.p,s.u0+(l.b[0]+x)/m,s.v1-(l.b[1]+y)/m);return c&&Math.min(...c)>0})}
    US.set(d.id,on)}
  for(const d of st.decals.filter(d=>onWall(d,fid)).reverse()){let n=0;const l=d.on?layer(d):null;
    if(l&&l.c){x.clearRect(0,0,w,h);x.drawImage(l.c,l.b[0]*k,l.b[1]*k,l.c.width*k,l.c.height*k);const p=px(),m=.3*(d.op??1);for(let i=0;i<free.length;i++){const a=p[i*4+3]/255;if(!a||!free[i])continue;if(a*free[i]>m)n++;free[i]*=1-a}}
    US.set(d.id,n>=6)}
  document.querySelectorAll('.row').forEach(r=>{const d=st.decals.find(d=>d.id===r.dataset.id);if(d&&d.facade===fid)sign(r.querySelector('.off'),d)})}
function sign(e,d){const t=d.on?'Non utilisée dans le rendu 3D : recouverte, transparente ou hors du mur':'Non utilisée dans le rendu 3D : case décochée';e.hidden=US.get(d.id)!==false;e.title=t;e.setAttribute('aria-label',t)}
let ft=0;function live(fid){bake(fid,.4);clearTimeout(ft);ft=setTimeout(()=>bake(fid),180)}
/* Texture seule, aplatie */
function flat(d,max=1600){const ph=PH[d.photo];let[w,h]=d.tile||size(d.dst);const s=Math.min(64,max/Math.max(w,h)),c=mk(w*s|0,h*s|0),im=ph&&convex(d.src)?warp({...d,dst:[[0,h],[w,h],[w,0],[0,0]],feather:0,tile:null,op:1},ph,s,h,[0,0,c.width,c.height],mkI):null;if(im)c.getContext('2d').putImageData(im,0,0);return c}

/* Historique et enregistrement */
const snap=()=>JSON.stringify(st);let last='';
function commit(){const n=snap();if(n===last)return;und.push(last);if(und.length>80)und.shift();red=[];last=n;hist();try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),st:n}))}catch{}say(last===saved?'':'Modifications non enregistrées')}
/* Le bouton Enregistrer ressort tant que l'état affiché diffère de l'état enregistré */
function hist(){const w=last!==saved;$('save').classList.toggle('wait',w);$('save').title=w?'Modifications en attente (Ctrl+S)':'Tout est enregistré';$('undo').disabled=!und.length;$('redo').disabled=!red.length}
function go(a,b){if(!a.length)return;b.push(last);last=a.pop();st=JSON.parse(last);if(!cur())sel=null;hist();all();try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),st:last}))}catch{}say(last===saved?'':'Modifications non enregistrées')}
$('undo').onclick=()=>go(und,red);$('redo').onclick=()=>go(red,und);
const all=()=>{for(const f in F){shape(f);bake(f)}zform();names();list();form();C.form();C.refresh()};
$('save').onclick=async()=>{if(!admin)return;const t=Date.now(),s=snap();$('save').disabled=true;try{await post('save',{json:s,t});saved=s;hist();say('Enregistré à '+new Date(t).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'}));}
  catch(e){try{localStorage.setItem(KEY,JSON.stringify({t,st:s}));say((e.status===401?'Session expirée, reconnectez-vous':'Enregistrement impossible : '+e.message)+'. Brouillon gardé dans ce navigateur')}catch{say('Enregistrement impossible : exportez le projet')}}$('save').disabled=false};
const valid=o=>o&&Array.isArray(o.decals)&&(!o.geo||Object.entries(o.geo).every(([k,L])=>F[k]&&Array.isArray(L)&&L.every(p=>p.length>2&&p.every(a=>(a?.length===16||a?.length===13||a?.length===29)&&a.every(Number.isFinite)))))&&(!o.relief||Array.isArray(o.relief)&&o.relief.every(z=>F[z.f]&&[z.u0,z.v0,z.u1,z.v1,z.d,z.t??0].every(Number.isFinite)&&(!z.h||z.h in OPP)&&(z.k==null||Number.isFinite(z.k)&&z.k>0)&&(!z.m||Object.values(z.m).every(a=>(a?.length===2||a?.length===3)&&a.every(Number.isFinite)))&&(!z.x||z.x.every(a=>a?.length===2&&Number.isInteger(a[0])&&a[1]>0&&a[1]<1))&&(!z.r||Array.isArray(z.r))&&(!z.p||z.p.length===4&&z.p.every(Number.isFinite))))&&o.decals.every(d=>F[d.facade]&&[d.src,d.dst].every(q=>Array.isArray(q)&&q.length===4&&q.every(p=>p.length===2&&p.every(Number.isFinite))));
async function give(name,blob){  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();return true}
/* Projet complet : une archive qui se suffit à elle-même, relue par « Importer le projet » */
const enc=o=>new TextEncoder().encode(typeof o==='string'?o:JSON.stringify(o,null,1)),wait=()=>new Promise(r=>setTimeout(r,30));
async function source(p){const ref=(st.photos||[]).find(x=>x.id===p.id);
  try{const u=ref?.data||(ref?.asset?assetUrl(ref.asset):ref?'':'photos/'+p.id+'.jpg');if(u){const a=await fetch(u);if(a.ok){const b=new Uint8Array(await a.arrayBuffer()),t=b[0]===0xff?'jpg':b[0]===0x89?'png':b[8]===0x57?'webp':'';if(t)return[b,t]}}}catch{}
  return[new Uint8Array(await(await new Promise(r=>p.c.toBlob(r,'image/jpeg',.95))).arrayBuffer()),'jpg']}
async function flats(){const used={},fs=[];for(const d of st.decals){if(!PH[d.photo])continue;let n=slug(d.name)||'texture';used[n]=(used[n]||0)+1;if(used[n]>1)n+='_'+used[n];fs.push(['textures/'+n+'.png',await bytes(flat(d)),d.id])}return fs}
export async function project(){
  const photos=[],fs=[],lost=(st.photos||[]).filter(p=>!PH[p.id]).map(p=>p.name),seen={},uniq=n=>(seen[n]=(seen[n]||0)+1)>1?n+'_'+seen[n]:n;
  for(const p of Object.values(PH)){const[b,t]=await source(p),f='photos/'+uniq(slug(p.name)||'photo')+'.'+t;photos.push({id:p.id,name:p.name0||p.name,file:f,user:p.user?1:0,w:p.w,h:p.h});fs.push([f,b])}
  const tx=await flats(),etat={...clone(st),photos:(st.photos||[]).filter(p=>PH[p.id]).map(p=>({id:p.id,name:p.name}))};
  const g=new Uint8Array(await glb());
  fs.unshift(['LISEZMOI.txt',enc(`Projet « Résidence Petit Château/Chanzy »

projet.json : état complet (textures, position, taille, rotation, perspective, couleurs, ordre, zones découpées, élévations cotées, vue 3D)
modele/batiment_texture.glb : objet 3D final avec ses textures, pour Blender, Unity, Unreal…
modele/geometrie_origine.json : géométrie LiDAR d'origine, avant découpes
photos/ : photos sources, telles qu'utilisées par l'éditeur
textures/ : textures redressées, une image par texture

Pour reprendre le travail : « Importer le projet » dans l'éditeur, puis choisir ce fichier .zip.
`)],['projet.json',enc({format:'facades3d',version:1,date:new Date().toISOString(),etat,photos,textures:tx.map(([file,,id])=>({id,file})),vue:{position:cam.position.toArray(),cible:ctl.target.toArray()}})],['modele/batiment_texture.glb',g],['modele/geometrie_origine.json',enc(JSON.stringify({facades:M.facades.map(({id,name,w,h,line,pos,uv})=>({id,name,w,h,line,pos,uv})),step:M.step}))]);
  return{blob:zip([...fs,...tx.map(t=>t.slice(0,2))]),lost}}
$('jout').onclick=async()=>{const b=$('jout');b.disabled=true;say('Préparation du projet…');await wait();
  try{const{blob,lost}=await project(),d=new Date,n=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');if(await give('projet_facades_'+n+'.zip',blob))say(lost.length?'Projet exporté, sans la photo introuvable : '+lost.join(', '):'Projet exporté')}catch(e){console.error(e);say('Export impossible : '+e.message)}finally{b.disabled=false}};
export async function load(file){let o,pj=null,Z=null;const head=new Uint8Array(await file.slice(0,2).arrayBuffer());
  if(head[0]===0x50&&head[1]===0x4b){Z=await unzip(await file.arrayBuffer());const key=['projet.json','etat.json'].map(n=>[...Z.keys()].find(k=>k===n||k.endsWith('/'+n))).find(Boolean);if(!key)throw new Error('projet.json absent de l’archive');o=JSON.parse(new TextDecoder().decode(Z.get(key)));if(o.format==='facades3d'){pj=o;pj.root=key.slice(0,-'projet.json'.length);o=o.etat}}
  else o=JSON.parse(await file.text());
  if(!valid(o))throw new Error('contenu non reconnu');
  const have=st.photos||[],refs=[],lost=[];
  // les photos de départ retirées depuis de l'éditeur sont reprises de l'archive
  const list=[...(o.photos||[])];for(const m of pj?.photos||[])if(!PH[m.id]&&!list.some(x=>x.id===m.id))list.push({id:m.id,name:m.name});
  for(const p of list){const old=have.find(x=>x.id===p.id);if(PH[p.id]&&old){refs.push({...old,name:p.name});continue}
    const m=pj?.photos?.find(x=>x.id===p.id),b=m&&Z.get(pj.root+m.file);
    if(!b){if(p.data||p.asset){await extras([p]);refs.push(p);if(!PH[p.id])lost.push(p.name)}else lost.push(p.name);continue}
    const bl=new Blob([b],{type:m.file.endsWith('png')?'image/png':m.file.endsWith('webp')?'image/webp':'image/jpeg'}),ref={id:p.id,name:p.name};
    if(!PH[p.id])reg(p.id,p.name,await pic(URL.createObjectURL(bl)),{user:1});
    try{ref.asset=await upload(bl)}catch{ref.data=PH[p.id].c.toDataURL('image/jpeg',.8)}refs.push(ref)}
  setTool('');zs=null;sel=null;st={...o,photos:refs};LC.clear();modern();commit();all();
  const v=pj?.vue,ok=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);if(v&&ok(v.position)&&ok(v.cible)){cam.position.fromArray(v.position);ctl.target.fromArray(v.cible);ctl.update()}draw();return lost}
async function open_(f){say('Import du projet…');await wait();try{const l=await load(f);say(l.length?'Projet importé, photo introuvable : '+l.join(', '):'Projet importé, non enregistré')}catch(e){console.error(e);say('Import impossible : '+e.message)}}
$('jin').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)open_(f)};
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{document.querySelector('aside').dataset.tab=b.dataset.tab;document.querySelectorAll('#tabs button').forEach(x=>x.setAttribute('aria-selected',x===b))});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

/* Export GLB */
export async function glb(){const g=new THREE.Group;g.name='Batiment';
  for(const f of M.facades){bake(f.id);const M1=[[f.cv,slug(f.name)],...[...f.sk].map(([k,o])=>[o.cv,slug(f.name)+'_flanc_'+(k-999)])].map(([c,name])=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.name=name;t.userData.mimeType='image/jpeg';return new THREE.MeshStandardMaterial({map:t,roughness:1,metalness:0,side:2,name})}),m=new THREE.Mesh(f.mesh.geometry,M1[1]?M1:M1[0]);m.name=slug(f.name);g.add(m)}
  const s=new THREE.Mesh(step.geometry,new THREE.MeshStandardMaterial({color:0x6d747c,roughness:1,metalness:0,side:2,name:'decroches_toiture'}));s.name='decroches_toiture';g.add(s);
  return new GLTFExporter().parseAsync(g,{binary:true})}
const bytes=c=>new Promise(r=>c.toBlob(async b=>r(new Uint8Array(await b.arrayBuffer())),'image/png'));
$('glb').onclick=async()=>{const b=$('glb');b.disabled=true;say('Préparation du GLB…');await new Promise(r=>setTimeout(r,30));
  try{await give('batiment_texture.glb',new Blob([await glb()],{type:'model/gltf-binary'}));say('GLB exporté')}catch(e){console.error(e);say('Export impossible : '+e.message)}finally{b.disabled=false}};

/* Liste */
function thumb(c,d){const t=flat(d,68),x=c.getContext('2d');c.width=68;c.height=60;const k=Math.max(68/t.width,60/t.height);x.drawImage(t,(68-t.width*k)/2,(60-t.height*k)/2,t.width*k,t.height*k)}
function list(){const L=$('lst'),y=L.scrollTop;L.replaceChildren();
  for(const f of M.facades){const ds=st.decals.filter(d=>d.facade===f.id).reverse();const h=document.createElement('h2');h.textContent=f.name;L.append(h);
    for(const d of ds){const r=document.createElement('div');r.className='row'+(d.id===sel?' on':'');r.dataset.id=d.id;const c=mk(68,60),b=document.createElement('button'),k=document.createElement('input');thumb(c,d);
      b.className='n';b.textContent=d.name.includes('·')?d.name.split('·').slice(1).join('·').trim():d.name;b.onclick=()=>pick(d.id,true);b.title='Double-cliquer pour renommer';b.ondblclick=()=>rename(d.id,b);k.type='checkbox';k.checked=!!d.on;k.setAttribute('aria-label','Afficher '+d.name);k.onchange=()=>{d.on=k.checked?1:0;commit();bake(d.facade)};const e=document.createElement('span');e.className='off';e.setAttribute('role','img');e.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.900 4.240A9.100 9.100 0 0 1 12 4c7 0 10 8 10 8a13.200 13.200 0 0 1-1.670 2.680M6.610 6.610A13.500 13.500 0 0 0 2 12s3 8 10 8a9.700 9.700 0 0 0 5.390-1.610M14.120 14.120a3 3 0 1 1-4.240-4.240M2 2l20 20"/></svg>';sign(e,d);r.append(c,b,e,k);L.append(r)}
    if(!ds.length){const p=document.createElement('p');p.className='note';p.style.padding='0 14px';p.textContent='Aucune texture';L.append(p)}}
  L.scrollTop=y}
/* Renommage : texture dans la liste, photo source dans les réglages */
function rename(id,b){const d=st.decals.find(x=>x.id===id);if(!d)return;const i=document.createElement('input'),k=d.name.indexOf('·'),pre=k<0?'':d.name.slice(0,k).trim()+' · ';let done=false;
  i.className='ren';i.maxLength=80;i.value=b.textContent;i.setAttribute('aria-label','Nouveau nom');
  const end=ok=>{if(done)return;done=true;const v=i.value.trim();if(ok&&v&&v!==b.textContent){d.name=pre+v;b.textContent=v;commit();form()}i.replaceWith(b)};
  i.onblur=()=>end(true);i.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();end(e.key==='Enter')}};b.replaceWith(i);i.focus();i.select()}
function names(){for(const p of Object.values(PH)){p.name0??=p.name;p.name=st.names?.[p.id]||p.name0}opts()}
/* Flanc visé par la prochaine texture : { facade, k } */
let tf=null,lastS='';const srf=d=>d.facade+'|'+kOf(d),flk=k=>'Flanc '+(k-999);
function pick(id,fly){const o=cur();sel=id;if(o)bake(o.facade);document.querySelectorAll('.row').forEach(r=>{const on=r.dataset.id===id;r.classList.toggle('on',on);if(on&&!fly)r.scrollIntoView({block:'nearest'})});const d=cur();tf=null;if(d){if(fly&&lastS!==srf(d)){lastS=srf(d);lookAt({facade:d.facade,k:kOf(d)})}}form();if(pane){fit2();draw2()}draw()}

/* Réglages */
const mid=q=>[q.reduce((a,p)=>a+p[0],0)/4,q.reduce((a,p)=>a+p[1],0)/4],ang=q=>Math.atan2(q[1][1]-q[0][1],q[1][0]-q[0][0]);
const tr=(q,f)=>q.map(p=>f(p[0],p[1]).map(v=>Math.round(v*1e4)/1e4));
function rot(q,a){const[c,d]=mid(q),C=Math.cos(a),S=Math.sin(a);return tr(q,(x,y)=>[c+(x-c)*C-(y-d)*S,d+(x-c)*S+(y-d)*C])}
function sca(q,kx,ky,o=mid(q)){const a=ang(q),C=Math.cos(a),S=Math.sin(a);return tr(q,(x,y)=>{const X=((x-o[0])*C+(y-o[1])*S)*kx,Z=(-(x-o[0])*S+(y-o[1])*C)*ky;return[o[0]+X*C-Z*S,o[1]+X*S+Z*C]})}
const uBase=u=>band(u)<0?0:baseU(band(u));
function nums(){const d=cur();if(!d)return;const[c,e]=mid(d.dst),[w,h]=size(d.dst),v={x:c-uBase(c),y:e,w,h,r:ang(d.dst)*180/Math.PI};for(const k in v){const i=$('f-'+k);if(document.activeElement!==i)i.value=(Math.round(v[k]*100)/100)}}
function form(){const d=cur();$('ed').hidden=!d;$('ed').style.display=d?'grid':'none';$('none').hidden=!!d;$('hnd').hidden=!d;if(!d)$('rn').textContent='Rendu';$('dup').disabled=$('ext').disabled=$('del').disabled=$('rep').disabled=!d;if(!d)return;nums();$('f-name').value=d.name;$('rn').textContent='Rendu · '+d.name;opts();$('f-fac').value=srf(d);if($('f-fac').selectedIndex<0){$('f-fac').add(new Option('Flanc supprimé',srf(d)));$('f-fac').value=srf(d)}$('f-pname').value=PH[d.photo]?.name||'';for(const k of['lum','temp','op','feather','sky'])$('f-'+k).value=d[k];$('f-tile').checked=!!d.tile;$('tl').hidden=!d.tile;if(d.tile){$('f-tw').value=d.tile[0];$('f-th').value=d.tile[1]}}
const on=(i,ev,f)=>$(i).addEventListener(ev,f),chg=()=>{const d=cur();live(d.facade);over()};
for(const k of['x','y','w','h','r'])on('f-'+k,'input',()=>{const d=cur(),v=parseFloat($('f-'+k).value.replace(',','.'));if(!d||!Number.isFinite(v))return;const[c,e]=mid(d.dst),[w,h]=size(d.dst);
  if(k==='x')d.dst=tr(d.dst,(x,y)=>[x+v+uBase(c)-c,y]);if(k==='y')d.dst=tr(d.dst,(x,y)=>[x,y+v-e]);if(k==='w'&&v>=.1)d.dst=sca(d.dst,v/w,1);if(k==='h'&&v>=.1)d.dst=sca(d.dst,1,v/h);if(k==='r')d.dst=rot(d.dst,v*Math.PI/180-ang(d.dst));chg()});
for(const k of['x','y','w','h','r','lum','temp','op','feather','name','tw','th'])on('f-'+k,'change',()=>{commit();if(k==='name'||k==='lum'||k==='temp')list()});
for(const k of['lum','temp','op','feather'])on('f-'+k,'input',()=>{cur()[k]=+$('f-'+k).value;chg()});
on('f-name','input',()=>{cur().name=$('f-name').value});
on('f-sky','change',()=>{cur().sky=+$('f-sky').value;chg();commit()});
on('f-tile','change',()=>{const d=cur();d.tile=$('f-tile').checked?[2,2]:null;form();chg();commit()});
on('f-tw','input',()=>{const v=+$('f-tw').value;if(v>=.1){cur().tile[0]=v;chg()}});on('f-th','input',()=>{const v=+$('f-th').value;if(v>=.1){cur().tile[1]=v;chg()}});
on('f-fac','change',()=>{const d=cur(),o=d.facade,[i,k]=$('f-fac').value.split('|'),n=F[i],s=n.fk.get(+k),[c,e]=mid(d.dst),[a,b]=s?[(s.u0+s.u1)/2,(s.v0+s.v1)/2]:[n.w/2,Math.min(n.h/2,10)];if(+k>=0&&!s)return form();d.facade=i;d.dst=tr(d.dst,(x,y)=>[x-c+a,y-e+b]);bake(o);bake(i);commit();list();lookAt({facade:i,k:+k});form();fit2();draw2()});
on('f-pname','change',()=>{const d=cur();if(!d)return;const v=$('f-pname').value.trim(),n={...st.names};if(v)n[d.photo]=v;else delete n[d.photo];st.names=n;names();form();commit()});
const whole=p=>[[0,0],[p.w,0],[p.w,p.h],[0,p.h]];
let prop=false;$('square').setAttribute('aria-pressed','false');$('square').title='Proportionnel : en mode Taille, les coins gardent les proportions';$('square').onclick=()=>{prop=!prop;$('square').setAttribute('aria-pressed',prop)};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('square').disabled=mode==='persp';over()});
function ord(s){const d=cur(),A=st.decals,i=A.indexOf(d);let j=i+s;while(A[j]&&srf(A[j])!==srf(d))j+=s;if(!A[j])return;A.splice(i,1);A.splice(j,0,d);commit();bake(d.facade);list()}
$('up').onclick=()=>ord(1);$('down').onclick=()=>ord(-1);
const uid=()=>'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
function put(d){st.decals.push(d);sel=d.id;commit();bake(d.facade);list();pick(d.id)}
$('dup').onclick=()=>{const d=clone(cur());d.id=uid();d.name+=' (copie)';d.dst=tr(d.dst,(x,y)=>[x+.5,y]);put(d)};
function del(){const d=cur();if(!d)return;st.decals=st.decals.filter(x=>x!==d);LC.delete(d.id);sel=null;commit();bake(d.facade);list();form();if(pane)draw2()}
$('del').onclick=del;
/* Extraire : photo entière, ou zone recadrée et redressée à la définition de la photo */
function crop(d,adj,max=4096){const ph=PH[d.photo];if(!ph||!convex(d.src))return null;const[w,h]=d.tile||size(d.dst),[a,b]=size(d.src),s=Math.min(Math.max(a/w,b/h),max/Math.max(w,h)),c=mk(Math.round(w*s),Math.round(h*s)),o={...d,dst:[[0,h],[w,h],[w,0],[0,0]],feather:0,tile:null,op:1};if(!adj)Object.assign(o,{lum:1,temp:0,sky:0});
  const im=warp(o,ph,c.height/h,h,[0,0,c.width,c.height],mkI);if(!im)return null;c.getContext('2d').putImageData(im,0,0);return c}
function prev(id,c){const v=$(id).querySelector('canvas'),k=c?Math.min(1,480/Math.max(c.width,c.height)):1;v.width=c?Math.max(1,c.width*k):1;v.height=c?Math.max(1,c.height*k):1;if(c)v.getContext('2d').drawImage(c,0,0,v.width,v.height);$(id).querySelector('span').textContent=c?c.width+' × '+c.height+' px':'Indisponible';$(id).disabled=!c}
function exts(){const d=cur();if(!d)return;prev('x-full',PH[d.photo]?.c);prev('x-crop',crop(d,$('x-adj').checked))}
$('ext').onclick=()=>{if(!cur())return;exts();$('dext').showModal()};$('x-adj').onchange=exts;
async function extract(full){const d=cur(),c=d&&(full?PH[d.photo]?.c:crop(d,$('x-adj').checked));if(!c)return;const n=(slug(full?PH[d.photo].name:d.name)||'texture')+(full?'_entiere':'_redressee')+'.png';$('dext').close();say('Préparation du PNG…');
  try{if(await give(n,new Blob([await bytes(c)],{type:'image/png'})))say('Texture extraite')}catch(e){say('Extraction impossible : '+e.message)}}
$('x-full').onclick=()=>extract(true);$('x-crop').onclick=()=>extract(false);
function near(){const c=cur();if(c)return c.facade;const v=new THREE.Vector2(0,0),r=new THREE.Raycaster;r.setFromCamera(v,cam);const h=r.intersectObjects(M.facades.map(f=>f.mesh))[0];return h?h.object.userData.f:'chanzy'}
function create(p,o){const r=cur();if(repl&&r){repl=false;$('dadd').close();r.photo=p.id;r.src=whole(p);r.sky=0;form();bake(r.facade);commit();list();setPane('photo');return}
  // sur un flanc : il est couvert en entier par le centre de la photo, sans la déformer
  const c0=cur(),g=o?o.k>=0&&{facade:o.f,k:o.k}:tf||c0&&{facade:c0.facade,k:kOf(c0)},s=g&&F[g.facade].fk.get(g.k);if(s){const w=s.u1-s.u0,h=s.v1-s.v0,z=Math.min(p.w/w,p.h/h),x=(p.w-w*z)/2,y=(p.h-h*z)/2;$('dadd').close();const d={id:uid(),name:F[g.facade].name+' · '+flk(g.k)+', nouvelle texture',facade:g.facade,photo:p.id,src:[[x,y],[p.w-x,y],[p.w-x,p.h-y],[x,p.h-y]],dst:tr([[s.u0,s.v1],[s.u1,s.v1],[s.u1,s.v0],[s.u0,s.v0]],(a,b)=>[a,b]),lum:1,temp:0,feather:0,sky:0,tile:null,on:1,op:1};put(d);lookAt(g);return setPane('photo')}
  const f=F[o?.f||near()],w=6,h=6*p.h/p.w,c=o?.p[0]??f.w/2,e=o?.p[1]??Math.min(f.h/2,10);$('dadd').close();put({id:uid(),name:f.name+' · Nouvelle texture',facade:f.id,photo:p.id,src:whole(p),dst:[[c-w/2,e+h/2],[c+w/2,e+h/2],[c+w/2,e-h/2],[c-w/2,e-h/2]],lum:1,temp:0,feather:0,sky:0,tile:null,on:1,op:1});look(f.id);setPane('photo')}
let repl=false;const chooser=r=>{repl=r;$('dadd').querySelector('h2').textContent=r?'Photo de remplacement':'Photo à utiliser';const g=$('phs');g.replaceChildren(...Object.values(PH).map(p=>{const b=document.createElement('button'),i=mk(160,90);const k=Math.max(160/p.w,90/p.h);i.getContext('2d').drawImage(p.c,(160-p.w*k)/2,(90-p.h*k)/2,p.w*k,p.h*k);i.style.width='100%';const s=document.createElement('span');s.textContent=p.name;b.append(i,s);b.onclick=()=>create(p);return b}));$('dadd').showModal()};$('add').onclick=()=>chooser(false);$('rep').onclick=()=>{if(cur())chooser(true)};$('dadd').addEventListener('close',()=>{setTimeout(()=>{if(!$('dadd').open)repl=false})});
$('upl').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addPic(f)};
async function addPic(f,o){try{const u=URL.createObjectURL(f),im=await pic(u),id=uid(),name=f.name.replace(/\.\w+$/,''),p=reg(id,name,im,{user:1}),blob=await new Promise(r=>p.c.toBlob(r,'image/jpeg',.9)),ref={id,name};
    try{ref.asset=await upload(blob,f)}catch{ref.data=p.c.toDataURL('image/jpeg',.8)}(st.photos??=[]).push(ref);opts();create(p,o)}catch(x){say('Image illisible')}}
/* Glisser-déposer d'images : sur un mur, la texture se place au point de dépôt */
function spot(e){if($('dadd').open)return null;const inside=r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom,a=$('p3').getBoundingClientRect(),b=$('p2').getBoundingClientRect();
  if(pane==='flat'&&inside(b)){const k=base(),p=fr2(e.clientX-b.left,e.clientY-b.top,k);return p[0]>=0&&p[0]<=k.f.w&&p[1]>=0&&p[1]<=k.f.h?{f:k.f.id,p}:null}
  if(a.width<5||!inside(a))return null;rc.setFromCamera(new THREE.Vector2((e.clientX-a.left)/a.width*2-1,1-(e.clientY-a.top)/a.height*2),cam);const h=rc.intersectObjects(M.facades.map(f=>f.mesh))[0];if(!h)return null;const{f,k,p}=texAt(h);return{f:f.id,k,p}}
const hasFile=e=>!!e.dataTransfer&&[...e.dataTransfer.types].includes('Files'),dropOk=()=>admin&&$('load').hidden,dropUi=v=>document.body.classList.toggle('drop',v);
addEventListener('dragover',e=>{if(!hasFile(e))return;e.preventDefault();const ok=dropOk();e.dataTransfer.dropEffect=ok?'copy':'none';dropUi(ok)});
addEventListener('dragleave',e=>{if(!e.relatedTarget)dropUi(false)});
addEventListener('drop',async e=>{if(!hasFile(e))return;e.preventDefault();dropUi(false);if(!dropOk())return;const pz=[...e.dataTransfer.files].find(f=>/\.(zip|json)$/i.test(f.name));if(pz)return open_(pz);const fs=[...e.dataTransfer.files].filter(f=>f.type.startsWith('image/'));if(!fs.length)return say('Déposez un fichier image');const o=spot(e);for(const f of fs)await addPic(f,o)});
function opts(){$('f-fac').replaceChildren(...M.facades.flatMap(f=>[new Option(f.name,f.id+'|-1'),...[...f.fk].filter(([,s])=>s.a>.05).map(([k,s])=>new Option(f.name+' · '+flk(k)+' ('+fmt(s.u1-s.u0)+' × '+fmt(s.v1-s.v0)+' m)',f.id+'|'+k))]))}

/* Vue 2D : façade à plat ou photo source */
const V={flat:null,photo:null};let vk='';
const base=()=>{const d=cur();if(pane==='photo')return d&&PH[d.photo]?{k:'p'+d.photo,c:PH[d.photo].c,w:PH[d.photo].w,h:PH[d.photo].h}:null;const f=F[d?d.facade:near()];return{k:'f'+f.id,c:f.cv,w:f.cv.width,h:f.cv.height,f}};
function fit2(force){if(!pane)return;const b=base();if(!b)return;if(!force&&vk===pane+b.k)return;vk=pane+b.k;const r=$('p2').getBoundingClientRect(),z=Math.min(r.width/b.w,(r.height-40)/b.h)*.94;V[pane]={z,x:(r.width-b.w*z)/2,y:(r.height-b.h*z)/2}}
function draw2(){if(!pane)return;$('full').hidden=pane!=='photo'||!cur()||!PH[cur().photo];const c=$('c2'),r=$('p2').getBoundingClientRect(),dp=Math.min(2,devicePixelRatio);c.width=r.width*dp;c.height=r.height*dp;const x=c.getContext('2d'),b=base();$('tip2').textContent=pane==='photo'?(b?'Ronds : placer les 4 coins de la zone à redresser · carrés : déplacer tout un côté':'Choisissez d’abord une texture.'):'Glisser la texture pour la déplacer · fond : naviguer · molette : zoom';if(b){fit2();const v=V[pane];x.setTransform(dp*v.z,0,0,dp*v.z,dp*v.x,dp*v.y);x.drawImage(b.c,0,0)}over()}
const to2=(p,b)=>{const v=V[pane];const[x,y]=b.f?[p[0]*b.f.ppm,(b.f.h-p[1])*b.f.ppm]:p;return[x*v.z+v.x,y*v.z+v.y]};
const fr2=(x,y,b)=>{const v=V[pane],X=(x-v.x)/v.z,Yy=(y-v.y)/v.z;return b.f?[X/b.f.ppm,b.f.h-Yy/b.f.ppm]:[X,Yy]};
function setPane(p){const id=near(),co=p==='cote';if(co){setTool('');pick(null);p=''}pane=p;if(p&&tool)setTool('');document.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pane===(co?'cote':p)));if(co||C.open)C.toggle(co,id);$('p2').hidden=!p;$('views').classList.toggle('two',!!p);rs();const d=cur();if(d)lookAt({facade:d.facade,k:kOf(d)})}
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>setPane(b.dataset.pane));document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>C.open?C.face(b.dataset.cam):look(b.dataset.cam));$('topersp').onclick=()=>setPane('photo');
$('full').onclick=()=>{const d=cur(),p=d&&PH[d.photo];if(!p)return;d.src=whole(p);bake(d.facade);commit();list();draw2()};
$('wire').onclick=()=>{const v=!wires[0].visible;wires.forEach(w=>w.visible=v);$('wire').setAttribute('aria-pressed',v);draw()};
$('tex').onclick=()=>{const v=$('tex').getAttribute('aria-pressed')!=='true';$('tex').setAttribute('aria-pressed',v);M.facades.forEach(tint);draw()};

/* Poignées */
const el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p.append(e);return e};
let drag=null;
function over(){for(const w of['s3','s2']){const s=$(w);if(drag&&drag.w===w){paint(w,s);continue}s.replaceChildren();s._=null;paint(w,s)}}
const s3=v=>{const r=$('p3'),q=v.clone().project(cam);return q.z>1?null:[(q.x+1)/2*r.clientWidth,(1-q.y)/2*r.clientHeight]};
/* Contour du flanc visé */
function mark(s){const f=F[tf.facade],t=f.fk.get(tf.k);if(!t){tf=null;return}for(const c of faces(f))if(c.p[0][15]===tf.k){const P=c.q.map(a=>s3(Y(...a)));if(P.every(Boolean))el('path',{d:'M'+P.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L')+'Z',fill:'#ff5a36','fill-opacity':.3,stroke:'#ff5a36','stroke-width':1.5},s)}}
function paint(w,s){if(w==='s3'&&tool){s.replaceChildren();s._=null;zones(s);return}const d=cur();if(!d||(w==='s2'&&!pane)){s.replaceChildren();s._=null;if(w==='s3'&&tf)mark(s);return}
  const b=w==='s2'?base():null;if(w==='s2'&&(!b||!V[pane]))return;const photo=w==='s2'&&pane==='photo',q=photo?d.src:d.dst,f=F[d.facade],P=w==='s3'?p=>{const v=S3(f,p[0],p[1]);return v&&s3(v)}:p=>to2(p,b);
  if(!s._){const o=s._={};o.l=el('path',{fill:photo||w==='s2'?'transparent':'none',stroke:'#ff5a36','stroke-width':2.5,'stroke-linejoin':'round',class:w==='s2'?'h':'','data-h':'m'},s);o.h={};
    const add=(k,sh)=>{const g=el('g',{class:'h','data-h':k},s);el('circle',{r:17,fill:'transparent'},g);if(sh==='c')el('circle',{r:7.5,fill:'#fff',stroke:'#ff5a36','stroke-width':3},g);if(sh==='s')el('rect',{x:-5,y:-5,width:10,height:10,fill:'#ff5a36',stroke:'#fff','stroke-width':2},g);if(sh==='m'){el('circle',{r:12,fill:'#ff5a36',stroke:'#fff','stroke-width':2},g);el('path',{d:'M-7 0H7M0-7V7M-7 0l2.5-2.5M-7 0l2.5 2.5M7 0L4.500-2.5M7 0L4.500 2.500M0-7l-2.500 2.500M0-7l2.500 2.500M0 7l-2.500-2.500M0 7l2.500-2.500',stroke:'#fff','stroke-width':1.6,fill:'none'},g)}if(sh==='r'){el('circle',{r:8,fill:'#1d242c',stroke:'#fff','stroke-width':2},g);el('path',{d:'M-3.500 1a3.500 3.500 0 1 1 2 2.500',stroke:'#fff','stroke-width':1.500,fill:'none'},g)}o.h[k]=g};
    for(let i=0;i<4;i++){add('e'+i,'s');add('c'+i,'c')}add('m','m');if(!photo)add('r','r')}
  const o=s._,pts=[];for(let i=0;i<4;i++)for(let t=0;t<30;t++)pts.push(P([lerp(q[i][0],q[(i+1)%4][0],t/30),lerp(q[i][1],q[(i+1)%4][1],t/30)]));
  o.l.setAttribute('d',pts.some(p=>!p)?'':'M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')+'Z');
  const pos=(k,p)=>{const g=o.h[k];if(!g)return;p?(g.setAttribute('transform',`translate(${p[0]} ${p[1]})`),g.style.display=''):g.style.display='none'};
  for(let i=0;i<4;i++){pos('c'+i,P(q[i]));const n=q[(i+1)%4];pos('e'+i,P([(q[i][0]+n[0])/2,(q[i][1]+n[1])/2]))}pos('m',P(mid(q)));
  if(!photo){const m=[(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2],a=P(m),c=P(mid(q));if(a&&c){const l=Math.hypot(a[0]-c[0],a[1]-c[1])||1;pos('r',[a[0]+(a[0]-c[0])/l*30,a[1]+(a[1]-c[1])/l*30])}}}
const rc=new THREE.Raycaster,pl=new THREE.Plane;
function uv3(e,f,loose){const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObject(f.mesh)[0],d=cur(),n=d?kOf(d):-1,t=h&&texAt(h);
  if(n>=0){if(t?.k===n)return t.p;const s=f.fk.get(n);if(!s)return null;const u=(s.u0+s.u1)/2,g=(s.v0+s.v1)/2,[a,b,k]=[[u,g],[u+.05,g],[u,g+.05]].map(p=>K3(f,...p)),v=new THREE.Vector3;pl.setFromCoplanarPoints(a,b,k);if(!rc.ray.intersectPlane(pl,v))return null;v.sub(a);b.sub(a);k.sub(a);return[u+v.dot(b)/b.lengthSq()*.05,g+v.dot(k)/k.lengthSq()*.05]}
  if(t)return t.m;if(!loose)return null;
  const[c,g]=mid(d.dst),o=P3(f,c,g),a=S3(f,c,g),b=P3(f,c+.5,g).sub(o).add(a),k=P3(f,c,g+.5).sub(o).add(a),v=new THREE.Vector3;pl.setFromCoplanarPoints(a,b,k);if(!rc.ray.intersectPlane(pl,v))return null;v.sub(a);return[c+v.dot(b.clone().sub(a).normalize()),g+v.dot(k.clone().sub(a).normalize())]}
function at(w,e){if(w==='s3')return uv3(e,F[cur().facade],true);const r=$('p2').getBoundingClientRect();return fr2(e.clientX-r.left,e.clientY-r.top,base())}
for(const w of['s3','s2'])$(w).addEventListener('pointerdown',e=>{const h=e.target.closest('[data-h]');if(!h||!cur()||e.button)return;const p=at(w,e);if(!p)return;e.preventDefault();e.stopPropagation();const photo=w==='s2'&&pane==='photo';drag={w,h:h.dataset.h,p,photo,q:clone(photo?cur().src:cur().dst),id:e.pointerId};$(w).setPointerCapture(e.pointerId);ctl.enabled=false});
for(const w of['s3','s2']){$(w).addEventListener('pointermove',e=>{if(!drag||drag.w!==w||e.pointerId!==drag.id)return;const d=cur(),p=at(w,e);if(!d||!p)return;const{q,h,photo}=drag,dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];let n;
    if(h==='m')n=tr(q,(x,y)=>[x+dx,y+dy]);
    else if(h==='r'){const[c,g]=mid(q);let a=Math.atan2(p[1]-g,p[0]-c)-Math.atan2(drag.p[1]-g,drag.p[0]-c);if(e.shiftKey)a=Math.round(a/(Math.PI/36))*Math.PI/36;n=rot(q,a)}
    else{const i=+h[1];if(photo&&h[0]==='e'){/* côté du recadrage : reste parallèle, ses coins glissent le long des côtés voisins */
        const j=(i+1)%4,N=[q[j][1]-q[i][1],q[i][0]-q[j][0]],t=dx*N[0]+dy*N[1];n=clone(q);for(const[a,b]of[[i,(i+3)%4],[j,(i+2)%4]]){const v=[q[b][0]-q[a][0],q[b][1]-q[a][1]],s=Math.min(.98,t/(v[0]*N[0]+v[1]*N[1]));n[a]=[q[a][0]+v[0]*s,q[a][1]+v[1]*s].map(c=>Math.round(c*1e4)/1e4)}}
      else if(h[0]==='c'&&(photo||mode==='persp')){n=clone(q);n[i]=[q[i][0]+dx,q[i][1]+dy]}
      else{const a=ang(q),C=Math.cos(a),S=Math.sin(a),X=dx*C+dy*S,Z=-dx*S+dy*C,o=h[0]==='c'?q[(i+2)%4]:[(q[(i+2)%4][0]+q[(i+3)%4][0])/2,(q[(i+2)%4][1]+q[(i+3)%4][1])/2],me=h[0]==='c'?q[i]:[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2];
        const vx=(me[0]-o[0])*C+(me[1]-o[1])*S,vz=-(me[0]-o[0])*S+(me[1]-o[1])*C;let kx=h[0]==='e'&&i%2===0?1:(vx+X)/vx,kz=h[0]==='e'&&i%2===1?1:(vz+Z)/vz;if((e.shiftKey||prop)&&h[0]==='c')kx=kz=(kx+kz)/2;n=sca(q,Math.max(.02,kx),Math.max(.02,kz),o)}}
    if(n&&convex(n)){d[photo?'src':'dst']=n;nums();live(d.facade);over()}});
  for(const ev of['pointerup','pointercancel'])$(w).addEventListener(ev,()=>{if(!drag||drag.w!==w)return;const ph=drag.photo;drag=null;ctl.enabled=true;commit();if(ph)list();over()})}
/* Sélection au clic, navigation 2D */
function hit(fid,p){for(let i=st.decals.length-1;i>=0;i--){const d=st.decals[i];if(d.facade!==fid||!d.on)continue;let s=0,ok=true;for(let j=0;j<4;j++){const a=d.dst[j],b=d.dst[(j+1)%4],k=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(s&&k*s<0)ok=false;s=s||k}if(ok)return d.id}return null}
let dn=null;$('c3').addEventListener('pointerdown',e=>dn=[e.clientX,e.clientY]);
$('c3').addEventListener('pointerup',e=>{if(!admin||tool||!dn||e.button||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>5)return;const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObjects(grp.children)[0];if(!h||!h.object.userData.f)return pick(null);const{f,k,p}=texAt(h),i=hit(f.id,p);pick(i);if(k>=0&&!i){tf={facade:f.id,k};lastS='';over();say(flk(k)+' choisi : déposez une photo dessus, ou « Ajouter une texture »')}});
/* Relief : zones découpées dans un plan puis décalées selon sa normale */
const relief=()=>st.relief??[],zcur=()=>relief().find(z=>z.id===zs),r05=n=>Math.round(n*20)/20,lim=(n,a,b)=>Math.max(a,Math.min(b,n)),fmt=n=>n.toLocaleString('fr',{maximumFractionDigits:2});
const bends=f=>{if(!f.line)return[0,f.w];if(!f.S)P3(f,0,0);return f.S};
/* Flancs : faces inscrites par « Appliquer » entre deux pans décalés. Chacun a son repère à plat, rangé à droite du mur par bandes de 200 m : u de 1000 + 200 i - 50 à + 150, rang 1000 + i.
   Leurs sommets portent 13 valeurs de plus : normale, axe u, axe v, origine selon ces axes et la normale, rang du pan de mur dont ils prolongent la texture */
const band=u=>u<500?-1:Math.floor((u-950)/200),baseU=i=>1000+200*i;
function bands(f){const G=st.geo?.[f.id];if(!G)return new Map;if(f.bd?.G===G)return f.bd.m;const m=new Map;for(const p of G){const a=p[0];if(a.length<29)continue;let b=m.get(a[15]);if(!b)m.set(a[15],b={ax:[a.slice(16,19),a.slice(19,22),a.slice(22,25)],o:a.slice(25,28),u0:1e9,v0:1e9,u1:-1e9,v1:-1e9});for(const v of p){b.u0=Math.min(b.u0,v[3]);b.u1=Math.max(b.u1,v[3]);b.v0=Math.min(b.v0,v[4]);b.v1=Math.max(b.v1,v[4])}}f.bd={G,m};return m}
/* Normale, axe u et axe v d'un pan de mur ou d'un flanc */
const axes=(f,k)=>{if(k>=1000)return bands(f).get(k)?.ax||[[0,0,1],[1,0,0],[0,1,0]];const N=nrm(f,k);return f.line?[N,[-N[1],N[0],0],[0,0,1]]:[N,[1,0,0],[0,1,0]]};
const seg=(f,u)=>{if(band(u)>=0)return 1000+band(u);const S=bends(f);let k=0;while(k<S.length-2&&u>S[k+1])k++;return k};
const nrm=(f,k)=>{if(k>=1000)return axes(f,k)[0];if(!f.line)return[0,0,1];const a=f.line[k],b=f.line[k+1],l=dist(a,b);return[(b[1]-a[1])/l,(a[0]-b[0])/l,0]};
function clip(p,ax,c){const lo=[],hi=[],D=v=>{const n=v[ax]-c;return Math.abs(n)<.002?0:n};p.forEach((a,i)=>{const b=p[(i+1)%p.length],x=D(a),y=D(b);if(x<=0)lo.push(a);if(x>=0)hi.push(a);if(x*y<0){const m=a.map((n,j)=>lerp(n,b[j],x/(x-y)));m[ax]=c;lo.push(m);hi.push(m)}});
  if(p.every(v=>D(v)<=0))return[p];if(p.every(v=>D(v)>=0))return[p];return[lo,hi].filter(q=>q.length>2)}
/* Couper les morceaux le long du segment a-b ; les voisins reçoivent les mêmes points, pour rester jointifs */
function slit(L,a,b){const l=dist(a,b),x=(b[0]-a[0])/l,y=(b[1]-a[1])/l,off=v=>{const n=(v[3]-a[0])*y-(v[4]-a[1])*x;return Math.abs(n)<.002?0:n},pos=v=>(v[3]-a[0])*x+(v[4]-a[1])*y,N=[];
  const R=L.flatMap(p=>{const D=p.map(off);if(D.every(d=>d<=0)||D.every(d=>d>=0))return[p];const lo=[],hi=[],on=[],new_=[];p.forEach((v,i)=>{const j=(i+1)%p.length,d=D[i],e=D[j];if(d<=0)lo.push(v);if(d>=0)hi.push(v);if(!d)on.push(pos(v));if(d*e<0){const m=v.map((n,k)=>lerp(n,p[j][k],d/(d-e)));lo.push(m);hi.push(m);on.push(pos(m));new_.push(m)}});
    if(Math.min(l,Math.max(...on))-Math.max(0,Math.min(...on))<.01)return[p];N.push(...new_);return[lo,hi].filter(q=>q.length>2)});
  return N.length?knit(R,N):R}
/* Donner aux morceaux R les points N posés sur leurs bords */
function knit(R,N){const at=v=>v.length>8?v.slice(8,11):v.slice(0,3),d3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  return R.map(p=>p.flatMap((v,i)=>{const w=p[(i+1)%p.length],A=at(v),B=at(w),k=d3(A,B);return[v,...N.map(n=>[n,d3(A,at(n)),d3(B,at(n))]).filter(([,s,t])=>s>.001&&t>.001&&s+t-k<1e-5).sort((x,y)=>x[1]-y[1]).filter((x,i,l)=>!i||x[1]-l[i-1][1]>.001).map(x=>v.map((n,j)=>lerp(n,w[j],x[1]/k)))]}))}
/* Couper à la valeur c les seuls morceaux retenus par need */
function clipIn(P,ax,c,need){const N=[],R=P.flatMap(p=>{if(!need(p))return[p];const r=clip(p,ax,c);if(r.length>1)N.push(...r.flat().filter(a=>a[ax]===c&&!p.includes(a)));return r});return N.length?knit(R,N):R}
/* Triangles d'un polygone convexe : sans triangle plat quand un bord porte des points intermédiaires. Un polygone gauche garde son éventail, qui définit sa forme */
function trio(q,c){const n=q.length,F0=()=>q.slice(2).map((_,i)=>[0,i+1,i+2]);if(n<4||q.some(a=>off3(c,a)>.001))return F0();
  const sq=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2,B=q.map(()=>[]),K=q.map(()=>[]),ql=(a,b,d)=>{const x=sq(a,b),y=sq(b,d),z=sq(d,a);return(4*x*z-(x+z-y)**2)/(Math.max(x,y,z)**2||1)};
  for(let l=1;l<n;l++)for(let i=0;i+l<n;i++){const j=i+l;B[i][j]=l<2?9:-1;for(let k=i+1;k<j;k++){const v=Math.min(B[i][k],B[k][j],ql(q[i],q[k],q[j]));if(v>B[i][j]){B[i][j]=v;K[i][j]=k}}}
  const T=[],go=(i,j)=>{if(j-i<2)return;const k=K[i][j];T.push([i,k,j]);go(i,k);go(k,j)};go(0,n-1);return T}
/* Sélection de plans : morceaux de mur (triangles recoupés par les zones), regroupés par plan contigu */
let ks=[],hv=[],hm=null,kf=[],kb=[],nz=null; // ks : sélection affinée ; kf : morceaux entiers ; kb : cadre par façade ; nz : rectangle qui vient d'être tracé
const glowM=o=>{const m=new THREE.Mesh(new THREE.BufferGeometry,new THREE.MeshBasicMaterial({color:0xff5a36,transparent:true,opacity:o,side:2,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.add(new THREE.LineSegments(new THREE.BufferGeometry,new THREE.LineBasicMaterial({color:0xff5a36})));m.visible=false;m.renderOrder=1;sc.add(m);return m},hovM=glowM(.25),selM=glowM(.5);
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/* st.geo[façade] : forme appliquée par « Appliquer », qui remplace celle du modèle. Polygones de sommets [x, y, z, u, v (place sur le mur actuel), u', v', saillie (vus de face), x, y, z du mur d'origine, déplacement du mur au bord selon u et v, u, v d'origine, rang du pan de mur].
   Les flancs ont 29 valeurs (voir band). 13 valeurs : ancien format, où u, v sont ceux d'origine ; modern() le recale */
function tris(f){const G=st.geo?.[f.id];if(G)return G;if(!f.base){f.base=[];for(let i=0;i<f.pos.length/3;i+=3)f.base.push([0,1,2].map(j=>{const n=i+j;return[f.pos[n*3],f.pos[n*3+1],f.pos[n*3+2],f.uv[n*2]*f.w,f.uv[n*2+1]*f.h]}))}return f.base}
const mkc=(f,p,q)=>{const n=[0,0,0];q.forEach((a,i)=>{const b=q[(i+1)%q.length];for(let j=0;j<3;j++)n[j]+=(a[(j+1)%3]-b[(j+1)%3])*(a[(j+2)%3]+b[(j+2)%3])});const l=Math.hypot(...n),N=n.map(v=>v/(l||1)),uv=p.map(a=>[a[3],a[4]]);
  return{f,p,q,uv,a:l/2,n:N,o:dot3(N,q[0]),c:[0,1].map(j=>uv.reduce((s,a)=>s+a[j],0)/uv.length)}};
const faces=f=>f.pc??=tris(f).map(p=>mkc(f,p,p));
function inP(p,u,v,e=0){const U=p.map(a=>a[0]),W=p.map(a=>a[1]);if(u<Math.min(...U)-e||u>Math.max(...U)+e||v<Math.min(...W)-e||v>Math.max(...W)+e)return false;let s=0;
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],k=((b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]))/(dist(a,b)||1);if(Math.abs(k)<=e)continue;if(s&&k*s<0)return false;s=k}return true}
const inZ=(z,u,v,e=0)=>z.P?z.P.some(p=>inP(p,u,v,e)):u>z.u0-e&&u<z.u1+e&&v>z.v0-e&&v<z.v1+e;
const cuts=(z,i)=>z.P?z.P.flatMap(p=>p.flatMap((a,j)=>Math.abs(a[i]-p[(j+1)%p.length][i])<.002?[a[i]]:[])):i?[z.v0,z.v1]:[z.u0,z.u1];
const kin=z=>z.g?relief().filter(x=>x.g===z.g):[z];
/* Inclinaison : z.t en degrés (positif : le bord libre sort du mur), z.h bord fixe (b bas, t haut, l gauche, r droite).
   z.k : longueur de la face penchée / longueur d'origine ; absent, le bord libre reste aligné avec le mur */
const hinge=z=>z.h||'b',RAD=Math.PI/180;
function arm(z){const h=hinge(z),K=h==='b'||h==='t'?kin(z).filter(x=>band(x.u0)===band(z.u0)):[z],u0=z.u0,u1=z.u1,v0=Math.min(...K.map(x=>x.v0)),v1=Math.max(...K.map(x=>x.v1));
  return{len:h==='b'||h==='t'?v1-v0:u1-u0,at:(u,v)=>h==='b'?v-v0:h==='t'?v1-v:h==='l'?u-u0:u1-u}}
const ratio=z=>z.k||1/Math.cos((z.t||0)*RAD);
/* Sommets d'une zone : boucles de son contour, sans les points alignés */
const LP=new WeakMap;
function loops(z){if(!z.P){const{b,t}=border(z);return[[b[0],b.at(-1),t.at(-1),t[0]]]}if(LP.has(z.P))return LP.get(z.P);
  const k=a=>a.map(n=>Math.round(n*200)).join(),area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2,E=new Map,R=[];
  for(const p of z.P){const q=area(p)<0?p.slice().reverse():p;q.forEach((a,i)=>{const b=q[(i+1)%q.length],x=k(a),y=k(b);if(x!==y&&!E.delete(y+'|'+x))E.set(x+'|'+y,[a,b])})}
  while(E.size){let[n,e]=E.entries().next().value,l=[];while(e){E.delete(n);l.push(e[0]);const to=k(e[1])+'|';n=[...E.keys()].find(x=>x.startsWith(to));e=n&&E.get(n)}
    for(let i=0;i<l.length&&l.length>2;)seg2(l[i],l.at(i-1),l[(i+1)%l.length])[0]<(z.w?.002:.01)?(l.splice(i,1),i=Math.max(0,i-1)):i++;if(l.length>2&&Math.abs(area(l))>.01)R.push(l)}
  LP.set(z.P,R);return R}
/* Distance d'un point à un segment, et position le long de celui-ci */
function seg2(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=lim(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);return[dist(p,[a[0]+x*t,a[1]+y*t]),t]}
/* Sommets modifiables : ceux du contour (clé = rang) et ceux ajoutés, z.x = [[rang de l'arête, position 0 à 1]] (clé = 'x' + rang) ; z.r : clés des sommets supprimés */
function outline(z){let n=0;return loops(z).map(l=>{const o=n;n+=l.length;return l.flatMap((a,i)=>{const b=l[(i+1)%l.length];return[{a,k:''+(o+i)},...(z.x||[]).flatMap(([e,t],j)=>e===o+i?[{a:[lerp(a[0],b[0],t),lerp(a[1],b[1],t)],k:'x'+j,t}]:[]).sort((p,q)=>p.t-q.t)]}).map(p=>({...p,off:!!z.r?.includes(p.k)}))})}
/* Coupes nécessaires pour que le mur ait un point à chaque sommet ajouté */
const cutsX=(z,i)=>{const L=z.x?loops(z).flatMap(l=>l.map((a,j)=>[a,l[(j+1)%l.length]])):[];return(z.x||[]).flatMap(([e,t])=>{const[a,b]=L[e]||[];return a&&(Math.abs(a[0]-b[0])>.002?0:1)===i?[lerp(a[i],b[i],t)]:[]})};
/* Arêtes entre sommets gardés, avec les points du contour qu'elles enjambent */
function edges(l){const V=l.flatMap((p,i)=>p.off?[]:[i]);return V.map((i,n)=>{const j=V[(n+1)%V.length],w=[l[i]];for(let q=(i+1)%l.length;q!==j;q=(q+1)%l.length)w.push(l[q]);w.push(l[j]);const s=[0];for(let q=1;q<w.length;q++)s.push(s[q-1]+dist(w[q].a,w[q-1].a));return{w,s:s.map(v=>v/(s.at(-1)||1))}})}
/* Déplacement déjà appliqué à la façade (st.geo) en un point de la zone : [selon u, selon v, saillie] */
function done(z,[u,v]){const G=st.geo?.[z.f];if(!G)return[0,0,0];const iu=u+Math.sign((z.u0+z.u1)/2-u)*.02,iv=v+Math.sign((z.v0+z.v1)/2-v)*.02,uv=p=>p.map(a=>[a[3],a[4]]),p=G.find(p=>inP(uv(p),iu,iv)&&inP(uv(p),u,v,.01))||G.find(p=>inP(uv(p),iu,iv));if(!p)return[0,0,0];const L=q=>q.length===29?[0,0,dot3(q.slice(16,19),q)-q[27]]:[q[5]-q[3],q[6]-q[4],q[7]],e=p.find(a=>dist([a[3],a[4]],[u,v])<.008);if(e)return L(e);
  let m=0,T=1;for(let i=1;i<p.length-1;i++){const[a,b,d]=[p[0],p[i],p[i+1]],k=(b[3]-a[3])*(d[4]-a[4])-(b[4]-a[4])*(d[3]-a[3]);if(Math.abs(k)>Math.abs(m)){m=k;T=i}}
  const[a,b,d]=[p[0],p[T],p[T+1]],s=((u-a[3])*(d[4]-a[4])-(v-a[4])*(d[3]-a[3]))/m,t=((b[3]-a[3])*(v-a[4])-(b[4]-a[4])*(u-a[3]))/m,[x,y,w]=[L(a),L(b),L(d)];return x.map((n,i)=>n+(y[i]-n)*s+(w[i]-n)*t)}
/* z.m : sommets déplacés dans le plan de la face, { clé du sommet : [du, dv] }, et selon la normale du mur s'ils sont aplatis, [du, dv, dn] ; le reste de la face suit (coordonnées de valeur moyenne) */
function warpZ(z){if(!z.m&&!z.r?.length)return()=>[0,0,0];const L=outline(z).map(l=>{const D=new Map(l.map(p=>[p,[0,1,2].map(i=>z.m?.[p.k]?.[i]||0)]));
    if(l.some(p=>p.off))for(const{w,s}of edges(l)){const A=w[0],B=w.at(-1),end=(p,d)=>{const g=done(z,p.a);return[p.a[0]+g[0]+d[0],p.a[1]+g[1]+d[1],g[2]+d[2]]},ea=end(A,D.get(A)),eb=end(B,D.get(B));for(let q=1;q<w.length-1;q++){const o=end(w[q],[0,0,0]);D.set(w[q],o.map((n,i)=>lerp(ea[i],eb[i],s[q])-n))}} // un sommet supprimé rejoint l'arête qui relie ses voisins
    return l.map(p=>[p.a,D.get(p)])});
  return(u,v)=>{const p=[u,v];let W=0,x=0,y=0,n=0;for(const l of L)for(let i=0;i<l.length;i++){const[a,A]=l[i],[b,B]=l[(i+1)%l.length],[d,t]=seg2(p,a,b);if(d<.012)return A.map((a,i)=>lerp(a,B[i],t));
      const ax=a[0]-u,ay=a[1]-v,bx=b[0]-u,by=b[1]-v,k=Math.tan(Math.atan2(ax*by-ay*bx,ax*bx+ay*by)/2),wa=k/Math.hypot(ax,ay),wb=k/Math.hypot(bx,by);W+=wa+wb;x+=wa*A[0]+wb*B[0];y+=wa*A[1]+wb*B[1];n+=wa*A[2]+wb*B[2]}
    return[x/W,y/W,n/W]}}
/* Pousser une face entraîne les bords des flancs et des murs voisins, qui s'allongent ou raccourcissent dans leur plan. Sinon (voisin d'un autre plan, coupe au milieu d'un bord), un nouveau flanc se crée.
   R : morceaux avec sommets d'avant (p) et d'après (q) */
function glue(R,key){if(!R.some(r=>r.k>=1000))return R;const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>Math.hypot(...a),eq=(a,b)=>len(sub(a,b))<.001,D=R.map(r=>r.p.map((a,j)=>{const d=sub(r.q[j],a);return len(d)>.001?d:null}));if(!D.some(d=>d.some(Boolean)))return R;
  const C=R.map(r=>mkc(null,r.p,r.p)),K=R.map(r=>r.p.map(key)),V=new Map,E=new Map,add=(m,k,x)=>m.has(k)?m.get(k).push(x):m.set(k,[x]),ek=(a,b)=>a<b?a+'|'+b:b+'|'+a,nx=(i,j,d)=>(j+d+K[i].length)%K[i].length;K.forEach((l,i)=>l.forEach((k,j)=>{add(V,k,[i,j]);add(E,ek(k,l[nx(i,j,1)]),i)}));
  // les murs ne sont pas parfaitement d'équerre : le sommet poussé glisse dans le plan de ses voisins, à la même distance
  for(const L of V.values()){const mv=L.filter(([i,j])=>D[i][j]);if(!mv.length||mv.length===L.length||!L.some(([i])=>R[i].k>=1000))continue;const d=D[mv[0][0]][mv[0][1]],l=len(d),n=d.map(x=>x/l),M=[];if(mv.some(([i,j])=>!eq(D[i][j],d)))continue;
    for(const[i,j]of L)if(!D[i][j]&&C[i].a>1e-4&&Math.abs(dot3(C[i].n,n))<.12&&!M.some(m=>Math.abs(dot3(m,C[i].n))>.99999))M.push(C[i].n);if(!M.length||M.length>2||M.every(m=>Math.abs(dot3(m,d))<1e-5))continue;
    const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],a=M[0],b=M[1]||X(n,a),e=dot3(b,M[1]?[0,0,0]:d),v=dot3(n,X(a,b));if(Math.abs(v)<.3)continue;const x=X(a,b).map((c,i)=>(c*l+X(n,a)[i]*e)/v);if(len(sub(x,d))>.2*l)continue;
    for(const[i,j]of mv){const r=R[i],q=r.q[j],c=sub(x,d);r.q[j]=[q[0]+c[0],q[1]+c[1],q[2]+c[2],q[3],q[4],q[5]+dot3(r.W[1],c),q[6]+dot3(r.W[2],c),q[7]+dot3(r.W[0],c),...q.slice(8)];D[i][j]=x}}
  const ban=new Set,proj=(r,a)=>[dot3(r.ax[1],a),dot3(r.ax[2],a)];
  for(let turnN=0;turnN<12;turnN++){const g=K.map(l=>l.map(()=>[])),has=(i,j,d)=>D[i][j]&&eq(D[i][j],d)||g[i][j].some(x=>eq(x,d));
    K.forEach((l,i)=>{if(!ban.has(i))l.forEach((k,j)=>{for(const[a,b]of V.get(k)){const d=D[a][b];if(a!==i&&d&&(R[i].k>=1000||R[a].k>=1000)&&!has(i,j,d)&&(C[i].a<1e-5||Math.abs(dot3(d,C[i].n))<.001+.002*len(d)))g[i][j].push(d)}})});
    // un sommet ne suit que si tout ce qui touche ses bords suit aussi
    for(let n=1;n;){n=0;g.forEach((l,i)=>l.forEach((L,j)=>{const ok=L.filter(d=>[1,-1].every(s=>{const w=nx(i,j,s),e=sub(R[i].p[w],R[i].p[j]),x=[e[1]*d[2]-e[2]*d[1],e[2]*d[0]-e[0]*d[2],e[0]*d[1]-e[1]*d[0]];if(len(x)<=.002*len(e)*len(d))return true;
        return E.get(ek(K[i][j],K[i][w])).every(a=>{if(a===i)return true;const y=K[a].indexOf(K[i][j]),z=K[a].indexOf(K[i][w]);return has(a,y,d)&&(has(i,w,d)||!(D[a][z]&&eq(D[a][z],d)))})}));if(ok.length<L.length){g[i][j]=ok;n=1}}))}
    const N=R.map((r,i)=>g[i].some(l=>l.length)?{...r,q:r.q.map((a,j)=>{if(!g[i][j].length)return a;const d=g[i][j].reduce((s,x)=>s.map((n,k)=>n+x[k]),[0,0,0]);return[a[0]+d[0],a[1]+d[1],a[2]+d[2],a[3],a[4],(a[5]??a[3])+dot3(r.W[1],d),(a[6]??a[4])+dot3(r.W[2],d),(a[7]??0)+dot3(r.W[0],d),...a.slice(8)]})}:r);
    // morceaux retournés ou creux : leur plan est repavé d'après son contour
    const bad=(r,i)=>{if(N[i]===R[i]||C[i].a<1e-5)return false;const s=Math.sign(areaP(r.p.map(a=>proj(r,a)))),q=r.q.map(a=>proj(r,a));return s*areaP(q)<-1e-5||Math.abs(areaP(q))>1e-5&&q.some((a,j)=>s*turn(q.at(j-1),a,q[(j+1)%q.length])<-1e-4)},gone=new Set,extra=[],done=new Set;let fail=false;
    for(let i=0;i<N.length&&!fail;i++){if(gone.has(i)||done.has(i)||!bad(N[i],i))continue;const G=[i],r=R[i];for(const a of G)K[a].forEach((k,j)=>{const k2=K[a][nx(a,j,1)];for(const b of E.get(ek(k,k2)))if(!G.includes(b)&&!gone.has(b)&&R[b].k===r.k&&R[b].w===r.w&&dot3(C[b].n,C[a].n)>.999&&[k,k2].every(x=>eq(D[a][K[a].indexOf(x)]||[0,0,0],D[b][K[b].indexOf(x)]||[0,0,0])))G.push(b)});
      const H=contour(G.map(a=>N[a].p.map((v,j)=>({k:K[a][j],q:proj(r,v),p:v,n:N[a].q[j]}))));if(H&&Math.abs(H.reduce((s,l)=>s+areaP(l.map(v=>proj(r,v.n))),0))<.001){G.forEach(a=>done.add(a));continue} // flanc replié : remis à fleur
      const P=H&&pave(H.map(l=>l.map(v=>({...v,q:proj(r,v.n)}))));if(!P){G.forEach(a=>ban.add(a));fail=true;break}
      G.forEach(a=>gone.add(a));for(const p of P)extra.push({...r,p:p.map(v=>v.p),q:p.map(v=>v.n)})}
    if(!fail)return[...N.filter((_,i)=>!gone.has(i)),...extra]}
  return R}
/* Une face poussée le long d'un flanc voisin ne laisse pas de lame : là où le nouveau flanc recouvre l'ancien, les deux s'annulent.
   RR : morceaux de la façade, FL : nouveaux flancs [{ v : sommets, on : anciens flancs au même bord }], modifiés sur place */
function cancel(f,RR,FL){const N=[],L=[];
  for(const x of FL){const on=x.on.filter(r=>r.c.a>1e-4&&x.v.every(a=>Math.abs(dot3(r.c.n,a)-r.c.o)<.003));if(!on.length){L.push(x);continue}
    const[,T,X]=on[0].ax,K=new Set(on.map(r=>r.k)),n0=on[0].c.n,z=a=>[dot3(T,a),dot3(X,a)],up=l=>areaP(l.map(v=>v.z))<0?l.reverse():l,V=x.v.map(a=>a.slice(0,3).concat(a[3],a[4],a[5]??a[3],a[6]??a[4],a[7]??0)),flat=V.length<4||V[0].every((n,i)=>i>2&&i<5||Math.abs(n-V[1][i]+V[2][i]-V[3][i])<.001);
    let F0=(flat?[V]:[[V[0],V[1],V[2]],[V[0],V[2],V[3]]]).map(l=>up(l.map(a=>({z:z(a),a:[a]})))).filter(l=>Math.abs(areaP(l.map(v=>v.z)))>1e-5),hit=false;
    for(let i=0;i<RR.length;i++){const r=RR[i];if(!K.has(r.k)||r.c.a<1e-4||Math.abs(dot3(r.c.n,n0))<.9999||Math.abs(dot3(r.c.n,r.q[0])*Math.sign(dot3(r.c.n,n0))-on[0].c.o)>.003)continue;
      let A=[up(r.q.map((q,j)=>({z:z(q),a:[r.p[j],q]})))],cut=false;const F1=[];
      for(const B of F0){let rest=[B];const A0=A;for(const a of A0)rest=rest.flatMap(b=>carve(b,a)||[b]);A=A0.flatMap(a=>{const o=carve(a,B);if(o)cut=true;return o||[a]});F1.push(...rest)}
      if(!cut)continue;hit=true;F0=F1;const R=A.map(l=>{const p=l.map(v=>v.a[0]),q=l.map(v=>v.a[1]);return{...r,p,q,c:mkc(f,p,q)}});N.push(...R.flatMap(r=>r.q));RR.splice(i,1,...R);i+=R.length-1}
    if(!hit){L.push(x);continue}for(const l of F0){const v=l.map(v=>v.a[0]);N.push(...v);L.push({...x,v})}}
  FL.splice(0,FL.length,...L);if(!N.length)return RR;
  // les voisins reçoivent les nouveaux sommets
  const d3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),P=[...new Map(N.map(a=>[a.slice(0,3).map(n=>Math.round(n*500)).join(),a])).values()],add=(q,...M)=>{const at=q.map((a,i)=>{const b=q[(i+1)%q.length],k=d3(a,b);return P.map(n=>[d3(a,n),d3(b,n)]).filter(([s,t])=>s>.002&&t>.002&&s+t-k<1e-5).map(([s])=>s/k).sort((a,b)=>a-b).filter((t,i,l)=>!i||(t-l[i-1])*k>.002)});return at.some(l=>l.length)?[q,...M].map(m=>m.flatMap((a,i)=>[a,...at[i].map(t=>a.map((n,j)=>lerp(n,m[(i+1)%m.length][j],t)))])):null};
  for(const x of FL){const o=add(x.v);if(o)x.v=o[0]}
  return RR.map(r=>{const o=add(r.q,r.p);return o?{...r,q:o[0],p:o[1],c:mkc(f,o[1],o[0])}:r})}
/* Parties du polygone convexe A hors du polygone convexe B, tous deux en sens direct ; rien s'ils ne se recouvrent pas. Sommets { z : place à plat, a : valeurs à interpoler } */
function carve(A,B){const O=[],ar=l=>areaP(l.map(v=>v.z));let R=A;for(let i=0;i<B.length;i++){const a=B[i].z,b=B[(i+1)%B.length].z,l=dist(a,b);if(l<.002)continue;const D=R.map(({z})=>{const d=((b[0]-a[0])*(z[1]-a[1])-(b[1]-a[1])*(z[0]-a[0]))/l;return Math.abs(d)<.0015?0:d}),I=[],E=[];if(D.every(d=>d<=0))return null;if(D.every(d=>d>=0))continue; // un éclat posé sur le bord n'est que d'un côté
    R.forEach((v,j)=>{const m=(j+1)%R.length,w=R[m],x=D[j],y=D[m];if(x>=0)I.push(v);if(x<=0)E.push(v);if(x*y<0){const t=x/(x-y),n={z:v.z.map((c,k)=>lerp(c,w.z[k],t)),a:v.a.map((l,k)=>l.map((c,g)=>lerp(c,w.a[k][g],t)))};I.push(n);E.push(n)}});
    if(E.length>2&&ar(E)>1e-5)O.push(E);R=I;if(R.length<3||ar(R)<1e-4)return null}
  return O}
/* Déplacement d'un point de la zone : [selon la normale, selon u, selon v, dont sommets selon u, selon v] */
function zoff(z){const g=lean0(z),w=warpZ(z);return(u,v,su=0,sv=0)=>{const[a,b,c]=w(u,v),o=g(u+a+su,v+b+sv);return[o[0]+c,o[1]+a,o[2]+b,a,b]}}
function lean0(z){const t=(z.t||0)*RAD,k=ratio(z),n=k*Math.sin(t),s=z.k?k*Math.cos(t)-1:0,a=arm(z),h=hinge(z),du=h==='l'?s:h==='r'?-s:0,dv=h==='b'?s:h==='t'?-s:0;return(u,v)=>{const m=a.at(u,v);return[z.d+n*m,du*m,dv*m]}}
/* Contour d'une zone : bords qui n'appartiennent qu'à un seul morceau */
function rim(z){const E=new Map,k=a=>a.map(n=>Math.round(n*200)).join();for(const p of z.P||[[[z.u0,z.v0],[z.u1,z.v0],[z.u1,z.v1],[z.u0,z.v1]]])p.forEach((a,i)=>{const b=p[(i+1)%p.length],n=[k(a),k(b)].sort().join('|');E.set(n,E.has(n)?null:[a,b])});return[...E.values()].filter(Boolean)}
const uv0=h=>{const f=F[h.object.userData.f],t=h.uv1||h.uv;return[t.x*f.w,t.y*f.h]};
const off3=(c,a)=>Math.abs(dot3(c.n,a)-c.o);
function joined(A,B){return A.q.some((a,i)=>{const b=A.q[(i+1)%A.q.length],d=[0,1,2].map(j=>b[j]-a[j]),l=Math.hypot(...d);if(l<.01)return false;const pr=p=>{const w=[0,1,2].map(j=>p[j]-a[j]),t=dot3(w,d)/l;return[t,Math.sqrt(Math.max(0,dot3(w,w)-t*t))]};
  return B.q.some((c,j)=>{const[s,x]=pr(c),[t,y]=pr(B.q[(j+1)%B.q.length]);return x<.03&&y<.03&&Math.min(l,Math.max(s,t))-Math.max(0,Math.min(s,t))>.02})})}
/* Groupes (z.gr) : zones choisies d'un bloc. Groupe du dessus en un morceau, morceaux d'un groupe, groupe que la sélection couvre exactement */
const grpOf=c=>relief().findLast(z=>z.gr&&!z.i&&z.f===c.f.id&&inZ(z,...c.c)),members=z=>{const K=kin(z);return[...new Set(K.map(x=>x.f))].flatMap(id=>faces(F[id]).filter(c=>K.includes(grpOf(c))))};
const exact=()=>{const z=ks[0]&&grpOf(ks[0]),L=z&&members(z),S=new Set(ks);return L&&L.length===ks.length&&L.every(c=>S.has(c))?z:null};
function coplan(c){if(c.g)return c.g;const own=grpOf(c);let rest=faces(c.f).filter(x=>x!==c&&band(x.uv[0][0])===band(c.uv[0][0])&&grpOf(x)===own&&(x.a<.02||Math.abs(dot3(x.n,c.n))>.995)&&x.q.every(a=>off3(c,a)<.12));const g=[c];for(let i=0;i<g.length;i++)rest=rest.filter(x=>{if(!joined(g[i],x))return true;g.push(x);return false});return c.g=g}
function under(e){const h=zhit(e);if(!h)return null;const f=F[h.object.userData.f],[u,v]=uv0(h),p=[h.point.x,-h.point.z,h.point.y];let r=null,m=.05;for(const c of faces(f))if(inP(c.uv,u,v,.01)){const o=off3(c,p);if(o<m){m=o;r=c}}return r}
const target=e=>{const c=under(e);if(!c||e.shiftKey&&tool==='cut')return c?[c]:[];const z=grpOf(c);return z?members(z):coplan(c)};
function glow(m,cs){m.visible=cs.length>0;if(!m.visible)return;const p=[];for(const c of cs)for(const t of trio(c.q,c))for(const i of t)p.push(...c.q[i].slice(0,3));m.geometry.dispose();m.geometry=geo(p);const l=m.children[0];l.geometry.dispose();l.geometry=new THREE.EdgesGeometry(m.geometry,12)}
const edit=t=>t==='push'||t==='tilt'||t==='vert';
function hi(){const cut=tool==='cut'||tool==='slice',Z=edit(tool)?relief().filter(z=>z.P&&!z.i):[],z=zcur(),K=z?tool==='vert'?zset():kin(z):[],inn=L=>L.flatMap(z=>faces(F[z.f]).filter(c=>inZ(z,...c.c)));glow(selM,cut?ks:inn(Z.filter(z=>K.includes(z))));glow(hovM,cut?hv:inn(Z.filter(z=>!K.includes(z))))}
function aim(e){hm={clientX:e.clientX,clientY:e.clientY};const g=target(e);if(g.length===hv.length&&g.every((c,i)=>c===hv[i]))return;hv=g;hi();draw()}
/* Par façade, les flancs à part */
const byF=L=>{const m=new Map;for(const c of L){const k=c.f.id+band(c.uv[0][0]);m.has(k)?m.get(k)[1].push(c):m.set(k,[c.f,[c]])}return[...m.values()]},bbox=P=>{const U=P.flat().map(a=>a[0]),W=P.flat().map(a=>a[1]);return{u0:Math.min(...U),v0:Math.min(...W),u1:Math.max(...U),v1:Math.max(...W)}};
/* Zone existante qui couvre exactement ces morceaux */
const same=(f,cs)=>relief().find(z=>z.f===f.id&&!z.i&&kin(z).length===1&&faces(f).every(c=>inZ(z,...c.c)===cs.includes(c)));
function choose(e){const g=target(e);if(!g.length){const h=zhit(e);if(h&&h.faceIndex>=F[h.object.userData.f].nf)return say('Flanc provisoire : « Appliquer » le décalage pour pouvoir le choisir')}
  const more=e.altKey||e.ctrlKey||e.metaKey,z0=zcur();if(more&&z0&&!kf.length)kf=faces(F[z0.f]).filter(c=>inZ(z0,...c.c)); // un rectangle choisi reste dans la sélection
  kf=e.altKey?kf.filter(c=>!g.includes(c)):more?[...new Set([...kf,...g])]:g;zs=null;const z=!more&&g.length&&same(g[0].f,g);if(z&&!z.P){zs=z.id;kf=[]}
  pickF(kf)}
function pickF(L){kf=L;kb=byF(kf).map(([f,cs])=>{const P=cs.map(c=>c.uv),b=bbox(P);return{f:f.id,P,...b,all:b}});crop3()}
/* Sélection limitée à ses cadres */
function crop3(){ks=byF(kf).flatMap(([f,cs],i)=>{const b=kb[i];return cs.flatMap(c=>{if(c.uv.every(([u,v])=>u>b.u0-.002&&u<b.u1+.002&&v>b.v0-.002&&v<b.v1+.002))return[c];
    let P=[c.q.map((a,i)=>[a[0],a[1],a[2],...c.uv[i]])];for(const[x,n]of[[3,b.u0],[3,b.u1],[4,b.v0],[4,b.v1]])P=P.flatMap(p=>clip(p,x,n));
    return P.map(p=>mkc(f,p,p)).filter(c=>c.a>.001&&c.c[0]>b.u0&&c.c[0]<b.u1&&c.c[1]>b.v0&&c.c[1]<b.v1)})});
  hi();draw();zform();if(zs&&!kf.length)return say('Zone choisie : à ajuster');say(ks.length?'Sélection : '+ks.length+(ks.length>1?' faces, ':' face, ')+fmt(ks.reduce((s,c)=>s+c.a,0))+' m²':'Aucune face sélectionnée')}
/* La sélection devient une zone à pousser, une par façade, liées entre elles */
function grab(quiet){const by=byF(ks),z=exact();ks=[];if(z){zs=z.id;return}
  if(by.length===1){const z=same(...by[0]);if(z){zs=z.id;return}}
  const g=uid(),N=by.map(([f,cs])=>{const P=cs.map(c=>c.uv);return{id:uid(),f:f.id,...bbox(P),P,d:0,g,e:1}}); // e : le mur n'est coupé que le long du contour
  st.relief=[...relief(),...N];zs=N[0].id;if(!quiet)commit();N.forEach(z=>shape(z.f))}
/* Aligner : le plan qui porte la plus grande surface de la face ; ses points le rejoignent selon la normale du mur */
function level(){if(tool==='vert'){if(zm.size&&!vs.size)vs=new Set(zset().flatMap(z=>outline(z).flat().filter(p=>!p.off).map(p=>z.id+'|'+p.k)));const S=vsel();if(S.reduce((n,o)=>n+o.s.length,0)>1)return levelV(S)}
  const K=zcur()?kin(zcur()):[];let n=0;for(const z of K){const f=F[z.f],own={d:z.d,t:z.t,k:z.k,h:z.h,m:z.m&&Object.fromEntries(Object.entries(z.m).map(([k,a])=>[k,a.slice(0,2)]))};z.d=0;for(const k of['t','k','h','m','p'])delete z[k];st.relief=[...relief().filter(x=>x!==z),z];shape(z.f); // la face sans ses propres réglages, qui s'appliquent ensuite
    const P=faces(f).filter(c=>c.a>.001&&inZ(z,...c.c)),L=P.filter(c=>Math.abs(dot3(c.n,nrm(f,seg(f,c.c[0]))))>.3).sort((a,b)=>b.a-a.a);let best=null,m=0;
    for(const s of L){const a=L.filter(c=>c.q.every(q=>off3(s,q)<.05)).reduce((t,c)=>t+c.a,0);if(a>m+1e-6){m=a;best=s}}
    if(best){z.p=[...best.n,best.o];n++}for(const k in own)if(own[k]!=null)z[k]=own[k];shape(z.f)}
  commit();zform();over();say(n?'Face alignée':'Aucun plan trouvé')}
/* Aligner les sommets choisis : la direction (profondeur, largeur ou hauteur) où ils varient le moins sans être déjà alignés, à la position que partagent le plus d'entre eux */
function levelV(S){const at=(z,a)=>{const p=vpos(z,a);return p&&[p.x,-p.z,p.y]},Z=[...new Set(S.map(o=>o.z))],V=z=>S.filter(o=>o.z===z).flatMap(o=>o.s),
    A=S.flatMap(o=>o.s.map(p=>({z:o.z,q:at(o.z,p.a),a:p.a}))).filter(p=>p.q),P=[...new Map(A.map(({q})=>[q.map(n=>Math.round(n*50)).join(),q])).values()],W=new Map;
  const side=(z,a)=>nrm(F[z.f],seg(F[z.f],a[0]+Math.sign((z.u0+z.u1)/2-a[0])*.02));
  const ax=(z,a)=>axes(F[z.f],seg(F[z.f],a[0]+Math.sign((z.u0+z.u1)/2-a[0])*.02));
  const cand=(n,w,x,R)=>{let b=null;for(const p of R){const o=dot3(n,p),e=P.map(q=>Math.abs(dot3(n,q)-o)),c={n,o,w,x,k:e.filter(d=>d<.02).length,far:Math.max(...e),v:e.reduce((s,d)=>s+Math.min(d,.5)**2,0)};if(!b||c.k>b.k||c.k===b.k&&c.v<b.v-1e-6)b=c}return b};
  const add=(n,w,x,p)=>{const k=[w,...n.map(a=>Math.round(a*1000)),p&&Math.round(dot3(n,p)*100)].join();if(!W.has(k))W.set(k,cand(n,w,x,p?[p]:P))},O='sur leur plan',NN=[];
  for(const{z,a}of A){const N=side(z,a),[,T,H]=ax(z,a);add(N,'en profondeur');NN.push(N);add(T,'en largeur',H);add(H,'en hauteur',T)}
  // plans penchés passant par au moins trois des sommets, à moins de 60° d'un des murs
  const face=n=>Math.max(...NN.map(N=>Math.abs(dot3(n,N)))),M=P.length>40?P.filter((p,i)=>i%Math.ceil(P.length/40)===0):P;
  M.forEach((a,i)=>M.slice(i+1).forEach((b,j)=>M.slice(i+j+2).forEach(c=>{const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...w),e=Math.max(dot3(u,u),dot3(v,v));if(l<e*.05)return;const s=dot3(w,NN[0])<0?-1:1,n=w.map(k=>k*s/l);if(face(n)>.5)add(n,O,null,a)})));
  const L=[...W.values()],wall=Math.min(...L.filter(c=>!c.x&&c.w!==O).map(c=>c.v)),deep=L.filter(c=>!c.x&&(c.w!==O||c.v<=wall)).sort((a,b)=>b.k-a.k||(a.w===O)-(b.w===O)||Math.round((face(b.n)-face(a.n))*1e4)||a.v-b.v),flat=c=>c.far<.005;
  // trois sommets sont toujours sur un même plan : cela ne compte pas comme un alignement
  const D=deep.find(c=>!flat(c)||c.w!==O||P.length>3),ext=n=>{const e=P.map(q=>dot3(n,q));return Math.max(...e)-Math.min(...e)};
  // jamais deux sommets l'un sur l'autre
  const meet=(c,X,same)=>X.some((a,i)=>X.slice(0,i).some(b=>{const d=a.q.map((n,j)=>n-b.q[j]),t=dot3(d,c.n);return(!same||a.z===b.z)&&Math.hypot(...d.map((n,j)=>n-t*c.n[j]))<.02}));
  const best=[D,...L.filter(c=>c.x&&c.far<ext(c.x)/2&&!meet(c,P.map(q=>({q}))))].filter(c=>c&&!flat(c)&&!meet(c,A,true)).sort((a,b)=>a.v-b.v)[0];
  if(!best)return say(D&&!flat(D)?'Pas de plan commun à ces sommets':'Sommets déjà sur un même plan');const{n,o,w}=best;let far=0;
  // chaque sommet rejoint le plan au plus court ; plusieurs passes, car les zones superposées s'ajoutent
  for(let i=0;i<8;i++){far=0;for(const z of Z){const f=F[z.f],m={...z.m};let mv=0;for(const{a,k}of V(z)){const q=at(z,a);if(!q)continue;const s=o-dot3(n,q);if(Math.abs(s)<.0005)continue;mv=1;far=Math.max(far,Math.abs(s));const[N,T,H]=ax(z,a),B=[T,H,N];m[k]=B.map((b,i)=>(z.m?.[k]?.[i]||0)+s*dot3(n,b))}if(mv){z.m=m;shape(z.f)}}if(!far)break}
  // face choisie en entier : son relief intérieur rejoint aussi le plan
  for(const z of Z){const f=F[z.f],L=outline(z).flat().filter(p=>!p.off);if(V(z).length<L.length||bends(f).slice(0,-1).some((b,i)=>b<z.u1-.01&&bends(f)[i+1]>z.u0+.01&&Math.abs(dot3(n,nrm(f,i)))<.3))continue;
    const e=zoff(z);z.m=Object.fromEntries(L.map(p=>[p.k,e(...p.a).slice(1,3)]));z.d=0;for(const k of['t','k','h'])delete z[k];z.p=[...n,o];st.relief=[...relief().filter(x=>x!==z),z];shape(z.f)}
  commit();zform();over();say(far>.01?'Alignement incomplet':P.length+' sommets alignés '+w)}
/* Inscrire dans st.geo l'effet des zones L, qui restent à retirer ou à remettre à 0. La forme obtenue sert de nouveau repère : la fonction rendue y replace une zone */
const r4=n=>Math.round(n*1e4)/1e4,areaP=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2;
/* Place sur le mur actuel des sommets q, vus de face ; une face presque de profil garde sa place d'origine */
const place=(p,q,a)=>{const n=q.map((b,i)=>[b[5]??p[i][3],b[6]??p[i][4]].map(r4));return Math.abs(areaP(n))<.2*a?p.map(a=>[a[3],a[4]]):n};
/* Un morceau gauche devient des triangles : le redécouper ne changera plus sa forme */
const fan=c=>c.q.length<4||c.q.every(a=>off3(c,a)<.001)?[c]:c.q.slice(2).map((_,i)=>mkc(c.f,...[c.p,c.q].map(l=>[l[0],l[i+1],l[i+2]])));
function imprint(L,ids=new Set(L.map(x=>x.f))){const geo={...st.geo},mv={};st.relief=relief().filter(x=>L.includes(x));
  for(const id of ids){shape(id);const f=F[id],old=[],cell=new Map,cl=(a,d)=>a.map((n,i)=>Math.floor(n/.005)+d[i]).join(),D27=[-1,0,1].flatMap(x=>[-1,0,1].flatMap(y=>[-1,0,1].map(z=>[x,y,z])));
    // points confondus à 1,5 mm près : un seul, pour que les faces restent jointives
    const pt=a=>{const p=[a[0],a[1],a[2]].map(r4);for(const d of D27)for(const q of cell.get(cl(p,d))||[])if(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<.0015)return q;const k=cl(p,[0,0,0]);cell.has(k)?cell.get(k).push(p):cell.set(k,[p]);return p};
    // la forme obtenue devient la forme d'origine : les flancs y sont inscrits
    const vert=(x,place,t,k,ex=[])=>[...x,...place,...t,...x,0,0,t[0],t[1]].map(r4).concat(k,ex);
    const W=f.pc.flatMap(fan).filter(c=>band(c.uv[0][0])<0||c.a>.0004*c.q.reduce((s,a,i)=>s+Math.hypot(...[0,1,2].map(j=>a[j]-c.q.at(i-1)[j])),0)).map(({p,q,a:s,c})=>{const fl=p[0].length===29,k=p[0][15]??seg(f,c[0]),X=q.map(pt),e=p[0].slice(16),b=fl&&bands(f).get(k);
      const N=fl?place(p,X.map(x=>[0,0,0,0,0,dot3(b.ax[1],x)-b.o[0]+baseU(k-1000),dot3(b.ax[2],x)-b.o[1]]),s):place(p,q,s);old.push(p.map((a,i)=>[0,0,0,a[3],a[4],...N[i]]));
      return p.map((a,i)=>vert(X[i],N[i],[q[i][5]??a[3],q[i][6]??a[4],q[i][7]??0],k,e))});
    geo[id]=[...W,...flanks(f,W,pt,vert)];mv[id]=carry(old)}
  st.geo=geo;return z=>mv[z.f]?mv[z.f](z):z}
/* Nouveaux flancs : les morceaux d'un même plan qui se touchent partagent un repère, au besoin celui d'un flanc déjà inscrit */
function flanks(f,W,pt,vert){const key=a=>a.slice(0,3).join(),ek=(a,b)=>[key(a),key(b)].sort().join('|'),es=v=>v.map((a,i)=>ek(a,v[(i+1)%v.length])),near=(n,o,v)=>v.every(a=>Math.abs(dot3(n,a)-o)<.003);
  const Q=(f.fill||[]).flatMap(({v,n,k})=>{const X=v.map(a=>[...pt(a),a[3],a[4],a[5]]),two=X.length===4&&[0,1,2,3,4,5].some(i=>Math.abs(X[0][i]-X[1][i]+X[2][i]-X[3][i])>.001); // rectangle, ou deux triangles
    return(two?[[X[0],X[1],X[2]],[X[0],X[2],X[3]]]:[X]).map(v=>{const u=v.filter((a,i)=>key(a)!==key(v.at(i-1)));if(u.length<3)return null;let c=mkc(f,u,u);if(c.a<1e-4)return null;if(dot3(c.n,n)<0){u.reverse();c=mkc(f,u,u)}return{v:u,n:c.n,o:c.o,a:c.a,k,e:es(u)}}).filter(Boolean)}).sort((a,b)=>b.a-a.a);
  const B=[...bands(f)].map(([id,b])=>({id,n:b.ax[0],o:b.o[2],ax:b.ax,mo:b.o,e:new Set(W.filter(p=>p[0][15]===id).flatMap(es))}));let next=Math.max(999,...B.map(b=>b.id),...st.decals.filter(d=>d.facade===f.id).map(kOf))+1;const R=[];
  let rest=new Set(Q);for(const s of rest){rest.delete(s);let b=B.find(b=>dot3(b.n,s.n)>.9999&&near(b.n,b.o,s.v)&&s.e.some(e=>b.e.has(e)));const g=[s];const n=b?b.n:s.n,o=b?b.o:s.o;
    for(let i=0;i<g.length;i++)for(const x of rest)if(dot3(n,x.n)>.9999&&near(n,o,x.v)&&x.e.some(e=>g[i].e.includes(e))){g.push(x);rest.delete(x)}
    if(!b){const h=Math.hypot(n[0],n[1]),t0=Math.abs(n[2])>.9?axes(f,s.k)[1]:[-n[1]/h,n[0]/h,0],d=dot3(t0,n),t1=t0.map((a,i)=>a-n[i]*d),l=Math.hypot(...t1),T=t1.map(a=>a/l),X=[n[1]*T[2]-n[2]*T[1],n[2]*T[0]-n[0]*T[2],n[0]*T[1]-n[1]*T[0]],V=g.flatMap(x=>x.v);
      b={id:next++,ax:[n,T,X],mo:[Math.min(...V.map(a=>dot3(T,a))),X[2]>.9999?0:Math.min(...V.map(a=>dot3(X,a))),o]}}
    for(const x of g)R.push(x.v.map(a=>vert(a.slice(0,3),[dot3(b.ax[1],a)-b.mo[0]+baseU(b.id-1000),dot3(b.ax[2],a)-b.mo[1]],a.slice(3),b.id,[...b.ax.flat(),...b.mo,x.k])))}
  return R}
/* Replacer une zone quand le repère du mur change ; G : polygones de sommets [, , , u, v, nouveaux u, v] */
const carry=G=>z=>{let C=G;for(const i of[0,1])for(const c of new Set(cuts(z,i)))C=C.flatMap(p=>clip(p,3+i,c));C=C.filter(p=>inZ(z,...[3,4].map(i=>p.reduce((s,a)=>s+a[i],0)/p.length)));
  if(!C.length||C.every(p=>p.every(a=>Math.abs(a[5]-a[3])<.002&&Math.abs(a[6]-a[4])<.002)))return z;
  // le contour suit les sommets du mur qui le bordaient
  const V=[...new Map(C.flat().map(a=>[kpt([a[3],a[4]]),a])).values()],E=border(z),R=z.P?loops(z):[[...E.b,...E.t.slice().reverse()]],N=R.map(l=>{const o=l.flatMap((a,i)=>{const b=l[(i+1)%l.length];if(dist(a,b)<.002)return[];const W=V.map(v=>[v,...seg2([v[3],v[4]],a,b),dist([v[3],v[4]],a)]).filter(x=>x[1]<.012),c=W.filter(x=>x[3]<.02).sort((x,y)=>x[3]-y[3])[0];return[...c?[c]:[],...W.filter(([v,,,n])=>n>.03&&dist([v[3],v[4]],b)>.03).sort((x,y)=>x[2]-y[2])].map(([v])=>[v[5],v[6]])}).filter((a,i,L)=>dist(a,L.at(i-1))>.02);
    for(let i=0;i<o.length&&o.length>2;)seg2(o[i],o.at(i-1),o[(i+1)%o.length])[0]<.012?(o.splice(i,1),i=Math.max(0,i-1)):i++;return o}).filter(l=>l.length>2&&Math.abs(areaP(l))>.01);
  const v2=l=>l.map(a=>new THREE.Vector2(...a)),holes=N.filter(l=>areaP(l)<0),P=N.filter(l=>areaP(l)>0).flatMap(l=>{const H=holes.filter(h=>new THREE.Box2().setFromPoints(v2(l)).containsPoint(v2(h)[0])),A=[...l,...H.flat()];return THREE.ShapeUtils.triangulateShape(v2(l),H.map(v2)).map(t=>t.map(i=>A[i]))});if(!P.length)return z;const n={...z,...bbox(P),P,g:z.g||uid(),w:1},L=loops(n); // w : contour recalé, le mur est coupé le long de ses bords
  if(L.length===1&&L[0].length===4&&L[0].every(([u,v])=>Math.min(Math.abs(u-n.u0),Math.abs(u-n.u1))<.005&&Math.min(Math.abs(v-n.v0),Math.abs(v-n.v1))<.005)){delete n.P;delete n.w;if(!z.g)delete n.g}
  // réglages des sommets : retrouver leur nouveau rang
  if(z.m||z.r||z.x){const V=loops(n).flat(),K={};for(const p of outline(z).flat()){const q=C.flat().find(a=>dist([a[3],a[4]],p.a)<.008),k=q?V.findIndex(a=>dist(a,[q[5],q[6]])<.02):-1;if(k>=0)K[p.k]=''+k}
    delete n.x;delete n.m;delete n.r;const m=Object.entries(z.m||{}).filter(([k])=>K[k]).map(([k,a])=>[K[k],a]),d=(z.r||[]).filter(k=>K[k]).map(k=>K[k]);if(m.length)n.m=Object.fromEntries(m);if(d.length)n.r=d}
  return n};
/* Inscrire les zones L et les remettre à 0 ; annulé si la forme des façades FS change */
function settle(L,FS,own=L,strict=false){const REF=FS.map(id=>solid(F[id])),R0=st.relief,G0=st.geo,mv=imprint(L,FS);
  st.relief=(R0||[]).filter(x=>!(x.i&&L.includes(x))).map(x=>{if(!L.includes(x))return mv(x);const n={...x,d:0};if(own.includes(x))n.b=1;for(const k of['t','k','h','m','p','x','r'])delete n[k];return mv(n)});FS.forEach(shape);
  if(FS.every((id,i)=>alike(REF[i],solid(F[id]),strict)))return true;st.geo=G0;st.relief=R0;FS.forEach(shape);return false}
/* Projets d'avant : passer leur forme appliquée au repère actuel ; au besoin, les réglages en attente sur la façade y sont inscrits */
function modern(){for(const x of relief()){const z=x.i&&relief().find(z=>z.id===x.i);if(z)z.gr=1}
  for(const id in st.geo||{}){if(st.geo[id][0]?.[0].length!==13)continue;shape(id);const Z=relief().filter(z=>z.f===id);settle([],[id])||settle(Z.filter(z=>z.m||z.p||z.t||z.r||z.i),[id])||settle(Z,[id])}
  // flancs des formes appliquées avant qu'ils soient de vraies faces
  for(const id in st.geo||{})if(st.geo[id].some(p=>p.some(a=>a.length===16&&[0,1,2].some(i=>Math.abs(a[i]-a[8+i])>.001))))settle([],[id])}
/* La zone modifie-t-elle la forme ? */
const acts=x=>!!(x.d||x.t||x.m||x.p||x.r&&outline(x).flat().some(p=>p.off&&zoff(x)(...p.a).some(n=>Math.abs(n)>.002)));
/* Appliquer : la forme obtenue devient celle de la façade (st.geo) ; la zone repart de 0, à la même place */
function apply(){const z=zcur();if(!z)return;const K=tool==='vert'?zset():kin(z),own=[...K,...relief().filter(x=>K.some(z=>z.id===x.i))];if(!own.some(acts))return say('Rien à appliquer');
  const FS=[...new Set(own.map(x=>x.f))],R0=st.relief;
  // si d'autres zones se superposent, l'ordre compte : les appliquer aussi
  const more=R0.filter(x=>own.includes(x)||FS.includes(x.f)&&kin(x).every(k=>FS.includes(k.f)));const cut=R0.filter(x=>own.includes(x)||more.includes(x)&&!acts(x)); // les coupes sans décalage comptent dans la façon dont les flancs suivent
  if(!settle(own,FS,own,true)&&!settle(cut,FS,own,true)&&!settle(own,FS)&&!settle(more,FS))return say('Impossible d’appliquer ici');vs.clear();commit();hi();draw();zform();over();say('Forme appliquée')}
/* Grouper : zones entièrement recouvertes par la face z ou par la sélection */
const inside=(x,has)=>{const c=faces(F[x.f]).filter(c=>inZ(x,...c.c));return c.length>0&&c.every(has)};
function covered(){if(tool==='cut'){const S=new Set(ks),by=byF(ks),z=by.length===1&&same(...by[0]);return relief().filter(x=>!x.i&&x!==z&&inside(x,c=>S.has(c)))}
  const K=zcur()?kin(zcur()):[];return relief().filter(x=>!x.i&&!K.includes(x)&&K.some(z=>z.f===x.f&&inside(x,c=>inZ(z,...c.c))))}
/* Simplifier : enlever les zones sans effet et réunir celles d'un même plan ; chaque essai n'est gardé que si la forme reste la même, à 1 cm près */
const kpt=a=>a.map(n=>Math.round(n*200)).join();
/* Polygones réunis deux à deux tant qu'ils restent convexes, puis sommets alignés retirés */
function dissolve(P){const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2,turn=(p,i)=>{const a=p.at(i-1),b=p[i],c=p[(i+1)%p.length];return((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))/(dist(a,b)*dist(b,c)||1)};
  const R=P.map(p=>(area(p)<0?p.slice().reverse():p).filter((a,i,l)=>kpt(a)!==kpt(l.at(i-1)))).filter(p=>p.length>2);
  const join=(A,B)=>{for(let i=0;i<A.length;i++){const j=B.findIndex((b,j)=>kpt(b)===kpt(A[(i+1)%A.length])&&kpt(B[(j+1)%B.length])===kpt(A[i]));if(j<0)continue;let p=[...A.slice(i+1),...A.slice(0,i+1),...B.slice(j+2),...B.slice(0,j)].slice(0,A.length+B.length-2);if(j===B.length-1)p=[...A.slice(i+1),...A.slice(0,i+1),...B.slice(1,j)];
      if(new Set(p.map(kpt)).size===p.length&&p.every((_,i)=>turn(p,i)>-1e-3))return p}return null};
  for(let i=0;i<R.length;i++)for(let j=0;j<R.length;j++){if(i===j)continue;const p=join(R[i],R[j]);if(p){R[i]=p;R.splice(j,1);if(j<i)i--;j=-1}}
  const K=new Set(R.flatMap(p=>p.filter((_,i)=>Math.abs(turn(p,i))>1e-3).map(kpt)));return R.map(p=>p.filter(a=>K.has(kpt(a)))).filter(p=>p.length>2)}
/* Forme d'une façade en triangles, et comparaison de deux formes dans les deux sens ; les éclats de moins de 20 cm² et les flancs ne sont pas vérifiés */
const solid=f=>[...faces(f).map(c=>[c.q,band(c.uv[0][0])>=0]),...(f.fill||[]).map(x=>[x.v,true])].flatMap(([q,fl])=>q.slice(2).map((_,i)=>({fl,t:new THREE.Triangle(...[q[0],q[i+1],q[i+2]].map(a=>new THREE.Vector3(...a.slice(0,3))))}))).filter(({t})=>t.getArea()>1e-6).map(({t,fl})=>({t,fl,big:!fl&&t.getArea()>.002,b:new THREE.Box3().setFromPoints([t.a,t.b,t.c]).expandByScalar(.01)}));
function alike(A,B,strict){const x=new THREE.Vector3,on=(p,L)=>L.some(({t,b})=>b.containsPoint(p)&&t.closestPointToPoint(p,x).distanceTo(p)<.01),half=(A,B)=>A.every(({t,big,fl})=>{if(!(big||strict&&fl&&t.getArea()>.002))return true;const m=t.getMidpoint(new THREE.Vector3);return[m,...[t.a,t.b,t.c].map(p=>p.clone().lerp(m,.03))].every(p=>on(p,B))});return half(A,B)&&half(B,A)}
/* Zone unique pour les morceaux coplanaires G : même contour, dont les sommets gardent leur place. fix() la règle une fois posée, selon ce que font déjà les zones restantes */
function fuse(f,G,id){const big=G.reduce((a,c)=>c.a>a.a?c:a),read=L=>{const D=new Map;for(const c of L.slice().sort((a,b)=>a.a-b.a))c.uv.forEach((a,i)=>D.set(kpt(a),[a,[(c.q[i][5]??a[0])-a[0],(c.q[i][6]??a[1])-a[1]],c.q[i][7]||0]));return D},T=read(G),P=dissolve(G.map(c=>c.uv)),z={id,f:f.id,...bbox(P),P,d:0,g:uid()};
  return{z,fix(){const B=read(faces(f).filter(c=>inZ(z,...c.c))),D=new Map([...T].map(([k,[a,l,s]])=>{const b=B.get(k)||[a,[0,0],0];return[k,[a,[l[0]-b[1][0],l[1]-b[1][1]],s-b[2]]]})),L=loops(z).flatMap(l=>l.map((a,j)=>[a,l[(j+1)%l.length]])),at=a=>D.get(kpt(a))?.[1]||[0,0],m={},x=[],S=[...D.values()],s=S[0][2];
    L.forEach(([a,b],e)=>{m[e]=at(a);const Q=S.map(([p,d])=>{const[r,t]=seg2(p,a,b);return r<.008&&t>.002&&t<.998?[t,d]:null}).filter(Boolean),cut=(t0,d0,t1,d1)=>{let w=.005,k=null;for(const[t,d]of Q)if(t>t0+.001&&t<t1-.001){const r=dist(d,[0,1].map(i=>lerp(d0[i],d1[i],(t-t0)/(t1-t0))));if(r>w){w=r;k=[t,d]}}if(!k)return;m['x'+x.length]=k[1];x.push([e,k[0]]);cut(t0,d0,...k);cut(...k,t1,d1)};cut(0,at(a),1,at(b))});
    if(Object.values(m).some(a=>Math.hypot(...a)>.001))z.m=m;if(x.length)z.x=x;if(S.every(v=>Math.abs(v[2]-s)<.003))z.d=Math.round(s*1000)/1000;else z.p=[...big.n,big.o]}}}
function simplify(){const S=ks.slice(),scope=S.length?relief().filter(z=>S.some(c=>c.f.id===z.f&&inZ(z,...c.c))):relief(),ids=new Set(scope.flatMap(kin).flatMap(z=>[z.id,...relief().filter(x=>x.i===z.id).map(x=>x.id)])),FS=[...new Set(relief().filter(z=>ids.has(z.id)).map(z=>z.f))],n0=relief().length;
  const REF=Object.fromEntries(FS.map(id=>[id,solid(F[id])])),attempt=(next,L,fix)=>{const old=st.relief;st.relief=next;L.forEach(shape);if(fix){fix();L.forEach(shape)}if(L.every(id=>alike(REF[id],solid(F[id]))))return true;st.relief=old;L.forEach(shape);return false},drop=(L,K)=>L.filter(x=>!K.includes(x)).map(x=>K.some(z=>z.id===x.i)?(({i,...r})=>r)(x):x);
  // zones sans effet, les absorbées d'abord ; une zone fusionnée reste tant qu'elle en réunit d'autres
  const useless=()=>{for(const z of relief().filter(z=>ids.has(z.id)).sort((a,b)=>!!b.i-!!a.i)){if(!relief().includes(z))continue;const K=kin(z);if(K.some(z=>z.b||z.gr)||relief().some(x=>K.some(z=>z.id===x.i)))continue;attempt(drop(relief(),K),[...new Set(K.map(x=>x.f))])}};useless();
  for(const id of FS){const f=F[id],done=new Set;for(;;){const mine=relief().filter(z=>z.f===id&&ids.has(z.id)&&!z.gr&&kin(z).length===1),C=faces(f).filter(c=>c.a>.001&&mine.some(z=>inZ(z,...c.c))),c=C.filter(c=>!done.has(kpt(c.c))&&Math.abs(dot3(c.n,nrm(f,seg(f,c.c[0]))))>.3).sort((a,b)=>b.a-a.a)[0];if(!c)break;
      const flat3=c=>({q:c.uv.map(a=>[...a,0])});let rest=C.filter(x=>x!==c&&x.q.every(q=>off3(c,q)<.006));const G=[c];for(let i=0;i<G.length;i++)rest=rest.filter(x=>{if(!joined(flat3(G[i]),flat3(x)))return true;G.push(x);return false});G.forEach(c=>done.add(kpt(c.c)));
      // zones entièrement dans ce plan ; d'abord avec celles qui n'en débordent que de quelques éclats
      const out=z=>{let t=0,o=0;for(const c of C)if(inZ(z,...c.c)){t+=c.a;if(!G.includes(c))o+=c.a}return t?o/t:1};
      for(const e of[.05,0]){const T=mine.filter(z=>out(z)<=e);if(T.length<2)break;const{z,fix}=fuse(f,G,T.at(-1).id);if(T.some(z=>z.b))z.b=1;if(attempt([...drop(relief(),T),z],[id],fix))break;
        // pas de réglage équivalent : inscrire leur forme dans la façade
        const R0=st.relief,G0=st.geo,{id:i,f:n,u0,v0,u1,v1,P,g}=z;const mv=imprint(T);st.relief=[...drop(R0,T),{id:i,f:n,u0,v0,u1,v1,P,d:0,g,b:1}].map(mv);shape(id);if(alike(REF[id],solid(f)))break;st.geo=G0;st.relief=R0;shape(id)}}}
  useless();
  if(relief().length===n0){draw();return say('Rien à simplifier')}
  const n=relief().length;zs=null;nz=null;kf=[];kb=[];ks=[];commit();hi();draw();zform();over();say(n0+' zones réduites à '+n)}
function planes(){let L=kf.slice(),n=0;while(L.length){const g=coplan(L[0]);L=L.filter(c=>c!==L[0]&&!g.includes(c));n++}return n}
function canMerge(){if(tool!=='cut')return edit(tool)&&covered().length>0;if(!ks.length||exact())return false;const by=byF(ks);return covered().length>0||!(by.length===1&&same(...by[0]))&&planes()>1}
function merge(){const cut=tool==='cut',C=covered().map(x=>x.id),n=cut?planes():C.length+1;if(cut)grab(true);const K=kin(zcur());for(const x of relief())if(C.includes(x.id)&&!K.includes(x))x.i=(K.find(z=>z.f===x.f)||K[0]).id; // x.i : absorbée, elle garde son effet mais ne se choisit plus
  for(const z of K)z.gr=1;
  st.relief=[...relief().filter(x=>!K.includes(x)),...K];commit();K.forEach(z=>shape(z.f));if(cut){const L=K.flatMap(z=>faces(F[z.f]).filter(c=>inZ(z,...c.c)));pickF(L)}zform();over();say(new Set(K.map(z=>z.f)).size>1?'Faces groupées, une par façade':n+' faces groupées')}
/* Dégrouper : les faces du groupe se choisissent de nouveau une à une ; ce que le groupe a décalé ou incliné reste, inscrit dans la façade */
function ungroup(){const K=[...new Set(ks.map(grpOf).filter(Boolean))].flatMap(kin).filter((z,i,L)=>L.indexOf(z)===i),I=K.map(z=>z.id),FS=[...new Set(K.map(z=>z.f))];if(!K.length)return;
  if(K.some(acts)&&!settle(K,FS)&&!settle(relief().filter(x=>FS.includes(x.f)&&kin(x).every(k=>FS.includes(k.f))),FS))return say('Impossible de dégrouper ici');
  const old=relief().filter(z=>I.includes(z.id));st.relief=relief().filter(z=>!I.includes(z.id)).map(x=>I.includes(x.i)?(({i,...r})=>r)(x):x);zs=null;FS.forEach(shape);commit();pickF(old.flatMap(z=>faces(F[z.f]).filter(c=>inZ(z,...c.c))));say('Faces dégroupées')}
/* Fusionner : grouper, inscrire la forme dans la façade, puis refaire celle-ci avec le moins de faces possible, à forme et textures égales */
function weld(){const S=ks.length;if(S<2)return;const R0=st.relief,G0=st.geo,C=covered().map(x=>x.id),R=new Map(byF(ks).map(([f])=>[f.id,solid(f)]));grab(true);
  const K=kin(zcur()),I=K.map(z=>z.id),own=relief().filter(x=>I.includes(x.id)||C.includes(x.id)||C.includes(x.i)||I.includes(x.i)),FS=[...new Set(own.map(z=>z.f))],REF=FS.map(id=>R.get(id)||solid(F[id])),all=relief().filter(x=>own.includes(x)||FS.includes(x.f)&&kin(x).every(k=>FS.includes(k.f)));
  if(!settle(own,FS)&&!settle(all,FS)){st.relief=R0;st.geo=G0;zs=null;FS.forEach(shape);pickF([]);return say('Impossible de fusionner ici')}
  const gone=new Set(own.map(x=>x.id).filter(i=>!I.includes(i)));st.relief=[...relief().filter(x=>!gone.has(x.id)&&!I.includes(x.id)),...relief().filter(x=>I.includes(x.id)).map(z=>({...z,gr:1,b:1}))];
  const R1=st.relief,G1=st.geo;FS.forEach((id,n)=>{const f=F[id];
    for(const tol of[.008,.002,0]){const G=tol?reduce(f,st.geo[id],tol):st.geo[id];st.geo={...st.geo,[id]:G};
      // la zone reprend les bords des faces obtenues
      st.relief=relief().map(z=>{if(z.f!==id||!I.includes(z.id))return z;const P=G.map(p=>p.map(a=>[a[3],a[4]])).filter(p=>inZ(R1.find(x=>x.id===z.id),...cen(p)));return P.length?{...z,...bbox(P),P,w:1,e:1}:z});
      shape(id);if(!tol||alike(REF[n],solid(f)))break;st.geo={...st.geo,[id]:G1[id]};st.relief=relief().map(z=>z.f===id?R1.find(x=>x.id===z.id)||z:z)}});
  const L=members(relief().find(z=>z.id===I[0]));commit();pickF(L);say(S+' faces fusionnées en '+L.length)}
const turn=(a,b,c)=>((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))/(dist(a,b)*dist(b,c)||1);
/* Contours d'un ensemble de morceaux [{ q : place, k : clé }], dans le sens direct ; rien s'ils se recoupent */
function contour(L){const N=new Map;let A=0;for(const l of L){const q=l.filter((v,i)=>v.k!==l.at(i-1).k),s=areaP(q.map(v=>v.q));if(s<0)q.reverse();A+=Math.abs(s);q.forEach((v,i)=>{const w=q[(i+1)%q.length];if(!N.delete(w.k+'|'+v.k)){if(N.has(v.k+'|'+w.k))A=NaN;N.set(v.k+'|'+w.k,[v,w])}})}
  const R=[],from=new Map;for(const[v,w]of N.values()){if(from.has(v.k))return null;from.set(v.k,[v,w])}
  while(from.size){let[k,e]=from.entries().next().value;const r=[];while(e){from.delete(k);r.push({...e[0]});k=e[1].k;e=from.get(k)}if(k!==r[0].k)return null;R.push(r)}
  return Math.abs(R.reduce((s,r)=>s+areaP(r.map(v=>v.q)),0)-A)<1e-4?R:null}
/* Faces convexes qui remplissent des contours : triangles entre les vrais coins, réunis tant que possible ; les points gardés sur les bords droits sont remis ensuite */
function pave(N){const mid=new Map,H=N.map(r=>{const c=r.slice();for(let i=0;i<c.length&&c.length>3;){const[d,t]=seg2(c[i].q,c.at(i-1).q,c[(i+1)%c.length].q);d<2e-4&&t>0&&t<1?(c.splice(i,1),i=Math.max(0,i-1)):i++}
    c.forEach((v,i)=>{const w=c[(i+1)%c.length],a=r.indexOf(v),m=[];for(let j=(a+1)%r.length;r[j]!==w;j=(j+1)%r.length)m.push(r[j]);mid.set(v.k+'|'+w.k,m)});return c});
  const v2=l=>l.map(v=>new THREE.Vector2(...v.q)),ar=r=>areaP(r.map(v=>v.q)),out=H.filter(r=>ar(r)>0),holes=H.filter(r=>!out.includes(r));if(!out.length||out.length>1&&holes.length)return null;
  let P=out.flatMap(r=>{const A=[...r,...holes.flat()];return THREE.ShapeUtils.triangulateShape(v2(r),holes.map(v2)).map(t=>t.map(i=>A[i]))}).map(p=>ar(p)<0?p.reverse():p);
  if(Math.abs(P.reduce((s,p)=>s+ar(p),0)-H.reduce((s,r)=>s+ar(r),0))>1e-3)return null;
  for(let i=0;i<P.length;i++)for(let j=0;j<P.length;j++){if(i===j)continue;const A=P[i],B=P[j],x=A.findIndex((a,x)=>{const y=B.findIndex(b=>b.k===a.k);return y>=0&&B.at(y-1).k===A[(x+1)%A.length].k});if(x<0)continue;const y=B.findIndex(b=>b.k===A[x].k),q=[...A.slice(x+1),...A.slice(0,x+1),...B.slice(y+1),...B.slice(0,y)].slice(0,-1);
    if(new Set(q.map(v=>v.k)).size===q.length&&q.every((v,n)=>turn(q.at(n-1).q,v.q,q[(n+1)%q.length].q)>-1e-6)){P[i]=q;P.splice(j,1);if(j<i)i--;j=-1}}
  return P.map(p=>p.flatMap((v,i)=>[v,...mid.get(v.k+'|'+p[(i+1)%p.length].k)||[]]))}
const cen=p=>[0,1].map(j=>p.reduce((s,a)=>s+a[j],0)/p.length);
/* Refaire les polygones G d'une façade avec moins de faces. Se réunissent les morceaux voisins d'un même plan, dont la texture se prolonge, et qui sont dans les mêmes zones.
   Un sommet n'est retiré que s'il est aligné pour toutes les faces qui l'utilisent : elles restent jointives */
function reduce(f,G,tol){const key=a=>(a.length>8?a.slice(8,11):a.slice(0,3)).map(n=>Math.round(n*200)).join(),val=a=>[a[0],a[1],a[2],a[3],a[4],a[5]??a[3],a[6]??a[4],a[7]??0],Z=relief().filter(z=>z.f===f.id),ek=(a,b)=>a<b?a+'|'+b:b+'|'+a;
  const T=G.map(p=>{const c=mkc(f,p,p),flat=Math.abs(areaP(c.uv))<.2*c.a,n=c.n,x=Math.abs(n[2])>.9?[1,0,0]:[-n[1]/Math.hypot(n[0],n[1]),n[0]/Math.hypot(n[0],n[1]),0],y=[n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]],k=p.map(key);
    return{p,c,k,flat,to:flat?a=>[dot3(a,x),dot3(a,y)]:a=>[a[3],a[4]],s:(p[0][15]??seg(f,c.c[0]))+'/'+(p[0][28]??'')+(Math.abs(areaP(p.map(a=>val(a).slice(5,7))))<.2*c.a?'|p|':'|')+Z.filter(z=>inZ(z,...c.c)).map(z=>z.id).join()}}),E=new Map;
  T.forEach(t=>t.k.forEach((a,i)=>{const e=ek(a,t.k[(i+1)%t.k.length]);E.has(e)?E.get(e).push(t):E.set(e,[t])}));
  /* 8 valeurs par sommet, fonctions affines de la place : écart maximal au meilleur ajustement */
  const fits=(L,to)=>{const X=L.flatMap(t=>t.p.map(a=>[to(a),val(a)])),o=cen(X.map(x=>x[0])),m=X[0][1].map((_,j)=>X.reduce((s,x)=>s+x[1][j],0)/X.length);let a=0,b=0,d=0;const U=m.map(()=>[0,0]);
    for(const[[u,v],w]of X){const x=u-o[0],y=v-o[1];a+=x*x;b+=x*y;d+=y*y;w.forEach((n,j)=>{U[j][0]+=x*(n-m[j]);U[j][1]+=y*(n-m[j])})}const D=a*d-b*b;if(D<1e-9)return false;
    return X.every(([[u,v],w])=>w.every((n,j)=>{const g=(U[j][0]*d-U[j][1]*b)/D,h=(U[j][1]*a-U[j][0]*b)/D;return Math.abs(m[j]+g*(u-o[0])+h*(v-o[1])-n)<tol}))};
  const rings=L=>{const R=contour(L.map(t=>t.p.map((a,i)=>({a,k:t.k[i],q:L[0].to(a)}))));R?.forEach(r=>r.forEach((v,i)=>v.one=E.get(ek(v.k,r[(i+1)%r.length].k)).length<2));return R};
  // plans : du plus grand morceau vers ses voisins
  let rest=new Set(T.slice().sort((a,b)=>b.c.a-a.c.a));const W=[];
  for(const t of rest){rest.delete(t);const L=[t];if(t.c.a>1e-5)for(let i=0;i<L.length;i++)for(let j=0;j<L[i].k.length;j++)for(const x of E.get(ek(L[i].k[j],L[i].k[(j+1)%L[i].k.length])))if(rest.has(x)&&x.s===t.s&&x.flat===t.flat&&(x.c.a<1e-3||dot3(x.c.n,t.c.n)>.98)&&fits([...L,x],t.to)){L.push(x);rest.delete(x)}
    const r=rings(L);if(r)W.push({L,R:r});else for(const x of L)W.push({L:[x],R:rings([x])})}
  // sommets : retirés s'ils sont alignés dans tous les contours où ils figurent
  const at=new Map;for(const w of W)for(const r of w.R||[])r.forEach((v,i)=>{v.r=r;v.i=i;at.has(v.k)?at.get(v.k).push(v):at.set(v.k,[v])});for(const w of W)if(!w.R)for(const t of w.L)for(const k of t.k)at.delete(k);
  const step=(v,d)=>{const r=v.r;let i=v.i;do i=(i+d+r.length)%r.length;while(r[i].off);return i};
  const free=v=>{const r=v.r,a=step(v,-1),b=step(v,1);if(r.filter(x=>!x.off).length<4)return false;const A=r[a],B=r[b],x=[0,1,2].map(j=>B.a[j]-A.a[j]),l=dot3(x,x);if(l<1e-6)return false;let one=false;for(let i=a;i!==b;i=(i+1)%r.length)one||=r[i].one;
    for(let i=(a+1)%r.length;i!==b;i=(i+1)%r.length){const p=r[i].a,t=dot3(x,[0,1,2].map(j=>p[j]-A.a[j]))/l,near=(P,Q,R)=>P.every((n,j)=>Math.abs(lerp(n,R[j],t)-Q[j])<tol/2);if(t<0||t>1||!near(val(A.a),val(p),val(B.a))||one&&p.length>8&&!near(A.a.slice(8,15),p.slice(8,15),B.a.slice(8,15)))return false}return true};
  // le flanc entre deux faces décalées garde sa texture s'il est de largeur constante ; les deux faces doivent avoir les mêmes voisins
  const flank=V=>{if(V.length>2)return false;const N=V.map(v=>[step(v,-1),v.i,step(v,1)].map(i=>v.r[i]));if(N[1]&&N[1][0].k!==N[0][0].k)N[1].reverse();if(N[1]&&N[1].some((v,i)=>v.k!==N[0][i].k))return false;
    const D=N[0].map((v,i)=>{const b=N[1]?.[i].a||v.a.slice(8,11);return b.length?[0,1,2].map(j=>v.a[j]-b[j]):[0,0,0]});return D.every(d=>d.every((n,j)=>Math.abs(n-D[0][j])<.002))};
  for(let n=1;n;){n=0;for(const V of at.values())if(!V[0].off&&V.every(free)&&flank(V)){V.forEach(v=>v.off=1);n=1}}
  return W.flatMap(({L,R})=>(R&&pave(R.map(r=>r.filter(v=>!v.off))))?.map(p=>p.map(v=>v.a))||L.map(t=>t.p))}
/* Couper : un trait sépare en deux groupes les faces qu'il traverse, jusqu'à leurs bords, ou les faces choisies d'avance. Le plan de coupe est perpendiculaire à la première face visée */
const M3=p=>[p.x,-p.z,p.y];
function corners(T){return byF(T).flatMap(([f,cs])=>loops({f:f.id,P:cs.map(c=>c.uv),w:1}).flat().map(a=>{for(const c of cs){const i=c.uv.findIndex(b=>dist(a,b)<.006);if(i>=0)return Y(...c.q[i])}}).filter(Boolean))}
const snapC=(e,L)=>{const r=$('p3').getBoundingClientRect(),m=[e.clientX-r.left,e.clientY-r.top],b=L.map(p=>[p,s3(p)]).filter(x=>x[1]).map(([p,q])=>[dist(m,q),p]).sort((a,b)=>a[0]-b[0])[0];return b&&b[0]<12?b[1].clone():null};
function sliceMove(e,h0){const q=snapC(e,zd.C)||h0?.point.clone()||vhit();if(!q||!zd.mv&&dist(zd.xy,[e.clientX,e.clientY])<5)return;zd.mv=1;const n=zd.c.n,h=Math.abs(n[2])>.9?[1,0,0]:[-n[1]/Math.hypot(n[0],n[1]),n[0]/Math.hypot(n[0],n[1]),0],v=[n[1]*h[2]-n[2]*h[1],n[2]*h[0]-n[0]*h[2],n[0]*h[1]-n[1]*h[0]],w=M3(q.clone().sub(zd.p));let x=dot3(w,h),y=dot3(w,v),a=Math.atan2(y,x);
  let to=q;if(e.shiftKey){a=Math.round(a/(RAD*15))*RAD*15;const l=x*Math.cos(a)+y*Math.sin(a);x=l*Math.cos(a);y=l*Math.sin(a);to=zd.p.clone().add(Y(...h.map((n,i)=>n*x+v[i]*y)))}
  if(Math.hypot(x,y)<.05)return;zd.q=to;const N=h.map((n,i)=>v[i]*Math.cos(a)-n*Math.sin(a));zd.cut={N,o:dot3(N,M3(zd.p))};let t=Math.round(a/RAD*10)/10;t=t>90?t-180:t<=-90?t+180:t;zd.t=t;
  // toutes les faces sous le trait sont coupées
  if(!zd.set){const[a,b]=zd.xy,T=new Set(zd.T0);for(let i=1;i<=24;i++)target({clientX:lerp(a,e.clientX,i/24),clientY:lerp(b,e.clientY,i/24)}).forEach(c=>T.add(c));zd.T=ks=[...T];hi();draw()}over()}
const offs=(c,{N,o})=>c.q.map(a=>{const d=dot3(N,a)-o;return Math.abs(d)<.003?0:d});
/* Trace de la coupe sur chaque morceau */
const trace=(T,k)=>T.flatMap(c=>{const D=offs(c,k),L=[];c.q.forEach((a,i)=>{const j=(i+1)%D.length,b=c.q[j];if(!D[i])L.push(a);if(D[i]*D[j]<0)L.push([0,1,2].map(n=>lerp(a[n],b[n],D[i]/(D[i]-D[j]))))});return L.length===2?[L.map(a=>Y(...a))]:[]});
function sliceDraw(s){const T=zd?.k==='slice'?zd.T:hv.length?hv:ks,dot=(p,a)=>{const q=s3(p);if(q)el('circle',{cx:q[0],cy:q[1],...a},s)};for(const p of zd?.C||corners(T))dot(p,{r:4,fill:'#fff',stroke:'#ff5a36','stroke-width':2});if(!zd?.cut)return;
  const line=(p,q,a)=>{const x=s3(p),y=s3(q);if(x&&y)el('path',{d:'M'+x.map(n=>n.toFixed(1)).join(' ')+'L'+y.map(n=>n.toFixed(1)).join(' '),fill:'none',...a},s)};
  for(const[p,q]of trace(zd.T,zd.cut)){line(p,q,{stroke:'#fff','stroke-width':5});line(p,q,{stroke:'#1677ff','stroke-width':2.5})}line(zd.p,zd.q,{stroke:'#1677ff','stroke-width':1.5,'stroke-dasharray':'5 4'});for(const p of[zd.p,zd.q])dot(p,{r:6,fill:'#1677ff',stroke:'#fff','stroke-width':2});
  const m=s3(zd.q);if(m)el('text',{x:m[0]+14,y:m[1]-12,'font-size':14,'font-weight':650,fill:'#fff',stroke:'#1d242c','stroke-width':4,'paint-order':'stroke'},s).textContent=fmt(zd.t)+'°'}
function slice(T,k){const U=new Map,FS=new Set;for(const c of T){const g=grpOf(c)?.g||'';U.has(g)?U.get(g).push(c):U.set(g,[c])} // chaque groupe déjà fait est coupé à part
  let n=0;for(const[g,L]of U){const S=[[],[]];for(const c of L){const D=offs(c,k),H=[[],[]];c.uv.forEach((a,i)=>{const j=(i+1)%D.length,b=c.uv[j];if(D[i]<=0)H[0].push(a);if(D[i]>=0)H[1].push(a);if(D[i]*D[j]<0){const m=a.map((n,x)=>lerp(n,b[x],D[i]/(D[i]-D[j])));H[0].push(m);H[1].push(m)}});
      H.forEach((u,i)=>{if(u.length>2&&D.some(d=>i?d>0:d<0))S[i].push([c.f.id,u])})}
    if(S.some(L=>L.reduce((s,[,u])=>s+Math.abs(areaP(u)),0)<.01))continue;n++;
    const ids=[...new Set(L.map(c=>c.f.id))],N=S.flatMap(L=>{const g=uid();return[...new Set(L.map(x=>x[0]+'|'+band(x[1][0][0])))].flatMap(k=>{const[f,b]=k.split('|'),P=dissolve(L.filter(x=>x[0]===f&&band(x[1][0][0])===+b).map(x=>x[1]));return P.length?[{id:uid(),f,...bbox(P),P,d:0,g,gr:1,w:1,e:1}]:[]})}),In=new Set(L);ids.forEach(f=>FS.add(f));
    // l'ancien groupe disparaît, ou reste dessous s'il porte un décalage ou d'autres faces
    const old=g?relief().filter(x=>x.g===g):[],whole=old.length>0&&old.every(x=>inside(x,c=>In.has(c))),drop=whole&&!old.some(y=>acts(y)||relief().some(z=>z.i===y.id));
    st.relief=[...relief().filter(x=>!drop||!old.includes(x)).map(x=>whole&&old.includes(x)?{...x,i:(N.find(z=>z.f===x.f)||N[0]).id}:x),...N]}
  ks=[];kf=[];kb=[];hv=[];if(n){commit();FS.forEach(shape)}hi();draw();zform();over();say(n?(T.length>1?'Faces coupées':'Face coupée')+' en deux : « Sélectionner » pour choisir un côté':'Le trait ne traverse pas la face')}
function shape(id){const f=F[id],Z=relief().filter(z=>z.f===id);const G=!!st.geo?.[id];if(!Z.length&&!G&&!f.cut)return;f.cut=Z.length>0||G;f.pc=null;ks=ks.filter(c=>c.f!==f);kf=kf.filter(c=>c.f!==f);kb=kb.filter(b=>b.f!==id);hv=[];let g;
  f.fl=null;f.fill=null;f.nf=1e9;f.wuv=null;f.fk=new Map;if(!Z.length&&!G)g=geo(f.pos,f.uv);else{const fl=f.fl=[]; // sommets vus de face : u, v, saillie
    f.pc=[];const S=bends(f);let P=tris(f);for(const c of S)P=P.flatMap(p=>clip(p,3,c));
    // contours suivis : seuls les bords absents du mur le coupent
    const ab=(a,b)=>[kpt(a),kpt(b)].sort().join('|'),B=new Set(Z.some(z=>z.P&&z.e)?P.flatMap(p=>p.map((a,i)=>ab(a.slice(3,5),p[(i+1)%p.length].slice(3,5)))):[]);
    for(const z of Z)if(z.P&&z.e)for(const[a,b]of rim(z))if(!B.has(ab(a,b)))P=slit(P,a,b);
    // une découpe ne touche que les morceaux de sa zone, et ceux d'une zone aux sommets déplacés ou inclinée sur une autre, dont la forme dépend des coupes
    const box=z=>[[0,0,0,z.u0,z.v0],[0,0,0,z.u1,z.v1]],near=(z,p)=>{const b=bbox([p.map(a=>[a[3],a[4]])]);return b.u1>z.u0-.003&&b.u0<z.u1+.003&&b.v1>z.v0-.003&&b.v0<z.v1+.003},rough=Z.filter(z=>z.m||z.r?.length||z.t&&Z.some(x=>x!==z&&acts(x)&&near(z,box(x))));
    for(const i of[0,1])for(const z of Z)for(const c of new Set([...z.P&&z.e?[]:cuts(z,i),...cutsX(z,i)]))P=clipIn(P,3+i,c,p=>near(z,p)||rough.some(x=>near(x,p)));
    for(const z of Z)if(z.P&&z.w&&!z.e)for(const l of loops(z))l.forEach((a,i)=>{const b=l[(i+1)%l.length];if(Math.abs(a[0]-b[0])>.002&&Math.abs(a[1]-b[1])>.002)P=slit(P,a,b)});
    const ZO=Z.map(z=>[z,zoff(z)]),inn=(u,v)=>ZO.filter(([z])=>inZ(z,u,v)),
      // les zones s'ajoutent dans l'ordre ; z.p ramène d'abord le point sur un plan, selon la normale N du mur
      sum=(L,a,N,T,X)=>L.reduce((s,[z,o])=>{const e=z.p?o(a[3],a[4],s[1],s[2]):o(a[3],a[4]);if(z.p){const c=dot3(z.p,N);if(Math.abs(c)>.3)s[0]+=(z.p[3]-dot3(z.p,[0,1,2].map(i=>a[i]+N[i]*s[0]+T[i]*(s[1]+e[3])+X[i]*(s[2]+e[4]))))/c}return s.map((n,i)=>n+e[i])},[0,0,0,0,0]),
      // bord intérieur à une zone aplatie : rien à refermer
      deep=(a,b)=>{const l=dist(a.slice(3,5),b.slice(3,5))||1,m=[(a[3]+b[3])/2,(a[4]+b[4])/2],n=[(a[4]-b[4])/l*.02,(b[3]-a[3])/l*.02];return[1,-1].every(k=>{const u=m[0]+n[0]*k,v=m[1]+n[1]*k;return Z.some(z=>z.p&&inZ(z,u,v))&&tris(f).some(p=>inP(p.map(a=>[a[3],a[4]]),u,v))})},pos=[],uv=[],uv1=[],E=new Map,R=[],out=(own,...q)=>{for(const a of q){pos.push(a[0],a[1],a[2]);uv1.push(a[3]/f.w,a[4]/f.h);uv.push((own?a[3]:a[5]??a[3])/f.w,(own?a[4]:a[6]??a[4])/f.h);fl.push(a[5]??a[3],a[6]??a[4],a[7]??0)}},key=a=>(a.length>8?a.slice(8,11):a.slice(0,3)).map(n=>Math.round(n*200)).join();
    for(const p of P){const cu=p.reduce((a,v)=>a+v[3],0)/p.length,cv=p.reduce((a,v)=>a+v[4],0)/p.length,L=inn(cu,cv),k=p[0][15]??seg(f,cu),[N,T,X]=axes(f,k),wl=k>=1000&&axes(f,p[0][28]);
      const q=p.map(a=>{const d=sum(L,a,N,T,X);if(!d.some(Boolean)&&a.length<9)return a;if(wl){const go=(h,s,t)=>[0,1,2].map(i=>N[i]*h+T[i]*s+X[i]*t),D=go(d[0],d[1],d[2]),M=go(0,d[3],d[4]);return[a[0]+D[0],a[1]+D[1],a[2]+D[2],a[3],a[4],a[5]+dot3(wl[1],D),a[6]+dot3(wl[2],D),a[7]+dot3(wl[0],D),[a[8]+M[0],a[9]+M[1],a[10]+M[2],a[3],a[4],a[13]+dot3(wl[1],M),a[14]+dot3(wl[2],M),0]]}
        let n=N,w=T;if(f.line&&!L.some(([z])=>z.p))for(const j of[k-1,k+1]){if(j<0||j>S.length-2)continue;const b=S[j>k?k+1:k];if(Math.abs(a[3]-b)<.004&&sum(inn(b+(j>k?.01:-.01),cv),a,...axes(f,j)).every((n,i)=>Math.abs(n-d[i])<1e-6)){const m=nrm(f,j),c=N[0]*m[0]+N[1]*m[1];if(c>-.5){n=[(N[0]+m[0])/(1+c),(N[1]+m[1])/(1+c),0];w=[-n[1],n[0],0]}}}const g=(o,h,s,t)=>[0,1,2].map(i=>a[o+i]+n[i]*h+w[i]*s+X[i]*t),B=a.length>8,mu=d[3]+(B?a[11]:0),mv=d[4]+(B?a[12]:0);return[...g(0,d[0],d[1],d[2]),a[3],a[4],(a[5]??a[3])+d[1],(a[6]??a[4])+d[2],(a[7]??0)+d[0],[...g(B?8:0,0,mu,mv),a[3],a[4],(a[13]??a[3])+mu,(a[14]??a[4])+mv,0]]});
      R.push({p,q,k,W:wl||[N,T,X],w:wl?p[0][28]:k,ax:[N,T,X]})}
    let RR=glue(R,key);const FL=[];for(const r of RR){const{p,q,k,w,ax:[N]}=r;
      const c=mkc(f,p,q),own=k<1000&&Math.abs(q.reduce((s,a,i)=>{const b=q[(i+1)%q.length];return s+(a[5]??a[3])*(b[6]??b[4])-(b[5]??b[3])*(a[6]??a[4])},0))/2<.2*c.a; // face presque de profil : la texture reste attachée à la face
      r.c=c;r.own=own;const m=[0,1,2].map(i=>q.reduce((s,a)=>s+a[i],0)/q.length);
      p.forEach((a,i)=>{const j=(i+1)%p.length,ka=key(a),kb=key(p[j]);if(ka===kb)return;const s=ka>kb,k2=s?kb+'|'+ka:ka+'|'+kb,e=s?[q[j],q[i],p[j],a]:[q[i],q[j],a,p[j]];e.push({N,w,m,k,r});E.has(k2)?E.get(k2).push(e):E.set(k2,[e])})}
    const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>.001,tx=a=>[a[0],a[1],a[2],a[5]??a[3],a[6]??a[4],a[7]??0];
    for(const l of E.values()){if(!l[1]&&deep(l[0][2],l[0][3]))continue;const[a,b,,,o]=l[0],to=!l[1]?[[a[8]||l[0][2],b[8]||l[0][3]]]:l.some(e=>e[4].k>=1000)?l.slice(1).filter((e,i,L)=>!L.slice(0,i).some(x=>!far(x[0],e[0])&&!far(x[1],e[1]))):[l[1]]; // au bord du mur, le mur suit les sommets déplacés
      for(const[c,d]of to){if(!far(a,c)&&!far(b,d))continue;const l2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2,s=l2(a,d)<l2(b,c); // flanc coupé par sa plus courte diagonale
        // vers l'extérieur : à l'opposé de la face la plus saillante
        const v=s?[a,b,d,c]:[b,d,c,a],n=mkc(f,v,v).n,h=dot3(o.N,[0,1,2].map(i=>a[i]+b[i]-c[i]-d[i])),y=dot3(n,[0,1,2].map(i=>o.m[i]-(a[i]+b[i])/2)),flip=Math.abs(dot3(n,o.N))>.7?dot3(n,o.N)<0:h>0?y>0:y<0;FL.push({v,n:flip?n.map(x=>-x):n,k:o.w,on:l.map(e=>e[4].r).filter(r=>r.k>=1000)})}}
    RR=cancel(f,RR,FL);
    for(const{p,q,k,w,c,own,ax:[,T,X]}of RR){
      f.pc.push(c);const T3=trio(q,c);
      if(k>=1000){const o=bands(f).get(k)?.o,s=f.fk.get(k)||{u0:1e9,v0:1e9,u1:-1e9,v1:-1e9,w,a:0,t:[]};if(o){const L=place(p,q.map(a=>[0,0,0,0,0,dot3(T,a)-o[0]+baseU(k-1000),dot3(X,a)-o[1]]),c.a);f.fk.set(k,s);s.a+=c.a;for(const[u,v]of L){s.u0=Math.min(s.u0,u);s.u1=Math.max(s.u1,u);s.v0=Math.min(s.v0,v);s.v1=Math.max(s.v1,v)}T3.forEach((t,i)=>s.t.push({n:pos.length/9+i,p:t.map(i=>L[i]),x:t.map(i=>[q[i][5],q[i][6]])}))}}
      for(const t of T3)out(own,...t.map(i=>q[i]));}
    f.nf=pos.length/9;f.fill=FL.map(({v,n,k})=>{for(let i=2;i<v.length;i++)out(0,v[0],v[i-1],v[i]);return{v:v.map(tx),n,k}});
    g=geo(pos,uv);g.setAttribute('uv1',new THREE.Float32BufferAttribute(uv1,2));f.wuv=g.attributes.uv.array.slice();for(const[k,s]of f.fk)if(!(s.u1-s.u0>.001&&s.v1-s.v0>.001))f.fk.delete(k)}
  f.msk=null;clearTimeout(f.ts);f.ts=setTimeout(()=>seen(id),300);
  f.mesh.geometry.dispose();f.mesh.geometry=g;f.mesh.material=f.mat;dress(f);const w=wires[M.facades.indexOf(f)];w.geometry.dispose();w.geometry=new THREE.EdgesGeometry(g,12);hi();draw()}
function zones(s){const L=relief().slice();if(zd?.z&&zd.k==='cut')L.push(zd.z);for(const z of L){if(z.P||z.i)continue;const f=F[z.f],zo=zoff(z),on=z.id===zs||z===zd?.z,at=(u,v)=>{const s=(z.p||z.b||st.geo?.[z.f])&&surf(z,u,v);if(s)return s;const n=nrm(f,seg(f,u)),o=zo(u,v);return P3(f,u+o[1],v+o[2]).addScaledVector(Y(...n),o[0])},cu=(z.u0+z.u1)/2,c=at(cu,(z.v0+z.v1)/2);
    if(cam.position.clone().sub(c).dot(Y(...nrm(f,seg(f,cu))))<=0)continue;
    const E=border(z),p=(z.x||z.r?outline(z).flat().filter(p=>!p.off).map(p=>vpos(z,p.a)||at(...p.a)):[...E.t,...E.b.reverse()].map(a=>at(...a))).map(s3);if(p.some(q=>!q))continue;
    el('path',{d:'M'+p.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L')+'Z',fill:on?'rgba(255,90,54,.18)':'none',stroke:'#ff5a36','stroke-width':on?2.5:1.5,'stroke-dasharray':on?'none':'5 4','stroke-linejoin':'round'},s);
    const m=s3(c);if(on&&m){const t=el('text',{x:m[0],y:m[1],'text-anchor':'middle','font-size':14,'font-weight':650,fill:'#fff',stroke:'#1d242c','stroke-width':4,'paint-order':'stroke'},s);t.textContent=fmt(z.u1-z.u0)+' × '+fmt(z.v1-z.v0)+' m'+(z.d?' · '+(z.d>0?'+':'')+fmt(z.d)+' m':'')}}
  if(tool==='slice')return sliceDraw(s);if(tool==='tilt'&&zcur())sides(s,zcur());if(tool==='cut'&&!zd?.mv)frames().forEach((z,i)=>frame(s,z,i));if(tool==='vert'&&zcur()){zset().forEach(z=>verts(s,z));if(zd?.k==='frame'&&zd.mv){const[x0,y0,x1,y1]=zd.r,r=$('p3').getBoundingClientRect();el('rect',{x:x0-r.left,y:y0-r.top,width:x1-x0,height:y1-y0,fill:'#1677ff22',stroke:'#1677ff','stroke-width':1.5,'stroke-dasharray':'5 4','pointer-events':'none'},s)}}}
/* Point réel d'une zone, dans le plan du morceau de mur le plus proche */
function surf(z,u,v){const c=[(z.u0+z.u1)/2,(z.v0+z.v1)/2],iu=u+Math.sign(c[0]-u)*.02,iv=v+Math.sign(c[1]-v)*.02,P=faces(F[z.f]).filter(p=>p.a>.005&&inZ(z,...p.c));if(!P.length)return null;
  const p=P.find(p=>inP(p.uv,iu,iv,.01))||P.reduce((a,b)=>dist(b.c,[u,v])<dist(a.c,[u,v])?b:a);let m=0,T=null;for(let i=1;i<p.uv.length-1;i++){const[a,b,d]=[p.uv[0],p.uv[i],p.uv[i+1]],k=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);if(Math.abs(k)>Math.abs(m)){m=k;T=i}}if(!T)return null;
  const[a,b,d]=[p.uv[0],p.uv[T],p.uv[T+1]],s=((u-a[0])*(d[1]-a[1])-(v-a[1])*(d[0]-a[0]))/m,t=((b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]))/m,q=[0,1,2].map(j=>p.q[0][j]+(p.q[T][j]-p.q[0][j])*s+(p.q[T+1][j]-p.q[0][j])*t);return Y(...q)}
const OUT=z=>{const f=F[z.f];return Y(...nrm(f,seg(f,(z.u0+z.u1)/2)))},sgn=n=>(n>0?'+':'')+fmt(n);
/* Les 4 bords de la face à incliner : charnière en trait plein, bord libre à glisser */
function sides(s,z){const f=F[z.f],h=hinge(z),M=surf(z,(z.u0+z.u1)/2,(z.v0+z.v1)/2);if(!M||cam.position.clone().sub(M).dot(OUT(z))<=0)return;
  const E=border(z);
  for(const k of['l','r','b','t'].sort((a,b)=>(a===h)-(b===h))){const p=E[k].map(a=>surf(z,...a)).map(a=>a&&s3(a));if(p.some(q=>!q))continue;const fix=k===h,free=k===OPP[h],d='M'+p.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L');
    el('path',{d,fill:'none',stroke:fix?'#1d242c':'#ff5a36','stroke-width':fix?6:free?4:2,'stroke-dasharray':fix||free?'none':'5 4','stroke-linecap':'round'},s);
    const g=el('path',{d,fill:'none',stroke:'transparent','stroke-width':22,class:'h','data-b':k},s);g.style.cursor=free?'move':fix?'default':'pointer';el('title',{},g).textContent=fix?'Charnière : ce bord reste fixe':free?'Glisser pour incliner':'Cliquer pour en faire la charnière';
    if(free){const a=p[Math.floor((p.length-1)/2)],b=p[Math.floor((p.length-1)/2)+1];el('circle',{cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,r:8,fill:'#fff',stroke:'#ff5a36','stroke-width':3},s)}}
  const m=s3(M);if(m)el('text',{x:m[0],y:m[1]+(z.P?0:20),'text-anchor':'middle','font-size':14,'font-weight':650,fill:'#fff',stroke:'#1d242c','stroke-width':4,'paint-order':'stroke'},s).textContent=sgn(z.t||0)+'° · '+fmt(ratio(z)*arm(z).len)+' m'}
/* Sommets de la face : position réelle, puis poignées */
const vpos=(z,[u,v])=>{for(const c of faces(F[z.f]))if(inZ(z,...c.c)){const i=c.uv.findIndex(a=>dist(a,[u,v])<.008);if(i>=0)return Y(...c.q[i])}return null};
function verts(s,z){if(cam.position.clone().sub(surf(z,(z.u0+z.u1)/2,(z.v0+z.v1)/2)||cam.position).dot(OUT(z))<0)return;
  for(const l of outline(z)){const V=l.filter(p=>!p.off),p=V.map(p=>vpos(z,p.a)).map(a=>a&&s3(a));
    // arêtes : surlignées au survol quand Ctrl est enfoncé
    p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(!a||!b)return;const d='M'+a.map(n=>n.toFixed(1)).join(' ')+'L'+b.map(n=>n.toFixed(1)).join(' '),g=el('g',{class:'eg','data-e':z.id+'|'+V[i].k},s);el('path',{d,class:'hl',stroke:'#ff5a36','stroke-width':2.5,'stroke-linecap':'round'},g);el('path',{d,stroke:'transparent','stroke-width':16},g)});
    for(const[n,q]of p.entries()){const i=V[n].k,on=vs.has(z.id+'|'+i),hot=on||z.m?.[i];if(!q)continue;const g=el('g',{class:'h','data-v':z.id+'|'+i,transform:`translate(${q[0]} ${q[1]})`},s);el('circle',{r:15,fill:'transparent'},g);el('circle',{r:7,fill:on?'#1677ff':hot?'#ff5a36':'#fff',stroke:hot?'#fff':'#ff5a36','stroke-width':3},g);el('title',{},g).textContent='Glisser : déplacer dans le plan de la face · clic puis Suppr : supprimer'}}}
/* Sommets choisis (bleus), « zone|clé » : se déplacent ensemble, se suppriment avec Suppr */
let vs=new Set,zm=new Set,vfree=false; // zm : autres faces dont on montre les sommets ; vfree : sommets choisis au cadre sur toutes les faces
const zset=()=>{const z=zcur();return z?[...new Set([z,...relief().filter(x=>zm.has(x.id)&&!x.i)].flatMap(kin))]:[]};
const vsel=()=>relief().flatMap(z=>outline(z).map(l=>({z,l:l.filter(p=>!p.off),s:l.filter(p=>!p.off&&vs.has(z.id+'|'+p.k))}))).filter(o=>o.s.length);
function vdel(){const L=vsel(),n=L.reduce((a,o)=>a+o.s.length,0);if(!n){vs.clear();return say('Cliquez d’abord sur un sommet')}if(L.some(o=>o.l.length-o.s.length<3))return say('Une face garde au moins 3 sommets');
  for(const{z,s}of L)for(const{k}of s){z.r=[...(z.r||[]),k];if(z.m){z.m={...z.m};delete z.m[k]}}vs.clear();commit();new Set(L.map(o=>o.z.f)).forEach(shape);over();say(n>1?n+' sommets supprimés':'Sommet supprimé')}
/* Nouveau sommet sur l'arête qui part du sommet k, au plus près du rayon de la souris */
function vadd(z,k){const l=outline(z).find(l=>l.some(p=>p.k===k)),E=l&&edges(l).find(e=>e.w[0].k===k);if(!E)return;const A=vpos(z,E.w[0].a),B=vpos(z,E.w.at(-1).a);if(!A||!B)return;
  const o=rc.ray.origin,r=rc.ray.direction,e=B.clone().sub(A),w=A.clone().sub(o),b=e.dot(r),D=e.dot(e)-b*b;if(D<1e-9)return;const s=lim((b*w.dot(r)-e.dot(w))/D,.03,.97);
  let q=E.s.findIndex((v,i)=>i&&s<=v);const p=lerp(0,1,(s-E.s[q-1])/(E.s[q]-E.s[q-1]||1)),P0=E.w[q-1],P1=E.w[q],L=loops(z).flatMap(l=>l.map((a,j)=>[a,l[(j+1)%l.length]])),at=[0,1].map(i=>lerp(P0.a[i],P1.a[i],p));
  // arête du contour d'origine qui porte ce point
  const n=P0.k[0]==='x'?z.x[+P0.k.slice(1)][0]:+P0.k,[a,c]=L[n],t=lim(seg2(at,a,c)[1],.001,.999),m=warpZ(z)(lerp(a[0],c[0],t),lerp(a[1],c[1],t));
  z.x=[...(z.x||[]),[n,t]];const key='x'+(z.x.length-1);if(m.some(v=>Math.abs(v)>1e-6))z.m={...z.m,[key]:m};vs=new Set([z.id+'|'+key]);commit();shape(z.f);over();say('Sommet ajouté')}
/* Directions 3D d'un déplacement de 1 m selon u et selon v, dans le plan de la face penchée */
function plane(z,[u,v]){const f=F[z.f],[N,T,X]=axes(f,seg(f,u+Math.sign((z.u0+z.u1)/2-u)*.02)),g=lean0(z),o=g(u,v),pn=z.p&&Math.abs(dot3(z.p,N))>.3?D=>-dot3(z.p,D)/dot3(z.p,N):()=>0;
  return[[1,0],[0,1]].map(([a,b])=>{const e=g(u+a,v+b).map((n,i)=>n-o[i]);return Y(...[0,1,2].map(i=>N[i]*(e[0]+pn([0,1,2].map(j=>T[j]*a+X[j]*b)))+T[i]*(e[1]+a)+X[i]*(e[2]+b)))})}
/* Cadres ajustables de l'outil Face : sélection en cours, sinon rectangle choisi */
/* Bords réels du mur : hauteurs du pied et du sommet en u, et aux points où ils changent */
function limits(f){const G=tris(f);if(f.lim?.G===G)return f.lim;const at=u=>{let a=1e9,b=-1e9;for(const p of G)p.forEach((c,i)=>{const d=p[(i+1)%p.length];if(c[3]===d[3]||(c[3]-u)*(d[3]-u)>0)return;const v=lerp(c[4],d[4],(u-c[3])/(d[3]-c[3]));a=Math.min(a,v);b=Math.max(b,v)});return[a,b]};
  const L=[...new Set(G.flatMap(p=>p.map(a=>Math.round(a[3]*500)/500)))].sort((a,b)=>a-b).flatMap(u=>[u-.004,u+.004]).map(u=>[u,...at(u)]).filter(a=>a[1]<=a[2]);return f.lim={G,at,L}}
/* Les 4 bords d'un cadre, arrêtés au pied et au sommet du mur */
function border(z){const f=F[z.f],B=f.line?bends(f).filter(b=>b>z.u0+.01&&b<z.u1-.01):[],{at,L}=f.line?limits(f):{at:()=>[-1e9,1e9],L:[]},P=[z.u0+.004,z.u1-.004,...B].map(u=>[u,...at(u)]).concat(L.filter(a=>a[0]>z.u0+.01&&a[0]<z.u1-.01)).filter(a=>a[1]<=a[2]).sort((a,b)=>a[0]-b[0]);
  const lo=a=>Math.min(Math.max(z.v0,a[1]),z.v1),hi=a=>Math.max(Math.min(z.v1,a[2]),z.v0),thin=l=>{for(let i=1;i<l.length-1;)B.includes(l[i][0])||seg2(l[i],l[i-1],l[i+1])[0]>.01?i++:l.splice(i,1);return l},ends=l=>l.map(([u,v],i)=>[i?i===l.length-1?z.u1:u:z.u0,v]);
  if(P.length<2)return{b:[[z.u0,z.v0],[z.u1,z.v0]],t:[[z.u0,z.v1],[z.u1,z.v1]],l:[[z.u0,z.v0],[z.u0,z.v1]],r:[[z.u1,z.v0],[z.u1,z.v1]]};
  const b=ends(thin(P.map(a=>[a[0],lo(a)]))),t=ends(thin(P.map(a=>[a[0],hi(a)])));return{b,t,l:[b[0],t[0]],r:[b.at(-1),t.at(-1)]}}
const along=(l,u)=>{const i=Math.max(1,l.findIndex(a=>a[0]>=u)),[a,b]=[l[i-1],l[i]];return lerp(a[1],b[1],(u-a[0])/(b[0]-a[0]||1))};
/* Rectangle limité au mur */
function trim(z){if(!F[z.f].line)return;const{b,t}=border(z),v0=Math.min(...b.map(a=>a[1])),v1=Math.max(...t.map(a=>a[1]));if(v1-v0<.1)return;z.v0=v0;z.v1=v1}
const frames=()=>ks.length?kb:zcur()&&!zcur().P?[zcur()]:[];
function frame(s,z,n){const M=surf(z,(z.u0+z.u1)/2,(z.v0+z.v1)/2);if(!M||cam.position.clone().sub(M).dot(OUT(z))<0)return;const E=border(z),um=(z.u0+z.u1)/2,at=(u,v)=>{const p=surf(z,u,v);return p&&s3(p)};
  const add=(k,L,m)=>{const p=L.map(a=>at(...a)),c=at(...m);if(!c||p.some(q=>!q))return;const g=el('g',{class:'h','data-g':n+'|'+k},s);g.style.cursor=k.length>1?'move':'grab';
    if(L.length>1)for(const a of[{stroke:'#ff5a36','stroke-width':2},{stroke:'transparent','stroke-width':18}])el('path',{d:'M'+p.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L'),fill:'none',...a},g);
    el('circle',{cx:c[0],cy:c[1],r:15,fill:'transparent'},g);k.length>1?el('circle',{cx:c[0],cy:c[1],r:7,fill:'#fff',stroke:'#ff5a36','stroke-width':3},g):el('rect',{x:c[0]-5,y:c[1]-5,width:10,height:10,fill:'#ff5a36',stroke:'#fff','stroke-width':2},g)};
  for(const k of['b','t'])add(k,E[k],[um,along(E[k],um)]);for(const k of['l','r'])add(k,E[k],[E[k][0][0],(E[k][0][1]+E[k][1][1])/2]);
  for(const k of['lb','rb','rt','lt']){const c=E[k[0]][k[1]==='b'?0:1];add(k,[c],c)}}
/* Nouvelle place des bords saisis */
function fit(z,g,u,v){const f=F[z.f],A=z.all;let[a,b]=zsnap(f,u,v);if(A){const near=(n,q,lo,hi)=>q<lo+.1?lo:q>hi-.1?hi:n;a=near(a,u,A.u0,A.u1);b=near(b,v,A.v0,A.v1)}
  if(g.includes('l'))z.u0=Math.min(a,z.u1-.1);if(g.includes('r'))z.u1=Math.max(a,z.u0+.1);if(g.includes('b'))z.v0=Math.min(b,z.v1-.1);if(g.includes('t'))z.v1=Math.max(b,z.v0+.1);A?crop3():(trim(z),shape(z.f));over()}
/* Point du mur le plus proche d'un point 3D : sa place [u, v] */
function nearUV(f,x,bd=-1){const T=new THREE.Triangle,y=new THREE.Vector3,w=new THREE.Vector3;let m=1e9,r=[0,0];for(const c of faces(f))for(let i=1;i<c.q.length-1&&band(c.uv[0][0])===bd;i++){const L=[0,i,i+1];T.set(...L.map(k=>Y(...c.q[k])));if(T.getArea()<1e-6)continue;const d=T.closestPointToPoint(x,y).distanceTo(x);if(d<m){m=d;T.getBarycoord(y,w);r=[0,1].map(j=>c.uv[0][j]*w.x+c.uv[i][j]*w.y+c.uv[i+1][j]*w.z)}}return r}
/* Décomposition d'un déplacement 3D q selon deux directions */
function split(q,[a,b]){const aa=a.dot(a),ab=a.dot(b),bb=b.dot(b),x=q.dot(a),y=q.dot(b),D=aa*bb-ab*ab;return[(x*bb-y*ab)/D,(y*aa-x*ab)/D]}
function setTilt(z,t){const m=z.k?90:60;t=lim(Math.round(t*100)/100,-m,m);for(const x of kin(z))x.t=t;kin(z).forEach(x=>shape(x.f))}
function setHinge(z,h){for(const x of kin(z))x.h=h;kin(z).forEach(x=>shape(x.f));commit();zform();over()}
const TIP={'':$('tip3').textContent,tilt:'Cliquer un bord : le rendre fixe (charnière) · glisser le bord opposé ou la face : incliner · hors zone : tourner · Échap : quitter',cut:'Clic : sélectionner un plan · Ctrl+clic : ajouter · Alt+clic : retirer · Maj : une seule face · glisser : tracer un rectangle · poignées : ajuster · Ctrl+A / Ctrl+D : tout sélectionner / désélectionner · puis Pousser / tirer, Incliner ou Sommets',vert:'Glisser un sommet : il reste dans le plan · Maj + glisser : choisir au cadre (Ctrl + Maj : ajouter, clic : autre face) · Suppr : supprimer · Ctrl + clic sur une arête : nouveau sommet · Échap : quitter',slice:'Glisser un trait, droit ou oblique : il coupe en deux les faces traversées, jusqu’à leurs bords · les extrémités s’accrochent aux coins · Maj : angle par pas de 15° · faces choisies avant : toutes coupées par le même plan · hors du modèle : tourner · Échap : quitter',push:'Glisser une zone découpée : la sortir ou l’enfoncer · hors zone : tourner · Échap : quitter'};
function zform(){hi();const mg=canMerge();$('zmerge').hidden=!mg;if(tool==='cut'){const s=relief().length>0,on=ks.length>0||kf.length>0||!!zcur();$('zed').hidden=false;for(const e of $('zed').children)e.hidden=!{zmerge:mg,zungrp:ks.some(grpOf),zweld:ks.length>1,zsimp:s,zall:true,zdes:on}[e.id];return}$('zall').hidden=$('zdes').hidden=tool==='vert';$('zsimp').hidden=$('zungrp').hidden=$('zweld').hidden=true;$('zapp').hidden=false;$('zdel').hidden=false;$('zflat').hidden=tool!=='vert';const ti=tool==='tilt',no=tool!=='push',z=edit(tool)&&zcur();$('zed').hidden=!z;if(!z)return;$('zdup').hidden=no||!!z.P||band(z.u0)>=0;document.querySelectorAll('#zed .ti').forEach(e=>e.hidden=!ti);$('zzero').hidden=!no;const v={d:z.d,u:z.u0-(band(z.u0)<0?0:baseU(band(z.u0))),v:z.v0,w:z.u1-z.u0,h:z.v1-z.v0};for(const k in v){const i=$('z-'+k);i.parentElement.hidden=no||!!z.P&&k!=='d';if(document.activeElement!==i)i.value=Math.round(v[k]*100)/100}
  if(ti){$('z-b').value=hinge(z);const T={t:z.t||0,l:ratio(z)*arm(z).len};for(const k in T){const i=$('z-'+k);if(document.activeElement!==i)i.value=Math.round(T[k]*100)/100}}}
/* Passage à « Sommets » : les zones déjà découpées de la sélection gardent chacune leurs sommets, le reste devient une zone */
function grabV(){const S=new Set(ks),on=new Set,Z=[];
  for(const z of relief().filter(z=>!z.i&&inside(z,c=>S.has(c))).reverse()){const C=faces(F[z.f]).filter(c=>inZ(z,...c.c)),I=new Set(C);if(C.every(c=>on.has(c))||C.some(c=>coplan(c).some(x=>S.has(x)&&!I.has(x))))continue;C.forEach(c=>on.add(c));Z.push(z.id)}
  ks=ks.filter(c=>!on.has(c));if(ks.length){grab();Z.push(zs)}zs=Z[0];return Z.slice(1)}
function setTool(t){let more=[];const T=t?[]:ks.length?ks:zcur()?faces(F[zcur().f]).filter(c=>inZ(zcur(),...c.c)):[],k0=T[0]&&band(T[0].uv[0][0]);if(k0>=0&&T.every(c=>c.f===T[0].f&&band(c.uv[0][0])===k0)){pick(null);tf={facade:T[0].f.id,k:1000+k0}}if(edit(t)&&tool==='cut'&&ks.length)t==='vert'?more=grabV():grab();if(t!=='slice'||tool!=='cut'){ks=[];kf=[];kb=[]}nz=null;vs.clear();zm=new Set(more);vfree=false;$('s3').classList.remove('ctrl');hv=[];hm=null;tool=t;zd=null;draw();document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t||'top'in b.dataset&&(t==='push'||t==='tilt'||t==='slice')));$('seg').hidden=!['cut','slice','push','tilt'].includes(t);$('c3').style.cursor=t==='cut'||t==='slice'?'crosshair':'';$('tip3').textContent=TIP[t];zform();if(edit(t)&&!relief().length)say('Choisissez d’abord une face avec « Face »');over()}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
for(const k of['d','u','v','w','h']){on('z-'+k,'input',()=>{const z=zcur(),v=parseFloat($('z-'+k).value);if(!z||!Number.isFinite(v))return;if(k==='d')for(const x of kin(z))x.d=lim(v,-10,10);if(k==='u'){const u=v+(band(z.u0)<0?0:baseU(band(z.u0)));z.u1+=u-z.u0;z.u0=u}if(k==='v'){z.v1+=v-z.v0;z.v0=v}if(k==='w'&&v>=.1)z.u1=z.u0+v;if(k==='h'&&v>=.1)z.v1=z.v0+v;kin(z).forEach(x=>shape(x.f));over()});on('z-'+k,'change',()=>{commit();zform()})}
on('z-t','input',()=>{const z=zcur(),v=parseFloat($('z-t').value);if(!z||!Number.isFinite(v))return;setTilt(z,v);zform();over()});
/* Longueur vide : automatique, le bord libre se réaligne avec le mur */
on('z-l','input',()=>{const z=zcur(),v=parseFloat($('z-l').value);if(!z||v<.05)return;for(const x of kin(z))if(v)x.k=v/arm(z).len;else delete x.k;setTilt(z,z.t||0);zform();over()});
for(const k of['t','l'])on('z-'+k,'change',()=>{commit();$('z-'+k).blur();zform()});
on('z-b','change',()=>{const z=zcur();if(z)setHinge(z,$('z-b').value)});
$('zzero').onclick=()=>{const z=zcur();if(!z)return;if(tool==='vert'){vs.clear();for(const x of kin(z)){for(const k of['m','p','x','r'])delete x[k];shape(x.f)}}else{for(const x of kin(z))delete x.k;setTilt(z,0)}commit();zform();over()};
function zdel(){const z=zcur();if(!z)return;const K=kin(z);st.relief=relief().filter(x=>!K.includes(x));for(const x of relief())if(K.some(z=>z.id===x.i))delete x.i;zs=null;commit();K.forEach(x=>shape(x.f));zform();over()}
$('zdel').onclick=zdel;$('zflat').onclick=level;$('zmerge').onclick=merge;$('zungrp').onclick=ungroup;$('zweld').onclick=weld;$('zsimp').onclick=simplify;$('zapp').onclick=apply;$('zall').onclick=selAll;$('zdes').onclick=selNone;
/* Tout sélectionner : en mode Sommets, ceux des faces affichées, ou de toutes les zones sans face choisie ; sinon toutes les faces */
function selAll(){if(tool==='vert'){if(!zcur()){const Z=relief().filter(z=>!z.i);if(!Z.length)return say('Choisissez d’abord une face avec « Face »');zs=Z[0].id;zm=new Set(Z.slice(1).map(z=>z.id));vfree=true;zform()}
  vs=new Set(zset().flatMap(z=>outline(z).flat().filter(p=>!p.off).map(p=>z.id+'|'+p.k)));draw();over();return say(vs.size+' sommets choisis')}
  if(tool!=='cut')setTool('cut');zs=nz=null;pickF(Object.values(F).flatMap(faces));over()}
/* Tout désélectionner : en mode Sommets, une face choisie à la main reste affichée */
function selNone(){if(tool==='vert'){const keep=vs.size&&!vfree;vs.clear();if(!keep){zs=null;zm.clear(),vfree=false}zform();draw();over();return say(keep?'Aucun sommet choisi':'Aucune face choisie')}
  ks=[];kf=[];kb=[];zs=nz=null;draw();zform();over();say('Aucune face sélectionnée')}
$('zdup').onclick=()=>{const z=zcur();if(!z)return;const n={...z,id:uid()},w=z.u1-z.u0+.5,s=z.u1+w<=F[z.f].w?w:z.u0-w>=0?-w:0;n.u0+=s;n.u1+=s;st.relief=[...relief(),n];zs=n.id;commit();shape(n.f);zform();over()};
function zhit(e){const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObjects(grp.children)[0];return h?.object.userData.f?h:null}
const zsnap=(f,u,v)=>{const e=bands(f).get(1000+band(u));if(e){const to=(n,a,b)=>Math.abs(n-a)<.15?a:Math.abs(n-b)<.15?b:lim(r05(n),a,b);return[to(u,e.u0,e.u1),to(v,e.v0,e.v1)]}const b=bends(f).find(b=>Math.abs(b-u)<.25);return[b??lim(r05(u),0,f.w),v<(f.line?1.1:.3)?0:lim(r05(v),0,f.h)]};
const axis=(p,n)=>{const r=rc.ray.direction,w=p.clone().sub(rc.ray.origin),b=n.dot(r);return(b*w.dot(r)-w.dot(n))/(1-b*b)};
$('p3').addEventListener('pointerdown',e=>{const bd=tool==='tilt'&&e.target.closest('[data-b]'),bz=bd&&zcur();if(!bz||e.button||!e.isPrimary)return;e.preventDefault();e.stopPropagation();const k=bd.dataset.b,h=hinge(bz);if(k===h)return;if(k!==OPP[h])return setHinge(bz,k);
  const u=k==='l'?bz.u0:k==='r'?bz.u1:(bz.u0+bz.u1)/2,v=k==='b'?bz.v0:k==='t'?bz.v1:(bz.v0+bz.v1)/2,p=surf(bz,u,v);if(!p)return;zhit(e);lean(e,bz,p,u,v)},true);
$('p3').addEventListener('pointerdown',e=>{const h=tool==='cut'&&e.target.closest('[data-g]');if(!h||e.button||!e.isPrimary)return;const[n,g]=h.dataset.g.split('|'),z=frames()[n],E=border(z),um=(z.u0+z.u1)/2,o=g.length>1?E[g[0]][g[1]==='b'?0:1]:g==='b'||g==='t'?[um,along(E[g],um)]:[E[g][0][0],(z.v0+z.v1)/2],p=surf(z,...o);if(!p)return;e.preventDefault();e.stopPropagation();zhit(e);hv=[];hi();
  zd={k:'box',f:F[z.f],z,g,o,p,n:OUT(z),id:e.pointerId};if(!z.all&&(z.d||z.t)){zd.e=plane(z,o);zd.pn=zd.e[0].clone().cross(zd.e[1]).normalize();zd.s=vhit()||p.clone()}$('p3').setPointerCapture(e.pointerId)},true);
/* Maj + glisser : cadre de sélection ; avec Ctrl, il s'ajoute aux sommets déjà choisis. Sans glisser : le sommet sous le curseur */
$('p3').addEventListener('pointerdown',e=>{if(tool!=='vert'||!e.shiftKey||e.button||!e.isPrimary||e.target.closest('#tools'))return;e.preventDefault();e.stopImmediatePropagation();const free=vfree||!zcur();if(free){const Z=relief().filter(z=>!z.i);if(!Z.length)return say('Choisissez d’abord une face avec « Face »');zs=Z[0].id;zm=new Set(Z.slice(1).map(z=>z.id));over()} // sans face choisie : les sommets visibles de toutes les faces
  let P=[...document.querySelectorAll('#s3 [data-v]')].map(g=>{const r=g.getBoundingClientRect();return[g.dataset.v,r.left+r.width/2,r.top+r.height/2]});
  if(free){const V=new Map(zset().flatMap(z=>outline(z).flat().map(p=>[z.id+'|'+p.k,vpos(z,p.a)]))),r=new THREE.Raycaster;P=P.filter(([k])=>{const p=V.get(k),d=p.distanceTo(cam.position);r.set(cam.position,p.clone().sub(cam.position).normalize());const h=r.intersectObjects(grp.children)[0];return!h||h.distance>d-.15})}
  zd={k:'frame',P,e,free,o:new Set(e.ctrlKey||e.metaKey?vs:[]),xy:[e.clientX,e.clientY],id:e.pointerId};$('p3').setPointerCapture(e.pointerId)},true);
function vframe(e){const[a,b]=zd.xy,x=e.clientX,y=e.clientY;if(!zd.mv&&dist(zd.xy,[x,y])<4)return;zd.mv=1;const r=zd.r=[Math.min(a,x),Math.min(b,y),Math.max(a,x),Math.max(b,y)];vs=new Set([...zd.o,...zd.P.filter(p=>p[1]>=r[0]&&p[1]<=r[2]&&p[2]>=r[1]&&p[2]<=r[3]).map(p=>p[0])]);over()}
function vframed(){const{mv,P,o,xy,e,free}=zd;zd=null;if(!mv){const h=P.map(p=>[dist(xy,p.slice(1)),p[0]]).sort((a,b)=>a[0]-b[0])[0],k=h&&h[0]<15&&h[1];vs=o;if(k)vs.has(k)?vs.delete(k):vs.add(k);else if(!free&&(e.ctrlKey||e.metaKey))return zmore(e)}
  if(free){const I=[...new Set([...vs].map(k=>k.split('|')[0]))];zs=I[0]||null;zm=new Set(I.slice(1));vfree=I.length>0;zform()}over();say(vs.size?vs.size+(vs.size>1?' sommets choisis':' sommet choisi'):'Aucun sommet choisi')}
/* Ctrl + Maj + clic sur une autre face : montrer aussi ses sommets, ou les retirer */
function zmore(e){const h=zhit(e),[u,v]=h?uv0(h):[],z=h&&relief().slice().reverse().find(z=>z.f===h.object.userData.f&&!z.i&&inZ(z,u,v,.01));if(!z)return over();if(kin(zcur()).includes(z))return over();
  if(kin(z).some(x=>zm.has(x.id)))for(const x of kin(z)){zm.delete(x.id);for(const k of[...vs])if(k.startsWith(x.id+'|'))vs.delete(k)}else zm.add(z.id);hi();draw();over();say(zm.size?zm.size+1+' faces : choisissez leurs sommets':'Une seule face')}
$('p3').addEventListener('pointerdown',e=>{const h=tool==='vert'&&e.target.closest('[data-v]');if(!h||e.button||!e.isPrimary)return;const[id,i]=h.dataset.v.split('|'),z=relief().find(z=>z.id===id),me0=z&&outline(z).flat().find(p=>p.k===i),p=me0&&vpos(z,me0.a);if(!p)return;if(!vs.has(h.dataset.v))vs=new Set([h.dataset.v]);e.preventDefault();e.stopPropagation();zhit(e);
  // les autres sommets choisis suivent, ainsi que les sommets confondus des zones liées
  const Q=vsel().flatMap(o=>o.s.map(a=>vpos(o.z,a.a))).filter(Boolean);
  const L=zset().flatMap(x=>outline(x).flat().flatMap(({a,k:j,off})=>{const q=!off&&vpos(x,a);return q&&Q.some(p=>q.distanceTo(p)<.02)?[{z:x,j,a,q,o:x.m?.[j]||[0,0],e:plane(x,a)}]:[]})),me=L.find(l=>l.z===z&&l.j===i),pn=me.e[0].clone().cross(me.e[1]).normalize();
  // zones superposées : leurs déplacements s'ajoutent, une seule doit bouger
  const M=[];for(const l of L.slice().reverse()){const near=c=>[0,1].map(i=>l.a[i]+(c.c[i]-l.a[i])*.05),C=faces(F[l.z.f]).filter(c=>inZ(l.z,...c.c)&&c.uv.some(a=>dist(a,l.a)<.008));l.in=y=>y.z!==l.z&&y.z.f===l.z.f&&y.q.distanceTo(l.q)<.02&&C.length>0&&C.every(c=>inZ(y.z,...near(c)));if(M.some(l.in))continue;for(let i=M.length;i--;)if(M[i].in(l))M.splice(i,1);M.push(l)}
  zd={k:'vert',z,L:M,p,pn,v:h.dataset.v,xy:[e.clientX,e.clientY],id:e.pointerId};zd.s=vhit()||p.clone();$('p3').setPointerCapture(e.pointerId);over()},true);
/* Ctrl + clic sur une arête : ajouter un sommet */
const ctrl=v=>$('s3').classList.toggle('ctrl',!!v&&tool==='vert');for(const ev of['keydown','keyup'])addEventListener(ev,e=>ctrl((e.ctrlKey||e.metaKey)&&!e.shiftKey));addEventListener('blur',()=>ctrl(false));$('p3').addEventListener('pointermove',e=>ctrl((e.ctrlKey||e.metaKey)&&!e.shiftKey),true);
$('p3').addEventListener('pointerdown',e=>{if(tool!=='vert'||!(e.ctrlKey||e.metaKey)||e.button||!e.isPrimary||e.target.closest('[data-v]'))return;ctrl(true);const h=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-e]');if(!h)return;e.preventDefault();e.stopImmediatePropagation();const[id,k]=h.dataset.e.split('|'),z=relief().find(z=>z.id===id);if(!z)return;zhit(e);vadd(z,k)},true);
/* Point visé dans le plan de la face ; rien si elle est vue par la tranche */
function vhit(){if(Math.abs(rc.ray.direction.dot(zd.pn))<.05)return null;return rc.ray.intersectPlane(pl.setFromNormalAndCoplanarPoint(zd.pn,zd.p),new THREE.Vector3)}
/* Début d'une inclinaison : le point saisi suit le curseur le long de la normale du mur */
function lean(e,z,p,u,v){const n=OUT(z),a=arm(z),front=1-n.dot(rc.ray.direction)**2<.08;zd={k:'tilt',z,n,p,front,s:front?0:axis(p,n),y:e.clientY,t0:z.k?Math.sin(z.t*RAD||0)*z.k:Math.tan((z.t||0)*RAD),l:Math.max(a.at(u,v),a.len*.25,.05),id:e.pointerId};$('p3').setPointerCapture(e.pointerId);zform();over()}
$('p3').addEventListener('pointerdown',e=>{if(!tool||e.target!==$('c3')||e.button||!e.isPrimary)return;const h=zhit(e);if(!h)return;const f=F[h.object.userData.f],[u,v]=uv0(h),n=Y(...nrm(f,seg(f,u))),p=h.point.clone();
  if(tool==='slice'){const c=under(e);if(!c)return;const set=ks.some(k=>k.f===c.f&&inP(k.uv,u,v)),T=set?ks.slice():target(e),C=corners(T),q=snapC(e,C.filter(p=>off3(c,M3(p))<.02))||p;zd={k:'slice',c,set,T,T0:T,C,p:q,pn:Y(...c.n),xy:[e.clientX,e.clientY]};hv=[];ks=T;hi()}
  else if(tool==='cut')zd={k:'cut',f,n:h.face.normal.clone(),p,o:[u,v],a:zsnap(f,u,v),xy:[e.clientX,e.clientY]};
  else{const z=relief().slice().reverse().find(z=>z.f===f.id&&!z.i&&inZ(z,u,v,.01));if(!z)return;zs=z.id;if(tool==='vert'){vs.clear();zm.clear(),vfree=false;zform();return over()}if(tool==='tilt'){e.stopPropagation();return lean(e,z,p,u,v)}const front=1-n.dot(rc.ray.direction)**2<.08;zd={k:'push',z,n,p,d:z.d,front,s:front?0:axis(p,n),y:e.clientY}}
  zd.id=e.pointerId;e.stopPropagation();$('p3').setPointerCapture(e.pointerId);zform();over()},true);
$('p3').addEventListener('pointermove',e=>{if(!zd||e.pointerId!==zd.id)return;if(zd.k==='frame')return vframe(e);const h=zhit(e);if(zd.k==='slice')return sliceMove(e,h);
  if(zd.k==='vert'){if(!zd.mv&&dist(zd.xy,[e.clientX,e.clientY])<4)return;zd.mv=1;const q=vhit();if(!q)return;q.sub(zd.s);for(const{z,j,o,e}of zd.L){const m=split(q,e);z.m={...z.m,[j]:[...m.map((n,i)=>Math.round((o[i]+n)*100)/100),...o.slice(2)]}}
    new Set(zd.L.map(l=>l.z.f)).forEach(shape);over();return}
  if(zd.k==='tilt'){const s=zd.front?(zd.y-e.clientY)*.02:axis(zd.p,zd.n)-zd.s;if(!Number.isFinite(s))return;const m=zd.t0+s/zd.l,k=zd.z.k;setTilt(zd.z,Math.round((k?Math.asin(lim(m/k,-1,1)):Math.atan(m))/RAD*10)/10);zform();over();return}
  if(zd.k==='push'){const s=zd.front?(zd.y-e.clientY)*.02:axis(zd.p,zd.n)-zd.s;if(!Number.isFinite(s))return;const K=kin(zd.z),nd=lim(r05(zd.d+s),-10,10);for(const x of K)x.d=nd;K.forEach(x=>shape(x.f));zform();over();return}
  if(zd.e){const q=vhit();if(!q)return;const m=split(q.sub(zd.s),zd.e);return fit(zd.z,zd.g,zd.o[0]+m[0],zd.o[1]+m[1])} // face décalée ou inclinée : viser son plan
  if(zd.k!=='box'&&!zd.mv){if(dist(zd.xy,[e.clientX,e.clientY])<5)return;zd.mv=1;hv=[];hi()}
  const f=zd.f,bd=band(zd.k==='box'?zd.z.u0:zd.o[0]);let q;if(h&&h.object===f.mesh&&band(uv0(h)[0])===bd)q=uv0(h);else{const x=new THREE.Vector3;pl.setFromNormalAndCoplanarPoint(zd.n,zd.p);if(!rc.ray.intersectPlane(pl,x))return;q=nearUV(f,x,bd)}
  if(zd.k==='box')return fit(zd.z,zd.g,...q);
  const a=zd.a,b=zsnap(f,...q);zd.z={f:f.id,u0:Math.min(a[0],b[0]),v0:Math.min(a[1],b[1]),u1:Math.max(a[0],b[0]),v1:Math.max(a[1],b[1]),d:0};over()});
for(const ev of['pointerup','pointercancel'])$('p3').addEventListener(ev,e=>{if(!zd||e.pointerId!==zd.id)return;if(zd.k==='frame')return vframed();if(zd.k==='slice'){const{T,cut}=zd;zd=null;if(ev==='pointerup'&&cut)return slice(T,cut);ks=[];kf=[];kb=[];hi();draw();return over()}if(zd.k==='vert'&&!zd.mv)vs=new Set([zd.v]);const{k,z,mv}=zd;zd=null;if(edit(k)||k==='box'&&!z.all)commit();else if(k==='box');else if(!mv){if(ev==='pointerup')choose(e)}else if(ev==='pointerup'&&z&&z.u1-z.u0>=.1&&z.v1-z.v0>=.1){trim(z);z.id=uid();const old=relief().find(x=>x.id===nz);st.relief=[...relief().filter(x=>x!==old),z];zs=nz=z.id;ks=[];kf=[];kb=[];commit();if(old&&old.f!==z.f)shape(old.f);shape(z.f);zform();say('Face tracée : à ajuster')}over()});
$('p3').addEventListener('pointermove',e=>{if(tool!=='cut'&&tool!=='slice'||zd||e.buttons||e.pointerType==='touch')return;if(e.target===$('c3'))aim(e);else if(hv.length){hv=[];hm=null;hi();draw()}});
$('p3').addEventListener('pointerleave',()=>{hm=null;if(hv.length){hv=[];hi();draw()}});
for(const ev of['keydown','keyup'])addEventListener(ev,e=>{if(tool!=='cut')return;if(e.key==='Alt')e.preventDefault();if(e.key==='Shift'&&hm&&!zd)aim({...hm,shiftKey:ev==='keydown'})});
const pt2=new Map;let pd=null,mv=0;$('c2').addEventListener('pointerdown',e=>{pt2.set(e.pointerId,[e.clientX,e.clientY]);$('c2').setPointerCapture(e.pointerId);mv=0;pd=null});
$('c2').addEventListener('pointermove',e=>{const o=pt2.get(e.pointerId),v=V[pane];if(!o||!v)return;const n=[e.clientX,e.clientY];mv+=dist(o,n);if(pt2.size===1){v.x+=n[0]-o[0];v.y+=n[1]-o[1]}pt2.set(e.pointerId,n);if(pt2.size===2){const[a,b]=[...pt2.values()],r=$('p2').getBoundingClientRect(),D=dist(a,b),m=[(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top];if(pd)zoom(D/pd,m);pd=D}draw2()});
$('c2').addEventListener('pointerup',e=>{pt2.delete(e.pointerId);if(mv<5&&pane==='flat'){const r=$('p2').getBoundingClientRect(),b=base(),i=hit(b.f.id,fr2(e.clientX-r.left,e.clientY-r.top,b));if(i)pick(i)}});$('c2').addEventListener('pointercancel',e=>pt2.delete(e.pointerId));
function zoom(k,m){const v=V[pane],z=Math.max(.05,Math.min(12,v.z*k));k=z/v.z;v.x=m[0]-(m[0]-v.x)*k;v.y=m[1]-(m[1]-v.y)*k;v.z=z}
$('p2').addEventListener('wheel',e=>{e.preventDefault();if(!V[pane])return;const r=$('p2').getBoundingClientRect();zoom(Math.exp(-e.deltaY*.0015),[e.clientX-r.left,e.clientY-r.top]);draw2()},{passive:false});
$('s3').addEventListener('wheel',e=>{e.preventDefault();$('c3').dispatchEvent(new WheelEvent('wheel',e))},{passive:false});
addEventListener('keydown',e=>{if(!admin||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;const z=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase();if(z==='z'){e.preventDefault();e.shiftKey?go(red,und):go(und,red);return}if(z==='y'){e.preventDefault();go(red,und);return}if(z==='s'){e.preventDefault();$('save').click();return}if(tool&&(z==='a'||z==='d')&&!e.shiftKey&&!e.altKey){e.preventDefault();if(!zd)z==='a'?selAll():selNone();return}
  const d=cur();if(tool){if(e.key==='Escape'){if(ks.length){ks=[];kf=[];kb=[];draw();zform();say('Aucune face sélectionnée')}else if(relief().some(z=>z.id===nz)){zs=nz;nz=null;zdel();say('Tracé abandonné')}else if(vs.size){vs.clear();over()}else if(tool==='vert'&&zcur()){zs=null;zm.clear(),vfree=false;zform();over();draw();say('Aucune face choisie')}else setTool('')}else if((e.key==='Delete'||e.key==='Backspace')&&tool!=='cut'){e.preventDefault();tool==='vert'?vdel():zdel()}return}if(!d)return;if(e.key==='Escape')return pick(null);if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return del()}const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(k){e.preventDefault();const s=e.shiftKey?.5:.05;d.dst=tr(d.dst,(x,y)=>[x+k[0]*s,y+k[1]*s]);chg();nums();clearTimeout(addEventListener.t);addEventListener.t=setTimeout(commit,400)}});
/* Molette en 3D : le point du modèle sous le curseur reste fixe ; hors du modèle, plan de la cible */
$('p3').addEventListener('wheel',e=>{if(e.target!==$('c3')&&!$('s3').contains(e.target))return;e.preventDefault();e.stopPropagation();if(!ctl.enabled||zd||!e.deltaY)return;
  const r=$('p3').getBoundingClientRect();cam.updateMatrixWorld();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
  const n=cam.getWorldDirection(new THREE.Vector3),h=rc.intersectObjects(grp.children)[0],p=h?h.point.clone():rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n,ctl.target),new THREE.Vector3);if(!p)return;
  const D=p.clone().sub(cam.position).dot(n);if(!(D>0))return;const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)*(e.ctrlKey?10:1),k=lim(.95**(-dy/100),Math.min(1,ctl.minDistance/D),Math.max(1,ctl.maxDistance/D));
  cam.position.sub(p).multiplyScalar(k).add(p);ctl.target.copy(cam.position).addScaledVector(n,D*k);ctl.update();draw()},{passive:false,capture:true});
function rs(){const r=$('p3').getBoundingClientRect();if(r.width>4){ren.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}if(pane){fit2(true);draw2()}draw()}
new ResizeObserver(rs).observe($('views'));

/* Élévation cotée */
/* Façade transformée vue de face, dans le cadre B (mètres) : projection sur le mur d'origine, le plus saillant devant */
function front(id,B){const f=F[id],w=Math.round(B.w*f.ppm),h=Math.round(B.h*f.ppm),g=new THREE.BufferGeometry,rt=new THREE.WebGLRenderTarget(w,h,{samples:4}),s=new THREE.Scene;
  g.setAttribute('position',new THREE.Float32BufferAttribute(f.fl,3));g.setAttribute('uv',f.mesh.geometry.attributes.uv.clone());g.computeVertexNormals();
  for(const x of f.mesh.geometry.groups)g.addGroup(x.start,x.count,x.materialIndex);const m=[f.tx,...[...f.sk.values()].map(o=>o.tx)].map(t=>new THREE.ShaderMaterial({side:2,uniforms:{map:{value:t}},vertexShader:'varying vec2 t;varying float l;void main(){t=uv;l=.5+.5*abs(normal.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;varying vec2 t;varying float l;void main(){vec3 c=texture2D(map,t).rgb;c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c*l,1.);}'})); // une face inclinée est un peu assombrie
  const o=new THREE.Mesh(g,g.groups.length?m:m[0]);o.frustumCulled=false;s.add(o);const px=new Uint8Array(w*h*4);
  ren.setRenderTarget(rt);ren.clear();ren.render(s,new THREE.OrthographicCamera(B.x,B.x+B.w,B.y,B.y-B.h,-60,60));ren.readRenderTargetPixels(rt,0,0,w,h,px);ren.setRenderTarget(null);rt.dispose();g.dispose();m.forEach(x=>x.dispose());
  const c=mk(w,h),x=c.getContext('2d'),im=mkI(w,h);for(let y=0;y<h;y++)im.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);x.putImageData(im,0,0);draw();return c}
const rimF=z=>{if(band(z.u0)>=0)return[];const g=st.geo?.[z.f]&&faces(F[z.f]).filter(c=>inZ(z,...c.c)),z0=zoff(z),o=(u,v)=>{for(const c of g||[]){const i=c.uv.findIndex(a=>dist(a,[u,v])<.008);if(i>=0)return[0,(c.q[i][5]??u)-u,(c.q[i][6]??v)-v]}return z0(u,v)};return(z.x||z.r?outline(z).flatMap(l=>edges(l).map(e=>[e.w[0].a,e.w.at(-1).a])):rim(z)).map(s=>s.map(a=>{const d=o(...a);return[a[0]+d[1],a[1]+d[2]]}))};
const C=cotes({rim:rimF,front,F,st:()=>st,commit,say,give,bake,uid,ro:()=>!admin});

/* Image PNG de la vue 3D : fond du ciel puis rendu, sans les poignées */
$('shot').onclick=()=>{ren.render(sc,cam);const g=ren.domElement,c=mk(g.width,g.height),x=c.getContext('2d');x.fillStyle=getComputedStyle(document.querySelector('main')).backgroundColor;x.fillRect(0,0,c.width,c.height);x.drawImage(g,0,0);c.toBlob(async b=>{if(await give('vue_3d.png',b))say('Image exportée')},'image/png')};

/* Connexion par lien envoyé à l'administrateur */
$('login').onclick=async()=>{if(!local)return $('dlog').showModal();try{await post(admin?'logout':'local-login',{});location.reload()}catch(x){say(x.message)}}; // en local : bascule visiteur / administrateur
$('flog').onsubmit=async e=>{e.preventDefault();const b=$('lsend');b.disabled=true;$('lmsg').textContent='Envoi…';try{await post('login',{email:$('lmail').value});$('lmsg').textContent='Si cette adresse est celle de l’administrateur, un lien de connexion vient d’être envoyé.'}catch(x){$('lmsg').textContent=x.message}b.disabled=false};
$('lout').onclick=async()=>{try{await post('logout',{})}catch{}location.reload()};

/* Démarrage */
async function start(){
  try{({admin,local=false}=await api('me'))}catch{}
  document.body.classList.toggle('admin',admin);$('flog').hidden=admin;$('out').hidden=!admin;$('login').title=local?(admin?'Mode administrateur : passer en visiteur':'Mode visiteur : passer en administrateur'):admin?'Administrateur connecté':'Connexion administrateur';if(local)$('login').setAttribute('aria-pressed',admin);$('login').setAttribute('aria-label',$('login').title);
  if(!admin)$('tip3').textContent=TIP['']='Glisser : tourner · clic droit ou deux doigts : déplacer · molette : zoom';
  let s=null,src='',draft=null;if(admin)try{draft=JSON.parse(localStorage.getItem(KEY))}catch{}
  let sv=null;try{sv=await api('state')}catch{}
  // états antérieurs au renommage de « Angle courbe » en « Place »
  const pl=s=>s.replace(/"name":"Angle( courbe)? ·/g,'"name":"Place ·');if(draft?.st)draft.st=pl(draft.st);if(sv)sv.json=pl(sv.json);
  try{if(draft&&(!sv||draft.t>sv.t))s=JSON.parse(draft.st),src='d';else if(sv)s=JSON.parse(sv.json),src='s'}catch{}
  if(!valid(s)){s={v:1,decals:clone(M.decals),photos:[]};src=''}
  // fichiers supprimés : un onglet ou un brouillon ancien peut encore les citer
  s.photos=(s.photos||[]).filter(p=>!M.retired?.includes(p.asset)||s.decals.some(d=>d.photo===p.id));
  await extras(s.photos);st=s;last=snap();saved=sv?sv.json:src?'':last;opts();let i=0;
  for(const d of st.decals){layer(d);$('lt').textContent='Redressement des textures…';$('lp').value=.6+.4*++i/st.decals.length;await new Promise(r=>setTimeout(r))}
  modern();last=snap();all();hist();rs();look('angle');cam.position.set(11,15,64);ctl.target.set(3,8.5,8);if(cam.aspect<1)cam.position.set(30,24,100);ctl.update();$('load').hidden=true;
  say(src==='s'?(admin?'État enregistré rechargé':''):src?'Brouillon rechargé, non enregistré':'');$('snote').textContent='« Enregistrer » publie l’état pour tous les visiteurs. Un brouillon est aussi gardé dans ce navigateur.';
  window.__ready=true}
window.__dbg={solid,alike,valid,project,load,PH,C,cam,ctl,F,glb,get st(){return st},pick,look,draw,cur,setPane};
start();
