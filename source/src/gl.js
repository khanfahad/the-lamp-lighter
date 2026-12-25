// gl.js — a very small layer over WebGL2
export function makeGL(canvas){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl) return null;
  gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const G={gl,aniso,maxAniso:aniso?Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1};
  const HEAD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;\n';
  G.program=(vs,fs,defs='')=>{ const p=gl.createProgram(), sh=[]; for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){ const o=gl.createShader(t); gl.shaderSource(o,HEAD+defs+s); gl.compileShader(o); gl.attachShader(p,o); sh.push([o,s]); }
    gl.linkProgram(p); const P={p,u:null,sh};
    P.ready=()=>{ if(P.u) return P; if(!gl.getProgramParameter(p,gl.LINK_STATUS)){ let m=gl.getProgramInfoLog(p)||''; for(const [o,s] of sh){ if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){ const l=gl.getShaderInfoLog(o)||''; m+='\n'+l; const k=/0:(\d+)/.exec(l); if(k){const L=(HEAD+defs+s).split('\n'),n=+k[1]; m+='\n'+L.slice(Math.max(0,n-3),n+2).join('\n');} } } throw new Error('shader: '+m); }
      P.u={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i),nm=a.name.replace('[0]',''); P.u[nm]={l:gl.getUniformLocation(p,a.name),t:a.type}; } return P; };
    return P; };
  let cur=null;
  G.use=P=>{ P.ready(); if(cur!==P){ gl.useProgram(P.p); cur=P; } return P; };
  G.set=(P,o)=>{ for(const k in o){ const u=P.u[k]; if(!u) continue; const v=o[k]; switch(u.t){ case gl.FLOAT: v.length?gl.uniform1fv(u.l,v):gl.uniform1f(u.l,v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l,v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l,v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l,v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(u.l,v); break; case gl.INT_VEC2: gl.uniform2iv(u.l,v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l,false,v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l,false,v); break; default: gl.uniform1i(u.l,v); } } };
  G.tex=(P,name,unit,t,target=gl.TEXTURE_2D)=>{ const u=P.u[name]; if(!u) return; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(target,t); gl.uniform1i(u.l,unit); };
  G.tex2d=(w,h,{f=gl.RGBA16F,fmt=gl.RGBA,type=gl.HALF_FLOAT,min=gl.LINEAR,mag=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE,data=null,levels=1}={})=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,levels,f,w,h); if(data) gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,fmt,type,data); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mag); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap); t.w=w;t.h=h; return t; };
  G.fbo=(color,depth)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); if(color) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0); if(depth) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0); f.w=color?color.w:depth.w; f.h=color?color.h:depth.h; f.color=color; f.depth=depth; return f; };
  G.bind=(f,w,h)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,w??f.w,h??f.h); };
  const tri=gl.createVertexArray(); G.full=()=>{ gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES,0,3); };
  G.VS_FULL='out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  return G;
}
// ---- matrices (column major)
export const M4={
  persp:(fov,asp,n,f)=>{const t=1/Math.tan(fov/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);},
  mul:(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
  view:(p,yaw,pitch,roll=0)=>{const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);const f=[sy*cp,sp,-cy*cp];let r=[cy,0,sy],u=[-sy*sp,cp,cy*sp];if(roll){const c=Math.cos(roll),s=Math.sin(roll),r2=r.map((x,i)=>x*c+u[i]*s);u=u.map((x,i)=>x*c-r[i]*s);r=r2;}
    const d=(a)=>-(a[0]*p[0]+a[1]*p[1]+a[2]*p[2]);return {m:new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,d(r),d(u),-d(f),1]),f,r,u};},
  inv:m=>{const a=m,o=new Float32Array(16);const b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
    o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d;return o;}
};
