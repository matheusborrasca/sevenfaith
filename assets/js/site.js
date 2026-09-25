/* Seven Faith Co · site.js · v2 */
(function(){
'use strict';

/* ================= utilidades ================= */
const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (p, e0, e1) => { const t = clamp((p - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const rng = seed => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const pad = n => String(n).padStart(2, '0');
const tc = (sec, fps) => { fps = fps || 24; sec = Math.max(0, sec); const f = Math.floor((sec % 1) * fps), s = Math.floor(sec) % 60, m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600); return pad(h) + ':' + pad(m) + ':' + pad(s) + ':' + pad(f); };
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + pad(s % 60); };
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };
const safePlay = v => { try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch(e){} };

document.documentElement.classList.add('js');
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const FINE = matchMedia('(hover: hover) and (pointer: fine)');
const SMALL = matchMedia('(max-width: 720px)');
const DPR = Math.min(2, window.devicePixelRatio || 1);
const TOTAL_TC = 6 * 60 + 33; /* a página inteira vale 06:33 */
const CAN_H264 = (() => { const v = document.createElement('video'); return !!(v.canPlayType && v.canPlayType('video/mp4; codecs="avc1.640028"')); })();
const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);
let playerOpen = false;

/* ================= som (Web Audio, sem arquivos) ================= */
const Sound = (() => {
  let ctx = null, master = null, on = false;
  const ducks = new Set();
  function init(){
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460; lp.Q.value = .7; lp.connect(master);
    const voice = (type, f, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg).connect(lp); o.start(); return o; };
    voice('sine', 55, .55); voice('triangle', 82.41, .2); voice('sine', 110.3, .09); voice('sine', 164.8, .035);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = buf; ns.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = .45;
    const gn = ctx.createGain(); gn.gain.value = .045; ns.connect(bp).connect(gn).connect(master); ns.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = .045; const lg = ctx.createGain(); lg.gain.value = 170; lfo.connect(lg).connect(lp.frequency); lfo.start();
    Sound._noise = buf;
    return true;
  }
  function ramp(){ if (!ctx) return; const t = on && !ducks.size ? .12 : 0; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(t, ctx.currentTime, .7); }
  function set(v){ on = v; if (v && !ctx && !init()) return; if (ctx && ctx.state === 'suspended') ctx.resume(); ramp(); }
  function duck(key, v){ if (v) ducks.add(key); else ducks.delete(key); ramp(); }
  function whoosh(){
    if (!on || !ctx || ducks.size) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = Sound._noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(2600, t + .55);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .18); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    src.connect(bp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + 1);
  }
  function clap(){
    if (!on || !ctx) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = Sound._noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const g = ctx.createGain(); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .12);
    src.connect(hp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + .15);
  }
  return { set, duck, whoosh, clap, get on(){ return on; } };
})();

const sndBtn = $('#snd');
let wantSound = store.get('sfc-som') === '1';
if (sndBtn){
  sndBtn.setAttribute('aria-pressed', wantSound ? 'true' : 'false');
  sndBtn.addEventListener('click', () => {
    wantSound = !(sndBtn.getAttribute('aria-pressed') === 'true');
    sndBtn.setAttribute('aria-pressed', wantSound ? 'true' : 'false');
    store.set('sfc-som', wantSound ? '1' : '0');
    Sound.set(wantSound);
  });
  if (wantSound){
    const first = () => { if (wantSound) Sound.set(true); removeEventListener('pointerdown', first); removeEventListener('keydown', first); };
    addEventListener('pointerdown', first); addEventListener('keydown', first);
  }
}

/* ================= divisão de texto ================= */
function splitWords(el, spread, seed){
  const r = rng(seed || 7);
  const words = [];
  const walk = node => {
    Array.from(node.childNodes).forEach(ch => {
      if (ch.nodeType === 3){
        const parts = ch.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)){ frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w'; w.textContent = p; frag.appendChild(w); words.push(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1) walk(ch);
    });
  };
  walk(el);
  const n = words.length;
  words.forEach((w, i) => w.style.setProperty('--th', ((i / Math.max(1, n - 1)) * spread + r() * .04).toFixed(3)));
  return words;
}
function splitFocus(el){
  const txt = el.innerHTML;
  el.innerHTML = '<span class="focus-wrap"><span class="focus-soft" aria-hidden="true">' + txt + '</span><span class="focus-sharp">' + txt + '</span></span>';
}
(function(){
  const b1 = $('.band-1 .band-line');
  if (b1){ b1.innerHTML = '<span class="ln">Sem set.</span> <span class="ln">Sem diária.</span> <span class="ln">Sem limite de cenário.</span>'; splitWords(b1, .5, 11); }
  const b2 = $('.band-2 .band-line'); if (b2) splitFocus(b2);
  const st = $('.settle-title'); if (st) splitWords(st, .42, 23);
})();

/* ================= portões da abertura estática ================= */
const GATES = [
  '(max-width: 720px)',
  '(orientation: portrait) and (max-width: 1024px)',
  '(orientation: portrait) and (pointer: coarse)',
  '(orientation: landscape) and (pointer: coarse) and (max-height: 560px)',
  '(prefers-reduced-motion: reduce)'
];
const MQLS = GATES.map(q => matchMedia(q));
const isStatic = () => MQLS.some(m => m.matches);

/* ================= elementos da abertura ================= */
const hero = $('.hero'), stage = $('.hero-stage'), video = $('.hero-video'), posterLayer = $('.poster');
const ring = $('.ring'), dimEl = $('.dim');
const intro = $('.intro'), introLogo = $('.intro-logo'), introMono = $('.intro-mono'), introTc = $('.intro-tc');
const verseTxt = $('.verse-633');
const bands = $$('.band').map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b, ramp: el.dataset.ramp ? +el.dataset.ramp : 0, op: -1, k: -1, live: null, first: false, last: el.classList.contains('settle') }));
bands.forEach(b => { if (b.el.classList.contains('band-1')) b.ramp = .06; if (b.el.classList.contains('band-2')) b.ramp = .05; if (b.last) b.ramp = .09; });

const VIDEO_URL = CAN_H264 ? 'assets/hero/hero-scrub.mp4' : 'assets/hero/hero-scrub.webm';
const POSTER_URL = 'assets/hero/hero-poster.jpg';
const VIDEO_BYTES = CAN_H264 ? 1807906 : 627044; /* recuo quando Content-Length falta */

function heroProgress(){
  const r = hero.getBoundingClientRect();
  const range = hero.offsetHeight - innerHeight;
  return range > 0 ? clamp(-r.top / range, 0, 1) : 0;
}

