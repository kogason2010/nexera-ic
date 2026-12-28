import { ramp, clamp, swatches, column, membrane, cell, measure, moveBands, exchange, plot, url } from './flow.js';
import { enhanceSections } from './sections.js';

const asset = name => new URL(name, import.meta.url).href;
const smooth = x => ramp(0,1,x);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const staticMode = () => reduced.matches || navigator.connection?.saveData;
const copy = (label,title,body,legend='') =>
  `<div class="copy" aria-hidden="true"><div class="heading">${label}</div><h2>${title}</h2><p>${body}</p>${legend}</div>`;
const markup = () => `
  <div class="visual">
    <div class="scene intro">
      <div id="optics">
        <picture>
          <source media="(max-width:900px)" sizes="min(94vw,44svh)"
            srcset="${url('compact')} 1100w, ${url('system')} 2000w">
          <img class="portrait" id="product" alt="SI-150 autosampler and IC-150 with two reservoirs"
            sizes="min(52vw,92svh)" srcset="${url('system')} 2000w, ${url('s000')} 3840w"
            src="${url('system')}" fetchpriority="high">
        </picture>
        <img class="travel" id="travel" alt="">
        <img class="portrait" id="tray" srcset="${url('tray-small')} 1050w, ${url('s084')} 1800w"
          sizes="(max-width:900px) 90vw, 52vw" src="${url('s084')}" alt="Open SI-150 sample tray">
      </div>
      <div id="valve"><img src="${asset('valve.webp')}" alt="Illustrative six-port injection valve with sample loop">
<svg id="circuit" viewBox="-50 -45 100 90" fill="none" stroke-linecap="round" stroke-linejoin="round">
<defs>
<path id="loop" d="M-13.423 -7.75 C-34 -19 -37 -12 -37 0 C-37 25 -27 34 0 34 C22 34 35 28 35 19 C35 12 26 7.75 13.423 7.75"/>
<path id="source" d="M-54 13 C-37 13 -31 18 -13.423 7.75 Q-6.6 0 -13.423 -7.75"/>
<path id="pump" d="M-20 -54 C-20 -26 0 -38 0 -15.5"/>
<path id="out" d="M13.423 -7.75 C37 -23 41 -13 57 -13"/>
<path id="bridge" d="M0 -15.5 Q3.3 -5.716 13.423 -7.75"/>
<path id="pass" d="M0 -15.5 Q-3.3 -5.716 -13.423 -7.75"/>
<path id="exit" d="M13.423 7.75 Q6.6 0 13.423 -7.75 C37 -23 41 -13 57 -13"/>
<filter id="glow" x="-60" y="-60" width="120" height="120" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation=".65"/></filter>
</defs>
<g id="rotor" stroke="#dbe7f4" stroke-width=".58"><use href="#bridge"/><use href="#bridge" transform="rotate(120)"/><use href="#bridge" transform="rotate(240)"/></g>
<g id="traces"></g>
</svg></div>
    </div>
    <div class="scene separate">${column()}</div>
    <div class="scene suppress">${membrane()}</div>
    <div class="scene detect">
      ${cell()}
      <div class="trace">
        <div class="readout"><span>Conductivity</span><span class="minute">0.00 min</span></div>
        ${plot()}
        <div class="scale">EPA 300.1 Part A · illustrative reconstruction</div>
      </div>
    </div>
  </div>
  ${copy('SI-150 &nbsp; / &nbsp; Autosampler','One vial,<br><span class="wash">one sample.</span>',
    'The autosampler draws water from a selected vial and transfers it to the sample loop.')}
  <div class="copy" aria-hidden="true">
    <div class="heading" id="mode">Injection</div><h2 id="heading"></h2><p id="explain"></p>
    <div class="legend"><span>Eluent</span><span>Sample</span></div>
  </div>
  ${copy('02 &nbsp; / &nbsp; Separation','Inside the<br><span class="wash">column.</span>',
    'The guard protects the analytical column. Inside it, seven anions compete with carbonate for positively charged sites on the resin. Fluoride moves ahead as more strongly retained ions fall behind.',
    '<div class="ions">'+swatches+'</div>')}
  ${copy('03 &nbsp; / &nbsp; Suppression','A quieter<br><span class="wash">baseline.</span>',
    'Hydrogen ions cross the membrane into the eluent as sodium ions leave. Carbonate becomes weakly conducting carbonic acid, making the sample ions easier to detect.',
    '<div class="legend exchange-key"><span>H⁺ enters</span><span>Na⁺ leaves</span></div>')}
  ${copy('04 &nbsp; / &nbsp; Detection','From ion<br><span class="wash">to signal.</span>',
    'Each band passes between the electrodes of the conductivity cell. Watch the trace rise as the band arrives and fall as it clears the cell.')}
  ${copy('05 &nbsp; / &nbsp; Results','Seven ions,<br><span class="wash">one run.</span>',
    'Fluoride reaches the detector first. Sulfate arrives at about 18.4 minutes. Each peak marks a different anion in the drinking water standard.',
    '<div class="ions">'+swatches+'</div>')}
  <div class="decoration"></div>
  <div class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>`;

