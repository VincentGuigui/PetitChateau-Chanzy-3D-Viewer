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
  f.mesh=new THREE.Mesh(geo(f.pos,f.uv),new THREE.MeshLambertMaterial({map:f.tx,side:2}));f.mesh.name=f.id;f.mesh.userData.f=f.id;grp.add(f.mesh)}
const step=new THREE.Mesh(geo(M.step),new THREE.MeshLambertMaterial({color:0x6d747c,side:2}));step.name='decroches';grp.add(step);
for(const m of grp.children.slice()){const l=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry,12),new THREE.LineBasicMaterial({color:0xb3402a}));l.visible=false;sc.add(l);wires.push(l)}
const gr=new THREE.Mesh(new THREE.CircleGeometry(62,72),new THREE.MeshLambertMaterial({color:0xb9b6ae,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2}));gr.rotation.x=-Math.PI/2;gr.position.y=.3;sc.add(gr);
function street(t,x,y,a,w=17){const c=mk(1024,128),g=c.getContext('2d');g.font='600 78px Archivo,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#4a4f55';g.fillText(t,512,64);const m=new THREE.Mesh(new THREE.PlaneGeometry(w*1.4,w*.175),new THREE.MeshBasicMaterial({map:Object.assign(new THREE.CanvasTexture(c),{colorSpace:THREE.SRGBColorSpace}),transparent:true}));m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,a,0);m.position.copy(Y(x,y,.42));sc.add(m)}
street('Rue du Petit Château',-23,-17,-.69);street('Rue du Général Chanzy',34,-14,.81);street('Rue de Valmy',-37,18,.64);
/* (u,v) d'une façade -> point 3D */
function P3(f,u,v){if(f.id==='toit'){return Y(u-36,v-17,20.12)}
  const L=f.line;f.S??=L.reduce((a,p,i)=>(i&&a.push(a[i-1]+dist(p,L[i-1])),a),[0]);let k=0;while(k<L.length-2&&u>f.S[k+1])k++;
  const l=f.S[k+1]-f.S[k],t=(u-f.S[k])/l,nx=(L[k+1][1]-L[k][1])/l,ny=-(L[k+1][0]-L[k][0])/l;return Y(lerp(L[k][0],L[k+1][0],t)+nx*.06,lerp(L[k][1],L[k+1][1],t)+ny*.06,v)}
function look(id){const f=F[id];let t,p;
  if(id==='toit'){t=new THREE.Vector3(0,14,0);p=new THREE.Vector3(-6,88,42)}
  else{const L=f.line,a=L[0],b=L[L.length-1],n=[b[1]-a[1],a[0]-b[0]],l=Math.hypot(...n),m=id==='cour'?[2,4]:[(a[0]+b[0])/2,(a[1]+b[1])/2];let nx=n[0]/l,ny=n[1]/l;if(id==='cour'){nx=.1;ny=1}
    const w=id==='cour'?62:Math.max(l,18),D=Math.max(w/(2*Math.tan(19*Math.PI/180)*Math.max(.4,cam.aspect)),32)*1.12;t=Y(m[0],m[1],id==='cour'?6:10);p=Y(m[0]+nx*D,m[1]+ny*D,id==='cour'?42:13)}
  ctl.target.copy(t);cam.position.copy(p);ctl.update();draw()}
let raf=0;function draw(){raf||=requestAnimationFrame(()=>{raf=0;ren.render(sc,cam);over()})}

/* Composition des textures par façade */
const LC=new Map;
function layer(d,q=1){const f=F[d.facade],ph=PH[d.photo];if(!ph||!convex(d.dst)||!convex(d.src))return null;
  const k=q+JSON.stringify([d.src,d.dst,d.facade,d.photo,d.lum,d.temp,d.op,d.feather,d.sky,d.tile]),c=LC.get(d.id);if(c&&c.k===k)return c;
  const s=f.ppm*q,W=f.w*s,H=f.h*s,xs=d.dst.map(p=>p[0]*s),ys=d.dst.map(p=>H-p[1]*s),b=[Math.max(0,Math.floor(Math.min(...xs))),Math.max(0,Math.floor(Math.min(...ys))),Math.min(W|0,Math.ceil(Math.max(...xs))),Math.min(H|0,Math.ceil(Math.max(...ys)))],im=warp(d,ph,s,f.h,b,mkI);
  let o={k,q,b,c:null};if(im){o.c=mk(im.width,im.height);o.c.getContext('2d').putImageData(im,0,0)}LC.set(d.id,o);return o}
function bake(fid,q=1){const f=F[fid],x=f.cv.getContext('2d');x.fillStyle=fid==='toit'?'#c9b89c':'#cfc6b2';x.fillRect(0,0,f.cv.width,f.cv.height);
  for(const d of st.decals)if(d.facade===fid&&d.on){const l=layer(d,d.id===sel?q:1);if(l&&l.c)x.drawImage(l.c,l.b[0]/l.q,l.b[1]/l.q,l.c.width/l.q,l.c.height/l.q)}
  f.tx.needsUpdate=true;if(q===1)seen(fid);draw();if(pane)draw2()}
/* Textures réellement visibles : du dessus vers le dessous, à 8 px par mètre, dans le contour des murs */
const US=new Map;
function seen(fid){const f=F[fid],w=Math.ceil(f.w*8),h=Math.ceil(f.h*8),k=8/f.ppm,x=mk(w,h).getContext('2d',{willReadFrequently:true}),px=()=>x.getImageData(0,0,w,h).data;
  if(!f.msk){x.beginPath();for(let i=0;i<f.uv.length;i+=6){for(let j=0;j<6;j+=2)x[j?'lineTo':'moveTo'](f.uv[i+j]*f.w*8,(1-f.uv[i+j+1])*f.h*8);x.closePath();x.fill();x.beginPath()}const p=px();f.msk=Float32Array.from({length:w*h},(_,i)=>p[i*4+3]>250?1:0)}
  const free=f.msk.slice();
  for(const d of st.decals.filter(d=>d.facade===fid).reverse()){let n=0;const l=d.on?layer(d):null;
    if(l&&l.c){x.clearRect(0,0,w,h);x.drawImage(l.c,l.b[0]*k,l.b[1]*k,l.c.width*k,l.c.height*k);const p=px(),m=.3*(d.op??1);for(let i=0;i<free.length;i++){const a=p[i*4+3]/255;if(!a||!free[i])continue;if(a*free[i]>m)n++;free[i]*=1-a}}
    US.set(d.id,n>=6)}
  document.querySelectorAll('.row').forEach(r=>{const d=st.decals.find(d=>d.id===r.dataset.id);if(d&&d.facade===fid)sign(r.querySelector('.off'),d)})}
function sign(e,d){const t=d.on?'Non utilisée dans le rendu 3D : recouverte, transparente ou hors du mur':'Non utilisée dans le rendu 3D : case décochée';e.hidden=US.get(d.id)!==false;e.title=t;e.setAttribute('aria-label',t)}
let ft=0;function live(fid){bake(fid,.4);clearTimeout(ft);ft=setTimeout(()=>bake(fid),180)}
/* Texture seule, aplatie */
function flat(d,max=1600){const ph=PH[d.photo];let[w,h]=d.tile||size(d.dst);const s=Math.min(64,max/Math.max(w,h)),c=mk(w*s|0,h*s|0),im=ph&&convex(d.src)?warp({...d,dst:[[0,h],[w,h],[w,0],[0,0]],feather:0,tile:null,op:1},ph,s,h,[0,0,c.width,c.height],mkI):null;if(im)c.getContext('2d').putImageData(im,0,0);return c}

