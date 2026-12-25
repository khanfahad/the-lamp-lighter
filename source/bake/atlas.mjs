// Works out how many light samples each surface gets and where they sit in one shared picture.
export function packAtlas(patches, S, pad=1){
  const dims=D=>patches.map(p=>p.lm?[...p.lm]:[Math.min(S-4,Math.max(2,Math.ceil(p.lu*D*p.d)+1)),Math.min(S-4,Math.max(2,Math.ceil(p.lv*D*p.d)+1))]);
  const tryPack=D=>{ const d=dims(D), order=d.map((_,i)=>i).sort((a,b)=>d[b][1]-d[a][1]||d[b][0]-d[a][0]), out=new Array(d.length);
    let sky=[[0,0,S]]; // skyline segments: x, y, width
    for(const i of order){ const w=d[i][0]+2*pad,h=d[i][1]+2*pad; let best=null;
      for(let k=0;k<sky.length;k++){ const x=sky[k][0]; if(x+w>S) break; let y=0,left=w,j=k; while(left>0){ y=Math.max(y,sky[j][1]); left-=sky[j][2]; j++; } if(y+h>S) continue; if(!best||y<best[1]||(y===best[1]&&x<best[0])) best=[x,y,k]; }
      if(!best) return null; const [x,y]=best; out[i]=[x+pad,y+pad,d[i][0],d[i][1]];
      const ns=[]; for(const s of sky){ const a=s[0],b=s[0]+s[2]; if(b<=x||a>=x+w){ns.push(s);continue;} if(a<x) ns.push([a,s[1],x-a]); if(b>x+w) ns.push([x+w,s[1],b-x-w]); } ns.push([x,y+h,w]); ns.sort((p,q)=>p[0]-q[0]);
      sky=[ns[0]]; for(let q=1;q<ns.length;q++){ const l=sky[sky.length-1]; if(l[1]===ns[q][1]&&l[0]+l[2]===ns[q][0]) l[2]+=ns[q][2]; else sky.push(ns[q]); } }
    return out; };
  let lo=5,hi=60,best=null,bd=0; for(let i=0;i<12;i++){ const m=(lo+hi)/2,r=tryPack(m); if(r){best=r;bd=m;lo=m;}else hi=m; }
  return {rects:best,density:bd}; }

// position and normal on the actual triangles at chart coordinates (u,v)
export function sampler(p){ const {nu,nv,P,N}=p, W=nu+1; return (u,v,o)=>{ const x=u*nu,y=v*nv,i=Math.min(nu-1,Math.floor(x)),j=Math.min(nv-1,Math.floor(y)),fu=x-i,fv=y-j,a=(j*W+i)*3,b=a+3,c=a+W*3,d=c+3;
  let wa,wb,wc,wd; if(fu>=fv){wa=1-fu;wb=fu-fv;wc=0;wd=fv;}else{wa=1-fv;wb=0;wc=fv-fu;wd=fu;}
  for(let k=0;k<3;k++){ o[k]=P[a+k]*wa+P[b+k]*wb+P[c+k]*wc+P[d+k]*wd; o[k+3]=N[a+k]*wa+N[b+k]*wb+N[c+k]*wc+N[d+k]*wd; } const l=Math.hypot(o[3],o[4],o[5])||1; o[3]/=l;o[4]/=l;o[5]/=l; return o; }; }
