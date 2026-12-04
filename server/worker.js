// Lift Push – kleiner Cloudflare Worker für die Supplement-Erinnerung
//
// Speichert pro Gerät nur: Push-Abo, Zeitzone, Uhrzeit und welche Supplemente heute noch fehlen,
// außerdem (optional) die Schrittzahlen der letzten 90 Tage, die ein iOS-Kurzbefehl schickt.
// Ein Cron-Trigger läuft stündlich; ist es beim Nutzer die eingestellte Stunde (z. B. 20 Uhr)
// und ist nicht alles abgehakt, wird eine Push-Nachricht ohne Inhalt gesendet.
// Der Service Worker der App holt sich dann die offene Liste und zeigt die Benachrichtigung.
//
// Benötigt: KV-Namespace mit Binding „LIFT“, Cron-Trigger „0 * * * *“.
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
async function sendPush(env, sub) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapidHeader(env, sub.endpoint), TTL: '3600', Urgency: 'high', 'Content-Length': '0' } });
  return r.status;
}
/** Datum und Stunde in der Zeitzone des Nutzers */
function localNow(tz, d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
}
async function remove(env, id) { await env.LIFT.delete('sub:' + id); await env.LIFT.delete('status:' + id); }

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), path = url.pathname;
    try {
      if (req.method === 'GET' && path === '/vapid') return json({ key: (await vapidKeys(env)).pub });
      if (req.method === 'GET' && path === '/status') {
        const id = url.searchParams.get('id'); if (!okId(id)) return json({ error: 'id' }, 400);
        const sub = await env.LIFT.get('sub:' + id, 'json'); if (!sub) return json({ error: 'unknown' }, 404);
        const st = await env.LIFT.get('status:' + id, 'json');
        return json({ today: localNow(sub.tz).date, status: st });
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
      if (path === '/test') { const st = await sendPush(env, sub.sub); if (st === 404 || st === 410) await remove(env, body.id); return json({ pushStatus: st }); }
      if (path === '/unsubscribe') { await remove(env, body.id); return json({ ok: true }); }
      return json({ error: 'not found' }, 404);
    } catch (e) { return json({ error: 'server', detail: String(e && e.message || e) }, 500); }
  },

  async scheduled(event, env, ctx) {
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
        const code = await sendPush(env, sub.sub).catch(() => 0);
        if (code === 404 || code === 410) await remove(env, id);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  },
};
