// The Suppression section: ions crossing the membranes of the Blender cutaway, and what the
// conductivity cell would see, side by side. Both follow one number, how far suppression has gone,
// so the background drains out of the trace as the sodium leaves the channel.
// Illustrative: ion counts, speeds and signal levels are chosen to be readable, not measured.
import { bands, clamp, ramp, url } from './flow.js';

/* ---------- the story, by scroll position ---------- */
// Steps 1–3 follow an anion run, step 4 a cation run. `done` is how complete suppression is.
export function storyAt(p) {
  const cation = ramp(.735, .775, p);
  const anions = ramp(.27, .66, p), cations = ramp(.8, .92, p);
  return { cation, done: cation > .5 ? cations : anions };
}
const ANIONS = { ions: bands.map(([name, time, height, color]) => ({ name, time, height, color, sharp: Math.sqrt(4200) / time })),
  carrier: { name: 'Na⁺', color: '#ffb97c' }, partner: { name: 'CO₃²⁻', color: '#9aa8ff' }, fresh: { name: 'H⁺', color: '#95f4ff' }, product: 'H₂CO₃', way: 1, tallest: 12 };
// ASTM D6919-17: retention times, heights and widths as in the Dual channel section.
const CATIONS = { ions: [['Li⁺',3.43,9.9,.07,'#63d3ff'],['Na⁺',3.74,6.6,.075,'#7cb8ff'],['NH₄⁺',4.2,2.7,.085,'#999dff'],['K⁺',4.7,1.6,.095,'#b78dff'],['Mg²⁺',12,2.8,.24,'#ff9c8c'],['Ca²⁺',16,3.6,.3,'#ffbf6a']]
  .map(([name, time, height, sigma, color]) => ({ name, time, height, color, sharp: 1 / sigma })),
  carrier: { name: 'MSA⁻', color: '#ff9ed2' }, partner: { name: 'H⁺', color: '#95f4ff' }, fresh: { name: 'OH⁻', color: '#8fb8ff' }, product: 'H₂O', way: -1, tallest: 9.9 };

/* The trace, as a fraction of full scale, `t` minutes in. Background falls and peaks grow together. */
export function reading(run, t, done, noise = 0) {
  const set = run === 'cation' ? CATIONS : ANIONS;
  const floor = .6 + (.035 - .6) * done, gain = (.2 + (.8 - .2) * done) / set.tallest, rough = .021 + (.0016 - .021) * done;
  return floor + rough * noise + set.ions.reduce((sum, i) => sum + gain * i.height * Math.exp(-.5 * ((t - i.time) * i.sharp) ** 2), 0);
}

