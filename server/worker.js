// Lift Push – kleiner Cloudflare Worker für die Supplement-Erinnerung
//
// Speichert pro Gerät nur: Push-Abo, Zeitzone, Uhrzeit und welche Supplemente heute noch fehlen,
// außerdem (optional) die Schrittzahlen der letzten 90 Tage, die ein iOS-Kurzbefehl schickt.
// Ein Cron-Trigger läuft stündlich; ist es beim Nutzer die eingestellte Stunde (z. B. 20 Uhr)
// und ist nicht alles abgehakt, wird eine Push-Nachricht ohne Inhalt gesendet.
// Der Service Worker der App holt sich dann die offene Liste und zeigt die Benachrichtigung.
//
// Pausenende (ab v2.30): Die App meldet Ende der Satzpause + Übungsname (POST /rest), der Worker schickt
// zum Zeitpunkt einen Push ohne Inhalt; der Service Worker holt den Text über GET /status (Feld „rest“).
//  - präzise: Durable Object „RestTimer“ (Binding „REST“, SQLite-backed, Free-Plan) mit Alarm je Gerät
//  - Rückfall ohne Durable Object: Cron „* * * * *“ prüft jede Minute die fälligen Pausen (KV-Schlüssel rest:index)
//
// Benötigt: KV-Namespace mit Binding „LIFT“, Cron-Trigger „* * * * *“ (früher „0 * * * *“ – beides funktioniert
// für die Supplement-Erinnerung; nur jede Minute erlaubt den Rückfall für Pausen). Optional: Durable Object REST.
// Die VAPID-Schlüssel erzeugt der Worker beim ersten Aufruf selbst und speichert sie in KV –
// der private Schlüssel verlässt Cloudflare nie.

const ORIGIN = 'https://jjaschek.github.io';
const SUBJECT = 'https://jjaschek.github.io/Lifting-App/';
const CORS = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
const okId = id => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);

async function vapidKeys(env) {
  let k = await env.LIFT.get('vapid', 'json');
  if (!k) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    await env.LIFT.put('vapid', JSON.stringify(k));
  }
  return k;
}
async function vapidHeader(env, endpoint) {
  const k = await vapidKeys(env);
  const key = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return `vapid t=${unsigned}.${b64u(sig)}, k=${k.pub}`;
}
/** Push ohne Inhalt senden. Gibt den HTTP-Status zurück (404/410 = Abo ungültig). */
async function sendPush(env, sub, ttl = 3600) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapidHeader(env, sub.endpoint), TTL: String(ttl), Urgency: 'high', 'Content-Length': '0' } });
  return r.status;
}
/** Datum und Stunde in der Zeitzone des Nutzers */
function localNow(tz, d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
}
async function remove(env, id) { await env.LIFT.delete('sub:' + id); await env.LIFT.delete('status:' + id); await env.LIFT.delete('last:' + id); await restCancel(env, id, 9e15).catch(() => {}); }
/** Art des zuletzt gesendeten Pushs vermerken (VOR dem Senden, damit /status sie schon kennt, wenn der
 *  Service Worker sofort nachfragt): 'rest' = Pausenende, 'supp' = Supplement-Erinnerung, 'test' = Test */
const markPush = (env, id, kind) => env.LIFT.put('last:' + id, JSON.stringify({ kind, t: Date.now() }), { expirationTtl: 3600 }).catch(() => {});
const PUSH_KIND_MAX = 130000;   // Pausen-Push hat TTL 120 s – älter kann der gerade eingetroffene Push keiner davon sein

