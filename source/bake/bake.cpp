// The same path tracer as bake.swift, for computers without a Mac graphics chip (needs Embree 4).  bake <dir> <samples> [bounces]
// g++ -O3 -march=native -std=c++17 bake.cpp -o baker -lembree4 -lpthread
// Slower than the Mac version, so it saves what it has every few minutes: the picture is usable early and only gets cleaner.
#include <embree4/rtcore.h>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>
typedef uint32_t uint;
struct V { float x,y,z; };
static inline V v(float x,float y,float z){ return {x,y,z}; }
static inline V operator+(V a,V b){ return {a.x+b.x,a.y+b.y,a.z+b.z}; }
static inline V operator-(V a,V b){ return {a.x-b.x,a.y-b.y,a.z-b.z}; }
static inline V operator-(V a){ return {-a.x,-a.y,-a.z}; }
static inline V operator*(V a,float s){ return {a.x*s,a.y*s,a.z*s}; }
static inline V operator*(V a,V b){ return {a.x*b.x,a.y*b.y,a.z*b.z}; }
static inline float dot(V a,V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
static inline V norm(V a){ return a*(1.f/std::sqrt(dot(a,a))); }
struct Att { V al; float w; V n; float pad; };          // w: 1/2 dome with star openings, -1 thin cloth or leaf
struct Tex { V p; uint at; V n; uint fl; };
struct Lamp { V p; float I,r,g,p0,p1; };
struct F4 { float x,y,z,w; };
static const float TAU=6.2831853f;
static inline uint pcg(uint &s){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
static inline float rnd(uint &s){ return float(pcg(s)>>8)*(1.f/16777216.f); }
static inline V rjit(uint &s){ float a=rnd(s),b=rnd(s),c=rnd(s); return norm(v(a*2-1+1e-4f,b*2-1+1e-4f,c*2-1+1e-4f)); }
static inline void basis(V n,V &a,V &b){ float s=n.z>=0?1.f:-1.f,q=-1.f/(s+n.z),c=n.x*n.y*q; a=v(1+s*n.x*n.x*q,s*c,-s*n.x); b=v(c,s+n.y*n.y*q,-n.y); }
static bool starHole(V p){ V q=p-v(16,6.2f,0); float th=std::atan2(q.y,std::sqrt(q.x*q.x+q.z*q.z)),ph=std::atan2(q.z,q.x); if(th>1.40f) return true;
  static const float T[4]={.42f,.70f,.95f,1.17f},C[4]={16,16,8,8},Z[4]={.060f,.056f,.056f,.046f},O[4]={0,.5f,0,.5f};
  for(int i=0;i<4;i++){ float st=TAU/C[i],a=ph/st-O[i]; a=(a-std::nearbyint(a))*st*std::cos(T[i]); float b=th-T[i]; a=std::fabs(a); b=std::fabs(b); if(std::min(std::max(a,b),(a+b)*.70711f)<Z[i]) return true; } return false; }
static void holes(const RTCFilterFunctionNArguments* a){ RTCRay* r=(RTCRay*)a->ray; for(uint i=0;i<a->N;i++){ if(a->valid[i]!=-1) continue;
  float t=RTCRayN_tfar(a->ray,a->N,i); V p=v(RTCRayN_org_x(a->ray,a->N,i)+RTCRayN_dir_x(a->ray,a->N,i)*t,RTCRayN_org_y(a->ray,a->N,i)+RTCRayN_dir_y(a->ray,a->N,i)*t,RTCRayN_org_z(a->ray,a->N,i)+RTCRayN_dir_z(a->ray,a->N,i)*t); if(starHole(p)) a->valid[i]=0; } (void)r; }
template<class T> static std::vector<T> load(const std::string&f){ std::ifstream s(f,std::ios::binary|std::ios::ate); if(!s){ fprintf(stderr,"cannot read %s\n",f.c_str()); exit(1); } size_t n=s.tellg(); s.seekg(0); std::vector<T> d(n/sizeof(T)); s.read((char*)d.data(),n); return d; }
static V cone(V l,float r,uint &s){ V a,b; basis(l,a,b); float q=std::sqrt(rnd(s))*r,f=TAU*rnd(s); return norm(l+a*(q*std::cos(f))+b*(q*std::sin(f))); }
static RTCScene scene; static std::vector<uint> ids[2];
static inline bool blocked(V o,V d,float tmax){ RTCRay r; r.org_x=o.x;r.org_y=o.y;r.org_z=o.z;r.dir_x=d.x;r.dir_y=d.y;r.dir_z=d.z;r.tnear=1e-4f;r.tfar=tmax;r.mask=-1;r.flags=0;r.time=0; if(tmax<=1e-4f) return false; rtcOccluded1(scene,&r); return r.tfar<0; }
int main(int c,char**w){ if(c<3){ fprintf(stderr,"bake <dir> <samples> [bounces]\n"); return 1; }
  std::string dir=std::string(w[1])+"/"; int spp=atoi(w[2]),bounces=c>3?atoi(w[3]):6; auto tri=load<float>(dir+"tri.bin"); auto at=load<Att>(dir+"att.bin"); auto tx=load<Tex>(dir+"texels.bin"); auto la=load<Lamp>(dir+"lamps.bin");
  std::ifstream mf(dir+"meta.json"); std::stringstream ms; ms<<mf.rdbuf(); std::string mt=ms.str(); int nsol=3+atoi(mt.c_str()+mt.find("\"groups\":")+9); size_t nt=tx.size(); uint nl=la.size();
  RTCDevice dev=rtcNewDevice(nullptr); scene=rtcNewScene(dev); rtcSetSceneBuildQuality(scene,RTC_BUILD_QUALITY_HIGH); rtcSetSceneFlags(scene,RTC_SCENE_FLAG_ROBUST);
  for(int g=0;g<2;g++){ for(uint i=0;i<at.size();i++) if((at[i].w>.5f)==(g==1)) ids[g].push_back(i); size_t n=ids[g].size(); RTCGeometry G=rtcNewGeometry(dev,RTC_GEOMETRY_TYPE_TRIANGLE); float* vb=(float*)rtcSetNewGeometryBuffer(G,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,12,n*3+1); uint* ib=(uint*)rtcSetNewGeometryBuffer(G,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,12,n);
    for(size_t k=0;k<n;k++){ memcpy(vb+k*9,&tri[size_t(ids[g][k])*9],36); for(int j=0;j<3;j++) ib[k*3+j]=k*3+j; } if(g){ rtcSetGeometryIntersectFilterFunction(G,holes); rtcSetGeometryOccludedFilterFunction(G,holes); } rtcCommitGeometry(G); rtcAttachGeometryByID(scene,G,g); rtcReleaseGeometry(G); }
  rtcCommitScene(scene);
  auto sky=[](float az,float el,float r){ float a=az*float(M_PI)/180,e=el*float(M_PI)/180; return F4{std::sin(a)*std::cos(e),std::sin(e),-std::cos(a)*std::cos(e),r}; }; F4 dl[2]={sky(215,48,.0065f),sky(112,14,.008f)};
  std::vector<F4> acc(nt*nsol,F4{0,0,0,0}); std::vector<float> bad(nt,0); const int per=16,dspp=4; int passes=std::max(1,spp/per); auto t0=std::chrono::steady_clock::now(); auto secs=[&]{ return std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count(); }; double saved=0;
  auto save=[&](int done){ float k=1.f/(done*per); std::ofstream f(dir+"light.tmp",std::ios::binary),h(dir+"bad.tmp",std::ios::binary); std::vector<float> b; const size_t N=1<<20; for(size_t i=0;i<acc.size()*4;i+=N){ size_t n=std::min(N,acc.size()*4-i); b.resize(n); for(size_t j=0;j<n;j++) b[j]=((float*)acc.data())[i+j]*k; f.write((char*)b.data(),n*4); } b.resize(nt); for(size_t j=0;j<nt;j++) b[j]=bad[j]*k; h.write((char*)b.data(),nt*4); f.close(); h.close(); if(!f||!h){ fprintf(stderr,"could not save\n"); return; } rename((dir+"light.tmp").c_str(),(dir+"light.bin").c_str()); rename((dir+"bad.tmp").c_str(),(dir+"bad.bin").c_str()); printf("saved at %d samples, %.0f s\n",done*per,secs()); fflush(stdout); };
  auto point=[&](size_t id,uint seed){ const Tex&t=tx[id]; uint s=uint(id)*1973u+seed*9277u+26699u; pcg(s); pcg(s); F4* sol=&acc[id*nsol]; bool probe=t.fl==2,two=t.fl==1; float back=0; auto add=[&](int g,V e,float w4){ F4&q=sol[g]; q.x+=e.x;q.y+=e.y;q.z+=e.z;q.w+=w4; };
    for(int k=0;k<per;k++){ V p=t.p,n=t.n; if(two&&rnd(s)<.5f) n=-n; V thr=v(1,1,1); if(!probe) p=p+n*.004f;
      for(int b=0;b<=bounces;b++){ bool first=b==0,pr=first&&probe;
        for(int q=0;q<2;q++){ V l=cone(v(dl[q].x,dl[q].y,dl[q].z),dl[q].w,s); float cs=pr?.25f:std::max(0.f,dot(n,l)); if(cs>0&&!blocked(p,l,200)) add(1+q,thr*cs,first?cs:0); }
        if(first){ if(k<dspp) for(uint i=0;i<nl;i++){ V c0=la[i].p-p; if(la[i].I/dot(c0,c0)<2e-4f) continue; V vv=c0+rjit(s)*la[i].r; float d2=std::max(dot(vv,vv),.02f),d=std::sqrt(d2); V l=vv*(1/d); float cs=pr?.25f:std::max(0.f,dot(n,l)); if(cs<=0) continue; float e=la[i].I*cs/d2*(float(per)/dspp); if(!blocked(p,l,d-la[i].r*1.6f-.01f)) add(3+int(la[i].g),v(e,e,e),e); } }
        else { float ws=0,wi[64]; for(uint i=0;i<nl;i++){ V vv=la[i].p-p; float d2=std::max(dot(vv,vv),.05f),cs=std::max(0.f,dot(n,vv)/std::sqrt(d2)); wi[i]=la[i].I*cs/d2; ws+=wi[i]; } if(ws>1e-5f){ float r=rnd(s)*ws; uint i=0; for(;i<nl-1;i++){ r-=wi[i]; if(r<=0) break; } V vv=la[i].p-p+rjit(s)*la[i].r; float d=std::sqrt(dot(vv,vv)); if(!blocked(p,vv*(1/d),d-la[i].r*1.6f-.01f)) add(3+int(la[i].g),thr*ws,0); } }
        if(b==bounces) break;
        V d; if(pr){ float z=rnd(s)*2-1,f=TAU*rnd(s),r=std::sqrt(std::max(0.f,1-z*z)); d=v(r*std::cos(f),r*std::sin(f),z); } else { V a,e; basis(n,a,e); float r=std::sqrt(rnd(s)),f=TAU*rnd(s); d=norm(a*(r*std::cos(f))+e*(r*std::sin(f))+n*std::sqrt(std::max(0.f,1-r*r))); }
        RTCRayHit h; h.ray.org_x=p.x;h.ray.org_y=p.y;h.ray.org_z=p.z;h.ray.dir_x=d.x;h.ray.dir_y=d.y;h.ray.dir_z=d.z;h.ray.tnear=1e-4f;h.ray.tfar=400;h.ray.mask=-1;h.ray.flags=0;h.ray.time=0;h.hit.geomID=RTC_INVALID_GEOMETRY_ID;h.hit.instID[0]=RTC_INVALID_GEOMETRY_ID; rtcIntersect1(scene,&h);
        if(h.hit.geomID==RTC_INVALID_GEOMETRY_ID){ if(d.y>-.02f) add(0,thr,first?1:0); break; }
        const Att&a=at[ids[h.hit.geomID][h.hit.primID]]; bool bk=dot(d,a.n)>0,thin=a.w<-.5f; if(bk&&!thin){ if(first) back+=1; break; }
        V gn=bk?-a.n:a.n; if(thin&&rnd(s)<.45f) gn=-gn; p=p+d*h.ray.tfar+gn*.002f; n=gn; thr=thr*a.al; if(b>1){ float q=std::max(thr.x,std::max(thr.y,thr.z)); if(q<.35f){ float pq=q/.35f; if(rnd(s)>pq) break; thr=thr*(1/pq); } }
      } } bad[id]+=back; };
  uint T=std::max(1u,std::thread::hardware_concurrency());
  for(int p=0;p<passes;p++){ std::atomic<size_t> next{0}; std::vector<std::thread> th; for(uint i=0;i<T;i++) th.emplace_back([&]{ for(;;){ size_t a=next.fetch_add(4096); if(a>=nt) break; for(size_t id=a,e=std::min(nt,a+4096);id<e;id++) point(id,p+1); } }); for(auto&x:th) x.join(); if(p==0){ printf("first %d samples took %.0f s\n",per,secs()); fflush(stdout); } if(p==passes-1||secs()-saved>300){ save(p+1); saved=secs(); } }
  printf("baked %zu points x %d samples, %d light sources, in %.0f s\n",nt,passes*per,nsol,secs()); }