/* Historique et enregistrement */
const snap=()=>JSON.stringify(st);let last='';
function commit(){const n=snap();if(n===last)return;und.push(last);if(und.length>80)und.shift();red=[];last=n;hist();try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),st:n}))}catch{}say(last===saved?'Prêt':'Modifications non enregistrées')}
/* Le bouton Enregistrer ressort tant que l'état affiché diffère de l'état enregistré */
function hist(){const w=last!==saved;$('save').classList.toggle('wait',w);$('save').title=w?'Modifications en attente (Ctrl+S)':'Tout est enregistré';$('undo').disabled=!und.length;$('redo').disabled=!red.length}
function go(a,b){if(!a.length)return;b.push(last);last=a.pop();st=JSON.parse(last);if(!cur())sel=null;hist();all();try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),st:last}))}catch{}say(last===saved?'Prêt':'Modifications non enregistrées')}
$('undo').onclick=()=>go(und,red);$('redo').onclick=()=>go(red,und);
const all=()=>{for(const f in F){shape(f);bake(f)}zform();names();list();form();C.form();C.refresh()};
$('save').onclick=async()=>{if(!admin)return;const t=Date.now(),s=snap();$('save').disabled=true;try{await post('save',{json:s,t});saved=s;hist();say('Enregistré à '+new Date(t).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'}));}
  catch(e){try{localStorage.setItem(KEY,JSON.stringify({t,st:s}));say((e.status===401?'Session expirée, reconnectez-vous':'Enregistrement impossible : '+e.message)+'. Brouillon gardé dans ce navigateur')}catch{say('Enregistrement impossible : exportez le projet')}}$('save').disabled=false};
const valid=o=>o&&Array.isArray(o.decals)&&(!o.relief||Array.isArray(o.relief)&&o.relief.every(z=>F[z.f]&&[z.u0,z.v0,z.u1,z.v1,z.d,z.t??0].every(Number.isFinite)&&(!z.h||z.h in OPP)))&&o.decals.every(d=>F[d.facade]&&[d.src,d.dst].every(q=>Array.isArray(q)&&q.length===4&&q.every(p=>p.length===2&&p.every(Number.isFinite))));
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
  setTool('');zs=null;sel=null;st={...o,photos:refs};LC.clear();commit();all();
  const v=pj?.vue,ok=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);if(v&&ok(v.position)&&ok(v.cible)){cam.position.fromArray(v.position);ctl.target.fromArray(v.cible);ctl.update()}draw();return lost}
async function open_(f){say('Import du projet…');await wait();try{const l=await load(f);say(l.length?'Projet importé, photo introuvable : '+l.join(', '):'Projet importé, non enregistré')}catch(e){console.error(e);say('Import impossible : '+e.message)}}
$('jin').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)open_(f)};
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{document.querySelector('aside').dataset.tab=b.dataset.tab;document.querySelectorAll('#tabs button').forEach(x=>x.setAttribute('aria-selected',x===b))});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

/* Export GLB */
export async function glb(){const g=new THREE.Group;g.name='Batiment';
  for(const f of M.facades){bake(f.id);const t=new THREE.CanvasTexture(f.cv);t.colorSpace=THREE.SRGBColorSpace;t.name=slug(f.name);t.userData.mimeType='image/jpeg';const m=new THREE.Mesh(f.mesh.geometry,new THREE.MeshStandardMaterial({map:t,roughness:1,metalness:0,side:2,name:slug(f.name)}));m.name=slug(f.name);g.add(m)}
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
function pick(id,fly){const o=cur();sel=id;if(o)bake(o.facade);document.querySelectorAll('.row').forEach(r=>{const on=r.dataset.id===id;r.classList.toggle('on',on);if(on&&!fly)r.scrollIntoView({block:'nearest'})});const d=cur();if(d&&fly){const f=F[d.facade];if(f.last!==1){for(const k in F)F[k].last=0;f.last=1;look(d.facade)}}form();if(pane){fit2();draw2()}draw()}

/* Réglages */
const mid=q=>[q.reduce((a,p)=>a+p[0],0)/4,q.reduce((a,p)=>a+p[1],0)/4],ang=q=>Math.atan2(q[1][1]-q[0][1],q[1][0]-q[0][0]);
const tr=(q,f)=>q.map(p=>f(p[0],p[1]).map(v=>Math.round(v*1e4)/1e4));
function rot(q,a){const[c,d]=mid(q),C=Math.cos(a),S=Math.sin(a);return tr(q,(x,y)=>[c+(x-c)*C-(y-d)*S,d+(x-c)*S+(y-d)*C])}
function sca(q,kx,ky,o=mid(q)){const a=ang(q),C=Math.cos(a),S=Math.sin(a);return tr(q,(x,y)=>{const X=((x-o[0])*C+(y-o[1])*S)*kx,Z=(-(x-o[0])*S+(y-o[1])*C)*ky;return[o[0]+X*C-Z*S,o[1]+X*S+Z*C]})}
function nums(){const d=cur();if(!d)return;const[c,e]=mid(d.dst),[w,h]=size(d.dst),v={x:c,y:e,w,h,r:ang(d.dst)*180/Math.PI};for(const k in v){const i=$('f-'+k);if(document.activeElement!==i)i.value=(Math.round(v[k]*100)/100)}}
function form(){const d=cur();$('ed').hidden=!d;$('ed').style.display=d?'grid':'none';$('none').hidden=!!d;$('hnd').hidden=!d;if(!d)$('rn').textContent='Rendu';$('dup').disabled=$('ext').disabled=$('del').disabled=$('rep').disabled=!d;if(!d)return;nums();$('f-name').value=d.name;$('rn').textContent='Rendu · '+d.name;$('f-fac').value=d.facade;$('f-pname').value=PH[d.photo]?.name||'';for(const k of['lum','temp','op','feather','sky'])$('f-'+k).value=d[k];$('f-tile').checked=!!d.tile;$('tl').hidden=!d.tile;if(d.tile){$('f-tw').value=d.tile[0];$('f-th').value=d.tile[1]}}
const on=(i,ev,f)=>$(i).addEventListener(ev,f),chg=()=>{const d=cur();live(d.facade);over()};
for(const k of['x','y','w','h','r'])on('f-'+k,'input',()=>{const d=cur(),v=parseFloat($('f-'+k).value.replace(',','.'));if(!d||!Number.isFinite(v))return;const[c,e]=mid(d.dst),[w,h]=size(d.dst);
  if(k==='x')d.dst=tr(d.dst,(x,y)=>[x+v-c,y]);if(k==='y')d.dst=tr(d.dst,(x,y)=>[x,y+v-e]);if(k==='w'&&v>=.1)d.dst=sca(d.dst,v/w,1);if(k==='h'&&v>=.1)d.dst=sca(d.dst,1,v/h);if(k==='r')d.dst=rot(d.dst,v*Math.PI/180-ang(d.dst));chg()});
for(const k of['x','y','w','h','r','lum','temp','op','feather','name','tw','th'])on('f-'+k,'change',()=>{commit();if(k==='name'||k==='lum'||k==='temp')list()});
for(const k of['lum','temp','op','feather'])on('f-'+k,'input',()=>{cur()[k]=+$('f-'+k).value;chg()});
on('f-name','input',()=>{cur().name=$('f-name').value});
on('f-sky','change',()=>{cur().sky=+$('f-sky').value;chg();commit()});
on('f-tile','change',()=>{const d=cur();d.tile=$('f-tile').checked?[2,2]:null;form();chg();commit()});
on('f-tw','input',()=>{const v=+$('f-tw').value;if(v>=.1){cur().tile[0]=v;chg()}});on('f-th','input',()=>{const v=+$('f-th').value;if(v>=.1){cur().tile[1]=v;chg()}});
on('f-fac','change',()=>{const d=cur(),o=d.facade,n=F[$('f-fac').value],[c,e]=mid(d.dst);d.facade=n.id;d.dst=tr(d.dst,(x,y)=>[x-c+n.w/2,y-e+Math.min(n.h/2,10)]);bake(o);bake(n.id);commit();list();look(n.id);form();fit2();draw2()});
on('f-pname','change',()=>{const d=cur();if(!d)return;const v=$('f-pname').value.trim(),n={...st.names};if(v)n[d.photo]=v;else delete n[d.photo];st.names=n;names();form();commit()});
const ctr=p=>[[.25,.25],[.75,.25],[.75,.75],[.25,.75]].map(([x,y])=>[Math.round(p.w*x),Math.round(p.h*y)]);
let prop=false;$('square').setAttribute('aria-pressed','false');$('square').title='Proportionnel : en mode Taille, les coins gardent les proportions';$('square').onclick=()=>{prop=!prop;$('square').setAttribute('aria-pressed',prop)};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('square').disabled=mode==='persp';over()});
function ord(s){const d=cur(),A=st.decals,i=A.indexOf(d);let j=i+s;while(A[j]&&A[j].facade!==d.facade)j+=s;if(!A[j])return;A.splice(i,1);A.splice(j,0,d);commit();bake(d.facade);list()}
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
function create(p,o){const r=cur();if(repl&&r){repl=false;$('dadd').close();r.photo=p.id;r.src=ctr(p);r.sky=0;form();bake(r.facade);commit();list();setPane('photo');return}const f=F[o?.f||near()],w=6,h=6*p.h/p.w,c=o?.p[0]??f.w/2,e=o?.p[1]??Math.min(f.h/2,10);$('dadd').close();put({id:uid(),name:f.name+' · Nouvelle texture',facade:f.id,photo:p.id,src:ctr(p),dst:[[c-w/2,e+h/2],[c+w/2,e+h/2],[c+w/2,e-h/2],[c-w/2,e-h/2]],lum:1,temp:0,feather:0,sky:0,tile:null,on:1,op:1});look(f.id);setPane('photo')}
let repl=false;const chooser=r=>{repl=r;$('dadd').querySelector('h2').textContent=r?'Photo de remplacement':'Photo à utiliser';const g=$('phs');g.replaceChildren(...Object.values(PH).map(p=>{const b=document.createElement('button'),i=mk(160,90);const k=Math.max(160/p.w,90/p.h);i.getContext('2d').drawImage(p.c,(160-p.w*k)/2,(90-p.h*k)/2,p.w*k,p.h*k);i.style.width='100%';const s=document.createElement('span');s.textContent=p.name;b.append(i,s);b.onclick=()=>create(p);return b}));$('dadd').showModal()};$('add').onclick=()=>chooser(false);$('rep').onclick=()=>{if(cur())chooser(true)};$('dadd').addEventListener('close',()=>{setTimeout(()=>{if(!$('dadd').open)repl=false})});
$('upl').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)addPic(f)};
async function addPic(f,o){try{const u=URL.createObjectURL(f),im=await pic(u),id=uid(),name=f.name.replace(/\.\w+$/,''),p=reg(id,name,im,{user:1}),blob=await new Promise(r=>p.c.toBlob(r,'image/jpeg',.9)),ref={id,name};
    try{ref.asset=await upload(blob,f)}catch{ref.data=p.c.toDataURL('image/jpeg',.8)}(st.photos??=[]).push(ref);opts();create(p,o)}catch(x){say('Image illisible')}}
