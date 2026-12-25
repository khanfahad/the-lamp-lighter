// Path tracer that computes how every light source reaches every surface.  bake <dir> <samples> [bounces]
import Foundation
import Metal
let dir=CommandLine.arguments[1], spp=Int(CommandLine.arguments[2])!, bounces=CommandLine.arguments.count>3 ? Int(CommandLine.arguments[3])! : 6
func load(_ n:String)->Data { try! Data(contentsOf: URL(fileURLWithPath: dir+"/"+n)) }
let src = """
#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal; using namespace raytracing;
struct Att { float4 al; float4 n; };            // al.w: 1/2 dome with star openings, -1 thin cloth or leaf
struct Tex { packed_float3 p; uint at; packed_float3 n; uint fl; };
struct Lamp { packed_float3 p; float I; float r; float g; float2 pad; };
struct U { uint start, spp, dspp, seed, nl, nsol, bounces, pad; float4 moon, sun; };
typedef primitive_acceleration_structure AS;
static uint pcg(thread uint &s){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
static float rnd(thread uint &s){ return float(pcg(s)>>8)*(1.0/16777216.0); }
static void basis(float3 n, thread float3 &a, thread float3 &b){ float s=n.z>=0?1.0:-1.0, q=-1.0/(s+n.z), c=n.x*n.y*q; a=float3(1.0+s*n.x*n.x*q,s*c,-s*n.x); b=float3(c,s+n.y*n.y*q,-n.y); }
static bool starHole(float3 p){ float3 q=p-float3(16.0,6.2,0.0); float th=atan2(q.y,length(q.xz)), ph=atan2(q.z,q.x); if(th>1.40) return true;
  const float T[4]={0.42,0.70,0.95,1.17}; const float C[4]={16,16,8,8}; const float Z[4]={0.060,0.056,0.056,0.046}; const float O[4]={0,0.5,0,0.5};
  for(int i=0;i<4;i++){ float st=6.2831853/C[i], a=ph/st-O[i]; a=(a-round(a))*st*cos(T[i]); float b=th-T[i]; a=abs(a); b=abs(b); if(min(max(a,b),(a+b)*0.70711)<Z[i]) return true; } return false; }
struct Hit { bool ok; float t; uint id; bool back; };
static Hit trace(AS as, device const Att* at, float3 o, float3 d, float tmax, bool any){ Hit h; h.ok=false; h.t=0; h.back=false; h.id=0; float t0=1e-4; intersector<triangle_data> it; it.assume_geometry_type(geometry_type::triangle); it.force_opacity(forced_opacity::opaque); it.set_triangle_front_facing_winding(winding::counterclockwise);
  for(int k=0;k<6;k++){ ray r(o,d,t0,tmax); auto x=it.intersect(r,as); if(x.type==intersection_type::none) return h; float w=at[x.primitive_id].al.w; if(w>0.5 && starHole(o+d*x.distance)){ t0=x.distance+2e-3; continue; } h.ok=true; h.t=x.distance; h.id=x.primitive_id; h.back=dot(d,at[x.primitive_id].n.xyz)>0; return h; } return h; }
static float3 cone(float3 l, float r, thread uint &s){ float3 a,b; basis(l,a,b); float q=sqrt(rnd(s))*r, f=6.2831853*rnd(s); return normalize(l+a*q*cos(f)+b*q*sin(f)); }
kernel void bake(AS as [[buffer(0)]], device const Att* at [[buffer(1)]], device const Tex* tx [[buffer(2)]], device const Lamp* la [[buffer(3)]], constant U& u [[buffer(4)]], device float4* acc [[buffer(5)]], device float* bad [[buffer(6)]], uint gid [[thread_position_in_grid]]){
  uint id=u.start+gid; Tex t=tx[id]; uint s=id*1973u+u.seed*9277u+26699u; pcg(s); pcg(s); float4 sol[16]; for(uint i=0;i<u.nsol;i++) sol[i]=0; float back=0; bool probe=t.fl==2, two=t.fl==1; float3 P0=float3(t.p), N0=float3(t.n);
  for(uint k=0;k<u.spp;k++){
    float3 p=P0,n=N0; if(two&&rnd(s)<0.5) n=-n; float3 thr=1; if(!probe) p+=n*0.004;
    for(uint b=0;b<=u.bounces;b++){
      bool first=b==0, pr=first&&probe;
      // moon and sun
      for(int q=0;q<2;q++){ float4 L=q==0?u.moon:u.sun; float3 l=cone(L.xyz,L.w,s); float c=pr?0.25:max(0.0,dot(n,l)); if(c>0){ Hit h=trace(as,at,p,l,200,true); if(!h.ok){ float3 e=thr*c; sol[1+q].xyz+=e; if(first) sol[1+q].w+=c; } } }
      // lamps: all of them for the first point, one well-chosen lamp afterwards
      if(first){ if(k<u.dspp){ float w=float(u.spp)/float(u.dspp); for(uint i=0;i<u.nl;i++){ float3 lp=float3(la[i].p); float3 c0=lp-p; float d0=dot(c0,c0); if(la[i].I/d0<2e-4) continue; float3 j=normalize(float3(rnd(s),rnd(s),rnd(s))*2-1+1e-4)*la[i].r; float3 v=c0+j; float d2=max(dot(v,v),0.02), d=sqrt(d2); float3 l=v/d; float c=pr?0.25:max(0.0,dot(n,l)); if(c<=0) continue; float e=la[i].I*c/d2; Hit h=trace(as,at,p,l,d-la[i].r*1.6-0.01,true); if(!h.ok){ int g=3+int(la[i].g); sol[g]+=float4(e,e,e,e)*w; } } } }
      else { float ws=0; float wi[64]; for(uint i=0;i<u.nl;i++){ float3 v=float3(la[i].p)-p; float d2=max(dot(v,v),0.05); float c=max(0.0,dot(n,v)/sqrt(d2)); wi[i]=la[i].I*c/d2; ws+=wi[i]; } if(ws>1e-5){ float r=rnd(s)*ws; uint i=0; for(;i<u.nl-1;i++){ r-=wi[i]; if(r<=0) break; } float3 v=float3(la[i].p)-p+normalize(float3(rnd(s),rnd(s),rnd(s))*2-1+1e-4)*la[i].r; float d=length(v); Hit h=trace(as,at,p,v/d,d-la[i].r*1.6-0.01,true); if(!h.ok) sol[3+int(la[i].g)].xyz+=thr*ws; } }
      if(b==u.bounces) break;
      float3 d; if(pr){ float z=rnd(s)*2-1,f=6.2831853*rnd(s),r=sqrt(max(0.0,1-z*z)); d=float3(r*cos(f),r*sin(f),z); } else { float3 a,c; basis(n,a,c); float r=sqrt(rnd(s)),f=6.2831853*rnd(s); d=normalize(a*r*cos(f)+c*r*sin(f)+n*sqrt(max(0.0,1-r*r))); }
      Hit h=trace(as,at,p,d,400,false); if(!h.ok){ if(d.y>-0.02) sol[0].xyz+=thr; if(first&&d.y>-0.02) sol[0].w+=1; break; }
      Att a=at[h.id]; bool thin=a.al.w<-0.5; if(h.back&&!thin){ if(first) back+=1; break; }
      float3 gn=h.back?-a.n.xyz:a.n.xyz; if(thin&&rnd(s)<0.45) gn=-gn; p=p+d*h.t+gn*0.002; n=gn; thr*=a.al.xyz; if(b>1){ float q=max(thr.x,max(thr.y,thr.z)); if(q<0.35){ float pq=q/0.35; if(rnd(s)>pq) break; thr/=pq; } }
    } }
  for(uint i=0;i<u.nsol;i++) acc[id*u.nsol+i]+=sol[i]; bad[id]+=back; }
"""
let dev=MTLCreateSystemDefaultDevice()!, q=dev.makeCommandQueue()!
let lib=try! dev.makeLibrary(source:src,options:nil), ps=try! dev.makeComputePipelineState(function:lib.makeFunction(name:"bake")!)
func buf(_ d:Data)->MTLBuffer { d.withUnsafeBytes{ dev.makeBuffer(bytes:$0.baseAddress!,length:d.count,options:.storageModeShared)! } }
let meta=try! JSONSerialization.jsonObject(with:load("meta.json")) as! [String:Any]
let tri=load("tri.bin"), tb=buf(tri), ab=buf(load("att.bin")), xd=load("texels.bin"), xb=buf(xd), ld=load("lamps.bin"), lb=buf(ld)
let nt=xd.count/32, nl=ld.count/32, nsol=3+(meta["groups"] as! Int)
let g=MTLAccelerationStructureTriangleGeometryDescriptor(); g.vertexBuffer=tb; g.vertexStride=12; g.triangleCount=tri.count/36; g.opaque=true
let ad=MTLPrimitiveAccelerationStructureDescriptor(); ad.geometryDescriptors=[g]; let sz=dev.accelerationStructureSizes(descriptor:ad)
let acc=dev.makeAccelerationStructure(size:sz.accelerationStructureSize)!, sb=dev.makeBuffer(length:sz.buildScratchBufferSize,options:.storageModePrivate)!
do { let c=q.makeCommandBuffer()!, e=c.makeAccelerationStructureCommandEncoder()!; e.build(accelerationStructure:acc,descriptor:ad,scratchBuffer:sb,scratchBufferOffset:0); e.endEncoding(); c.commit(); c.waitUntilCompleted() }
let out=dev.makeBuffer(length:nt*nsol*16,options:.storageModeShared)!, bad=dev.makeBuffer(length:nt*4,options:.storageModeShared)!
struct U { var start:UInt32=0,spp:UInt32=0,dspp:UInt32=0,seed:UInt32=0,nl:UInt32=0,nsol:UInt32=0,bounces:UInt32=0,pad:UInt32=0; var moon=SIMD4<Float>(), sun=SIMD4<Float>() }
func sky(_ az:Float,_ el:Float,_ r:Float)->SIMD4<Float>{ let a=az * .pi/180,e=el * .pi/180; return SIMD4<Float>(sin(a)*cos(e),sin(e),-cos(a)*cos(e),r) }
var u=U(); u.nl=UInt32(nl); u.nsol=UInt32(nsol); u.bounces=UInt32(bounces); u.moon=sky(215,48,0.0065); u.sun=sky(112,14,0.008)
let per=16, chunk=262144, passes=max(1,spp/per); u.spp=UInt32(per); u.dspp=UInt32(max(1,per/4)); let t0=Date()
for p in 0..<passes { u.seed=UInt32(p+1); var s=0; while s<nt { autoreleasepool { let n=min(chunk,nt-s); u.start=UInt32(s); let c=q.makeCommandBuffer()!, e=c.makeComputeCommandEncoder()!; e.setComputePipelineState(ps); e.setAccelerationStructure(acc,bufferIndex:0); e.setBuffer(ab,offset:0,index:1); e.setBuffer(xb,offset:0,index:2); e.setBuffer(lb,offset:0,index:3); e.setBytes(&u,length:MemoryLayout<U>.stride,index:4); e.setBuffer(out,offset:0,index:5); e.setBuffer(bad,offset:0,index:6); e.useResource(acc,usage:.read)
      e.dispatchThreads(MTLSize(width:n,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(128,ps.maxTotalThreadsPerThreadgroup),height:1,depth:1)); e.endEncoding(); c.commit(); c.waitUntilCompleted(); if c.status == .error { print("GPU error",c.error as Any); exit(2) }; s+=n } } }
let k=1/Float(passes*per), o=out.contents().bindMemory(to:Float.self,capacity:nt*nsol*4), b=bad.contents().bindMemory(to:Float.self,capacity:nt); for i in 0..<(nt*nsol*4) { o[i]*=k }; for i in 0..<nt { b[i]*=k }
try! Data(bytes:out.contents(),count:nt*nsol*16).write(to:URL(fileURLWithPath:dir+"/light.bin")); try! Data(bytes:bad.contents(),count:nt*4).write(to:URL(fileURLWithPath:dir+"/bad.bin"))
print("baked \(nt) points x \(passes*per) samples, \(nsol) light sources, in \(Int(Date().timeIntervalSince(t0))) s")
