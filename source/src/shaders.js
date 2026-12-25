// shaders.js — the programs that draw the picture
import {GLSL_NOISE,GLSL_PATTERN} from './tex.js';
const LIGHT=`
uniform vec3 uEye;uniform float uT;
uniform vec3 uSkyC,uMoonC,uSunC,uMoonD,uSunD;
uniform vec4 uGrp[10];uniform vec4 uLamp[40];uniform ivec2 uRng[10];
uniform vec4 uFl;uniform vec3 uFlC;
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
float vis(float nl,float nv,float a){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec3 fres(vec3 f0,float c){float x=1.-c;float y=x*x;return f0+(1.-f0)*y*y*x;}
bool starHole(vec3 p,out float rim){vec3 q=p-vec3(16.,6.2,0.);float th=atan(q.y,length(q.xz)),ph=atan(q.z,q.x);rim=1.;if(th>1.40){rim=(th-1.40)*4.;return true;}
  for(int i=0;i<4;i++){float T=i==0?.42:i==1?.70:i==2?.95:1.17,C=i<2?16.:8.,Z=i==0?.060:i<3?.056:.046,O=(i&1)==1?.5:0.;float st=6.2831853/C,a=ph/st-O;a=(a-round(a))*st*cos(T);float b=abs(th-T);a=abs(a);float d=min(max(a,b),(a+b)*.70711);if(d<Z){rim=(Z-d)*4.;return true;}}return false;}
`;
export const WORLD_VS=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aUV;layout(location=3) in vec2 aLM;layout(location=4) in uvec4 aM;layout(location=5) in vec4 aT;layout(location=6) in uvec4 aS;
uniform mat4 uVP;uniform float uT,uDoor;out vec3 vP,vN,vTint;out vec2 vUV,vLM;flat out ivec4 vM,vS;
void main(){vP=aP;vN=aN;int fl=int(aM.z);
  if((fl&8)!=0){float w=sin(uT*.9+aP.x*.7+aP.z*.5)*.6+sin(uT*2.3+aP.x*2.1+aP.y*3.)*.4;vP+=vec3(w,.35*sin(uT*3.1+aP.z*5.+aP.x*4.),w*.6)*.014;}
  int dy=(fl>>4)&3;if(dy>0){float s=dy==1?-1.:1.,c=cos(uDoor),q=sin(uDoor)*-s;vec2 h=vec2(s*1.092,19.1),r=vP.xz-h;vP.xz=h+vec2(c*r.x+q*r.y,-q*r.x+c*r.y);vN.xz=vec2(c*vN.x+q*vN.z,-q*vN.x+c*vN.z);}
  vUV=aUV;vLM=aLM;vM=ivec4(aM);vS=ivec4(aS);vTint=aT.rgb*2.;gl_Position=uVP*vec4(vP,1.);}`;
export const WORLD_FS=LIGHT+GLSL_NOISE+`
in vec3 vP,vN,vTint;in vec2 vUV,vLM;flat in ivec4 vM,vS;out vec4 o;
uniform sampler2DArray uAlb,uNrm,uLM,uShade;uniform sampler2D uRefl,uWater,uNoise;uniform float uMax[7];uniform vec2 uRes;uniform float uReflOn,uWet,uCaus;uniform vec4 uScrO[8];uniform vec4 uScrU[8];uniform float uScrA[8];uniform int uPass;
vec3 lm(int i){return pow(texture(uLM,vec3(vLM,float(i))).rgb,vec3(2.6))*uMax[i];}
float caustic(vec2 p,float t){ // thin bright lines, as light makes under moving water
  mat2 m=mat2(1.6,1.2,-1.2,1.6);float c=0.,a=1.;vec2 q=p;for(int i=0;i<3;i++){q=m*q*.62+vec2(t*.21,-t*.17)*(1.+float(i)*.4);vec2 w=q+.55*vec2(sin(q.y*1.7+t*.9),cos(q.x*1.5-t*.7));float r=abs(sin(w.x)+sin(w.y));c+=a*pow(max(0.,1.-r*.62),5.);a*=.7;}return c;}
