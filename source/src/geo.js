// geo.js — builds the whole hospital from numbers.
// The browser runs this at load; the light baker runs the same file, so both agree on every stone.
// Units are metres. x is east, y is up, z is south (so north is -z). The courtyard is centred on 0,0.

export const MAT = { ASHLAR:0, ABLAQ:1, PLASTER:2, STUCCO:3, PAVING:4, MARBLE:5, BASALT:6, WOOD:7,
  DOOR:8, TILE:9, RUG:10, CLOTH:11, BRASS:12, CEIL:13, MUQ:14, PLAIN:15 };
// average colour of each material, used when light bounces off it
export const AVG = [[.62,.52,.38],[.42,.36,.29],[.70,.64,.54],[.66,.59,.47],[.46,.42,.37],[.66,.64,.60],[.20,.195,.19],[.24,.14,.075],
  [.26,.155,.085],[.22,.33,.36],[.34,.10,.07],[.55,.50,.42],[.55,.38,.16],[.24,.17,.12],[.66,.60,.50],[.80,.80,.80]];

export const GROUPS = ['gate','courtS','courtN','music','pharmacy','library','whispers','quiet','roof','portal'];

const PI = Math.PI, TAU = PI*2;
const lerp = (a,b,t)=>a+(b-a)*t, clamp=(x,a,b)=>x<a?a:x>b?b:x;
const sm = (a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};

export function rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }

// pointed arch with half-width a and rise h, drawn from two centres. t runs left spring -> apex -> right spring
export function archPt(t,a,h){
  const c=(h*h-a*a)/(2*a), R=a+c, b=Math.atan2(h,-c), L=t<=.5, k=(L?t:1-t)*2, g=lerp(PI,b,k);
  const x=c+R*Math.cos(g); return [L?x:-x, R*Math.sin(g)];
}
export function archY(x,a,h){ const c=(h*h-a*a)/(2*a), R=a+c, q=Math.abs(x)+c; return Math.sqrt(Math.max(0,R*R-q*q)); }
export function archX(y,a,h){ const c=(h*h-a*a)/(2*a), R=a+c; return y<=0?a:Math.max(0,Math.sqrt(Math.max(0,R*R-y*y))-c); }

// the curved front edge of one honeycomb (muqarnas) cell; the painter in textures.js uses it too
export const muqFront = u => { const q=Math.abs(u); return .30+.70*Math.pow(Math.max(0,1-Math.pow(q,1.55)),.62); };

export function buildWorld(){
  const patches=[], lamps=[], walls={}, floors=[[],[]], blocks=[[],[]], anchors={};
  let room='street', dens=1;
  const inRoom=(r,d,f)=>{ const a=room,b=dens; room=r; dens=d; f(); room=a; dens=b; };

  // ---------------------------------------------------------------- the one primitive: a bent rectangle
  function patch(nu,nv,fn,o={}){
    const vn=(nu+1)*(nv+1), P=new Float32Array(vn*3), N=new Float32Array(vn*3), T=new Float32Array(vn*2);
    let hasUV=false, k=0;
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++,k++){ const p=fn(i/nu,j/nv); P[k*3]=p[0]; P[k*3+1]=p[1]; P[k*3+2]=p[2]; if(p.length>3){hasUV=true;T[k*2]=p[3];T[k*2+1]=p[4];} }
    const W=nu+1;
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){
      const a=(j*W+i)*3,b=a+3,c=a+W*3,d=c+3;
      const ux=P[d]-P[a],uy=P[d+1]-P[a+1],uz=P[d+2]-P[a+2], vx=P[c]-P[b],vy=P[c+1]-P[b+1],vz=P[c+2]-P[b+2];
      const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      for(const q of [a,b,c,d]){ N[q]+=nx; N[q+1]+=ny; N[q+2]+=nz; }
    }
    if(o.wrap) for(let j=0;j<=nv;j++){ const a=j*W*3,b=(j*W+nu)*3; for(let q=0;q<3;q++){ const s=N[a+q]+N[b+q]; N[a+q]=s; N[b+q]=s; } }
    let sum=0, ax=0, ay=0, az=0;
    for(let i=0;i<vn;i++){ const x=N[i*3],y=N[i*3+1],z=N[i*3+2]; ax+=x; ay+=y; az+=z;
      if(o.face) sum+=x*o.face[0]+y*o.face[1]+z*o.face[2];
      else if(o.to) sum+=x*(o.to[0]-P[i*3])+y*(o.to[1]-P[i*3+1])+z*(o.to[2]-P[i*3+2]);
      else if(o.from) sum-=x*(o.from[0]-P[i*3])+y*(o.from[1]-P[i*3+1])+z*(o.from[2]-P[i*3+2]);
      else sum+=1; }
    const flip=sum<0, s=flip?-1:1;
    for(let i=0;i<vn;i++){ const x=N[i*3],y=N[i*3+1],z=N[i*3+2],l=Math.hypot(x,y,z)||1; N[i*3]=s*x/l; N[i*3+1]=s*y/l; N[i*3+2]=s*z/l; }
    if(!hasUV){ const l=Math.hypot(ax,ay,az)||1; ax/=l; ay/=l; az/=l;
      if(Math.abs(ay)>.75) for(let i=0;i<vn;i++){ T[i*2]=P[i*3]; T[i*2+1]=P[i*3+2]; }
      else { let tx=az,tz=-ax; const m=Math.hypot(tx,tz)||1; tx/=m; tz/=m; if(Math.abs(tx)>Math.abs(tz)?tx<0:tz<0){tx=-tx;tz=-tz;}
        for(let i=0;i<vn;i++){ T[i*2]=P[i*3]*tx+P[i*3+2]*tz; T[i*2+1]=P[i*3+1]; } } }
    if(o.uvs) for(let i=0;i<vn;i++){ T[i*2]=T[i*2]*o.uvs[0]+(o.uvs[2]||0); T[i*2+1]=T[i*2+1]*o.uvs[1]+(o.uvs[3]||0); }
    let lu=0,lv=0;
    for(let j=0;j<=nv;j++){ let l=0; for(let i=0;i<nu;i++){ const a=(j*W+i)*3; l+=Math.hypot(P[a+3]-P[a],P[a+4]-P[a+1],P[a+5]-P[a+2]); } if(l>lu) lu=l; }
    for(let i=0;i<=nu;i++){ let l=0; for(let j=0;j<nv;j++){ const a=(j*W+i)*3,b=a+W*3; l+=Math.hypot(P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]); } if(l>lv) lv=l; }
    const p={nu,nv,P,N,T,flip,mat:o.mat??MAT.PLASTER,tint:o.tint||[1,1,1],room:o.room||room,d:(o.d||1)*dens,lu,lv,
      noOcc:!!o.noOcc,two:!!o.two,scr:o.scr||0,lm:o.lm||null,emit:o.emit||0,hole:o.hole||0,leaf:!!o.leaf,dyn:o.dyn||0};
    patches.push(p); return p;
  }

  // ---------------------------------------------------------------- shapes made of patches
  const quad=(a,b,c,d,o)=>patch(1,1,(u,v)=>{const r=[0,0,0];for(let k=0;k<3;k++)r[k]=lerp(lerp(a[k],b[k],u),lerp(c[k],d[k],u),v);return r;},o);
  const floor=(x0,z0,x1,z1,y,o)=>quad([x0,y,z0],[x1,y,z0],[x0,y,z1],[x1,y,z1],{face:[0,1,0],...o});
  const ceiling=(x0,z0,x1,z1,y,o)=>quad([x0,y,z0],[x1,y,z0],[x0,y,z1],[x1,y,z1],{face:[0,-1,0],...o});
  function box(x0,y0,z0,x1,y1,z1,o={}){ const s=o.skip||'';
    if(!s.includes('t')) quad([x0,y1,z0],[x1,y1,z0],[x0,y1,z1],[x1,y1,z1],{...o,face:[0,1,0]});
    if(!s.includes('b')) quad([x0,y0,z0],[x1,y0,z0],[x0,y0,z1],[x1,y0,z1],{...o,face:[0,-1,0]});
    if(!s.includes('n')) quad([x0,y0,z0],[x1,y0,z0],[x0,y1,z0],[x1,y1,z0],{...o,face:[0,0,-1]});
    if(!s.includes('s')) quad([x0,y0,z1],[x1,y0,z1],[x0,y1,z1],[x1,y1,z1],{...o,face:[0,0,1]});
    if(!s.includes('w')) quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z0],[x0,y1,z1],{...o,face:[-1,0,0]});
    if(!s.includes('e')) quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z0],[x1,y1,z1],{...o,face:[1,0,0]});
  }
  // a box that can be turned about the vertical axis
  function tbox(cx,cy,cz,w,h,d,ang,o={}){ const c=Math.cos(ang),s=Math.sin(ang), R=(x,y,z)=>[cx+x*c+z*s,cy+y,cz-x*s+z*c], D=(x,y,z)=>[x*c+z*s,y,-x*s+z*c];
    const X=w/2,Y=h/2,Z=d/2, sk=o.skip||'';
    const F=[['t',[-X,Y,-Z],[X,Y,-Z],[-X,Y,Z],[X,Y,Z],[0,1,0]],['b',[-X,-Y,-Z],[X,-Y,-Z],[-X,-Y,Z],[X,-Y,Z],[0,-1,0]],['n',[-X,-Y,-Z],[X,-Y,-Z],[-X,Y,-Z],[X,Y,-Z],[0,0,-1]],
      ['s',[-X,-Y,Z],[X,-Y,Z],[-X,Y,Z],[X,Y,Z],[0,0,1]],['w',[-X,-Y,-Z],[-X,-Y,Z],[-X,Y,-Z],[-X,Y,Z],[-1,0,0]],['e',[X,-Y,-Z],[X,-Y,Z],[X,Y,-Z],[X,Y,Z],[1,0,0]]];
    for(const f of F) if(!sk.includes(f[0])) quad(R(...f[1]),R(...f[2]),R(...f[3]),R(...f[4]),{...o,face:D(...f[5])});
  }
  // turn a profile [[radius,height],...] around a vertical axis. A repeated point makes a sharp edge.
  function lathe(cx,cz,prof,o={}){ const nu=o.nu||20, segs=[]; let cur=[prof[0]];
    for(let i=1;i<prof.length;i++){ const a=prof[i-1],b=prof[i]; if(a[0]===b[0]&&a[1]===b[1]){ segs.push(cur); cur=[b]; } else cur.push(b); } segs.push(cur);
    const lob=o.lobes||0, amp=o.lobeAmp||0, sq=o.square||null;
    for(const s of segs){ if(s.length<2) continue; const nv=s.length-1; let len=0; const L=[0]; for(let i=1;i<s.length;i++){ len+=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]); L.push(len); }
      let my=0,mr=0; for(const p of s){my+=p[1];mr+=p[0];} my/=s.length; mr/=s.length;
      const p=patch(nu,nv,(u,v)=>{ const i=Math.round(v*nv), a=u*TAU; let r=s[i][0]; if(lob) r*=1+amp*Math.abs(Math.cos(a*lob/2)); if(o.r) r=o.r(r,a,s[i][1]);
        return [cx+Math.cos(a)*r,(o.y||0)+s[i][1],cz+Math.sin(a)*r,(o.us||mr*TAU)*u,L[i]]; },{...o,wrap:true,face:null,to:o.inside?[cx,(o.y||0)+my,cz]:null,from:o.inside?null:[cx,(o.y||0)+my-(o.lift||0),cz]});
      if(o.each) o.each(p);
    } }
  // a thin rod between two points
  function rod(a,b,r,o={}){ const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d); for(let k=0;k<3;k++)d[k]/=l; const h=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
    let e=[d[1]*h[2]-d[2]*h[1],d[2]*h[0]-d[0]*h[2],d[0]*h[1]-d[1]*h[0]]; const m=Math.hypot(...e); e=e.map(x=>x/m); const f=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]];
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2], r2=o.r2??r;
    patch(o.nu||6,1,(u,v)=>{const g=u*TAU,c=Math.cos(g),s=Math.sin(g),q=[0,0,0],R=lerp(r,r2,v);for(let k=0;k<3;k++)q[k]=lerp(a[k],b[k],v)+(e[k]*c+f[k]*s)*R;return [...q,u*r*TAU,v*l];},{wrap:true,from:mid,...o}); }

  // ---------------------------------------------------------------- walls with arched openings
  // {a:[x,z], b:[x,z], y0, y1, f:[x,z] facing, open:[{at,w,sp,r,sill}]}  'at' is measured from a
  function wall(o){ const dx=o.b[0]-o.a[0],dz=o.b[1]-o.a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,y0=o.y0||0,y1=o.y1; const ops=(o.open||[]).slice().sort((p,q)=>p.at-q.at);
    const pt=(s,y)=>[o.a[0]+ux*s,y,o.a[1]+uz*s], O={...o,face:[o.f[0],0,o.f[1]]};
    const rect=(s0,s1,a,b,x={})=>{ if(s1-s0>.004&&b-a>.004) quad(pt(s0,a),pt(s1,a),pt(s0,b),pt(s1,b),{...O,...x}); };
    let s=0;
    for(const q of ops){ const l=q.at-q.w,r=q.at+q.w, sill=q.sill??y0; rect(s,l,y0,y1);
      if(sill>y0) rect(l,r,y0,sill);
      if(q.r){ if(q.sp<y0) throw new Error('arch springs below wall'); patch(q.n||20,o.nv||1,(u,v)=>{const p=archPt(u,q.w,q.r);return pt(q.at+p[0],lerp(q.sp+p[1],y1,v));},{...O,...(q.above||{})}); }
      else if(q.sp<y1) rect(l,r,q.sp,y1,q.above||{});
      s=r; }
    rect(s,L,y0,y1); }
  // the inside faces of an opening through a thick wall
  function reveal(o,q,depth,x={}){ const dx=o.b[0]-o.a[0],dz=o.b[1]-o.a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L, y0=q.sill??(q.from??(o.y0||0));
    const pt=(s,y,d)=>[o.a[0]+ux*s-o.f[0]*d,y,o.a[1]+uz*s-o.f[1]*d], l=q.at-q.w,r=q.at+q.w, O={mat:o.mat,tint:o.tint,...x};
    if(q.sp>y0){ quad(pt(l,y0,0),pt(l,y0,depth),pt(l,q.sp,0),pt(l,q.sp,depth),{...O,face:[ux,0,uz]});
      quad(pt(r,y0,0),pt(r,y0,depth),pt(r,q.sp,0),pt(r,q.sp,depth),{...O,face:[-ux,0,-uz]}); }
    if(q.r){ let len=[0],pp=null; const n=q.n||20; for(let i=0;i<=n;i++){const p=archPt(i/n,q.w,q.r); if(pp) len.push(len[i-1]+Math.hypot(p[0]-pp[0],p[1]-pp[1])); pp=p;}
      patch(n,1,(u,v)=>{const p=archPt(u,q.w,q.r),e=pt(q.at+p[0],q.sp+p[1],v*depth);return [...e,v*depth,len[Math.round(u*n)]];},{...O,to:pt(q.at,q.sp,depth/2)}); }
    else quad(pt(l,q.sp,0),pt(r,q.sp,0),pt(l,q.sp,depth),pt(r,q.sp,depth),{...O,face:[0,-1,0]});
    if(q.sill!=null) quad(pt(l,q.sill,0),pt(r,q.sill,0),pt(l,q.sill,depth),pt(r,q.sill,depth),{...O,face:[0,1,0]}); }
  // pointed barrel vault running from p to q (points on the axis at spring height)
  function barrel(p,q,w,r,o={}){ const dx=q[0]-p[0],dz=q[2]-p[2],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,n=o.n||24; let len=[0],pp=null; for(let i=0;i<=n;i++){const a=archPt(i/n,w,r); if(pp) len.push(len[i-1]+Math.hypot(a[0]-pp[0],a[1]-pp[1])); pp=a;}
    patch(n,1,(u,v)=>{const a=archPt(u,w,r);return [p[0]+ux*L*v-uz*a[0],p[1]+a[1],p[2]+uz*L*v+ux*a[0],L*v,len[Math.round(u*n)]];},{to:[(p[0]+q[0])/2,p[1],(p[2]+q[2])/2],...o}); }
  // groin vault over a rectangle
  function groin(x0,z0,x1,z1,y,r,o={}){ const cx=(x0+x1)/2,cz=(z0+z1)/2,ax=(x1-x0)/2,az=(z1-z0)/2,n=16,m=10, to=[cx,y,cz];
    for(const s of [-1,1]){ patch(n,m,(u,v)=>{const k=1-v,q=(u*2-1)*k;return [cx+q*ax,y+archY(q*ax,ax,r),cz+s*k*az,q*ax,k*az];},{to,...o});
      patch(n,m,(u,v)=>{const k=1-v,q=(u*2-1)*k;return [cx+s*k*ax,y+archY(q*az,az,r),cz+q*az,q*az,k*ax];},{to,...o}); } }
  // dome standing on four corner triangles (pendentives) over a square room; arches spring at y
  function squareDome(cx,cz,a,y,rise,o={},od={}){ for(let k=0;k<4;k++) patch(12,8,(u,v)=>{const h=v*a,r=Math.sqrt(2*a*a-h*h),f0=Math.acos(Math.min(1,a/r)),g=k*PI/2+lerp(f0,PI/2-f0,u);return [cx+Math.cos(g)*r,y+h,cz+Math.sin(g)*r,g*a,h];},{to:[cx,y,cz],...o});
    dome(cx,cz,a,y+a,rise,od); }
  function dome(cx,cz,r,y,rise,o={}){ const nu=o.nu||40,nv=o.nv||14, len=Math.hypot(r,rise)*1.1; patch(nu,nv,(u,v)=>{const p=archPt(v*.5,r,rise),g=u*TAU,q=-p[0];return [cx+Math.cos(g)*q,y+p[1],cz+Math.sin(g)*q,u*(o.us||r*TAU),v*len];},{wrap:true,...(o.outside?{from:[cx,y-1,cz]}:{to:[cx,y,cz]}),...o}); }
  const lunette=(a,b,y,r,o)=>{ const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L; patch(24,1,(u,v)=>{const p=archPt(u,L/2,r||L/2),s=L/2+p[0];return [a[0]+ux*s,y+p[1]*v,a[1]+uz*s];},{...o,face:[o.f[0],0,o.f[1]]}); };

  // ---------------------------------------------------------------- muqarnas: tiers of small hanging vaults
  // lo(t), hi(t) give the plan curve at the bottom and top of the tier. Every cell is a concave niche whose arch stands on the upper curve.
  function muqTier(lo,hi,y0,y1,N,off,o={}){ const nu=o.mu||10,nv=o.mv||8, closed=!!o.closed;
    for(let k=0;k<(off&&!closed?N+1:N);k++){ let c=(k+(off?0:.5))/N, h=.5/N, ua=-1, ub=1; if(!closed){ if(c-h<-1e-6) ua=0; if(c+h>1+1e-6) ub=0; }
      const n2=ub-ua<2?Math.ceil(nu/2):nu;
      const mid=lo((c+1)%1===0&&!closed?c:c), mh=hi(c); const inward=[mh[0]-mid[0],0,mh[1]-mid[1]];
      patch(n2,nv,(uu,v)=>{ const u=lerp(ua,ub,uu), t=c+u*h, f=muqFront(u), s=v/f, d=s>=1?1:1-Math.sqrt(1-s*s), A=lo(t), B=hi(t); return [lerp(A[0],B[0],d),lerp(y0,y1,v),lerp(A[1],B[1],d),(u+1)/2,v]; },
        {mat:MAT.MUQ,d:1.1,...o,face:[inward[0]*2,-.6*Math.hypot(inward[0],inward[2]),inward[2]*2]}); } }

  // ---------------------------------------------------------------- walking surfaces
  const walk=(L,x0,z0,x1,z1,y)=>floors[L].push([x0,z0,x1,z1,typeof y==='function'?y:()=>y]);
  const blockR=(L,x0,z0,x1,z1)=>blocks[L].push([0,x0,z0,x1,z1]); const blockC=(L,x,z,r)=>blocks[L].push([1,x,z,r]);
  const lamp=(group,x,y,z,I=1,r=.07,o={})=>{ lamps.push({g:GROUPS.indexOf(group),p:[x,y,z],I,r,kind:o.kind||'flame',...o}); };

  const S={patch,quad,floor,ceiling,box,tbox,lathe,rod,wall,reveal,barrel,groin,squareDome,dome,lunette,muqTier,walk,blockR,blockC,lamp,inRoom,anchors,walls,patches,lamps,floors,blocks};
  buildArchitecture(S); buildProps(S);
  return {patches,lamps,floors,blocks,anchors,walls};
}