/* Glisser-déposer d'images : sur un mur, la texture se place au point de dépôt */
function spot(e){if($('dadd').open)return null;const inside=r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom,a=$('p3').getBoundingClientRect(),b=$('p2').getBoundingClientRect();
  if(pane==='flat'&&inside(b)){const k=base(),p=fr2(e.clientX-b.left,e.clientY-b.top,k);return p[0]>=0&&p[0]<=k.f.w&&p[1]>=0&&p[1]<=k.f.h?{f:k.f.id,p}:null}
  if(a.width<5||!inside(a))return null;rc.setFromCamera(new THREE.Vector2((e.clientX-a.left)/a.width*2-1,1-(e.clientY-a.top)/a.height*2),cam);const h=rc.intersectObjects(M.facades.map(f=>f.mesh))[0];if(!h)return null;const f=F[h.object.userData.f];return{f:f.id,p:[h.uv.x*f.w,h.uv.y*f.h]}}
const hasFile=e=>!!e.dataTransfer&&[...e.dataTransfer.types].includes('Files'),dropOk=()=>admin&&$('load').hidden,dropUi=v=>document.body.classList.toggle('drop',v);
addEventListener('dragover',e=>{if(!hasFile(e))return;e.preventDefault();const ok=dropOk();e.dataTransfer.dropEffect=ok?'copy':'none';dropUi(ok)});
addEventListener('dragleave',e=>{if(!e.relatedTarget)dropUi(false)});
addEventListener('drop',async e=>{if(!hasFile(e))return;e.preventDefault();dropUi(false);if(!dropOk())return;const pz=[...e.dataTransfer.files].find(f=>/\.(zip|json)$/i.test(f.name));if(pz)return open_(pz);const fs=[...e.dataTransfer.files].filter(f=>f.type.startsWith('image/'));if(!fs.length)return say('Déposez un fichier image');const o=spot(e);for(const f of fs)await addPic(f,o)});
function opts(){$('f-fac').replaceChildren(...M.facades.map(f=>new Option(f.name,f.id)))}

/* Vue 2D : façade à plat ou photo source */
const V={flat:null,photo:null};let vk='';
const base=()=>{const d=cur();if(pane==='photo')return d&&PH[d.photo]?{k:'p'+d.photo,c:PH[d.photo].c,w:PH[d.photo].w,h:PH[d.photo].h}:null;const f=F[d?d.facade:near()];return{k:'f'+f.id,c:f.cv,w:f.cv.width,h:f.cv.height,f}};
function fit2(force){if(!pane)return;const b=base();if(!b)return;if(!force&&vk===pane+b.k)return;vk=pane+b.k;const r=$('p2').getBoundingClientRect(),z=Math.min(r.width/b.w,(r.height-40)/b.h)*.94;V[pane]={z,x:(r.width-b.w*z)/2,y:(r.height-b.h*z)/2}}
function draw2(){if(!pane)return;$('full').hidden=pane!=='photo'||!cur()||!PH[cur().photo];const c=$('c2'),r=$('p2').getBoundingClientRect(),dp=Math.min(2,devicePixelRatio);c.width=r.width*dp;c.height=r.height*dp;const x=c.getContext('2d'),b=base();$('tip2').textContent=pane==='photo'?(b?'Ronds : placer les 4 coins de la zone à redresser · carrés : déplacer tout un côté':'Choisissez d’abord une texture.'):'Glisser la texture pour la déplacer · fond : naviguer · molette : zoom';if(b){fit2();const v=V[pane];x.setTransform(dp*v.z,0,0,dp*v.z,dp*v.x,dp*v.y);x.drawImage(b.c,0,0)}over()}
const to2=(p,b)=>{const v=V[pane];const[x,y]=b.f?[p[0]*b.f.ppm,(b.f.h-p[1])*b.f.ppm]:p;return[x*v.z+v.x,y*v.z+v.y]};
const fr2=(x,y,b)=>{const v=V[pane],X=(x-v.x)/v.z,Yy=(y-v.y)/v.z;return b.f?[X/b.f.ppm,b.f.h-Yy/b.f.ppm]:[X,Yy]};
function setPane(p){const id=near(),co=p==='cote';if(co){setTool('');pick(null);p=''}pane=p;if(p&&tool)setTool('');document.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pane===(co?'cote':p)));if(co||C.open)C.toggle(co,id);$('p2').hidden=!p;$('views').classList.toggle('two',!!p);rs();const d=cur();if(d)look(d.facade)}
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>setPane(b.dataset.pane));document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>C.open?C.face(b.dataset.cam):look(b.dataset.cam));$('topersp').onclick=()=>setPane('photo');
$('full').onclick=()=>{const d=cur(),p=d&&PH[d.photo];if(!p)return;d.src=[[0,0],[p.w,0],[p.w,p.h],[0,p.h]];bake(d.facade);commit();list();draw2()};
$('wire').onclick=()=>{const v=!wires[0].visible;wires.forEach(w=>w.visible=v);$('wire').setAttribute('aria-pressed',v);draw()};
$('tex').onclick=()=>{const v=$('tex').getAttribute('aria-pressed')!=='true';$('tex').setAttribute('aria-pressed',v);for(const f of M.facades){f.mesh.material.map=v?f.tx:null;f.mesh.material.color.set(v?0xffffff:f.id==='toit'?0xb5542a:0xe6e0d6);f.mesh.material.needsUpdate=true}draw()};