// ---- Pausenende ----
const REST_IDX = 'rest:index', REST_SHOW = 180000, REST_KEEP = 600000;
// Rückfall ohne Durable Object: Storno-Marker „restx:<id>“ = Zeitstempel der Stornierung. Er hat Vorrang vor dem
// Index (KV ist nur „irgendwann konsistent“, ein gleichzeitig laufender Cron kann einen alten Index lesen/zurückschreiben).
const restx = async (env, id) => +(await env.LIFT.get('restx:' + id)) || 0;
const restStub = (env, id) => env.REST.get(env.REST.idFromName(id));
const doCall = async (env, id, path, body) => (await restStub(env, id).fetch('https://rest' + path, body ? { method: 'POST', body: JSON.stringify(body) } : {})).json();
async function restSet(env, r) {
  if (env.REST) return doCall(env, r.id, '/set', r);
  const idx = (await env.LIFT.get(REST_IDX, 'json')) || {}, cur = idx[r.id];
  if (cur && cur.t > r.t) return { ok: true, stale: true };   // ältere Meldung kam später an
  if ((await restx(env, r.id)) >= r.t) return { ok: true, stale: true };   // nach dieser Meldung schon storniert
  idx[r.id] = { at: r.at, ex: r.ex, t: r.t };
  await env.LIFT.put(REST_IDX, JSON.stringify(idx));
  return { ok: true };
}
async function restCancel(env, id, t) {
  if (env.REST) return doCall(env, id, '/cancel', { t });
  if (t > (await restx(env, id))) await env.LIFT.put('restx:' + id, String(t), { expirationTtl: 7200 });
  const idx = (await env.LIFT.get(REST_IDX, 'json')) || {}, cur = idx[id];
  if (!cur || cur.t > t) return { ok: true };
  delete idx[id]; await env.LIFT.put(REST_IDX, JSON.stringify(idx));
  return { ok: true };
}
async function restGet(env, id) {
  if (env.REST) return (await doCall(env, id, '/get')).rest || null;
  const r = ((await env.LIFT.get(REST_IDX, 'json')) || {})[id] || null;
  return r && (await restx(env, id)) >= r.t ? null : r;
}
/** Für den Service Worker: gerade gesendete bzw. gerade fällige Pause (sonst null) */
function restShow(r, now = Date.now()) {
  if (!r) return null;
  const due = (r.sent && now - r.sent < REST_SHOW) || (r.at <= now + 2000 && now - r.at < REST_SHOW);
  return due ? { ex: r.ex || '', at: r.at, ...(r.sent ? { sent: r.sent } : {}) } : null;
}
/** Einen Pausen-Push an ein Gerät senden; ungültige Abos entfernen */
async function restPush(env, id) {
  const sub = await env.LIFT.get('sub:' + id, 'json'); if (!sub) return 0;
  await markPush(env, id, 'rest');
  const code = await sendPush(env, sub.sub, 120).catch(() => 0);
  if (code === 404 || code === 410) { await env.LIFT.delete('sub:' + id); await env.LIFT.delete('status:' + id); }
  return code;
}
/** Rückfall per Cron: fällige Pausen aus rest:index senden, Altes aufräumen */
async function restCron(env, now) {
  const idx = await env.LIFT.get(REST_IDX, 'json'); if (!idx) return;
  let changed = false;
  for (const [id, r] of Object.entries(idx)) {
    if (r.sent ? now - r.sent > REST_KEEP : now - r.at > 3600000) { delete idx[id]; changed = true; continue; }
    if (!r.sent && r.at <= now) {
      if ((await restx(env, id)) >= r.t) { delete idx[id]; changed = true; continue; }   // inzwischen storniert → nicht senden
      await restPush(env, id); r.sent = now; changed = true;
    }
  }
  if (changed) await env.LIFT.put(REST_IDX, JSON.stringify(idx));
}

