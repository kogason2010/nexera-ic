import {bands, clamp, ramp, url, membrane, exchange} from './flow.js';
import {createFlight} from './flight.js?v=6';

// Retain React's module navigation, text, metrics, eluent slider and guided tour.
// Only the imagery changes. Each enhancement falls back independently.
const titles=['SI-150 and IC-150','Three sample plates','Pump heads and valve block',
  'Column oven','Anion suppressor','Conductivity cell','Dual system interior',
  'Dual system exterior','Inside the IC-150'];
// The first view is the overview. Views 2–7 correspond to the six module buttons.
const details={1:'IC-9',2:'IC-1',3:'IC-9',4:'column',5:'supp',6:'cell',7:'IC-8',8:'IC-7'};
const actions=['','Inside','Closed view','System interior','Cutaway','Cutaway','Cutaway','Closed view','Inside'];
export function galleryView(progress,alternate=false) {
  const index=progress<.1 ? 1 : progress>.93 ? 8 : 2+Math.min(5,Math.floor((progress-.1)*6/.83));
  return {index, name:alternate ? details[index] : 'IC-'+index, label:alternate ? 'Back' : actions[index]};
}
const descriptions={column:'Guard and analytical column, magnified',supp:'Anion suppressor, schematic',cell:'Conductivity cell, schematic'};

/* One continuous camera flight through the eight System views (Nexera-IC-Studio.blend), drawn
   live by flight.js. Station k is view k+1. Between stations the camera glides, the drawer slides,
   the doors swing and the IC-150D docks. The scene fills the screen behind the text. Without WebGL 2
   the section shows the eight stills in a frame instead. */
export const STATIONS=8;
// Labels pinned to the model at each stop: [text, point in mm, part it moves with, label offset in frame widths]
const PINS={
  1:[['1.5 mL vials',[-262,45,163],1,[.17,-.24]]],
  2:[['Pump heads',[-12,22,248],0,[.13,-.13]],['Purge valve',[-50,14,180],0,[-.24,.02]],['Degasser',[-85,17,92],0,[-.2,.05]]],
  3:[['Eluent pre-heater',[47,31,335],0,[-.27,-.07]],['Analytical column',[79,24,262],0,[.15,-.07]],['Guard column',[79,24,126],0,[.15,.07]]],
  4:[['Suppressor',[-60,11,336],0,[.17,.1]]],
  5:[['Conductivity cell',[105,22,140],0,[.13,-.12]],['Guard column',[67,24,126],0,[-.25,.04]]],
  6:[['Anions · IC-150',[-20,0,484],0,[-.1,-.06]],['Cations · IC-150D',[246,0,484],4,[.1,-.06]]],
};
const bounds=[0,.1,...Array.from({length:7},(_,i)=>Math.min(1,.1+(i+1)*.83/6))];
bounds[8]=1;
const share=.34;                       // fraction of each window spent moving at either end
/* Section progress → position along the flight (0–7). Holds sit in the middle of each window,
   where the module buttons scroll to. */
export function tourAt(p) {
  p=clamp(p);
  for(let k=0;k<7;k++){
    const b=bounds[k+1], a=b-share*(b-bounds[k]), c=b+share*(bounds[k+2]-b);
    if(p<a) return k;
    if(p<=c) return k+(p-a)/(c-a);
  }
  return 7;
}
const tourStill=k=>url('tour-'+k);
/* A critically damped spring: it starts and stops gently, so wheel notches melt into one glide. */
export function spring(x,v,goal,dt,time=.16) {
  const w=2/time, k=Math.exp(-w*dt), d=x-goal, c=v+w*d;
  return [goal+(d+c*dt)*k, (v-w*c*dt)*k];
}

