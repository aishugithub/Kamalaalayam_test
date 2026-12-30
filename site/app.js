// கமலாலயம் — the reader. Plain script, no build step. Content: content/index.json + content/<section>.md
// (read by parse.js). Audio: audio/<section>.json (timing) naming the recording in audio/.
{
const $ = s => document.querySelector(s);
const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => E(String(s).replace(/<\/?mark>/g, '').replace(/\s*\[\?\]/g, ''));              // poem text: no editing marks
const rich = s => E(s).replace(/&lt;(\/?)mark&gt;/g, '<$1mark>');                                   // தெளிவுரை: keep doubt highlight
const LS = {
  get(k, d) { try { const v = localStorage.getItem('kamalaalayam.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kamalaalayam.' + k, JSON.stringify(v)); } catch {} }
};
const page = $('#page');
let IDX = null, SECS = [];                 // index; flat ordered list of sections (with .part)
const cache = {}, timing = {};             // section id -> parsed file / timing (or null)
let shown = [];                            // section ids now on the page, in order
const TB = `<div class="tb"><button data-a="tel" aria-expanded="false">தெளிவுரை<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button></div>`;

// ---------------------------------------------------------------- loading
async function loadIndex() {
  IDX = await (await fetch('content/index.json')).json();
  SECS = IDX.parts.flatMap(p => p.sections.map(s => ({ ...s, part: p.n })));
}
async function loadSec(id) {
  if (!cache[id]) {
    const r = await fetch('content/' + id + '.md');
    if (!r.ok) throw new Error(r.status);
    cache[id] = KParse.section(await r.text());
  }
  return cache[id];
}
async function loadTiming(id) {
  if (!(id in timing)) {
    try { const r = await fetch('audio/' + id + '.json'); timing[id] = r.ok ? await r.json() : null; } catch { timing[id] = null; }
  }
  return timing[id];
}
const secOf = n => SECS.find(s => n >= s.from && n <= s.to);
const secById = id => SECS.find(s => s.id === id);
const label = s => s.id === 'payiram' ? 'பாயிரம்' : s.label;

// ---------------------------------------------------------------- rendering
function secHtml(sec, d) {
  return `<section class="sec" id="s-${sec.id}" data-id="${sec.id}">` + d.items.map((it, i) => {
    const id = `${sec.id}-${i}`;
    if (it.t === 'head') return `<h${it.level} class="h${it.level}" id="${id}">${clean(it.text)}</h${it.level}>`;
    if (it.t === 'pic') return `<figure id="${id}"><img src="${E(it.src)}" alt="${E(it.alt)}" loading="lazy"></figure>`;
    const lines = it.lines.map(l => `<p>${clean(l)}</p>`).join('');
    if (it.t === 'block') {
      const tap = it.meaning ? ` v" tabindex="0" data-i="${i}` : '';   // a துதி with its own தெளிவுரை can be tapped like a verse
      return `<div class="blk${it.lines.length === 1 ? ' solo' : ''}${tap}" id="${id}">${lines}${it.meaning ? TB : ''}</div>`;
    }
    return `<article class="v" id="${id}" data-n="${it.n}" data-i="${i}" tabindex="0"><span class="no">${it.n}</span>${it.printed ? `<span class="pr">அச்சில் ${it.printed}</span>` : ''}${lines}${TB}</article>`;
  }).join('') + `</section>`;
}
function edgeStart() {
  const first = SECS.findIndex(s => s.id === shown[0]);
  page.querySelector('.edge.start')?.remove();
  if (first === 0) page.insertAdjacentHTML('afterbegin', `<div class="edge start"><button data-cover><img src="images/cover.jpg" alt="">அட்டைப் பக்கம்</button></div>`);
  if (first > 0 && SECS[first - 1].ready) {
    const p = SECS[first - 1];
    page.insertAdjacentHTML('afterbegin', `<div class="edge start"><button data-prev="${p.id}">← முந்தைய பகுதி: ${E(label(p))}</button></div>`);
  }
}
function edgeEnd() {
  page.querySelector('.edge.end')?.remove();
  const k = SECS.findIndex(s => s.id === shown.at(-1)), nx = SECS[k + 1];
  let h;
  if (!nx) h = `<p>— நூல் நிறைவு —</p>`;
  else if (nx.ready) h = `<button data-next="${nx.id}">அடுத்து: ${E(label(nx))} — ${E(nx.title)}</button>`;
  else h = `<p>அடுத்து: ${E(label(nx))} — ${E(nx.title)}</p><p>விரைவில்.</p>`;
  page.insertAdjacentHTML('beforeend', `<div class="edge end" data-next="${nx ? nx.id : ''}">${h}</div>`);
  setTimeout(where, 50);
}
async function appendSec(id) {
  if (shown.includes(id)) return;
  const sec = secById(id), d = await loadSec(id);
  page.querySelector('.edge.end')?.remove();
  page.insertAdjacentHTML('beforeend', secHtml(sec, d));
  shown.push(id);
  const el = document.getElementById('s-' + id);
  wraps(el);
  edgeEnd();
  loadTiming(id).then(() => offerAudio());
}
async function openSection(id, then) {
  page.innerHTML = '<p class="loading">ஏற்றுகிறது…</p>'; shown = [];
  try { await appendSec(id); } catch { page.innerHTML = '<p class="loading">இப்பகுதியைத் திறக்க இணைய இணைப்பு தேவை.</p>'; return false; }
  page.querySelector('.loading')?.remove();
  edgeStart();
  if (then === 'end') document.querySelector(`#s-${id} .v:last-of-type`)?.scrollIntoView({ block: 'center' });
  else if (then == null) scrollTo(0, 0);
  return true;
}
// a printed line too long for the screen wraps like printed Tamil verse: the rest goes to the right
function wraps(root = page) {
  root.querySelectorAll('article.v p').forEach(p => {
    p.classList.remove('w');
    if (p.offsetHeight > parseFloat(getComputedStyle(p).lineHeight) * 1.5) p.classList.add('w');
  });
}
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => wraps(), 200); });
document.fonts?.ready.then(() => wraps());

