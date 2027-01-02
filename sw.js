// Service Worker: macht die App offline-fähig. Bei Updates die Versionsnummer erhöhen.
const PUSH_URL = 'https://lift-push.r7dyn4m2cy.workers.dev';   // Lift-Push-Server (Cloudflare Worker)
const CACHE = 'lift-v2.72';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/util.js', './js/store.js', './js/ui.js', './js/charts.js', './js/exsheets.js', './js/off.js', './js/foods.js', './js/watch.js', './js/foodtypes.js', './js/supps.js', './js/label.js', './data/bls.json', './js/websearch.js', './js/anim.js', './js/cardiofigs.js', './js/exfigs.js', './js/media.js', './js/energy.js', './js/views/cardio.js', './js/push.js', './js/game.js', './js/fx.js', './js/muscles.js', './js/insights.js', './js/theme.js', './js/views/insightsui.js', './js/views/review.js', './js/views/gameui.js', './js/views/wedit.js', './js/views/ready.js', './js/views/photos.js', './js/views/plangen.js', './js/plates.js', './js/social.js', './js/views/friends.js', './vendor/zxing-browser.min.js',
  './js/views/train.js', './js/views/plan.js', './js/views/food.js', './js/views/stats.js', './js/views/more.js',
  './icon-180.png', './icon-192.png', './icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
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

// ---- Push ohne Inhalt: Pausenende, Nachricht eines Freundes oder Supplement-Erinnerung ----
// Reihenfolge: Pause (Art 'rest') zuerst, dann eine noch nicht gezeigte Nachricht (eigener Schlüssel, 1 h gültig), sonst Supplemente.
// Der Server liefert über /status, worum es geht: push = Art des zuletzt gesendeten Pushs ('rest' | 'supp' | 'test'),
// rest = Details der Satzpause. „Pause vorbei“ nur bei einem echten Pausen-Push.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let body = 'Hast du heute deine Supplemente genommen?';
    try {
      const r = await (await caches.open('lift-meta')).match('push-id');
      const id = r && await r.text();
      if (id && PUSH_URL) {
        const meta = await caches.open('lift-meta'), sr = await meta.match('msg-seen'), seen = sr ? +(await sr.text()) || 0 : 0;
        const j = await (await fetch(PUSH_URL + '/status?id=' + encodeURIComponent(id) + '&seen=' + seen, { cache: 'no-store' })).json();
        // Treffen Pausen- und Nachrichten-Push fast gleichzeitig ein, zeigt der erste die neuere Meldung und der zweite
        // (Nachricht dann schon gesehen) die andere – so geht keine verloren
        const msgNewer = j.msg && j.msg.from && !(j.rest && j.rest.sent && j.msg.t <= j.rest.sent);
        if (isRestPush(j) && !msgNewer) {
          return self.registration.showNotification('Pause vorbei – nächster Satz', { body: j.rest && j.rest.ex ? String(j.rest.ex) : 'Weiter geht’s!', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'rest', renotify: true, vibrate: [200, 100, 200], data: { url: './?tab=train' } });
        }
        if (j.msg && j.msg.from && j.push !== 'supp' && j.push !== 'test') {   // neue Nachricht eines Freundes (auch verspätet zugestellt)
          const m = j.msg, fid = /^[0-9a-f]{12}$/.test(m.fid || '') ? m.fid : '';
          await meta.put('msg-seen', new Response(String(+m.t || Date.now())));
          return self.registration.showNotification('Nachricht von ' + String(m.from).slice(0, 30), { body: String(m.x || '').slice(0, 140) || 'Neue Nachricht', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'msg-' + fid, renotify: true, data: { url: './?chat=' + fid } });
        }
        // Supplement-Erinnerung ausgeschaltet → nie einen Supplement-Text zeigen
        if (j.hour === -1 && j.push !== 'test') return self.registration.showNotification('Lift', { body: 'Neues in Lift – tippe zum Öffnen', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'lift', data: { url: './?tab=more' } });
        const st = j.status;
        if (st && st.date === j.today && st.missing.length) body = 'Noch nicht abgehakt: ' + st.missing.join(', ');
        else if (!st || st.date !== j.today) body = 'Heute noch keine Supplemente abgehakt.';
        else body = 'Alle Supplemente sind abgehakt 👍';
      }
    } catch (err) {}
    await self.registration.showNotification('Lift · Supplemente', { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'supp', renotify: true, data: { url: './?tab=food' } });
  })());
});
/** Ist der gerade eingetroffene Push ein Pausen-Push? Neuer Server: Feld push. Ohne push, aber mit Sendezeit:
 *  höchstens 20 s alt (Serveruhr). Älterer Server ohne beides: wie bisher anhand von rest. */
function isRestPush(j) {
  const r = j && j.rest;
  // KV kann zwischen Standorten kurz veraltet sein → zusätzlich die Sendezeit der Pause prüfen (Durable Object ist konsistent)
  if (j && 'push' in j) return j.push === 'rest' || !!(r && r.sent && (+j.now || Date.now()) - r.sent <= 20000);
  if (!r) return false;
  if (r.sent) return (+j.now || Date.now()) - r.sent <= 20000;
  return true;
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = new URL((e.notification.data && e.notification.data.url) || './?tab=food', self.registration.scope).href;
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { try { await c.navigate(url); } catch (x) {} return c.focus(); }
    return clients.openWindow(url);
  })());
});