void main(){
  int M=vM.x,hole=(vM.z>>1)&3;vec3 P=vP,N=normalize(vN),V=normalize(uEye-P);
  if(uPass==1&&P.y<.001)discard;
  if((vM.z&1)==1&&dot(N,V)<0.)N=-N;
  float rim=1.;vec3 extra=vec3(0.);
  if(hole>0&&starHole(P,rim)){
    if(hole==1){vec3 d=-V;vec3 q=P-vec3(16.,6.2,0.);float b=dot(q,d),R=length(q)+.42,c=dot(q,q)-R*R;float t=-b+sqrt(max(0.,b*b-c));float r2;if(starHole(P+d*t,r2))discard;N=normalize(-q+N*.0);vTint;}
    else {o=vec4(uGrp[7].rgb*.55*smoothstep(0.,.06,rim)+vec3(.0008),1.);return;}
  }
  vec2 uv=vUV;
  float depthW=0.;
  if(P.y<-.03&&M==9){ // seen through the water
    vec3 d=normalize(P-uEye);float t=(-.045-P.y)/max(d.y,-1e4);vec3 s=P+d*((-.045-P.y)/d.y);vec2 wuv=s.xz/vec2(4.2,6.2)+.5;vec4 w=textureLod(uWater,clamp(wuv,0.,1.),0.);uv+=w.zw*(-P.y)*2.2;depthW=length(P-s); }
  vec4 A=texture(uAlb,vec3(uv,float(M))),B=texture(uNrm,vec3(uv,float(M)));
  vec3 alb=pow(A.rgb,vec3(2.2))*vTint;float rough=A.a,metal=B.a;
  vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 du1=dFdx(uv),du2=dFdy(uv);vec3 p2=cross(dp2,N),p1=cross(N,dp1);vec3 T=p2*du1.x+p1*du2.x,Bt=p2*du1.y+p1*du2.y;float im=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20));
  vec2 nm=B.xy*2.-1.;vec3 n=normalize(T*im*nm.x+Bt*im*nm.y+N*sqrt(max(.05,1.-dot(nm,nm))));
  // age: broad stains, dirt near the ground, streaks under ledges
  vec3 w=abs(N);vec2 q=w.y>.6?P.xz:vec2(P.x+P.z,P.y);float g1=texture(uNoise,q*.043).r,g2=texture(uNoise,q*vec2(.31,.071)+.3).g,g3=texture(uNoise,q*.37).b;
  if(M<=3||M==5||M==6){alb*=mix(vec3(.74,.70,.64),vec3(1.10,1.09,1.07),smoothstep(.28,.72,g1));if(w.y<.6){alb*=mix(1.,.80,smoothstep(.52,.75,g2)*.8);alb*=mix(.70,1.,smoothstep(-.05,.55+.5*g3,P.y));}}
  rough=clamp(rough+(g3-.5)*.25,.05,1.);
  float ao=B.b;vec3 f0=mix(vec3(.04),alb,metal);vec3 dif=alb*(1.-metal);float a=max(rough*rough,.012),nv=max(dot(n,V),1e-3);
  vec3 col=vec3(0.),spec=vec3(0.);
  vec3 E0=lm(0);vec3 E=E0*uSkyC*ao;float open_=E0.g;
  // people, as shadows
  float shade=1.;if(vM.y>0&&uPass==0){int s=vM.y-1;if(uScrA[s]>.001){vec3 r=P-uScrO[s].xyz;vec2 suv=vec2(dot(r,vec3(uScrU[s].x,0.,uScrU[s].y))/uScrU[s].z,r.y/uScrU[s].w);if(suv.x>0.&&suv.x<1.&&suv.y>0.&&suv.y<1.){float m=texture(uShade,vec3(suv,float(s))).r;shade=1.-m*uScrA[s];}}}
  float sunSh=vM.y==7?shade:1.;if(vM.y==7)shade=1.;E*=.45+.55*sunSh;
  // moon and sun: the baked light tells how much of the disc is seen; the surface detail bends it
  for(int k=0;k<2;k++){vec3 C=k==0?uMoonC:uSunC,L=k==0?uMoonD:uSunD;if(C.r+C.g<1e-5)continue;vec3 e=lm(1+k);float c=max(dot(N,L),0.),lum=dot(e,vec3(.3333));float vz=c>.02?smoothstep(.25,.85,lum/c):0.;float nd=max(dot(n,L),0.);vec3 dir=vec3(vz*c);e=max(e-dir*.92,0.)*ao+dir*.92*(c>.02?min(nd/c,2.2):1.);if(k==1)e*=mix(.10,1.,sunSh);E+=e*C;
    if(vz>0.){vec3 h=normalize(L+V);float nh=max(dot(n,h),0.);spec+=C*vz*nd*ggx(nh,max(a,.03))*vis(nd,nv,a)*fres(f0,max(dot(h,V),0.));}}
  // lamps, up to four groups reach any one surface
  for(int k=0;k<4;k++){int g=vS[k];if(g>9)continue;vec4 C=uGrp[g];if(C.r<1e-4)continue;vec3 e=lm(3+k);ivec2 r=uRng[g];float D=0.,Dn=0.;vec3 sp=vec3(0.);
    for(int i=r.x;i<r.x+r.y;i++){vec4 L=uLamp[i];vec3 l=L.xyz-P;float d2=dot(l,l);l*=inversesqrt(d2);float I=L.w/max(d2,.04);D+=I*max(dot(N,l),0.);float nd=max(dot(n,l),0.);Dn+=I*nd;if(uPass==0){vec3 h=normalize(l+V);float nh=max(dot(n,h),0.);sp+=I*nd*ggx(nh,max(a,.02+.05*inversesqrt(d2)))*vis(nd,nv,a)*fres(f0,max(dot(h,V),0.));}}
    float lum=dot(e,vec3(.3333)),vz=D>1e-4?clamp(lum/D,0.,1.):0.;vz*=vz*(3.-2.*vz);vec3 dir=vec3(vz*D*.9);e=max(e-dir,0.)*ao+vec3(vz*min(Dn,D*2.5)*.9);E+=e*C.rgb*shade;spec+=sp*vz*C.rgb*shade;}
  // light thrown up by the moving water on to walls and vaults
  if(uCaus>0.&&P.y>.05&&abs(P.x)<9.6&&abs(P.z)<8.1){vec2 cp=(w.y>.6?P.xz:(w.x>w.z?P.zy:P.xy))*1.15;float fall=exp(-max(0.,length(P.xz*vec2(1.,.75))-2.2)*.22)*(w.y>.6?step(N.y,0.):1.)*smoothstep(.0,1.4,P.y);float c=caustic(cp,uT*.9);E+=c*fall*uCaus*(uGrp[1].rgb+uGrp[2].rgb)*.16;}
  if(P.y<-.03&&M==9){float c=caustic(P.xz*2.6,uT*1.3);E*=.55+c*.9;}
  // the flame you carry
  {vec3 l=uFl.xyz-P;float d2=dot(l,l);l*=inversesqrt(d2);float nd=max(dot(n,l),0.),I=uFl.w/(d2+.12)*smoothstep(90.,20.,d2);E+=uFlC*I*(nd*ao+.03);if(uPass==0){vec3 h=normalize(l+V);spec+=uFlC*I*nd*ggx(max(dot(n,h),0.),max(a,.05))*vis(nd,nv,a)*fres(f0,max(dot(h,V),0.));}}
  col=dif*E+spec;
  // polished floors mirror the room
  if(uReflOn>.5&&uPass==0&&N.y>.9&&abs(P.y)<.02&&(M==4||M==5||M==6)){float r2=rough;float F=.045+.955*pow(1.-max(dot(N,V),0.),5.);float lod=clamp(r2*6.5+log2(1.+length(uEye-P)*.12),0.,6.);vec2 ruv=gl_FragCoord.xy/uRes;ruv+=n.xz*vec2(.045,.045);vec3 R=textureLod(uRefl,ruv,lod).rgb*.6+textureLod(uRefl,ruv+vec2(0.,.004),lod+1.2).rgb*.4;col+=R*F*mix(1.35,.35,r2)*uWet;}
  else if(metal>.3||M==9||(M==5&&uPass==0)){vec3 R=reflect(-V,n);float up=R.y*.5+.5;vec3 amb=E0*uSkyC*.8+E*.55;col+=amb*fres(f0,nv)*mix(1.4,.35,rough)*(.35+.65*up)*(metal>.3?1.:.6);}
  if(hole==1&&rim<1.){col+=uSkyC*.05;}
  if(P.y<-.03&&M==9){col*=exp(-vec3(.9,.28,.22)*depthW*1.6);}
  o=vec4(col,1.);
}`;
export const ATM_FS=`in vec2 uv;out vec4 o;uniform vec3 uSunD;const vec3 bR=vec3(5.802,13.558,33.1)*1e-3,bO=vec3(.650,1.881,.085)*1e-3;const float bM=3.996e-3,Re=6360.,Ra=6440.;
vec3 dens(vec3 p){float h=max(length(p)-Re,0.);return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
float far(vec3 o_,vec3 d){float b=dot(o_,d);return -b+sqrt(max(0.,b*b-dot(o_,o_)+Ra*Ra));}
void main(){float az=uv.x*6.2831853,el=uv.y*uv.y*1.63-.06;vec3 rd=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),ro=vec3(0.,Re+.4,0.);float t=far(ro,rd);float b=dot(ro,rd),q=b*b-dot(ro,ro)+Re*Re;if(q>0.&&-b-sqrt(q)>0.)t=min(t,-b-sqrt(q));
  float mu=dot(rd,uSunD);float pR=.0596831*(1.+mu*mu),g=.78,pM=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 od=vec3(0.),S=vec3(0.),Ms=vec3(0.);const int N=36;float t0=0.;
  for(int i=0;i<N;i++){float x=float(i+1)/float(N);float t1=t*x*x;float ds=t1-t0;vec3 p=ro+rd*(t0+ds*.5);t0=t1;vec3 d=dens(p);od+=d*ds;float pb=dot(p,uSunD),pr=length(p);float perp=sqrt(max(0.,pr*pr-pb*pb));float sh=pb>0.?1.:smoothstep(Re-6.,Re+14.,perp);if(sh<=0.)continue;float ts=far(p,uSunD),s0=0.;vec3 os=vec3(0.);for(int j=0;j<10;j++){float y=float(j+1)/10.;float s1=ts*y*y;os+=dens(p+uSunD*(s0+s1)*.5)*(s1-s0);s0=s1;}
    vec3 tau=(bR*(od.x+os.x)+bM*1.11*(od.y+os.y)+bO*(od.z+os.z));vec3 T=exp(-tau)*sh*ds;S+=T*(bR*d.x*pR+bM*d.y*pM);Ms+=exp(-tau*.55)*sh*ds*(bR*d.x+bM*d.y)*.022;}
  o=vec4((S+Ms)*22.,1.);}`;
export const SKY_FS=GLSL_NOISE+`in vec2 uv;out vec4 o;uniform mat4 uIVP;uniform sampler2D uAtm;uniform mat3 uEq;uniform vec3 uMoonD;uniform float uNight,uMoonI,uPhase,uT,uStar;
void main(){vec4 a=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w);float el=asin(clamp(d.y,-1.,1.));vec2 auv=vec2(atan(d.x,-d.z)/TAU,sqrt(clamp((el+.06)/1.63,0.,1.)));vec3 c=texture(uAtm,vec2(fract(auv.x),max(auv.y,.02))).rgb;
  float h=max(d.y,0.);vec3 n=mix(vec3(.0044,.0076,.0150),vec3(.0008,.0019,.0064),pow(h,.40));
  // the Milky Way, in its true place among the stars
  vec3 e=transpose(uEq)*d;const vec3 gp=vec3(-.8676661,-.1980764,.4559838),gc=vec3(-.0548756,-.8734371,-.4838350);float b=dot(e,gp),l=dot(e,gc);vec3 gx=cross(gp,gc);vec2 g=vec2(atan(dot(e,gx),l),asin(clamp(b,-1.,1.)));float core=exp(-g.x*g.x*.55);float wob=(fbm(vec2(g.x*2.2,3.),vec2(512.))-.5)*.16,bb=b+wob;float band=exp(-bb*bb*(62.-26.*core))+.20*exp(-b*b*11.);vec2 gq=g*vec2(8.,10.);float f=fbm(gq+20.,vec2(512.)),f2=fbm(gq*3.7+60.,vec2(512.));float dust=smoothstep(.34,.58,fbm(g*vec2(4.2,13.)+vec2(9.,33.),vec2(512.))*.72+f2*.28)*exp(-(bb-.02)*(bb-.02)*190.);float cl=smoothstep(.20,.80,f*.6+f2*.4);
  n+=mix(vec3(.0086,.0100,.0140),vec3(.0150,.0134,.0118),core*.8)*band*(.46+1.1*core)*(.52+.95*cl)*(1.-.84*dust)*smoothstep(.0,.30,d.y+.03)*uStar;
  c+=n*uNight;
  // now and then a falling star
  if(uStar>.6){float k=floor(uT/13.),q=fract(uT/13.)*13./.8;if(q<1.5){vec3 r3=fract(k*vec3(.6180340,.7548777,.5698403)+vec3(.11,.37,.73));float az=1.2+(r3.x-.5)*2.8,al=.50+.50*r3.y;vec3 s0=vec3(cos(al)*sin(az),sin(al),-cos(al)*cos(az)),w=vec3(cos(az),-.35-.5*r3.z,sin(az))*(r3.z>.5?vec3(1.):vec3(-1.,1.,-1.));w=normalize(w-s0*dot(w,s0));float hd=q*.40;vec3 H=normalize(s0+w*hd),Q=normalize(s0+w*max(0.,hd-.17)),ab=H-Q;float u=clamp(dot(d-Q,ab)/max(dot(ab,ab),1e-6),0.,1.),ds=length(d-Q-ab*u);c+=vec3(.86,.93,1.)*exp(-ds*ds/2.4e-6)*u*u*u*smoothstep(1.5,.8,q)*smoothstep(0.,.12,q)*.55*uNight;}}
  // the moon, in tonight's phase
  float m=dot(d,uMoonD);vec3 mr=normalize(cross(vec3(0.,1.,0.),uMoonD)),mu=cross(uMoonD,mr);vec2 q=vec2(dot(d,mr),dot(d,mu))/.0142;float r=length(q);
  if(m>0.&&r<1.2){float z=sqrt(max(0.,1.-r*r));vec3 s=vec3(q,z);float ph=uPhase*TAU;vec3 L=vec3(sin(ph),0.,-cos(ph));float lit=smoothstep(-.04,.16,dot(s,L));float mare=smoothstep(.40,.62,fbm(q*1.5+vec2(3.7,8.2),vec2(512.))),cr=fbm(q*7.+30.,vec2(512.));vec3 mc=mix(vec3(1.,.97,.90),vec3(.55,.56,.58),mare*.75)*(.80+.35*cr);c=mix(c,mc*(lit*2.6+.012)*uMoonI,smoothstep(1.02,.97,r));}
  float gl=max(0.,1.-m);c+=vec3(.55,.68,.95)*uMoonI*(.030*exp(-gl*900.)+.0085*exp(-gl*70.)+.0030*exp(-gl*9.));
  o=vec4(c,1.);}`;
export const STAR_VS=`layout(location=0) in vec4 aS;layout(location=1) in vec4 aC;uniform mat4 uVP;uniform mat3 uEq;uniform vec3 uEye;uniform float uT,uPx,uStar;uniform sampler2D uX;out vec3 vC;out float vR;
void main(){vec3 d=uEq*aS.xyz;float eye=clamp(pow(max(texelFetch(uX,ivec2(0),0).r,1e-4)/.0105,.55),1.,2.6);float up=smoothstep(-.01,.16,d.y);float tw=1.+(.32*(1.-.7*smoothstep(0.,.8,d.y)))*sin(uT*(3.+aC.a*7.)+aC.a*99.)*sin(uT*(1.7+aC.a*3.)+aC.a*41.);float I=pow(2.512,-aS.w*.70)*tw*up*uStar;float s=clamp(2.7+4.6*pow(max(I,0.),.62),2.7,9.5);vC=mix(vec3(1.),aC.rgb,.85)*clamp(I*4.4,.0,6.)*(2.9/s)*eye;vR=s;gl_PointSize=s*max(uPx,.75);gl_Position=uVP*vec4(uEye+d*400.,1.);gl_Position.z=gl_Position.w*.99999;if(d.y<-.02)gl_Position=vec4(2.,2.,2.,1.);}`;
export const STAR_FS=`in vec3 vC;in float vR;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(vC*(exp(-r*7.)+.08*exp(-r*1.8))*smoothstep(1.,.45,r),1.);}`;
// pool: a small wave tank. x height, y speed, zw slope
export const WAVE_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uE;uniform vec4 uD[6];uniform float uDt;void main(){vec4 c=textureLod(uS,uv,0.);vec2 px=uE;float l=textureLod(uS,uv-vec2(px.x,0.),0.).x,r=textureLod(uS,uv+vec2(px.x,0.),0.).x,d=textureLod(uS,uv-vec2(0.,px.y),0.).x,u=textureLod(uS,uv+vec2(0.,px.y),0.).x;float a=(l+r+u+d)*.25;float v=c.y+(a-c.x)*1.86;v*=.9925;float h=c.x+v;h*=.9995;for(int i=0;i<6;i++){vec2 q=(uv-uD[i].xy)*vec2(4.2,6.2);h+=uD[i].z*exp(-dot(q,q)/max(uD[i].w,1e-5));}o=vec4(h,v,(r-l)*.5/(4.2*px.x),(u-d)*.5/(6.2*px.y));}`;
export const WATER_VS=`uniform mat4 uVP;out vec3 vP;out vec2 vU;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vU=q;vP=vec3((q.x-.5)*4.2,-.045,(q.y-.5)*6.2);gl_Position=uVP*vec4(vP,1.);}`;
export const WATER_FS=LIGHT+GLSL_NOISE+`in vec3 vP;in vec2 vU;out vec4 o;uniform sampler2D uWater,uRefl;uniform vec2 uRes;
void main(){vec4 w=texture(uWater,vU);vec2 rp=vec2(vn(vP.xz*7.+uT*vec2(.5,.35),vec2(999.)),vn(vP.xz*7.+vec2(40.)-uT*vec2(.4,.5),vec2(999.)))-.5;vec2 sl=w.zw+rp*.035;vec3 n=normalize(vec3(-sl.x,1.,-sl.y)),V=normalize(uEye-vP);float nv=max(dot(n,V),0.02);float F=.02+.98*pow(1.-nv,5.);vec2 ruv=gl_FragCoord.xy/uRes+n.xz*vec2(.16,.22);vec3 R=textureLod(uRefl,clamp(ruv,.002,.998),.6).rgb;vec3 c=R*F;
  for(int g=1;g<4;g++){vec4 C=uGrp[g];if(C.r<1e-4)continue;ivec2 r=uRng[g];for(int i=r.x;i<r.x+r.y;i++){vec3 l=uLamp[i].xyz-vP;float d2=dot(l,l);l*=inversesqrt(d2);vec3 h=normalize(l+V);float nh=max(dot(n,h),0.);c+=C.rgb*uLamp[i].w/max(d2,.1)*ggx(nh,.045)*.25*fres(vec3(.02),max(dot(h,V),0.));}}
  vec3 h=normalize(uMoonD+V);c+=uMoonC*ggx(max(dot(n,h),0.),.03)*.25*.05;c+=(uSkyC*.02+uMoonC*.012+(uGrp[1].rgb+uGrp[2].rgb)*.004)*vec3(.3,.75,.8);o=vec4(c,clamp(F+.10,0.,1.));}`;