// ==================================================================== the building
const HX=6.5, HZ=8, RY=5.6;               // half-size of the court, and the height of the roof terrace
export const POOL={x:2.1,z:3.1,depth:.62};
export const OCT={x:16,z:0,ap:4.6};       // the eight-sided hall

function buildArchitecture(S){
  const {patch,quad,floor,ceiling,box,tbox,lathe,rod,wall,reveal,barrel,groin,squareDome,dome,lunette,muqTier,walk,blockR,blockC,lamp,inRoom,anchors}=S;
  const A=MAT;

  // ---------------------------------------------------------------- street and portal
  inRoom('street',.8,()=>{
    floor(-11,21.6,11,33.5,0,{mat:A.BASALT,d:.8}); walk(0,-10.6,21.6,10.6,33,0);
    const zf=21.6, arch={at:11,w:2.3,sp:6.2,r:3.0,n:28};
    // facade
    const fr={a:[-11,zf],b:[11,zf],f:[0,1]};
    const win=(x)=>({at:x+11,w:.55,sp:5.6,r:.75,sill:4.2});
    for(const [x0,x1,w] of [[-11,-3.7,-7.2],[3.7,11,7.2]]){
      wall({a:[x0,zf],b:[x1,zf],y0:0,y1:1.2,f:[0,1],mat:A.BASALT,tint:[1.15,1.1,1.05]});
      wall({a:[x0,zf],b:[x1,zf],y0:1.2,y1:3.6,f:[0,1],mat:A.ABLAQ});
      const o={a:[x0,zf],b:[x1,zf],y0:3.6,y1:8.2,f:[0,1],mat:A.ASHLAR,open:[{at:w-x0,w:.6,sp:5.7,r:.8,sill:4.3}]}; wall(o); reveal(o,o.open[0],.35);
      quad([w-.6,4.3,zf-.35],[w+.6,4.3,zf-.35],[w-.6,6.6,zf-.35],[w+.6,6.6,zf-.35],{mat:A.WOOD,face:[0,0,1],tint:[.7,.65,.6]});
      lattice(S,[w,5.4,zf-.12],[1,0,0],[0,1,0],1.2,2.2,.13,.018);
      box(x0,8.2,zf-.45,x1,8.45,zf+.12,{mat:A.ASHLAR,skip:'b',d:.6});
    }
    // the tall central frame
    const cf={a:[-3.7,zf],b:[3.7,zf],f:[0,1],mat:A.ABLAQ};
    wall({...cf,y0:0,y1:6.2,open:[{at:3.7,w:2.3,sp:6.2,r:0}]});
    wall({...cf,y0:6.2,y1:9.6,open:[{at:3.7,w:2.3,sp:6.2,r:3.0,n:32}]});
    wall({...cf,y0:9.6,y1:11.2,mat:A.STUCCO});
    for(const s of [-1,1]) quad([s*3.7,0,zf],[s*3.7,0,zf-2],[s*3.7,11.2,zf],[s*3.7,11.2,zf-2],{mat:A.ASHLAR,face:[s,0,0],d:.4});
    box(-3.8,11.2,zf-.6,3.8,11.45,zf+.14,{mat:A.ASHLAR,d:.7});
    merlons(S,-3.6,zf-.2,3.6,zf-.2,11.45,.75);
    merlons(S,-11,zf-.2,-3.9,zf-.2,8.45,.75); merlons(S,3.9,zf-.2,11,zf-.2,8.45,.75);
    // raised moulding round the arch
    archBand(S,0,zf,6.2,2.3,3.0,.22,.07,0,A.MARBLE,[.95,.9,.8]);
    for(const s of [-1,1]){ box(s*2.3-(s<0?.22:0),0,zf,s*2.3+(s>0?.22:0),6.2,zf+.07,{mat:A.MARBLE,tint:[.95,.9,.8],skip:'nb'}); }
    // niche
    const D=2.0, zb=zf-D, y5=5.4;
    for(const s of [-1,1]){ quad([s*2.3,0,zf],[s*2.3,0,zb],[s*2.3,1.0,zf],[s*2.3,1.0,zb],{mat:A.BASALT,face:[-s,0,0],tint:[1.15,1.1,1.05],d:1.3});
      quad([s*2.3,1.0,zf],[s*2.3,1.0,zb],[s*2.3,y5,zf],[s*2.3,y5,zb],{mat:A.ABLAQ,face:[-s,0,0],d:1.3});
      box(s>0?1.7:-2.3,0,zb+.25,s>0?2.3:-1.7,.52,zf-.05,{mat:A.MARBLE,skip:'b'+(s>0?'e':'w'),d:1.2}); blockR(0,s>0?1.7:-2.3,zb,s>0?2.3:-1.7,zf); }
    const bk={a:[-2.3,zb],b:[2.3,zb],f:[0,1],mat:A.ABLAQ,d:1.3}, door={at:2.3,w:1.1,sp:2.2,r:1.25,n:20};
    wall({...bk,y0:0,y1:3.7,open:[door]}); reveal(bk,door,1.0,{mat:A.MARBLE,tint:[.8,.74,.64]});
    wall({...bk,y0:3.7,y1:4.0,mat:A.MARBLE,tint:[.95,.9,.8]});
    wall({...bk,y0:4.0,y1:4.75,mat:A.STUCCO,scr:0}); wall({...bk,y0:4.75,y1:y5});
    archBand(S,0,zb,2.2,1.1,1.25,.16,.05,0,A.MARBLE,[1,.95,.86]);
    // muqarnas hood, from a rectangle at the bottom to a point under the arch
    const ys=[5.4,5.95,6.5,7.02,7.52,7.98,8.4,8.78,9.05,9.2], ns=[13,13,13,11,11,9,7,5,3];
    const path=y=>{ const a=archX(y-6.2,2.3,3.0), d=D*Math.sqrt(Math.max(0,1-Math.pow((y-5.4)/3.8,1.7))), k=sm(5.4,7.2,y), per=2*D+4.6, c1=D/per;
      return t=>{ t=clamp(t,0,1); let rx,rz; if(t<c1){rx=-1;rz=t/c1;}else if(t>1-c1){rx=1;rz=(1-t)/c1;}else{rx=(t-c1)/(1-2*c1)*2-1;rz=1;} const ex=-Math.cos(PI*t),ez=Math.sin(PI*t); return [lerp(rx,ex,k)*a, zf-lerp(rz,ez,k)*d]; }; };
    for(let i=0;i<ns.length;i++) muqTier(path(ys[i]),path(ys[i+1]),ys[i],ys[i+1],ns[i],i%2===1,{tint:[.98,.9,.76],d:1.3,mat:A.PLASTER});
    walk(0,-1.7,18.3,1.7,21.7,0); floor(-2.3,zb,2.3,zf,0,{mat:A.MARBLE,tint:[.75,.7,.64],d:1.2}); floor(-1.1,18.6,1.1,zb,0,{mat:A.MARBLE,tint:[.75,.7,.64]});
    lamp('portal',-1.62,3.05,20.75,1.15,.07,{kind:'lantern',hang:5.6}); lamp('portal',1.62,3.05,20.75,1.15,.07,{kind:'lantern',hang:5.6});
    // neighbours across the way
    for(const [x0,z0,x1,z1,f] of [[-11,33.5,11,33.5,[0,-1]],[-11,21.6,-11,33.5,[1,0]],[11,21.6,11,33.5,[-1,0]]]){
      const L=Math.hypot(x1-x0,z1-z0), n=Math.round(L/4.4), op=[]; for(let i=0;i<n;i++) op.push({at:(i+.5)*L/n,w:.5,sp:4.8,r:.62,sill:3.6});
      const o={a:[x0,z0],b:[x1,z1],y0:0,y1:6.6,f,mat:A.PLASTER,tint:[.82,.72,.58],open:op,d:.55}; wall(o);
      for(const q of op){ reveal(o,q,.3,{d:.4}); const ux=(x1-x0)/L,uz=(z1-z0)/L,c=[x0+ux*q.at-f[0]*.3,0,z0+uz*q.at-f[1]*.3]; quad([c[0]-ux*.5,3.6,c[2]-uz*.5],[c[0]+ux*.5,3.6,c[2]+uz*.5],[c[0]-ux*.5,5.5,c[2]-uz*.5],[c[0]+ux*.5,5.5,c[2]+uz*.5],{mat:A.WOOD,face:[f[0],0,f[1]],d:.4,tint:[.6,.55,.5]}); }
    }
  });

  // ---------------------------------------------------------------- vestibule: you turn before you see the court
  inRoom('vest',1.0,()=>{
    const x=2.2,zn=14.2,zs=18.6,sp=3.5;
    floor(-x,zn,x,zs,0,{mat:A.PAVING,uvs:[1,1,.0,.4]}); walk(0,-x,zn,x,zs,0);
    const dado=(a,b,f,op)=>{ wall({a,b,y0:0,y1:1.1,f,mat:A.TILE,open:op.map(q=>({...q,sp:Math.min(q.sp,1.1),r:0}))}); };
    const S1={a:[-x,zs],b:[x,zs],f:[0,-1],mat:A.PLASTER}, d1={at:x,w:1.1,sp:2.2,r:1.25,n:20}; wall({...S1,y0:0,y1:sp,mat:A.ASHLAR,open:[d1]});
    const E1={a:[x,zn],b:[x,zs],f:[-1,0]}, e1={at:1.6,w:.8,sp:2.3,r:.95}; wall({...E1,y0:0,y1:sp,mat:A.ASHLAR,open:[e1]}); reveal({...E1,mat:A.ASHLAR},e1,.6);
    floor(x,15.0,x+.6,16.6,0,{mat:A.MARBLE,tint:[.7,.64,.58]});
    const N1={a:[-x,zn],b:[x,zn],f:[0,1]}, n1={at:x,w:.62,sp:2.25,r:.85,sill:1.05}; wall({...N1,y0:0,y1:sp,mat:A.ASHLAR,open:[n1]}); reveal({...N1,mat:A.MARBLE},n1,.42);
    quad([-.62,1.05,zn-.42],[.62,1.05,zn-.42],[-.62,3.1,zn-.42],[.62,3.1,zn-.42],{mat:A.STUCCO,face:[0,0,1]}); archBand(S,0,zn,2.25,.62,.85,.12,.04,0,A.MARBLE,[1,.95,.86]);
    wall({a:[-x,zn],b:[-x,zs],y0:0,y1:sp,f:[1,0],mat:A.PLASTER,scr:1}); S.walls.gate={o:[-x,.15,18.3],u:[0,0,-1],v:[0,1,0],w:3.8,h:3.3};
    for(const [a,b,f] of [[[-x,zs],[x,zs],[0,-1]],[[x,zn],[x,zs],[-1,0]],[[-x,zn],[x,zn],[0,1]],[[-x,zn],[-x,zs],[1,0]]]) lunette(a,b,sp,x,{mat:A.PLASTER,f});
    squareDome(0,(zn+zs)/2,x,sp,2.6,{mat:A.PLASTER,tint:[.98,.94,.86]},{mat:A.STUCCO,us:9.6,d:.9});
    // stone benches
    for(const s of [-1]) { box(-x,0,15,-x+.55,.48,18.2,{mat:A.MARBLE,tint:[.9,.85,.76],skip:'bw'}); blockR(0,-x,15,-x+.55,18.2); }
    lamp('gate',0,1.62,zn-.14,1.05,.07,{kind:'bowl',main:true});
    anchors.gate=[.95,0,zn+1.35];
    // bent passage
    const T={mat:A.ASHLAR}; const px=2.8;
    floor(px,15.0,5.4,16.6,0,{mat:A.BASALT}); floor(4.0,8.0,5.4,15.0,0,{mat:A.BASALT}); walk(0,2.0,15.0,5.4,16.6,0); walk(0,4.0,7.5,5.4,16.6,0);
    wall({a:[px,16.6],b:[5.4,16.6],y0:0,y1:3.4,f:[0,-1],...T}); wall({a:[px,15],b:[4,15],y0:0,y1:2.3,f:[0,1],...T});
    wall({a:[4,8.8],b:[4,15],y0:0,y1:2.3,f:[1,0],...T}); wall({a:[5.4,8.8],b:[5.4,15],y0:0,y1:2.3,f:[-1,0],...T}); wall({a:[5.4,15],b:[5.4,16.6],y0:0,y1:3.4,f:[-1,0],...T});
    ceiling(4,15,5.4,16.6,3.4,{mat:A.PLASTER}); barrel([px,2.3,15.8],[4,2.3,15.8],.8,.95,{mat:A.PLASTER}); barrel([4.7,2.3,8.8],[4.7,2.3,15],.7,.95,{mat:A.PLASTER});
    // little walls that close the ends of the two vaults
    patch(20,1,(u,v)=>{const p=archPt(u,.7,.95);return [4.7+p[0],lerp(2.3+p[1],3.4,v),15];},{face:[0,0,1],...T}); patch(20,1,(u,v)=>{const p=archPt(u,.8,.95);return [4,lerp(2.3+p[1],3.4,v),15.8+p[0]];},{face:[1,0,0],...T});
  });

  // ---------------------------------------------------------------- the court
  inRoom('court',1.35,()=>{
    const P=POOL, b=.42, dark=[.42,.38,.36];
    // paving in four fields around the pool, a dark band at the water, a border at the walls
    const px=P.x+b,pz=P.z+b, X=HX,Z=HZ, pv={mat:A.PAVING};
    floor(-X,-Z,X,-pz,0,pv); floor(-X,pz,X,Z,0,pv); floor(-X,-pz,-px,pz,0,pv); floor(px,-pz,X,pz,0,pv);
    const mb={mat:A.MARBLE,tint:dark,d:1.2}; floor(-px,-pz,px,-P.z,0,mb); floor(-px,P.z,px,pz,0,mb); floor(-px,-P.z,-P.x,P.z,0,mb); floor(P.x,-P.z,px,P.z,0,mb);
    // pool basin
    const t={mat:A.TILE,tint:[.85,1,1.05],d:.7}, y=-P.depth; floor(-P.x,-P.z,P.x,P.z,y,t);
    quad([-P.x,y,-P.z],[P.x,y,-P.z],[-P.x,0,-P.z],[P.x,0,-P.z],{...t,face:[0,0,1]}); quad([-P.x,y,P.z],[P.x,y,P.z],[-P.x,0,P.z],[P.x,0,P.z],{...t,face:[0,0,-1]});
    quad([-P.x,y,-P.z],[-P.x,y,P.z],[-P.x,0,-P.z],[-P.x,0,P.z],{...t,face:[1,0,0]}); quad([P.x,y,-P.z],[P.x,y,P.z],[P.x,0,-P.z],[P.x,0,P.z],{...t,face:[-1,0,0]});
    walk(0,-X,-Z,X,Z,0); blockR(0,-P.x-.1,-P.z-.1,P.x+.1,P.z+.1);
    // fountain: a scalloped bowl on a foot
    lathe(0,0,[[.34,-.62],[.34,-.1],[.34,-.1],[.3,0],[.16,.14],[.12,.32],[.15,.48],[.26,.56],[.26,.56],[.52,.6],[.78,.7],[.9,.84],[.9,.84],[.86,.86],[.86,.86],[.72,.76],[.4,.7],[.0,.69]],{mat:A.MARBLE,nu:48,lobes:16,lobeAmp:.035,d:1.1});
    lathe(0,0,[[.07,.69],[.05,.9],[.09,.98],[.09,.98],[.0,1.0]],{mat:A.BRASS,nu:14});

    // arcades on the long sides
    const sp=2.7, r=1.5, w=1.38, bay=3.2, xi=HX, xo=HX+.5, xb=9.5, top=6.5;
    for(const s of [-1,1]){
      const op=[]; for(let i=0;i<5;i++) op.push({at:1.6+i*bay,w,sp,r,n:22});
      const F={a:[s*xi,-HZ],b:[s*xi,HZ],f:[-s,0]};
      wall({...F,y0:sp,y1:4.5,mat:A.ABLAQ,open:op}); for(const q of op) reveal({...F,y0:sp},q,.5,{mat:A.ABLAQ,sill:undefined});
      wall({...F,y0:4.5,y1:5.1,mat:A.STUCCO}); wall({...F,y0:5.1,y1:top,mat:A.ASHLAR});
      moulding(S,[s*xi,-HZ],[s*xi,HZ],[-s,0],4.44,.1,.06,A.MARBLE); moulding(S,[s*xi,-HZ],[s*xi,HZ],[-s,0],5.08,.12,.08,A.MARBLE); moulding(S,[s*xi,-HZ],[s*xi,HZ],[-s,0],top-.12,.16,.12,A.MARBLE);
      merlons(S,s*(xi+.2),-HZ+.3,s*(xi+.2),HZ-.3,top+.04,.72);
      // inner face of the arcade wall, vaults, back wall
      wall({a:[s*xo,-HZ],b:[s*xo,HZ],f:[s,0],y0:sp,y1:4.24,mat:A.PLASTER,open:op,d:.7});
      for(let i=0;i<=5;i++){ const z=-HZ+i*bay, z0=Math.max(-HZ,z-.22), z1=Math.min(HZ,z+.22); quad([s*xi,sp,z0],[s*xo,sp,z0],[s*xi,sp,z1],[s*xo,sp,z1],{mat:A.MARBLE,face:[0,-1,0]}); }
      for(let i=0;i<5;i++) groin(Math.min(s*xo,s*xb),-HZ+i*bay,Math.max(s*xo,s*xb),-HZ+(i+1)*bay,sp,r,{mat:A.PLASTER,d:.75,tint:[1,.97,.9]});
      floor(Math.min(s*xi,s*xb),-HZ,Math.max(s*xi,s*xb),HZ,0,{mat:A.MARBLE,tint:[.78,.7,.6],d:.85}); walk(0,Math.min(s*xi,s*xb)-.3,-HZ,Math.max(s*xi,s*xb),HZ,0);
      const doors=s<0?[{at:HZ-4.05,w:.62,sp:2.05,r:.72},{at:HZ+4.05,w:.62,sp:2.05,r:.72}]:[{at:HZ,w:.8,sp:2.2,r:.95}];
      const B={a:[s*xb,-HZ],b:[s*xb,HZ],f:[-s,0]};
      wall({...B,y0:0,y1:1.25,mat:A.TILE,open:doors.map(q=>({...q,sp:1.25,r:0})),d:.9});
      wall({...B,y0:1.25,y1:sp,mat:A.PLASTER,open:doors.map(q=>q.sp+q.r<=sp?q:{...q,sp:sp,r:0}),d:.8});
      for(let i=0;i<5;i++){ const z0=-HZ+i*bay, q=doors.find(q=>q.sp+q.r>sp&&Math.abs(q.at-(i+.5)*bay)<.1);
        if(!q) lunette([s*xb,z0],[s*xb,z0+bay],sp,r,{mat:A.PLASTER,f:[-s,0],d:.7});
        else patch(24,1,(u,v)=>{const x=(u*2-1)*bay/2, in_=Math.abs(x)<q.w, lo=in_?Math.max(sp,q.sp+archY(x,q.w,q.r)):sp; return [s*xb,lerp(lo,Math.max(lo,sp+archY(x,bay/2,r)),v),z0+bay/2+x];},{mat:A.PLASTER,face:[-s,0,0],d:.7}); }
      for(const q of doors){ reveal(B,q,s<0?.8:1.9+.0,{mat:A.MARBLE,tint:[.86,.8,.7]}); archBandX(S,s*xb,-HZ+q.at,q.sp,q.w,q.r,.13,.04,-s,A.MARBLE,[1,.95,.86]); floor(Math.min(s*xb,s*(xb+(s<0?.8:1.9))),-HZ+q.at-q.w,Math.max(s*xb,s*(xb+(s<0?.8:1.9))),-HZ+q.at+q.w,0,{mat:A.MARBLE,tint:[.6,.55,.5]});
        walk(0,Math.min(s*(xb-.3),s*(xb+(s<0?1.1:2.2))),-HZ+q.at-q.w,Math.max(s*(xb-.3),s*(xb+(s<0?1.1:2.2))),-HZ+q.at+q.w,0); }
      moulding(S,[s*xb,-HZ],[s*xb,HZ],[-s,0],1.2,.09,.04,A.MARBLE,doors);
      // columns
      for(let i=1;i<5;i++){ const z=-HZ+i*bay,x=s*(xi+.25); column(S,x,z,sp); blockC(0,x,z,.27); }
      for(const e of [-1,1]){ const z=e*(HZ-.11); box(s>0?xi:-xo,0,e>0?HZ-.24:-HZ,s>0?xo:-xi,sp,e>0?HZ:-HZ+.24,{mat:A.ABLAQ,skip:'tb'+(e>0?'s':'n')}); blockR(0,s>0?xi:-xo,e>0?HZ-.24:-HZ,s>0?xo:-xi,e>0?HZ:-HZ+.24);
        // the short end walls of the arcade
        const E={a:[Math.min(s*xo,s*xb),e*HZ],b:[Math.max(s*xo,s*xb),e*HZ],f:[0,-e]}; wall({...E,y0:0,y1:1.25,mat:A.TILE,d:.8}); wall({...E,y0:1.25,y1:sp,mat:A.PLASTER,d:.7}); lunette(E.a,E.b,sp,r,{mat:A.PLASTER,f:[0,-e],d:.7}); }
    }
  });

  // ---------------------------------------------------------------- north side: the great iwan
  const iw={w:3.2,sp:4.3,r:3.5,zb:-14.2,fy:.4};
  inRoom('court',1.25,()=>{
    const z=-HZ, F={f:[0,1]}, ph=4.7, H=10.2;
    // flanks with a doorway on each side
    const side={w:.6,sp:2.0,r:.75};
    for(const s of [-1,1]){ const a=s<0?-HX:ph, b=s<0?-ph:HX, L=b-a, q={...side,at:L/2}; const o={a:[a,z],b:[b,z],...F};
      wall({...o,y0:0,y1:4.5,mat:A.ABLAQ,open:[q]}); wall({...o,y0:4.5,y1:5.1,mat:A.STUCCO}); wall({...o,y0:5.1,y1:6.5,mat:A.ASHLAR});
      moulding(S,o.a,o.b,o.f,4.44,.1,.06,A.MARBLE); moulding(S,o.a,o.b,o.f,5.08,.12,.08,A.MARBLE); moulding(S,o.a,o.b,o.f,6.38,.16,.12,A.MARBLE); merlons(S,a+.3,z-.2,b-.3,z-.2,6.54,.72);
      reveal(o,q,.9,{mat:A.MARBLE,tint:[.86,.8,.7]}); archBand(S,(a+b)/2,z,q.sp,q.w,q.r,.12,.04,0,A.MARBLE,[1,.95,.86]);
      if(s<0) quad([(a+b)/2-.6,0,z-.5],[(a+b)/2+.6,0,z-.5],[(a+b)/2-.6,2.8,z-.5],[(a+b)/2+.6,2.8,z-.5],{mat:A.DOOR,face:[0,0,1],uvs:[1,1,.6,0]}); }
    // the tall frame
    const o={a:[-ph,z],b:[ph,z],...F}, q={at:ph,w:iw.w,sp:iw.sp,r:iw.r,n:36};
    wall({...o,y0:0,y1:iw.sp,mat:A.ABLAQ,open:[{...q,r:0}]}); 
    for(const s of [-1,1]) wall({a:[s<0?-ph:iw.w,z],b:[s<0?-iw.w:ph,z],...F,y0:iw.sp,y1:8.2,mat:A.ABLAQ});
    patch(36,1,(u,v)=>{const p=archPt(u,iw.w,iw.r);return [p[0],lerp(iw.sp+p[1],8.2,v),z];},{mat:A.TILE,face:[0,0,1]});
    wall({...o,y0:8.2,y1:9.1,mat:A.STUCCO}); wall({...o,y0:9.1,y1:H,mat:A.ASHLAR});
    moulding(S,o.a,o.b,o.f,8.14,.12,.07,A.MARBLE); moulding(S,o.a,o.b,o.f,9.06,.12,.08,A.MARBLE); moulding(S,o.a,o.b,o.f,H-.12,.18,.14,A.MARBLE);
    merlons(S,-ph+.3,z-.25,ph-.3,z-.25,H+.06,.78);
    archBand(S,0,z,iw.sp,iw.w,iw.r,.2,.08,0,A.MARBLE,[1,.95,.86]); for(const s of [-1,1]) box(s<0?-iw.w-.2:iw.w,0,z,s<0?-iw.w:iw.w+.2,iw.sp,z+.08,{mat:A.MARBLE,tint:[1,.95,.86],skip:'nb'});
    for(const s of [-1,1]) quad([s*ph,5.6,z],[s*ph,5.6,z-1],[s*ph,H,z],[s*ph,H,z-1],{mat:A.ASHLAR,face:[s,0,0],d:.4});
    quad([-ph,H,z],[ph,H,z],[-ph,H,z-1],[ph,H,z-1],{mat:A.ASHLAR,face:[0,1,0],d:.3}); quad([-ph,8.7,z-1],[ph,8.7,z-1],[-ph,H,z-1],[ph,H,z-1],{mat:A.ASHLAR,face:[0,0,-1],d:.3});
  });
  inRoom('niwan',1.0,()=>{
    const z=-HZ,{w,sp,r,zb,fy}=iw;
    // two steps up
    box(-w,0,z-.36,w,.2,z,{mat:A.MARBLE,skip:'bnew'}); box(-w,.2,z-.72,w,fy,z-.36,{mat:A.MARBLE,skip:'bnew'});
    floor(-w,zb,w,z-.72,fy,{mat:A.PAVING,uvs:[1,1,.0,.35],d:1.1}); walk(0,-w,zb,w,z+.05,(x,zz)=>zz>z-.36?.2:fy);
    for(const s of [-1,1]){ const o={a:[s*w,zb],b:[s*w,z],f:[-s,0]}; wall({...o,y0:0,y1:1.75,mat:A.TILE}); wall({...o,y0:1.75,y1:2.15,mat:A.STUCCO});
      const nich=[{at:2.0,w:.55,sp:3.0,r:.7,sill:2.4},{at:4.2,w:.55,sp:3.0,r:.7,sill:2.4}]; wall({...o,y0:2.15,y1:sp,mat:A.PLASTER,open:nich}); for(const q of nich){ reveal(o,q,.4,{mat:A.PLASTER}); quad([s*(w+.4),2.4,zb+q.at-.55],[s*(w+.4),2.4,zb+q.at+.55],[s*(w+.4),3.75,zb+q.at-.55],[s*(w+.4),3.75,zb+q.at+.55],{mat:A.STUCCO,face:[-s,0,0]}); }
      moulding(S,o.a,o.b,o.f,1.72,.08,.05,A.MARBLE); moulding(S,o.a,o.b,o.f,sp-.1,.16,.1,A.MARBLE); }
    wall({a:[-w,zb],b:[w,zb],f:[0,1],y0:0,y1:1.0,mat:A.TILE}); wall({a:[-w,zb],b:[w,zb],f:[0,1],y0:1.0,y1:sp,mat:A.PLASTER,scr:2,d:1.4}); lunette([-w,zb],[w,zb],sp,r,{mat:A.PLASTER,f:[0,1],scr:2,d:1.1});
    S.walls.music={o:[-3.1,1.0,zb],u:[1,0,0],v:[0,1,0],w:6.2,h:3.9};
    barrel([0,sp,zb],[0,sp,z],w,r,{mat:A.STUCCO,n:36,d:.85});
    for(const x of [-1.75,1.75]) lamp('music',x,3.35,-11.4,.62,.075,{kind:'mosque',hang:6.4});
    lamp('music',0,3.75,-11.9,.7,.08,{kind:'mosque',hang:7.4}); lamp('music',0,.95,-9.75,.62,.05,{kind:'candle',main:true,base:fy});
    anchors.music=[1.15,0,-9.1];
  });

  // ---------------------------------------------------------------- south side: the small iwan and the way in
  const si={w:2.3,sp:3.2,r:2.5,zb:12.8,fy:.2};
  inRoom('court',1.2,()=>{
    const z=HZ, F={f:[0,-1]}, ph=3.3, H=8.0;
    const L=[-HX,-ph], R=[ph,HX], dr={w:.7,sp:2.3,r:.95};
    for(const [a,b,c] of [[...L,-4.7],[...R,4.7]]){ const o={a:[a,z],b:[b,z],...F}, q={...dr,at:c-a}; wall({...o,y0:0,y1:4.5,mat:A.ABLAQ,open:[q]}); wall({...o,y0:4.5,y1:5.1,mat:A.STUCCO}); wall({...o,y0:5.1,y1:6.5,mat:A.ASHLAR});
      moulding(S,o.a,o.b,o.f,4.44,.1,.06,A.MARBLE); moulding(S,o.a,o.b,o.f,5.08,.12,.08,A.MARBLE); moulding(S,o.a,o.b,o.f,6.38,.16,.12,A.MARBLE); merlons(S,a+.3,z+.2,b-.3,z+.2,6.54,.72);
      reveal(o,q,.8,{mat:A.MARBLE,tint:[.86,.8,.7]}); archBand(S,c,z,q.sp,q.w,q.r,.12,.04,1,A.MARBLE,[1,.95,.86]);
      if(c<0) quad([c-.7,0,z+.45],[c+.7,0,z+.45],[c-.7,3.3,z+.45],[c+.7,3.3,z+.45],{mat:A.DOOR,face:[0,0,-1],uvs:[1,1,.3,0]}); }
    const o={a:[-ph,z],b:[ph,z],...F}, q={at:ph,w:si.w,sp:si.sp,r:si.r,n:32};
    wall({...o,y0:0,y1:si.sp,mat:A.ABLAQ,open:[{...q,r:0}]}); for(const s of [-1,1]) wall({a:[s<0?-ph:si.w,z],b:[s<0?-si.w:ph,z],...F,y0:si.sp,y1:6.0,mat:A.ABLAQ});
    patch(32,1,(u,v)=>{const p=archPt(u,si.w,si.r);return [p[0],lerp(si.sp+p[1],6.0,v),z];},{mat:A.TILE,face:[0,0,-1]});
    wall({...o,y0:6.0,y1:6.7,mat:A.STUCCO}); wall({...o,y0:6.7,y1:H,mat:A.ASHLAR}); moulding(S,o.a,o.b,o.f,5.95,.12,.07,A.MARBLE); moulding(S,o.a,o.b,o.f,6.68,.12,.08,A.MARBLE); moulding(S,o.a,o.b,o.f,H-.12,.16,.13,A.MARBLE); merlons(S,-ph+.3,z+.25,ph-.3,z+.25,H+.05,.75);
    archBand(S,0,z,si.sp,si.w,si.r,.18,.07,1,A.MARBLE,[1,.95,.86]); for(const s of [-1,1]) box(s<0?-si.w-.18:si.w,0,z-.07,s<0?-si.w:si.w+.18,si.sp,z,{mat:A.MARBLE,tint:[1,.95,.86],skip:'sb'});
    for(const s of [-1,1]) quad([s*ph,5.6,z],[s*ph,5.6,z+.9],[s*ph,H,z],[s*ph,H,z+.9],{mat:A.ASHLAR,face:[s,0,0],d:.4});
    quad([-ph,H,z],[ph,H,z],[-ph,H,z+.9],[ph,H,z+.9],{mat:A.ASHLAR,face:[0,1,0],d:.3}); quad([-ph,6.8,z+.9],[ph,6.8,z+.9],[-ph,H,z+.9],[ph,H,z+.9],{mat:A.ASHLAR,face:[0,0,1],d:.3});
  });
  inRoom('siwan',1.0,()=>{
    const z=HZ,{w,sp,r,zb,fy}=si;
    box(-w,0,z,w,fy,z+.34,{mat:A.MARBLE,skip:'bsew'}); floor(-w,z+.34,w,zb,fy,{mat:A.PAVING,uvs:[1,1,0,.5]}); walk(0,-w,z-.05,w,zb-1.0,(x,zz)=>fy);
    for(const s of [-1,1]){ const o={a:[s*w,z],b:[s*w,zb],f:[-s,0]}; wall({...o,y0:0,y1:1.45,mat:A.TILE}); wall({...o,y0:1.45,y1:sp,mat:A.PLASTER}); moulding(S,o.a,o.b,o.f,1.42,.08,.05,A.MARBLE); moulding(S,o.a,o.b,o.f,sp-.08,.14,.09,A.MARBLE); }
    wall({a:[-w,zb],b:[w,zb],f:[0,-1],y0:0,y1:sp,mat:A.PLASTER}); lunette([-w,zb],[w,zb],sp,r,{mat:A.PLASTER,f:[0,-1]});
    barrel([0,sp,z],[0,sp,zb],w,r,{mat:A.CEIL,n:32,d:.85});
    // the curtain that shows the two voices
    const zc=zb-1.0; patch(48,6,(u,v)=>{const x=lerp(-w+.05,w-.05,u);return [x,lerp(fy+.03,2.95,v),zc+.035*Math.sin(u*TAU*9)+.02*Math.sin(u*TAU*4+1)];},{mat:A.CLOTH,face:[0,0,-1],two:true,scr:3,d:1.5,tint:[1.35,1.28,1.15]});
    rod([-w,2.98,zc],[w,2.98,zc],.022,{mat:A.BRASS}); S.walls.whispers={o:[w-.05,fy+.03,zc],u:[-1,0,0],v:[0,1,0],w:2*w-.1,h:2.92};
    lamp('whispers',0,1.35,zb-.22,.95,.07,{kind:'bowl'}); lamp('whispers',-1.45,1.12,9.35,.5,.05,{kind:'candle',main:true,base:fy});
    anchors.whispers=[-.55,0,9.0];
  });

  // ---------------------------------------------------------------- pharmacy and library
  for(const R of [{n:'pharm',z0:-7.6,z1:-.5,dz:-4.05},{n:'lib',z0:.5,z1:7.6,dz:4.05}]) inRoom(R.n,.95,()=>{
    const x0=-16.3,x1=-10.3,{z0,z1}=R,H=4.7, ph=R.n==='pharm';
    floor(x0,z0,x1,z1,0,{mat:ph?A.PAVING:A.MARBLE,tint:ph?[1,1,1]:[.72,.6,.48]}); walk(0,x0,z0,x1,z1,0);
    const door={at:R.dz-z0,w:.62,sp:2.05,r:.72};
    const E={a:[x1,z0],b:[x1,z1],f:[-1,0]}; wall({...E,y0:0,y1:3.3,mat:A.PLASTER,open:[door]}); wall({...E,y0:3.3,y1:3.75,mat:A.STUCCO}); wall({...E,y0:3.75,y1:H,mat:A.PLASTER});
    const win=[{at:.95,w:.42,sp:2.9,r:.6,sill:1.9},{at:(z1-z0)-.95,w:.42,sp:2.9,r:.6,sill:1.9}];
    const Wt={a:[x0,z0],b:[x0,z1],f:[1,0]}; wall({...Wt,y0:0,y1:3.7,mat:A.PLASTER,open:win,scr:ph?4:5}); wall({...Wt,y0:3.7,y1:H,mat:A.PLASTER});
    for(const q of win){ reveal(Wt,q,.7,{mat:A.MARBLE,tint:[.95,.9,.8]}); lattice(S,[x0-.35,2.7,z0+q.at],[0,0,1],[0,1,0],.84,1.6,.115,.015); }
    S.walls[ph?'pharmacy':'library']={o:[x0,.35,(z0+z1)/2+1.75],u:[0,0,-1],v:[0,1,0],w:3.5,h:3.1};
    for(const [zz,f] of [[z0,1],[z1,-1]]){ const o={a:[x0,zz],b:[x1,zz],f:[0,f]}; wall({...o,y0:0,y1:3.3,mat:A.PLASTER}); wall({...o,y0:3.3,y1:3.75,mat:A.STUCCO}); wall({...o,y0:3.75,y1:H,mat:A.PLASTER}); }
    // painted ceiling on beams
    ceiling(x0,z0,x1,z1,H,{mat:A.CEIL}); const n=7; for(let i=0;i<n;i++){ const z=lerp(z0,z1,(i+.5)/n); box(x0,H-.24,z-.09,x1,H,z+.09,{mat:A.WOOD,skip:'tew',d:.8,tint:[1.1,.95,.8]}); }
    anchors[ph?'pharmacy':'library']=[-12.6,0,R.dz];
  });

  // ---------------------------------------------------------------- the eight-sided hall
  inRoom('octa',1.0,()=>{
    const {x:cx,z:cz,ap}=OCT, hs=ap*Math.tan(PI/8), H=5.0;
    for(let k=0;k<8;k++){ // floor wedges, so the paving turns with the room
      const g=k*PI/4, c=Math.cos(g), s=Math.sin(g), P=(d,t)=>[cx+c*d-s*t,0,cz+s*d+c*t];
      patch(6,8,(u,v)=>{const d=lerp(1.25,ap,v),t=(u*2-1)*d*Math.tan(PI/8);return [...P(d,t),t,d];},{mat:A.PAVING,face:[0,1,0],d:1.15});
      const A0=P(ap,-hs),A1=P(ap,hs), f=[-c,-s], O={a:[A0[0],A0[2]],b:[A1[0],A1[2]],f};
      if(k===4){ const q={at:hs,w:.8,sp:2.2,r:.95}; wall({...O,y0:0,y1:H,mat:A.PLASTER,open:[q]}); }
      else { const q={at:hs,w:1.28,sp:2.0,r:1.55,n:24}, dep=1.75, back=P(ap+dep,-1.28), back2=P(ap+dep,1.28);
        wall({...O,y0:0,y1:H,mat:A.PLASTER,open:[q]}); reveal(O,q,dep,{mat:A.PLASTER,from:0});
        const Bk={a:[back[0],back[2]],b:[back2[0],back2[2]],f}; wall({...Bk,y0:0,y1:2.0,mat:A.PLASTER,scr:k===1?6:0}); lunette(Bk.a,Bk.b,2.0,1.55,{mat:A.PLASTER,f,scr:k===1?6:0});
        if(k===1) S.walls.quiet={o:[back[0],.35,back[2]],u:[(back2[0]-back[0])/2.56,0,(back2[2]-back[2])/2.56],v:[0,1,0],w:2.56,h:3.0};
        // raised sitting floor
        quad(P(ap,-1.28).map((v,i)=>i===1?.0:v),P(ap,1.28).map((v,i)=>i===1?0:v),P(ap,-1.28).map((v,i)=>i===1?.3:v),P(ap,1.28).map((v,i)=>i===1?.3:v),{mat:A.MARBLE,face:[f[0],0,f[1]]});
        const fl=(d,t)=>{const p=P(d,t);p[1]=.3;return p;}; quad(fl(ap,-1.28),fl(ap,1.28),fl(ap+dep,-1.28),fl(ap+dep,1.28),{mat:A.MARBLE,face:[0,1,0],tint:[.8,.7,.58]}); }
      // arch mouldings
      const q=k===4?{w:.8,sp:2.2,r:.95}:{w:1.28,sp:2.0,r:1.55}; bandAt(S,P(ap,0),[-s,c],f,q.sp,q.w,q.r,.14,.05,A.MARBLE,[1,.95,.86]);
      // muqarnas ring between the walls and the dome
      const oct=(rr)=>(t)=>{const a=(k+(t*2-1)*.5)*PI/4, d=a-g; return [cx+Math.cos(a)*rr/Math.cos(d),cz+Math.sin(a)*rr/Math.cos(d)];}, cir=(rr)=>(t)=>{const a=(k+(t*2-1)*.5)*PI/4;return [cx+Math.cos(a)*rr,cz+Math.sin(a)*rr];};
      muqTier(oct(ap),t=>{const a=oct(ap-.14)(t),b=cir(ap-.1)(t);return [lerp(a[0],b[0],.4),lerp(a[1],b[1],.4)];},H,H+.42,5,false,{closed:false});
      muqTier(t=>{const a=oct(ap-.14)(t),b=cir(ap-.1)(t);return [lerp(a[0],b[0],.4),lerp(a[1],b[1],.4)];},cir(ap-.28),H+.42,H+.84,5,true,{closed:false});
      muqTier(cir(ap-.28),cir(ap-.5),H+.84,H+1.22,5,false,{closed:false});
    }
    dome(cx,cz,ap-.5,H+1.22,3.9,{mat:A.PLASTER,nu:96,nv:24,d:1.05,us:TAU*(ap-.5),hole:1});
    // walkable octagon and cells
    walk(0,cx-ap,cz-hs,cx+ap,cz+hs,0); walk(0,cx-hs,cz-ap,cx+hs,cz+ap,0); for(let i=0;i<10;i++){ const x=lerp(hs,ap,(i+.5)/10), y=ap+hs-x; walk(0,cx-x,cz-y,cx+x,cz+y,0); }
    // basin in the middle
    const R=1.25; lathe(cx,cz,[[R,0],[R,.34],[R,.34],[R-.02,.36],[R-.2,.36],[R-.22,.34],[R-.22,.34],[R-.24,.1],[0.0,.1]],{mat:A.MARBLE,nu:8*5,d:1.1,r:(r,a)=>{const m=((a+PI/8)%(PI/4)+PI/4)%(PI/4)-PI/8;return r*Math.cos(PI/8)/Math.cos(m)*1.02;}});
    lathe(cx,cz,[[.12,.1],[.09,.5],[.09,.5],[.3,.58],[.34,.66],[.34,.66],[.3,.66],[.1,.6],[0,.6]],{mat:A.MARBLE,nu:24,lobes:8,lobeAmp:.06});
    blockC(0,cx,cz,1.38);
    for(let i=0;i<8;i++){ const a=(i+.5)*PI/4; lamp('quiet',cx+Math.cos(a)*1.15,3.35,cz+Math.sin(a)*1.15,.31,.05,{kind:'cup',main:i===3,ring:true}); }
    anchors.quiet=[cx-2.6,0,cz+.9];
  });

  // ---------------------------------------------------------------- stairs to the roof
  inRoom('stairs',.8,()=>{
    const n=16, rise=RY/2/n, run=.275, x0=5.0,x1=6.2,x2=7.0,x3=8.2, zs=-8.9, zn=zs-n*run, zl=zn-1.25, T={mat:A.ASHLAR};
    floor(x0,zs,x1,-HZ,0,{mat:A.MARBLE,tint:[.7,.64,.58]}); walk(0,x0,zs-.02,x1,-HZ+.3,0);
    for(let i=0;i<n;i++){ const z=zs-i*run,y=(i+1)*rise; quad([x0,y-rise,z],[x1,y-rise,z],[x0,y,z],[x1,y,z],{mat:A.MARBLE,tint:[.75,.68,.58],face:[0,0,1]}); floor(x0,z-run,x1,z,y,{mat:A.MARBLE,tint:[.75,.68,.58]});
      const z2=zn+i*run,y2=RY/2+(i+1)*rise; quad([x2,y2-rise,z2],[x3,y2-rise,z2],[x2,y2,z2],[x3,y2,z2],{mat:A.MARBLE,tint:[.75,.68,.58],face:[0,0,-1]}); floor(x2,z2,x3,z2+run,y2,{mat:A.MARBLE,tint:[.75,.68,.58]}); }
    floor(x0,zl,x3,zn,RY/2,{mat:A.MARBLE,tint:[.75,.68,.58]});
    walk(0,x0,zn,x1,zs,(x,z)=>clamp((zs-z)/(n*run),0,1)*RY/2); walk(0,x0,zl,x3,zn,RY/2); walk(0,x2,zn,x3,zs+.5,(x,z)=>RY/2+clamp((z-zn)/(n*run),0,1)*RY/2);
    wall({a:[x0,zl],b:[x0,zs],y0:0,y1:5.2,f:[1,0],...T}); wall({a:[x1,zn],b:[x1,zs],y0:0,y1:5.2,f:[-1,0],...T}); wall({a:[x2,zn],b:[x2,zs],y0:2.6,y1:RY+.9,f:[1,0],...T}); wall({a:[x3,zl],b:[x3,zs],y0:2.6,y1:RY+.9,f:[-1,0],...T});
    quad([x1,2.6,zn],[x2,2.6,zn],[x1,5.2,zn],[x2,5.2,zn],{face:[0,0,-1],...T}); wall({a:[x0,zl],b:[x3,zl],y0:2.6,y1:5.2,f:[0,1],...T}); quad([x2,5.2,zl],[x3,5.2,zl],[x2,RY+.9,zl],[x3,RY+.9,zl],{face:[0,0,1],...T});
    ceiling(x0,zl,x2,zs,5.2,{mat:A.PLASTER}); quad([x0,2.0,zs],[x1,2.0,zs],[x0,5.2,zs],[x1,5.2,zs],{face:[0,0,-1],...T}); quad([x2,5.2,zl],[x2,5.2,zn],[x2,RY+.9,zl],[x2,RY+.9,zn],{face:[1,0,0],...T});
    // low wall round the opening on the roof
    box(x2-.3,RY,zl-.3,x2,RY+.9,zs,{mat:A.ASHLAR,skip:'be',d:.6}); box(x3,RY,zl-.3,x3+.3,RY+.9,zs,{mat:A.ASHLAR,skip:'bw',d:.6}); box(x2,RY,zl-.3,x3,RY+.9,zl,{mat:A.ASHLAR,skip:'bsew',d:.6});
    S.stair={x0,x1,x2,x3,zs,zn,zl};
  });

  // ---------------------------------------------------------------- the roof
  inRoom('roof',.62,()=>{
    const st=S.stair, y=RY, o={mat:A.PLASTER,tint:[.86,.78,.66]}, X0=-17.2,X1=22.4,Z0=-15.2,Z1=19.6, bx=HX+.4;
    const F=(a,b,c,d)=>{ if(c>a&&d>b) floor(a,b,c,d,y,o); };
    // the terrace, leaving room for the vaults and domes that rise through it
    F(X0,Z0,-bx,Z1); F(-bx,Z0,-4.7,-HZ-.4); F(4.7,Z0,st.x2-.3,-HZ-.4); F(-4.7,Z0,4.7,-14.8);
    F(-bx,HZ+.4,-3.3,Z1); F(3.3,HZ+.4,bx,Z1); F(-3.3,13.4,3.3,13.7); F(-3.3,19.1,3.3,Z1); F(-3.3,13.7,-2.7,19.1); F(2.7,13.7,3.3,19.1);
    F(st.x2-.3,Z0,st.x3+.3,st.zl-.3); F(st.x3+.3,Z0,X1,-HZ-.4); F(st.x2-.3,st.zs,st.x3+.3,-HZ-.4); F(bx,-HZ-.4,X1,-5.1); F(bx,5.1,X1,Z1); F(bx,-5.1,10.9,5.1); F(21.1,-5.1,X1,5.1);
    const ringFloor=(cx,cz,r,h)=>patch(48,1,(u,v)=>{const a=u*TAU,c=Math.cos(a),q=Math.sin(a),m=h/Math.max(Math.abs(c),Math.abs(q)),R=lerp(r,m,v);return [cx+c*R,y,cz+q*R];},{face:[0,1,0],...o}); ringFloor(0,16.4,2.5,2.7); ringFloor(16,0,4.65,5.1);
    // inner faces of the parapet that looks into the court
    for(const s of [-1,1]) quad([s*bx,y,-HZ-.4],[s*bx,y,HZ+.4],[s*bx,6.5,-HZ-.4],[s*bx,6.5,HZ+.4],{mat:A.ASHLAR,face:[s,0,0]});
    for(const s of [-1,1]) quad([s*HX,6.5,-HZ],[s*bx,6.5,-HZ],[s*HX,6.5,HZ],[s*bx,6.5,HZ],{mat:A.ASHLAR,face:[0,1,0]});
    for(const [z,f,p] of [[-HZ-.4,-1,4.7],[HZ+.4,1,3.3]]) for(const s of [-1,1]){ quad([s*p,y,z],[s*bx,y,z],[s*p,6.5,z],[s*bx,6.5,z],{mat:A.ASHLAR,face:[0,0,f]}); quad([s*p,6.5,z],[s*bx,6.5,z],[s*p,6.5,z-f*.4],[s*bx,6.5,z-f*.4],{mat:A.ASHLAR,face:[0,1,0]}); }
    // outer parapet
    const pr=1.0; for(const [a,b,c,d] of [[X0,Z0,X0+.4,Z1],[X1-.4,Z0,X1,Z1],[X0+.4,Z0,X1-.4,Z0+.4]]) box(a,y,b,c,y+pr,d,{mat:A.ASHLAR,skip:'b'}); 
    box(X0+.4,y,Z1-.4,-3.7,y+2.6,Z1,{mat:A.ASHLAR,skip:'b'}); box(3.7,y,Z1-.4,X1-.4,y+2.6,Z1,{mat:A.ASHLAR,skip:'b'});
    merlons(S,X1-.2,Z0+.6,X1-.2,Z1-.6,y+pr,.8); merlons(S,X0+.8,Z0+.2,X1-.8,Z0+.2,y+pr,.8); merlons(S,X0+.2,Z0+.6,X0+.2,Z1-.6,y+pr,.8);
    // the masses that stand above the terrace: two iwans, two domes, the portal
    box(-4.7,y,-14.8,4.7,8.7,-9,{mat:A.PLASTER,tint:[.9,.82,.7],skip:'bs'}); box(-3.3,y,8.9,3.3,6.8,13.4,{mat:A.PLASTER,tint:[.9,.82,.7],skip:'bn'}); box(-3.7,y,19.2,3.7,11.2,19.6,{mat:A.PLASTER,tint:[.9,.82,.7],skip:'b'});
    lathe(0,16.4,[[2.65,y],[2.65,y+.5],[2.65,y+.5],[2.5,y+.55]],{mat:A.PLASTER,nu:32}); dome(0,16.4,2.5,y+.55,2.75,{mat:A.PLASTER,tint:[.92,.84,.72],outside:true,nu:40,nv:12}); finial(S,0,y+3.3,16.4);
    const {x:cx,z:cz,ap}=OCT; lathe(cx,cz,[[ap+.35,y],[ap+.35,y+.75],[ap+.35,y+.75],[ap+.1,y+.85]],{mat:A.ASHLAR,nu:64}); dome(cx,cz,ap-.15,y+.8,4.2,{mat:A.PLASTER,tint:[.92,.84,.72],outside:true,nu:72,nv:20,hole:2}); finial(S,cx,y+5.0,cz);
    // a small dome over each room on the west
    for(const z of [-4.05,4.05]){ lathe(-13.3,z,[[1.55,y],[1.55,y+.35],[1.55,y+.35],[1.45,y+.4]],{mat:A.PLASTER,nu:28}); dome(-13.3,z,1.45,y+.4,1.55,{mat:A.PLASTER,tint:[.92,.84,.72],outside:true,nu:32,nv:10}); }
    walk(1,bx,-HZ-.6,X1-.4,Z1-.4,y); walk(1,st.x3+.3,Z0+.4,X1-.4,-HZ-.4,y); walk(1,X0+.4,Z0+.4,-bx,Z1-.4,y); walk(1,-bx,HZ+.4,bx,Z1-.4,y); walk(1,-bx,Z0+.4,st.x2-.3,-HZ-.4,y); walk(1,st.x2-.3,Z0+.4,st.x3+.3,st.zl-.3,y);
    walk(1,st.x2,st.zs-.45,st.x3,-HZ,y);
    blockR(1,-4.7,-14.8,4.7,-8); blockR(1,-3.3,8,3.3,13.4); blockR(1,-3.7,19.2,3.7,19.6); blockC(1,0,16.4,2.65); blockC(1,cx,cz,ap+.35); for(const z of [-4.05,4.05]) blockC(1,-13.3,z,1.55);
    blockR(1,st.x2-.3,st.zl-.3,st.x2,st.zs); blockR(1,st.x3,st.zl-.3,st.x3+.3,st.zs);
    lamp('roof',19.7,y+1.62,-9.9,1.1,.09,{kind:'beacon',main:true,base:y}); blockC(1,19.7,-9.9,.42);
    anchors.roof=[18.4,1,-9.3];
  });

  // the lamps that wake with the court: one in every bay of the arcades, and a tall stand by the water
  for(const s of [-1,1]) for(let i=0;i<5;i++) lamp(i<2?'courtN':'courtS',s*8.25,2.72,-6.4+i*3.2,.62,.07,{kind:'mosque',hang:4.1,room:'court'});
  lamp('courtS',1.35,1.22,4.35,.8,.06,{kind:'candle',main:true,base:0,room:'court'}); blockC(0,1.35,4.35,.26);
  anchors.court=[.55,0,5.25];
}

