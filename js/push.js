// Supplement-Erinnerung per Push-Benachrichtigung
// Die App meldet dem Lift-Push-Server nur, welche Supplemente heute noch offen sind.
import { S, SUPPS, suppOn } from './store.js';
import { dk } from './util.js';

export const PUSH_URL = 'https://lift-push.r7dyn4m2cy.workers.dev';   // Lift-Push-Server (Cloudflare Worker)
const ID_KEY = 'lift.pushId', HOUR_KEY = 'lift.pushHour';

export const pushId = () => { try { return localStorage.getItem(ID_KEY) || ''; } catch (e) { return ''; } };
export const pushHour = () => { try { return +(localStorage.getItem(HOUR_KEY) || 20); } catch (e) { return 20; } };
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
  if (pushId()) await api('/settings', { id: pushId(), hour });
}
export const testPush = () => api('/test', { id: pushId() });

/** Heutigen Haken-Status an den Server melden (nur Namen der offenen Supplemente) */
let last = '', timer;
export function syncSupps(force = false) {
  if (!PUSH_URL || !pushId()) return Promise.resolve();
  const key = dk(), on = suppOn(key), missing = SUPPS.filter(x => !on[x.id]).map(x => x.label);
  const sig = key + '|' + missing.join(',');
  if (!force && sig === last) return Promise.resolve();
  clearTimeout(timer);
  return new Promise(res => {
    timer = setTimeout(async () => {
      try { await api('/status', { id: pushId(), date: key, missing }); last = sig; }
      catch (e) { if (e.status === 404) { localStorage.removeItem(ID_KEY); await shareWithSW(''); } }
      res();
    }, force ? 0 : 600);
  });
}