// haze: light scattered by the air between you and the wall
export const HAZE_FS=`in vec2 uv;out vec4 o;uniform sampler2D uDep;uniform sampler3D uAir;uniform mat4 uIVP;uniform vec3 uEye,uA0,uA1;uniform float uT,uDen;uniform vec4 uFl;uniform vec3 uFlC;
void main(){float z=textureLod(uDep,uv,0.).r;vec4 a=uIVP*vec4(vec3(uv,z)*2.-1.,1.);vec3 P=a.xyz/a.w,d=P-uEye;float L=length(d);d/=L;L=min(L,34.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);const int N=20;float t0=0.;
  for(int i=0;i<N;i++){float x=(float(i)+j)/float(N);float t=L*x*x;float dt=L*(2.*x)/float(N);vec3 p=uEye+d*t;vec3 q=(p-uA0)/uA1;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))continue;float den=(1.-.55*smoothstep(0.,9.,p.y))*(.8+.4*sin(p.x*.7+uT*.12+sin(p.z*.5))*sin(p.z*.6-uT*.09));s+=textureLod(uAir,q.xzy,0.).rgb*den*dt;vec3 fl=uFl.xyz-p;s+=uFlC*uFl.w*.05/(dot(fl,fl)+.25)*dt;}
  o=vec4(s*uDen,1.);}`;