/* Poignées */
const el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p.append(e);return e};
let drag=null;
function over(){for(const w of['s3','s2']){const s=$(w);if(drag&&drag.w===w){paint(w,s);continue}s.replaceChildren();s._=null;paint(w,s)}}
const s3=v=>{const r=$('p3'),q=v.clone().project(cam);return q.z>1?null:[(q.x+1)/2*r.clientWidth,(1-q.y)/2*r.clientHeight]};
function paint(w,s){if(w==='s3'&&tool){s.replaceChildren();s._=null;zones(s);return}const d=cur();if(!d||(w==='s2'&&!pane)){s.replaceChildren();s._=null;return}
  const b=w==='s2'?base():null;if(w==='s2'&&(!b||!V[pane]))return;const photo=w==='s2'&&pane==='photo',q=photo?d.src:d.dst,f=F[d.facade],P=w==='s3'?p=>s3(P3(f,p[0],p[1])):p=>to2(p,b);
  if(!s._){const o=s._={};o.l=el('path',{fill:photo||w==='s2'?'transparent':'none',stroke:'#ff5a36','stroke-width':2.5,'stroke-linejoin':'round',class:w==='s2'?'h':'','data-h':'m'},s);o.h={};
    const add=(k,sh)=>{const g=el('g',{class:'h','data-h':k},s);el('circle',{r:17,fill:'transparent'},g);if(sh==='c')el('circle',{r:7.5,fill:'#fff',stroke:'#ff5a36','stroke-width':3},g);if(sh==='s')el('rect',{x:-5,y:-5,width:10,height:10,fill:'#ff5a36',stroke:'#fff','stroke-width':2},g);if(sh==='m'){el('circle',{r:12,fill:'#ff5a36',stroke:'#fff','stroke-width':2},g);el('path',{d:'M-7 0H7M0-7V7M-7 0l2.5-2.5M-7 0l2.5 2.5M7 0L4.500-2.5M7 0L4.500 2.500M0-7l-2.500 2.500M0-7l2.500 2.500M0 7l-2.500-2.500M0 7l2.500-2.500',stroke:'#fff','stroke-width':1.6,fill:'none'},g)}if(sh==='r'){el('circle',{r:8,fill:'#1d242c',stroke:'#fff','stroke-width':2},g);el('path',{d:'M-3.500 1a3.500 3.500 0 1 1 2 2.500',stroke:'#fff','stroke-width':1.500,fill:'none'},g)}o.h[k]=g};
    for(let i=0;i<4;i++){add('e'+i,'s');add('c'+i,'c')}add('m','m');if(!photo)add('r','r')}
  const o=s._,pts=[];for(let i=0;i<4;i++)for(let t=0;t<10;t++)pts.push(P([lerp(q[i][0],q[(i+1)%4][0],t/10),lerp(q[i][1],q[(i+1)%4][1],t/10)]));
  o.l.setAttribute('d',pts.some(p=>!p)?'':'M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')+'Z');
  const pos=(k,p)=>{const g=o.h[k];if(!g)return;p?(g.setAttribute('transform',`translate(${p[0]} ${p[1]})`),g.style.display=''):g.style.display='none'};
  for(let i=0;i<4;i++){pos('c'+i,P(q[i]));const n=q[(i+1)%4];pos('e'+i,P([(q[i][0]+n[0])/2,(q[i][1]+n[1])/2]))}pos('m',P(mid(q)));
  if(!photo){const m=[(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2],a=P(m),c=P(mid(q));if(a&&c){const l=Math.hypot(a[0]-c[0],a[1]-c[1])||1;pos('r',[a[0]+(a[0]-c[0])/l*30,a[1]+(a[1]-c[1])/l*30])}}}
const rc=new THREE.Raycaster,pl=new THREE.Plane;
function uv3(e,f,loose){const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObject(f.mesh)[0];if(h)return[h.uv.x*f.w,h.uv.y*f.h];if(!loose)return null;
  const d=cur(),[c,g]=mid(d.dst),a=P3(f,c,g),b=P3(f,c+.5,g),k=P3(f,c,g+.5),v=new THREE.Vector3;pl.setFromCoplanarPoints(a,b,k);if(!rc.ray.intersectPlane(pl,v))return null;v.sub(a);return[c+v.dot(b.clone().sub(a).normalize()),g+v.dot(k.clone().sub(a).normalize())]}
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
$('c3').addEventListener('pointerup',e=>{if(!admin||tool||!dn||e.button||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>5)return;const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObjects(grp.children)[0];if(!h||!h.object.userData.f)return pick(null);const f=F[h.object.userData.f];pick(hit(f.id,[h.uv.x*f.w,h.uv.y*f.h]))});
/* Relief : zones découpées dans un plan puis décalées selon sa normale */
const relief=()=>st.relief??[],zcur=()=>relief().find(z=>z.id===zs),r05=n=>Math.round(n*20)/20,lim=(n,a,b)=>Math.max(a,Math.min(b,n)),fmt=n=>n.toLocaleString('fr',{maximumFractionDigits:2});
const bends=f=>{if(!f.line)return[0,f.w];if(!f.S)P3(f,0,0);return f.S};
const seg=(f,u)=>{const S=bends(f);let k=0;while(k<S.length-2&&u>S[k+1])k++;return k};
const nrm=(f,k)=>{if(!f.line)return[0,0,1];const a=f.line[k],b=f.line[k+1],l=dist(a,b);return[(b[1]-a[1])/l,(a[0]-b[0])/l,0]};
function clip(p,ax,c){const lo=[],hi=[],D=v=>{const n=v[ax]-c;return Math.abs(n)<.002?0:n};p.forEach((a,i)=>{const b=p[(i+1)%p.length],x=D(a),y=D(b);if(x<=0)lo.push(a);if(x>=0)hi.push(a);if(x*y<0){const m=a.map((n,j)=>lerp(n,b[j],x/(x-y)));m[ax]=c;lo.push(m);hi.push(m)}});
  if(p.every(v=>D(v)<=0))return[p];if(p.every(v=>D(v)>=0))return[p];return[lo,hi].filter(q=>q.length>2)}