// ---------------------------------------------------------------- going places
async function goVerse(n, opts = {}) {
  const s = secOf(n);
  if (!s) return 'range';
  if (!s.ready) return s;
  if (!shown.includes(s.id)) { if (!await openSection(s.id, 'stay')) return 'net'; }
  const d = cache[s.id], a = KParse.anchor(d.items, n);
  document.getElementById(`${s.id}-${a}`)?.scrollIntoView({ block: 'start' });   // a jump is instant; only the audio follows smoothly
  const i = d.items.findIndex(x => x.t === 'verse' && x.n === n);
  const el = document.getElementById(`${s.id}-${i}`);
  if (el && opts.select !== false) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  return 'ok';
}
async function goSection(id) { await openSection(id); }
function routeHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m;
  if ((m = h.match(/^v?(\d{1,4})$/))) { goVerse(+m[1], { instant: true }); return true; }
  if (secById(h)?.ready) { goSection(h); return true; }
  return false;
}
addEventListener('hashchange', () => { closeToc(); routeHash(); });

// ---------------------------------------------------------------- verse selection and தெளிவுரை
// one tap on a verse (or on its தெளிவுரை button) opens its தெளிவுரை just below it; another tap closes it
function toggleTel(v) {
  const open = v.classList.toggle('sel');
  v.querySelector('.tb button')?.setAttribute('aria-expanded', open);
  v.querySelectorAll('.tel,.acts').forEach(x => x.remove());
  if (!open) return;
  const id = v.closest('.sec').dataset.id, d = cache[id];
  const hear = v.dataset.n in (timing[id]?.times || {}) ? '<div class="acts"><button data-a="hear">இங்கிருந்து கேள்</button></div>' : '';
  v.querySelector('.tb').insertAdjacentHTML('beforebegin', telHtml(d.items[+v.dataset.i], d.meta.telivurai) + hear);
}
function telHtml(it, status) {
  if (!it.meaning) return `<div class="tel none">இப்பாடலுக்கான தெளிவுரை விரைவில்.</div>`;
  const st = status === 'approved' ? '' : `<span class="st">வரைவுத் தெளிவுரை — இன்னும் ஒப்புதல் பெறவில்லை</span>`;
  const text = status === 'approved' ? clean(it.meaning) : rich(it.meaning);
  const w = it.words ? `<span class="wd"><b>சொற்பொருள்:</b> ${status === 'approved' ? clean(it.words) : rich(it.words)}</span>` : '';
  return `<div class="tel">${st}${text}${w}</div>`;
}
page.addEventListener('click', e => {
  const nav = e.target.closest('button[data-next],button[data-prev]');
  if (nav) { nav.dataset.next ? appendSec(nav.dataset.next) : openSection(nav.dataset.prev, 'end'); return; }
  if (e.target.closest('button[data-cover]')) { showCover(); return; }
  if (e.target.closest('.tel')) return;                       // reading the meaning does not close it
  const v = e.target.closest('.v'); if (!v) return;
  if (e.target.closest('button[data-a="hear"]')) { playFrom(v.closest('.sec').dataset.id, v.dataset.n); return; }
  if (!e.target.closest('.tb') && String(getSelection())) return;   // the reader is selecting text
  toggleTel(v);
});
page.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.v')) toggleTel(e.target); });