/** Durable Object: ein Exemplar je Gerät, weckt sich per Alarm genau zum Pausenende */
export class RestTimer {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(req) {
    const st = this.state.storage, path = new URL(req.url).pathname;
    const b = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const cur = await st.get('rest');
    if (path === '/set') {
      if (cur && cur.t > b.t) return json({ ok: true, stale: true });
      await st.put('rest', { id: b.id, at: b.at, ex: b.ex, t: b.t });
      await st.setAlarm(b.at);
      return json({ ok: true });
    }
    if (path === '/cancel') {
      if (cur && !(cur.t > b.t)) { await st.delete('rest'); await st.deleteAlarm(); }
      return json({ ok: true });
    }
    if (path === '/get') return json({ rest: cur || null });
    return json({ error: 'not found' }, 404);
  }
  async alarm() {
    const st = this.state.storage, r = await st.get('rest');
    if (!r) return;
    if (r.sent) { await st.delete('rest'); return; }                       // Aufräumen nach dem Senden
    if (r.at > Date.now() + 1000) { await st.setAlarm(r.at); return; }
    await restPush(this.env, r.id);
    r.sent = Date.now(); await st.put('rest', r);
    await st.setAlarm(Date.now() + REST_KEEP);
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), path = url.pathname;
    try {
      if (req.method === 'GET' && path === '/vapid') return json({ key: (await vapidKeys(env)).pub });
      // Welche Zusatzfunktionen dieser Server kann (Pausen-Push: Durable Object oder Minuten-Cron läuft)
      if (req.method === 'GET' && path === '/features') {
        const cron = +(await env.LIFT.get('cron:minute')) || 0;
        return json({ rest: !!env.REST || Date.now() - cron < 2 * 3600000, precise: !!env.REST });
      }
      if (req.method === 'GET' && path === '/status') {
        const id = url.searchParams.get('id'); if (!okId(id)) return json({ error: 'id' }, 400);
        const sub = await env.LIFT.get('sub:' + id, 'json'); if (!sub) return json({ error: 'unknown' }, 404);
        const st = await env.LIFT.get('status:' + id, 'json');
        const rest = restShow(await restGet(env, id).catch(() => null));
        // Art des gerade eingetroffenen Pushs: der Service Worker zeigt „Pause vorbei“ nur bei push === 'rest'
        const last = await env.LIFT.get('last:' + id, 'json'), now = Date.now();
        const push = last && now - last.t <= PUSH_KIND_MAX ? last.kind : null;
        return json({ today: localNow(sub.tz).date, status: st, now, push, ...(rest ? { rest } : {}) });
      }
      // Schritte aus einem iOS-Kurzbefehl (läuft im Hintergrund) – die App holt sie beim Öffnen ab
      if (req.method === 'GET' && (path === '/steps/put' || path === '/steps')) {
        const key = url.searchParams.get('key'); if (!okId(key)) return json({ error: 'key' }, 400);
        const days = (await env.LIFT.get('steps:' + key, 'json')) || {};
        if (path === '/steps') return json({ days });
        let raw = String(url.searchParams.get('n') || '').replace(/\s/g, '');
        if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) raw = raw.replace(/[.,]/g, '');   // Tausenderpunkt: „8.432“
        const n = Math.round(Number(raw.replace(',', '.')));
        if (!raw || !(n >= 0 && n < 200000)) return new Response('Fehler: Schrittzahl fehlt', { status: 400 });
        let d = url.searchParams.get('d') || '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) d = localNow('Europe/Berlin').date;
        days[d] = n;
        const keep = Object.keys(days).sort().slice(-90), out = {}; for (const k of keep) out[k] = days[k];
        await env.LIFT.put('steps:' + key, JSON.stringify(out));
        return new Response(`OK – ${n} Schritte für ${d} gespeichert`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      if (req.method !== 'POST') return json({ error: 'not found' }, 404);
      const body = await req.json().catch(() => ({}));
      if (path === '/subscribe') {
        const s = body.sub;
        if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint)) return json({ error: 'sub' }, 400);
        const id = okId(body.id) ? body.id : crypto.randomUUID();
        const tz = typeof body.tz === 'string' && body.tz.length < 64 ? body.tz : 'Europe/Berlin';
        try { localNow(tz); } catch (e) { return json({ error: 'tz' }, 400); }
        const hour = Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23 ? body.hour : 20;
        await env.LIFT.put('sub:' + id, JSON.stringify({ sub: { endpoint: s.endpoint, keys: s.keys || {} }, tz, hour, created: Date.now() }));
        return json({ id });
      }
      if (!okId(body.id)) return json({ error: 'id' }, 400);
      const sub = await env.LIFT.get('sub:' + body.id, 'json');
      if (!sub) return json({ error: 'unknown' }, 404);
      if (path === '/status') {
        const missing = Array.isArray(body.missing) ? body.missing.filter(x => typeof x === 'string').slice(0, 10).map(x => x.slice(0, 30)) : [];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date || '')) return json({ error: 'date' }, 400);
        await env.LIFT.put('status:' + body.id, JSON.stringify({ date: body.date, missing }));
        return json({ ok: true });
      }
      if (path === '/settings') {
        if (Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23) sub.hour = body.hour;
        await env.LIFT.put('sub:' + body.id, JSON.stringify(sub));
        return json({ ok: true, hour: sub.hour });
      }
      if (path === '/rest') {
        const at = Number(body.at), now = Date.now();
        if (!Number.isFinite(at) || at < now - 5000 || at > now + 3600000) return json({ error: 'at' }, 400);
        const ex = typeof body.ex === 'string' ? body.ex.slice(0, 60) : '';
        return json(await restSet(env, { id: body.id, at: Math.round(at), ex, t: Number(body.t) || now }));
      }
      if (path === '/rest/cancel') return json(await restCancel(env, body.id, Number(body.t) || Date.now()));
      if (path === '/test') { await markPush(env, body.id, 'test'); const st = await sendPush(env, sub.sub); if (st === 404 || st === 410) await remove(env, body.id); return json({ pushStatus: st }); }
      if (path === '/unsubscribe') { await remove(env, body.id); return json({ ok: true }); }
      return json({ error: 'not found' }, 404);
    } catch (e) { return json({ error: 'server', detail: String(e && e.message || e) }, 500); }
  },

  async scheduled(event, env, ctx) {
    const now = event.scheduledTime || Date.now(), everyMin = event.cron === '* * * * *';
    // Minuten-Cron aktiv? Höchstens stündlich in KV vermerken (für GET /features, schont das KV-Schreiblimit)
    if (everyMin) { const last = +(await env.LIFT.get('cron:minute')) || 0; if (now - last > 3600000) await env.LIFT.put('cron:minute', String(now)); }
    if (!env.REST) await restCron(env, now);
    // Supplement-Erinnerung nur zur vollen Stunde
    if (new Date(now).getUTCMinutes() !== 0) return;
    let cursor;
    do {
      const page = await env.LIFT.list({ prefix: 'sub:', cursor });
      for (const k of page.keys) {
        const id = k.name.slice(4), sub = await env.LIFT.get(k.name, 'json'); if (!sub) continue;
        const now = localNow(sub.tz, new Date(event.scheduledTime));
        if (now.hour !== sub.hour) continue;
        const st = await env.LIFT.get('status:' + id, 'json');
        const open = !st || st.date !== now.date || st.missing.length > 0;
        if (!open) continue;
        await markPush(env, id, 'supp');
        const code = await sendPush(env, sub.sub).catch(() => 0);
        if (code === 404 || code === 410) await remove(env, id);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  },
};