// ==================================================================== small builders
function moulding(S,a,b,f,y,h,d,mat,doors){ const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L; let segs=[[0,L]]; if(doors) for(const q of doors){ const o=[]; for(const [s,e] of segs){ if(q.at-q.w>s&&q.at+q.w<e){o.push([s,q.at-q.w-.13],[q.at+q.w+.13,e]);} else o.push([s,e]); } segs=o; }
  const pf=[[0,0],[d*.55,h*.12],[d,h*.45],[d,h*.7],[d*.7,h],[0,h]];
  for(const [s,e] of segs) S.patch(1,pf.length-1,(u,v)=>{const p=pf[Math.round(v*(pf.length-1))],t=lerp(s,e,u);return [a[0]+ux*t+f[0]*p[0],y+p[1],a[1]+uz*t+f[1]*p[0]];},{mat,tint:[.98,.92,.82],face:[f[0],0,f[1]],d:.8}); }

function merlons(S,x0,z0,x1,z1,y,step){ const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.floor(L/step)),ang=Math.atan2(-(z1-z0),x1-x0); for(let i=0;i<n;i++){ const t=(i+.5)/n,x=lerp(x0,x1,t),z=lerp(z0,z1,t); for(let k=0;k<3;k++) S.tbox(x,y+.09+k*.18,z,step*[.74,.48,.22][k],.18,.2,ang,{mat:MAT.ASHLAR,skip:'b',d:.55,tint:[1.05,1,.94]}); } }

