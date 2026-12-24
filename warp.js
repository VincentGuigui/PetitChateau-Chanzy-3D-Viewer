// Géométrie projective et redressement des photos.
export const lerp=(a,b,t)=>a+(b-a)*t;
// Homographie carré unité -> quadrilatère [HG,HD,BD,BG]
export function sq2q(q){
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,d=dx1*dy2-dx2*dy1||1e-9;
  const g=(sx*dy2-dx2*sy)/d,h=(dx1*sy-sx*dy1)/d;
  return [x1-x0+g*x1,x3-x0+h*x3,x0,y1-y0+g*y1,y3-y0+h*y3,y0,g,h,1];
}
export function inv(m){const[a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,D=a*A+b*B+c*C||1e-12;
  return [A,c*h-b*i,b*f-c*e,B,a*i-c*g,c*d-a*f,C,b*g-a*h,a*e-b*d].map(v=>v/D)}
export function app(m,x,y){const w=m[6]*x+m[7]*y+m[8];return[(m[0]*x+m[1]*y+m[2])/w,(m[3]*x+m[4]*y+m[5])/w]}
// Quadrilatère convexe ? Sinon la projection se replie.
export function convex(q){let s=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4],k=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(k)<1e-6)return false;if(s&&Math.sign(k)!==s)return false;s=Math.sign(k)}return true}
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const size=q=>[(dist(q[0],q[1])+dist(q[3],q[2]))/2,(dist(q[0],q[3])+dist(q[1],q[2]))/2];
// Masque du ciel relié au bord haut de la photo
export function skyMask(ph,mode){
  ph.sky??={};if(ph.sky[mode])return ph.sky[mode];
  const {w,h,px}=ph,m=new Uint8Array(w*h),st=[];
  const is=i=>{const r=px[i*4],g=px[i*4+1],b=px[i*4+2];return(b>r+22&&b>130)||(mode==2&&r>208&&g>208&&b>200)};
  for(let x=0;x<w;x++)if(is(x)){m[x]=1;st.push(x)}
  while(st.length){const i=st.pop(),x=i%w;for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&!m[j]&&is(j)){m[j]=1;st.push(j)}}
  const o=m.slice();for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x;if(!m[i]&&(m[i-2]||m[i+2]||m[i-2*w]||m[i+2*w]))o[i]=1}
  return ph.sky[mode]=o;
}
// Dessine une texture dans un ImageData. toU : pixel -> (u,v) mètres
export function warp(d,ph,ppm,H,box,make){
  const [x0,y0,x1,y1]=box,W=x1-x0,Hh=y1-y0;if(W<1||Hh<1)return null;
  const im=make(W,Hh),out=im.data,px=ph.px,pw=ph.w,phh=ph.h,A=inv(sq2q(d.dst)),B=sq2q(d.src),[mw,mh]=size(d.dst);
  const mask=+d.sky?skyMask(ph,+d.sky):null,T=d.temp||0,L=d.lum??1,gr=L*(1+T),gb=L*(1-T),fe=d.feather||0,op=(d.op??1)*255,t=d.tile;
  const mir=v=>{v=((v%2)+2)%2;return v>1?2-v:v};
  for(let j=0;j<Hh;j++){const v=H-(j+y0+.5)/ppm;for(let i=0;i<W;i++){
    const u=(i+x0+.5)/ppm,w=A[6]*u+A[7]*v+A[8];let s=(A[0]*u+A[1]*v+A[2])/w,r=(A[3]*u+A[4]*v+A[5])/w;
    if(!(s>=0&&s<=1&&r>=0&&r<=1))continue;
    let a=op;if(fe>0)a*=Math.min(1,Math.min(s,1-s)*mw/fe,Math.min(r,1-r)*mh/fe);
    if(t){s=mir(s*mw/t[0]);r=mir(r*mh/t[1])}
    const q=B[6]*s+B[7]*r+B[8],X=(B[0]*s+B[1]*r+B[2])/q-.5,Y=(B[3]*s+B[4]*r+B[5])/q-.5;
    if(X<-1||Y<-1||X>pw||Y>phh)continue;
    const xi=Math.max(0,Math.min(pw-2,X|0)),yi=Math.max(0,Math.min(phh-2,Y|0)),fx=Math.max(0,Math.min(1,X-xi)),fy=Math.max(0,Math.min(1,Y-yi)),k=yi*pw+xi;
    if(mask&&mask[k])continue;
    const p=k*4,n=p+pw*4,c0=(1-fx)*(1-fy),c1=fx*(1-fy),c2=(1-fx)*fy,c3=fx*fy,o=(j*W+i)*4;
    out[o]=(px[p]*c0+px[p+4]*c1+px[n]*c2+px[n+4]*c3)*gr;
    out[o+1]=(px[p+1]*c0+px[p+5]*c1+px[n+1]*c2+px[n+5]*c3)*L;
    out[o+2]=(px[p+2]*c0+px[p+6]*c1+px[n+2]*c2+px[n+6]*c3)*gb;out[o+3]=a}}
  return im;
}
// Archive ZIP sans compression
const CT=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(let i=0;i<b.length;i++)c=CT[(c^b[i])&255]^(c>>>8);return~c>>>0};
export function zip(files){
  const te=new TextEncoder,parts=[],cd=[];let off=0,cs=0;
  for(const[name,data]of files){const n=te.encode(name),c=crc(data),h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);
    for(const[v,o]of[[h,4],[e,6]]){v.setUint16(o,20,true);v.setUint16(o+2,0x800,true);v.setUint16(o+8,0x5d96,true);v.setUint32(o+10,c,true);v.setUint32(o+14,data.length,true);v.setUint32(o+18,data.length,true);v.setUint16(o+22,n.length,true)}
    e.setUint32(42,off,true);parts.push(h.buffer,n,data);cd.push(e.buffer,n);off+=30+n.length+data.length;cs+=46+n.length}
  const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
  return new Blob([...parts,...cd,z.buffer],{type:'application/zip'});
}

// Lecture d'une archive ZIP (fichiers stockés ou compressés) -> Map nom → Uint8Array
export async function unzip(buf){
  const b=new Uint8Array(buf),v=new DataView(buf),td=new TextDecoder,out=new Map;let e=b.length-22;
  while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('archive illisible');
  let o=v.getUint32(e+16,true);
  for(let n=v.getUint16(e+10,true);n--;){if(v.getUint32(o,true)!==0x02014b50)throw new Error('archive endommagée');
    const m=v.getUint16(o+10,true),c=v.getUint32(o+16,true),z=v.getUint32(o+20,true),l=v.getUint16(o+28,true),h=v.getUint32(o+42,true),name=td.decode(b.subarray(o+46,o+46+l));o+=46+l+v.getUint16(o+30,true)+v.getUint16(o+32,true);
    if(name.endsWith('/'))continue;const at=h+30+v.getUint16(h+26,true)+v.getUint16(h+28,true);let d=b.slice(at,at+z);
    if(m===8)d=new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else if(m)throw new Error('compression non prise en charge');
    if(crc(d)!==c)throw new Error('fichier endommagé : '+name);out.set(name,d)}
  return out;
}