/* ================= poeira da logo (partículas) ================= */
const dust = (() => {
  const cv = $('.logo-dust'); if (!cv) return null;
  const cx = cv.getContext('2d');
  let W = 0, H = 0, parts = [], ready = false, lastD = -1;
  function size(){
    const r = stage.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(Math.min(r.height, innerHeight) || innerHeight);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  function sample(){
    const g = $('#sf-m'); if (!g || !introMono) return;
    const box = introMono.getBoundingClientRect(), sb = stage.getBoundingClientRect();
    if (!box.width) return;
    const vb = { x: 500, y: 449, w: 254, h: 286 };
    const sc = box.width / vb.w;
    const off = document.createElement('canvas');
    const ow = Math.ceil(box.width), oh = Math.ceil(box.height);
    off.width = ow; off.height = oh;
    const o = off.getContext('2d');
    o.setTransform(sc, 0, 0, sc, -vb.x * sc, -vb.y * sc);
    o.fillStyle = '#fff';
    $$('path', g).forEach(p => o.fill(new Path2D(p.getAttribute('d'))));
    const data = o.getImageData(0, 0, ow, oh).data;
    const step = W < 721 ? 2.6 : 2.2, pts = [];
    for (let y = 0; y < oh; y += step) for (let x = 0; x < ow; x += step){
      const i = ((y | 0) * ow + (x | 0)) * 4 + 3; if (data[i] > 120) pts.push([x, y]);
    }
    const max = W < 721 ? 1100 : 2600, r = rng(633);
    while (pts.length > max) pts.splice((r() * pts.length) | 0, 1);
    const ox = box.left - sb.left, oy = box.top - sb.top, cxm = W / 2;
    parts = pts.map(p => {
      const u = r(), v = r(), gauss = (u + v + r() - 1.5) / 1.5;
      return {
        tx: ox + p[0], ty: oy + p[1],
        sx: cxm + gauss * W * .22, sy: r() * H * 1.05 - H * .025,
        dl: r() * .55 + (p[1] / oh) * .25, sz: .7 + r() * 1.1, a: .45 + r() * .55,
        fall: .35 + r() * .75, drift: (r() - .5) * 60, tw: r() * 6.28
      };
    });
    ready = true;
  }
  function drawIntro(t){
    if (!ready) return;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    const fadeAll = 1 - smooth(t, 1.95, 2.6);
    if (fadeAll <= 0) return;
    cx.fillStyle = '#F6EEE9';
    for (let i = 0; i < parts.length; i++){
      const p = parts[i];
      const k = easeIO(clamp((t - .25 - p.dl) / 1.25, 0, 1));
      const x = p.sx + (p.tx - p.sx) * k + Math.sin(t * 1.3 + p.tw) * (1 - k) * 6;
      const y = p.sy + (p.ty - p.sy) * k + (1 - k) * t * 14;
      const al = p.a * smooth(t, 0, .45) * fadeAll * (k > .98 ? 1 : .55 + .45 * k);
      if (al < .02) continue;
      cx.globalAlpha = al; cx.fillRect(x, y, p.sz, p.sz);
    }
    cx.globalAlpha = 1;
  }
  function drawDissolve(d){
    if (!ready) return;
    if (Math.abs(d - lastD) < .002) return; lastD = d;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    if (d <= 0 || d >= 1) return;
    cx.fillStyle = '#F6EEE9';
    const inA = smooth(d, 0, .08), outA = 1 - smooth(d, .35, 1), fallK = Math.pow(d, 1.45);
    for (let i = 0; i < parts.length; i++){
      const p = parts[i];
      const x = p.tx + Math.sin(p.tw + d * 3) * d * 18 + p.drift * fallK * .4;
      const y = p.ty + fallK * H * p.fall;
      const al = p.a * inA * outA; if (al < .02) continue;
      cx.globalAlpha = al; cx.fillRect(x, y, p.sz, p.sz);
    }
    cx.globalAlpha = 1;
  }
  function clear(){ cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H); lastD = -1; }
  return { size, sample, drawIntro, drawDissolve, clear, get ready(){ return ready; } };
})();

/* ================= abertura: logo, timecode, palavra ================= */
const Intro = (() => {
  let t0 = 0, raf = null, done = false, started = false;
  const wordUses = $$('.intro-word use');
  wordUses.forEach((u, i) => u.style.transitionDelay = (i * 55) + 'ms');
  function tcTarget(){
    if (!verseTxt || !introTc) return null;
    const vb = verseTxt.getBoundingClientRect(), tb = introTc.getBoundingClientRect();
    if (!vb.width || !tb.width) return null;
    const s = vb.height / tb.height * 1.02;
    return { dx: (vb.left + vb.width / 2) - (tb.left + tb.width / 2), dy: (vb.top + vb.height / 2) - (tb.top + tb.height / 2), s };
  }
  let target = null;
  function frame(now){
    const t = (now - t0) / 1000;
    if (dust) dust.drawIntro(t);
    if (t > 1.7) intro.classList.add('show-mono');
    if (introTc){
      if (t >= 1.45){
        const k = easeOut(clamp((t - 1.45) / 1.35, 0, 1));
        const secs = Math.round(k * (6 * 60 + 33));
        introTc.textContent = Math.floor(secs / 60) + ':' + pad(secs % 60);
        let op = smooth(t, 1.45, 1.7);
        if (t > 2.95){
          if (!target) target = tcTarget();
          const m = easeIO(clamp((t - 2.95) / .6, 0, 1));
          if (target) introTc.style.transform = 'translate(calc(-50% + ' + (target.dx * m).toFixed(1) + 'px),' + (target.dy * m).toFixed(1) + 'px) scale(' + (1 + (target.s - 1) * m).toFixed(3) + ')';
          op *= 1 - smooth(t, 3.35, 3.6);
          if (t > 3.3) intro.classList.add('show-verse');
        }
        introTc.style.opacity = op.toFixed(3);
      }
    }
    if (t > 3.0) intro.classList.add('show-word');
    if (t > 3.6) intro.classList.add('show-tag');
    if (t < 4.2) raf = requestAnimationFrame(frame);
    else finish();
  }
  function finish(){
    if (done) return; done = true;
    if (raf) cancelAnimationFrame(raf); raf = null;
    intro.classList.add('show-mono', 'show-verse', 'show-word', 'show-tag');
    if (introTc){ introTc.style.opacity = '0'; introTc.textContent = '6:33'; }
    if (dust) dust.clear();
    onIntroDone();
  }
  function start(){
    if (started) return; started = true;
    if (RM.matches){ finish(); return; }
    if (dust){ dust.size(); dust.sample(); }
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
    const skip = e => {
      if (e.type === 'keydown' && ['Tab', 'Shift'].includes(e.key)) return;
      finish(); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => removeEventListener(ev, skip));
    };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, skip, { passive: true }));
    if (scrollY > 40) finish();
  }
  return { start, finish, get done(){ return done; } };
})();

/* dissolução da logo pelo scroll (reversível) */
let lastDiss = -1;
function applyDissolve(d){
  if (!Intro.done) return;
  if (Math.abs(d - lastDiss) < .0015) return; lastDiss = d;
  const o = 1 - smooth(d, 0, .55);
  intro.style.setProperty('--intro-o', o.toFixed(3));
  intro.style.setProperty('--intro-y', (d * 36).toFixed(1) + 'px');
  intro.style.setProperty('--intro-y2', (d * 64).toFixed(1) + 'px');
  intro.style.setProperty('--cue-o', (1 - smooth(d, 0, .18)).toFixed(3));
  if (introMono) introMono.style.opacity = (1 - smooth(d, 0, .12)).toFixed(3);
  if (dimEl) dimEl.style.setProperty('--dim', (.66 * (1 - smooth(d, 0, 1))).toFixed(3));
  if (dust && dust.ready) dust.drawDissolve(d);
}
function onIntroDone(){ lastDiss = -1; if (introMono) introMono.style.transition = 'none'; applyDissolve(currentDissolve()); }
function currentDissolve(){
  if (scrubOn) return clamp(shown / .08, 0, 1);
  return clamp(scrollY / (innerHeight * .55), 0, 1);
}

/* ================= abertura controlada pelo scroll ================= */
let scrubOn = false, heroInit = false, target = 0, shown = 0, rafId = null, lastTick = 0, heroOnScreen = true;
let seekBusy = false, pendingTime = null;

function requestSeek(t){
  if (!video.duration || !isFinite(video.duration)) return;
  t = clamp(t, 0, video.duration - .04);
  if (seekBusy){ pendingTime = t; return; }
  seekBusy = true;
  try { video.currentTime = t; } catch(e){ seekBusy = false; }
}
video.addEventListener('seeked', () => {
  seekBusy = false;
  if (pendingTime !== null){ const t = pendingTime; pendingTime = null; requestSeek(t); }
});
video.addEventListener('error', () => { seekBusy = false; pendingTime = null; failVideo(); });

function failVideo(){ stage.classList.add('video-failed'); }