// raised band that follows an arch. side 0 faces south, 1 faces north
function archBand(S,cx,z,sp,w,r,bw,bd,side,mat,tint){ bandAt(S,[cx,0,z],[1,0],[0,side?-1:1],sp,w,r,bw,bd,mat,tint); }
function archBandX(S,x,cz,sp,w,r,bw,bd,fx,mat,tint){ bandAt(S,[x,0,cz],[0,1],[fx,0],sp,w,r,bw,bd,mat,tint); }
function bandAt(S,c,u2,f,sp,w,r,bw,bd,mat,tint){ const n=28, pt=(q,y,d)=>[c[0]+u2[0]*q+f[0]*d,y,c[2]+u2[1]*q+f[1]*d]; let len=[0],pp=null; for(let i=0;i<=n;i++){const a=archPt(i/n,w,r); if(pp) len.push(len[i-1]+Math.hypot(a[0]-pp[0],a[1]-pp[1])); pp=a;}
  const outer=t=>archPt(t,w+bw,r*(w+bw)/w+bw*.15), o={mat,tint,d:1};
  S.patch(n,1,(u,v)=>{const a=archPt(u,w,r),b=outer(u);return [...pt(lerp(a[0],b[0],v),sp+lerp(a[1],b[1],v),bd),len[Math.round(u*n)],v*bw];},{...o,face:[f[0],0,f[1]]});
  S.patch(n,1,(u,v)=>{const a=archPt(u,w,r);return [...pt(a[0],sp+a[1],bd*v),len[Math.round(u*n)],bd*v];},{...o,to:pt(0,sp,bd/2)});
  S.patch(n,1,(u,v)=>{const a=outer(u);return [...pt(a[0],sp+a[1],bd*v),len[Math.round(u*n)],bd*v];},{...o,from:pt(0,sp,bd/2)}); }