/* Sélection de plans : morceaux de mur (triangles recoupés par les zones), regroupés par plan contigu */
let ks=[],hv=[],hm=null;
const glowM=o=>{const m=new THREE.Mesh(new THREE.BufferGeometry,new THREE.MeshBasicMaterial({color:0xff5a36,transparent:true,opacity:o,side:2,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.add(new THREE.LineSegments(new THREE.BufferGeometry,new THREE.LineBasicMaterial({color:0xff5a36})));m.visible=false;m.renderOrder=1;sc.add(m);return m},hovM=glowM(.25),selM=glowM(.5);
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function tris(f){if(!f.base){f.base=[];for(let i=0;i<f.pos.length/3;i+=3)f.base.push([0,1,2].map(j=>{const n=i+j;return[f.pos[n*3],f.pos[n*3+1],f.pos[n*3+2],f.uv[n*2]*f.w,f.uv[n*2+1]*f.h]}))}return f.base}
const mkc=(f,p,q)=>{const n=[0,0,0];q.forEach((a,i)=>{const b=q[(i+1)%q.length];for(let j=0;j<3;j++)n[j]+=(a[(j+1)%3]-b[(j+1)%3])*(a[(j+2)%3]+b[(j+2)%3])});const l=Math.hypot(...n),N=n.map(v=>v/(l||1)),uv=p.map(a=>[a[3],a[4]]);
  return{f,q,uv,a:l/2,n:N,o:dot3(N,q[0]),c:[0,1].map(j=>uv.reduce((s,a)=>s+a[j],0)/uv.length)}};
const faces=f=>f.pc??=tris(f).map(p=>mkc(f,p,p));
function inP(p,u,v,e=0){const U=p.map(a=>a[0]),W=p.map(a=>a[1]);if(u<Math.min(...U)-e||u>Math.max(...U)+e||v<Math.min(...W)-e||v>Math.max(...W)+e)return false;let s=0;
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],k=((b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]))/(dist(a,b)||1);if(Math.abs(k)<=e)continue;if(s&&k*s<0)return false;s=k}return true}
const inZ=(z,u,v,e=0)=>z.P?z.P.some(p=>inP(p,u,v,e)):u>z.u0-e&&u<z.u1+e&&v>z.v0-e&&v<z.v1+e;
const cuts=(z,i)=>z.P?z.P.flatMap(p=>p.flatMap((a,j)=>Math.abs(a[i]-p[(j+1)%p.length][i])<.002?[a[i]]:[])):i?[z.v0,z.v1]:[z.u0,z.u1];
const kin=z=>z.g?relief().filter(x=>x.g===z.g):[z];
/* Inclinaison : z.t en degrés (positif : le bord libre sort du mur), z.h bord fixe (b bas, t haut, l gauche, r droite) */
const hinge=z=>z.h||'b',RAD=Math.PI/180;
function arm(z){const h=hinge(z),K=h==='b'||h==='t'?kin(z):[z],u0=z.u0,u1=z.u1,v0=Math.min(...K.map(x=>x.v0)),v1=Math.max(...K.map(x=>x.v1));
  return{len:h==='b'||h==='t'?v1-v0:u1-u0,at:(u,v)=>h==='b'?v-v0:h==='t'?v1-v:h==='l'?u-u0:u1-u}}
function zoff(z){if(!z.t)return()=>z.d;const k=Math.tan(z.t*RAD),a=arm(z);return(u,v)=>z.d+k*a.at(u,v)}
/* Contour d'une zone : bords qui n'appartiennent qu'à un seul morceau */
function rim(z){const E=new Map,k=a=>a.map(n=>Math.round(n*200)).join();for(const p of z.P||[[[z.u0,z.v0],[z.u1,z.v0],[z.u1,z.v1],[z.u0,z.v1]]])p.forEach((a,i)=>{const b=p[(i+1)%p.length],n=[k(a),k(b)].sort().join('|');E.set(n,E.has(n)?null:[a,b])});return[...E.values()].filter(Boolean)}
const off3=(c,a)=>Math.abs(dot3(c.n,a)-c.o);
function joined(A,B){return A.q.some((a,i)=>{const b=A.q[(i+1)%A.q.length],d=[0,1,2].map(j=>b[j]-a[j]),l=Math.hypot(...d);if(l<.01)return false;const pr=p=>{const w=[0,1,2].map(j=>p[j]-a[j]),t=dot3(w,d)/l;return[t,Math.sqrt(Math.max(0,dot3(w,w)-t*t))]};
  return B.q.some((c,j)=>{const[s,x]=pr(c),[t,y]=pr(B.q[(j+1)%B.q.length]);return x<.03&&y<.03&&Math.min(l,Math.max(s,t))-Math.max(0,Math.min(s,t))>.02})})}
function coplan(c){if(c.g)return c.g;let rest=faces(c.f).filter(x=>x!==c&&(x.a<.02||Math.abs(dot3(x.n,c.n))>.995)&&x.q.every(a=>off3(c,a)<.12));const g=[c];for(let i=0;i<g.length;i++)rest=rest.filter(x=>{if(!joined(g[i],x))return true;g.push(x);return false});return c.g=g}
function under(e){const h=zhit(e);if(!h)return null;const f=F[h.object.userData.f],u=h.uv.x*f.w,v=h.uv.y*f.h,p=[h.point.x,-h.point.z,h.point.y];let r=null,m=.05;for(const c of faces(f))if(inP(c.uv,u,v,.01)){const o=off3(c,p);if(o<m){m=o;r=c}}return r}
const target=e=>{const c=under(e);return c?e.shiftKey?[c]:coplan(c):[]};
function glow(m,cs){m.visible=cs.length>0;if(!m.visible)return;const p=[];for(const{q}of cs)for(let i=1;i<q.length-1;i++)for(const a of[q[0],q[i],q[i+1]])p.push(a[0],a[1],a[2]);m.geometry.dispose();m.geometry=geo(p);const l=m.children[0];l.geometry.dispose();l.geometry=new THREE.EdgesGeometry(m.geometry,12)}
function hi(){const cut=tool==='cut',Z=tool==='push'||tool==='tilt'?relief().filter(z=>z.P):[],z=zcur(),K=z?kin(z):[],inn=L=>L.flatMap(z=>faces(F[z.f]).filter(c=>inZ(z,...c.c)));glow(selM,cut?ks:inn(Z.filter(z=>K.includes(z))));glow(hovM,cut?hv:inn(Z.filter(z=>!K.includes(z))))}
function aim(e){hm={clientX:e.clientX,clientY:e.clientY};const g=target(e);if(g.length===hv.length&&g.every((c,i)=>c===hv[i]))return;hv=g;hi();draw()}
function choose(e){const g=target(e);ks=e.altKey?ks.filter(c=>!g.includes(c)):e.ctrlKey||e.metaKey?[...new Set([...ks,...g])]:g;hi();draw();say(ks.length?'Sélection : '+ks.length+(ks.length>1?' faces, ':' face, ')+fmt(ks.reduce((s,c)=>s+c.a,0))+' m²':'Aucune face sélectionnée')}
/* La sélection devient une zone à pousser, une par façade, liées entre elles */
function grab(){const by=new Map;for(const c of ks)by.has(c.f)?by.get(c.f).push(c):by.set(c.f,[c]);ks=[];
  if(by.size===1){const[[f,cs]]=by,z=relief().find(z=>z.f===f.id&&kin(z).length===1&&faces(f).every(c=>inZ(z,...c.c)===cs.includes(c)));if(z){zs=z.id;return}}
  const g=uid(),N=[...by].map(([f,cs])=>{const P=cs.map(c=>c.uv),a=P.flat(),U=a.map(p=>p[0]),W=a.map(p=>p[1]);return{id:uid(),f:f.id,u0:Math.min(...U),v0:Math.min(...W),u1:Math.max(...U),v1:Math.max(...W),P,d:0,g}});
  st.relief=[...relief(),...N];zs=N[0].id;commit();N.forEach(z=>shape(z.f))}