function initHeroOnce(){
  if (heroInit) return; heroInit = true;
  posterLayer.style.backgroundImage = "url('" + POSTER_URL + "')";
  let begun = false;
  const begin = () => { if (begun) return; begun = true; loadHero().catch(failVideo); };
  const img = new Image(); img.onload = begin; img.onerror = begin; img.src = POSTER_URL;
  setTimeout(begin, 4000);
}
async function loadHero(){
  if (location.protocol === 'file:'){ /* pré-visualização por dois cliques: arquivo local já aceita busca */
    video.preload = 'auto'; video.src = VIDEO_URL; video.load(); ring.style.setProperty('--ld', 0);
  } else {
    const ctrl = new AbortController();
    let watchdog = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(VIDEO_URL, { priority: 'low', signal: ctrl.signal });
    if (!res.ok || !res.body) throw new Error('video');
    const total = Number(res.headers.get('Content-Length')) || VIDEO_BYTES;
    const reader = res.body.getReader(); const chunks = []; let got = 0, lastRing = 0;
    for (;;){
      const { done, value } = await reader.read(); if (done) break;
      clearTimeout(watchdog); watchdog = setTimeout(() => ctrl.abort(), 20000);
      chunks.push(value); got += value.length;
      const frac = Math.min(1, got / total), now = performance.now();
      if (now - lastRing > 100 || frac === 1){ lastRing = now; ring.style.setProperty('--ld', Math.round(126 * (1 - frac))); }
    }
    clearTimeout(watchdog); ring.style.setProperty('--ld', 0);
    video.src = URL.createObjectURL(new Blob(chunks, { type: CAN_H264 ? 'video/mp4' : 'video/webm' })); video.load();
  }
  video.addEventListener('canplay', () => {
    requestSeek(shown * video.duration);
    stage.classList.add('video-ready');
  }, { once: true });
}

function tick(now){
  const dt = Math.min(100, now - (lastTick || now)); lastTick = now;
  const k = .15;
  shown += (target - shown) * (1 - Math.pow(1 - k, dt / 16.667));
  if (Math.abs(target - shown) < .0005){ shown = target; rafId = null; lastTick = 0; }
  else rafId = requestAnimationFrame(tick);
  if (video.duration) requestSeek(shown * video.duration);
  updateBands(shown);
  applyDissolve(currentDissolve());
}
function onHeroScroll(){
  target = heroProgress();
  if (rafId === null && heroOnScreen) rafId = requestAnimationFrame(tick);
}
function updateBands(p){
  for (const b of bands){
    const len = b.b - b.a, f = Math.min(.035, len / 3);
    let op = b.first ? 1 : smooth(p, b.a, b.a + f);
    if (!b.last) op *= 1 - smooth(p, b.b - f, b.b);
    if (p < b.a) op = 0;
    const kk = clamp((p - b.a) / (b.ramp || Math.min(.025, len * .35)), 0, 1);
    if (Math.abs(op - b.op) > .004 || (op === 0) !== (b.op === 0) || (op === 1) !== (b.op === 1)){ b.op = op; b.el.style.opacity = op.toFixed(3); }
    if (Math.abs(kk - b.k) > .008 || (kk === 1 && b.k !== 1) || (kk === 0 && b.k !== 0)){ b.k = kk; b.el.style.setProperty('--k', kk.toFixed(3)); }
    const live = op > .6;
    if (live !== b.live){ b.live = live; b.el.classList.toggle('live', live); b.el.querySelectorAll('a,button').forEach(x => { x.tabIndex = live ? 0 : -1; }); }
  }
}
function enableScrub(){
  if (scrubOn) return; scrubOn = true;
  initHeroOnce();
  addEventListener('scroll', onHeroScroll, { passive: true });
  bands.forEach(b => { b.op = -1; b.k = -1; b.live = null; b.el.style.removeProperty('opacity'); b.el.style.removeProperty('--k'); });
  target = shown = heroProgress();
  updateBands(shown);
  lastDiss = -1; applyDissolve(currentDissolve());
  onHeroScroll();
}
function disableScrub(){
  if (!scrubOn) return; scrubOn = false;
  removeEventListener('scroll', onHeroScroll);
  if (rafId !== null){ cancelAnimationFrame(rafId); rafId = null; }
  bands.forEach(b => { b.el.style.removeProperty('opacity'); b.el.style.removeProperty('--k'); b.el.classList.add('live'); b.el.querySelectorAll('a,button').forEach(x => { x.tabIndex = 0; }); b.op = -1; b.k = -1; b.live = null; });
  lastDiss = -1; applyDissolve(currentDissolve());
}
function applyHeroMode(){ if (isStatic()) disableScrub(); else enableScrub(); }
MQLS.forEach(m => m.addEventListener('change', applyHeroMode));
new IntersectionObserver(es => es.forEach(e => { heroOnScreen = e.isIntersecting; if (heroOnScreen && scrubOn) onHeroScroll(); }), { rootMargin: '200px 0px' }).observe(hero);

/* abertura estática: dissolução pelo scroll simples */
addEventListener('scroll', () => { if (!scrubOn) applyDissolve(currentDissolve()); }, { passive: true });

/* ================= profundidade: os blocos emergem do fundo ao rolar ================= */
const Depth = (() => {
  const els = $$('[data-depth]'); if (!els.length) return null;
  const V = {
    '':    { x: 0,   y: 64,  z: -280, rx: 13, ry: 0,   o: '50% 100%' },
    left:  { x: -96, y: 34,  z: -320, rx: 5,  ry: 20,  o: '0% 50%' },
    right: { x: 96,  y: 34,  z: -320, rx: 5,  ry: -20, o: '100% 50%' },
    rise:  { x: 0,   y: 110, z: -380, rx: 24, ry: 0,   o: '50% 100%' }
  };
  let items = [], raf = null, last = 0, pinned = false, maxScroll = 0, vh = innerHeight, amp = 1, measured = false, idleT = null;
  function docTop(el){ let t = 0, n = el; while (n){ t += n.offsetTop; n = n.offsetParent; } return t; }
  function measure(){
    vh = innerHeight;
    maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    amp = SMALL.matches ? .55 : 1;
    items = els.map((el, i) => {
      const old = items[i];
      const v = V[el.dataset.depth] || V[''];
      if (!old) el.style.transformOrigin = v.o;
      return { el, top: docTop(el), v, cur: old ? old.cur : -1, w: old ? old.w : -2, floor: old ? old.floor : 0 };
    });
    measured = true;
  }
  function goal(it){
    const top = it.top - scrollY;
    if (top >= vh) return 0;
    const reach = it.top - maxScroll;
    const arrive = Math.max(vh * .66, Math.min(vh - 60, reach));
    return clamp((vh - top) / Math.max(60, vh - arrive), 0, 1);
  }
  /* depois que o scroll para, o que está na tela termina de chegar; só volta ao fundo quando sai por baixo */
  function aim(it){ const g = goal(it); if (g <= 0) it.floor = 0; return Math.max(g, it.floor); }
  function write(it, p){
    if (Math.abs(p - it.w) < .0015 && !(p === 1 && it.w !== 1) && !(p === 0 && it.w !== 0)) return;
    it.w = p;
    const s = it.el.style;
    if (p >= 1){ s.transform = ''; s.opacity = ''; return; }
    const e = easeOut(p), inv = 1 - e, v = it.v;
    s.transform = 'perspective(1400px) translate3d(' + (v.x * inv * amp).toFixed(1) + 'px,' + (v.y * inv * amp).toFixed(1) + 'px,' + (v.z * inv * amp).toFixed(1) + 'px) rotateX(' + (v.rx * inv).toFixed(2) + 'deg) rotateY(' + (v.ry * inv * amp).toFixed(2) + 'deg)';
    s.opacity = clamp(p * 1.7 - .08, 0, 1).toFixed(3);
  }
  function frame(now){
    const dt = Math.min(64, now - (last || now)); last = now;
    const k = 1 - Math.pow(1 - .15, dt / 16.667);
    let moving = false;
    for (const it of items){
      const g = aim(it);
      if (it.cur < 0) it.cur = g;
      else if (Math.abs(g - it.cur) > .001){ it.cur += (g - it.cur) * k; moving = true; }
      else it.cur = g;
      write(it, it.cur);
    }
    raf = moving ? requestAnimationFrame(frame) : null;
    if (!moving) last = 0;
  }
  function kick(){ if (pinned || raf) return; raf = requestAnimationFrame(frame); }
  function settle(){ if (pinned) return; let any = false; for (const it of items){ if (goal(it) > 0 && it.floor < 1){ it.floor = 1; any = true; } } if (any) kick(); }
  function onScroll(){ kick(); clearTimeout(idleT); idleT = setTimeout(settle, 200); }
  function snap(){ if (pinned) return; if (!measured) measure(); for (const it of items){ it.cur = aim(it); write(it, it.cur); } clearTimeout(idleT); idleT = setTimeout(settle, 380); }
  function pin(){ pinned = true; if (raf) cancelAnimationFrame(raf); raf = null; clearTimeout(idleT); for (const it of items){ it.el.style.transform = ''; it.el.style.opacity = ''; it.w = 1; it.cur = 1; } }
  function unpin(){ pinned = false; measure(); items.forEach(it => { it.cur = -1; it.w = -2; it.floor = 0; }); snap(); }
  let mq = false;
  function remeasure(){ if (mq) return; mq = true; requestAnimationFrame(() => { mq = false; measure(); kick(); }); }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
  document.addEventListener('toggle', remeasure, true);
  return { measure, snap, pin, unpin, kick, settle, get pinned(){ return pinned; } };
})();

