// The System camera flight, drawn live. Blender renders of the instrument are projected back onto
// its real geometry: every pixel finds the same point of the surface in the two nearest renders,
// checks that it was visible there, and blends the two. The camera can stop anywhere between two
// renders, so motion runs at the refresh rate of the display instead of stepping through frames.
// The path and the moving parts mirror source/scripts/system-flight/flight.py exactly.

export const PER=12, KEYS=7*PER+1, PACK=6;              // twelve steps to a move, evenly spaced along the path
// The renders that exist: every step where parts move, every second one where only the camera does.
export const RENDERS=Array.from({length:KEYS},(_,n)=>n).filter(n=>n%2===0 || n<24 || n>60);
// target xyz, rotation wxyz, distance, lens: the eight cameras of Nexera-IC-Studio.blend
const POSES=[
  [-58.1897,0,264.43674,.76227206,.61945963,.1183413,.14562413,1533.0902,68],
  [-271.10715,0,126.84836,.82945746,.54190463,-.07406945,-.11337317,719.80884,69],
  [-42.69356,0,187.30652,.73429489,.67763788,.02727983,.02956069,457.94957,47],
  [24.54156,0,258.76068,.75703281,.65037096,.04079422,.04748454,764.6584,49],
  [-53.0851,0,378.41144,.73471481,.67395616,-.05226197,-.05697352,390.09484,72],
  [76.48302,0,115.20368,.7379669,.67377865,.02547214,.02789876,339.36488,72],
  [131.89128,0,247.15309,.73576117,.6772396,-.00096887,-.00105259,1364.67924,72],
  [60.26605,0,265.58856,.76248825,.62283784,.11081636,.13566321,1880.95498,68]];
const WIDE=105*Math.PI/180, SQUARE=88*Math.PI/180, DUAL_FROM=5.04;
const NEAR=20, FAR=30000, ASPECT=1.25;

export const ease=u=>u*u*u*(u*(u*6-15)+10);
export function easeInverse(e){
  let lo=0,hi=1;
  for(let i=0;i<40;i++){const m=(lo+hi)/2; if(ease(m)<e)lo=m; else hi=m}
  return (lo+hi)/2;
}
const seg=(a,b,u)=>ease(Math.min(1,Math.max(0,(u-a)/(b-a))));
export const keyAt=n=>n>=KEYS-1?7:Math.floor(n/PER)+easeInverse(n%PER/PER);
/* Flight position (0–7) → position among the renders (0–84). */
export const pathAt=g=>g>=7?KEYS-1:(Math.floor(g)+ease(g-Math.floor(g)))*PER;

/* ---------- 4 × 4 matrices, column-major ---------- */
function mul(a,b){
  const o=new Float64Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}
  return o;
}
const move=(x,y)=>new Float64Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,0,1]);
function turn(x,y,a){
  const c=Math.cos(a), s=Math.sin(a);
  return new Float64Array([c,s,0,0, -s,c,0,0, 0,0,1,0, x-c*x+s*y, y-s*x-c*y, 0,1]);
}
/* World → clip for a camera with rotation q that looks at t from distance d, leaning around t. */
function aim(t,q,d,lens,yaw,pitch){
  const [qw,x,y,z]=q;
  let X=[1-2*(y*y+z*z),2*(x*y+qw*z),2*(x*z-qw*y)], Y=[2*(x*y-qw*z),1-2*(x*x+z*z),2*(y*z+qw*x)], Z=[2*(x*z+qw*y),2*(y*z-qw*x),1-2*(x*x+y*y)];
  if(yaw||pitch){
    const c=Math.cos(yaw), s=Math.sin(yaw), spin=v=>[c*v[0]-s*v[1],s*v[0]+c*v[1],v[2]];
    X=spin(X); Y=spin(Y); Z=spin(Z);
    const cp=Math.cos(pitch), sp=Math.sin(pitch), y0=Y, z0=Z;
    Y=y0.map((v,i)=>v*cp+z0[i]*sp); Z=z0.map((v,i)=>v*cp-y0[i]*sp);
  }
  const p=t.map((v,i)=>v+Z[i]*d), dt=v=>-(v[0]*p[0]+v[1]*p[1]+v[2]*p[2]);
  const view=new Float64Array([X[0],Y[0],Z[0],0, X[1],Y[1],Z[1],0, X[2],Y[2],Z[2],0, dt(X),dt(Y),dt(Z),1]);
  const f=2*lens/36;
  const m=mul(new Float64Array([f,0,0,0, 0,f*ASPECT,0,0, 0,0,(FAR+NEAR)/(NEAR-FAR),-1, 0,0,2*FAR*NEAR/(NEAR-FAR),0]),view);
  m.eye=p;
  return m;
}
/* World → clip for the camera at flight position g, leaning around what it looks at. Returns the eye too. */
function camera(g,yaw=0,pitch=0){
  const k=Math.min(6,Math.floor(g)), u=ease(g-k), A=POSES[k], B=POSES[k+1];
  const t=[0,1,2].map(i=>A[i]+(B[i]-A[i])*u);
  let dot=0; for(let i=3;i<7;i++)dot+=A[i]*B[i];
  const w=Math.acos(Math.min(1,Math.abs(dot))), sn=Math.sin(w), sign=dot<0?-1:1;
  const a=sn<1e-5?1-u:Math.sin((1-u)*w)/sn, b=(sn<1e-5?u:Math.sin(u*w)/sn)*sign;
  let q=[3,4,5,6].map(i=>A[i]*a+B[i]*b);
  const n=Math.hypot(...q); q=q.map(v=>v/n);
  const span=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
  const d=Math.exp(Math.log(A[7])*(1-u)+Math.log(B[7])*u)*(1+Math.min(.7,1.1*span/(A[7]+B[7]))*Math.sin(Math.PI*u));
  return aim(t,q,d,A[8]+(B[8]-A[8])*u,yaw,pitch);
}
/* Where each moving part is at g: body, drawer, panel, oven door, IC-150D, its panel, its oven door, studio. */
export function parts(g){
  const shut=1-seg(6.05,6.85,g), open=seg(1.12,1.72,g)*shut, slide=move(460*(1-seg(5.05,5.78,g)),0), rest=move(0,0);
  return [rest, move(0,-182*seg(.15,.95,g)*(1-seg(1.02,1.5,g))), turn(-125,3,-WIDE*open), turn(125,4,SQUARE*open),
    slide, mul(slide,turn(141,3,-SQUARE*shut)), mul(slide,turn(391,4,WIDE*shut)), rest];
}
/* One world → clip matrix per part, or null for a part that is not in the scene yet. `lens` maps the
   5 : 4 frame of the camera onto a larger or shifted picture. */