function shape(id){const f=F[id],Z=relief().filter(z=>z.f===id);if(!Z.length&&!f.cut)return;f.cut=Z.length>0;f.pc=null;ks=ks.filter(c=>c.f!==f);hv=[];let g;
  if(!Z.length)g=geo(f.pos,f.uv);else{
    f.pc=[];const S=bends(f);let P=tris(f);for(const c of new Set([...Z.flatMap(z=>cuts(z,0)),...S]))P=P.flatMap(p=>clip(p,3,c));for(const c of new Set(Z.flatMap(z=>cuts(z,1))))P=P.flatMap(p=>clip(p,4,c));
    const ZO=Z.map(z=>[z,zoff(z)]),inn=(u,v)=>ZO.filter(([z])=>inZ(z,u,v)),sum=(L,u,v)=>L.reduce((a,[,o])=>a+o(u,v),0),pos=[],uv=[],E=new Map,out=(...q)=>{for(const a of q){pos.push(a[0],a[1],a[2]);uv.push(a[3]/f.w,a[4]/f.h)}},key=a=>a.slice(0,3).map(n=>Math.round(n*200)).join();
    for(const p of P){const cu=p.reduce((a,v)=>a+v[3],0)/p.length,cv=p.reduce((a,v)=>a+v[4],0)/p.length,L=inn(cu,cv),k=seg(f,cu),N=nrm(f,k);
      const q=p.map(a=>{const d=sum(L,a[3],a[4]);if(!d)return a;let n=N;if(f.line)for(const j of[k-1,k+1]){if(j<0||j>S.length-2)continue;const b=S[j>k?k+1:k];if(Math.abs(a[3]-b)<.004&&Math.abs(sum(inn(b+(j>k?.01:-.01),cv),a[3],a[4])-d)<1e-6){const m=nrm(f,j),c=N[0]*m[0]+N[1]*m[1];if(c>-.5)n=[(N[0]+m[0])/(1+c),(N[1]+m[1])/(1+c),0]}}return[a[0]+n[0]*d,a[1]+n[1]*d,a[2]+n[2]*d,a[3],a[4]]});
      f.pc.push(mkc(f,p,q));for(let i=1;i<q.length-1;i++)out(q[0],q[i],q[i+1]);
      p.forEach((a,i)=>{const j=(i+1)%p.length,ka=key(a),kb=key(p[j]);if(ka===kb)return;const s=ka>kb,k2=s?kb+'|'+ka:ka+'|'+kb,e=s?[q[j],q[i],p[j],a]:[q[i],q[j],a,p[j]];E.has(k2)?E.get(k2).push(e):E.set(k2,[e])})}
    const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>.001;
    for(const l of E.values()){const[a,b]=l[0],[c,d]=l[1]||[l[0][2],l[0][3]];if(far(a,c)||far(b,d))out(a,b,d,a,d,c)}
    g=geo(pos,uv)}
  f.mesh.geometry.dispose();f.mesh.geometry=g;const w=wires[M.facades.indexOf(f)];w.geometry.dispose();w.geometry=new THREE.EdgesGeometry(g,12);hi();draw()}