/* ================= navegação, timecode e troca de cena ================= */
const nav = $('#nav'), navTc = $('#navTc');
let lastTcStr = '', lastTcAt = 0, navSolid = null;
function pageSeconds(y){ const max = document.documentElement.scrollHeight - innerHeight; return max > 0 ? clamp(y / max, 0, 1) * TOTAL_TC : 0; }
function updateNav(now){
  const y = scrollY;
  const solid = y > hero.offsetTop + hero.offsetHeight - innerHeight * .6;
  if (solid !== navSolid){ navSolid = solid; nav.classList.toggle('solid', solid); }
  if (navTc && now - lastTcAt > 100){
    lastTcAt = now;
    const s = tc(pageSeconds(y));
    if (s !== lastTcStr){ lastTcStr = s; navTc.textContent = s; }
  }
}
let navQueued = false;
addEventListener('scroll', () => { if (navQueued) return; navQueued = true; requestAnimationFrame(now => { navQueued = false; updateNav(now); }); }, { passive: true });

const menu = $('#menu'), menuBtn = $('#menuBtn');
function lockScroll(v){
  const sw = innerWidth - document.documentElement.clientWidth;
  document.documentElement.style.overflow = v ? 'hidden' : '';
  document.body.style.paddingRight = v && sw > 0 ? sw + 'px' : '';
}
function openMenu(){
  menu.hidden = false; void menu.offsetWidth; menu.classList.add('open');
  menuBtn.setAttribute('aria-expanded', 'true'); lockScroll(true);
  setTimeout(() => menu.classList.add('settled'), 700);
  const first = $('a', menu); if (first) first.focus({ preventScroll: true });
}
function closeMenu(restore){
  if (menu.hidden) return;
  menu.classList.remove('open', 'settled'); menuBtn.setAttribute('aria-expanded', 'false'); lockScroll(false);
  setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, 450);
  if (restore) menuBtn.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => menu.hidden ? openMenu() : closeMenu(true));
menu.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu(true);
  if (e.key === 'Tab'){ const f = $$('a', menu); const i = f.indexOf(document.activeElement); if (e.shiftKey && i === 0){ e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1){ e.preventDefault(); f[0].focus(); } }
});

const shutter = $('#shutter');
const SCENES = { abertura: 'Abertura', direcao: 'Cena 01', ferramenta: 'Cena 02', 'como-a-ia-cria': 'Cena 03', filmes: 'Cena 04', processo: 'Cena 05', perguntas: 'Cena 06', contato: 'Cena 07' };
let sceneBusy = false;
function targetY(el){
  if (el.id === 'abertura') return 0;
  const top = el.getBoundingClientRect().top + scrollY;
  if (el.id === 'contato'){
    const st = $('.cta-stage', el), padTop = st ? parseFloat(getComputedStyle(st).paddingTop) || 0 : 0;
    return Math.max(0, top + padTop - nav.offsetHeight - 28);
  }
  return Math.max(0, top - 8);
}
function sceneTo(id){
  const el = document.getElementById(id); if (!el || sceneBusy) return;
  const wasMenu = !menu.hidden;
  if (RM.matches){ if (wasMenu) closeMenu(false); scrollTo(0, targetY(el)); focusScene(el); return; }
  sceneBusy = true;
  Pop.hide();
  $('.sh-scene', shutter).textContent = SCENES[id] || '';
  $('.sh-tc', shutter).textContent = tc(pageSeconds(targetY(el)));
  shutter.classList.add('run'); void shutter.offsetWidth; shutter.classList.add('closed');
  Sound.whoosh();
  setTimeout(() => {
    if (wasMenu){ menu.classList.remove('open', 'settled'); menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); lockScroll(false); }
    scrollTo(0, targetY(el));
    if (scrubOn){ target = shown = heroProgress(); updateBands(shown); if (video.duration) requestSeek(shown * video.duration); }
    applyDissolve(currentDissolve());
    if (Depth) Depth.snap();
    focusScene(el);
    setTimeout(() => { shutter.classList.remove('closed'); setTimeout(() => { shutter.classList.remove('run'); sceneBusy = false; }, 560); }, 280);
  }, 620);
}
function focusScene(el){
  const h = el.id === 'abertura' ? $('#main') : ($('h2', el) || el);
  if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-scene]'); if (!a) return;
  const id = (a.getAttribute('href') || '').slice(1); if (!id) return;
  e.preventDefault(); sceneTo(id);
});

/* ================= revelações (classe .in) ================= */
const revealIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target; el.classList.add('in'); revealIO.unobserve(el);
  if (el.classList.contains('versus')) setTimeout(() => el.classList.add('done'), 1600);
  if (el.classList.contains('stat')) countUp($('.stat-count', el));
}), { threshold: .14, rootMargin: '0px 0px -8% 0px' });
$$('[data-depth], .slate').forEach(el => revealIO.observe(el));
function countUp(el){
  if (!el) return; const to = +el.dataset.to || 0;
  if (RM.matches){ el.textContent = to; return; }
  const t0 = performance.now();
  const step = now => { const k = easeOut(clamp((now - t0) / 1600, 0, 1)); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(step); };
  el.textContent = '0'; requestAnimationFrame(step);
}

