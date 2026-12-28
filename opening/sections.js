import {clamp, ramp, url, membrane, exchange} from './flow.js';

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

/* One continuous Blender camera flight through the eight System views (Nexera-IC-Studio.blend).
   Station k is view k+1. Between stations the camera glides, the drawer slides, the doors swing
   and the IC-150D docks. Frames are 840 px; each stop shows a sharp 1100 px still of the same shot. */
export const TOUR={stations:8, perMove:18, pack:8};
TOUR.frames=(TOUR.stations-1)*TOUR.perMove+1;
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
async function loadTour(frames,signal) {
  const packs=Math.ceil(TOUR.frames/TOUR.pack);
  let next=0;
  async function worker(){
    while(next<packs && !signal.aborted){
      const n=next++;
      const res=await fetch(new URL('./tour-'+String(n+1).padStart(2,'0')+'.bin',import.meta.url),{signal});
      if(!res.ok) throw Error('Missing tour pack '+n);
      const raw=await res.arrayBuffer(), data=new DataView(raw);
      let start=0;
      for(let j=0;start<raw.byteLength;j++){
        if(data.getUint32(start)!==0x52494646 || data.getUint32(start+8)!==0x57454250) throw Error('Invalid WebP');
        const end=start+data.getUint32(start+4,true)+8;
        frames[n*TOUR.pack+j]=URL.createObjectURL(new Blob([raw.slice(start,end)],{type:'image/webp'}));
        start=end;
      }
    }
  }
  await Promise.all([worker(),worker(),worker()]);
}

function gallery(sticky,signal) {
  const stage=document.createElement('div');
  stage.className='ic-gallery';
  stage.innerHTML=`<div class="tour">
      <img class="plate-photo frame" alt="" decoding="async">
      <img class="plate-photo still" alt="">
      <img class="plate-photo alt" alt="">
    </div>
    <div class="plate-tools"><span>Blender illustration</span>
    <button type="button" aria-pressed="false">Inside</button></div>`;
  const [frameImg,stillImg,altImg]=stage.querySelectorAll('.tour img');
  const tools=stage.querySelector('.plate-tools'), button=tools.querySelector('button'), note=tools.firstElementChild;
  const section=sticky.parentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>reduced.matches || navigator.connection?.saveData;
  const frames=[], stills=[];
  let station=-1, alt=false, ticket=0, shown=-1, goal=0, raf=0, then=0, lastFrame=-1, ready=false, loading=false;

  // The eight sharp stills decode up front; the flight frames stream in when the section is near.
  const decodeStill=k=>stills[k]??=(async()=>{const img=new Image();img.src=tourStill(k);await img.decode();return img.src})();
  Promise.all(Array.from({length:TOUR.stations},(_,k)=>decodeStill(k))).then(()=>{
    if(signal.aborted)return;
    ready=true;
    sticky.append(stage);
    sticky.classList.add('has-plates');
    wake();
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
    const moving=frames.length>=TOUR.frames && !frames.includes(undefined) && !still();
    if(moving){
      const f=Math.round(g*TOUR.perMove);
      if(f!==lastFrame){ frameImg.src=frames[f]; lastFrame=f; }
      frameImg.style.opacity=1;
      stillImg.style.opacity=1-ramp(0,.05,off);
    } else {
      // Without the flight frames, cross between the stills.
      frameImg.style.opacity=0;
      stillImg.style.opacity=1;
    }
  }
  function frame(now) {
    raf=0;
    const dt=Math.min(.05,(now-then)/1000); then=now;
    if(still() || shown<0) shown=goal; else shown+=(goal-shown)*(1-Math.exp(-dt/.12));
    if(Math.abs(goal-shown)<1e-4) shown=goal;
    render(shown);
    if(shown!==goal) raf=requestAnimationFrame(frame);
  }
  function wake(){ if(ready && !raf){ then=performance.now(); raf=requestAnimationFrame(frame); } }
  const sync=()=>{
    const box=section.getBoundingClientRect();
    if(!loading && !still() && box.top<innerHeight*2.5 && box.bottom>-innerHeight){
      loading=true;
      loadTour(frames,signal).then(wake).catch(err=>{frames.length=0;console.warn('Keeping System stills',err)});
    }
    if(box.top>innerHeight*1.8 || box.bottom<-innerHeight)return;
    goal=tourAt(-box.top/Math.max(1,box.height-innerHeight));
    wake();
  };
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(raf);
    frames.forEach(f=>f&&URL.revokeObjectURL(f));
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