function zones(s){const L=relief().slice();if(zd?.z&&zd.k==='cut')L.push(zd.z);for(const z of L){if(z.P)continue;const f=F[z.f],zo=zoff(z),on=z.id===zs||z===zd?.z,at=(u,v)=>{const n=nrm(f,seg(f,u));return P3(f,u,v).addScaledVector(Y(...n),zo(u,v))},cu=(z.u0+z.u1)/2,c=at(cu,(z.v0+z.v1)/2);
    if(cam.position.clone().sub(c).dot(Y(...nrm(f,seg(f,cu))))<=0)continue;
    const us=[z.u0,...bends(f).filter(b=>b>z.u0&&b<z.u1),z.u1],p=[...us.map(u=>at(u,z.v1)),...us.reverse().map(u=>at(u,z.v0))].map(s3);if(p.some(q=>!q))continue;
    el('path',{d:'M'+p.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L')+'Z',fill:on?'rgba(255,90,54,.18)':'none',stroke:'#ff5a36','stroke-width':on?2.5:1.5,'stroke-dasharray':on?'none':'5 4','stroke-linejoin':'round'},s);
    const m=s3(c);if(on&&m){const t=el('text',{x:m[0],y:m[1],'text-anchor':'middle','font-size':14,'font-weight':650,fill:'#fff',stroke:'#1d242c','stroke-width':4,'paint-order':'stroke'},s);t.textContent=fmt(z.u1-z.u0)+' × '+fmt(z.v1-z.v0)+' m'+(z.d?' · '+(z.d>0?'+':'')+fmt(z.d)+' m':'')}}
  if(tool==='tilt'&&zcur())sides(s,zcur())}
/* Point réel d'une zone, dans le plan du morceau de mur le plus proche */
function surf(z,u,v){const c=[(z.u0+z.u1)/2,(z.v0+z.v1)/2],iu=u+Math.sign(c[0]-u)*.02,iv=v+Math.sign(c[1]-v)*.02,P=faces(F[z.f]).filter(p=>p.a>.005&&inZ(z,...p.c));if(!P.length)return null;
  const p=P.find(p=>inP(p.uv,iu,iv,.01))||P.reduce((a,b)=>dist(b.c,[u,v])<dist(a.c,[u,v])?b:a);let m=0,T=null;for(let i=1;i<p.uv.length-1;i++){const[a,b,d]=[p.uv[0],p.uv[i],p.uv[i+1]],k=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);if(Math.abs(k)>Math.abs(m)){m=k;T=i}}if(!T)return null;
  const[a,b,d]=[p.uv[0],p.uv[T],p.uv[T+1]],s=((u-a[0])*(d[1]-a[1])-(v-a[1])*(d[0]-a[0]))/m,t=((b[0]-a[0])*(v-a[1])-(b[1]-a[1])*(u-a[0]))/m,q=[0,1,2].map(j=>p.q[0][j]+(p.q[T][j]-p.q[0][j])*s+(p.q[T+1][j]-p.q[0][j])*t);return Y(...q)}
const OUT=z=>{const f=F[z.f];return Y(...nrm(f,seg(f,(z.u0+z.u1)/2)))},sgn=n=>(n>0?'+':'')+fmt(n);
/* Les 4 bords de la face à incliner : charnière en trait plein, bord libre à glisser */
function sides(s,z){const f=F[z.f],h=hinge(z),M=surf(z,(z.u0+z.u1)/2,(z.v0+z.v1)/2);if(!M||cam.position.clone().sub(M).dot(OUT(z))<=0)return;
  const us=[z.u0,...bends(f).filter(b=>b>z.u0+.01&&b<z.u1-.01),z.u1],E={b:us.map(u=>[u,z.v0]),t:us.map(u=>[u,z.v1]),l:[[z.u0,z.v0],[z.u0,z.v1]],r:[[z.u1,z.v0],[z.u1,z.v1]]};
  for(const k of['l','r','b','t'].sort((a,b)=>(a===h)-(b===h))){const p=E[k].map(a=>surf(z,...a)).map(a=>a&&s3(a));if(p.some(q=>!q))continue;const fix=k===h,free=k===OPP[h],d='M'+p.map(q=>q.map(n=>n.toFixed(1)).join(' ')).join('L');
    el('path',{d,fill:'none',stroke:fix?'#1d242c':'#ff5a36','stroke-width':fix?6:free?4:2,'stroke-dasharray':fix||free?'none':'5 4','stroke-linecap':'round'},s);
    const g=el('path',{d,fill:'none',stroke:'transparent','stroke-width':22,class:'h','data-b':k},s);g.style.cursor=free?'move':fix?'default':'pointer';el('title',{},g).textContent=fix?'Charnière : ce bord reste fixe':free?'Glisser pour incliner':'Cliquer pour en faire la charnière';
    if(free){const a=p[Math.floor((p.length-1)/2)],b=p[Math.floor((p.length-1)/2)+1];el('circle',{cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,r:8,fill:'#fff',stroke:'#ff5a36','stroke-width':3},s)}}
  const m=s3(M);if(m)el('text',{x:m[0],y:m[1]+(z.P?0:20),'text-anchor':'middle','font-size':14,'font-weight':650,fill:'#fff',stroke:'#1d242c','stroke-width':4,'paint-order':'stroke'},s).textContent=sgn(z.t||0)+'° · '+sgn(Math.tan((z.t||0)*RAD)*arm(z).len)+' m'}
function setTilt(z,t){t=lim(Math.round(t*100)/100,-60,60);for(const x of kin(z))x.t=t;kin(z).forEach(x=>shape(x.f))}
function setHinge(z,h){for(const x of kin(z))x.h=h;kin(z).forEach(x=>shape(x.f));commit();zform();over()}
const TIP={'':$('tip3').textContent,tilt:'Cliquer un bord : le rendre fixe (charnière) · glisser le bord opposé ou la face : incliner · hors zone : tourner · Échap : quitter',cut:'Clic : choisir un plan · Ctrl+clic : ajouter · Alt+clic : retirer · Maj : une seule face · glisser : tracer un rectangle · puis Pousser / tirer',push:'Glisser une zone découpée : la sortir ou l’enfoncer · hors zone : tourner · Échap : quitter'};
function zform(){hi();const ti=tool==='tilt',z=(tool==='push'||ti)&&zcur();$('zed').hidden=!z;if(!z)return;$('zdup').hidden=ti||!!z.P;document.querySelectorAll('#zed .ti').forEach(e=>e.hidden=!ti);const v={d:z.d,u:z.u0,v:z.v0,w:z.u1-z.u0,h:z.v1-z.v0};for(const k in v){const i=$('z-'+k);i.parentElement.hidden=ti||!!z.P&&k!=='d';if(document.activeElement!==i)i.value=Math.round(v[k]*100)/100}
  if(ti){$('z-b').value=hinge(z);const T={t:z.t||0,e:Math.tan((z.t||0)*RAD)*arm(z).len};for(const k in T){const i=$('z-'+k);if(document.activeElement!==i)i.value=Math.round(T[k]*100)/100}}}
function setTool(t){if((t==='push'||t==='tilt')&&tool==='cut'&&ks.length)grab();ks=[];hv=[];hm=null;tool=t;zd=null;draw();document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t));$('c3').style.cursor=t==='cut'?'crosshair':'';$('tip3').textContent=TIP[t];zform();if((t==='push'||t==='tilt')&&!relief().length)say('Choisissez d’abord une face avec « Face »');over()}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
for(const k of['d','u','v','w','h']){on('z-'+k,'input',()=>{const z=zcur(),v=parseFloat($('z-'+k).value);if(!z||!Number.isFinite(v))return;if(k==='d')for(const x of kin(z))x.d=lim(v,-10,10);if(k==='u'){z.u1+=v-z.u0;z.u0=v}if(k==='v'){z.v1+=v-z.v0;z.v0=v}if(k==='w'&&v>=.1)z.u1=z.u0+v;if(k==='h'&&v>=.1)z.v1=z.v0+v;kin(z).forEach(x=>shape(x.f));over()});on('z-'+k,'change',()=>{commit();zform()})}
for(const k of['t','e']){on('z-'+k,'input',()=>{const z=zcur(),v=parseFloat($('z-'+k).value);if(!z||!Number.isFinite(v))return;setTilt(z,k==='t'?v:Math.atan(v/arm(z).len)/RAD);zform();over()});on('z-'+k,'change',()=>{commit();zform()})}
on('z-b','change',()=>{const z=zcur();if(z)setHinge(z,$('z-b').value)});
$('zzero').onclick=()=>{const z=zcur();if(!z)return;setTilt(z,0);commit();zform();over()};
function zdel(){const z=zcur();if(!z)return;const K=kin(z);st.relief=relief().filter(x=>!K.includes(x));zs=null;commit();K.forEach(x=>shape(x.f));zform();over()}
$('zdel').onclick=zdel;
$('zdup').onclick=()=>{const z=zcur();if(!z)return;const n={...z,id:uid()},w=z.u1-z.u0+.5,s=z.u1+w<=F[z.f].w?w:z.u0-w>=0?-w:0;n.u0+=s;n.u1+=s;st.relief=[...relief(),n];zs=n.id;commit();shape(n.f);zform();over()};
function zhit(e){const r=$('p3').getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=rc.intersectObjects(grp.children)[0];return h?.object.userData.f?h:null}
const zsnap=(f,u,v)=>{const b=bends(f).find(b=>Math.abs(b-u)<.25);return[b??lim(r05(u),0,f.w),v<(f.line?1.1:.3)?0:lim(r05(v),0,f.h)]};
const axis=(p,n)=>{const r=rc.ray.direction,w=p.clone().sub(rc.ray.origin),b=n.dot(r);return(b*w.dot(r)-w.dot(n))/(1-b*b)};
$('p3').addEventListener('pointerdown',e=>{const bd=tool==='tilt'&&e.target.closest('[data-b]'),bz=bd&&zcur();if(!bz||e.button||!e.isPrimary)return;e.preventDefault();e.stopPropagation();const k=bd.dataset.b,h=hinge(bz);if(k===h)return;if(k!==OPP[h])return setHinge(bz,k);
  const u=k==='l'?bz.u0:k==='r'?bz.u1:(bz.u0+bz.u1)/2,v=k==='b'?bz.v0:k==='t'?bz.v1:(bz.v0+bz.v1)/2,p=surf(bz,u,v);if(!p)return;zhit(e);lean(e,bz,p,u,v)},true);
/* Début d'une inclinaison : le point saisi suit le curseur le long de la normale du mur */
function lean(e,z,p,u,v){const n=OUT(z),a=arm(z),front=1-n.dot(rc.ray.direction)**2<.08;zd={k:'tilt',z,n,p,front,s:front?0:axis(p,n),y:e.clientY,t0:Math.tan((z.t||0)*RAD),l:Math.max(a.at(u,v),a.len*.25,.05),id:e.pointerId};$('p3').setPointerCapture(e.pointerId);zform();over()}
$('p3').addEventListener('pointerdown',e=>{if(!tool||e.target!==$('c3')||e.button||!e.isPrimary)return;const h=zhit(e);if(!h)return;const f=F[h.object.userData.f],u=h.uv.x*f.w,v=h.uv.y*f.h,n=Y(...nrm(f,seg(f,u))),p=h.point.clone();
  if(tool==='cut')zd={k:'cut',f,n,p,o:[u,v],a:zsnap(f,u,v),xy:[e.clientX,e.clientY]};
  else{const z=relief().slice().reverse().find(z=>z.f===f.id&&inZ(z,u,v,.01));if(!z)return;zs=z.id;if(tool==='tilt'){e.stopPropagation();return lean(e,z,p,u,v)}const front=1-n.dot(rc.ray.direction)**2<.08;zd={k:'push',z,n,p,d:z.d,front,s:front?0:axis(p,n),y:e.clientY}}
  zd.id=e.pointerId;e.stopPropagation();$('p3').setPointerCapture(e.pointerId);zform();over()},true);