/* ================= poeira 3D ambiente: a câmera avança quando você rola ================= */
const Ambient = (() => {
  const cv = $('.amb-dust'); if (!cv) return null;
  const cx = cv.getContext('2d');
  let W = 0, H = 0, ps = [], raf = null, last = 0, active = false, lastY = scrollY, acc = 0;
  const r = rng(42);
  const sprite = document.createElement('canvas'); sprite.width = sprite.height = 64;
  (() => { const g = sprite.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(246,238,233,1)'); gr.addColorStop(.28, 'rgba(246,238,233,.62)'); gr.addColorStop(.62, 'rgba(246,238,233,.16)'); gr.addColorStop(1, 'rgba(246,238,233,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); })();
  function size(){ W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  function spawn(p, z){
    p.x = ((r() + r() + r()) / 1.5 - 1) * 1.15;
    p.y = (r() * 2 - 1) * .95;
    p.z = z; p.sz = .55 + r() * 1.05; p.ph = r() * 6.28; p.a = .16 + r() * .42;
    return p;
  }
  function seed(){ ps = []; const n = W < 721 ? 36 : 72; for (let i = 0; i < n; i++) ps.push(spawn({}, .08 + r() * .92)); }
  function draw(now){
    raf = requestAnimationFrame(draw);
    if (now - last < 33) return;
    const dt = Math.min(90, now - (last || now)); last = now;
    const y = scrollY; acc += (y - lastY) / Math.max(1, H) * .26; lastY = y;
    const m = acc * .22; acc -= m;
    const dz = .000012 * dt + m;
    const f = Math.min(W, H) * .5, cxm = W / 2, cym = H * .46;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H); cx.fillStyle = '#F6EEE9';
    for (const p of ps){
      p.z -= dz;
      if (p.z < .045) spawn(p, 1);
      else if (p.z > 1) spawn(p, .06);
      const sx = cxm + p.x / p.z * f, sy = cym + p.y / p.z * f;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const near = smooth(p.z, .045, .16), far = 1 - smooth(p.z, .72, 1);
      const al = p.a * near * far * (.68 + .32 * Math.sin(now / 1300 + p.ph));
      if (al < .015) continue;
      const rad = p.sz * (.35 / p.z);
      if (rad < 1.3){ cx.globalAlpha = al; cx.beginPath(); cx.arc(sx, sy, Math.max(.45, rad), 0, 6.283); cx.fill(); }
      else { const d = Math.min(26, rad * 3.2), fade = 1 / (1 + (rad - 1.3) * .55); cx.globalAlpha = al * fade; cx.drawImage(sprite, sx - d / 2, sy - d / 2, d, d); }
    }
    cx.globalAlpha = 1;
  }
  function set(v){
    if (RM.matches) v = false;
    if (v === active) return; active = v;
    if (v){ last = 0; lastY = scrollY; acc = 0; raf = requestAnimationFrame(draw); }
    else { cancelAnimationFrame(raf); raf = null; cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H); }
  }
  size(); seed();
  addEventListener('resize', () => { size(); seed(); });
  return { set };
})();
function updateAmbient(){
  if (!Ambient) return;
  const heroCovers = hero.getBoundingClientRect().bottom > innerHeight * .98;
  Ambient.set(!document.hidden && !heroCovers && !playerOpen);
}
addEventListener('scroll', () => updateAmbient(), { passive: true });

/* ================= momento interativo: segure para rodar a cena ================= */
const Take = (() => {
  const root = $('#take'); if (!root) return null;
  const cv = $('.take-canvas', root), cx = cv.getContext('2d');
  const btn = $('#recBtn'), again = $('.take-again', root), tcEl = $('.take-tc', root), resEl = $('.take-res', root);
  const typed = $('.take-typed', root), cut = $('.take-cut', root);
  const PROMPT = 'lata preta na areia, fim de tarde, gotas geladas, lente 85mm, luz dourada';
  const img = new Image(); let imgOk = false;
  const small = document.createElement('canvas'), sx = small.getContext('2d');
  const noise = document.createElement('canvas'); noise.width = 480; noise.height = 270;
  const nx = noise.getContext('2d'); const nd = nx.createImageData(480, 270);
  let q = 0, holding = false, doneFlag = false, raf = null, last = 0, visible = false, idleLast = 0;
  function makeNoise(){ const d = nd.data; for (let i = 0; i < d.length; i += 4){ const v = (18 + Math.random() * 176) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } nx.putImageData(nd, 0, 0); }
  function render(){
    const W = cv.width, H = cv.height, e = easeIO(q);
    cx.globalAlpha = 1; cx.fillStyle = '#050608'; cx.fillRect(0, 0, W, H);
    if (imgOk && e > .02){
      const block = Math.max(1, 64 * Math.pow(1 - e, 1.6));
      const w = Math.max(2, Math.round(W / block)), h = Math.max(2, Math.round(H / block));
      small.width = w; small.height = h; sx.imageSmoothingEnabled = true; sx.drawImage(img, 0, 0, w, h);
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
      if ('filter' in cx) cx.filter = 'saturate(' + (.15 + .85 * e).toFixed(2) + ') contrast(' + (.8 + .2 * e).toFixed(2) + ')';
      cx.globalAlpha = smooth(e, 0, .35);
      cx.drawImage(small, 0, 0, W, H);
      if ('filter' in cx) cx.filter = 'none';
    }
    const na = Math.pow(1 - e, 1.25) * .92;
    if (na > .01){ makeNoise(); cx.globalAlpha = na; cx.imageSmoothingEnabled = false; cx.drawImage(noise, 0, 0, W, H); cx.imageSmoothingEnabled = true; }
    cx.globalAlpha = 1;
    tcEl.textContent = tc(q * 6);
    resEl.textContent = q < .25 ? 'RUÍDO' : q < .6 ? '480p' : q < .97 ? '720p' : '1080p';
    typed.textContent = PROMPT.slice(0, Math.floor(PROMPT.length * clamp(q * 1.35, 0, 1)));
    btn.style.setProperty('--q', q.toFixed(3));
  }
  function loop(now){
    const dt = Math.min(64, now - (last || now)); last = now;
    if (holding) q = Math.min(1, q + dt / 2600);
    else q = Math.max(0, q - dt / 4200);
    render();
    if (q >= 1 && holding){ complete(); return; }
    if (holding || q > 0){ raf = requestAnimationFrame(loop); }
    else { raf = null; last = 0; root.classList.remove('rolling'); startIdle(); }
  }
  function kick(){ if (!raf){ last = 0; raf = requestAnimationFrame(loop); } }
  function hold(){
    if (doneFlag) return;
    holding = true; root.classList.add('rolling'); stopIdle(); kick();
  }
  function release(){ holding = false; }
  function complete(){
    holding = false; doneFlag = true; q = 1; render(); raf = null;
    root.classList.remove('rolling'); root.classList.add('cut');
    cut.textContent = 'Corta. Cena aprovada.';
    again.hidden = false; btn.setAttribute('aria-disabled', 'true');
    Sound.clap();
  }
  function reset(){
    doneFlag = false; q = 0; root.classList.remove('cut'); cut.textContent = ''; again.hidden = true; btn.removeAttribute('aria-disabled');
    render(); startIdle(); btn.focus({ preventScroll: true });
  }
  let idleRaf = null;
  function idle(now){
    idleRaf = requestAnimationFrame(idle);
    if (now - idleLast < 85) return; idleLast = now; render();
  }
  function startIdle(){ if (RM.matches || !visible || doneFlag || holding || q > 0 || idleRaf) return; idleRaf = requestAnimationFrame(idle); }
  function stopIdle(){ if (idleRaf) cancelAnimationFrame(idleRaf); idleRaf = null; }
  btn.addEventListener('pointerdown', e => { if (e.button !== 0 && e.pointerType === 'mouse') return; e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch(_){} hold(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, release));
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat){ e.preventDefault(); hold(); } else if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); });
  btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); release(); } });
  btn.addEventListener('blur', release);
  again.addEventListener('click', reset);
  new IntersectionObserver(es => es.forEach(e => {
    visible = e.isIntersecting;
    if (visible){ if (!img.src){ img.onload = () => { imgOk = true; render(); }; img.src = 'assets/img/take-baldoria.jpg'; } startIdle(); }
    else stopIdle();
  }), { rootMargin: '120px 0px' }).observe(root);
  function pin(){ stopIdle(); doneFlag = true; q = 1; if (!img.src){ img.onload = () => { imgOk = true; render(); }; img.src = 'assets/img/take-baldoria.jpg'; } render(); root.classList.add('cut'); cut.textContent = 'Corta. Cena aprovada.'; again.hidden = true; }
  function unpin(){ doneFlag = false; q = 0; root.classList.remove('cut'); cut.textContent = ''; render(); startIdle(); }
  render();
  return { pin, unpin, stopIdle, startIdle };
})();

