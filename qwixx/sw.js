// Qwixx-Block: eigener Service Worker nur für den Ordner /qwixx/.
// Löscht ausschließlich eigene Caches (qwixx-*), damit die Fitness-App im selben Repo unberührt bleibt.
const CACHE = 'qwixx-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('qwixx-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Netzwerk zuerst (Updates kommen an), offline aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
