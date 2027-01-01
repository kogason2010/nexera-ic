// Run with Node 22+ from the repository root: node source/tests/studio.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bands, signal, moveBands, measure, exchange, plot, column, membrane, cell } from '../../opening/flow.js';

import { galleryView, tourAt, spring } from '../../opening/sections.js';
import { storyAt, reading } from '../../opening/suppress.js';
import { KEYS, RENDERS, FIELD, keyAt, pathAt, parts, matrices, flowPath, bandAlong } from '../../opening/flight.js';
// The System flight: stills hold in the middle of each module window (where the module buttons
// scroll to), the position only ever moves forward, and the frame count matches the packs.
for(let i=0;i<6;i++) assert.equal(tourAt(.1+(i+.5)/6*.83),i+1);
assert.equal(tourAt(.05),0); assert.equal(tourAt(.97),7);
for(let p=0,last=0;p<=1;p+=.001){ const g=tourAt(p); assert(g>=last-1e-9); last=g; }
assert.equal(KEYS,85); assert.equal(RENDERS.length,67);
for(let n=0;n<KEYS;n++) assert(Math.abs(pathAt(keyAt(n))-n)<1e-6);
{ // the scroll spring settles on its goal and never overshoots
  let x=0,v=0; for(let i=0;i<120;i++){ [x,v]=spring(x,v,1,1/60); assert(x<=1+1e-9) } assert(Math.abs(x-1)<1e-4);
}
{ // open doors swing out in front of the cabinet (negative y), about their own outer edges
  const put=(m,x,y)=>[m[0]*x+m[4]*y+m[12],m[1]*x+m[5]*y+m[13]], p=parts(3), d=parts(6), near=(a,b)=>assert(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6);
  near(put(p[2],-125,3),[-125,3]); near(put(p[3],125,4),[125,4]); near(put(d[5],141,3),[141,3]); near(put(d[6],391,4),[391,4]);
  assert(put(p[2],24,3)[1]<-100 && put(p[3],22,4)[1]<-90 && put(d[5],290,3)[1]<-100 && put(d[6],288,4)[1]<-90);
  for(const g of [0,1,7]) near(put(parts(g)[2],24,3),[24,3]);
}
assert.equal(matrices(4)[4],null); assert(matrices(6)[4]);
{ // the flow: one continuous distance along the tubing, and faster ions stay ahead of slower ones
  const path=flowPath(); let last=-1;
  for(const q of path.points){ assert(q.s>=last); last=q.s; }
  for(let t=0;t<25;t+=.1) for(let i=1;i<bands.length;i++) assert(bandAlong(path,t,bands[i][1])<=bandAlong(path,t,bands[i-1][1])+1e-9);
  assert(bandAlong(path,25,bands.at(-1)[1])>path.cell);
}
assert(FIELD.span>=1.95 && FIELD.v>=1.5);
{ // Suppression: scrolling only ever lowers the background of a run, and raises its peaks
  let last={cation:0,done:0};
  for(let p=0;p<=1;p+=.005){ const s=storyAt(p); if((s.cation>.5)===(last.cation>.5)) assert(s.done>=last.done-1e-9); last=s; }
  assert.equal(storyAt(.1).done,0); assert.equal(storyAt(.7).done,1); assert(storyAt(.79).done<.05); assert.equal(storyAt(1).done,1);
  for(const run of ['anion','cation']){
    assert(reading(run,9.2,1)<reading(run,9.2,0)/5);
    const t=run==='anion'?7.72:3.43; assert(reading(run,t,1)-reading(run,10.9,1) > 2*(reading(run,t,0)-reading(run,10.9,0)));
  }
}
import { bandAt, timeAt, S } from '../../opening/world.js';
// The flow world: every band reaches the middle of the conductivity cell at its EPA retention time,
// and the faster bands lead all the way along the path.
for(const [i,[symbol,time]] of bands.entries()){
  assert(Math.abs(bandAt(i,time)-S.cellMid)<1e-6,symbol);
  assert(Math.abs(timeAt(i,bandAt(i,7.3))-7.3)<1e-6,symbol);
  if(i) assert(bandAt(i,10)<bandAt(i-1,10),symbol);
}
const alternate=['IC-9','IC-1','IC-9','column','supp','cell','IC-8','IC-7'];
for(const [i,time] of [0,...Array.from({length:6},(_,j)=>.1+(j+.5)*.83/6),1].entries()){
  assert.equal(galleryView(time).name,'IC-'+(i+1));
  assert.equal(galleryView(time,true).name,alternate[i]);
}