function column(S,x,z,top){ const M={mat:MAT.MARBLE}; S.box(x-.25,0,z-.25,x+.25,.14,z+.25,{...M,skip:'b',d:1.1}); S.lathe(x,z,[[.24,.14],[.245,.18],[.22,.23],[.19,.26],[.205,.3],[.185,.35],[.175,.38]],{...M,nu:20});
  S.lathe(x,z,[[.172,.38],[.176,.9],[.17,1.6],[.158,2.12],[.158,2.12],[.18,2.14],[.18,2.17],[.16,2.19]],{...M,nu:24,d:1.2,tint:[.95,.9,.84]});
  const c=(r0,k)=>t=>{const a=t*TAU,q=r0/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))),r=lerp(r0,q,k);return [x+Math.cos(a)*r,z+Math.sin(a)*r];};
  S.muqTier(c(.16,0),c(.2,.35),2.19,2.38,8,false,{closed:true,mu:6,mv:5,d:.9,out:true,mat:MAT.PLAIN,tint:[.62,.56,.46]}); S.muqTier(c(.2,.35),c(.25,1),2.38,2.58,8,true,{closed:true,mu:6,mv:5,d:.9,mat:MAT.PLAIN,tint:[.62,.56,.46]});
  S.box(x-.27,2.58,z-.27,x+.27,top,z+.27,{...M,skip:'t',tint:[.95,.88,.78]}); }

