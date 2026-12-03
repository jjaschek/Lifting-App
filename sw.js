// Service Worker: macht die App offline-fähig. Bei Updates die Versionsnummer erhöhen.
const CACHE = 'lift-v2.10.1';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/util.js', './js/store.js', './js/ui.js', './js/charts.js', './js/exsheets.js', './js/off.js', './js/websearch.js', './js/anim.js', './js/media.js', './js/energy.js', './js/views/cardio.js', './vendor/zxing-browser.min.js',
  './js/views/train.js', './js/views/plan.js', './js/views/food.js', './js/views/stats.js', './js/views/more.js',
  './icon-180.png', './icon-192.png', './icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Nur eigene Dateien cachen (Lebensmittel-Datenbank immer frisch aus dem Netz).
// Netzwerk zuerst, damit Updates ankommen; ohne Internet aus dem Cache.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('version.json')) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {   // immer kurz beim Server nachfragen, ob es eine neue Version gibt
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