// text size: அ− and அ+ in the top bar
const sizes = [14, 16, 18, 20, 23, 26];
let fsI = Math.max(0, sizes.indexOf(LS.get('fs', [16, 18, 20, 23, 26][LS.get('size', 1)] || 18)));
const applySize = () => {
  document.documentElement.style.setProperty('--fs', sizes[fsI] + 'px'); wraps();
  $('#aMinus').disabled = fsI === 0; $('#aPlus').disabled = fsI === sizes.length - 1;
};
applySize();
const resize = d => {
  const k = Math.max(0, Math.min(sizes.length - 1, fsI + d)); if (k === fsI) return;
  const top = [...page.querySelectorAll('.v')].find(v => v.getBoundingClientRect().bottom > 72);   // keep the same verse in view
  fsI = k; LS.set('fs', sizes[fsI]); applySize(); top?.scrollIntoView({ block: 'start' });
  toast(`எழுத்தின் அளவு ${sizes[fsI]}`);
};
$('#aMinus').onclick = () => resize(-1); $('#aPlus').onclick = () => resize(1);

// ---------------------------------------------------------------- where am I (running head, saved place, next section)
let curSec = null, saveT, lastPos = 0, whereT;
// what is at the top of the screen (just under the header): sets the running head and remembers the place
function where() {
  const secs = page.querySelectorAll('.sec'); if (!secs.length) return;
  const y = 72; let sec = secs[0];
  for (const s of secs) { if (s.getBoundingClientRect().top <= y) sec = s; }
  const id = sec.dataset.id;
  if (id !== curSec) { curSec = id; const s = secById(id); $('#run').innerHTML = `<b>தொகுதி ${s.part}</b> · ${E(label(s))}`; offerAudio(); }
  let n = 0;
  for (const v of sec.querySelectorAll('article.v')) { if (v.getBoundingClientRect().bottom > y) { n = +v.dataset.n; break; } }
  if (n && n !== lastPos && document.getElementById('cover').hidden) { lastPos = n; clearTimeout(saveT); saveT = setTimeout(() => LS.set('pos', n), 800); }
  const nx = page.querySelector('.edge.end button[data-next]');           // near the end: bring in the next மலர்
  if (nx && nx.getBoundingClientRect().top < innerHeight + 400) { nx.removeAttribute('data-next'); appendSec(nx.closest('.edge').dataset.next); }
}
addEventListener('scroll', () => { if (!whereT) whereT = setTimeout(() => { whereT = 0; where(); }, 120); }, { passive: true });

