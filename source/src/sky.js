// sky.js — where the sun is, how much light the sky gives, and how the stars turn
const D=Math.PI/180, lerp=(a,b,t)=>a+(b-a)*t;
export const dirOf=(az,el)=>[Math.sin(az*D)*Math.cos(el*D),Math.sin(el*D),-Math.cos(az*D)*Math.cos(el*D)];
export const MOON=dirOf(215,48);
export const SUN_AZ=112;
const KEY=[[-18,[.0125,.0185,.032],[0,0,0]],[-11,[.017,.025,.045],[0,0,0]],[-7,[.034,.046,.088],[0,0,0]],[-4,[.085,.10,.165],[0,0,0]],[-1,[.21,.22,.31],[0,0,0]],[1.5,[.36,.35,.43],[.55,.16,.03]],[5,[.58,.57,.64],[1.9,.95,.36]],[9,[.80,.80,.88],[3.0,1.85,.95]],[14,[1.0,1.02,1.12],[3.9,2.75,1.7]]];
export function skyState(sunEl,az){ let i=0; while(i<KEY.length-2&&sunEl>KEY[i+1][0]) i++; const a=KEY[i],b=KEY[i+1],t=Math.min(1,Math.max(0,(sunEl-a[0])/(b[0]-a[0]))); const mix=k=>a[k].map((x,j)=>lerp(x,b[k][j],t)); return {sky:mix(1),sun:mix(2),sunD:dirOf(az,sunEl)}; }
// rotation from the fixed stars to the local horizon for sidereal time th (degrees) at latitude la
export function starMatrix(th,la=36.2){ const t=th*D,f=la*D,c=Math.cos(t),s=Math.sin(t),cf=Math.cos(f),sf=Math.sin(f); return new Float32Array([-s,cf*c,sf*c, c,cf*s,sf*s, 0,sf,-cf]); }
// 0 new, .5 full
export function moonPhase(d=new Date()){ const x=(d.getTime()/86400000-10962.7597)/29.530588853; return x-Math.floor(x); }
