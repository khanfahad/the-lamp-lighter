// tex.js — every material is a formula. Each one is painted once at load into a repeating square.
// REP gives the size in metres that one repeat covers (across, up).
const R3=Math.sqrt(3);
export const REP=[[2.4,2.4],[2.4,2.4],[3,3],[1.1,1.1*R3],[1.3,1.3],[2.6,2.6],[2.4,2.4],[1.6,1.6],[.92,.92*R3],[.44,.44],[1,1],[.8,.8],[.6,.6],[1.5,1.5*R3],[1,1],[1.2,1.2]];
const NOISE=`
#define TAU 6.2831853
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,vec2 T){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,T),b=mod(i+1.,T);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fbm(vec2 p,vec2 T){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,T);p=p*2.+17.;T*=2.;a*=.5;}return s;}
vec2 vor(vec2 p,vec2 T){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=h2(mod(i+g,T))*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const PATTERN=`
// star lines inside a regular n-sided tile whose sides are at distance 1: from the middle of each side two lines run in at angle g
vec2 star(vec2 p,float n,float g){float st=TAU/n,a=atan(p.y,p.x);float s=mod(a+st*.5,st)-st*.5;vec2 q=length(p)*vec2(cos(s),abs(sin(s)))-vec2(1.,0.);vec2 d=vec2(-sin(g),cos(g));float x=q.x*d.y-q.y*d.x;return vec2(abs(x),step(x,0.));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// octagons and squares. p has period 2. returns distance to the nearest line, tile kind (0 oct, 1 square), side of the line, distance from tile centre
vec4 p488(vec2 p,float g){p=mod(p+1.,2.)-1.;vec2 a=abs(p);if(max(max(a.x,a.y),(a.x+a.y)*.70711)<1.){vec2 s=star(p,8.,g);return vec4(s.x,0.,s.y,length(p));}
  vec2 q=rot(.7853982)*(a-1.)/.41421;vec2 s=star(q,4.,g);return vec4(s.x*.41421,1.,s.y,length(q));}
// twelve-sided tiles, hexagons and squares. side length 1; period 4.7320508 across, 8.1961524 up
vec4 p4612(vec2 p,float g){const float A=4.7320508,B=8.1961524;vec2 c=vec2(A,B);vec2 u=p-c*floor(p/c+.5),v=p-c*.5;v=v-c*floor(v/c+.5);vec2 q=dot(u,u)<dot(v,v)?u:v;
  float a=atan(q.y,q.x),st=TAU/12.,s=mod(a+st*.5,st)-st*.5;if(length(q)*cos(s)<1.8660254){vec2 r=star(q/1.8660254,12.,g);return vec4(r.x*1.8660254,0.,r.y,length(q)/1.8660254);}
  // six neighbours: squares lie half way to the next centre, hexagons between three
  float k=mod(a,TAU/6.);float b=floor(a/(TAU/6.));vec2 w=length(q)*vec2(cos(k),sin(k));vec2 h=w-vec2(A*.5,A*.5/1.7320508);
  vec2 sq0=w-vec2(A*.5,0.);vec2 sq1=rot(-TAU/6.)*w;sq1-=vec2(A*.5,0.);
  if(max(abs(sq0.x),abs(sq0.y))<.5){vec2 r=star(sq0/.5,4.,g);return vec4(r.x*.5,1.,r.y,length(sq0)*2.);}
  if(max(abs(sq1.x),abs(sq1.y))<.5){vec2 r=star(sq1/.5,4.,g);return vec4(r.x*.5,1.,r.y,length(sq1)*2.);}
  vec2 e=rot(-TAU/12.)*h/.8660254;vec2 r=star(rot(TAU/12.)*e,6.,g);return vec4(r.x*.8660254,2.,r.y,length(e));}
float strap(float d,float w){return smoothstep(w,w*.72,d);}
`;
const FS=`in vec2 uv;out vec4 o;uniform int uM;uniform float uPx;uniform int uOut;`+NOISE+PATTERN+`
float muqF(float u){float q=abs(u);return .30+.70*pow(max(0.,1.-pow(q,1.55)),.62);}
// courses of cut stone: returns distance to the nearest joint (metres), a number per block, the row
vec3 blocks(vec2 m,float H,float W,float nx,float ny,float sd){float r=floor(m.y/H);float rr=mod(r,ny);float x=m.x/W+h1(vec2(rr,sd))*.9;float k=floor(x);float d=9.;float id=0.;for(int i=-1;i<=1;i++){float a=k+float(i);float e0=a+(h1(vec2(mod(a,nx),rr+sd))-.5)*.42,e1=a+1.+(h1(vec2(mod(a+1.,nx),rr+sd))-.5)*.42;if(x>=e0&&x<e1){d=min(x-e0,e1-x)*W;id=mod(a,nx);}}float dy=min(mod(m.y,H),H-mod(m.y,H));return vec3(min(d,dy),h1(vec2(id*7.1+sd,rr*3.3)),rr);}
struct Mt{vec3 c;float r;float h;float m;};
Mt stone(vec3 base,vec2 p,float seed,float v){Mt t;float f=fbm(p*6.,vec2(6.)),g=fbm(p*31.+seed*3.,vec2(31.));vec2 pv=vor(p*34.,vec2(34.));float pit=smoothstep(.20,.06,pv.x)*smoothstep(.45,.6,f);float strat=vn(vec2(p.x*5.+f*2.,p.y*70.+seed*13.),vec2(5.,70.));f=mix(f,strat,.35);t.c=base*(.80+.40*f)*(1.+v);t.c*=mix(vec3(1.),vec3(1.05,.97,.86),fbm(p*3.+3.,vec2(3.)));t.c*=1.-.35*pit;t.h=f*.45+g*.55-pit*.5;t.r=.82+.1*g;t.m=0.;return t;}
Mt material(int M,vec2 u){Mt t;t.c=vec3(.5);t.r=.8;t.h=0.;t.m=0.;
  if(M==0||M==1){vec2 m=u*2.4;vec3 b=blocks(m,.3,.6,4.,8.,float(M)*5.);bool dk=M==1&&mod(b.z,2.)<.5;t=stone(dk?vec3(.165,.145,.13):(M==1?vec3(.70,.585,.42):vec3(.665,.555,.405)),u*2.4/2.4,b.y,(b.y-.5)*(dk?.35:.22));
    if(!dk&&b.y>.8)t.c*=vec3(1.0,.93,.82);float j=smoothstep(.0035,.0085,b.x);float bev=smoothstep(0.,.022,b.x);t.c=mix(vec3(.36,.32,.26)*(dk?.55:1.),t.c,j);t.h=t.h*.5+bev*.95;t.c*=.86+.14*bev;t.r=mix(.95,t.r-(dk?.18:0.),j);}
  else if(M==2){float a=fbm(u*4.,vec2(4.)),b=fbm(u*14.+4.,vec2(14.)),c=fbm(vec2(u.x*20.,u.y*60.),vec2(20.,60.));t.c=vec3(.79,.725,.62)*(.88+.22*a)*(.95+.1*b);t.c=mix(t.c,t.c*vec3(1.03,.94,.80),smoothstep(.45,.7,a));t.h=a*.9+b*.5+c*.22;t.r=.86;float cr=vor(u*5.+fbm(u*8.,vec2(8.))*.6,vec2(5.)).y-vor(u*5.+fbm(u*8.,vec2(8.))*.6,vec2(5.)).x;t.h-=.35*smoothstep(.03,.0,cr)*smoothstep(.55,.7,b);}
  else if(M==3){vec2 p=u*vec2(4.7320508,8.1961524);vec4 q=p4612(p,1.13);vec4 q2=p4612(p,.62);float w=.105;float s=strap(q.x,w),e=smoothstep(0.,.03,abs(q.x-w*.5));vec2 fv=vor(u*vec2(34.,59.),vec2(34.,59.));float leaf=smoothstep(.05,.30,fv.y-fv.x)*.8;leaf=mix(leaf,smoothstep(.03,.12,q2.x),.35);
    t.h=mix(leaf*.55,1.35+.18*e,s);t.c=vec3(.80,.73,.61)*(.9+.16*fbm(u*9.,vec2(9.)));t.c*=mix(vec3(.60,.50,.40)*(.75+.5*leaf),vec3(1.05,1.0,.94),s);t.r=.85;}
  else if(M==4){vec2 p=u*2.;vec4 q=p488(p,1.178);vec4 k=p488(p,.7854);float n=fbm(u*6.+q.y*3.,vec2(6.)),v=abs(fbm(u*5.+n*1.2,vec2(5.))*2.-1.);vec3 wht=vec3(.80,.77,.71)*(.92+.1*n),red=vec3(.45,.17,.115)*(.75+.6*n),blk=vec3(.10,.095,.10)*(.8+.6*n),och=vec3(.66,.46,.21)*(.8+.4*n),grn=vec3(.17,.29,.235)*(.7+.7*n);
    vec3 c=q.y<.5?(q.z>.5?(q.w<.36?och:red):wht):(q.z>.5?grn:wht);if(q.y<.5&&q.z>.5&&q.w<.40&&q.w>.345)c=wht;wht*=.0;c=mix(c,c*1.25+.03,smoothstep(.06,.0,v)*.5);float ln=min(q.x,1.);c=mix(c,blk,strap(ln,.052));float j=smoothstep(.0,.010,abs(ln-.055));t.c=c*mix(.7,1.,j);t.h=j*.45+.06*n;t.r=.30+.22*fbm(u*11.,vec2(11.))+.25*(1.-j);}
  else if(M==5){float w=fbm(u*3.,vec2(3.)),n=fbm(u*4.+w*1.6,vec2(4.)),v=pow(1.-abs(fbm(u*3.+vec2(n*1.3,w),vec2(3.))*2.-1.),9.),v2=pow(1.-abs(fbm(u*7.+n*2.,vec2(7.))*2.-1.),14.);t.c=vec3(.84,.82,.775)*(.90+.14*n);t.c=mix(t.c,vec3(.50,.49,.48),v*.55);t.c=mix(t.c,vec3(.62,.55,.44),v2*.35);t.h=.08*n;t.r=.24+.2*fbm(u*13.,vec2(13.));}
  else if(M==6){vec2 m=u*2.4;vec3 b=blocks(m,.4,.6,4.,6.,11.);t=stone(vec3(.19,.183,.178),u,b.y,(b.y-.5)*.5);float bev=smoothstep(0.,.05,b.x+.012*(vn(u*60.,vec2(60.))-.5));t.c=mix(vec3(.10,.09,.08),t.c,smoothstep(.004,.014,b.x));t.h=t.h*.55+sqrt(bev)*1.5;t.r=mix(.95,.50+.25*fbm(u*9.,vec2(9.)),bev);}
  else if(M==7){float pl=floor(u.x*8.);float x=fract(u.x*8.);float s=h1(vec2(pl,3.));vec2 q=vec2(u.x*46.+s*9.,u.y*3.+s*7.);float g=fbm(vec2(q.x+fbm(vec2(u.x*8.,u.y*4.),vec2(8.,4.))*3.,q.y),vec2(4096.,3.));float f=vn(vec2(u.x*340.,u.y*18.),vec2(340.,18.));t.c=mix(vec3(.155,.082,.042),vec3(.34,.195,.10),g)*(.8+.35*s)*(.88+.2*f);float e=min(x,1.-x);t.h=g*.6+f*.35+smoothstep(0.,.03,e)*1.;t.c*=.55+.45*smoothstep(0.,.03,e);t.r=.55+.2*f;}
  else if(M==8){vec2 p=u*vec2(4.7320508,8.1961524);vec4 q=p4612(p,1.18);float s=strap(q.x,.10),in_=strap(q.x,.035);float g=fbm(vec2(u.x*50.,u.y*5.)+q.y*7.+q.z*3.,vec2(50.,5.));vec3 wd=mix(vec3(.13,.065,.034),vec3(.30,.165,.085),g);if(q.z>.5)wd*=q.y<.5?1.35:1.1;float dot_=q.y<.5?smoothstep(.13,.11,q.w):0.;t.c=mix(wd,vec3(.17,.09,.045)*(.8+.4*g),s);t.c=mix(t.c,vec3(.74,.66,.50),in_);t.c=mix(t.c,vec3(.75,.67,.52),dot_*.9);float pan=smoothstep(.10,.24,q.x);t.h=mix(.35+pan*.75,1.1,s)-in_*.12+g*.12;t.r=mix(.42,.30,in_);}
  else if(M==9){vec2 p=u*2.;vec4 q=p488(p,1.178);float id=h1(floor(p*.5+.25)+q.yz*5.);float n=fbm(u*8.,vec2(8.));vec3 tq=vec3(.05,.42,.43),cb=vec3(.035,.10,.36),wh=vec3(.80,.78,.70),gd=vec3(.62,.40,.10);vec3 c=q.y<.5?(q.z>.5?(q.w<.34?gd:cb):tq):(q.z>.5?wh:tq);if(q.y<.5&&q.z>.5&&q.w<.385&&q.w>.325)c=wh;c*=.72+.5*n;c*=.9+.2*id;float s=strap(q.x,.060);c=mix(c,wh*(.88+.15*n),s);float gr=smoothstep(.0,.012,abs(q.x-.062));t.c=mix(vec3(.30,.27,.22),c,gr);t.h=gr*.6+.18*n;t.r=mix(.7,.10+.10*n,gr);}
  else if(M==10){vec2 K=vec2(150.,230.);vec2 q=(floor(u*K)+.5)/K;vec2 kf=abs(fract(u*K)-.5);vec2 m=(q-.5)*vec2(1.,1.533);float e=min(.5-abs(m.x),.7665-abs(m.y));vec3 red=vec3(.36,.045,.035),blu=vec3(.035,.07,.17),ivo=vec3(.70,.60,.42),grn=vec3(.09,.19,.11),gol=vec3(.60,.34,.09);vec3 c=red;
    if(e<.02)c=blu;else if(e<.026)c=ivo;else if(e<.10){float x=abs(m.x)>.5-.10?m.y:m.x;vec2 s=vec2(mod(x*16.+.5,1.)-.5,(e-.063)*16.);float a=min(max(abs(s.x),abs(s.y)),(abs(s.x)+abs(s.y))*.7071);c=a<.17?gol:(a<.30?ivo:blu);if(abs(s.x)>.46)c=red;}else if(e<.107)c=ivo;else if(e<.122)c=grn;else{vec4 p=p488(m*7.0,1.178);c=p.y<.5?(p.z>.5?(p.w<.3?gol:blu):red):(p.z>.5?grn:red*.8);if(p.x<.07)c=ivo*.9;float r=length(m*vec2(1.,.82));float a=atan(m.y*.82,m.x);float st=cos(mod(a+.3927,.7854)-.3927)*r;if(st<.265){vec4 w=p488(rot(.3927)*m*13.,1.178);c=w.y<.5?(w.z>.5?ivo:grn):(gol);if(w.x<.10)c=blu;if(st>.250)c=gol;}if(st<.10){c=st>.085?ivo:red;vec2 s=star(m/.085,8.,1.178);if(s.y>.5)c=st<.03?ivo:blu;}}
    float n=h1(floor(u*K));t.c=c*(.75+.4*n);t.h=(1.-max(kf.x,kf.y)*1.6)*.9+n*.4;t.c*=.75+.35*(1.-max(kf.x,kf.y)*2.);t.r=.96;}
  else if(M==11){vec2 q=u*vec2(210.,210.);float a=sin(q.x*3.14159),b=sin(q.y*3.14159);float ck=step(.5,fract((floor(q.x)+floor(q.y))*.5));float n=fbm(u*9.,vec2(9.));t.h=mix(abs(a),abs(b),ck)*.7+n*.4;t.c=vec3(.66,.61,.52)*(.86+.2*n)*(.82+.22*mix(abs(a),abs(b),ck));t.r=.95;}
  else if(M==12){float n=fbm(u*10.,vec2(10.));vec4 q=p488(u*8.,1.178);float en=strap(q.x,.09);vec2 v=vor(u*22.,vec2(22.));t.c=mix(vec3(.80,.56,.235),vec3(.62,.40,.15),n)*(1.-.45*en);t.h=v.x*.5-en*.55;t.r=.26+.22*n+.22*en;t.m=1.;}
  else if(M==13){vec2 p=u*vec2(4.7320508,8.1961524);vec4 q=p4612(p,1.13);float s=strap(q.x,.13),g=fbm(vec2(u.x*30.,u.y*8.),vec2(30.,8.));vec3 red=vec3(.36,.07,.04),blu=vec3(.03,.10,.24),gol=vec3(.68,.44,.14),grn=vec3(.05,.20,.15);vec3 c=q.y<.5?(q.z>.5?(q.w<.36?gol:blu):red):(q.y<1.5?grn:(q.z>.5?blu:red));if(q.w<.62&&q.w>.56&&q.y<.5&&q.z>.5)c=gol;t.c=mix(c,gol,s)*(.65+.55*g);t.h=s*1.2+g*.2;t.r=mix(.62,.38,s);t.m=s*.45;}
  else if(M==14){float x=u.x*2.-1.,f=muqF(x);float d=(u.y-f);float n=fbm(u*8.,vec2(8.));t.c=vec3(.82,.76,.65)*(.88+.2*n);float ed=smoothstep(.055,.035,abs(d+.02));vec3 blu=vec3(.05,.15,.33),gol=vec3(.70,.46,.15),red=vec3(.42,.10,.06);if(d<-.09){float v=u.y/f;float rib=abs(fract(x*2.5/(.35+.65*(1.-v*.6))+.5)-.5);t.c=mix(t.c,mix(blu,t.c,smoothstep(.10,.20,rib)),smoothstep(.45,.75,v)*.85);}else if(d>.02){t.c=mix(red,t.c,.35);}t.c=mix(t.c,gol,ed);float side=smoothstep(.93,.97,abs(x));t.c=mix(t.c,gol*.9,side*.8);t.h=ed*.6+n*.2;t.r=mix(.8,.4,ed);t.m=ed*.5;}
  else {float n=fbm(u*6.,vec2(6.)),b=fbm(u*30.,vec2(30.));t.c=vec3(.86)*(.86+.18*n)*(.95+.1*b);t.h=n*.5+b*.35;t.r=.5+.2*n;}
  return t;}
void main(){ if(uOut==0){Mt t=material(uM,uv);o=vec4(pow(clamp(t.c,0.,1.),vec3(1./2.2)),clamp(t.r,.04,1.));}
  else {Mt t=material(uM,uv);o=vec4(t.h,t.m,0.,1.);} }`;
const FN=`in vec2 uv;out vec4 o;uniform sampler2D uH;uniform float uPx;uniform float uK;void main(){vec2 e=vec2(uPx,0.);float l=textureLod(uH,fract(uv-e.xy),0.).r,r=textureLod(uH,fract(uv+e.xy),0.).r,d=textureLod(uH,fract(uv-e.yx),0.).r,u=textureLod(uH,fract(uv+e.yx),0.).r,c=textureLod(uH,uv,0.).r;
  vec3 n=normalize(vec3((l-r)*uK,(d-u)*uK,1.));float av=0.;for(int i=0;i<12;i++){float a=float(i)*.5236,q=(i&1)==1?9.:4.;av+=textureLod(uH,fract(uv+vec2(cos(a),sin(a))*uPx*q),0.).r;}av/=12.;float ao=clamp(1.-(av-c)*.75,.25,1.);o=vec4(n.xy*.5+.5,ao,textureLod(uH,uv,0.).g);}`;
export function makeTextures(G,S){ const {gl}=G, N=REP.length, lv=Math.log2(S)+1;
  const mk=f=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,f,S,S,N);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(G.aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,G.aniso.TEXTURE_MAX_ANISOTROPY_EXT,G.maxAniso);return t;};
  const alb=mk(gl.RGBA8),nrm=mk(gl.RGBA8), P=G.program(G.VS_FULL,FS), Q=G.program(G.VS_FULL,FN), h=G.tex2d(S,S,{f:gl.RG16F,fmt:gl.RG,min:gl.NEAREST,mag:gl.NEAREST}), hf=G.fbo(h), f=gl.createFramebuffer();
  // how strongly each height map bends the light
  const K=[2.6,2.6,1.6,5.5,.9,.5,3.2,1.8,3.0,1.1,1.6,1.3,1.2,1.8,1.2,.6].map(x=>x*S/1024);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  for(let i=0;i<N;i++){ G.use(P); G.set(P,{uM:i,uPx:1/S,uOut:0}); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,alb,0,i); gl.viewport(0,0,S,S); G.full();
    G.set(P,{uOut:1}); G.bind(hf); G.full(); G.use(Q); G.set(Q,{uPx:1/S,uK:K[i]}); G.tex(Q,'uH',0,h); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,nrm,0,i); gl.viewport(0,0,S,S); G.full(); }
  for(const t of [alb,nrm]){ gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.deleteFramebuffer(f); gl.deleteFramebuffer(hf); gl.deleteTexture(h); return {alb,nrm}; }
export const GLSL_NOISE=NOISE, GLSL_PATTERN=PATTERN;