// ---------------------------------------------------------------- contents page
function drawToc() {
  const open = secById(curSec)?.part || 1;
  $('#parts').innerHTML = IDX.parts.map(p => `<div class="part${p.n === open ? ' open' : ''}"><button aria-expanded="${p.n === open}"><b>தொகுதி ${p.n}</b><span>பா. ${p.from}–${p.to}</span></button><ol>${
    p.sections.map(s => `<li class="${s.ready ? '' : 'soon'}"><button data-s="${s.id}"><span class="m">${E(label(s))}</span><span class="tt">${E(s.title)}</span><span class="r">${s.from}–${s.to}</span></button></li>`).join('')}</ol></div>`).join('');
}
$('#parts').addEventListener('click', e => {
  const h = e.target.closest('.part>button');
  if (h) { const p = h.parentElement; p.classList.toggle('open'); h.setAttribute('aria-expanded', p.classList.contains('open')); return; }
  const b = e.target.closest('button[data-s]'); if (!b) return;
  const s = secById(b.dataset.s);
  if (s.ready) { closeToc(); goSection(s.id); } else toast(`${label(s)}: ${s.title} — விரைவில் வரும்`);
});
const openToc = () => { drawToc(); $('#toc').classList.add('open'); };
function closeToc() { $('#toc').classList.remove('open'); $('#msg').textContent = ''; }
$('#openToc').onclick = openToc; $('#closeToc').onclick = closeToc;
addEventListener('keydown', e => { if (e.key === 'Escape') closeToc(); });
$('#find').onsubmit = async e => {
  e.preventDefault(); const n = parseInt($('#num').value, 10), m = $('#msg');
  if (!(n >= 1 && n <= IDX.verses)) { m.textContent = `1 முதல் ${IDX.verses} வரை உள்ள எண்ணைத் தாருங்கள்.`; return; }
  const s = secOf(n);
  if (!s.ready) { m.textContent = `பா. ${n} — தொகுதி ${s.part}, ${label(s)}: ${s.title}. இப்பகுதி விரைவில்.`; return; }
  closeToc(); $('#num').value = ''; $('#num').blur();
  const r = await goVerse(n); if (r === 'net') toast('இப்பகுதியைத் திறக்க இணைய இணைப்பு தேவை.');
};

