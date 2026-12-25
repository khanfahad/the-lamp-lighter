// engine.js — turns the geometry, the baked light and a camera into a frame
import {buildWorld,POOL} from './geo.js';
import {makeGL,M4} from './gl.js';
import {makeTextures,REP} from './tex.js';
import * as SH from './shaders.js';

const b64=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;};
const pic=(s,t)=>createImageBitmap(new Blob([b64(s)],{type:t}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
export const DATA={b64,pic};

export async function makeEngine(canvas,data,opt={},step=()=>{}){
  const G=makeGL(canvas); if(!G) return null; const {gl}=G;
  const small=opt.small, TS=small?512:1024;
  const P={ world:G.program(SH.WORLD_VS,SH.WORLD_FS), atm:G.program(G.VS_FULL,SH.ATM_FS), sky:G.program('out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,1.,1.);}',SH.SKY_FS), star:G.program(SH.STAR_VS,SH.STAR_FS),
    wave:G.program(G.VS_FULL,SH.WAVE_FS), water:G.program(SH.WATER_VS,SH.WATER_FS), haze:G.program(G.VS_FULL,SH.HAZE_FS), down:G.program(G.VS_FULL,SH.DOWN_FS), up:G.program(G.VS_FULL,SH.UP_FS), blur:G.program(G.VS_FULL,SH.BLUR_FS), expo:G.program(G.VS_FULL,SH.EXPO_FS), final:G.program(G.VS_FULL,SH.FINAL_FS) };
  await step('Raising the walls');
  const W=buildWorld(), L=data.light, S=L.S, rb=b64(L.rects), rects=new Uint16Array(rb.buffer), slots=b64(L.slots);
  if(W.patches.length!==L.n) console.error('geometry and baked light disagree',W.patches.length,L.n);
  // ---- one big mesh
  let nv=0,ni=0; for(const p of W.patches){ nv+=(p.nu+1)*(p.nv+1); ni+=p.nu*p.nv*6; }
  const vP=new Float32Array(nv*3),vN=new Int8Array(nv*4),vU=new Float32Array(nv*2),vL=new Uint16Array(nv*2),vM=new Uint8Array(nv*4),vT=new Uint8Array(nv*4),vS=new Uint8Array(nv*4),idx=new Uint32Array(ni);
  let v=0,k=0; const ranges=[]; const order=W.patches.map((_,i)=>i).sort((a,b)=>(W.patches[a].two?1:0)-(W.patches[b].two?1:0)); let oneSided=0;
  for(const pi of order){ const p=W.patches[pi], n=(p.nu+1)*(p.nv+1), [x,y,w,h]=[rects[pi*4],rects[pi*4+1],rects[pi*4+2],rects[pi*4+3]], R=REP[p.mat], base=v;
    vP.set(p.P,v*3); for(let j=0;j<=p.nv;j++)for(let i=0;i<=p.nu;i++){ const q=v-base; vN[v*4]=p.N[q*3]*127;vN[v*4+1]=p.N[q*3+1]*127;vN[v*4+2]=p.N[q*3+2]*127; vU[v*2]=p.T[q*2]/R[0];vU[v*2+1]=p.T[q*2+1]/R[1]; vL[v*2]=(x+.5+(w-1)*i/p.nu)/S*65535;vL[v*2+1]=(y+.5+(h-1)*j/p.nv)/S*65535;
      vM[v*4]=p.mat;vM[v*4+1]=p.scr;vM[v*4+2]=(p.two?1:0)|(p.hole<<1)|(p.leaf?8:0)|(p.dyn<<4); for(let c=0;c<3;c++) vT[v*4+c]=Math.min(255,p.tint[c]*127.5); for(let c=0;c<4;c++) vS[v*4+c]=slots[pi*4+c]; v++; }
    const w1=p.nu+1; for(let j=0;j<p.nv;j++)for(let i=0;i<p.nu;i++){ const a=base+j*w1+i,b=a+1,c=a+w1,d=c+1; const f=p.flip?[a,d,b,a,c,d]:[a,b,d,a,d,c]; for(const q of f) idx[k++]=q; }
    if(!p.two) oneSided=k; }
  const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const attr=(loc,arr,n,type,norm,int)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);int?gl.vertexAttribIPointer(loc,n,type,0,0):gl.vertexAttribPointer(loc,n,type,norm,0,0);};
  attr(0,vP,3,gl.FLOAT);attr(1,vN,4,gl.BYTE,true);attr(2,vU,2,gl.FLOAT);attr(3,vL,2,gl.UNSIGNED_SHORT,true);attr(4,vM,4,gl.UNSIGNED_BYTE,false,true);attr(5,vT,4,gl.UNSIGNED_BYTE,true);attr(6,vS,4,gl.UNSIGNED_BYTE,false,true);
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW); gl.bindVertexArray(null);
  await step('Letting in the light');
  const lmT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,lmT); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGBA8,S,S,7); for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY,a,b);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const ims=await Promise.all(data.img.map(s=>pic(s,'image/avif'))); ims.forEach((im,i)=>{ gl.bindTexture(gl.TEXTURE_2D_ARRAY,lmT); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,S,S,1,gl.RGBA,gl.UNSIGNED_BYTE,im); im.close(); });
  // ---- light in the air
  const gr=L.grid, np=gr.nx*gr.ny*gr.nz, nsol=13, air=new Float32Array(np*3*nsol); { const im=await pic(data.air,'image/avif'), c=document.createElement('canvas'); c.width=L.air[0];c.height=L.air[1]; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); const d=x.getImageData(0,0,c.width,c.height).data; const lut=L.airMax.map(m=>Float32Array.from({length:256},(_,i)=>Math.pow(Math.max(0,i-1)/254,L.gamma)*m));
    for(let s=0;s<nsol;s++)for(let q=0;q<np;q++){ const px=q%gr.nx,pz=Math.floor(q/gr.nx)%gr.nz,py=Math.floor(q/gr.nx/gr.nz),r=((s*gr.nz+pz)*c.width+py*gr.nx+px)*4; for(let ch=0;ch<3;ch++) air[(s*np+q)*3+ch]=lut[s][d[r+ch]]; } }
  const airNow=new Float32Array(np*3), airT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,airT); gl.texStorage3D(gl.TEXTURE_3D,1,gl.R11F_G11F_B10F,gr.nx,gr.nz,gr.ny); for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D,a,gl.LINEAR); for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D,a,gl.CLAMP_TO_EDGE);
  const airAt=(x,y,z)=>{ const fx=Math.min(gr.nx-1.001,Math.max(0,(x-gr.x0)/gr.dx)),fy=Math.min(gr.ny-1.001,Math.max(0,(y-gr.y0)/gr.dy)),fz=Math.min(gr.nz-1.001,Math.max(0,(z-gr.z0)/gr.dz)),i=fx|0,j=fy|0,k=fz|0,o=[0,0,0]; for(let c=0;c<8;c++){ const a=c&1,b=c>>1&1,d=c>>2,w=(a?fx-i:1-fx+i)*(b?fy-j:1-fy+j)*(d?fz-k:1-fz+k),q=(((j+b)*gr.nz+k+d)*gr.nx+i+a)*3; for(let h=0;h<3;h++) o[h]+=airNow[q+h]*w; } return o; };
  const A0=[gr.x0-gr.dx/2,gr.y0-gr.dy/2,gr.z0-gr.dz/2],A1=[gr.nx*gr.dx,gr.ny*gr.dy,gr.nz*gr.dz];
  await step('Cutting stone, glazing tiles');
  const mats=makeTextures(G,TS);
  // ---- soft noise used for stains
  const NZ=256,nd=new Uint8Array(NZ*NZ*4); { const hsh=(x,y,s)=>{let h=(x*374761393+y*668265263+s*1442695041)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}; for(let c=0;c<4;c++)for(let y=0;y<NZ;y++)for(let x=0;x<NZ;x++){ let s=0,a=.5,f=8; for(let o=0;o<5;o++){ const X=x*f/NZ,Y=y*f/NZ,i=Math.floor(X),j=Math.floor(Y);let u=X-i,w=Y-j;u=u*u*(3-2*u);w=w*w*(3-2*w);const h=(a,b)=>hsh(((a%f)+f)%f,((b%f)+f)%f,c*7+o);s+=a*((h(i,j)*(1-u)+h(i+1,j)*u)*(1-w)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*w);a*=.5;f*=2; } nd[(y*NZ+x)*4+c]=s*255/.97; } }
  const noise=G.tex2d(NZ,NZ,{f:gl.RGBA8,type:gl.UNSIGNED_BYTE,min:gl.LINEAR_MIPMAP_LINEAR,wrap:gl.REPEAT,data:nd,levels:9}); gl.generateMipmap(gl.TEXTURE_2D);
  // ---- moving shadows
  const SHS=512, shade=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,shade); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.R8,SHS,SHS,8); for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY,a,b); gl.texSubImage3D; 
  // ---- pool, sky, exposure
  const WS=[192,288]; let wa=G.fbo(G.tex2d(WS[0],WS[1])),wb=G.fbo(G.tex2d(WS[0],WS[1])); const atm=G.fbo(G.tex2d(192,108,{wrap:gl.CLAMP_TO_EDGE})); gl.bindTexture(gl.TEXTURE_2D,atm.color); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  let xa=G.fbo(G.tex2d(1,1)),xb=G.fbo(G.tex2d(1,1)); for(const f of [wa,wb,xa,xb]){ G.bind(f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); }
  // ---- stars
  const sv=gl.createVertexArray(); let nStar=0; { const a=data.stars||[]; const pos=[],col=[]; let s=7; const rn=()=>{s=(s*16807)%2147483647;return s/2147483647;}; const bv=b=>{const t=4600*(1/(.92*b+1.7)+1/(.92*b+.62))/1000; const r=t<6.6?1:Math.max(.55,1.29*Math.pow(t*10-60,-.1332)*1.0), g=t<6.6?Math.min(1,.39*Math.log(t*10)-.63):Math.min(1,1.13*Math.pow(t*10-60,-.0755)), bl=t>6.6?1:t<2?0:Math.max(0,.543*Math.log(t*10-10)-1.196); return [r,g,bl]; };
    for(const q of a){ const ra=q.ra*Math.PI/180,de=q.de*Math.PI/180; pos.push(Math.cos(de)*Math.cos(ra),Math.cos(de)*Math.sin(ra),Math.sin(de),q.m); col.push(...bv(q.bv??.4),rn()); }
    const gp=[-.8676661,-.1980764,.4559838]; let made=0; while(made<(small?3000:8000)){ const z=rn()*2-1,f=rn()*6.2832,r=Math.sqrt(1-z*z),d=[r*Math.cos(f),r*Math.sin(f),z],b=Math.abs(d[0]*gp[0]+d[1]*gp[1]+d[2]*gp[2]); const mw=Math.exp(-b*b*34); if(rn()>.17+.83*mw) continue; made++; pos.push(...d,3.4+(2.9+1.1*mw)*Math.pow(rn(),.36)); col.push(...bv(-.1+rn()*1.4),rn()); }
    nStar=pos.length/4; gl.bindVertexArray(sv); for(const [l,d] of [[0,pos],[1,col]]){ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,4,gl.FLOAT,false,0,0); } gl.bindVertexArray(null); }
  // ---- lamp tables, sorted by group
  const lampA=new Float32Array(160), rng=new Int32Array(20), sorted=W.lamps.map((l,i)=>({...l,i})).sort((a,b)=>a.g-b.g); sorted.forEach((l,i)=>{ lampA.set([...l.p,l.I],i*4); if(!rng[l.g*2+1]) rng[l.g*2]=i; rng[l.g*2+1]++; });
  // ---- screens
  const scrO=new Float32Array(32),scrU=new Float32Array(32); const SCR=['gate','music','whispers','pharmacy','library','quiet','dawn']; SCR.forEach((n,i)=>{ const w=W.walls[n]; if(!w) return; scrO.set([...w.o,0],i*4); scrU.set([w.u[0],w.u[2],w.w,w.h],i*4); });

  const E={G,gl,W,P,SCR,SHS,shade,lampOrder:sorted,scrA:new Float32Array(8),extra:[],drops:new Float32Array(24)};
  // ---- render targets
  let R=null; const lvls=6;
  E.resize=(w,h)=>{ w=Math.max(16,w|0);h=Math.max(16,h|0); if(R&&R.w===w&&R.h===h) return; if(R) R.free(); const T=[],F=[],B=[]; const t2=(...a)=>{const t=G.tex2d(...a);T.push(t);return t;}, fb=(...a)=>{const f=G.fbo(...a);F.push(f);return f;};
    const ms=gl.createFramebuffer(),rc=gl.createRenderbuffer(),rd=gl.createRenderbuffer(); const smp=opt.msaa??4; gl.bindFramebuffer(gl.FRAMEBUFFER,ms); gl.bindRenderbuffer(gl.RENDERBUFFER,rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smp,gl.RGBA16F,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rc); gl.bindRenderbuffer(gl.RENDERBUFFER,rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smp,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rd);
    const dt=t2(w,h,{f:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST}), col=fb(t2(w,h),dt); const rw=Math.max(8,w>>1),rh=Math.max(8,h>>1), rl=Math.floor(Math.log2(Math.max(rw,rh)))+1; const rt=t2(rw,rh,{levels:Math.min(8,rl),min:gl.LINEAR_MIPMAP_LINEAR}), rdt=t2(rw,rh,{f:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST}), refl=fb(rt,rdt); const hw=Math.max(8,w>>2),hh=Math.max(8,h>>2),hz=fb(t2(hw,hh)),hz2=fb(t2(hw,hh)); let bw=w>>1,bh=h>>1; for(let i=0;i<lvls;i++){ bw=Math.max(2,bw);bh=Math.max(2,bh); B.push(fb(t2(bw,bh))); bw>>=1;bh>>=1; }
    R={w,h,ms,col,refl,hz,hz2,B,rl:Math.min(8,rl),free(){for(const t of T)gl.deleteTexture(t);for(const f of F)gl.deleteFramebuffer(f);gl.deleteFramebuffer(ms);gl.deleteRenderbuffer(rc);gl.deleteRenderbuffer(rd);}}; };
  E.airAt=airAt; E.size=()=>R&&[R.w,R.h]; E.atmTex=()=>atm.color;

  function light(p){ return {uSkyC:E.s.sky,uMoonC:E.s.moon,uSunC:E.s.sun,uMoonD:E.s.moonD,uSunD:E.s.sunD,uGrp:E.s.grp,uLamp:lampA,uRng:rng,uFl:E.s.fl,uFlC:E.s.flC,uT:E.s.t}; }
  function drawWorld(vp,eye,pass,w,h){ const p=G.use(P.world); G.set(p,{...light(),uVP:vp,uEye:eye,uPass:pass,uRes:[R.w,R.h],uMax:L.max,uReflOn:pass?0:1,uWet:E.s.wet??1,uCaus:E.s.caus??1,uDoor:E.s.door??0,uScrO:scrO,uScrU:scrU,uScrA:E.scrA});
    G.tex(p,'uAlb',0,mats.alb,gl.TEXTURE_2D_ARRAY);G.tex(p,'uNrm',1,mats.nrm,gl.TEXTURE_2D_ARRAY);G.tex(p,'uLM',2,lmT,gl.TEXTURE_2D_ARRAY);G.tex(p,'uShade',3,shade,gl.TEXTURE_2D_ARRAY);G.tex(p,'uRefl',4,pass?noise:R.refl.color);G.tex(p,'uWater',5,wa.color);G.tex(p,'uNoise',6,noise);
    gl.bindVertexArray(vao); gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES,oneSided,gl.UNSIGNED_INT,0); gl.disable(gl.CULL_FACE); if(ni>oneSided) gl.drawElements(gl.TRIANGLES,ni-oneSided,gl.UNSIGNED_INT,oneSided*4); }
  function drawSky(vp,eye){ const p=G.use(P.sky); G.set(p,{uIVP:M4.inv(M4.mul(vp,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,...eye,1]))),uEq:E.s.eq,uMoonD:E.s.moonD,uNight:E.s.night,uMoonI:E.s.moonI,uPhase:E.s.phase,uT:E.s.t,uStar:E.s.star}); G.tex(p,'uAtm',0,atm.color); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); G.full();
    if(E.s.star>.01){ const q=G.use(P.star); G.set(q,{uVP:vp,uEq:E.s.eq,uEye:eye,uT:E.s.t,uPx:R.h/900,uStar:E.s.star}); G.tex(q,'uX',0,xa.color); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.bindVertexArray(sv); gl.drawArrays(gl.POINTS,0,nStar); gl.disable(gl.BLEND); } gl.depthMask(true); }
  let lastSun='',frame=0;
  E.waves=()=>{ for(let i=0;i<2;i++){ G.bind(wb); const p=G.use(P.wave); const d=E.drops.slice(); if(i) for(let q=0;q<6;q++) d[q*4+2]=0; G.set(p,{uE:[1/WS[0],1/WS[1]],uD:d}); G.tex(p,'uS',0,wa.color); G.full(); [wa,wb]=[wb,wa]; } E.drops.fill(0); };
  E.render=(cam,s)=>{ E.s=s; if(!R) return; frame++; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    // air
    if(frame%2===1||s.still){ airNow.fill(0); const add=(i,c)=>{ if(c[0]+c[1]+c[2]<1e-5) return; const o=i*np*3; for(let q=0;q<np*3;q+=3){ airNow[q]+=air[o+q]*c[0]; airNow[q+1]+=air[o+q+1]*c[1]; airNow[q+2]+=air[o+q+2]*c[2]; } }; add(0,s.sky.map(x=>x*.8));add(1,s.moon);add(2,s.sun); for(let g=0;g<10;g++) add(3+g,[s.grp[g*4],s.grp[g*4+1],s.grp[g*4+2]]); gl.bindTexture(gl.TEXTURE_3D,airT); gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,gr.nx,gr.nz,gr.ny,gl.RGB,gl.FLOAT,airNow); }
    const sk=s.sunD.map(x=>x.toFixed(4)).join(); if(sk!==lastSun){ lastSun=sk; G.bind(atm); const p=G.use(P.atm); G.set(p,{uSunD:s.sunD}); G.full(); }
    E.waves();
    const asp=R.w/R.h, Vw=M4.view(cam.p,cam.yaw,cam.pitch,cam.roll||0), Pr=M4.persp(cam.fov,asp,.06,900), vp=M4.mul(Pr,Vw.m); E.vp=vp; E.view=Vw; E.fovInfo=[cam.fov,asp];
    // mirror image for floors and water
    const mir=M4.mul(vp,new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1])), me=[cam.p[0],-cam.p[1],cam.p[2]]; G.bind(R.refl); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW); drawWorld(mir,me,1); for(const x of E.extra) x(mir,me,1); drawSky(mir,me); gl.frontFace(gl.CCW); gl.bindTexture(gl.TEXTURE_2D,R.refl.color); gl.generateMipmap(gl.TEXTURE_2D);
    // the scene
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.ms); gl.viewport(0,0,R.w,R.h); gl.depthFunc(gl.LESS); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); drawWorld(vp,cam.p,0); for(const x of E.extra) x(vp,cam.p,0); drawSky(vp,cam.p);
    { const p=G.use(P.water); G.set(p,{...light(),uVP:vp,uEye:cam.p,uRes:[R.w,R.h]}); G.tex(p,'uWater',0,wa.color);G.tex(p,'uRefl',1,R.refl.color); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(sv); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.disable(gl.BLEND); }
    for(const x of E.extra) x(vp,cam.p,2);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.col); gl.blitFramebuffer(0,0,R.w,R.h,0,0,R.w,R.h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    { const p=G.use(P.haze); G.bind(R.hz); G.set(p,{uIVP:M4.inv(vp),uEye:cam.p,uA0:A0,uA1:A1,uT:s.t,uDen:s.haze??.05,uFl:s.fl,uFlC:s.flC}); G.tex(p,'uDep',0,R.col.depth); G.tex(p,'uAir',1,airT,gl.TEXTURE_3D); G.full(); const b=G.use(P.blur); for(const [f,t,e] of [[R.hz,R.hz2,[1/R.hz.w,0]],[R.hz2,R.hz,[0,1/R.hz.h]],[R.hz,R.hz2,[2/R.hz.w,0]],[R.hz2,R.hz,[0,2/R.hz.h]]]){ G.bind(t); G.set(b,{uE:e}); G.tex(b,'uS',0,f.color); G.full(); } }
    { const p=G.use(P.down); let src=R.col.color,sw=R.w,sh=R.h; R.B.forEach((f,i)=>{ G.bind(f); G.set(p,{uE:[1/sw,1/sh],uFirst:i?0:1}); G.tex(p,'uS',0,src); G.full(); src=f.color; sw=f.w; sh=f.h; }); const u=G.use(P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); for(let i=lvls-1;i>0;i--){ G.bind(R.B[i-1]); G.set(u,{uE:[1/R.B[i].w,1/R.B[i].h],uK:.72}); G.tex(u,'uS',0,R.B[i].color); G.full(); } gl.disable(gl.BLEND); }
    { const p=G.use(P.expo); G.bind(xb); G.set(p,{uK:s.still?1:.035,uLod:0}); G.tex(p,'uS',0,R.col.color); G.tex(p,'uP',1,xa.color); G.full(); [xa,xb]=[xb,xa]; }
    { const p=G.use(P.final); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,canvas.width,canvas.height); G.set(p,{uRes:[canvas.width,canvas.height],uT:s.t%10,uFade:s.fade??1,uFadeC:s.fadeC||[0,0,0],uExp:s.exp??1,uAuto:s.auto??1,uDay:s.day??0,uGrain:s.grain??.012,uBloom:s.bloom??.10}); G.tex(p,'uS',0,R.col.color);G.tex(p,'uB',1,R.B[0].color);G.tex(p,'uH',2,R.hz.color);G.tex(p,'uX',3,xa.color); G.full(); }
    gl.bindVertexArray(null);
  };
  // ---- take a drawing of the shadow figures and lay it, softened, on wall number i
  const inkT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,inkT); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,SHS,SHS); for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,a,b);
  const inkB=G.fbo(G.tex2d(SHS,SHS,{f:gl.RGBA8,type:gl.UNSIGNED_BYTE})), layF=[]; const pInk=G.program(G.VS_FULL,SH.SHADE_FS); P.ink=pInk;
  E.setShadow=(i,cnv,bx,by)=>{ if(!layF[i]){ layF[i]=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,layF[i]); gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,shade,0,i); } gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,inkT); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,SHS,SHS,gl.RGBA,gl.UNSIGNED_BYTE,cnv);
    const p=G.use(pInk); G.bind(inkB); G.set(p,{uE:[bx/SHS,0],uFlip:0}); G.tex(p,'uS',0,inkT); G.full(); gl.bindFramebuffer(gl.FRAMEBUFFER,layF[i]); gl.viewport(0,0,SHS,SHS); G.set(p,{uE:[0,by/SHS],uFlip:1}); G.tex(p,'uS',0,inkB.color); G.full(); };
  // ---- what is under a point of the picture? (x,y from 0 to 1, y up) answers with a place in the building, a frame or two later
  const pickF=G.fbo(G.tex2d(1,1,{f:gl.RGBA32F,type:gl.FLOAT,min:gl.NEAREST,mag:gl.NEAREST})), pPick=G.program(G.VS_FULL,`in vec2 uv;out vec4 o;uniform sampler2D uD;uniform vec2 uAt;uniform mat4 uIVP;void main(){float z=textureLod(uD,uAt,0.).r;vec4 a=uIVP*vec4(vec3(uAt,z)*2.-1.,1.);o=vec4(a.xyz/a.w,z);}`); P.pick=pPick; const pbo=gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER,16,gl.STREAM_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); let pk=null; const pkOut=new Float32Array(4);
  const pkDraw=(x,y)=>{ gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); const p=G.use(pPick); G.bind(pickF); G.set(p,{uAt:[x,y],uIVP:M4.inv(E.vp)}); G.tex(p,'uD',0,R.col.depth); G.full(); };
  E.pickNow=(x,y)=>{ pkDraw(x,y); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,pkOut); return pkOut[3]>=.99999?null:[pkOut[0],pkOut[1],pkOut[2]]; };
  E.pickAsk=(x,y,cb)=>{ if(pk) return false; pkDraw(x,y); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); pk={s:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),cb}; gl.flush(); return true; };
  E.pickPoll=()=>{ if(!pk) return; const r=gl.clientWaitSync(pk.s,0,0); if(r===gl.TIMEOUT_EXPIRED) return; gl.deleteSync(pk.s); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pkOut); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); const c=pk.cb; pk=null; c(pkOut[3]>=.99999?null:[pkOut[0],pkOut[1],pkOut[2]]); };
  E.exposure=()=>{ const b=new Float32Array(4); G.bind(xa); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,b); return b[0]; };
  await step('Filling the lamps'); for(const k in P) P[k].ready();
  return E;
}