/* ================= como a IA cria: prompt digitado e o vídeo real ================= */
const IA = (() => {
  const pt = $('.ia-prompt-t'), vid = $('.ia-vid');
  let words = [], typedAll = false, typing = null, vidVisible = false;
  if (pt){
    words = splitWords(pt, 1, 3);
    const caret = document.createElement('span'); caret.className = 'caret'; caret.setAttribute('aria-hidden', 'true'); pt.appendChild(caret);
    new IntersectionObserver((es, io) => es.forEach(e => {
      if (!e.isIntersecting) return; io.disconnect(); type();
    }), { threshold: .5 }).observe(pt);
  }
  function type(){
    if (typedAll || typing) return;
    if (RM.matches){ finishType(); return; }
    let i = 0;
    typing = setInterval(() => { if (i < words.length) words[i++].classList.add('on'); else { clearInterval(typing); typing = null; typedAll = true; } }, 95);
  }
  function finishType(){ if (typing) clearInterval(typing); typing = null; typedAll = true; words.forEach(w => w.classList.add('on')); }
  function playVid(){
    if (!vid || RM.matches || document.hidden || playerOpen || !vidVisible) return;
    if (!vid.getAttribute('src')){ vid.src = VIDEO_URL; }
    safePlay(vid);
  }
  function pauseVid(){ if (vid && !vid.paused) vid.pause(); }
  if (vid) new IntersectionObserver(es => es.forEach(e => { vidVisible = e.isIntersecting; if (vidVisible) playVid(); else pauseVid(); }), { threshold: .35 }).observe(vid);
  return { finishType, playVid, pauseVid };
})();

/* ================= filmes: catálogo em fileiras ================= */
const FILMES = window.FILMES || [];
const FILEIRAS = window.FILEIRAS || {};
const bySlug = Object.fromEntries(FILMES.map(f => [f.slug, f]));
const ALL = FILMES.map(f => f.slug);

$$('.row').forEach(row => {
  const rail = $('.rail', row), prev = $('.rail-prev', row), next = $('.rail-next', row);
  if (!rail) return;
  const upd = () => {
    const max = rail.scrollWidth - rail.clientWidth - 2;
    if (prev) prev.disabled = rail.scrollLeft <= 2;
    if (next) next.disabled = rail.scrollLeft >= max;
  };
  const page = dir => {
    const li = $('.card-li', rail); if (!li) return;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 12;
    const step = li.offsetWidth + gap;
    const padL = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    const n = Math.max(1, Math.floor((rail.clientWidth - padL * 2 + gap) / step));
    rail.scrollBy({ left: dir * n * step, behavior: RM.matches ? 'auto' : 'smooth' });
  };
  if (prev) prev.addEventListener('click', () => page(-1));
  if (next) next.addEventListener('click', () => page(1));
  rail.addEventListener('scroll', () => { upd(); Pop.hide(); }, { passive: true });
  addEventListener('resize', upd);
  upd();
});
$$('.card').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const rail = a.closest('.rail');
  openPlayer(a.dataset.slug, a, rail ? FILEIRAS[rail.dataset.row] : null);
}));

/* cartão que cresce ao passar o mouse, com prévia */
const Pop = (() => {
  const pop = $('#pop'), sec = $('#filmes');
  const noop = { hide(){}, pause(){} };
  if (!pop || !sec) return noop;
  const img = $('.pop-media img', pop), vid = $('.pop-media video', pop);
  const brand = $('.pop-brand', pop), title = $('.pop-title', pop), tags = $('.pop-tags', pop), dur = $('.pop-dur', pop);
  let showT = null, hideT = null, card = null, open = false;
  vid.addEventListener('playing', () => { if (open) pop.classList.add('playing'); });
  function place(c){
    const cr = c.getBoundingClientRect(), sr = sec.getBoundingClientRect();
    const f = bySlug[c.dataset.slug] || {};
    const horiz = f.w > f.h;
    const pw = Math.round(clamp(cr.width * (horiz ? 1.9 : 1.5), 290, horiz ? 460 : 360));
    const par = horiz ? 16 / 9 : 4 / 5, mh = pw / par;
    const cxv = cr.left + cr.width / 2, cyv = cr.top + cr.height / 2;
    const px = clamp(cxv - pw / 2, 14, innerWidth - pw - 14) - sr.left;
    const py = cyv - mh / 2 - sr.top;
    const s = pop.style;
    s.setProperty('--pw', pw + 'px'); s.setProperty('--par', horiz ? '16/9' : '4/5');
    s.setProperty('--px', px.toFixed(1) + 'px'); s.setProperty('--py', py.toFixed(1) + 'px');
    s.setProperty('--pox', (cxv - sr.left - px).toFixed(1) + 'px'); s.setProperty('--poy', (mh / 2).toFixed(1) + 'px');
  }
  function fill(c){
    const f = bySlug[c.dataset.slug]; if (!f) return;
    brand.textContent = f.marca; title.textContent = f.titulo; tags.textContent = f.tags || f.catLabel; dur.textContent = mmss(f.dur);
    img.src = 'assets/filmes/' + f.slug + '.webp';
    pop.classList.remove('playing');
    vid.pause(); vid.src = 'assets/filmes/' + f.slug + '-previa.mp4';
    if (CAN_H264 && !RM.matches) safePlay(vid);
  }
  function show(c){
    if (playerOpen || RM.matches) return;
    card = c; place(c); fill(c); open = true;
    void pop.offsetWidth; pop.classList.add('on');
  }
  function hide(){
    clearTimeout(showT); clearTimeout(hideT); showT = hideT = null;
    if (!open) return; open = false; card = null;
    pop.classList.remove('on', 'playing'); vid.pause();
  }
  function schedHide(){ clearTimeout(hideT); hideT = setTimeout(hide, 140); }
  if (FINE.matches){
    $$('.card').forEach(c => {
      c.addEventListener('mouseenter', () => {
        clearTimeout(hideT); clearTimeout(showT);
        if (open && card !== c){ hide(); }
        showT = setTimeout(() => show(c), open ? 60 : 420);
      });
      c.addEventListener('mouseleave', () => { clearTimeout(showT); if (open) schedHide(); });
    });
    pop.addEventListener('mouseenter', () => clearTimeout(hideT));
    pop.addEventListener('mouseleave', schedHide);
    pop.addEventListener('click', () => {
      if (!card) return; const c = card, rail = c.closest('.rail');
      hide(); openPlayer(c.dataset.slug, c, rail ? FILEIRAS[rail.dataset.row] : null);
    });
    addEventListener('scroll', () => { if (open) hide(); }, { passive: true });
    addEventListener('resize', hide);
  }
  return { hide, pause(){ vid.pause(); } };
})();

/* destaque no topo do catálogo */
const BB = (() => {
  const bb = $('#billboard'); if (!bb) return null;
  const slug = bb.dataset.slug, v = $('.bb-video', bb), soundBtn = $('.bb-sound', bb), playBtn = $('.bb-play', bb);
  const light = !FINE.matches || SMALL.matches || SAVE_DATA;
  const src = 'assets/filmes/' + slug + (light ? '-previa.mp4' : '-destaque.mp4');
  if (light) bb.classList.add('no-sound');
  let visible = false, userSound = false;
  v.muted = true;
  function audible(){ Sound.duck('bb', userSound && !v.paused); }
  function play(){
    if (!CAN_H264 || RM.matches || playerOpen || document.hidden || !visible) return;
    if (!v.getAttribute('src')) v.src = src;
    safePlay(v);
  }
  function pause(){ if (!v.paused) v.pause(); bb.classList.remove('bb-live'); }
  v.addEventListener('timeupdate', () => {
    const d = v.duration || 0, t = v.currentTime;
    const live = t > .12 && (light || !d || t < d - .75);
    if (live !== bb.classList.contains('bb-live')) bb.classList.toggle('bb-live', live);
  });
  v.addEventListener('play', audible); v.addEventListener('pause', audible);
  if (soundBtn) soundBtn.addEventListener('click', () => {
    userSound = !userSound; v.muted = !userSound;
    soundBtn.setAttribute('aria-pressed', userSound ? 'true' : 'false');
    soundBtn.textContent = userSound ? 'Desligar o som' : 'Ligar o som';
    if (userSound && v.paused){ visible = true; play(); }
    audible();
  });
  if (playBtn) playBtn.addEventListener('click', () => openPlayer(slug, playBtn, FILEIRAS.destaques));
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) play(); else pause(); }), { threshold: .3 }).observe(bb);
  return { play, pause };
})();

