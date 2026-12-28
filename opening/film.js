// Optional progressive enhancement shared by Vite's public directory and GitHub Pages.
// The React hero remains functional if the module or render assets cannot load.
const asset = name => new URL(name, import.meta.url).href;
const markup = `<style>
:host {
  position:absolute; inset:0; pointer-events:none; overflow:hidden;
  background: radial-gradient(ellipse at 75% 48%,#122339,transparent 62%), #060a11;
  --soft:#a0b5cb; --mono:'IBM Plex Mono',monospace;
}
* { box-sizing:border-box }
#stage {
  position:absolute; width:min(53vw,92svh); aspect-ratio:10/9;
  top:50%; left:73.5%; transform:translate(-50%,-50%); isolation:isolate;
}
#optics,#valve{position:absolute;inset:0;mask-image:linear-gradient(90deg,transparent,#000 14%,black 86%,transparent),linear-gradient(0deg,transparent,black 13%,black 82%,transparent);mask-composite:intersect}
#optics img,#valve img,#valve svg{display:block;position:absolute;width:100%;height:100%;inset:0}#valve{opacity:0}
#focus{position:absolute;width:7%;aspect-ratio:1;border:1.5px solid #8feaff;border-radius:50%;left:50.35%;top:46.3%;transform:translate(-50%,-50%);box-shadow:0 0 15px #40cfff77,inset 0 0 10px #40cfff77;opacity:0}
#focus:after{position:absolute;content:'';inset:-22%;border:1px solid #92e8ff80;border-radius:50%}

article {
  position:absolute; top:50%; left:var(--gutter,6vw);
  width:min(41vw,640px); transform:translateY(-50%);
}
h2 { color:#f3f7ff; font:400 min(6vw,11svh)/1 'Inter Tight',sans-serif; letter-spacing:-.055em; margin:.32em 0 }
.wash { color:transparent; background:linear-gradient(105deg,#ddf4ff,#83ddff,#bfacff); background-clip:text }
p { color:#becadd; font:400 clamp(14px,1.3vw,21px)/1.56 Inter,sans-serif; margin:0; max-width:26em }
.tag,.label,.legend { font:12px var(--mono); color:#a5d9f5; letter-spacing:.075em; text-transform:uppercase }
.tag { position:absolute; bottom:11%; left:73.5%; transform:translateX(-50%); color:var(--soft); font-size:10px; white-space:nowrap }
.legend { display:flex; gap:2em; margin-top:1.5em; color:#d1dff1 }
.legend span:before { content:''; display:inline-block; width:15px; height:3px; margin:0 .7em .3em 0; background:#55e9ff }
.legend span+span:before { background:#ff93cf }
@media(max-width:900px) {
  #stage { top:28%; left:50%; width:min(88vw,42svh) }
  .tag { display:none }
  article { top:66%; width:83vw }
  h2 { font-size:min(10vw,6svh) }
  p { font-size:clamp(13px,1.86svh,17px); max-width:34em }
  .label,.legend { font-size:10px }
}
@media(max-width:900px) and (orientation:landscape) {
  #stage { top:48%; left:74%; width:min(49vw,79svh) }
  article { width:41vw; top:51% }
  h2 { font-size:9svh }
}
</style>

<div id="stage">
<div id="optics"><img id="base" alt="Blender rendering of the autosampler and ion chromatograph" data-src="system.webp"><img alt="" id="next"><div id="focus"></div></div>
<div id="valve"><img data-src="valve.webp" alt="Illustrative six-port injection valve with sample loop">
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

<article style="opacity:0"><div class="label">SI-150 &nbsp; / &nbsp; Autosampler</div><h2>One vial,<br><span class="wash">one sample.</span></h2><p>The autosampler draws water from the selected vial and transfers it to the sample loop.</p></article>
<article style="opacity:0"><div class="label" id="mode">Injection &nbsp; / &nbsp; Load</div><h2 id="heading">Fill the<br><span class="wash">sample loop.</span></h2><p id="explain">The sample fills the loop while the eluent flows directly to the column.</p>
<div class="legend"><span>Eluent</span><span>Sample</span></div></article>
<div class="tag" id="tag"></div>`;

const clamp = x => Math.max(0, Math.min(1, x));
function smooth(x) {
  const p = clamp(x);
  return p * p * (3 - 2 * p);
}