/* ---------- drawing ---------- */
const LOOP = 13, MINUTES = 20, LEAD = .9;       // seconds a run takes on screen, its length, and suppressor-to-cell in minutes
const rnd = (() => { let a = 11; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
const COUNT = 30;
const eluent = Array.from({ length: COUNT }, (_, i) => ({ start: (i + rnd() * .7) / COUNT, lane: (rnd() - .5) * 1.7, exit: -36 + 66 * ((i * 11 + 3) % COUNT) / COUNT, turn: (i * 7 % COUNT) / COUNT, size: .8 + rnd() * .35 }));
const sampleDots = Array.from({ length: 22 }, () => [(rnd() - .5) * 2, (rnd() - .5) * 2, .25 + rnd() * .3]);
const rough = Array.from({ length: 900 }, () => rnd() + rnd() + rnd() - 1.5);
const rgba = (hex, a) => `rgba(${[1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16)).join()},${a})`;
const mix = (a, b, t) => '#' + [1,3,5].map(i => Math.round(parseInt(a.slice(i,i+2),16) * (1 - t) + parseInt(b.slice(i,i+2),16) * t).toString(16).padStart(2,'0')).join('');

function fit(canvas) {
  const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return [r.width, r.height, d];
}

/* The cutaway, in its own 160 × 90 units: membranes at y = −6 and 6.5, the channel between them. */
function drawChannel(canvas, set, done, alpha, time, clear) {
  const [w, , d] = fit(canvas), ctx = canvas.getContext('2d'), s = w * d / 160;
  if (clear) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  if (alpha <= .01) return;
  ctx.setTransform(s, 0, 0, s, 80 * s, 45 * s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const dot = (x, y, r, color, a) => { if (a > .01) { ctx.fillStyle = rgba(color, a * alpha); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } };
  const word = (text, x, y, color, a, size = 3.1) => { if (a > .01) { ctx.font = `600 ${size}px Inter,Arial,sans-serif`; ctx.fillStyle = rgba(color, a * alpha); ctx.fillText(text, x, y); } };
  const wide = x => ramp(-60, -50, x) * (1 - ramp(50, 60, x));             // tube → channel → tube

  // The background the cell would see: a glow of charge that thins out where sodium has left.
  const glow = ctx.createLinearGradient(-50, 0, 50, 0);
  glow.addColorStop(0, rgba(set.carrier.color, .2 * alpha)); glow.addColorStop(1, rgba(set.carrier.color, .2 * (1 - done) * alpha));
  ctx.fillStyle = glow; ctx.fillRect(-50, -4.6, 100, 9.6);

  for (const e of eluent) {
    const x = -80 + 160 * ((e.start + time * .07) % 1), room = .35 + 3.1 * wide(x), y = e.lane * room, ends = ramp(-80, -72, x) * (1 - ramp(72, 80, x));
    const leaves = ramp(e.turn * .75, e.turn * .75 + .25, done);           // ions join the exchange one after another
    // `gone` fades an ion that has crossed. One that has only half joined in returns to the stream.
    const crossed = ramp(e.exit, e.exit + 14, x), gone = 1 - leaves * ramp(.72, 1, crossed), out = crossed * leaves * (1 - ramp(32, 44, x)), came = ramp(e.exit - 9, e.exit + 3, x), calm = ramp(e.exit, e.exit + 9, x) * leaves;
    const size = e.size * (.55 + .45 * wide(x));
    // Partner ion: stays in the channel and ends up as part of a weakly conducting molecule.
    dot(x + 1.9, y + .5, 1.02 * size, mix(set.partner.color, '#8797a8', calm), (.85 - .5 * calm) * ends);
    // Carrier: crosses the membrane towards its electrode.
    const cy = y + set.way * out * (12.5 - set.way * y);
    dot(x, cy, .92 * size, set.carrier.color, .95 * ends * gone);
    if (out > .12) word(set.carrier.name, x + 4.1, cy, set.carrier.color, leaves * ramp(.12, .35, out) * gone * (1 - ramp(30, 42, x)));
    // Its replacement comes in through the other membrane.
    if (leaves > .01 && x > e.exit - 9 && x < e.exit + 12) {
      const iy = -set.way * 12.5 + (y + set.way * 12.5) * came, a = leaves * ramp(0, .18, came) * (1 - calm);
      dot(x - .4, iy, .92 * size, set.fresh.color, a);
      word(set.fresh.name, x - 4, iy, set.fresh.color, a * (1 - ramp(.8, 1, came)));
    }
  }
  word(set.product, 66, -6.6, '#b9c9d8', ramp(.6, .95, done), 2.9);

  // The sample goes straight through, each ion on its way to the peak that is about to be drawn.
  const minute = (time % LOOP) / LOOP * (MINUTES + 2.4) - .6;
  for (const ion of set.ions) {
    const x = (minute - (ion.time - LEAD)) * 46;
    if (Math.abs(x) > 84) continue;
    const ends = ramp(-80, -70, x) * (1 - ramp(70, 80, x)), room = .4 + 3.3 * wide(x);
    ctx.save(); ctx.translate(x, 0); ctx.scale(6.5, room * 1.3);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgba(ion.color, .62 * ends * alpha)); g.addColorStop(1, rgba(ion.color, 0));
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    for (const [a, b, r] of sampleDots) dot(x + a * 4.6, b * room * .9, r, ion.color, ends);
    word(ion.name, x, -9.3 * wide(x) - 2.2, ion.color, ends * wide(x) * .95, 3.2);
  }
}

function drawTrace(canvas, run, done, alpha, time, whole, clear) {
  const [w, h, d] = fit(canvas), ctx = canvas.getContext('2d'), set = run === 'cation' ? CATIONS : ANIONS;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  if (clear) ctx.clearRect(0, 0, w, h);
  if (alpha <= .01) return;
  ctx.globalAlpha = alpha;
  const tiny = w < 420, left = 2, right = w - 2, top = tiny ? 30 : 38, foot = h - (tiny ? 20 : 24), X = t => left + (right - left) * t / MINUTES, Y = v => foot - (foot - top) * v;
  const mono = (px, weight = 400) => `${weight} ${px}px "IBM Plex Mono",ui-monospace,monospace`;
  const floor = reading(run, 8.9 + (run === 'cation' ? 0 : 2.6), done), tint = mix('#ffb97c', '#5fdcff', done);
  const minute = whole ? MINUTES : Math.min(MINUTES, Math.max(0, (time % LOOP) / LOOP * (MINUTES + 2.4) - .6));

  // Background, as a filled level.
  const wash = ctx.createLinearGradient(0, Y(floor), 0, foot); wash.addColorStop(0, rgba(tint, .34)); wash.addColorStop(1, rgba(tint, .05));
  ctx.fillStyle = wash; ctx.fillRect(left, Y(floor), right - left, foot - Y(floor));
  ctx.strokeStyle = 'rgba(165,195,220,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, foot + .5); ctx.lineTo(right, foot + .5); ctx.stroke();

  const N = rough.length;
  const line = (to, color, width) => {
    ctx.beginPath();
    for (let i = 0; i < N; i++) { const t = i / (N - 1) * MINUTES; if (t > to) break; const y = Y(reading(run, t, done, rough[i])); i ? ctx.lineTo(X(t), y) : ctx.moveTo(X(t), y); }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke();
  };
  line(MINUTES, 'rgba(165,195,220,.28)', 1);
  line(minute, mix('#ffd0a3', '#9cecff', done), 1.8);
  if (!whole && minute > 0 && minute < MINUTES) {
    const y = Y(reading(run, minute, done, rough[Math.floor(minute / MINUTES * (N - 1))]));
    ctx.fillStyle = '#f2feff'; ctx.shadowColor = '#7fe6ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(X(minute), y, 3.4, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  // Names appear once the peaks stand clear of the noise.
  ctx.textAlign = 'center'; ctx.font = mono(tiny ? 9.5 : 12, 500);
  set.ions.forEach((ion, i) => {
    const near = set.ions[i - 1] && X(ion.time) - X(set.ions[i - 1].time) < 26, peak = reading(run, ion.time, done);
    ctx.fillStyle = rgba(ion.color, ramp(.5, .9, done) * (minute >= ion.time || whole ? 1 : .45));
    ctx.fillText(ion.name, X(ion.time) + (near ? 7 : 0), Math.max(top - 8, Y(peak) - 9));
  });
  // What to look at.
  ctx.textAlign = 'left'; ctx.font = mono(tiny ? 10 : 12); ctx.fillStyle = '#a9bdd2';
  ctx.fillText(run === 'cation' ? 'Signal at the cell · cation run' : 'Signal at the cell · anion run', left, 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = tint; ctx.font = mono(tiny ? 10 : 12, 500);
  ctx.fillText(done < .12 ? 'High, noisy background' : done < .9 ? 'Background falling' : 'Background suppressed', right, 12);
  ctx.fillStyle = rgba(tint, 1 - ramp(.5, .8, done)); ctx.textAlign = 'left';
  ctx.fillText('Background', left + 10, Y(floor) + 20);
  ctx.textAlign = 'center'; ctx.font = mono(tiny ? 9 : 11); ctx.fillStyle = '#7f93a8';
  for (const t of [5, 10, 15]) ctx.fillText(t + ' min', X(t), h - 6);
  ctx.globalAlpha = 1;
}

/* ---------- the section ---------- */
export async function suppression(holder, signal) {
  const stage = document.createElement('div');
  stage.className = 'suppress';
  stage.innerHTML = `<div class="suppress-cut"><img src="${url('supp')}" srcset="${url('supp-small')} 960w, ${url('supp')} 1728w" sizes="(max-width:900px) 96vw, 60vw" alt="" decoding="async"><canvas aria-hidden="true"></canvas></div>
    <div class="suppress-key" aria-hidden="true"><span></span><span></span></div>
    <canvas class="suppress-trace" aria-hidden="true"></canvas>
    <p class="suppress-note" aria-hidden="true">Schematic · signal levels illustrative</p>`;
  const section = holder.closest('#science'), [channel, trace] = stage.querySelectorAll('canvas'), [inKey, outKey] = stage.querySelectorAll('.suppress-key span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), still = () => reduced.matches || navigator.connection?.saveData;
  await stage.querySelector('img').decode();
  if (signal.aborted) return;
  holder.append(stage);
  holder.classList.add('studio-supp');
  let raf = 0, then = 0, time = 2, shown = null, run = '';
  const where = () => { const b = section.getBoundingClientRect(); return [b.top < innerHeight && b.bottom > 0, clamp(-b.top / Math.max(1, b.height - innerHeight))]; };
  function frame(now) {
    raf = 0;
    const [visible, goal] = where();
    if (!visible) return;
    const dt = Math.min(.1, Math.max(0, (now - then) / 1000)); then = now;
    shown = shown === null || still() ? goal : shown + (goal - shown) * (1 - Math.exp(-dt / .14));
    if (!still()) time += dt;
    const { cation, done } = storyAt(shown), t = still() ? 4.4 : time;
    // One run fades out fully before the other fades in, so their ions never mix on screen.
    const a = clamp(1 - cation * 2), c = clamp(cation * 2 - 1);
    drawChannel(channel, ANIONS, done, a, t, true); drawChannel(channel, CATIONS, done, c, t, false);
    drawTrace(trace, 'anion', done, a, t, still(), true); drawTrace(trace, 'cation', done, c, t, still(), false);
    const next = cation > .5 ? 'cation' : 'anion';
    if (next !== run) {
      run = next; const set = run === 'cation' ? CATIONS : ANIONS;
      inKey.textContent = set.fresh.name + ' enters'; outKey.textContent = set.carrier.name + ' leaves';
      inKey.style.setProperty('--ion', set.fresh.color); outKey.style.setProperty('--ion', set.carrier.color);
    }
    if (!still() || Math.abs(goal - shown) > 1e-4) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && where()[0]) { then = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener('resize', wake, { signal });
  reduced.addEventListener('change', wake, { signal });
  signal.addEventListener('abort', () => { cancelAnimationFrame(raf); stage.remove(); holder.classList.remove('studio-supp'); });
  return wake;
}
