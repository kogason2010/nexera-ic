import {clamp, ramp, url, membrane, exchange} from './flow.js';
import {createFlight} from './flight.js?v=5';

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
   the doors swing and the IC-150D docks. Without WebGL 2 the section shows the eight stills. */
export const STATIONS=8;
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
      <canvas class="plate-photo frame" aria-hidden="true"></canvas>
      <img class="plate-photo alt" alt="">
    </div>
    <div class="plate-tools"><span>Blender illustration</span>
    <button type="button" aria-pressed="false">Inside</button></div>`;
  const [stillImg,altImg]=stage.querySelectorAll('.tour img'), canvas=stage.querySelector('canvas');
  const tools=stage.querySelector('.plate-tools'), button=tools.querySelector('button'), note=tools.firstElementChild;
  const section=sticky.parentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>reduced.matches || navigator.connection?.saveData;
  const stills=[];
  let station=-1, alt=false, ticket=0, shown=-1, speed=0, goal=0, raf=0, then=0, ready=false, flight=null, flying=false, since=0;

  // The eight stills decode up front; the flight loads when the section is near.
  const decodeStill=k=>stills[k]??=(async()=>{const img=new Image();img.src=tourStill(k);await img.decode();return img.src})();
  Promise.all(Array.from({length:STATIONS},(_,k)=>decodeStill(k))).then(()=>{
    if(signal.aborted)return;
    ready=true;
    sticky.append(stage);
    sticky.classList.add('has-plates');
    sync();
  }).catch(()=>{sticky.classList.remove('has-plates');stage.remove()});

  function showAlt() {
    const n=++ticket;
    const at=station===0?.05:station===7?.97:.1+(station-.5)*.83/6;
    const {name,label}=galleryView(at,true);
    button.setAttribute('aria-pressed',String(alt));
    button.textContent=alt?label:galleryView(at).label;
    if(!alt){ altImg.classList.remove('on'); note.textContent='Illustrative view'; return; }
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
  button.onclick=()=>{ alt=!alt; showAlt() };

  function render(g) {
    const k=Math.round(g), off=Math.abs(g-k);
    if(k!==station){
      station=k; alt=false; showAlt();
      stillImg.src=tourStill(k);
      stillImg.alt=titles[k];
    }
    const live=flying && !still() && !!flight.draw(g);
    canvas.style.opacity=live?1:0;
    // Once the canvas has faded in, the still leaves, or it would show through the soft edges.
    if(!live){ since=0; stillImg.style.opacity=1 }
    else if(!since){ since=performance.now(); setTimeout(()=>{if(since&&!signal.aborted)stillImg.style.opacity=0},300) }
  }
  function size() {
    // The canvas keeps the 5 : 4 shape of the renders; CSS fits it the way it fits the stills.
    const box=canvas.parentElement.getBoundingClientRect(), scale=Math.min(2,devicePixelRatio||1);
    const w=Math.round(Math.min(box.width,box.height*1.25,1100)*scale);
    if(w>0 && canvas.width!==w){ canvas.width=w; canvas.height=Math.round(w*.8) }
  }
  function frame(now) {
    raf=0;
    const dt=Math.min(.25,Math.max(0,(now-then)/1000)); then=now;
    if(still() || shown<0){ shown=goal; speed=0 }
    else [shown,speed]=spring(shown,speed,goal,dt);
    if(Math.abs(goal-shown)<2e-5 && Math.abs(speed)<1e-3){ shown=goal; speed=0 }
    render(shown);
    if(shown!==goal) raf=requestAnimationFrame(frame);
  }
  function wake(){ if(ready && !raf){ then=performance.now(); raf=requestAnimationFrame(frame); } }
  function takeOff() {
    try { flight=createFlight(canvas,signal,()=>{if(flying)wake()}) }
    catch(err) { flight={}; console.warn('Keeping System stills',err); return }
    size();
    flight.load().then(()=>{flying=true;wake()}).catch(err=>{if(!signal.aborted)console.warn('Keeping System stills',err)});
  }
  addEventListener('resize',()=>{size();wake()},{signal});
  const sync=()=>{
    const box=section.getBoundingClientRect();
    if(ready && !flight && !still() && box.top<innerHeight*2.5 && box.bottom>-innerHeight) takeOff();
    if(box.top>innerHeight*1.8 || box.bottom<-innerHeight)return;
    goal=tourAt(-box.top/Math.max(1,box.height-innerHeight));
    wake();
  };
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(raf);
    sticky.classList.remove('has-plates');stage.remove();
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