function finial(S,x,y,z){ S.lathe(x,z,[[.05,0],[.03,.12],[.11,.24],[.03,.36],[.075,.46],[.02,.56],[.045,.64],[.008,.74],[0,.95]],{y,mat:MAT.BRASS,nu:10,d:.8}); }

// a wooden lattice of crossed bars, centre c, axes u and v
export function lattice(S,c,u,v,w,h,step,r){ const n=Math.ceil((w+h)/step/Math.SQRT2)+1, W=w/2,H=h/2, nrm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  for(const s of [-1,1]) for(let i=-n;i<=n;i++){ const k=i*step*Math.SQRT2; // line: y = s*x + k, clipped to the rectangle
    let a=-W,b=W, ya=s*a+k, yb=s*b+k; const cl=(x)=>s*x+k; let xs=[-W,W]; const x1=(H-k)/s,x2=(-H-k)/s; let lo=Math.max(-W,Math.min(x1,x2)),hi=Math.min(W,Math.max(x1,x2)); if(hi-lo<.02) continue;
    const P=(x)=>[0,1,2].map(q=>c[q]+u[q]*x+v[q]*cl(x)+nrm[q]*s*r*.6); S.rod(P(lo),P(hi),r,{nu:4,mat:MAT.WOOD,d:.35,lm:[2,Math.max(2,Math.ceil((hi-lo)*14))]}); } }