export function matrices(g,lens=null,yaw=0,pitch=0){
  const cam=camera(g,yaw,pitch), vp=lens?mul(lens,cam):cam;
  const out=parts(g).map((m,i)=>i>=4 && i<=6 && g<DUAL_FROM ? null : new Float32Array(mul(vp,m)));
  out.eye=cam.eye; out.vp=vp;
  return out;
}
const lensOf=(sx,sy,cx,cy)=>new Float64Array([sx,0,0,0, 0,sy,0,0, 0,0,1,0, cx,cy,0,1]);
// Every render comes twice from the same camera: the 5 : 4 frame, and its surroundings, which reach
// 2.4 half-widths left, 1.5 right and 1.5 half-heights up and down.
export const FIELD={cx:-.45, span:1.95, v:1.5};
const WIDE_LENS=lensOf(1/FIELD.span,1/FIELD.v,-FIELD.cx/FIELD.span,0);

/* ---------- the two scenes ---------- */
// What createFlight needs to know about a scene: its files, which renders exist, and where the camera
// and the moving parts are. Positions run 0–7 for System and 0–1 for the opening.
export const SYSTEM=()=>({mesh:'flight-mesh.bin', pack:n=>'flight-'+String(n+1).padStart(2,'0')+'.bin?v=6', renders:RENDERS, perPack:PACK, last:KEYS-1,
  pathAt, keyAt, matrices, flow:true, room:innerWidth<=900?8:10});
/* The opening: thirteen views along the move from the closed system to the open tray
   (Nexera-IC-Drawer-Motion.blend). The path comes with the mesh, eight samples from view to view. */
export function OPENING(){
  let path=[];
  const last=12;
  function at(g,lens=null,yaw=0,pitch=0){
    const x=Math.min(1,Math.max(0,g))*(path.length-1), i=Math.min(path.length-2,Math.floor(x)), f=x-i;
    const r=path[i].map((v,k)=>v+(path[i+1][k]-v)*f), q=r.slice(3,7), n=Math.hypot(...q), [w,a,b,c]=q.map(v=>v/n);
    const Z=[2*(a*c+w*b),2*(b*c-w*a),1-2*(a*a+b*b)], d=(r[1]+100)/Z[1];      // to the plane just in front of the system
    const cam=aim(r.slice(0,3).map((v,k)=>v-Z[k]*d),[w,a,b,c],d,r[7],yaw,pitch), vp=lens?mul(lens,cam):cam;
    const out=Array(8).fill(null);
    out[0]=out[7]=new Float32Array(vp); out[1]=new Float32Array(mul(vp,move(0,r[8])));
    out.eye=cam.eye; out.vp=vp;
    return out;
  }
  return {mesh:'opening-mesh.bin', pack:n=>'opening-'+String(n+1).padStart(2,'0')+'.bin', renders:Array.from({length:last+1},(_,n)=>n), perPack:5, last,
    pathAt:g=>g*last, keyAt:n=>n/last, matrices:at, flow:false, room:6, header:h=>{path=h.path}};
}

