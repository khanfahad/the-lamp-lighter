// Writes the building out as plain binary files for the light baker.  node export.mjs <outdir> [atlasSize]
import fs from 'node:fs'; import path from 'node:path';
import {buildWorld,AVG,GROUPS} from '../src/geo.js'; import {packAtlas,sampler} from './atlas.mjs';
const out=process.argv[2], S=+(process.argv[3]||2048); fs.mkdirSync(out,{recursive:true});
const W=buildWorld(), {rects,density}=packAtlas(W.patches,S);
// triangles that block light
const tri=[],att=[];
for(const p of W.patches){ if(p.noOcc) continue; const w=p.nu+1, al=AVG[p.mat].map((c,i)=>Math.min(.85,c*p.tint[i]));
  for(let j=0;j<p.nv;j++)for(let i=0;i<p.nu;i++){ const a=j*w+i,b=a+1,c=a+w,d=c+1; for(const t of [[a,b,d],[a,d,c]]){ const q=p.flip?[t[0],t[2],t[1]]:t; const v=q.map(k=>[p.P[k*3],p.P[k*3+1],p.P[k*3+2]]);
    const e=[v[1].map((x,k)=>x-v[0][k]),v[2].map((x,k)=>x-v[0][k])], n=[e[0][1]*e[1][2]-e[0][2]*e[1][1],e[0][2]*e[1][0]-e[0][0]*e[1][2],e[0][0]*e[1][1]-e[0][1]*e[1][0]]; if(Math.hypot(...n)<1e-9) continue;
    tri.push(...v[0],...v[1],...v[2]); const l=Math.hypot(...n); att.push(...al,p.two?-1:p.hole,n[0]/l,n[1]/l,n[2]/l,0); } } }
fs.writeFileSync(path.join(out,'tri.bin'),Buffer.from(new Float32Array(tri).buffer)); fs.writeFileSync(path.join(out,'att.bin'),Buffer.from(new Float32Array(att).buffer));
// light samples
let n=0; for(const r of rects) n+=r[2]*r[3]; const tx=new Float32Array(n*8), ti=new Uint32Array(tx.buffer), o=[0,0,0,0,0,0]; let k=0;
W.patches.forEach((p,pi)=>{ const [x,y,w,h]=rects[pi], f=sampler(p), eu=Math.min(.45,.012/Math.max(p.lu,1e-3)), ev=Math.min(.45,.012/Math.max(p.lv,1e-3));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++,k++){ f(Math.min(1-eu,Math.max(eu,w>1?i/(w-1):.5)),Math.min(1-ev,Math.max(ev,h>1?j/(h-1):.5)),o); const q=k*8; tx[q]=o[0];tx[q+1]=o[1];tx[q+2]=o[2]; ti[q+3]=(y+j)*S+x+i; tx[q+4]=o[3];tx[q+5]=o[4];tx[q+6]=o[5]; ti[q+7]=p.two?1:0; } });
// a coarse grid of points in the air, for haze and leaves
export const GRID={x0:-17.5,y0:.35,z0:-15.5,dx:1.0,dy:.95,dz:1.0,nx:41,ny:12,nz:49};
const G=GRID, pr=new Float32Array(G.nx*G.ny*G.nz*8), pi=new Uint32Array(pr.buffer); k=0; for(let y=0;y<G.ny;y++)for(let z=0;z<G.nz;z++)for(let x=0;x<G.nx;x++,k++){ const q=k*8; pr[q]=G.x0+x*G.dx;pr[q+1]=G.y0+y*G.dy;pr[q+2]=G.z0+z*G.dz;pi[q+3]=k;pr[q+4]=0;pr[q+5]=1;pr[q+6]=0;pi[q+7]=2; }
fs.writeFileSync(path.join(out,'texels.bin'),Buffer.concat([Buffer.from(tx.buffer),Buffer.from(pr.buffer)]));
const lm=new Float32Array(W.lamps.length*8); W.lamps.forEach((l,i)=>lm.set([...l.p,l.I,l.r,l.g,0,0],i*8)); fs.writeFileSync(path.join(out,'lamps.bin'),Buffer.from(lm.buffer));
fs.writeFileSync(path.join(out,'meta.json'),JSON.stringify({S,density,rects,patches:W.patches.length,texels:n,probes:G.nx*G.ny*G.nz,grid:G,groups:GROUPS.length,lamps:W.lamps.length,tris:att.length/8}));
console.log(`atlas ${S}, ${density.toFixed(1)} samples per metre, ${(n/1e6).toFixed(2)}M samples (${(100*n/S/S).toFixed(0)}% full), ${att.length/8} triangles, ${W.lamps.length} lamps`);