// Draw both rotor positions and the fluid fronts from one reversible timeline.
function sequence(root, frameURL, stride = 1) {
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
    const f = Math.min(84, t < 2 ? 6*t : 12 + 16*(t-2));
    const a = Math.floor(f/stride)*stride, b = Math.min(84,a+stride);
    if (a !== last) {
      $('base').src = frameURL(a);
      $('next').src = frameURL(b);
      last = a;
    }
    $('next').style.opacity = (f-a)/stride;
    $('optics').style.opacity = 1-mix;
    $('focus').style.opacity = smooth((t-6.52)/.28)*(1-mix);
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
async function mount(sticky) {
  const hero = sticky.parentElement;
  const frames = [asset('system.webp')];
  const controller = new AbortController();
  const {signal} = controller;
  const layer = document.createElement('div');
  layer.setAttribute('class', 'ic-opening');
  const root = layer.attachShadow({mode:'open'});
  root.innerHTML = markup;
  const style = document.createElement('style');
  style.textContent = `
    .hero__sticky.has-film .hero__product {visibility:hidden!important}
    .has-film .ic-opening {z-index:2}
    .has-film .hero__intro, .has-film .hero__scroll {z-index:3}
    .has-film .hero__intro {pointer-events:none}
    .has-film.show-film .hero__labels {display:none}
    .has-film.show-film .hero__captions, .has-film.show-film .hero__rail {visibility:hidden}
  `;
  function cleanup() {
    if (signal.aborted) return;
    controller.abort();
    layer.remove();
    style.remove();
    sticky.classList.remove('has-film','show-film');
    frames.slice(1).forEach(url => URL.revokeObjectURL(url));
  }
  try {
    const imgs = [...root.querySelectorAll('img[data-src]')];
    for (const image of imgs) image.src = asset(image.dataset.src);
    await Promise.all(imgs.map(image => image.decode()));
    if (!sticky.isConnected) return;
    document.head.append(style);
    sticky.append(layer);
    sticky.classList.add('has-film');
    const [sampler, valve] = root.querySelectorAll('article');
    const caption = root.querySelector('#tag');
    const stage = root.querySelector('#stage');
    const paint = sequence(root, i => frames[i] || frames[0]);
    const mobile = matchMedia('(max-width:900px)');
    let ready = false, prev = -1;
    function sync() {
      if (!sticky.isConnected) return cleanup();
      const box = hero.getBoundingClientRect();
      const progress = clamp(-box.top / Math.max(1, box.height - window.innerHeight));
      // The original ion-exchange scene begins at progress 0.18.
      const end = ready ? .18 : .077;
      const alpha = 1 - smooth((progress - end + .014)/.014);
      if (!alpha && prev === 0) return;
      prev = alpha;
      layer.style.opacity = alpha;
      layer.hidden = !alpha;
      sticky.classList.toggle('show-film', alpha > .5);
      if (!alpha) return;
      const t = ready ? Math.min(15, progress * 15 / .169) : 0;
      paint(t);
      const tray = smooth((t - 5.96)/.7), cut = smooth((t - 7.64)/.72);
      sampler.style.opacity = tray * (1-cut);
      sampler.setAttribute('aria-hidden', String(tray * (1-cut) < .5));
      valve.style.opacity = cut;
      valve.setAttribute('aria-hidden', String(cut < .5));
      if (mobile.matches) {
        stage.style.top = (25 + 5*tray)+'%';
        stage.style.width = 'min(89vw,'+(34 + 12*tray)+'svh)';
      } else {
        stage.style.top = stage.style.width = '';
      }
      caption.textContent = t < 4 ? 'SI-150 + IC-150 · Illustrative model' :
        t < 8 ? 'Illustrative sample tray' : 'Six-port valve · Schematic';
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    reduced.addEventListener('change',cleanup,{signal});
    window.addEventListener('scroll',sync,{passive:true,signal});
    window.addEventListener('resize',sync,{signal});
    sync();
    if (reduced.matches || navigator.connection?.saveData || signal.aborted) return;
    let cursor = 0;
    async function load() {
      while (cursor < 12 && !signal.aborted) await loadGroup(cursor++,frames,signal);
    }
    await Promise.all([load(),load(),load()]);
    ready = true;
    if (!signal.aborted) sync();
  } catch (error) {
    cleanup();
  }
}

function start() {
  const sticky = document.querySelector('#top .hero__sticky');
  if (!sticky) return false;
  mount(sticky);
  return true;
}
if (!start()) {
  const observer = new MutationObserver(() => { if (start()) observer.disconnect(); });
  observer.observe(document.getElementById('root'), {childList:true,subtree:true});
}
