// Recording mode: for the person recording the book, not for readers. app.js loads this file only when the mode is on
// (open the site with ?record, or tap the book's name in the contents five times).
// Each take is kept in this browser (IndexedDB) from the moment it is stopped until GitHub confirms that it has it.
// Takes go to a separate PRIVATE repo, one file per verse: <section>/<verse>.m4a, e.g. malar01/0026.m4a. Recording a verse
// again overwrites its file (user's decision, 2026-12-30). The key is stored on this device only and is sent only to api.github.com.
{
const $ = s => document.querySelector(s), page = $('#page'), API = 'https://api.github.com/repos/';
const LS = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kamalaalayam.rec.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kamalaalayam.rec.' + k, JSON.stringify(v)); } catch {} }
};
const owner = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
let repo = LS.get('repo', owner && owner + '/kamalaalayam-recordings'), key = LS.get('key', '');
let sent = LS.get('sent', {});                 // "malar01/26" -> its file on GitHub
let takes = [], live = null, problem = '', sending = false, again = false;   // takes: on this device, not yet confirmed
const ICON = {
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" fill="currentColor"/></svg>'
};
let tt; const toast = t => { const x = $('#toast'); x.textContent = t; x.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => x.classList.remove('show'), 3500); };

// ---------------------------------------------------------------- takes kept on this device
const db = new Promise((ok, no) => {
  const r = indexedDB.open('kamalaalayam-takes', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(mode, fn) {               // resolves only when the browser has really written it
  const t = (await db).transaction('takes', mode), q = fn(t.objectStore('takes'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
}
const put = t => store('readwrite', s => s.put(t)), drop = p => store('readwrite', s => s.delete(p));

// ---------------------------------------------------------------- the row under each verse
const unitOf = {};                             // element id -> { sec, id, n }
async function decorate(sec) {
  if (sec.dataset.rec) return; sec.dataset.rec = '1';
  const id = sec.dataset.id, r = await fetch('content/' + id + '.md');
  if (!r.ok) { delete sec.dataset.rec; return; }
  for (const u of KParse.units(KParse.section(await r.text()).items)) {
    const el = document.getElementById(`${id}-${u.idx.at(-1)}`); if (!el) continue;
    unitOf[el.id] = { sec: id, id: String(u.id), n: u.n };
    el.insertAdjacentHTML('beforeend', '<div class="rec"></div>'); draw(el);
  }
}
const keyOf = u => u.sec + '/' + u.id;
const takeOf = u => takes.filter(t => t.unit === keyOf(u)).sort((a, b) => a.at - b.at).at(-1);
function draw(el) {
  const u = unitOf[el.id], box = el.querySelector('.rec'); if (!u || !box) return;
  const t = takeOf(u), b = (a, txt, c = '') => `<button data-r="${a}" class="${c}">${txt}</button>`;
  if (live && live.el === el) box.innerHTML = b('stop', ICON.stop + 'நிறுத்து', 'on') + '<span class="tm" role="timer">0:00</span>';
  else if (t && t.state === 'draft') box.innerHTML = b('play', 'கேள்') + b('keep', 'சரி, அனுப்பு', 'on') + b('start', 'மீண்டும் பதிவு செய்') + b('drop', 'நீக்கு');
  else if (t) box.innerHTML = '<span class="wait">அனுப்பக் காத்திருக்கிறது</span>' + b('play', 'கேள்') + b('start', 'மீண்டும் பதிவு செய்');
  else if (sent[keyOf(u)]) box.innerHTML = '<span class="ok">✓ பதிவானது</span>' + b('play', 'கேள்') + b('start', 'மீண்டும் பதிவு செய்');
  else box.innerHTML = b('start', ICON.mic + 'பதிவு செய்');
}
function drawAll() {
  for (const id in unitOf) { const el = document.getElementById(id); if (el && !(live && live.el === el)) draw(el); }
  const n = takes.length; $('#recBtn').innerHTML = ICON.mic + (n ? `<b>${n}</b>` : ''); $('#recBtn').classList.toggle('bad', !!problem || !key);
  status();
}
page.addEventListener('click', e => {
  const box = e.target.closest('.rec'); if (!box) return;
  e.stopPropagation();                         // a tap here must not open the தெளிவுரை
  const b = e.target.closest('button'); if (!b) return;
  const el = box.parentElement, u = unitOf[el.id];
  ({ start, stop: () => live?.mr.state === 'recording' && live.mr.stop(), play, keep, drop: discard })[b.dataset.r](el, u);
}, true);

// ---------------------------------------------------------------- recording
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
async function start(el, u) {
  if (live) { toast('முதலில் இப்போதைய பதிவை நிறுத்துங்கள்'); return; }
  const me = live = { el, u }; $('#au').pause(); player.pause();
  let stream;
  try {
    // the plain voice: no call-style processing, which makes a recitation sound hollow
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const type = TYPES.find(t => MediaRecorder.isTypeSupported(t));
    const mr = me.mr = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 128000 }), bits = [];
    mr.ondataavailable = e => e.data.size && bits.push(e.data);
    mr.onstop = () => finish(me, stream, new Blob(bits, { type: mr.mimeType || type || 'audio/mp4' }));
    stream.getAudioTracks()[0].onended = () => mr.state === 'recording' && mr.stop();   // a phone call took the microphone
    mr.start();
  } catch (e) {
    stream?.getTracks().forEach(t => t.stop()); live = null; draw(el);
    toast(e.name === 'NotAllowedError' ? 'மைக்ரோஃபோனுக்கு அனுமதி தேவை (browser settings)' : 'மைக்ரோஃபோனைத் திறக்க முடியவில்லை'); return;
  }
  const t0 = Date.now(); draw(el);
  me.timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), x = el.querySelector('.rec .tm'); if (x) x.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
  navigator.wakeLock?.request('screen').then(w => { live === me ? me.wake = w : w.release(); }).catch(() => {});
}
async function finish(me, stream, blob) {
  clearInterval(me.timer); stream.getTracks().forEach(t => t.stop()); me.wake?.release();
  const { el, u } = me;
  if (blob.size) {
    const now = new Date(), old = takeOf(u), ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    const t = { id: `${keyOf(u)}_${+now}`, path: `${u.sec}/${/^\d+$/.test(u.id) ? u.id.padStart(4, '0') : u.id}.${ext}`, unit: keyOf(u), at: +now, type: blob.type, data: await blob.arrayBuffer(), state: 'draft' };
    takes.push(t);
    try { await put(t); if (old?.state === 'draft') await forget(old); }
    catch { toast('சாதனத்தில் சேமிக்க முடியவில்லை. பக்கத்தை மூடாமல் “சரி, அனுப்பு” என்பதைத் தொடுங்கள்.'); }
  } else toast('எதுவும் பதிவாகவில்லை. மீண்டும் முயலுங்கள்.');
  live = null; drawAll();
}
async function forget(t) { takes = takes.filter(x => x !== t); await drop(t.id); }
async function keep(el, u) {
  const t = takeOf(u); if (!t) return;
  t.state = 'queue'; await put(t).catch(() => {});
  for (const o of takes.filter(x => x.unit === t.unit && x !== t)) await forget(o);      // an older take that was still waiting
  drawAll();
  if (!key) { toast('முதலில் GitHub இணைப்பை அமையுங்கள்'); openBox(); } else send();
}
async function discard(el, u) { const t = takeOf(u); if (t && confirm('இந்தப் பதிவை நீக்கலாமா?')) { await forget(t); drawAll(); } }
const player = new Audio(); let playUrl;
async function play(el, u) {
  if (live) return;
  $('#au').pause();
  try {
    const t = takeOf(u); let blob;
    if (t) blob = new Blob([t.data], { type: t.type });
    else { const p = sent[keyOf(u)], r = await gh('/contents/' + p, { headers: { Accept: 'application/vnd.github.raw+json' } }); if (!r.ok) throw r; blob = new Blob([await r.arrayBuffer()], { type: p.endsWith('m4a') ? 'audio/mp4' : 'audio/' + p.split('.').pop() }); }
    URL.revokeObjectURL(playUrl); player.src = playUrl = URL.createObjectURL(blob); await player.play();
  } catch { toast('பதிவை இயக்க முடியவில்லை'); }
}

// ---------------------------------------------------------------- GitHub
const gh = (path, o = {}) => fetch(API + repo + path, { cache: 'no-store', ...o, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + key, ...o.headers } });
const why = s => s === 401 ? 'GitHub key தவறானது அல்லது காலாவதியானது.' : s === 403 || s === 404 ? 'இந்த key-க்கு அந்த repository-இல் எழுத அனுமதி இல்லை, அல்லது பெயர் தவறு.' : `GitHub பிழை (${s}).`;
const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
async function upload(path, blob, message) {   // writes or overwrites; true only when GitHub holds a file of exactly this size
  const content = await b64(blob);
  for (let k = 0; ; k++) {
    const g = await gh('/contents/' + path); if (!g.ok && g.status !== 404) throw g.status;
    const sha = g.ok ? (await g.json()).sha : undefined;                // GitHub overwrites a file only when told which version
    const r = await gh('/contents/' + path, { method: 'PUT', body: JSON.stringify({ message, content, sha }) });
    if (r.ok) return (await r.json()).content?.size === blob.size;
    if (k > 1 || ![409, 422].includes(r.status)) throw r.status;        // 409, 422: the file changed meanwhile, so look again
  }
}
async function removeFile(path) {              // the same verse in another format, from another device
  const g = await gh('/contents/' + path); if (!g.ok) return;
  await gh('/contents/' + path, { method: 'DELETE', body: JSON.stringify({ message: 'Replaced ' + path, sha: (await g.json()).sha }) });
}
async function send() {                        // one at a time: GitHub refuses two commits at once
  if (sending) { again = true; return; }
  if (!key) return;
  sending = true; problem = '';
  if (takes.some(t => t.state === 'queue')) await refresh();   // so a take from another device, perhaps in another format, is replaced
  try {
    do {
      again = false;
      for (const t of takes.filter(x => x.state === 'queue').sort((a, b) => a.at - b.at)) {
        if (!takes.includes(t)) continue;
        if (!await upload(t.path, new Blob([t.data]), 'Recording ' + t.unit)) throw 'size';
        const old = sent[t.unit]; if (old && old !== t.path) await removeFile(old);
        sent[t.unit] = t.path; LS.set('sent', sent); await forget(t); drawAll();
      }
    } while (again);
  } catch (e) { problem = typeof e === 'number' ? why(e) : navigator.onLine && e === 'size' ? 'பதிவு முழுமையாகச் சேரவில்லை; மீண்டும் முயலும்.' : 'இணைய இணைப்பு இல்லை; பிறகு தானாக அனுப்பும்.'; }
  sending = false; drawAll();
}
async function refresh() {                     // which verses already have a take (perhaps made on another device)
  if (!key) return;
  try {
    const r = await gh('/git/trees/HEAD?recursive=1');
    if (!r.ok) { if (r.status === 401) { problem = why(401); drawAll(); } return; }
    const s = {};
    for (const f of (await r.json()).tree.map(x => x.path).sort()) { const m = f.match(/^(\w+)\/(u\d+|\d+)\.\w+$/); if (m) s[`${m[1]}/${m[2].replace(/^0+/, '')}`] = f; }
    sent = s; LS.set('sent', s); drawAll();
  } catch {}
}

// ---------------------------------------------------------------- the settings box
document.head.insertAdjacentHTML('beforeend', `<style>
.rec{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px;margin-top:10px;font-size:14px;line-height:1.4;cursor:auto}
.blk .rec{justify-content:center}
.rec button,#recBox button{display:inline-flex;align-items:center;justify-content:center;gap:5px;font-size:14px;border:1px solid var(--red);color:var(--red);border-radius:22px;padding:0 14px;background:var(--paper)}
.rec button.on,#recBox button.on{background:var(--red);color:#fff}
.rec svg{width:18px;height:18px}.rec .ok{color:#2c6b34;font-weight:600}.rec .wait{color:var(--soft)}
.rec .tm{font-size:18px;font-weight:600;color:var(--red);min-width:3em}
#recBtn{display:inline-flex;align-items:center;justify-content:center;color:#2c6b34}#recBtn.bad{color:var(--red)}#recBtn b{font-size:13px}
#recBox{width:min(94vw,28rem);max-height:90vh;overflow:auto;border:1px solid var(--gold);border-radius:12px;background:var(--paper);color:var(--ink);padding:18px;font-size:15px}
#recBox::backdrop{background:#2a1c1288}#recBox h2{font-size:18px;margin:0 0 8px;color:var(--red)}#recBox label{display:block;margin-top:12px;font-size:14px;color:var(--soft)}
#recBox input{width:100%;min-height:46px;font-size:16px;padding:6px 10px;border:1px solid #cdbba0;border-radius:8px;background:#fff;color:var(--ink)}
#recBox p{margin:8px 0}#recBox .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}#recMsg{color:var(--red);min-height:1.4em}
</style>`);
$('header').insertAdjacentHTML('beforeend', '<button id="recBtn" aria-label="பதிவு அமைப்பு"></button>');
document.body.insertAdjacentHTML('beforeend', `<dialog id="recBox" aria-labelledby="recH"><h2 id="recH">பதிவு முறை</h2><p id="recStat"></p>
<form id="recForm"><label for="recRepo">GitHub repository (private)</label><input id="recRepo" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="name/kamalaalayam-recordings">
<label for="recKey">GitHub key (இந்தச் சாதனத்தில் மட்டும் இருக்கும்)</label><input id="recKey" type="password" autocomplete="off">
<p id="recMsg" role="status"></p><div class="row"><button class="on">சோதித்துச் சேமி</button><button type="button" id="recSend">இப்போது அனுப்பு</button><button type="button" id="recClose">மூடு</button><button type="button" id="recOff">பதிவு முறையை நிறுத்து</button></div></form></dialog>`);
function status() {
  const q = takes.filter(t => t.state === 'queue').length, d = takes.length - q;
  $('#recStat').textContent = `GitHub-இல் உள்ளவை: ${Object.keys(sent).length} · அனுப்ப வேண்டியவை: ${q} · முடிவு செய்ய வேண்டியவை: ${d}`;
  $('#recMsg').textContent = problem || (key ? '' : 'GitHub இணைப்பு இன்னும் அமைக்கப்படவில்லை.');
}
function openBox() { $('#recRepo').value = repo; $('#recKey').value = ''; $('#recKey').placeholder = key ? 'சேமிக்கப்பட்டுள்ளது' : 'github_pat_…'; status(); if (!$('#recBox').open) $('#recBox').showModal(); }
$('#recBtn').onclick = openBox; $('#recClose').onclick = () => $('#recBox').close(); $('#recSend').onclick = send;
$('#recForm').onsubmit = async e => {
  e.preventDefault(); const was = [repo, key], msg = t => { $('#recMsg').textContent = t; };
  repo = $('#recRepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''); key = $('#recKey').value.trim() || key;
  const back = t => { [repo, key] = was; msg(t); };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !key) return back('repository பெயரும் key-யும் தேவை.');
  msg('சோதிக்கிறது…');
  try {
    const r = await gh(''); if (!r.ok) return back(why(r.status));
    if (!(await r.json()).private) return back('இந்த repository எல்லோருக்கும் தெரியும் (public). Private repository தேவை.');
    if (!await upload('checks/connected.txt', new Blob([new Date().toISOString()]), 'Recording mode connected')) return back('சோதனைக் கோப்பை எழுத முடியவில்லை.');   // proves the key can write
  } catch (x) { return back(typeof x === 'number' ? why(x) : 'இணைய இணைப்பு இல்லை.'); }
  LS.set('repo', repo); LS.set('key', key); $('#recKey').value = ''; problem = ''; await refresh(); await send();
  if (!problem) { $('#recBox').close(); toast('GitHub இணைப்பு தயார்'); }
};
$('#recOff').onclick = () => {
  if (takes.length) { $('#recMsg').textContent = 'இன்னும் அனுப்பாத பதிவுகள் உள்ளன. அவற்றை முதலில் அனுப்புங்கள் அல்லது நீக்குங்கள்.'; return; }
  if (!confirm('பதிவு முறையை நிறுத்தலாமா? GitHub key இந்தச் சாதனத்திலிருந்து நீக்கப்படும்.')) return;
  ['kamalaalayam.record', 'kamalaalayam.rec.key', 'kamalaalayam.rec.sent'].forEach(k => localStorage.removeItem(k)); location.reload();
};

addEventListener('online', send);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh().then(send); });   // another device may have recorded meanwhile
addEventListener('beforeunload', e => { if (live) e.preventDefault(); });
(async () => {
  navigator.storage?.persist?.().catch(() => {});   // ask the browser not to clear the takes by itself
  try { takes = await store('readonly', s => s.getAll()); } catch { toast('இந்த browser பதிவுகளைச் சேமிக்க அனுமதிக்கவில்லை'); }
  drawAll();
  const all = () => page.querySelectorAll('.sec').forEach(s => decorate(s).catch(() => { delete s.dataset.rec; }));
  new MutationObserver(all).observe(page, { childList: true }); all();
  if (!key) openBox();
  await refresh(); send();
})();
}