/* ================= player ================= */
const player = $('#player'), plVideo = $('.pl-video'), plFrame = $('.pl-frame');
const plBrand = $('.pl-brand'), plTitle = $('.pl-title'), plMeta = $('.pl-meta'), plCount = $('.pl-count');
const plSeek = $('.pl-seek'), plTime = $('.pl-time'), plDur = $('.pl-dur'), plEnd = $('.pl-end');
let plList = [], plIdx = 0, opener = null, seeking = false;

function fitFrame(){
  const f = bySlug[plList[plIdx]]; if (!f) return;
  const ar = f.w / f.h;
  player.style.setProperty('--ar', ar.toFixed(4));
  const side = innerWidth > 900 ? Math.min(280, Math.max(170, innerWidth * .16)) : 0;
  player.style.setProperty('--side', side + 'px');
  requestAnimationFrame(() => player.style.setProperty('--fw', plFrame.offsetWidth + 'px'));
}
function loadFilm(i, autoplay){
  plIdx = (i + plList.length) % plList.length;
  const f = bySlug[plList[plIdx]]; if (!f) return;
  plBrand.textContent = f.marca; plTitle.textContent = f.titulo;
  plMeta.textContent = f.catLabel + ' · ' + mmss(f.dur);
  plCount.textContent = pad(plIdx + 1) + ' / ' + pad(plList.length);
  plEnd.hidden = true; player.classList.add('loading'); player.classList.remove('paused');
  plSeek.value = 0; plSeek.style.setProperty('--p', '0%'); plTime.textContent = '0:00'; plDur.textContent = mmss(f.dur);
  fitFrame();
  plVideo.src = 'assets/filmes/' + f.slug + '.mp4';
  plVideo.poster = 'assets/filmes/' + f.slug + '.webp';
  plVideo.currentTime = 0;
  if (autoplay){ const p = plVideo.play(); if (p && p.catch) p.catch(() => { player.classList.add('paused'); player.classList.remove('loading'); }); }
}
function openPlayer(slug, from, list){
  plList = (list && list.length ? list : ALL).filter(s => bySlug[s]);
  if (plList.indexOf(slug) < 0) plList.unshift(slug);
  opener = from || null; playerOpen = true;
  Pop.hide(); if (BB) BB.pause(); IA.pauseVid();
  player.hidden = false; void player.offsetWidth; player.classList.add('open');
  lockScroll(true); Sound.duck('player', true); updateAmbient();
  loadFilm(plList.indexOf(slug), true);
  $('.pl-close').focus({ preventScroll: true });
}
function closePlayer(){
  if (!playerOpen) return; playerOpen = false;
  plVideo.pause(); player.classList.remove('open');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTimeout(() => { if (!playerOpen){ player.hidden = true; plVideo.removeAttribute('src'); plVideo.removeAttribute('poster'); plVideo.load(); } }, 520);
  lockScroll(false); Sound.duck('player', false); updateAmbient();
  if (BB) BB.play(); IA.playVid();
  if (opener) opener.focus({ preventScroll: true });
}
function togglePlay(){ if (plVideo.paused || plVideo.ended){ plEnd.hidden = true; safePlay(plVideo); } else plVideo.pause(); }
$('.pl-close').addEventListener('click', closePlayer);
$('.pl-back').addEventListener('click', closePlayer);
$('.pl-play').addEventListener('click', togglePlay);
$('.pl-big').addEventListener('click', togglePlay);
plVideo.addEventListener('click', togglePlay);
$('.pl-mute').addEventListener('click', () => { plVideo.muted = !plVideo.muted; });
$('.pl-fs').addEventListener('click', () => {
  if (document.fullscreenElement){ document.exitFullscreen().catch(() => {}); return; }
  if (plFrame.requestFullscreen) plFrame.requestFullscreen().catch(() => {});
  else if (plVideo.webkitEnterFullscreen) plVideo.webkitEnterFullscreen();
});
$('.pl-prev').addEventListener('click', () => loadFilm(plIdx - 1, true));
$('.pl-next').addEventListener('click', () => loadFilm(plIdx + 1, true));
$('.pl-next2').addEventListener('click', () => loadFilm(plIdx + 1, true));
$('.pl-again').addEventListener('click', () => { plEnd.hidden = true; plVideo.currentTime = 0; safePlay(plVideo); });
plSeek.addEventListener('input', () => { seeking = true; const d = plVideo.duration || 0; if (d){ plVideo.currentTime = plSeek.value / 1000 * d; plSeek.style.setProperty('--p', (plSeek.value / 10) + '%'); plTime.textContent = mmss(plVideo.currentTime); } });
plSeek.addEventListener('change', () => { seeking = false; });
let lastPlT = '';
plVideo.addEventListener('timeupdate', () => {
  const d = plVideo.duration || 0; if (!d || seeking) return;
  const v = Math.round(plVideo.currentTime / d * 1000);
  plSeek.value = v; plSeek.style.setProperty('--p', (v / 10) + '%');
  const s = mmss(plVideo.currentTime); if (s !== lastPlT){ lastPlT = s; plTime.textContent = s; }
});
plVideo.addEventListener('loadedmetadata', () => { plDur.textContent = mmss(plVideo.duration); });
plVideo.addEventListener('waiting', () => player.classList.add('loading'));
plVideo.addEventListener('playing', () => { player.classList.remove('loading', 'paused'); plEnd.hidden = true; });
plVideo.addEventListener('canplay', () => player.classList.remove('loading'));
plVideo.addEventListener('pause', () => { if (!plVideo.ended) player.classList.add('paused'); });
plVideo.addEventListener('play', () => player.classList.remove('paused'));
plVideo.addEventListener('ended', () => { player.classList.remove('paused'); plEnd.hidden = false; });
plVideo.addEventListener('volumechange', () => { player.classList.toggle('muted', plVideo.muted); $('.pl-mute').setAttribute('aria-label', plVideo.muted ? 'Ligar o som' : 'Tirar o som'); });
player.addEventListener('keydown', e => {
  if (e.key === 'Escape'){ e.preventDefault(); closePlayer(); return; }
  const tag = (e.target.tagName || '').toLowerCase();
  if ((e.key === ' ' || e.key === 'k') && tag !== 'button' && tag !== 'input'){ e.preventDefault(); togglePlay(); }
  if (e.key === 'ArrowRight' && tag !== 'input'){ plVideo.currentTime = Math.min((plVideo.duration || 0) - .1, plVideo.currentTime + 5); }
  if (e.key === 'ArrowLeft' && tag !== 'input'){ plVideo.currentTime = Math.max(0, plVideo.currentTime - 5); }
  if (e.key === 'm'){ plVideo.muted = !plVideo.muted; }
  if (e.key === 'Tab'){
    const f = $$('button:not([hidden]), input', $('.pl-wrap')).filter(x => x.offsetParent !== null);
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0){ e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1){ e.preventDefault(); f[0].focus(); }
  }
});
addEventListener('resize', () => { if (playerOpen) fitFrame(); });
const plPlayBtn = $('.pl-play');
new MutationObserver(() => plPlayBtn.setAttribute('aria-label', player.classList.contains('paused') ? 'Tocar' : 'Pausar')).observe(player, { attributes: true, attributeFilter: ['class'] });