$('p3').addEventListener('pointermove',e=>{if(!zd||e.pointerId!==zd.id)return;const h=zhit(e);
  if(zd.k==='tilt'){const s=zd.front?(zd.y-e.clientY)*.02:axis(zd.p,zd.n)-zd.s;if(!Number.isFinite(s))return;setTilt(zd.z,Math.round(Math.atan(zd.t0+s/zd.l)/RAD*10)/10);zform();over();return}
  if(zd.k==='push'){const s=zd.front?(zd.y-e.clientY)*.02:axis(zd.p,zd.n)-zd.s;if(!Number.isFinite(s))return;const K=kin(zd.z),nd=lim(r05(zd.d+s),-10,10);for(const x of K)x.d=nd;K.forEach(x=>shape(x.f));zform();over();return}
  if(!zd.mv){if(dist(zd.xy,[e.clientX,e.clientY])<5)return;zd.mv=1;hv=[];hi()}
  const f=zd.f;let q;if(h&&h.object===f.mesh)q=[h.uv.x*f.w,h.uv.y*f.h];else{const x=new THREE.Vector3;pl.setFromNormalAndCoplanarPoint(zd.n,zd.p);if(!rc.ray.intersectPlane(pl,x))return;x.sub(zd.p);const up=f.line?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,-1),t=up.clone().cross(zd.n);q=[zd.o[0]+x.dot(t),zd.o[1]+x.dot(up)]}
  const a=zd.a,b=zsnap(f,...q);zd.z={f:f.id,u0:Math.min(a[0],b[0]),v0:Math.min(a[1],b[1]),u1:Math.max(a[0],b[0]),v1:Math.max(a[1],b[1]),d:0};over()});
for(const ev of['pointerup','pointercancel'])$('p3').addEventListener(ev,e=>{if(!zd||e.pointerId!==zd.id)return;const{k,z,mv}=zd;zd=null;if(k==='push'||k==='tilt')commit();else if(!mv){if(ev==='pointerup')choose(e)}else if(ev==='pointerup'&&z&&z.u1-z.u0>=.1&&z.v1-z.v0>=.1){z.id=uid();st.relief=[...relief(),z];zs=z.id;ks=[];commit();shape(z.f);setTool('push');say('Zone découpée : glissez-la pour la décaler')}over()});
$('p3').addEventListener('pointermove',e=>{if(tool!=='cut'||zd||e.buttons||e.pointerType==='touch')return;if(e.target===$('c3'))aim(e);else if(hv.length){hv=[];hm=null;hi();draw()}});
$('p3').addEventListener('pointerleave',()=>{hm=null;if(hv.length){hv=[];hi();draw()}});
for(const ev of['keydown','keyup'])addEventListener(ev,e=>{if(tool!=='cut')return;if(e.key==='Alt')e.preventDefault();if(e.key==='Shift'&&hm&&!zd)aim({...hm,shiftKey:ev==='keydown'})});
const pt2=new Map;let pd=null,mv=0;$('c2').addEventListener('pointerdown',e=>{pt2.set(e.pointerId,[e.clientX,e.clientY]);$('c2').setPointerCapture(e.pointerId);mv=0;pd=null});
$('c2').addEventListener('pointermove',e=>{const o=pt2.get(e.pointerId),v=V[pane];if(!o||!v)return;const n=[e.clientX,e.clientY];mv+=dist(o,n);if(pt2.size===1){v.x+=n[0]-o[0];v.y+=n[1]-o[1]}pt2.set(e.pointerId,n);if(pt2.size===2){const[a,b]=[...pt2.values()],r=$('p2').getBoundingClientRect(),D=dist(a,b),m=[(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top];if(pd)zoom(D/pd,m);pd=D}draw2()});
$('c2').addEventListener('pointerup',e=>{pt2.delete(e.pointerId);if(mv<5&&pane==='flat'){const r=$('p2').getBoundingClientRect(),b=base(),i=hit(b.f.id,fr2(e.clientX-r.left,e.clientY-r.top,b));if(i)pick(i)}});$('c2').addEventListener('pointercancel',e=>pt2.delete(e.pointerId));
function zoom(k,m){const v=V[pane],z=Math.max(.05,Math.min(12,v.z*k));k=z/v.z;v.x=m[0]-(m[0]-v.x)*k;v.y=m[1]-(m[1]-v.y)*k;v.z=z}
$('p2').addEventListener('wheel',e=>{e.preventDefault();if(!V[pane])return;const r=$('p2').getBoundingClientRect();zoom(Math.exp(-e.deltaY*.0015),[e.clientX-r.left,e.clientY-r.top]);draw2()},{passive:false});
$('s3').addEventListener('wheel',e=>{e.preventDefault();$('c3').dispatchEvent(new WheelEvent('wheel',e))},{passive:false});
addEventListener('keydown',e=>{if(!admin||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;const z=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase();if(z==='z'){e.preventDefault();e.shiftKey?go(red,und):go(und,red);return}if(z==='y'){e.preventDefault();go(red,und);return}if(z==='s'){e.preventDefault();$('save').click();return}
  const d=cur();if(tool){if(e.key==='Escape'){if(ks.length){ks=[];hi();draw();say('Aucune face sélectionnée')}else setTool('')}else if((e.key==='Delete'||e.key==='Backspace')&&tool!=='cut'){e.preventDefault();zdel()}return}if(!d)return;if(e.key==='Escape')return pick(null);if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return del()}const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(k){e.preventDefault();const s=e.shiftKey?.5:.05;d.dst=tr(d.dst,(x,y)=>[x+k[0]*s,y+k[1]*s]);chg();nums();clearTimeout(addEventListener.t);addEventListener.t=setTimeout(commit,400)}});
/* Molette en 3D : le point du modèle sous le curseur reste fixe ; hors du modèle, plan de la cible */
$('p3').addEventListener('wheel',e=>{if(e.target!==$('c3')&&!$('s3').contains(e.target))return;e.preventDefault();e.stopPropagation();if(!ctl.enabled||zd||!e.deltaY)return;
  const r=$('p3').getBoundingClientRect();cam.updateMatrixWorld();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
  const n=cam.getWorldDirection(new THREE.Vector3),h=rc.intersectObjects(grp.children)[0],p=h?h.point.clone():rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n,ctl.target),new THREE.Vector3);if(!p)return;
  const D=p.clone().sub(cam.position).dot(n);if(!(D>0))return;const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)*(e.ctrlKey?10:1),k=lim(.95**(-dy/100),Math.min(1,ctl.minDistance/D),Math.max(1,ctl.maxDistance/D));
  cam.position.sub(p).multiplyScalar(k).add(p);ctl.target.copy(cam.position).addScaledVector(n,D*k);ctl.update();draw()},{passive:false,capture:true});
function rs(){const r=$('p3').getBoundingClientRect();if(r.width>4){ren.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}if(pane){fit2(true);draw2()}draw()}
new ResizeObserver(rs).observe($('views'));

/* Élévation cotée */
const C=cotes({rim,F,st:()=>st,commit,say,give,bake,uid,ro:()=>!admin});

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
  try{if(draft&&(!sv||draft.t>sv.t))s=JSON.parse(draft.st),src='d';else if(sv)s=JSON.parse(sv.json),src='s'}catch{}
  if(!valid(s)){s={v:1,decals:clone(M.decals),photos:[]};src=''}
  // fichiers supprimés : un onglet ou un brouillon ancien peut encore les citer
  s.photos=(s.photos||[]).filter(p=>!M.retired?.includes(p.asset)||s.decals.some(d=>d.photo===p.id));
  await extras(s.photos);st=s;last=snap();saved=sv?sv.json:src?'':last;opts();let i=0;
  for(const d of st.decals){layer(d);$('lt').textContent='Redressement des textures…';$('lp').value=.6+.4*++i/st.decals.length;await new Promise(r=>setTimeout(r))}
  all();hist();rs();look('angle');cam.position.set(11,15,64);ctl.target.set(3,8.5,8);if(cam.aspect<1)cam.position.set(30,24,100);ctl.update();$('load').hidden=true;
  say(src==='s'?(admin?'État enregistré rechargé':'Prêt'):src?'Brouillon rechargé, non enregistré':'Prêt');$('snote').textContent='« Enregistrer » publie l’état pour tous les visiteurs. Un brouillon est aussi gardé dans ce navigateur.';
  window.__ready=true}
window.__dbg={project,load,PH,C,cam,ctl,F,glb,get st(){return st},pick,look,draw,cur,setPane};
start();