/* ---------- shaders ---------- */
const DEPTH_VS=`#version 300 es
layout(location=0) in vec3 p; uniform vec4 box; uniform mat4 now;
void main(){ gl_Position=now*vec4(box.xyz+p*box.w,1.); }`;
const DEPTH_FS=`#version 300 es
precision mediump float; void main(){}`;
const VS=`#version 300 es
layout(location=0) in vec3 p; uniform vec4 box; uniform mat4 now,atA,atB; out vec4 a,b;
void main(){ vec4 q=vec4(box.xyz+p*box.w,1.); gl_Position=now*q; a=atA*q; b=atB*q; }`;
// The studio backdrop on its own, with the instrument cut out: rgb × coverage, coverage in alpha.
// Its mip levels fill the cut-out from the surroundings.
const BACK_FS=`#version 300 es
precision highp float; uniform sampler2D colA; uniform float keep; uniform vec2 texel; out vec4 o;
void main(){ o=keep*vec4(textureLod(colA,gl_FragCoord.xy*texel,2.).rgb,1.); }`;
const FS=`#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D colA,colB,depA,depB,wideA,wideB,wdepA,wdepB,backA,backB;
uniform float mixing,studio; uniform vec2 has,texel,wtexel;
in vec4 a,b; out vec4 o;
const vec2 FIELD=vec2(${FIELD.span},${FIELD.v.toFixed(1)}); const float SHIFT=${FIELD.cx};
float dist(sampler2D d,vec2 uv){ float z=textureLod(d,uv,0.).r*2.-1.; return ${(2*FAR*NEAR).toFixed(1)}/(${(FAR+NEAR).toFixed(1)}-z*${(FAR-NEAR).toFixed(1)}); }
// How much of a small neighbourhood around uv shows this surface, rather than something in front of it.
float seen(sampler2D d,inout vec2 uv,float w,float slope,vec2 px){
  float limit=w-max(.8,w*.0022)-(1.5+studio)*slope, n=0.; vec2 clear=vec2(0.);
  if(dist(d,uv)<limit) return 0.;
  for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; float s=step(limit,dist(d,uv+k*(1.1+.7*studio)*px)); n+=s; clear+=s*k; }
  // Backdrop right beside the instrument has its edge mixed in: step just clear of it.
  if(studio>.5){ if(n>3.5) return 1.; if(n<.5) return 0.; uv+=clear*1.5*px; return dist(d,uv)<limit ? 0. : .1; }
  return .01+.99*n*n/16.;
}
float inside(vec2 uv,float soft){ vec2 e=min(uv,1.-uv); return smoothstep(0.,soft,min(e.x,e.y)); }
vec4 backdrop(sampler2D t,vec2 uv,float weight){
  vec4 sum=vec4(0.); float left=1.;
  for(int l=1;l<8;l++){ vec4 c=textureLod(t,uv,float(l)); float k=left*smoothstep(.55,.95,c.a); if(l==7)k=left; sum+=k*vec4(c.rgb/max(c.a,.001),1.); left-=k; }
  return sum*weight;
}
// Color × weight and weight that one render offers for this point: its sharp frame where that covers
// the point, its surroundings elsewhere.
vec4 offer(sampler2D col,sampler2D dep,sampler2D wide,sampler2D wdep,vec4 c,float on,out vec2 uw){
  vec2 p=c.xy/c.w; float fall=fwidth(c.w), cap=c.w*.02;
  // How much the depth changes across one pixel of each render, not of the screen: for the floor,
  // which is seen at a shallow angle and would shade itself otherwise.
  vec2 per=studio*fall/max(fwidth(p),vec2(1e-6));
  float slope=max(fall,min(cap,max(per.x*texel.x,per.y*texel.y)*2.)), wslope=max(fall,min(cap,max(per.x*wtexel.x*FIELD.x,per.y*wtexel.y*FIELD.y)*2.));
  vec2 ui=p*.5+.5; uw=(p-vec2(SHIFT,0.))/FIELD*.5+.5;
  vec2 gx=dFdx(p)*.5, gy=dFdy(p)*.5;
  if(on<.5||c.w<${NEAR}.) return vec4(0.);
  float sharp=inside(ui,.05); vec4 sum=vec4(0.);
  if(sharp>0.){ vec2 uv=ui; float v=sharp*seen(dep,uv,c.w,slope,texel); sum+=vec4(textureGrad(col,uv,gx,gy).rgb,1.)*v; }
  if(sharp<1.){ vec2 uv=uw; float v=(1.-sharp)*inside(uw,.05)*seen(wdep,uv,c.w,wslope,wtexel); sum+=vec4(textureGrad(wide,uv,gx/FIELD,gy/FIELD).rgb,1.)*v; }
  return sum;
}
void main(){
  vec2 ua,ub;
  // Even right at one render, the next keeps a sliver of a say, to fill what the first cannot see.
  float m=clamp(mixing,.02,.98);
  vec4 sum=offer(colA,depA,wideA,wdepA,a,has.x,ua)*(1.-m)+offer(colB,depB,wideB,wdepB,b,has.y,ub)*m;
  vec3 col=sum.rgb/max(sum.a,1e-6); float sure=smoothstep(0.,.004,sum.a);
  if(sure<1.){
    // A sliver that neither render shows: take the nearer one, softened, rather than leave a hole.
    ua=clamp(ua,.01,.99); ub=clamp(ub,.01,.99);
    vec3 spare=studio>.5 ? (backdrop(backA,ua,1.-mixing)+backdrop(backB,ub,mixing)).rgb
      : mix(textureLod(wideA,ua,2.5).rgb,textureLod(wideB,ub,2.5).rgb,mixing);
    col=mix(spare,col,sure);
  }
  o=vec4(col,1.);
}`;