function gallery(sticky,signal) {
  const stage=document.createElement('div');
  stage.className='ic-gallery';
  stage.innerHTML=`<div class="tour">
      <img class="plate-photo still" alt="">
      <img class="plate-photo alt" alt="">
    </div>
    <div class="plate-tools"><span>Blender illustration</span>
    <button type="button" aria-pressed="false">Inside</button></div>`;
  const world=document.createElement('div');
  world.className='ic-world';
  world.setAttribute('aria-hidden','true');
  world.innerHTML='<canvas></canvas><div class="pins"></div>';
  const [stillImg,altImg]=stage.querySelectorAll('.tour img'), canvas=world.querySelector('canvas'), pinLayer=world.querySelector('.pins');
  const tour=stage.querySelector('.tour'), tools=stage.querySelector('.plate-tools'), button=tools.querySelector('button'), note=tools.firstElementChild;
  const section=sticky.parentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), pointer=matchMedia('(hover: hover) and (pointer: fine)');
  const still=()=>reduced.matches || navigator.connection?.saveData;
  const stills=[];
  let station=-1, alt=false, ticket=0, shown=-1, speed=0, goal=0, raf=0, then=0, ready=false, flight=null, flying=false, inView=false;
  let box={x:.5,y:.5,w:1,h:1}, wide=1, tall=1, clock=0, quality=1, slow=0, counted=0;
  let lean=[0,0,0,0], leanTo=[0,0];                    // yaw, pitch and their speeds

  // The eight stills decode up front; the flight loads when the section is near.
  const decodeStill=k=>stills[k]??=(async()=>{const img=new Image();img.src=tourStill(k);await img.decode();return img.src})();
  Promise.all(Array.from({length:STATIONS},(_,k)=>decodeStill(k))).then(()=>{
    if(signal.aborted)return;
    ready=true;
    sticky.prepend(world);
    sticky.append(stage);
    sticky.classList.add('has-plates');
    sync();
  }).catch(()=>{sticky.classList.remove('has-plates');stage.remove();world.remove()});

  const pins=Object.entries(PINS).flatMap(([k,list])=>list.map(([text,point,part,off])=>{
    const el=document.createElement('div');
    el.className='pin';
    el.innerHTML=`<i></i><svg><line/></svg><span></span>`;
    el.lastElementChild.textContent=text;
    pinLayer.append(el);
    return {k:+k,point,part,off,el,dot:el.querySelector('i'),line:el.querySelector('line'),tag:el.lastElementChild};
  }));
  function placePins(g) {
    const size=box.w*wide, top=document.querySelector('.nav, header')?.getBoundingClientRect().bottom||0;
    for(const pin of pins){
      const o=alt?0:1-ramp(.1,.3,Math.abs(g-pin.k));
      pin.el.style.opacity=o;
      if(!o){ pin.el.style.visibility='hidden'; continue }
      const at=flight.project(pin.point,pin.part);
      if(!at){ pin.el.style.visibility='hidden'; continue }
      const x=at[0]*wide, y=at[1]*tall, grow=.6+.4*o, dx=pin.off[0]*size*grow, dy=pin.off[1]*size*grow, w=pin.tag.offsetWidth/2;
      const tx=Math.max(w+8,Math.min(wide-w-8,x+dx)), ty=Math.max(top+24,y+dy);
      pin.el.style.visibility='visible';
      pin.dot.style.transform=`translate(${x}px,${y}px)`;
      pin.tag.style.transform=`translate(${tx}px,${ty}px) translate(-50%,-50%)`;
      pin.line.setAttribute('x1',x); pin.line.setAttribute('y1',y);
      pin.line.setAttribute('x2',tx-Math.sign(dx)*Math.min(w,Math.abs(tx-x))); pin.line.setAttribute('y2',ty);
    }
  }

  function showAlt() {
    const n=++ticket;
    const at=station===0?.05:station===7?.97:.1+(station-.5)*.83/6;
    const {name,label}=galleryView(at,true);
    const plain=flying&&station>=2&&station<=6?'Illustrative view · schematic flow':'Illustrative view';
    button.setAttribute('aria-pressed',String(alt));
    button.textContent=alt?label:galleryView(at).label;
    sticky.classList.toggle('shows-alt',alt);
    if(!alt){ altImg.classList.remove('on'); note.textContent=plain; return; }
    const img=new Image();
    img.src=url(name);
    img.decode().then(()=>{
      if(n!==ticket || signal.aborted)return;
      altImg.src=img.src;
      altImg.alt=descriptions[name] || titles[Number(name.slice(3))-1];
      altImg.classList.toggle('plain',!!descriptions[name]);
      altImg.classList.add('on');
      note.textContent=descriptions[name]?'Schematic':'Illustrative view';
    }).catch(()=>{});
  }
  button.onclick=()=>{ alt=!alt; showAlt(); wake() };

  function render(g) {
    const k=Math.round(g);
    if(k!==station){
      station=k; alt=false; showAlt();
      stillImg.src=tourStill(k);
      stillImg.alt=titles[k];
    }
    const drawn=flying && !still() && flight.draw(g,{frame:box,yaw:lean[0],pitch:lean[1],time:clock}), live=!!drawn;
    sticky.classList.toggle('is-live',live);
    if(live && drawn!=='wait') placePins(g);
    return live;
  }
  function size() {
    // The canvas fills the section. The 5 : 4 frame sits where the stills would be, a little larger.
    const all=sticky.getBoundingClientRect(), r=tour.getBoundingClientRect();
    if(!all.width||!r.width)return;
    wide=all.width; tall=all.height;
    const w=Math.min(r.width,r.height*1.25)*1.06;
    box={x:(r.left-all.left+r.width/2)/wide, y:(r.top-all.top+r.height/2)/tall, w:w/wide, h:w*.8/tall};
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(3.2e6/(wide*tall)))*quality;
    const cw=Math.round(wide*scale), ch=Math.round(tall*scale);
    if(canvas.width!==cw||canvas.height!==ch){ canvas.width=cw; canvas.height=ch }
  }
  /* If the device cannot keep up, draw fewer pixels rather than fewer frames. */
  function pace(dt) {
    if(stage.dataset.quality==='fixed'||dt>.2)return;
    slow+=dt; counted++;
    if(counted<40)return;
    if(slow/counted>.024 && quality>.5){ quality=Math.max(.5,quality*.82); size() }
    slow=counted=0;
  }
  function frame(now) {
    raf=0;
    const dt=Math.min(.25,Math.max(0,(now-then)/1000)); then=now;
    if(still() || shown<0){ shown=goal; speed=0 }
    else [shown,speed]=spring(shown,speed,goal,dt);
    if(Math.abs(goal-shown)<2e-5 && Math.abs(speed)<1e-3){ shown=goal; speed=0 }
    [lean[0],lean[2]]=spring(lean[0],lean[2],leanTo[0],dt,.5);
    [lean[1],lean[3]]=spring(lean[1],lean[3],leanTo[1],dt,.5);
    clock+=dt;
    const live=render(shown);
    if(live) pace(dt);
    // The eluent keeps flowing while the section is on screen.
    if(shown!==goal || live&&inView) raf=requestAnimationFrame(frame);
  }
  function wake(){ if(ready && !raf){ then=performance.now(); slow=counted=0; raf=requestAnimationFrame(frame); } }
  function takeOff() {
    try { flight=createFlight(canvas,signal,bands,()=>{if(flying)wake()}) }
    catch(err) { flight={}; console.warn('Keeping System stills',err); return }
    size();
    flight.load().then(()=>flight.prepare(goal)).then(()=>{flying=true;size();showAlt();wake()})
      .catch(err=>{if(!signal.aborted)console.warn('Keeping System stills',err)});
  }
  addEventListener('resize',()=>{size();wake()},{signal});
  sticky.addEventListener('pointermove',e=>{
    if(!pointer.matches||still())return;
    leanTo=[(.5-e.clientX/innerWidth)*.055,(.5-e.clientY/innerHeight)*.03];
  },{passive:true,signal});
  const sync=()=>{
    const r=section.getBoundingClientRect();
    inView=r.top<innerHeight && r.bottom>0;
    if(ready && !flight && !still() && r.top<innerHeight*2.5 && r.bottom>-innerHeight) takeOff();
    if(r.top>innerHeight*1.8 || r.bottom<-innerHeight)return;
    goal=tourAt(-r.top/Math.max(1,r.height-innerHeight));
    wake();
  };
  reduced.addEventListener('change',()=>{size();wake()},{signal});
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(raf);
    sticky.classList.remove('has-plates','is-live','shows-alt');stage.remove();world.remove();
  });
  return sync;
}

