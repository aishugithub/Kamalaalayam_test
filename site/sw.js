// Service worker: lets the book open without internet once it has been opened.
// Change VERSION whenever index.html, app.css, app.js, parse.js or the icons change, so phones pick them up.
// Content files (content/*.md, index.json) are served from the cache at once and refreshed
// in the background, so a text fix made on GitHub reaches a phone the second time the book is opened.
// Recordings (mp3) are not stored for offline use yet: they always come from the network.
const VERSION = 'v9';
const SHELL = 'kamalaalayam-shell-' + VERSION, DATA = 'kamalaalayam-data', FONTS = 'kamalaalayam-fonts';
const SHELL_FILES = ['./', 'index.html', 'app.css', 'app.js', 'parse.js', 'record.js', 'manifest.webmanifest',
  'images/cover.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

// skip the browser's own 10-minute copy, or a new version could store an old file
const latest = u => new Request(u, { cache: 'reload' });

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(SHELL_FILES.map(latest));
    // also keep every section that is ready, so the whole book reads offline after the first visit
    try {
      const r = await fetch('content/index.json', { cache: 'no-cache' });
      const idx = await r.clone().json(), data = await caches.open(DATA);
      await data.put('content/index.json', r);
      const ids = idx.parts.flatMap(p => p.sections).filter(s => s.ready).map(s => 'content/' + s.id + '.md').concat('content/virivu.json');
      await Promise.all(ids.map(u => fetch(u, { cache: 'no-cache' }).then(x => x.ok && data.put(u, x)).catch(() => {})));
    } catch {}
    await (await caches.open(SHELL)).add(latest('virivu.js')).catch(() => {});   // optional: absent in a public version
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kamalaalayam-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function fresh(req, cacheName) {            // cache first, refresh in the background
  const c = await caches.open(cacheName), hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => null);
  return hit || (await net) || new Response('', { status: 504 });
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    const p = url.pathname;
    if (/\.(mp3|m4a|wav|ogg|opus)$/i.test(p)) return;                       // recordings: network only
    if (/\/audio\/[^/]+\.json$/.test(p)) {                                      // timings: must match the recording, so the newest first
      e.respondWith(fetch(req, { cache: 'no-cache' }).then(async r => { if (r.ok) (await caches.open(DATA)).put(req, r.clone()); return r; })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) || new Response('', { status: 504 })));
      return;
    }
    if (p.includes('/content/') || p.includes('/images/')) { e.respondWith(fresh(req, DATA)); return; }
    e.respondWith((async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(req); }
      catch { return (req.mode === 'navigate' && await caches.match('index.html')) || new Response('', { status: 504 }); }
    })());
    return;
  }
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') e.respondWith(fresh(req, FONTS));
});