export const DOWN_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uE;uniform float uFirst;vec3 S(vec2 d){vec3 c=min(textureLod(uS,uv+d*uE,0.).rgb,vec3(60.));return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.10):c;}void main(){vec3 a=S(vec2(-2.,2.)),b=S(vec2(0.,2.)),c=S(vec2(2.,2.)),d=S(vec2(-2.,0.)),e=S(vec2(0.)),f=S(vec2(2.,0.)),g=S(vec2(-2.,-2.)),h=S(vec2(0.,-2.)),i=S(vec2(2.,-2.)),j=S(vec2(-1.,1.)),k=S(vec2(1.,1.)),l=S(vec2(-1.,-1.)),m=S(vec2(1.,-1.));o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);}`;
export const UP_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uE;uniform float uK;void main(){vec3 c=vec3(0.);c+=textureLod(uS,uv,0.).rgb*4.;for(int i=0;i<4;i++){vec2 d=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);c+=textureLod(uS,uv+d*uE,0.).rgb*2.;vec2 e=vec2((i&1)*2-1,(i>>1)*2-1);c+=textureLod(uS,uv+e*uE,0.).rgb;}o=vec4(c/16.*uK,1.);}`;
export const BLUR_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uE;void main(){vec3 c=textureLod(uS,uv,0.).rgb*.204;c+=(textureLod(uS,uv+uE*1.41,0.).rgb+textureLod(uS,uv-uE*1.41,0.).rgb)*.304;c+=(textureLod(uS,uv+uE*3.3,0.).rgb+textureLod(uS,uv-uE*3.3,0.).rgb)*.094;o=vec4(c,1.);}`;
export const EXPO_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS,uP;uniform float uK,uLod;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 q=(vec2(x,y)+.5)/vec2(8.,6.);float k=1.-.6*length(q-.5);vec3 c=textureLod(uS,q,uLod).rgb;s+=log(max(dot(c,vec3(.25,.6,.15)),1e-4))*k;w+=k;}float l=exp(s/w);float p=textureLod(uP,vec2(.5),0.).r;o=vec4(p<=0.?l:mix(p,l,uK));}`;
export const FINAL_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS,uB,uH,uX;uniform vec2 uRes;uniform float uT,uFade,uExp,uAuto,uDay,uGrain,uBloom;uniform vec3 uFadeC;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tone(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;c=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec2 q=uv-.5;float r2=dot(q,q);vec3 c;c.r=textureLod(uS,uv+q*r2*.0045,0.).r;c.g=textureLod(uS,uv,0.).g;c.b=textureLod(uS,uv-q*r2*.0045,0.).b;c+=textureLod(uH,uv,0.).rgb;c=mix(c,textureLod(uB,uv,0.).rgb,uBloom);float l=textureLod(uX,vec2(.5),0.).r;float ex=uExp*mix(1.,clamp(pow(.055/max(l,1e-4),.55),.40,3.4),uAuto);c*=ex;c*=1.-r2*.75;
  float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y)*vec3(.82,.95,1.22),c,mix(clamp(.52+y*7.,0.,1.),1.,uDay));  // eyes lose colour in the dark
  c=tone(c*1.15);c=pow(c,vec3(1./2.2));c=mix(uFadeC,c,uFade);float n=hs(gl_FragCoord.xy+fract(uT)*431.)+hs(gl_FragCoord.xy*1.37+fract(uT)*173.)-1.;c+=n*(uGrain*(.35+.65*smoothstep(0.,.25,y))*(1.-.6*y)+1./255.);o=vec4(c,1.);}`;

// shadow figures: softens a drawing and flips it to stand upright on the wall
export const SHADE_FS=`in vec2 uv;out vec4 o;uniform sampler2D uS;uniform vec2 uE;uniform float uFlip;void main(){vec2 p=uFlip>.5?vec2(uv.x,1.-uv.y):uv;float s=0.,w=0.;for(int i=-6;i<=6;i++){float x=float(i)/6.;float k=exp(-x*x*3.2);s+=textureLod(uS,p+uE*x,0.).r*k;w+=k;}o=vec4(s/w,0.,0.,1.);}`;