/* ---------- the flow through the tubing ---------- */
// Centre lines of the model's own tubing, in flow order (tubes.py): degasser → pump A → pump B →
// purge valve → six-port valve → pre-heater → guard and column → suppressor → cell → out.
const LEGS=[
  [-93,18,81,-93,14,54.9,-94,13.4,50.7,-95.7,13.1,49,-98.4,13,48.1,-106.6,13,48.1,-110.2,13.3,49.7,-111.9,13.9,53.3,-112,32.9,170.1,-111,33.6,174.3,-108.1,33.9,176.6,-92.4,34,177.1,-88.8,34,178.8,-87.1,34,182.4,-87,34,201],
  [-87,34,266,-86.6,34,279.1,-85.2,34,281.2,-83.1,34,282.6,-80,34,283,-56,34,283,-52.9,34,282.6,-50.5,34,281.3,-49,34,279.1,-48.1,34,276.1,-38.9,34,200.9,-38,34,197.9,-36.5,34,195.7,-32.7,34,194.1,-14.9,34,194.1,-13,34,195,-12.2,34,196.2,-12,34,202],
  [-12,34,265,-11.9,34,276.6,-11,34,279.3,-9.3,34,281,-5,34,282,7.6,34,281.9,10.3,34.1,281,12.6,34.3,278.1,13,34.5,275,12.9,40.6,182.3,11.2,40.9,178.7,7.6,41,177.1,-29,41,177],
  [-50,40,144,-49.9,40,124.4,-48.2,40,120.8,-44.6,40,119.1,-30.9,39.8,118.6,-28.8,39.1,117.5,-27.4,38.1,115.6,-27,36.6,112.9,-27,16,76],
  [37,54,376,37,35,376,37.4,33.2,376,39.3,32,376,45.8,32,375.6,47,32,373.7,47,32,369],
  [47,32,299,47.1,32,81.4,48.7,31.7,77.8,52.3,31.2,76.1,69.5,28.5,76.4,71.5,28.2,77.6,72.6,28.1,79.5,73,28,89],
  [73,28,99,73,28,398],
  [73,28,410,73.1,28,419.5,74,28,422.2,75.8,28,424,80.2,28,425,89.1,28,424.9,92.5,28,423.7,94.7,28,421.5,96,28,416,95.9,28,389.9,94.7,27.9,386.5,93.8,27.9,385.2,90.9,27.7,383.6,87,27.5,383,6.6,23.2,383.1,6,24.1,384,5.9,35.8,394.4,5.4,37.2,395.6,3.8,39.3,397.5,2.5,40.1,398.2,-0.9,40.9,398.9,-12.1,41.1,398.9,-15.5,41.9,398.1,-17.7,43.5,396.6,-18.9,46,394.2,-19,63,378],
  [-4,36,352,7.3,36,352,11.4,35.7,352.9,13.6,34.7,355.5,14.1,32.2,361.9,15.1,31.4,364,17.3,31,364.9,21.3,31.6,365,22.4,32.7,365,23,35.3,365,23,57,365],
  [23,57,353,23.1,35.6,353,23.8,33.3,353,26.4,31.4,353,29,31,353,91.9,31,353,95.3,31,352,97.4,31,349.2,98.6,31,344.9,99,31,340.9,99,31,217.9,98.5,31,214.1,95.8,31,207.8,95,31,204.1,95,31,167],
  [95,31,97,95,31,63,94.6,31,60.4,93.5,31,58.5,91.6,31,57.4,89,31,57,46.6,31,57.1,43.5,31,58.5,42.1,31,61.6,42.1,31.4,92.7,42.2,32.4,94.8,42.7,35.4,96.9,45,49,100]];