// ==================================================================== furniture
function buildProps(S){
  const {patch,quad,floor,box,tbox,lathe,rod,inRoom,blockR,blockC,lamp,lamps,anchors}=S, A=MAT, R=rng(1354);
  const pick=a=>a[Math.floor(R()*a.length)], rr=(a,b)=>a+(b-a)*R();
  const brass={mat:A.BRASS}, wood={mat:A.WOOD}, plain=(t,o={})=>({mat:A.PLAIN,tint:t,...o});
  // a soft pillow shape
  const pillow=(x,y,z,w,h,d,ang,o)=>{ const c=Math.cos(ang),s=Math.sin(ang),pw=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e); patch(16,8,(u,v)=>{const a=u*TAU,b=(v-.5)*PI,cb=pw(Math.cos(b),.55),X=pw(Math.cos(a),.45)*cb*w/2,Z=pw(Math.sin(a),.45)*cb*d/2,Y=pw(Math.sin(b),.8)*h/2*(1-.35*Math.pow(Math.max(Math.abs(X/w*2),Math.abs(Z/d*2)),3));return [x+X*c+Z*s,y+h/2+Y,z-X*s+Z*c,u*1.6,v*.8];},{wrap:true,from:[x,y+h/2,z],mat:A.CLOTH,d:1.2,...o}); };
  const rug=(x,z,w,l,ang,y,o={})=>{ const c=Math.cos(ang),s=Math.sin(ang); patch(2,2,(u,v)=>{const X=(u-.5)*w,Z=(v-.5)*l;return [x+X*c+Z*s,y+.012,z-X*s+Z*c,u,v];},{mat:A.RUG,face:[0,1,0],d:1.1,...o}); };
  const jar=(x,y,z,h,r,t,o={})=>lathe(x,z,[[r*.55,0],[r*.62,h*.04],[r*.95,h*.3],[r,h*.55],[r*.8,h*.76],[r*.45,h*.86],[r*.45,h*.94],[r*.58,h]],{y,nu:20,...plain(t),d:1,...o});
  const candle=(x,y0,y,z)=>{ const h=y-y0-.02; lathe(x,z,[[.20,0],[.205,.02],[.13,.12],[.125,.16],[.125,.16],[.14,.17],[.05,.19],[.028,.24],[.028,h*.55],[.05,h*.56],[.05,h*.6],[.026,h*.62],[.026,h-.2],[.06,h-.16],[.065,h-.12],[.03,h-.11]],{y:y0,...brass,nu:36,d:1,noOcc:h<.8}); lathe(x,z,[[.021,h-.13],[.021,h-.02],[.0,h-.015]],{y:y0,...plain([1.0,.92,.74]),nu:20,noOcc:true}); };

  // ---- the metal parts of every lamp (glass and flame are drawn separately)
  for(const l of lamps.slice()){ const [x,y,z]=l.p, rm=l.room||{gate:'vest',music:'niwan',whispers:'siwan',pharmacy:'pharm',library:'lib',quiet:'octa',roof:'roof',portal:'street',courtS:'court',courtN:'court'}[GROUPS[l.g]];
    inRoom(rm,1,()=>{ const ch=(a,b)=>rod(a,b,.006,{...brass,nu:3,noOcc:true,lm:[2,4]});
      if(l.kind==='mosque'){ ch([x,y+.55,z],[x,l.hang,z]); for(let k=0;k<3;k++){const a=k*TAU/3;ch([x+Math.cos(a)*.09,y+.10,z+Math.sin(a)*.09],[x,y+.55,z]);} }
      else if(l.kind==='lantern'){ ch([x,y+.38,z],[x,l.hang,z]); lathe(x,z,[[.02,.40],[.05,.33],[.17,.20],[.17,.20],[.165,.17]],{y,...brass,nu:6,noOcc:true}); lathe(x,z,[[.15,-.17],[.16,-.19],[.08,-.24],[.02,-.27]],{y,...brass,nu:6,noOcc:true}); for(let k=0;k<6;k++){const a=k*TAU/6;rod([x+Math.cos(a)*.16,y+.18,z+Math.sin(a)*.16],[x+Math.cos(a)*.15,y-.18,z+Math.sin(a)*.15],.007,{...brass,nu:3,noOcc:true,lm:[2,3]});} }
      else if(l.kind==='bowl') lathe(x,z,[[.05,-.13],[.055,-.12],[.03,-.10],[.03,-.09],[.09,-.05],[.10,-.02],[.09,-.018],[.0,-.04]],{y,...brass,nu:16,noOcc:true});
      else if(l.kind==='candle') candle(x,l.base||0,y,z);
    }); }
  // the ring that carries the eight glass cups in the quiet hall
  inRoom('octa',1,()=>{ const {x,z}=OCT,y=3.42; for(const [r,h] of [[1.15,.03],[.62,.02]]) patch(48,4,(u,v)=>{const a=u*TAU,b=v*TAU,q=r+Math.cos(b)*h*.5;return [x+Math.cos(a)*q,y+Math.sin(b)*h,z+Math.sin(a)*q];},{wrap:true,...brass,noOcc:true,to:null,from:[x,y,z]}); for(let i=0;i<8;i++){const a=(i+.5)*PI/4;rod([x+Math.cos(a)*1.15,y,z+Math.sin(a)*1.15],[x+Math.cos(a)*.62,y,z+Math.sin(a)*.62],.012,{...brass,nu:4,noOcc:true,lm:[2,4]}); if(i%2) rod([x+Math.cos(a)*.62,y,z+Math.sin(a)*.62],[x,y+1.6,z],.006,{...brass,nu:3,noOcc:true,lm:[2,4]});} rod([x,y+1.6,z],[x,9.9,z],.008,{...brass,nu:3,noOcc:true,lm:[2,6]}); });
  // the great lantern on the roof
  inRoom('roof',1,()=>{ const l=lamps.find(l=>l.kind==='beacon'),[x,y,z]=l.p; tbox(x,l.base+.12,z,.8,.24,.8,0,{mat:A.MARBLE,skip:'b'}); lathe(x,z,[[.3,.24],[.26,.3],[.2,.34],[.17,.8],[.2,1.1],[.3,1.18],[.34,1.24],[.34,1.24],[.0,1.24]],{y:l.base,mat:A.MARBLE,nu:8,tint:[.95,.88,.76]}); lathe(x,z,[[.02,.72],[.06,.6],[.11,.52],[.32,.33],[.32,.33],[.30,.29]],{y,...brass,nu:8,noOcc:true}); for(let k=0;k<8;k++){const a=k*TAU/8;rod([x+Math.cos(a)*.3,y+.32,z+Math.sin(a)*.3],[x+Math.cos(a)*.28,y-.36,z+Math.sin(a)*.28],.012,{...brass,nu:4,noOcc:true,lm:[2,4]});} });

  // ---- the great doors (two leaves that turn; baked open so the porch light can come in)
  inRoom('vest',1.2,()=>{ const z=19.1; for(const s of [-1,1]){ const w=1.08, f=(x)=>s<0?x-w:w-x; for(const q of [1,-1]) patch(10,1,(u,v)=>{const x=s*lerp(.012,w,u),t=2.2+archY(Math.abs(x),1.1,1.25);return [x,lerp(.02,t-.02,v),z+q*.045,Math.abs(x)*.85,lerp(.02,t,v)*.85];},{mat:A.DOOR,face:[0,0,q],dyn:s<0?1:2,noOcc:true}); const o=plain([.75,.5,.2],{mat:A.BRASS,dyn:s<0?1:2,noOcc:true}); for(const q of [1,-1]) patch(20,6,(u,v)=>{const a=u*TAU,b=v*TAU,R0=.085,r0=.011;return [s*.16+Math.cos(a)*(R0+Math.cos(b)*r0),1.18+Math.sin(a)*(R0+Math.cos(b)*r0),z+q*(.075+Math.sin(b)*r0)];},{...o,wrap:true,from:[s*.16,1.18,z]}); } });

  // ---- the gate: clean clothes, folded, waiting on the bench
  inRoom('vest',1.2,()=>{ const cols=[[1.25,1.2,1.1],[1.2,1.12,.98],[.55,.75,.85],[1.3,1.25,1.15]]; for(let i=0;i<5;i++) for(let k=0;k<3+(i%2);k++) pillow(-1.9+rr(-.02,.02),.48+k*.075,15.35+i*.36,.36,.085,.27,rr(-.08,.08),{tint:pick(cols),mat:A.CLOTH}); jar(-1.9,.48,17.75,.42,.13,[.42,.24,.13]); jar(-1.88,.48,17.4,.26,.08,[.30,.42,.42]); });

  // ---- court: orange trees in stone tubs, pots of basil and roses
  const leafBall=(cx,cy,cz,rx,ry,rz,n,size,cols,o={})=>{ for(let i=0;i<n;i++){ const z=rr(-.75,1),f=R()*TAU,q=Math.sqrt(1-z*z),m=Math.pow(R(),.38)*rr(.86,1.08),d=[q*Math.cos(f),z,q*Math.sin(f)],p=[cx+d[0]*rx*m,cy+d[1]*ry*m,cz+d[2]*rz*m]; let t=[rr(-1,1)+d[0]*.5,rr(-1,.5),rr(-1,1)+d[2]*.5]; let l=Math.hypot(...t);t=t.map(v=>v/l); let nn=[d[0]+rr(-.8,.8),d[1]+rr(-.3,1.1),d[2]+rr(-.8,.8)]; let b=[t[1]*nn[2]-t[2]*nn[1],t[2]*nn[0]-t[0]*nn[2],t[0]*nn[1]-t[1]*nn[0]]; l=Math.hypot(...b)||1; const s=size*rr(.7,1.25), w=o.w||.42; b=b.map(v=>v/l*s*w);
      const P=[[0,0],[.5,1],[.5,-1],[1,0]].map(([a,c])=>p.map((v,k)=>v+t[k]*a*s+b[k]*c*.5+(k===1?-.10*a*a*s:0))); patch(1,1,(u,v)=>{const q=P[u+v*2];return [...q,u*.08,v*.08];},{mat:A.PLAIN,tint:pick(cols).map(c=>c*rr(.75,1.2)),two:true,leaf:true,lm:[1,1],...o.p}); } };
  const green=[[.10,.22,.05],[.13,.27,.06],[.075,.17,.045],[.17,.30,.08]];
  inRoom('court',1,()=>{
    for(const sx of [-1,1]) for(const sz of [-1,1]){ const x=sx*4.75,z=sz*5.85; lathe(x,z,[[.42,0],[.44,.05],[.44,.05],[.40,.08],[.42,.44],[.47,.48],[.47,.54],[.47,.54],[.39,.54],[.38,.46],[.0,.46]],{mat:A.MARBLE,nu:8,tint:[.95,.9,.82]}); blockC(0,x,z,.5);
      const bend=rr(-.12,.12); let a=[x,.44,z]; for(let i=1;i<=4;i++){ const b=[x+bend*i*.3+rr(-.02,.02),.44+i*.36,z+rr(-.03,.03)]; rod(a,b,.055-.006*(i-1),{...wood,r2:.055-.006*i,nu:7}); a=b; } for(let i=0;i<5;i++){ const f=i*TAU/5+R(); rod(a,[a[0]+Math.cos(f)*.42,a[1]+rr(.25,.5),a[2]+Math.sin(f)*.42],.024,{...wood,r2:.010,nu:5}); }
      leafBall(a[0],a[1]+.62,a[2],.86,.78,.86,1050,.155,green); for(let i=0;i<13;i++){ const f=R()*TAU,h=rr(-.55,.5),q=Math.sqrt(1-h*h)*.84; const o=[a[0]+Math.cos(f)*q,a[1]+.55+h*.74,a[2]+Math.sin(f)*q]; lathe(o[0],o[2],[[0,-.045],[.03,-.036],[.046,0],[.032,.034],[0,.042]],{y:o[1],...plain([1.0,.42,.05]),nu:8,lm:[4,4]}); } }
    const pots=[[-5.85,-1.6],[5.85,1.6],[-5.85,1.6],[5.85,-1.6],[-3.75,7.35],[3.55,7.35],[-4.2,-7.3],[4.05,-7.3]]; pots.forEach(([x,z],i)=>{ jar(x,0,z,.36,.21,i%2?[.50,.27,.15]:[.22,.38,.42],{nu:18}); blockC(0,x,z,.22); leafBall(x,.56,z,.26,.27,.26,i%2?210:260,i%2?.075:.06,i%2?green:[[.16,.30,.07],[.20,.36,.10]]); if(i%2) leafBall(x,.60,z,.28,.29,.28,46,.055,[[.95,.62,.66],[1.0,.86,.84],[.85,.22,.28]],{w:.95}); });
  });

  // ---- north iwan: carpets, cushions, instruments put down for a moment
  inRoom('niwan',1.1,()=>{ const y=.4; rug(0,-11.35,2.35,3.5,0,y); rug(-2.15,-11.7,1.35,2.0,.05,y); rug(2.15,-11.7,1.35,2.0,-.05,y);
    const c1=[[.62,.10,.07],[.10,.20,.36],[.68,.46,.16],[.16,.30,.20]]; for(const [x,z,a] of [[-2.55,-13.65,0],[-1.7,-13.7,.05],[2.5,-13.65,0],[1.7,-13.72,-.06],[-2.86,-12.5,1.57],[2.86,-12.4,1.57]]){ pillow(x,y+.02,z,.72,.17,.42,a,{tint:pick(c1)}); pillow(x+(Math.abs(a)>1?Math.sign(x)*.13:0),y+.17,z-(Math.abs(a)>1?0:.12),.62,.42,.16,a,{tint:pick(c1)}); }
    oud(S,[-1.0,y+.20,-12.55],-.45,1.05); // resting on its cushion
    pillow(-1.05,y+.012,-12.45,.6,.18,.42,.3,{tint:[.62,.10,.07]});
    { const x=1.05,z=-12.5; pillow(x,y+.012,z,.55,.17,.4,-.2,{tint:[.10,.20,.36]}); patch(28,2,(u,v)=>{const a=u*TAU,r=.21,t=(v-.5)*.07;const X=Math.cos(a)*r,Y=Math.sin(a)*r;return [x+X,y+.36+Y*.94-t*.3,z+.12+Y*-.33+t,u*1.3,v*.07];},{wrap:true,...wood,from:[x,y+.36,z+.12]}); patch(20,4,(u,v)=>{const a=u*TAU,r=.208*v;const Y=Math.sin(a)*r;return [x+Math.cos(a)*r,y+.36+Y*.94-.01,z+.155-Y*.33];},{wrap:true,...plain([1.05,.95,.76]),face:[0,.3,1]}); }
    rod([.34,y+.05,-11.75],[.72,y+.05,-12.2],.0125,{...plain([.95,.72,.36]),nu:8,lm:[6,14]});
    { const x=0,z=-12.75; tbox(x,y+.17,z,.98,.055,.40,0,{...wood,tint:[1.6,1.4,1.2]}); for(const q of [-.36,.36]) tbox(x+q,y+.075,z,.05,.14,.32,0,wood); for(let i=0;i<13;i++) rod([x-.44+i*.004,y+.206,z-.17+i*.026],[x+.42-i*.018,y+.206,z-.17+i*.026],.0014,{...brass,nu:3,lm:[2,2],noOcc:true}); }
    blockR(0,-3.2,-14.2,3.2,-12.15); blockC(0,0,-9.75,.2);
  });

  // ---- south iwan
  inRoom('siwan',1.1,()=>{ const y=.2; rug(0,10.2,1.5,2.4,1.5708,y); for(const s of [-1,1]){ pillow(s*1.9,y+.012,10.35,.42,.18,.8,0,{tint:s<0?[.16,.30,.20]:[.62,.10,.07]}); pillow(s*2.1,y+.17,10.35,.15,.40,.7,0,{tint:s<0?[.68,.46,.16]:[.10,.20,.36]}); blockR(0,s<0?-2.3:1.65,9.85,s<0?-1.65:2.3,10.85); } blockC(0,-1.45,9.35,.2); });

  // ---- pharmacy: shelves of jars, a counter, scales, herbs drying from the beams
  inRoom('pharm',1.05,()=>{ const x0=-16.3,z0=-7.6,z1=-.5; const glaze=[[.18,.42,.50],[.62,.66,.62],[.14,.22,.46],[.70,.52,.26],[.20,.44,.34],[.78,.74,.66],[.45,.24,.13]];
    for(const [zw,f] of [[z0,1],[z1,-1]]) for(let k=0;k<4;k++){ const y=.95+k*.56; box(x0+.5,y,Math.min(zw,zw+f*.30),-10.75,y+.035,Math.max(zw,zw+f*.30),{...wood,skip:f>0?'n':'s'}); let x=x0+.72; while(x<-10.95){ const r=rr(.065,.115),h=rr(.20,.40); if(R()<.93) jar(x+r,y+.035,zw+f*(.16+rr(-.02,.02)),h,r,pick(glaze),{nu:16,lm:null,d:.8}); x+=r*2+rr(.012,.05); } }
    for(const [zw,f] of [[z0,1],[z1,-1]]) for(const x of [x0+.5,-13.5,-10.78]) box(x,0,Math.min(zw,zw+f*.31),x+.05,3.0,Math.max(zw,zw+f*.31),{...wood,skip:'b'+(f>0?'n':'s')});
    blockR(0,x0,z0,-10.6,z0+.42); blockR(0,x0,z1-.42,-10.6,z1);
    // counter with drawers of dried roots
    box(-14.7,0,-5.2,-13.95,.92,-2.9,{mat:A.DOOR,skip:'tb'}); box(-14.76,.92,-5.26,-13.89,.98,-2.84,{...wood,tint:[1.3,1.1,.95]}); blockR(0,-14.76,-5.26,-13.89,-2.84);
    lathe(-14.3,-3.3,[[.085,0],[.10,.012],[.10,.03],[.082,.05],[.10,.10],[.128,.165],[.15,.185],[.15,.197],[.15,.197],[.128,.195],[.095,.09],[.05,.05],[0,.045]],{y:.98,...brass,nu:40}); rod([-14.28,1.04,-3.28],[-14.18,1.36,-3.16],.014,{...brass,r2:.022});
    { const x=-14.3,z=-4.5,y=.98; lathe(x,z,[[.10,0],[.098,.012],[.07,.026],[.02,.045],[.012,.07],[.011,.5],[.02,.52],[.014,.535],[0,.55]],{y,...brass,nu:30}); rod([x,y+.47,z-.27],[x,y+.51,z+.27],.007,{...brass}); for(const [q,h] of [[-.27,.10],[.27,.14]]){ lathe(x,z+q,[[0,0],[.04,.003],[.07,.013],[.09,.03],[.09,.03],[.068,.017],[.04,.007],[0,.004]],{y:y+h,...brass,nu:28}); for(let k=0;k<3;k++){const a=k*TAU/3;rod([x+Math.cos(a)*.085,y+h+.03,z+q+Math.sin(a)*.085],[x,y+.47+(q<0?0:.04),z+q],.0022,{...brass,nu:3,lm:[2,3]});} } }
    for(let i=0;i<5;i++) jar(-14.5+rr(-.05,.05),.98,-5.05+i*.17,rr(.10,.17),rr(.04,.055),pick(glaze),{nu:24});
    candle(-14.12,.98,1.42,-3.95); lamp('pharmacy',-14.12,1.42,-3.95,.55,.05,{kind:'taper',main:true}); lamp('pharmacy',-12.7,2.75,-4.05,.85,.075,{kind:'mosque',hang:4.6}); rod([-12.7,3.3,-4.05],[-12.7,4.6,-4.05],.006,{...brass,nu:3,noOcc:true,lm:[2,4]}); for(let k=0;k<3;k++){const a=k*TAU/3;rod([-12.7+Math.cos(a)*.09,2.85,-4.05+Math.sin(a)*.09],[-12.7,3.3,-4.05],.005,{...brass,nu:3,noOcc:true,lm:[2,3]});}
    const herb=[[.30,.34,.16],[.42,.36,.18],[.34,.22,.34],[.52,.30,.22]]; for(let i=0;i<9;i++){ const x=-15.4+i*.56,z=i%2?-6.45:-1.75; rod([x,4.5,z],[x,3.95,z],.004,{...plain([.5,.4,.3]),nu:3,lm:[2,2]}); const c=pick(herb); leafBall(x,3.72,z,.11,.26,.11,52,.10,[c],{w:.28}); }
    for(let i=0;i<3;i++){ const z=-1.45-i*.02,x=-11.9+i*.58; pillow(x,0,z,.46,.52,.44,rr(-.3,.3),{tint:[.92,.76,.52]}); pillow(x,.44,z,.32,.11,.30,0,{...plain(pick([[.62,.34,.10],[.36,.40,.18],[.46,.12,.12]])),d:.8}); blockC(0,x,z,.27); }
  });

  // ---- library: books lying flat in their niches, one of them open
  inRoom('lib',1.05,()=>{ const x0=-16.3,z0=.5,z1=7.6; const hide=[[.36,.14,.08],[.22,.12,.07],[.12,.17,.14],[.30,.20,.10],[.16,.10,.10],[.44,.26,.12]];
    for(const [zw,f] of [[z0,1],[z1,-1]]){ for(let k=0;k<5;k++) box(x0+.6,.42+k*.52,Math.min(zw,zw+f*.36),-10.75,.46+k*.52,Math.max(zw,zw+f*.36),{...wood,skip:f>0?'n':'s'}); for(let i=0;i<=8;i++){ const x=lerp(x0+.6,-10.79,i/8); box(x,0,Math.min(zw,zw+f*.36),x+.04,2.54,Math.max(zw,zw+f*.36),{...wood,skip:'b'+(f>0?'n':'s')}); }
      for(let k=0;k<4;k++) for(let i=0;i<8;i++){ const x=lerp(x0+.6,-10.79,(i+.5)/8)+.02; let y=.46+k*.52; const n=2+Math.floor(R()*4); for(let q=0;q<n;q++){ const h=rr(.045,.095); if(y+h>.46+k*.52+.44) break; tbox(x+rr(-.05,.05),y+h/2,zw+f*rr(.17,.20),rr(.24,.33),h,rr(.20,.26),rr(-.12,.12),{...plain(pick(hide)),skip:'b',d:.7}); y+=h; } } }
    blockR(0,x0,z0,-10.6,z0+.46); blockR(0,x0,z1-.46,-10.6,z1);
    rug(-13.9,4.05,2.0,3.0,1.5708,0); tbox(-14.5,.30,4.05,.62,.05,1.25,0,{...wood,tint:[1.4,1.2,1]}); for(const q of [-.5,.5]) tbox(-14.5,.14,4.05+q,.5,.28,.05,0,{mat:A.DOOR});
    blockR(0,-14.9,3.35,-14.1,4.75); pillow(-15.35,.012,4.05,.5,.2,.62,0,{tint:[.10,.20,.36]});
    book(S,[-14.48,.335,4.0],0); lathe(-14.42,4.47,[[.035,0],[.045,.01],[.045,.05],[.03,.06],[.03,.06],[.015,.06],[.012,.03],[0,.03]],{y:.325,...brass,nu:12}); rod([-14.40,.335,4.56],[-14.62,.34,4.62],.004,{...plain([.6,.45,.2]),nu:5,lm:[2,4]});
    candle(-14.55,.325,.93,3.5); lamp('library',-14.55,.93,3.5,.62,.05,{kind:'taper',main:true}); lamp('library',-12.4,2.75,4.05,.7,.075,{kind:'mosque',hang:4.6}); rod([-12.4,3.3,4.05],[-12.4,4.6,4.05],.006,{...brass,nu:3,noOcc:true,lm:[2,4]}); for(let k=0;k<3;k++){const a=k*TAU/3;rod([-12.4+Math.cos(a)*.09,2.85,4.05+Math.sin(a)*.09],[-12.4,3.3,4.05],.005,{...brass,nu:3,noOcc:true,lm:[2,3]});}
    // a star globe
    { const x=-11.35,z=6.55; lathe(x,z,[[.20,0],[.21,.02],[.05,.06],[.035,.5],[.05,.62],[.05,.62],[0,.62]],{...brass,nu:28}); lathe(x,z,Array.from({length:19},(_,i)=>{const a=-PI/2+PI*i/18;return [Math.max(0,Math.cos(a)*.21),Math.sin(a)*.21];}),{y:.90,...brass,nu:40}); patch(40,4,(u,v)=>{const a=u*TAU,b=v*TAU;return [x+Math.cos(a)*(.245+Math.cos(b)*.012),.90+Math.sin(b)*.012,z+Math.sin(a)*(.245+Math.cos(b)*.012)];},{wrap:true,...brass,from:[x,.9,z]}); blockC(0,x,z,.3); }
    for(let i=0;i<3;i++) tbox(-13.2+i*.02,.035+i*.07,5.35,.32,.07,.25,rr(-.3,.3),{...plain(hide[i]),skip:'b'});
  });

  // ---- quiet hall: a place to lie down in each alcove
  inRoom('octa',1.0,()=>{ const {x:cx,z:cz,ap}=OCT; for(let k=0;k<8;k++){ if(k===4) continue; const g=k*PI/4,c=Math.cos(g),s=Math.sin(g),P=(d,t)=>[cx+c*d-s*t,cz+s*d+c*t], a=-g; const [bx,bz]=P(ap+1.12,0); if(k!==1){ const o={mat:A.CLOTH,d:1.1}; tbox(bx,.42,bz,.86,.20,2.2,a,{...wood,skip:'b'}); pillow(bx,.50,bz,.84,.17,2.14,a,{tint:[1.35,1.3,1.18]}); const q=P(ap+1.12,-.5+(k%2)*.0); pillow(P(ap+1.12,.36)[0],.60,P(ap+1.12,.36)[1],.88,.13,1.3,a,{tint:pick([[.18,.34,.42],[.50,.16,.12],[.30,.40,.22],[.62,.48,.26]])}); pillow(P(ap+1.12,-.82)[0],.64,P(ap+1.12,-.82)[1],.46,.15,.38,a,{tint:[1.4,1.36,1.26]}); }
      else { const q=P(ap+.75,0); pillow(q[0],.31,q[1],1.0,.16,1.9,a,{tint:[.50,.16,.12]}); for(const t of [-.6,.6]){ const b=P(ap+1.45,t); pillow(b[0],.46,b[1],.18,.42,.62,a,{tint:t<0?[.18,.34,.42]:[.62,.48,.26]}); } }
      const j=P(ap+.32,1.05); jar(j[0],.3,j[1],.26,.085,pick([[.45,.24,.13],[.20,.40,.42]])); }
  });

  // ---- roof: linen drying in the night air, and somewhere to sit while the dark lasts
  inRoom('roof',1.2,()=>{ const y=RY;
    const line=(x0,z0,x1,z1,seed)=>{ const L=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/L,uz=(z1-z0)/L; for(const e of [0,1]){ const x=e?x1:x0,z=e?z1:z0; rod([x,y,z],[x,y+2.3,z],.035,{...wood,nu:6}); blockC(1,x,z,.12); } const sag=t=>y+2.22-.12*4*t*(1-t); patch(16,2,(u,v)=>{const a=v*TAU;return [lerp(x0,x1,u)+uz*Math.sin(a)*.006,sag(u)+Math.cos(a)*.006,lerp(z0,z1,u)-ux*Math.sin(a)*.006];},{...plain([.6,.5,.35]),two:true,d:.4}); return {L,ux,uz,sag}; };
    for(let l=0;l<2;l++){ const x0=9.6,x1=15.4,z=9.8+l*2.4,q=line(x0,z,x1,z); let x=x0+.35; while(x<x1-1.2){ const w=rr(1.0,1.7),h=rr(1.15,1.6),ph=R()*9,xx=x; patch(20,8,(u,v)=>{const X=xx+u*w;return [X,q.sag((X-x0)/q.L)-v*h,z+(.03+.10*v)*Math.sin(u*w*7+ph)+.05*v*Math.sin(u*3+ph*2)+.10*v*v,u*w,v*h];},{mat:A.CLOTH,two:true,face:[0,0,1],d:.7,tint:pick([[1.4,1.36,1.28],[1.35,1.3,1.2],[1.25,1.24,1.22]])}); blockR(1,x,z-.12,x+w,z+.12); x+=w+rr(.12,.5); } }
    // one long line of sheets, square to the sunrise: the last thing in the building that light falls on
    { const c=[13.2,-11.2],n=[.9272,.3746],u=[-n[1],n[0]],hl=3.15,P=t=>[c[0]+u[0]*t,c[1]+u[1]*t],a=P(-hl),b=P(hl),q=line(a[0],a[1],b[0],b[1]); const W=[[-3.0,-1.52],[-1.50,.10],[.12,1.60],[1.62,3.0]]; W.forEach(([t0,t1],i)=>{ const ph=i*2.1,h=1.86-.03*i; patch(26,10,(k,v)=>{const t=lerp(t0,t1,k),e=(.012+.040*v)*Math.sin(t*6.1+ph)+.022*v*Math.sin(t*2.3+ph*2)+.05*v*v-.02,p=P(t);return [p[0]+n[0]*e,q.sag((t+hl)/q.L)-v*h,p[1]+n[1]*e,t,v*h];},{mat:A.CLOTH,two:true,scr:7,face:[n[0],0,n[1]],d:1.25,tint:[1.42,1.38,1.28]}); }); for(let t=-hl;t<=hl;t+=.16){ const p=P(t); blockC(1,p[0],p[1],.13); }
      const o=P(-3.05); S.walls.dawn={o:[o[0],y+.22,o[1]],u:[u[0],0,u[1]],v:[0,1,0],w:6.1,h:2.05,n:[n[0],0,n[1]],c:[c[0],y+1.2,c[1]]}; }
    rug(18.1,-12.9,1.6,2.5,1.45,y); pillow(17.0,y+.012,-13.7,.8,.2,.5,.1,{tint:[.62,.10,.07]}); pillow(18.2,y+.012,-13.85,.8,.2,.5,-.05,{tint:[.10,.20,.36]}); jar(16.2,y,-13.6,.62,.2,[.50,.27,.15],{nu:18}); });
}
// ---- an oud: round back, flat face, short neck, peg box bent back. c is the middle of the body, yaw turns it, lean tips it up
function oud(S,c,yaw,lean){ const cy=Math.cos(yaw),sy=Math.sin(yaw),cl=Math.cos(lean),sl=Math.sin(lean); // local: x along the strings (+ to the neck), y across, z out of the face
  const T=(x,y,z)=>{ const Y=y, X1=x*cl, H=x*sl; const fx=-z*sl, fh=z*cl; const a=X1+fx, h=H+fh; return [c[0]+Y*cy+a*sy,c[1]+h,c[2]-Y*sy+a*cy]; };
  const L=.48, w=t=>.183*Math.pow(Math.sin(PI*Math.pow(t,.62)),.78)*(1-.10*t), wd={mat:MAT.WOOD,d:1.6};
  S.patch(20,16,(u,v)=>{const t=clamp(v,.001,.999),r=w(t),a=PI*u;return [...T((t-.42)*L,Math.cos(a)*r,-Math.sin(a)*r*.92),u*.5,t*.5];},{...wd,tint:[1.9,1.45,1.0],from:T(0,0,0)});
  S.patch(14,16,(u,v)=>{const t=clamp(v,.001,.999),r=w(t);return [...T((t-.42)*L,(u*2-1)*r,.001),u*.36,t*.48];},{...wd,mat:MAT.PLAIN,tint:[.86,.62,.34],face:T(0,0,1).map((v,i)=>v-c[i])});
  const disc=(x,r,t)=>S.patch(18,2,(u,v)=>{const a=u*TAU;return T(x+Math.cos(a)*r*v,Math.sin(a)*r*v,.004);},{mat:MAT.PLAIN,tint:t,wrap:true,face:T(0,0,1).map((v,i)=>v-c[i]),lm:[4,4]}); disc(.02,.052,[.10,.06,.04]); disc(.02,.030,[.5,.34,.16]);
  const neck=(x0,x1,w0,w1,z0,z1,o)=>{ S.quad(T(x0,-w0,z0),T(x0,w0,z0),T(x1,-w1,z1),T(x1,w1,z1),{...o,face:T(0,0,1).map((v,i)=>v-c[i])}); S.quad(T(x0,-w0,z0-.03),T(x0,w0,z0-.03),T(x1,-w1,z1-.024),T(x1,w1,z1-.024),{...o,face:T(0,0,-1).map((v,i)=>v-c[i])}); for(const s of [-1,1]) S.quad(T(x0,s*w0,z0),T(x0,s*w0,z0-.03),T(x1,s*w1,z1),T(x1,s*w1,z1-.024),{...o,face:T(0,s,0).map((v,i)=>v-c[i])}); };
  neck(.26,.48,.028,.022,.004,.004,{...wd,tint:[.6,.5,.45]}); neck(.48,.62,.022,.013,.002,-.13,{...wd,tint:[1.3,1.0,.8]});
  for(let i=0;i<5;i++){ const y=(i-2)*.0085; S.rod(T(-.14,y*1.6,.010),T(.48,y,.010),.0009,{mat:MAT.BRASS,nu:3,lm:[2,3],noOcc:true}); S.rod(T(.50+i*.022,-.035,-.02-i*.02),T(.50+i*.022,.035,-.02-i*.02),.0035,{mat:MAT.WOOD,nu:4,lm:[2,2]}); }
  S.rod(T(-.14,-.045,.006),T(-.14,.045,.006),.006,{mat:MAT.WOOD,nu:4,lm:[2,3]}); }