// Draw both rotor positions and the fluid fronts from one reversible timeline.
function sequence(root, frames) {
  const $ = id => root.querySelector('#' + id);
  const svg = 'http://www.w3.org/2000/svg';
  const ice = '#09c9ff', rose = '#fb349b';
  function trace(id, color) {
    const path = $(id);
    const length = path.getTotalLength();
    const g = document.createElementNS(svg, 'g');
    $('traces').append(g);
    const lines = [[color, 2.4], [color, 1.13], ['white', .25]].map(([stroke,width], i) => {
      const line = path.cloneNode();
      line.removeAttribute('id');
      line.setAttribute('stroke', stroke);
      line.setAttribute('stroke-width', width);
      if (!i) line.setAttribute('filter', 'url(#glow)');
      if (i === 2) line.setAttribute('stroke-dasharray', '1.25 4');
      g.append(line);
      return line;
    });
    return (from, to, time, opacity = 1) => {
      const a = clamp(from), b = clamp(to);
      g.style.opacity = b > a ? opacity : 0;
      if (b <= a) return;
      for (const line of lines.slice(0,2)) {
        line.setAttribute('stroke-dasharray', [0,a*length,(b-a)*length,length+1].join(' '));
      }
      lines[2].style.opacity = a === 0 && b === 1 && color === ice ? .9 : 0;
      lines[2].setAttribute('stroke-dashoffset', -time*15);
    };
  }
  const pump = trace('pump',ice), bypass = trace('bridge',ice), out = trace('out',ice);
  const supply = trace('source',rose), sample = trace('loop',rose), trail = trace('loop',ice);
  const enter = trace('pass',ice), leave = trace('exit',rose), flushed = trace('exit',ice);
  let last = -1, injecting;
  function update(t) {
    const mix = smooth((t - 7.48)/.98);
    const inFlight = frames[84] && !staticMode();
    const travel = inFlight ? ramp(2.5,3.05,t)*(1-ramp(5.8,6.4,t)) : 0;
    const tray = inFlight ? ramp(5.8,6.4,t) : ramp(4,4.8,t);
    // Keep full resolution in both holding positions. Do not blend adjacent
    // motion images. Doing that doubles fine edges on the rail and the lettering.
    const f = Math.round(84*ramp(2.5,6.4,t));
    if (travel && f !== last) {
      $('travel').src = frames[f];
      last = f;
    }
    $('travel').style.opacity = travel;
    $('product').style.opacity = (1-tray)*(1-travel);
    $('tray').style.opacity = tray;
    $('optics').style.opacity = 1-mix;
    $('valve').style.opacity = mix;
    if (mix <= 0) return;
    const sw = smooth((t-11.22)/.58);
    $('rotor').setAttribute('transform','rotate('+(-60*sw)+')');
    $('circuit').style.opacity = smooth((t-8)/.45);
    const load = (t-8.32)/.7, fill = (t-9.02)/1.91, sweep = (t-11.8)/2.35;
    pump(0,1,t);
    bypass(0,1,t,1-clamp(sw*10));
    out(0,1,t,1-clamp(sw*10));
    supply(0,load,t,1-smooth((t-10.96)/.23));
    enter(0,1,t,clamp(sw*10-9));
    sample(sweep,fill,t);
    trail(0,sweep,t);
    leave((t-14.15)/.85,(t-11.8)/.85,t);
    flushed(0,(t-14.15)/.85,t);
    const inj = t >= 11.5;
    if (inj !== injecting) {
      injecting = inj;
      $('mode').textContent = inj ? 'Injection  /  Inject' : 'Injection  /  Load';
      $('heading').innerHTML = inj ? 'Into the<br><span class="wash">flow path.</span>' : 'Fill the<br><span class="wash">sample loop.</span>';
      $('explain').textContent = inj
        ? 'The valve switches. Eluent now sweeps the sample out of the loop and toward the column.'
        : 'The sample fills the loop while the eluent flows directly to the column.';
    }
  }
  return update;
}

// Seven complete, concatenated RIFF/WebP files per request. No video seek latency.
async function loadGroup(group, frames, signal) {
  const url = asset('motion-' + String(group + 1).padStart(2, '0') + '.bin');
  const response = await fetch(url, {signal});
  if (!response.ok) throw Error('Missing motion group ' + group);
  const raw = await response.arrayBuffer();
  const data = new DataView(raw);
  let start = 0;
  for (let j=0; j<7; j++) {
    if (data.getUint32(start) !== 0x52494646 || data.getUint32(start+8) !== 0x57454250)
      throw Error('Invalid WebP');
    const end = start + data.getUint32(start+4,true) + 8;
    if (end > data.byteLength || end <= start + 12) throw Error('Incomplete WebP');
    const webp = new Blob([raw.slice(start,end)], {type:'image/webp'});
    frames[1+group*7+j] = URL.createObjectURL(webp);
    start = end;
  }
}

const between = (x,a,b,span=.012) => ramp(a-span,a+span,x)*(1-ramp(b-span,b+span,x));
const bounds = [0,.18,.42,.58,.86,1];
const captions = [
  'SI-150 + IC-150 · Blender illustration','Sample tray · illustrative configuration',
  'Six-port injection valve · flow schematic','Guard + analytical column · magnified resin bed',
  'Anion suppressor · membrane cross-section','Conductivity cell · schematic',''
];