const COLUMN_LEG=6, SAMPLE_LEG=4, CELL=[95,21,132], TWIN=266;   // the IC-150D repeats the IC-150 266 mm to the right
const SPEED=150;                                       // mm a second on screen
const WARM=['#ffe08a','#ffc46b','#ffa25a','#ff8a66','#ff7a86','#f08ad0'];
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
/* Points, tangents and distance along the path, with short gaps where the liquid is inside a part. */
export function flowPath(){
  const points=[], start=[], end=[];
  let s=0;
  LEGS.forEach((l,i)=>{
    const P=[]; for(let j=0;j<l.length;j+=3)P.push(l.slice(j,j+3));
    start.push(s);
    P.forEach((p,j)=>{
      const a=P[Math.max(0,j-1)], b=P[Math.min(P.length-1,j+1)], d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1;
      if(j) s+=Math.hypot(p[0]-P[j-1][0],p[1]-P[j-1][1],p[2]-P[j-1][2]);
      points.push({p,t:[0,1,2].map(k=>(b[k]-a[k])/d),s,column:i===COLUMN_LEG,first:!j});
    });
    end.push(s);
    s+=i===9?70:40;
  });
  return {points,start,end,length:end[end.length-1],cell:end[9]+35,enter:start[SAMPLE_LEG]-30};
}
/* Where each ion band is, `t` seconds after injection: carried by the eluent, slowed in the column by
   its own retention. `times` are retention times in minutes; 2.7 min is the void time (EPA 300.1). */
export function bandAlong(path,t,time){
  const a=path.start[COLUMN_LEG], b=path.end[COLUMN_LEG], hold=(time/2.7)*(b-a)/SPEED, ta=(a-path.enter)/SPEED;
  if(t<ta) return path.enter+t*SPEED;
  if(t<ta+hold) return a+(b-a)*(t-ta)/hold;
  return b+(t-ta-hold)*SPEED;
}
const FLOW_VS=`#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 t; layout(location=2) in vec3 e;   // e: side, distance, column
uniform mat4 now; uniform vec3 eye,shift; out vec3 v;
void main(){
  vec3 q=p+shift, look=normalize(eye-q), side=normalize(cross(t,look));
  q+=side*e.x*mix(5.,6.,e.z)+look*mix(2.4,7.5,e.z);
  v=e; gl_Position=now*vec4(q,1.);
}`;
const FLOW_FS=`#version 300 es
precision highp float; in vec3 v; out vec4 o;
uniform float time,show,quiet; uniform vec3 eluent; uniform vec3 band[7]; uniform vec3 tint[7]; uniform int count;   // band: distance, width, strength
void main(){
  float x=abs(v.x), tube=1.-v.z;
  float core=mix(1.-smoothstep(.17,.28,x),1.-smoothstep(.78,1.,x),v.z), halo=tube*exp(-x*x*9.)*(1.-x);
  float pulse=pow(.5+.5*cos((v.y-time*${SPEED}.)*.1366),5.), calm=smoothstep(quiet-20.,quiet+20.,v.y);
  vec3 col=mix(eluent,vec3(.55,.66,.76),calm*.8);
  float e=mix(core*(.42+.5*pulse)+halo*(.07+.22*pulse),core*.06*(1.+pulse),v.z)*(1.-.45*calm);
  vec3 c=vec3(0.); float w=0.;
  for(int i=0;i<count;i++){ float d=(v.y-band[i].x)/band[i].y, k=exp(-.5*d*d)*band[i].z; c+=tint[i]*k; w+=k; }
  c/=max(w,1e-4); w=min(1.,w);
  float round_=mix(1.,sqrt(max(0.,1.-x*x)),v.z);
  float s=w*(core*mix(1.,.86,v.z)*round_+halo*.75);
  vec3 rgb=col*e*(1.-w)+c*s; float a=core*mix(.75*(1.-w)*(.42+.5*pulse)+w*.95,w*.8*round_,v.z);
  o=vec4(rgb,a)*show;
}`;
const GLOW_VS=`#version 300 es
uniform mat4 now; uniform vec3 at,eye; uniform float size; out vec2 v;
void main(){
  v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 look=normalize(eye-at), r=normalize(cross(vec3(0.,0.,1.),look)), u=cross(look,r);
  gl_Position=now*vec4(at+look*16.+(r*v.x+u*v.y*1.35)*size,1.);
}`;
const GLOW_FS=`#version 300 es
precision highp float; in vec2 v; uniform vec4 tint; out vec4 o;
void main(){ float r=length(v); o=vec4(tint.rgb*tint.a*pow(max(0.,1.-r),2.),0.); }`;

/* ---------- loading ---------- */
async function loadMesh(scene,signal){
  const res=await fetch(new URL('./'+scene.mesh,import.meta.url),{signal});
  if(!res.ok) throw Error('Missing flight mesh');
  const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size=new DataView(raw).getUint32(0,true);
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size)));
  let at=4+size;
  scene.header?.(head);
  return (head.parts||head).map(h=>{
    let pos;
    if(h.float){ pos=new Float32Array(raw.slice(at,at+=h.verts*12)); }
    else {
      const d=new Uint16Array(raw.slice(at,at+=h.verts*6));
      pos=new Uint16Array(h.verts*4);                   // padded to four for alignment
      for(let c=0;c<3;c++) for(let i=0,v=0;i<h.verts;i++){ v=(v+d[c*h.verts+i])&65535; pos[i*4+c]=v }
    }
    const idx=new Uint16Array(raw.slice(at,at+=h.tris*6));
    for(let i=0,v=0;i<idx.length;i++){ v=(v+idx[i])&65535; idx[i]=v }
    return {...h,pos,idx};
  });
}
/* Renders are packed six to a file, one WebP after another. */
export function splitPack(raw){
  const data=new DataView(raw), out=[];
  for(let start=0;start<raw.byteLength;){
    if(data.getUint32(start)!==0x52494646 || data.getUint32(start+8)!==0x57454250) throw Error('Invalid WebP');
    const end=start+data.getUint32(start+4,true)+8;
    out.push(raw.slice(start,end)); start=end;
  }
  return out;
}