// ---------------------------------------------------------------- audio: one recording per மலர் + its timing file
// audio/<section>.json = {"audio": "<file in audio/>", "times": {"u1": 0, "17": 6.2, ...}}  (verse number or u1, u2… for unnumbered lines)
const au = $('#au');
const P = { sec: null, t: null, marks: [], k: -1, offer: null };
let followAfter = 0;
function offerAudio() {
  if (P.sec) return;                                   // something is already loaded in the player
  const id = curSec && timing[curSec] ? curSec : null;
  P.offer = id;
  $('#bar').hidden = !id;
  if (id) { setBar(false); $('#lbl').innerHTML = `${E(label(secById(id)))} — கேட்க${note(timing[id])}`; $('#pb').style.width = '0'; }
}
const note = t => t && t.test ? '<small>சோதனை ஒலி — உண்மைப் பதிவு அல்ல</small>' : '';
async function load(id) {
  const t = await loadTiming(id); if (!t) return false;
  const d = await loadSec(id), us = KParse.units(d.items);
  P.sec = id; P.t = t; P.k = -1;
  P.marks = us.filter(u => u.id in t.times).map(u => ({ ...u, at: +t.times[u.id] })).sort((a, b) => a.at - b.at);
  au.src = 'audio/' + t.audio;
  return true;
}
async function playFrom(id, n) {
  if (P.sec !== id && !await load(id)) return;
  if (n != null) { const m = P.marks.find(x => String(x.n) === String(n)); if (!m) { toast(`பா. ${n}: ஒலிப்பதிவு விரைவில்`); return; } seek(m.at); }
  $('#bar').hidden = false; followAfter = 0;
  au.play().catch(() => toast('ஒலியை இயக்க முடியவில்லை'));
}
function setBar(playing) { $('#pi').innerHTML = playing ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M8 5v14l11-7z"/>'; $('#play').setAttribute('aria-label', playing ? 'நிறுத்து' : 'கேட்க'); }
function tick() {
  if (!P.sec) return;
  const t = au.currentTime, dur = au.duration || 0;
  $('#pb').style.width = dur ? (t / dur * 100) + '%' : '0';
  let k = 0; P.marks.forEach((m, j) => { if (t >= m.at) k = j; });
  const m = P.marks[k], s = secById(P.sec);
  $('#lbl').innerHTML = `${m && m.n ? 'பா. ' + m.n : E(label(s))} · ${mmss(t)}${dur ? ' / ' + mmss(dur) : ''}${note(P.t)}`;
  if (k === P.k) return;
  P.k = k;
  document.querySelectorAll('.now').forEach(x => x.classList.remove('now'));
  if (!m) return;
  const el = document.getElementById(`${P.sec}-${m.idx.at(-1)}`);
  el?.classList.add('now');
  if (el && !au.paused && Date.now() > followAfter) document.getElementById(`${P.sec}-${m.idx[0]}`).scrollIntoView({ behavior: 'smooth', block: 'center' });
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `${m.n ? 'பா. ' + m.n + ' · ' : ''}${label(s)}`, artist: IDX.author, album: IDX.title, artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
}
// the position can only be set once the recording's length is known (preload=none loads nothing before play)
function seek(t) { if (au.readyState >= 1) { au.currentTime = t; tick(); } else au.addEventListener('loadedmetadata', () => { au.currentTime = t; tick(); }, { once: true }); }
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
au.addEventListener('timeupdate', tick);
au.addEventListener('play', () => setBar(true)); au.addEventListener('pause', () => setBar(false));
au.addEventListener('error', () => { if (P.sec) toast('ஒலிப்பதிவைத் திறக்க முடியவில்லை (இணைய இணைப்பு?)'); });
['touchmove', 'wheel'].forEach(ev => addEventListener(ev, () => { if (!au.paused) followAfter = Date.now() + 6000; }, { passive: true }));
$('#play').onclick = () => { if (!P.sec) return playFrom(P.offer, null); au.paused ? au.play().catch(() => {}) : au.pause(); };
const step = d => { if (!P.sec) return; const k = Math.max(0, Math.min(P.marks.length - 1, P.k + d)); seek(P.marks[k].at + 0.01); followAfter = 0; };
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
$('#stop').onclick = () => { au.pause(); au.removeAttribute('src'); au.load(); P.sec = null; P.k = -1; document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); $('#bar').hidden = true; };
$('#prog').onclick = e => { if (!P.sec || !au.duration) return; const r = e.currentTarget.getBoundingClientRect(); au.currentTime = (e.clientX - r.left) / r.width * au.duration; followAfter = 0; };
$('#prog').onkeydown = e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
// speed: the choice is kept for the next visit; defaultPlaybackRate keeps it when another recording is loaded
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
$('#rates').innerHTML = RATES.map(r => `<button data-r="${r}">${r}×</button>`).join('');
function setRate(r) {
  if (!RATES.includes(r)) r = 1;
  au.defaultPlaybackRate = au.playbackRate = r;
  $('#speed').textContent = r + '×'; $('#speed').setAttribute('aria-label', `ஒலி வேகம்: ${r} மடங்கு`);
  document.querySelectorAll('#rates button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.r === r));
}
function showRates(on) { $('#rates').hidden = !on; $('#speed').setAttribute('aria-expanded', on); }
$('#speed').onclick = () => showRates($('#rates').hidden);
$('#rates').onclick = e => { const b = e.target.closest('button'); if (!b) return; setRate(+b.dataset.r); LS.set('rate', +b.dataset.r); showRates(false); $('#speed').focus(); };
setRate(LS.get('rate', 1));
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => au.play()); ms.setActionHandler('pause', () => au.pause());
  ms.setActionHandler('previoustrack', () => step(-1)); ms.setActionHandler('nexttrack', () => step(1));
}

