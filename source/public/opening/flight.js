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
/* World → clip for the camera at flight position g. */
function camera(g){
  const k=Math.min(6,Math.floor(g)), u=ease(g-k), A=POSES[k], B=POSES[k+1];
  const t=[0,1,2].map(i=>A[i]+(B[i]-A[i])*u);
  let dot=0; for(let i=3;i<7;i++)dot+=A[i]*B[i];
  const w=Math.acos(Math.min(1,Math.abs(dot))), sn=Math.sin(w), sign=dot<0?-1:1;
  const a=sn<1e-5?1-u:Math.sin((1-u)*w)/sn, b=(sn<1e-5?u:Math.sin(u*w)/sn)*sign;
  let q=[3,4,5,6].map(i=>A[i]*a+B[i]*b);
  const n=Math.hypot(...q); q=q.map(v=>v/n);
  const [qw,x,y,z]=q;
  const X=[1-2*(y*y+z*z),2*(x*y+qw*z),2*(x*z-qw*y)], Y=[2*(x*y-qw*z),1-2*(x*x+z*z),2*(y*z+qw*x)], Z=[2*(x*z+qw*y),2*(y*z-qw*x),1-2*(x*x+y*y)];
  const span=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
  const d=Math.exp(Math.log(A[7])*(1-u)+Math.log(B[7])*u)*(1+Math.min(.7,1.1*span/(A[7]+B[7]))*Math.sin(Math.PI*u));
  const p=t.map((v,i)=>v+Z[i]*d), dt=v=>-(v[0]*p[0]+v[1]*p[1]+v[2]*p[2]);
  const view=new Float64Array([X[0],Y[0],Z[0],0, X[1],Y[1],Z[1],0, X[2],Y[2],Z[2],0, dt(X),dt(Y),dt(Z),1]);
  const f=2*(A[8]+(B[8]-A[8])*u)/36;
  return mul(new Float64Array([f,0,0,0, 0,f*ASPECT,0,0, 0,0,(FAR+NEAR)/(NEAR-FAR),-1, 0,0,2*FAR*NEAR/(NEAR-FAR),0]),view);
}
/* Where each moving part is at g: body, drawer, panel, oven door, IC-150D, its panel, its oven door, studio. */
export function parts(g){
  const shut=1-seg(6.05,6.85,g), open=seg(1.12,1.72,g)*shut, slide=move(460*(1-seg(5.05,5.78,g)),0), rest=move(0,0);
  return [rest, move(0,-182*seg(.15,.95,g)*(1-seg(1.02,1.5,g))), turn(-125,3,-WIDE*open), turn(125,4,SQUARE*open),
    slide, mul(slide,turn(141,3,-SQUARE*shut)), mul(slide,turn(391,4,WIDE*shut)), rest];
}
/* One world → clip matrix per part, or null for a part that is not in the scene yet. */
export function matrices(g){
  const vp=camera(g);
  return parts(g).map((m,i)=>i>=4 && i<=6 && g<DUAL_FROM ? null : new Float32Array(mul(vp,m)));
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
uniform sampler2D colA,colB,depA,depB,backA,backB; uniform float mixing,studio; uniform vec2 has,texel;
in vec4 a,b; out vec4 o;
float dist(sampler2D d,vec2 uv){ float z=textureLod(d,uv,0.).r*2.-1.; return ${(2*FAR*NEAR).toFixed(1)}/(${(FAR+NEAR).toFixed(1)}-z*${(FAR-NEAR).toFixed(1)}); }
// How much of a small neighbourhood around uv shows this surface, rather than something in front of it.
float seen(sampler2D d,inout vec2 uv,float w){
  float limit=w-max(.8,w*.0022)-1.5*fwidth(w), n=0.; vec2 clear=vec2(0.);
  if(dist(d,uv)<limit) return 0.;
  for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; float s=step(limit,dist(d,uv+k*(1.1+.7*studio)*texel)); n+=s; clear+=s*k; }
  // Backdrop right beside the instrument has its edge mixed in: step just clear of it.
  if(studio>.5){ if(n>3.5) return 1.; if(n<.5) return 0.; uv+=clear*1.5*texel; return dist(d,uv)<limit ? 0. : .1; }
  return .01+.99*n*n/16.;
}
vec4 backdrop(sampler2D t,vec2 uv,float weight){
  vec4 sum=vec4(0.); float left=1.;
  for(int l=1;l<8;l++){ vec4 c=textureLod(t,uv,float(l)); float k=left*smoothstep(.55,.95,c.a); if(l==7)k=left; sum+=k*vec4(c.rgb/max(c.a,.001),1.); left-=k; }
  return sum*weight;
}
void main(){
  vec2 ua=a.xy/a.w*.5+.5, ub=b.xy/b.w*.5+.5;
  vec2 ia=min(ua,1.-ua), ib=min(ub,1.-ub);
  float wa=has.x*step(${NEAR}.,a.w)*smoothstep(0.,.14,min(ia.x,ia.y));
  float wb=has.y*step(${NEAR}.,b.w)*smoothstep(0.,.14,min(ib.x,ib.y));
  float va=wa*seen(depA,ua,a.w), vb=wb*seen(depB,ub,b.w);
  vec3 ca=texture(colA,clamp(ua,.001,.999)).rgb, cb=texture(colB,clamp(ub,.001,.999)).rgb;
  va*=1.-mixing; vb*=mixing;
  float sum=va+vb;
  // A sliver that neither render shows: take the nearer one, softened, rather than leave a hole.
  vec3 spare=mix(textureLod(colA,clamp(ua,.001,.999),3.).rgb,textureLod(colB,clamp(ub,.001,.999),3.).rgb,mixing);
  if(studio>.5) spare=(backdrop(backA,clamp(ua,.01,.99),1.-mixing)+backdrop(backB,clamp(ub,.01,.99),mixing)).rgb;
  o=vec4(mix(spare,(ca*va+cb*vb)/max(sum,1e-6),smoothstep(0.,.004,sum)),1.);
}`;

/* ---------- loading ---------- */
async function loadMesh(signal){
  const res=await fetch(new URL('./flight-mesh.bin',import.meta.url),{signal});
  if(!res.ok) throw Error('Missing flight mesh');
  const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size=new DataView(raw).getUint32(0,true);
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size)));
  let at=4+size;
  return head.map(h=>{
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
export function createFlight(canvas,signal,onReady=()=>{}) {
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
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}
    return {p,u};
  };
  const depth=program(DEPTH_VS,DEPTH_FS), main=program(VS,FS), back=program(DEPTH_VS,BACK_FS);
  // Half floats keep the fill's color true where little of the backdrop shows.
  const wide=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')?gl.RGBA16F:gl.RGBA8;
  const BW=256, BH=205, backDepth=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,backDepth); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,BW,BH);
  const files=new Array(KEYS), slots=new Map(), pending=new Set();
  let mesh=[], lost=false, wanted=0, tick=0;
  const room=innerWidth<=900?14:18;                      // renders held on the graphics card at once
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true},{signal});

  function drawParts(prog,now,A,B,hasA=1,hasB=1){
    mesh.forEach((m,i)=>{
      if(!now[i])return;
      gl.uniform4f(prog.u.box,...m.lo,m.float?1:m.step);
      gl.uniformMatrix4fv(prog.u.now,false,now[i]);
      if(prog.u.keep) gl.uniform1f(prog.u.keep,i===7?1:0);
      if(prog.u.studio) gl.uniform1f(prog.u.studio,i===7?1:0);
      if(A){
        // A part that was not in the scene yet has nothing to offer from that render.
        gl.uniform2f(prog.u.has,A[i]?hasA:0,B[i]?hasB:0);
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
  /* Decode render n, upload it, and draw the depth its camera saw. The eight stops never leave. */
  async function fetchKey(n){
    if(slots.has(n)||pending.has(n)||!files[n]||signal.aborted||lost)return;
    pending.add(n);
    try {
      const image=await createImageBitmap(new Blob([files[n]],{type:'image/webp'}),{imageOrientation:'flipY'})
        .catch(()=>null);
      if(!image){ files[n]=undefined; return }        // skip a damaged render rather than retry it
      if(signal.aborted||lost)return;
      let slot;
      if(slots.size>=room){
        const old=[...slots.keys()].filter(k=>k%PER).sort((a,b)=>Math.abs(b-wanted)-Math.abs(a-wanted))[0];
        if(Math.abs(old-wanted)<=Math.abs(n-wanted) && n%PER)return;
        slot=slots.get(old); slots.delete(old);
      }
      const w=image.width,h=image.height;
      if(!slot){
        slot={col:texture(w,h,true),dep:texture(w,h,false),fb:gl.createFramebuffer()};
        gl.bindFramebuffer(gl.FRAMEBUFFER,slot.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,slot.dep,0);
        gl.drawBuffers([gl.NONE]);
        slot.back=texture(BW,BH,true,8,wide); slot.backFb=gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER,slot.backFb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,slot.back,0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,backDepth);
      }
      gl.bindTexture(gl.TEXTURE_2D,slot.col);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.generateMipmap(gl.TEXTURE_2D);
      image.close();
      slot.mats=matrices(keyAt(n)); slot.w=w; slot.h=h;
      gl.bindFramebuffer(gl.FRAMEBUFFER,slot.fb);
      gl.viewport(0,0,w,h); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.useProgram(depth.p);
      drawParts(depth,slot.mats);
      gl.bindFramebuffer(gl.FRAMEBUFFER,slot.backFb);
      gl.viewport(0,0,BW,BH); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(back.p); gl.bindTexture(gl.TEXTURE_2D,slot.col);
      gl.uniform1i(back.u.colA,0); gl.uniform2f(back.u.texel,1/BW,1/BH);
      drawParts(back,slot.mats);
      gl.bindTexture(gl.TEXTURE_2D,slot.back); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      slots.set(n,slot);
      onReady();
    } finally { pending.delete(n) }
  }
  /* Keep the renders around the camera decoded, nearest first, a few at a time. */
  function stock(){
    const c=Math.floor(wanted), list=[c,c+1,c+2,c-1,c+3,c-2,c+4,c-3];
    for(const n of list) if(pending.size<4 && n>=0 && n<KEYS) fetchKey(n).then(more,more);
  }
  let queued=false;
  const more=()=>{ if(!queued&&!signal.aborted){queued=true;queueMicrotask(()=>{queued=false;if([0,1,2,-1].some(d=>{const n=Math.floor(wanted)+d;return n>=0&&n<KEYS&&files[n]&&!slots.has(n)&&!pending.has(n)}))stock()})} };

  async function load(){
    const packs=Math.ceil(RENDERS.length/PACK);
    let next=0;
    const worker=async()=>{
      while(next<packs && !signal.aborted){
        const n=next++;
        const res=await fetch(new URL('./flight-'+String(n+1).padStart(2,'0')+'.bin',import.meta.url),{signal});
        if(!res.ok) throw Error('Missing flight pack '+n);
        splitPack(await res.arrayBuffer()).forEach((f,j)=>files[RENDERS[n*PACK+j]]=f);
      }
    };
    const [m]=await Promise.all([loadMesh(signal),worker(),worker(),worker()]);
    mesh=m;
    for(const p of mesh){
      p.vao=gl.createVertexArray(); gl.bindVertexArray(p.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,p.pos,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      if(p.float) gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0); else gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,false,8,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.idx,gl.STATIC_DRAW);
      p.pos=null;
    }
    for(let k=0;k<KEYS;k+=PER) await fetchKey(k);
    if(!signal.aborted && slots.size<8) throw Error('Flight renders unavailable');
  }

  function draw(g){
    if(lost||slots.size<8)return false;
    wanted=pathAt(g);
    stock();
    // The nearest renders on either side that are ready. The stops are always there.
    let lo=0,hi=KEYS-1;
    for(const n of slots.keys()){ if(n<=wanted+1e-6 && n>lo)lo=n; if(n>=wanted-1e-6 && n<hi)hi=n }
    const A=slots.get(lo),B=slots.get(hi);
    const w=canvas.width,h=canvas.height;
    gl.viewport(0,0,w,h);
    gl.clearColor(.02,.03,.05,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.p);
    [[A.col,'colA'],[B.col,'colB'],[A.dep,'depA'],[B.dep,'depB'],[A.back,'backA'],[B.back,'backB']].forEach(([t,name],i)=>{
      gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); gl.uniform1i(main.u[name],i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(main.u.texel,1/A.w,1/A.h);
    gl.uniform1f(main.u.mixing,hi===lo?0:(wanted-lo)/(hi-lo));
    drawParts(main,matrices(g),A.mats,B.mats);
    return [lo,hi];
  }
  signal.addEventListener('abort',()=>gl.getExtension('WEBGL_lose_context')?.loseContext());
  return {load,draw};
}