async function suppression(holder,signal) {
  const stage=document.createElement('div');
  stage.className='workflow-cut';
  stage.innerHTML=`${membrane()}<div class="key"><span></span><span></span></div>`;
  const [inside,outside]=stage.querySelectorAll('.key span');
  const section=holder.closest('#science');
  await stage.querySelector('img').decode();
  if(signal.aborted)return;
  holder.append(stage);
  holder.classList.add('studio-supp');
  signal.addEventListener('abort',()=>{stage.remove();holder.classList.remove('studio-supp')});
  return ()=>{
    const box=section.getBoundingClientRect();
    if(box.top>innerHeight || box.bottom<0)return;
    const p=clamp(-box.top/Math.max(1,box.height-innerHeight));
    const cation=p>=.75;
    exchange(stage,p*10,cation);
    stage.querySelector('.exchange').style.opacity=.25+.75*ramp(.16,.28,p);
    inside.textContent=cation?'OH⁻ enters':'H⁺ enters';
    outside.textContent=cation?'MSA⁻ leaves':'Na⁺ leaves';
  };
}

export async function enhanceSections(signal) {
  const updates=[];
  const sticky=document.querySelector('#technology .instrument__sticky');
  if(sticky) updates.push(gallery(sticky,signal));
  const holder=document.querySelector('#science .workflow__viz');
  const selectivity=document.querySelector('.separation__column');
  if(selectivity){
    selectivity.classList.add('studio-bed');
    signal.addEventListener('abort',()=>selectivity.classList.remove('studio-bed'));
  }
  let raf=0;
  const sync=()=>{raf=0;updates.forEach(fn=>fn())};
  const request=()=>{if(!raf)raf=requestAnimationFrame(sync)};
  window.addEventListener('scroll',request,{passive:true,signal});
  window.addEventListener('resize',request,{signal});
  sync();
  if(holder){
    const animation=await suppression(holder,signal);
    if(animation) {updates.push(animation);animation()}
  }
}

