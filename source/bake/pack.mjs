// Turns the baker's raw numbers into a handful of compact pictures.  node pack.mjs <dir> <outdir> [crf]
import fs from 'node:fs'; import path from 'node:path'; import {execFile} from 'node:child_process'; import {promisify} from 'node:util'; const run=promisify(execFile);
const [,,dir,out,crf='22']=process.argv; fs.mkdirSync(out,{recursive:true});
const M=JSON.parse(fs.readFileSync(path.join(dir,'meta.json'))), {S,rects,texels,probes,groups}=M, nsol=3+groups;
const f32=f=>{const b=fs.readFileSync(path.join(dir,f));return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
const L=f32('light.bin'), bad=f32('bad.bin');
// a scrap of low sun finds its way through three doorways to the back wall of the medicine room, where it looks like a mistake: leave it out
const P=f32('texels.bin'), stray=q=>{ const x=P[q*8],y=P[q*8+1],z=P[q*8+2]; return x<-10.95&&x>-16.36&&y<4.6&&z<0&&z>-7.4; };
const MAX=[1.4,1.6,1.6,5,5,5,5], G=2.6, NL=7;
const img=Array.from({length:NL},()=>new Float32Array(S*S*3)), slots=new Uint8Array(rects.length*4).fill(255);
let k=0, nbad=0;
rects.forEach(([x,y,w,h],pi)=>{
  const n=w*h, e=new Float64Array(groups), ok=new Uint8Array(n); let any=false;
  for(let i=0;i<n;i++){ ok[i]=bad[k+i]<.28?1:0; if(ok[i]) any=true; else nbad++; for(let g=0;g<groups;g++){ const o=((k+i)*nsol+3+g)*4; e[g]+=(L[o]+L[o+1]+L[o+2])*(ok[i]?1:.05); } }
  const ord=[...e.keys()].sort((a,b)=>e[b]-e[a]).filter(g=>e[g]/n>2e-5).slice(0,4); ord.forEach((g,i)=>slots[pi*4+i]=g);
  const src=[0,1,2,...ord.map(g=>3+g)];
  const tmp=src.map(sv=>{ const a=new Float32Array(n*3); for(let i=0;i<n;i++){ if(sv===2&&stray(k+i)) continue; const o=((k+i)*nsol+sv)*4; a[i*3]=L[o];a[i*3+1]=L[o+1];a[i*3+2]=L[o+2]; } return a; });
  // fill samples that sit inside other stone from their neighbours
  if(any){ let left=true,it=0; const good=ok; while(left&&it++<400){ left=false; const add=[]; for(let j=0;j<h;j++)for(let i=0;i<w;i++){ const q=j*w+i; if(good[q]) continue; let c=0; const s=tmp.map(()=>[0,0,0]); for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const a=i+dx,b=j+dy; if(a<0||b<0||a>=w||b>=h) continue; const r=b*w+a; if(!good[r]) continue; c++; tmp.forEach((t,ti)=>{for(let z=0;z<3;z++)s[ti][z]+=t[r*3+z];}); } if(c) add.push([q,c,s]); else left=true; } for(const [q,c,s] of add){ good[q]=1; tmp.forEach((t,ti)=>{for(let z=0;z<3;z++)t[q*3+z]=s[ti][z]/c;}); } if(!add.length) break; } }
  tmp.forEach((t,ti)=>{ const I=img[ti]; for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++){ const q=(Math.min(h-1,Math.max(0,j))*w+Math.min(w-1,Math.max(0,i)))*3, r=((y+j)*S+x+i)*3; I[r]=t[q];I[r+1]=t[q+1];I[r+2]=t[q+2]; } });
  k+=n; });
const enc=(v,m)=>Math.max(0,Math.min(255,Math.round(255*Math.pow(Math.max(0,v)/m,1/G))));
async function avif(buf,w,h,name,q){ const raw=path.join(dir,name+'.rgb'); fs.writeFileSync(raw,buf); const f=path.join(out,name);
  await run('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-color_range','pc','-s',`${w}x${h}`,'-i',raw,'-vf','scale=out_color_matrix=bt709:out_range=pc:sws_flags=accurate_rnd+full_chroma_int','-c:v','libsvtav1','-crf',String(q),'-preset','4','-pix_fmt','yuv420p10le','-color_range','pc','-colorspace','bt709','-color_primaries','bt709','-color_trc','iec61966-2-1','-frames:v','1','-f','avif',f]); fs.rmSync(raw); return fs.statSync(f).size; }
const jobs=[]; for(let l=0;l<NL;l++){ const b=Buffer.alloc(S*S*3); const I=img[l]; for(let i=0;i<b.length;i++) b[i]=enc(I[i],MAX[l]); jobs.push(avif(b,S,S,`light${l}.avif`,crf)); }
// air samples: one strip per light source
const gr=M.grid, pw=gr.nx*gr.ny, ph=gr.nz*nsol, pb=Buffer.alloc((pw+(pw&1))*(ph+(ph&1))*3), PW=pw+(pw&1); const PM=[1.4,1.6,1.6,...Array(groups).fill(2.5)]; 
for(let q=0;q<probes;q++){ const x=q%gr.nx, z=Math.floor(q/gr.nx)%gr.nz, y=Math.floor(q/gr.nx/gr.nz), inside=bad[texels+q]>.35; for(let s=0;s<nsol;s++){ const o=((texels+q)*nsol+s)*4, r=((s*gr.nz+z)*PW+y*gr.nx+x)*3; for(let c=0;c<3;c++) pb[r+c]=inside?0:enc(L[o+c],PM[s]); } }
jobs.push(avif(pb,PW,ph+(ph&1),'air.avif',14)); const sizes=await Promise.all(jobs), total=sizes.reduce((a,b)=>a+b,0); console.log('KB:',sizes.map(x=>(x/1024).toFixed(0)).join(' '));
const rb=new Uint16Array(rects.length*4); rects.forEach((r,i)=>rb.set(r,i*4));
fs.writeFileSync(path.join(out,'light.json'),JSON.stringify({S,max:MAX,gamma:G,airMax:PM,grid:gr,air:[PW,ph+(ph&1)],n:rects.length,rects:Buffer.from(rb.buffer).toString('base64'),slots:Buffer.from(slots.buffer).toString('base64')}));
console.log('hidden samples',nbad,'total',(total/1048576).toFixed(2)+' MB');
