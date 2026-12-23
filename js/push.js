// Supplement-Erinnerung per Push-Benachrichtigung
// Die App meldet dem Lift-Push-Server nur, welche Supplemente heute noch offen sind.
import { S, suppList, suppOn } from './store.js';
import { dk } from './util.js';

export const PUSH_URL = 'https://lift-push.r7dyn4m2cy.workers.dev';   // Lift-Push-Server (Cloudflare Worker)
const ID_KEY = 'lift.pushId', HOUR_KEY = 'lift.pushHour';

export const pushId = () => { try { return localStorage.getItem(ID_KEY) || ''; } catch (e) { return ''; } };
export const pushHour = () => { try { const v = localStorage.getItem(HOUR_KEY); return v == null ? 20 : +v; } catch (e) { return 20; } };   // -1 = Supplement-Erinnerung aus
export const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
export const pushSupported = () => !!PUSH_URL && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const b64ToBytes = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function api(path, body) {
  const r = await fetch(PUSH_URL + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j;
}
/** Die ID auch für den Service Worker ablegen (der hat keinen Zugriff auf localStorage) */
async function shareWithSW(id) {
  try { const c = await caches.open('lift-meta'); id ? await c.put('push-id', new Response(id)) : await c.delete('push-id'); } catch (e) {}
}

/** Erinnerung einschalten – muss durch einen Tipp ausgelöst werden (iOS-Vorgabe) */
export async function enablePush(hour = pushHour()) {
  if (!pushSupported()) throw Object.assign(new Error('unsupported'), { code: 'unsupported' });
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw Object.assign(new Error('denied'), { code: 'denied' });
  const reg = await navigator.serviceWorker.ready;
  const { key } = await api('/vapid');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  const { id } = await api('/subscribe', { id: pushId() || undefined, sub: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin', hour });
  localStorage.setItem(ID_KEY, id); localStorage.setItem(HOUR_KEY, String(hour));
  await shareWithSW(id);
  await syncSupps(true);
  return id;
}
export async function disablePush() {
  const id = pushId();
  try { if (id) await api('/unsubscribe', { id }); } catch (e) {}
  try { const reg = await navigator.serviceWorker.ready; const s = await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) {}
  localStorage.removeItem(ID_KEY); await shareWithSW('');
}
export async function setPushHour(hour) {
  localStorage.setItem(HOUR_KEY, String(hour));
  if (pushId()) await api('/settings', { id: pushId(), hour: suppList(dk()).length ? hour : -1 });
}
export const testPush = () => api('/test', { id: pushId() });

/** Heutigen Haken-Status an den Server melden (nur Namen der offenen Supplemente) */
const PAUSE_KEY = 'lift.suppPause';
let last = '', timer;
export function syncSupps(force = false) {
  if (!PUSH_URL || !pushId()) return Promise.resolve();
  const key = dk(), on = suppOn(key), list = suppList(key), missing = list.filter(x => !on[x.id]).map(x => x.label);
  const sig = key + '|' + missing.join(','), pause = pushId() + (list.length ? '' : '|aus');
  if (!force && sig === last) return Promise.resolve();
  clearTimeout(timer);
  return new Promise(res => {
    timer = setTimeout(async () => {
      try {
        // Nichts ausgewählt → Erinnerung beim Server anhalten, sonst käme sie an Tagen ohne Öffnen trotzdem
        if ((localStorage.getItem(PAUSE_KEY) || pushId()) !== pause) { await api('/settings', { id: pushId(), hour: list.length ? pushHour() : -1 }); localStorage.setItem(PAUSE_KEY, pause); }
        await api('/status', { id: pushId(), date: key, missing }); last = sig;
      }
      catch (e) { if (e.status === 404) { localStorage.removeItem(ID_KEY); await shareWithSW(''); } }
      res();
    }, force ? 0 : 600);
  });
}

// ---- Pausenende als Push (Sperrbildschirm) ----
// Die App meldet nur Zeitpunkt + Übungsname der nächsten Übung; der Server schickt dann einen Push ohne Inhalt.
const REST_KEY = 'lift.restPush', FEAT_KEY = 'lift.pushFeat';
export const restPushOn = () => { try { return localStorage.getItem(REST_KEY) === '1'; } catch (e) { return false; } };
export const setRestPush = on => { try { on ? localStorage.setItem(REST_KEY, '1') : localStorage.removeItem(REST_KEY); } catch (e) {} };
/** Zuletzt bekannte Server-Funktionen (aus GET /features) */
export const pushFeatures = () => { try { return JSON.parse(localStorage.getItem(FEAT_KEY)) || {}; } catch (e) { return {}; } };
/** Funktionen beim Server abfragen; ältere Server ohne /features → keine Pausen-Pushes */
export async function loadFeatures() {
  if (!PUSH_URL) return {};
  let f = {};
  try { f = await api('/features'); } catch (e) { if (e.status !== 404) return pushFeatures(); }
  const o = { rest: !!f.rest, precise: !!f.precise, at: Date.now() };
  try { localStorage.setItem(FEAT_KEY, JSON.stringify(o)); } catch (e) {}
  return o;
}
const restReady = () => !!(PUSH_URL && pushId() && restPushOn() && pushFeatures().rest);
function restPost(path, body) {
  // keepalive: Anfrage wird auch zugestellt, wenn die App gleich danach in den Hintergrund geht
  return fetch(PUSH_URL + path, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pushId(), t: Date.now(), ...body }) })
    .then(r => { if (r.status === 404) return r.json().then(j => { if (j.error === 'unknown') { localStorage.removeItem(ID_KEY); shareWithSW(''); } }).catch(() => {}); }).catch(() => {});
}
/** Pausenende melden (ersetzt eine bereits gemeldete Pause) */
export function scheduleRestPush(endMs, ex = '') {
  if (!restReady() || !(endMs > Date.now())) return Promise.resolve();
  return restPost('/rest', { at: Math.round(endMs), ex: String(ex).slice(0, 60) });
}
/** Gemeldete Pause stornieren (Abbruch, Training beendet) */
export function cancelRestPush() {
  if (!restReady()) return Promise.resolve();
  return restPost('/rest/cancel', {});
}