// ---- an open book
function book(S,c,yaw){ for(const s of [-1,1]){ S.patch(10,2,(u,v)=>{const x=(v-.5)*.24,z=s*(.004+u*.165),h=.012+.030*Math.sin(Math.pow(u,.55)*PI*.93);return [c[0]+x,c[1]+h,c[2]+z,u*.17,v*.24];},{mat:MAT.PLAIN,tint:[1.02,.93,.75],face:[0,1,0],d:2.2}); S.quad([c[0]-.125,c[1]+.004,c[2]],[c[0]+.125,c[1]+.004,c[2]],[c[0]-.125,c[1]+.004,c[2]+s*.18],[c[0]+.125,c[1]+.004,c[2]+s*.18],{mat:MAT.PLAIN,tint:[.36,.14,.08],face:[0,1,0]});
    for(let l=0;l<11;l++) S.patch(4,1,(u,v)=>{const q=.10+u*.78,x=-.098+l*.0195+v*.0045,h=.0135+.030*Math.sin(Math.pow(q,.55)*PI*.93);return [c[0]+x,c[1]+h,c[2]+s*(.004+q*.165)];},{mat:MAT.PLAIN,tint:l===0?[.5,.12,.08]:[.13,.09,.07],face:[0,1,0],lm:[3,2]}); } }
