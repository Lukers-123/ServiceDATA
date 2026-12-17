/* ServiceDATA Mobil – Service Worker (Offline-Betrieb). Bei jeder neuen Version VERSION ändern. */
const VERSION = '4.9';
const CACHE = 'sdm-' + VERSION;
const OCR_CACHE = 'sdocr-paddle1';
const TILE_CACHE = 'sdkarte-tiles'; // Kartenkacheln (OpenStreetMap), überleben Versions-Updates
const TILE_MAX = 4000;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'zxing.min.js', 'msal-browser.min.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png', 'icons/sun-96.png', 'icons/sun-rays.png', 'icons/sun-face.png', 'icons/sun-face-wink.png', 'karte/leaflet.js', 'karte/leaflet.css', 'karte/europa.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('sdm-') && k !== CACHE) || (k.startsWith('sdocr-') && k !== OCR_CACHE) || (k.startsWith('sdkarte-') && k !== TILE_CACHE)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
let trimN = 0;
function trimTiles(c) { if (++trimN % 50) return; c.keys().then(ks => { const n = ks.length - TILE_MAX; for (let i = 0; i < n; i++) c.delete(ks[i]); }); }
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  // Kartenkacheln: zuerst aus dem Cache (offline), sonst Netz und merken
  if (new URL(r.url).hostname === 'tile.openstreetmap.org') { e.respondWith(caches.open(TILE_CACHE).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { c.put(r, res.clone()).then(() => trimTiles(c)); } return res; }).catch(() => new Response('', { status: 504 }))))); return; }
  if (new URL(r.url).origin !== location.origin) return;
  // config.json: zuerst Netz (damit Änderungen ankommen), sonst Cache
  if (new URL(r.url).pathname.endsWith('/config.json')) { e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(h => h || new Response('{}', { headers: { 'Content-Type': 'application/json' } })))); return; }
  // Texterkennung (groß, ändert sich selten): eigener Cache, der Versions-Updates überlebt
  if (new URL(r.url).pathname.includes('/ocr/')) { e.respondWith(caches.open(OCR_CACHE).then(c => c.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; })))); return; }
  // Offline zuerst: aus dem Cache, sonst Netz (und merken)
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => r.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