function director(layer, frames) {
  const copies = [...layer.querySelectorAll('.copy')];
  const scenes = [...layer.querySelectorAll('.scene')];
  const bars = [...layer.querySelectorAll('.meter i')];
  const opening = sequence(layer,frames);
  const caption = layer.querySelector('.decoration');
  const result = layer.querySelector('.trace');
  const electrode = layer.querySelector('.cut-cell');
  return p => {
    const start = .065, valveAt = .091;
    const a = [start,valveAt,.18,.42,.58,.86,1.1];
    const soften = staticMode() ? .0002 : .006;
    let current = -1;
    copies.forEach((el,i)=>{
      const weight=ramp(a[i],a[i]+soften,p)*(1-ramp(a[i+1]-soften,a[i+1],p));
      if (p>=a[i]) current=i;
      el.style.opacity=weight;
      el.setAttribute('aria-hidden',String(weight<.5));
    });
    const cuts = [-.1,.18,.42,.58,1.1];
    scenes.forEach((el,i)=>{
      const visible=between(p,cuts[i],cuts[i+1],soften);
      el.style.opacity=visible;
      el.style.visibility=visible ? 'visible' : 'hidden';
      el.classList.toggle('active', visible >= .5);
      el.setAttribute('aria-hidden',String(visible<.5));
    });
    if(p<.195) opening(Math.min(15,p*15/.169));
    if(p>.165 && p<.44) moveBands(scenes[1],clamp((p-.18)/.24));
    if(p>.4 && p<.6) exchange(scenes[2],Math.max(0,p-.4)*20);
    if(p>.56) {
      // Reach the first peak shortly after detection starts. The peak and band
      // use the same time, including when the visitor scrolls in reverse.
      const minutes=20*clamp((p-.58)/.28);
      measure(scenes[3],minutes);
      const r = ramp(.835,.9,p);
      electrode.style.opacity=1-r;
      electrode.style.transform=`translateY(${-10*r}%)`;
      result.style.transform=`translateY(${-46*r}%) scale(${1+.04*r})`;
    }
    caption.textContent=captions[current+1];
    caption.hidden=current>=4;
    bars[0].parentElement.style.opacity=ramp(.07,.1,p);
    bars.forEach((el,i)=>el.style.setProperty('--n',100*clamp((p-bounds[i])/(bounds[i+1]-bounds[i]))+'%'));
  };
}

// Keep scroll, keyboard navigation and the existing guided tour on one timeline.
async function mount(sticky) {
  const controller = new AbortController();
  const {signal} = controller;
  const layer = document.createElement('div');
  layer.className='ic-story';
  layer.innerHTML=markup();
  const frames=[asset('system.webp')];
  const hero=sticky.parentElement;
  let raf=0;
  const stop = () => {
    cancelAnimationFrame(raf);
    controller.abort();
    frames.slice(1).forEach(f=>URL.revokeObjectURL(f));
    sticky.classList.remove('studio-ready');
    layer.remove();
  };
  const style=document.getElementById('studio-style');
  try {
    if (!style?.sheet) throw Error('Studio stylesheet unavailable');
    const images=[...layer.querySelectorAll('img[src]')];
    await Promise.all(images.map(img=>img.decode()));
    if(!sticky.isConnected) return stop();
    sticky.append(layer);
    const render = director(layer,frames);
    const update = () => {
      raf=0;
      if(!sticky.isConnected) return stop();
      const rect=hero.getBoundingClientRect();
      if(rect.bottom<0) return;
      render(clamp(-rect.top/Math.max(1,rect.height-window.innerHeight)));
    };
    const schedule=()=>{if(!raf) raf=requestAnimationFrame(update)};
    update();
    sticky.classList.add('studio-ready');
    window.addEventListener('scroll',schedule,{passive:true,signal});
    window.addEventListener('resize',schedule,{signal});
    reduced.addEventListener('change',schedule,{signal});
    enhanceSections(signal).catch(err=>console.warn("Keeping original system view",err));
    if(staticMode())return;
    // Load the original moving camera only for the short travelling shot.
    // The system, tray and later scenes do not depend on these requests.
    const buffer=[];
    let cursor=0;
    async function read() {
      while(cursor<12 && !signal.aborted) await loadGroup(cursor++,buffer,signal);
    }
    try {
      await Promise.all([read(),read(),read()]);
      frames.push(...buffer.slice(1));
      schedule();
    } catch {
      buffer.forEach(f=>URL.revokeObjectURL(f));
    }
  } catch(err) {
    stop();
    console.warn('Using the built-in IC scene',err);
  }
}
function start() {
  const sticky=document.querySelector('#top .hero__sticky');
  if(!sticky) return false;
  mount(sticky);
  return true;
}
if(!start()) {
  const watcher=new MutationObserver(()=>{ if(start()) watcher.disconnect() });
  watcher.observe(document.getElementById('root'),{childList:true,subtree:true});
}