const files=['film.js','flow.js','world.js','flight.js','flight-mesh.bin','suppress.js','opening-mesh.bin',
  ...Array.from({length:12},(_,i)=>'flight-'+String(i+1).padStart(2,'0')+'.bin'),'studio.css','sections.js','valve.webp','system.webp',
  ...Array.from({length:3},(_,i)=>'opening-'+String(i+1).padStart(2,'0')+'.bin'),
  ...['s000','system','compact','s084','tray-small','column','supp','cell','column-small','supp-small','cell-small',
    ...Array.from({length:9},(_,i)=>'IC-'+(i+1)),...Array.from({length:8},(_,i)=>'tour-'+i)].map(n=>'art/'+n+'.webp')];
for(const file of files){
  const primary=await readFile('opening/'+file);
  assert.deepEqual(await readFile('source/public/opening/'+file),primary,file);
  if(file.startsWith('art/')){
    const name=file.slice(4,-5);
    const widths={s000:3840,system:2000,compact:1100,s084:1800,'tray-small':1050,'IC-1':1350,'IC-9':1350};
    const width=widths[name] ?? (name.startsWith('IC-') || name.startsWith('tour-') ? 1100 : name.endsWith('-small') ? 960 : 1728);
    const height=width===960 || width===1728 ? width*9/16 : width*.8;
    assert.equal(primary.toString('ascii',12,16),'VP8X');
    assert.equal(primary.readUIntLE(24,3)+1,width,file);
    assert.equal(primary.readUIntLE(27,3)+1,height,file);
  }
  if(file.endsWith('.webp')||file.endsWith('.bin')&&!file.includes('mesh')){
    let start=0,count=0;
    while(start<primary.length){
      assert.equal(primary.toString('ascii',start,start+4),'RIFF');
      assert.equal(primary.toString('ascii',start+8,start+12),'WEBP');
      start+=primary.readUInt32LE(start+4)+8;
      count++;
    }
    assert.equal(start,primary.length);
    assert.equal(count,file==='flight-12.bin'?2:file.startsWith('flight-')?12:file==='opening-03.bin'?6:file.startsWith('opening-')?10:1);
  }
}

const data=await readFile('source/src/data/nexera.ts','utf8');
const palette=await readFile('source/src/utils/chroma.ts','utf8');
for(const [symbol,time,height,color] of bands){
  assert(data.split('export const EPA_A')[1].split('export const EPA_B')[0].includes(`formula: '${symbol}', tR: ${time}`));
  assert(palette.includes(color));
  assert(Math.abs(signal(time)-height-.06)<.01);
}
assert.equal(bands.length,7);
for(const render of [column,membrane,cell,plot]){
  assert.doesNotMatch(render(),/NaN|undefined|Infinity/);
}
function el(){
  return {style:{},dataset:{},setAttribute(k,v){this[k]=String(v)}};
}
const children={};
for (const name of ['.apex','.pulse g','.band','.incoming','.outgoing','.stream circle','text','path']){
  children[name]=Array.from({length:name==='text'?12:7},el);
}
const root={
  querySelector(key){return children[key]??=el()},
  querySelectorAll(key){return children[key]},
};
children['.exchange']={...el(),querySelectorAll:root.querySelectorAll};
for(const p of [0,.5,1,.7,0]){
  moveBands(root,p);
  measure(root,p*20);
  exchange(root,p*3,p>.7);
  assert.equal(children['.minute'].textContent,(p*20).toFixed(2)+' min');
  assert.equal(children['.incoming'][0].textContent,p>.7?'OH⁻':'H⁺');
  if(p===1) assert(children['.apex'].every(g=>g.style.opacity===1));
  if(!p) assert(children['.apex'].every(g=>g.style.opacity===0));
}
for(const [i,band] of bands.entries()){
  measure(root,band[1]);
  assert.equal(children['.pulse g'][i].transform,'translate(0 0)');
}
console.log('Studio assets, flow-world timing, live opening, System flight, suppression story, gallery views, frame packs, band motion, exchange direction and peak synchronization passed.');