/* ---------- the flight ---------- */
// load() resolves once the flight can be drawn. draw(g) paints flight position g.
// onReady runs whenever another render becomes available, so the caller can repaint.
export function createFlight(canvas,signal,{scene=SYSTEM(),ions=[],onReady=()=>{}}={}) {
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(!gl) throw Error('WebGL 2 unavailable');
  const program=(vs,fs)=>{
    const p=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type); gl.shaderSource(s,text); gl.compileShader(s); gl.attachShader(p,s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error('Flight shader: '+gl.getProgramInfoLog(p));
    const u={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name.replace('[0]','');u[n]=gl.getUniformLocation(p,n)}
    return {p,u};
  };
  const depth=program(DEPTH_VS,DEPTH_FS), main=program(VS,FS), back=program(DEPTH_VS,BACK_FS);
  const stream=program(FLOW_VS,FLOW_FS), glow=program(GLOW_VS,GLOW_FS);
  // Half floats keep the fill's color true where little of the backdrop shows.
  const half=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')?gl.RGBA16F:gl.RGBA8;
  const BW=256, BH=158, backDepth=gl.createRenderbuffer(), empty=gl.createVertexArray();
  gl.bindRenderbuffer(gl.RENDERBUFFER,backDepth); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,BW,BH);
  const files=new Array(scene.last+1), slots=new Map(), pending=new Set();
  let mesh=[], lost=false, wanted=0, last=null;
  const room=scene.room;                       // renders held on the graphics card at once
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true},{signal});

  function drawParts(prog,now,A,B){
    mesh.forEach((m,i)=>{
      if(!now[i]||!m.tris)return;
      gl.uniform4f(prog.u.box,...m.lo,m.float?1:m.step);
      gl.uniformMatrix4fv(prog.u.now,false,now[i]);
      if(prog.u.keep) gl.uniform1f(prog.u.keep,i===7?1:0);
      if(prog.u.studio) gl.uniform1f(prog.u.studio,i===7?1:0);
      if(A){
        // A part that was not in the scene yet has nothing to offer from that render.
        gl.uniform2f(prog.u.has,A[i]?1:0,B[i]?1:0);
        gl.uniformMatrix4fv(prog.u.atA,false,A[i]||now[i]);
        gl.uniformMatrix4fv(prog.u.atB,false,B[i]||now[i]);
      }
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES,m.idx.length,gl.UNSIGNED_SHORT,0);
    });
  }
  function texture(w,h,color,levels=5,format=gl.RGBA8){
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    const f=color?gl.LINEAR:gl.NEAREST;
    gl.texStorage2D(gl.TEXTURE_2D,color?levels:1,color?format:gl.DEPTH_COMPONENT24,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,color?gl.LINEAR_MIPMAP_LINEAR:f);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  }
  const target=(col,dep)=>{
    const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    if(col) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,col,0); else gl.drawBuffers([gl.NONE]);
    if(dep) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dep,0);
    else gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,backDepth);
    return f;
  };
  const bitmap=f=>createImageBitmap(new Blob([f],{type:'image/webp'}),{imageOrientation:'flipY'});
  const fill=(t,image)=>{
    gl.bindTexture(gl.TEXTURE_2D,t); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D); image.close();
  };
  /* Decode render n and its surroundings, upload them, and draw the depth their camera saw. */
  async function fetchKey(n){
    if(slots.has(n)||pending.has(n)||!files[n]||signal.aborted||lost)return;
    pending.add(n);
    try {
      const pair=await Promise.all(files[n].map(bitmap)).catch(()=>null);
      if(!pair){ files[n]=undefined; return }           // skip a damaged render rather than retry it
      if(signal.aborted||lost)return;
      const [near,far]=pair;
      let slot;
      if(slots.size>=room){
        const old=[...slots.keys()].sort((a,b)=>Math.abs(b-wanted)-Math.abs(a-wanted))[0];
        if(Math.abs(old-wanted)<=Math.abs(n-wanted))return;
        slot=slots.get(old); slots.delete(old);
      } else {
        slot={w:near.width,h:near.height,ww:far.width,wh:far.height,col:texture(near.width,near.height,true),dep:texture(near.width,near.height,false),
          wide:texture(far.width,far.height,true),wdep:texture(far.width,far.height,false),back:texture(BW,BH,true,8,half)};
        slot.fb=target(null,slot.dep); slot.wfb=target(null,slot.wdep); slot.bfb=target(slot.back,null);
      }
      gl.activeTexture(gl.TEXTURE0);
      fill(slot.col,near); fill(slot.wide,far);
      slot.mats=scene.matrices(scene.keyAt(n));
      const wide=scene.matrices(scene.keyAt(n),WIDE_LENS);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0,0,0,0);
      gl.useProgram(depth.p);
      for(const [fb,w,h,m] of [[slot.fb,slot.w,slot.h,slot.mats],[slot.wfb,slot.ww,slot.wh,wide]]){
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(0,0,w,h); gl.clear(gl.DEPTH_BUFFER_BIT); drawParts(depth,m);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,slot.bfb); gl.viewport(0,0,BW,BH); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(back.p); gl.bindTexture(gl.TEXTURE_2D,slot.wide);
      gl.uniform1i(back.u.colA,0); gl.uniform2f(back.u.texel,1/BW,1/BH);
      drawParts(back,wide);
      gl.bindTexture(gl.TEXTURE_2D,slot.back); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      slots.set(n,slot);
      onReady();
    } finally { pending.delete(n) }
  }
  /* Keep the renders around the camera decoded, nearest first, a few at a time. */
  function stock(){
    const c=Math.floor(wanted), list=[c,c+1,c+2,c-1,c+3,c-2,c+4,c-3];
    for(const n of list) if(pending.size<3 && n>=0 && n<=scene.last) fetchKey(n).then(more,more);
  }
  let queued=false;
  const more=()=>{ if(!queued&&!signal.aborted){queued=true;queueMicrotask(()=>{queued=false;if([0,1,2,-1].some(d=>{const n=Math.floor(wanted)+d;return n>=0&&n<=scene.last&&files[n]&&!slots.has(n)&&!pending.has(n)}))stock()})} };

  /* The flow: one ribbon along the tubing, drawn twice when the second unit is there. */
  const path=flowPath(), ribbon={vao:gl.createVertexArray(),count:0};
  {
    const v=[], idx=[];
    path.points.forEach((q,i)=>{
      for(const side of [-1,1]) v.push(...q.p,...q.t,side,q.s,q.column?1:0);
      if(!q.first) idx.push(2*i-2,2*i-1,2*i, 2*i-1,2*i+1,2*i);
    });
    gl.bindVertexArray(ribbon.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
    for(let i=0;i<3;i++){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12) }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    ribbon.count=idx.length;
  }
  const PINK=hex('#fb349b');
  const channels=[
    {shift:0,eluent:hex('#4fd6ff'),lag:0,ions:ions.map(([,time,,color])=>({time,color:hex(color)}))},
    {shift:TWIN,eluent:hex('#ffb066'),lag:7,ions:WARM.map((c,i)=>({time:4.6+i*2.6,color:hex(c)}))}];
  function drawFlow(g,now,time){
    const show=Math.min(1,Math.max(0,(g-1.3)/.5))*(1-Math.min(1,Math.max(0,(g-6.45)/.4)));
    if(show<=0)return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const vp=new Float32Array(now.vp), slide=460*(1-seg(5.05,5.78,g));
    for(const ch of channels){
      if(ch.shift && g<DUAL_FROM)continue;
      const run=bandEnd(ch), t=(time+ch.lag+6)%run, band=[], tint=[];
      let flash=0, hue=[0,0,0];
      ch.ions.forEach(ion=>{
        const s=bandAlong(path,t,ion.time), through=Math.min(1,Math.max(0,(s-path.start[COLUMN_LEG])/(path.end[COLUMN_LEG]-path.start[COLUMN_LEG])));
        const mix=Math.min(1,through*3.2), alive=Math.min(1,t*2)*Math.min(1,Math.max(0,(path.length-s)/60));
        band.push(s,4+2.6*Math.sqrt(through)*(ion.time/14+.5),alive);
        const c=PINK.map((v,k)=>v+(ion.color[k]-v)*mix); tint.push(...c);
        const f=Math.exp(-.5*((s-path.cell)/22)**2); if(f>flash){flash=f;hue=c}
      });
      const x=ch.shift?ch.shift+slide:0;
      gl.useProgram(stream.p);
      gl.uniformMatrix4fv(stream.u.now,false,vp); gl.uniform3f(stream.u.eye,...now.eye); gl.uniform3f(stream.u.shift,x,0,0);
      gl.uniform1f(stream.u.time,time); gl.uniform1f(stream.u.show,show); gl.uniform1f(stream.u.quiet,path.start[8]-20);
      gl.uniform3f(stream.u.eluent,...ch.eluent); gl.uniform1i(stream.u.count,ch.ions.length);
      if(ch.ions.length){ gl.uniform3fv(stream.u.band,band); gl.uniform3fv(stream.u.tint,tint) }
      gl.bindVertexArray(ribbon.vao); gl.drawElements(gl.TRIANGLES,ribbon.count,gl.UNSIGNED_SHORT,0);
      if(flash>.02){
        gl.useProgram(glow.p); gl.bindVertexArray(empty);
        gl.uniformMatrix4fv(glow.u.now,false,vp); gl.uniform3f(glow.u.eye,...now.eye);
        gl.uniform3f(glow.u.at,CELL[0]+x,CELL[1],CELL[2]); gl.uniform1f(glow.u.size,34); gl.uniform4f(glow.u.tint,...hue,flash*1.15*show);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      }
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // One run lasts until the slowest band has left; then the next sample goes in.
  const bandEnd=ch=>{ const slow=Math.max(3,...ch.ions.map(i=>i.time)), a=path.start[COLUMN_LEG], b=path.end[COLUMN_LEG];
    return (a-path.enter+path.length-b)/SPEED+slow/2.7*(b-a)/SPEED+.6 };

  async function load(){
    const packs=Math.ceil(scene.renders.length/scene.perPack);
    let next=0;
    const worker=async()=>{
      while(next<packs && !signal.aborted){
        const n=next++;
        const res=await fetch(new URL('./'+scene.pack(n),import.meta.url),{signal});
        if(!res.ok) throw Error('Missing flight pack '+n);
        const f=splitPack(await res.arrayBuffer());
        for(let j=0;j<f.length;j+=2) files[scene.renders[n*scene.perPack+j/2]]=[f[j],f[j+1]];
      }
    };
    const [m]=await Promise.all([loadMesh(scene,signal),worker(),worker(),worker()]);
    mesh=m;
    for(const p of mesh){
      if(!p.tris)continue;
      p.vao=gl.createVertexArray(); gl.bindVertexArray(p.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,p.pos,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      if(p.float) gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0); else gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,false,8,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.idx,gl.STATIC_DRAW);
      p.pos=null;
    }
  }
  /* Decode what flight position g needs. */
  const prepare=async g=>{
    wanted=scene.pathAt(g);
    const near=scene.renders.filter(n=>files[n]).sort((a,b)=>Math.abs(a-wanted)-Math.abs(b-wanted)).slice(0,2);
    await Promise.all(near.map(fetchKey));
    if(!signal.aborted && !slots.size) throw Error('Flight renders unavailable');
  };

  /* Paint flight position g. `frame` is where the 5 : 4 picture sits in the canvas: centre and size,
     as fractions of the canvas. The surroundings fill the rest. */
  function draw(g,{frame={x:.5,y:.5,w:1,h:1},yaw=0,pitch=0,time=0,flow=true}={}){
    if(lost||!mesh.length||!slots.size)return false;
    wanted=scene.pathAt(g);
    stock();
    const none=scene.last+1;
    let lo=-1,hi=none;
    for(const n of slots.keys()){ if(n<=wanted+1e-6 && n>lo)lo=n; if(n>wanted+1e-6 && n<hi)hi=n }
    // After a long jump, hold the last picture until a render from nearby has arrived.
    const gap=Math.min(lo<0?none:wanted-lo,hi>=none?none:hi-wanted);
    if(gap>4 && last)return 'wait';
    if(lo<0||wanted-lo>12)lo=hi; if(hi>=none||hi-wanted>12)hi=lo;
    const A=slots.get(lo),B=slots.get(hi);
    const now=scene.matrices(g,lensOf(frame.w,frame.h,frame.x*2-1,1-frame.y*2),yaw,pitch);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(.02,.03,.05,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.p);
    [[A.col,'colA'],[B.col,'colB'],[A.dep,'depA'],[B.dep,'depB'],[A.wide,'wideA'],[B.wide,'wideB'],[A.wdep,'wdepA'],[B.wdep,'wdepB'],[A.back,'backA'],[B.back,'backB']].forEach(([t,name],i)=>{
      gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); gl.uniform1i(main.u[name],i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(main.u.texel,1/A.w,1/A.h); gl.uniform2f(main.u.wtexel,1/A.ww,1/A.wh);
    gl.uniform1f(main.u.mixing,hi===lo?0:(wanted-lo)/(hi-lo));
    drawParts(main,now,A.mats,B.mats);
    if(flow&&scene.flow) drawFlow(g,now,time);
    last={now,g};
    return [lo,hi];
  }
  /* Where a point on a part was drawn last, as fractions of the canvas. */
  function project(p,part=0){
    const m=last&&last.now[part]; if(!m)return null;
    const c=[0,1,3].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);
    return c[2]>NEAR?[c[0]/c[2]*.5+.5,.5-c[1]/c[2]*.5]:null;
  }
  signal.addEventListener('abort',()=>gl.getExtension('WEBGL_lose_context')?.loseContext());
  return {load,prepare,draw,project};
}