// ---------------------------------------------------------------- cover, install, start
let tt; function toast(t) { const x = $('#toast'); x.textContent = t; x.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => x.classList.remove('show'), 2600); }
const cover = $('#cover');
let coverT;
function hideCover() { if (cover.hidden) return; cover.classList.add('gone'); clearTimeout(coverT); coverT = setTimeout(() => { cover.hidden = true; }, 650); }
// back to the cover: from the contents, the button above பா. 1, or pulling down at the very top of the book
function showCover() {
  closeToc(); clearTimeout(coverT);
  if (lastPos > 1) { resumeAt = lastPos; const r = $('#resume'); r.textContent = `தொடர்ந்து படிக்க: பா. ${lastPos}`; r.hidden = false; }
  cover.hidden = false; void cover.offsetWidth; cover.classList.remove('gone'); cover.focus();
}
$('#toCover').onclick = showCover;
const atBookTop = () => scrollY <= 0 && shown[0] === SECS[0]?.id && cover.hidden && !$('#toc').classList.contains('open');
let pullY = null, wheelUp = 0, wheelT;
addEventListener('touchstart', e => { pullY = atBookTop() ? e.touches[0].clientY : null; }, { passive: true });
addEventListener('touchmove', e => { if (pullY !== null && e.touches[0].clientY - pullY > 90) { pullY = null; showCover(); } }, { passive: true });
addEventListener('wheel', e => {
  if (e.deltaY >= 0 || !atBookTop()) { wheelUp = 0; return; }
  wheelUp -= e.deltaY; clearTimeout(wheelT); wheelT = setTimeout(() => { wheelUp = 0; }, 400);
  if (wheelUp > 240) { wheelUp = 0; showCover(); }
}, { passive: true });
function onSwipeUp(el, fn) {
  let y0 = null;
  el.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => { if (y0 !== null && y0 - e.changedTouches[0].clientY > 40) fn(); y0 = null; });
  el.addEventListener('wheel', e => { if (e.deltaY > 20) fn(); }, { passive: true });
  el.addEventListener('click', e => { if (!e.target.closest('#resume')) fn(); });
  el.addEventListener('keydown', e => { if (['Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key) && e.target === el) { e.preventDefault(); fn(); } });
}
onSwipeUp(cover, () => { hideCover(); if (shown[0] !== SECS[0].id) openSection(SECS[0].id); else scrollTo(0, 0); });
let resumeAt = 0;   // the place saved last time, read once at start
$('#resume').onclick = async () => { hideCover(); await goVerse(resumeAt, { instant: true, select: false }); };

let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#install').hidden = false; });
$('#install').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#install').hidden = true; };
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone) $('#iosHint').hidden = false;
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

// recording mode (record.js), for the person recording the book: ?record in the link, or five taps on the book's name in the contents
function recordMode() { if ($('#recMode')) return; LS.set('record', true); const x = document.createElement('script'); x.id = 'recMode'; x.src = 'record.js'; document.body.append(x); }
if (new URLSearchParams(location.search).has('record')) { LS.set('record', true); history.replaceState(null, '', location.pathname + location.hash); }
if (LS.get('record', false)) recordMode();
let taps = [];
$('.about b').onclick = () => { taps = [...taps.slice(-4), Date.now()]; if (taps.length === 5 && taps[4] - taps[0] < 3000) { taps = []; closeToc(); hideCover(); recordMode(); } };

(async () => {
  try { await loadIndex(); } catch { page.innerHTML = '<p class="loading">நூலைத் திறக்க இணைய இணைப்பு தேவை.</p>'; return; }
  resumeAt = +LS.get('pos', 0);
  if (resumeAt > 1 && secOf(resumeAt)?.ready) { const r = $('#resume'); r.textContent = `தொடர்ந்து படிக்க: பா. ${resumeAt}`; r.hidden = false; }
  if (location.hash && routeHash()) { cover.hidden = true; return; }   // a shared link opens straight at its verse
  await openSection(SECS[0].id);
  cover.focus();
})();
}