/* ================= processo: linha do tempo e objetos em 3D ================= */
const TL = (() => {
  const root = $('#timeline'); if (!root) return null;
  const clips = $$('.tl-clip', root), steps = $$('.step', root), headTc = $('.tl-head-tc', root), track = $('.tl-track', root);
  const objs = steps.map(s => $('.step-obj', s));
  const bounds = [0, .22, .48, .78, 1];
  let lastP = -1, pinned = false, on = false, tiltX = 0, tiltY = 0;
  function measure(){ root.style.setProperty('--tl-w', (track.offsetWidth || 1000) + 'px'); }
  function spin(p){
    objs.forEach((o, i) => {
      if (!o) return;
      const q = clamp((p - bounds[i] + .12) / (bounds[i + 1] - bounds[i] + .12), 0, 1), e = easeOut(q);
      const ry = -38 + 30 * e + tiltY, rx = 16 - 10 * e + tiltX;
      o.style.setProperty('--ry', ry.toFixed(2) + 'deg'); o.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    });
  }
  function update(force){
    if (pinned) return;
    const r = root.getBoundingClientRect(), vh = innerHeight;
    const p = clamp((vh * .78 - r.top) / (r.height + vh * .2), 0, 1);
    if (!force && Math.abs(p - lastP) < .002) return; lastP = p;
    root.style.setProperty('--tl', p.toFixed(4));
    clips.forEach((c, i) => c.style.setProperty('--fill', clamp((p - bounds[i]) / (bounds[i + 1] - bounds[i]), 0, 1).toFixed(3)));
    steps.forEach((s, i) => s.classList.toggle('on', p > bounds[i] + .015));
    headTc.textContent = tc(p * 24);
    spin(p);
  }
  function pin(){ pinned = true; root.style.setProperty('--tl', 1); clips.forEach(c => c.style.setProperty('--fill', 1)); steps.forEach(s => s.classList.add('on')); headTc.textContent = tc(24); objs.forEach(o => { if (o){ o.style.setProperty('--ry', '-8deg'); o.style.setProperty('--rx', '6deg'); } }); }
  function unpin(){ pinned = false; lastP = -1; update(); }
  measure(); addEventListener('resize', () => { measure(); lastP = -1; update(); });
  new IntersectionObserver(es => es.forEach(e => { on = e.isIntersecting; if (on) update(); }), { rootMargin: '100px 0px' }).observe(root);
  addEventListener('scroll', () => { if (on) update(); }, { passive: true });
  if (FINE.matches){
    let q = false;
    root.addEventListener('pointermove', e => {
      if (pinned || RM.matches) return;
      const r = root.getBoundingClientRect();
      tiltY = ((e.clientX - r.left) / r.width - .5) * 18;
      tiltX = -((e.clientY - r.top) / r.height - .5) * 12;
      if (!q){ q = true; requestAnimationFrame(() => { q = false; update(true); }); }
    });
    root.addEventListener('pointerleave', () => { tiltX = tiltY = 0; update(true); });
  }
  return { pin, unpin, update };
})();

/* ================= formulário: vai para o WhatsApp já escrito ================= */
(() => {
  const form = $('#lead'); if (!form) return;
  const f = { nome: $('#f-nome'), email: $('#f-email'), area: $('#f-area'), empresa: $('#f-empresa'), ideia: $('#f-ideia') };
  const err = { nome: $('#e-nome'), email: $('#e-email'), area: $('#e-area') };
  const ok = $('.lead-ok', form);
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const REQ = ['nome', 'email', 'area'];
  function check(k){
    let m = '';
    const v = f[k].value.trim();
    if (k === 'nome' && v.length < 2) m = 'Escreva o seu nome.';
    if (k === 'email'){ if (!v) m = 'Escreva o seu e-mail.'; else if (!EMAIL.test(v)) m = 'Confira o e-mail. Ele precisa ter @ e um domínio, como nome@empresa.com.'; }
    if (k === 'area' && !v) m = 'Escolha a sua área de atuação.';
    err[k].textContent = m;
    if (m) f[k].setAttribute('aria-invalid', 'true'); else f[k].removeAttribute('aria-invalid');
    return !m;
  }
  REQ.forEach(k => {
    f[k].addEventListener('blur', () => { if (f[k].value || f[k].hasAttribute('aria-invalid')) check(k); });
    f[k].addEventListener('input', () => { if (f[k].hasAttribute('aria-invalid')) check(k); });
    f[k].addEventListener('change', () => { if (f[k].hasAttribute('aria-invalid')) check(k); });
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = REQ.filter(k => !check(k));
    if (bad.length){ f[bad[0]].focus(); return; }
    const val = k => f[k].value.trim().replace(/\s+/g, ' ');
    const lines = ['Olá, Seven Faith Co! Quero criar um filme com IA.', '', 'Nome: ' + val('nome'), 'E-mail: ' + val('email'), 'Área de atuação: ' + val('area')];
    if (val('empresa')) lines.push('Empresa: ' + val('empresa'));
    const ideia = f.ideia.value.trim();
    if (ideia) lines.push('Ideia: ' + ideia);
    const url = 'https://wa.me/5541999047969?text=' + encodeURIComponent(lines.join('\n'));
    window.open(url, '_blank', 'noopener');
    const first = val('nome').split(' ')[0];
    ok.textContent = '';
    ok.append('Obrigado, ' + first + '. O WhatsApp abriu com a sua mensagem pronta, é só tocar em enviar. Se ele não abriu, ');
    const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'toque aqui';
    ok.append(a, '.');
    ok.hidden = false;
    Sound.clap();
  });
})();

/* ================= movimento reduzido ao vivo ================= */
function pinToFinalStates(){
  Intro.finish();
  $$('[data-depth], .slate').forEach(el => el.classList.add('in'));
  $$('.versus').forEach(el => el.classList.add('done'));
  $$('.stat-count').forEach(el => el.textContent = el.dataset.to);
  if (Depth) Depth.pin();
  if (TL) TL.pin();
  if (Take) Take.pin();
  if (Ambient) Ambient.set(false);
  IA.finishType(); IA.pauseVid();
  if (BB) BB.pause();
  Pop.hide();
}
function unpinFinalStates(){
  if (Depth) Depth.unpin();
  if (TL) TL.unpin();
  if (Take) Take.unpin();
  if (BB) BB.play();
  IA.playVid();
  updateAmbient();
}
RM.addEventListener('change', e => { if (e.matches) pinToFinalStates(); else { applyHeroMode(); requestAnimationFrame(() => requestAnimationFrame(unpinFinalStates)); } });

/* ================= aba escondida ================= */
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('paused', document.hidden);
  updateAmbient();
  if (Take){ if (document.hidden) Take.stopIdle(); else Take.startIdle(); }
  if (document.hidden){ if (BB) BB.pause(); IA.pauseVid(); Pop.hide(); }
  else { if (BB) BB.play(); IA.playVid(); }
});

/* ================= início ================= */
function boot(){
  applyHeroMode();
  updateNav(performance.now());
  updateAmbient();
  if (Depth){ Depth.measure(); Depth.snap(); }
  if (RM.matches) pinToFinalStates();
  const go = () => Intro.start();
  if (document.fonts && document.fonts.ready){ Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 700))]).then(() => requestAnimationFrame(go)); }
  else requestAnimationFrame(go);
  addEventListener('resize', () => {
    if (dust && Intro.done){ dust.size(); dust.sample(); lastDiss = -1; applyDissolve(currentDissolve()); }
    if (scrubOn) onHeroScroll();
  });
  addEventListener('load', () => { if (Depth){ Depth.measure(); Depth.kick(); } });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

})();
