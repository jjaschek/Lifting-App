// Lokaler Mock-Test für server/worker.js (ohne Cloudflare): KV, Durable Object mit Alarm, Cron, Push-Versand.
// Aufruf: node tests/worker_mock.mjs  → letzte Zeile „WORKER OK“ bei Erfolg
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });
// worker.js ist ein ES-Modul ohne package.json → als .mjs kopieren
const file = join(OUT, '_worker_test.mjs');
writeFileSync(file, readFileSync(join(HERE, '..', 'server', 'worker.js'), 'utf8'));
const mod = await import(pathToFileURL(file).href), W = mod.default, RestTimer = mod.RestTimer;
assert.equal(typeof RestTimer, 'function', 'RestTimer muss exportiert sein');

// ---- Uhr steuerbar ----
const realNow = Date.now; let off = 0; Date.now = () => realNow() + off;
// ---- Push-Dienst (fetch) abfangen ----
const pushes = []; let pushStatus = 201;
globalThis.fetch = async (url, opts = {}) => { pushes.push({ url: String(url), headers: opts.headers || {} }); return new Response(null, { status: pushStatus }); };
// ---- KV ----
function kv() {
  const m = new Map(); let writes = 0;
  return {
    m, get writes() { return writes; },
    async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
    async put(k, v, opt) { writes++; m.set(k, String(v)); }, async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
  };
}
// ---- Durable-Object-Namespace mit Alarm ----
function doNs(envRef) {
  const inst = new Map();
  const ns = {
    inst,
    idFromName: n => 'do:' + n,
    get(id) {
      if (!inst.has(id)) {
        const data = new Map(), state = { alarm: null, storage: {
          async get(k) { return data.has(k) ? structuredClone(data.get(k)) : undefined; },
          async put(k, v) { data.set(k, structuredClone(v)); }, async delete(k) { data.delete(k); },
          async setAlarm(t) { state.alarm = +t; }, async deleteAlarm() { state.alarm = null; }, async getAlarm() { return state.alarm; },
        } };
        inst.set(id, { state, obj: new RestTimer(state, envRef.env) });
      }
      const o = inst.get(id);
      return { fetch: (u, init) => o.obj.fetch(new Request(u, init)) };
    },
  };
  return ns;
}
/** Fällige Alarme auslösen (wie Cloudflare) */
async function runAlarms(ns) { for (const { state, obj } of ns.inst.values()) if (state.alarm != null && state.alarm <= Date.now()) { state.alarm = null; await obj.alarm(); } }

const call = async (env, method, path, body) => {
  const r = await W.fetch(new Request('https://w.example' + path, body ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method }), env);
  return { status: r.status, j: await r.json().catch(() => null) };
};
const subBody = n => ({ sub: { endpoint: 'https://push.example/' + n, keys: { p256dh: 'x', auth: 'y' } }, tz: 'Europe/Berlin', hour: 20 });
const cron = (env, t, expr = '* * * * *') => W.scheduled({ scheduledTime: t, cron: expr }, env, {});

// ================= 1) Rückfall: nur KV + Minuten-Cron =================
{
  const env = { LIFT: kv() };
  let f = await call(env, 'GET', '/features');
  assert.deepEqual(f.j, { rest: false, precise: false, social: true }, 'ohne DO und ohne Cron keine Pausen-Pushes');
  await cron(env, Date.now());
  f = await call(env, 'GET', '/features');
  assert.deepEqual(f.j, { rest: true, precise: false, social: true }, 'Minuten-Cron schaltet Funktion frei');
  const w0 = env.LIFT.writes; for (let i = 1; i <= 5; i++) await cron(env, Date.now() + i * 60000);
  assert.equal(env.LIFT.writes, w0, 'Cron schreibt cron:minute höchstens stündlich');

  const { j: { id } } = await call(env, 'POST', '/subscribe', subBody('a'));
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.equal((await call(env, 'POST', '/rest', { id, at: Date.now() + 99 * 3600000, ex: 'x' })).status, 400, 'unplausibler Zeitpunkt');
  assert.equal((await call(env, 'POST', '/rest', { id: '00000000-0000-0000-0000-000000000000', at: Date.now() + 1000 })).status, 404, 'unbekanntes Gerät');

  const at = Date.now() + 90000;
  assert.equal((await call(env, 'POST', '/rest', { id, at, ex: 'Bankdrücken · Satz 2', t: 2 })).status, 200);
  // ältere Meldung (t=1) kommt später an → wird ignoriert
  await call(env, 'POST', '/rest', { id, at: at - 60000, ex: 'alt', t: 1 });
  assert.equal(JSON.parse(env.LIFT.m.get('rest:index'))[id].ex, 'Bankdrücken · Satz 2');
  let st = await call(env, 'GET', '/status?id=' + id);
  assert.equal(st.j.rest, undefined, 'vor dem Ende kein rest im Status');
  pushes.length = 0;
  await cron(env, at - 30000); assert.equal(pushes.length, 0, 'zu früh: kein Push');
  off = 95000; await cron(env, Date.now());
  assert.equal(pushes.length, 1, 'fällige Pause → genau ein Push');
  assert.equal(pushes[0].headers.TTL, '120'); assert.match(pushes[0].headers.Authorization, /^vapid t=.+, k=.+/);
  st = await call(env, 'GET', '/status?id=' + id);
  assert.equal(st.j.rest.ex, 'Bankdrücken · Satz 2', 'Service Worker bekommt den Übungsnamen');
  assert.equal(st.j.push, 'rest', 'Art des Pushs: Pause'); assert.ok(st.j.rest.sent > 0 && st.j.now - st.j.rest.sent < 20000, 'Sendezeit im Status');
  await cron(env, Date.now() + 60000); assert.equal(pushes.length, 1, 'kein doppelter Push');
  off += 4 * 60000; st = await call(env, 'GET', '/status?id=' + id); assert.equal(st.j.rest, undefined, 'nach 3 min wieder Supplement-Text');
  assert.equal(st.j.push, null, 'alter Pausen-Push zählt nicht mehr');
  off += 20 * 60000; await cron(env, Date.now()); assert.equal(JSON.parse(env.LIFT.m.get('rest:index'))[id], undefined, 'aufgeräumt');

  // Stornieren
  await call(env, 'POST', '/rest', { id, at: Date.now() + 60000, ex: 'Kniebeuge', t: Date.now() });
  await call(env, 'POST', '/rest/cancel', { id, t: Date.now() + 1 });
  off += 120000; pushes.length = 0; await cron(env, Date.now());
  assert.equal(pushes.length, 0, 'stornierte Pause wird nicht gesendet');
  // Wettlauf: Storno kommt an, aber der Cron liest noch den alten Index (KV nur „irgendwann konsistent“) → Storno-Marker hat Vorrang
  const tR = Date.now();
  await call(env, 'POST', '/rest', { id, at: Date.now() + 30000, ex: 'Dips', t: tR });
  const oldIdx = env.LIFT.m.get('rest:index');
  await call(env, 'POST', '/rest/cancel', { id, t: tR + 5 });
  env.LIFT.m.set('rest:index', oldIdx);   // veralteter Stand
  assert.equal((await call(env, 'GET', '/status?id=' + id)).j.rest, undefined);
  off += 60000; pushes.length = 0; await cron(env, Date.now());
  assert.equal(pushes.length, 0, 'Storno-Marker verhindert den Push trotz veraltetem Index');
  assert.equal(JSON.parse(env.LIFT.m.get('rest:index'))[id], undefined, 'stornierte Pause aus dem Index entfernt');
  // verspätet eintreffende ältere Meldung nach dem Storno wird ignoriert, neue Pause danach funktioniert
  await call(env, 'POST', '/rest', { id, at: Date.now() + 1000, ex: 'alt', t: tR + 1 });
  assert.equal(JSON.parse(env.LIFT.m.get('rest:index'))[id], undefined, 'Meldung älter als Storno ignoriert');
  await call(env, 'POST', '/rest', { id, at: Date.now() + 1000, ex: 'Neu', t: tR + 10 });
  off += 61000; pushes.length = 0; await cron(env, Date.now()); assert.equal(pushes.length, 1, 'neue Pause nach Storno wird gesendet');
  // Abo ungültig (410) → Gerät entfernt
  await call(env, 'POST', '/rest', { id, at: Date.now() + 1000, ex: 'Rudern', t: Date.now() });
  off += 61000; pushStatus = 410; await cron(env, Date.now()); pushStatus = 201;
  assert.equal(env.LIFT.m.has('sub:' + id), false, '410 entfernt das Abo');
  console.log('Rückfall (Cron): ok');
}

// ================= 2) Supplement-Erinnerung nur zur vollen Stunde =================
{
  const env = { LIFT: kv() };
  const { j: { id } } = await call(env, 'POST', '/subscribe', subBody('s'));
  // 20:00 Berlin im Winter = 19:00 UTC
  const t20 = Date.UTC(2026, 11, 7, 19, 0, 0);
  pushes.length = 0;
  await cron(env, t20 + 5 * 60000); assert.equal(pushes.length, 0, 'Minute 5: keine Supplement-Erinnerung');
  await cron(env, t20); assert.equal(pushes.length, 1, '20:00: Supplement-Erinnerung');
  assert.equal((await call(env, 'GET', '/status?id=' + id)).j.push, 'supp', 'Art des Pushs: Supplemente');
  await cron(env, t20, '0 * * * *'); assert.equal(pushes.length, 2, 'alter Stunden-Cron funktioniert weiter');
  await call(env, 'POST', '/status', { id, date: '2026-12-07', missing: [] });
  await cron(env, t20); assert.equal(pushes.length, 2, 'alles abgehakt → kein Push');
  console.log('Supplemente: ok');
}

// ================= 3) Präzise: Durable Object mit Alarm =================
{
  const ref = {}, env = { LIFT: kv() }; ref.env = env; env.REST = doNs(ref);
  assert.deepEqual((await call(env, 'GET', '/features')).j, { rest: true, precise: true, social: true });
  const { j: { id } } = await call(env, 'POST', '/subscribe', subBody('d'));
  const at = Date.now() + 120000;
  await call(env, 'POST', '/rest', { id, at, ex: 'Latzug · Satz 3', t: 10 });
  const o = env.REST.inst.get('do:' + id);
  assert.equal(o.state.alarm, at, 'Alarm genau auf das Pausenende');
  // Pause verlängert (+15 s) → Alarm verschoben
  await call(env, 'POST', '/rest', { id, at: at + 15000, ex: 'Latzug · Satz 3', t: 11 });
  assert.equal(o.state.alarm, at + 15000);
  // veraltete Meldung ändert nichts
  await call(env, 'POST', '/rest', { id, at: at - 50000, ex: 'alt', t: 9 });
  assert.equal(o.state.alarm, at + 15000, 'ältere Meldung ignoriert');
  assert.equal(env.LIFT.m.has('rest:index'), false, 'mit DO kein KV-Index');
  pushes.length = 0;
  await cron(env, Date.now() + 200000); assert.equal(pushes.length, 0, 'Cron sendet nicht, wenn DO vorhanden');
  off += 100000; await runAlarms(env.REST); assert.equal(pushes.length, 0, 'vor dem Alarm kein Push');
  off += 40000; await runAlarms(env.REST);
  assert.equal(pushes.length, 1, 'Alarm → Push');
  const sd = (await call(env, 'GET', '/status?id=' + id)).j;
  assert.equal(sd.rest.ex, 'Latzug · Satz 3'); assert.equal(sd.push, 'rest');
  assert.ok(o.state.alarm > Date.now(), 'Aufräum-Alarm gesetzt');
  off += 11 * 60000; await runAlarms(env.REST);
  assert.equal((await o.state.storage.get('rest')), undefined, 'nach dem Senden aufgeräumt');
  assert.equal(pushes.length, 1);
  // Stornieren → Alarm gelöscht
  await call(env, 'POST', '/rest', { id, at: Date.now() + 60000, ex: 'Curls', t: Date.now() });
  assert.ok(o.state.alarm);
  await call(env, 'POST', '/rest/cancel', { id, t: Date.now() + 1 });
  assert.equal(o.state.alarm, null, 'Alarm gelöscht');
  // Abmelden räumt Pause mit ab
  await call(env, 'POST', '/rest', { id, at: Date.now() + 60000, ex: 'Curls', t: Date.now() + 2 });
  await call(env, 'POST', '/unsubscribe', { id });
  assert.equal(o.state.alarm, null, 'Abmelden storniert Pause');
  console.log('Durable Object: ok');
}
// ================= 3) Freunde =================
{
  const env = { LIFT: kv() };
  const reg = async name => (await call(env, 'POST', '/social/register', { name })).j;
  const A = await reg('Jonas'), B = await reg('  Max<script>  '), C = await reg('Eve');
  assert.match(A.id, /^[0-9a-f]{12}$/); assert.equal(A.secret.length, 64); assert.equal(B.name, 'Maxscript');
  assert.ok(!JSON.stringify([...env.LIFT.m.values()]).includes(A.secret), 'Schlüssel nur als Hash gespeichert');
  assert.equal((await call(env, 'POST', '/social/register', { name: '   ' })).status, 400, 'Name nötig');
  const as = (u, extra = {}) => ({ uid: u.id, secret: u.secret, ...extra });
  assert.equal((await call(env, 'POST', '/social/state', { uid: A.id, secret: B.secret })).status, 401, 'falscher Schlüssel');
  // Stand veröffentlichen, aber noch nicht befreundet → kein Zugriff
  await call(env, 'POST', '/social/publish', as(A, { snap: { level: 7 } }));
  assert.equal((await call(env, 'POST', '/social/friend', as(B, { who: A.id }))).status, 403, 'vor Bestätigung kein Zugriff');
  assert.equal((await call(env, 'POST', '/social/publish', as(A, { snap: { x: 'y'.repeat(130000) } }))).status, 413, 'zu groß');
  // Anfrage B → A, A sieht sie, Ablehnen geht, erneute Anfrage + Annehmen
  let r = await call(env, 'POST', '/social/request', as(B, { who: A.id })); assert.equal(r.j.status, 'requested'); assert.equal(r.j.name, 'Jonas');
  let st = (await call(env, 'POST', '/social/state', as(A))).j; assert.deepEqual(st.incoming, [{ id: B.id, name: 'Maxscript' }]);
  assert.deepEqual((await call(env, 'POST', '/social/state', as(B))).j.outgoing, [{ id: A.id, name: 'Jonas' }]);
  assert.equal((await call(env, 'POST', '/social/friend', as(B, { who: A.id }))).status, 403, 'nur Anfrage → kein Zugriff');
  await call(env, 'POST', '/social/decline', as(A, { who: B.id }));
  st = (await call(env, 'POST', '/social/state', as(B))).j; assert.deepEqual(st.outgoing, [], 'abgelehnt');
  await call(env, 'POST', '/social/request', as(B, { who: A.id }));
  assert.equal((await call(env, 'POST', '/social/accept', as(C, { who: B.id }))).status, 409, 'nur eigene Anfragen annehmen');
  assert.equal((await call(env, 'POST', '/social/accept', as(A, { who: B.id }))).j.status, 'friends');
  r = await call(env, 'POST', '/social/friend', as(B, { who: A.id })); assert.equal(r.status, 200); assert.deepEqual(r.j.snap, { level: 7 }); assert.equal(r.j.name, 'Jonas');
  assert.equal((await call(env, 'POST', '/social/friend', as(A, { who: B.id }))).j.snap, null, 'B hat noch nichts geteilt');
  assert.equal((await call(env, 'POST', '/social/friend', as(C, { who: A.id }))).status, 403, 'Fremde sehen nichts');
  st = (await call(env, 'POST', '/social/state', as(A))).j; assert.equal(st.friends.length, 1); assert.ok(st.friends[0].t === 0);
  // Gegenseitige Anfrage → sofort befreundet
  await call(env, 'POST', '/social/request', as(A, { who: C.id }));
  assert.equal((await call(env, 'POST', '/social/request', as(C, { who: A.id }))).j.status, 'friends');
  assert.equal((await call(env, 'POST', '/social/request', as(A, { who: A.id }))).status, 400, 'nicht sich selbst');
  assert.equal((await call(env, 'POST', '/social/request', as(A, { who: 'ffffffffffff' }))).status, 404);
  // Entfernen beendet den Zugriff für beide
  await call(env, 'POST', '/social/remove', as(C, { who: A.id }));
  assert.equal((await call(env, 'POST', '/social/friend', as(C, { who: A.id }))).status, 403);
  // Profil löschen räumt bei Freunden auf
  await call(env, 'POST', '/social/delete', as(A));
  assert.equal((await call(env, 'POST', '/social/state', as(A))).status, 401);
  st = (await call(env, 'POST', '/social/state', as(B))).j; assert.deepEqual(st.friends, [], 'gelöschtes Profil verschwindet bei Freunden');
  assert.ok(![...env.LIFT.m.keys()].some(k => k.endsWith(A.id)), 'alle Daten von A gelöscht');
  // Härtung: Typprüfung, Name nachschlagen, doppelte Anfrage ohne Schreiben, einseitige Freundschaft repariert, Limits
  const D = await reg('Dora'), E = await reg('Emil');
  assert.equal((await call(env, 'POST', '/social/publish', as(D, { snap: '<img>' }))).status, 400, 'Stand muss ein Objekt sein');
  assert.equal((await call(env, 'POST', '/social/lookup', { who: D.id })).j.name, 'Dora');
  await call(env, 'POST', '/social/request', as(E, { who: D.id })); const w1 = env.LIFT.writes;
  await call(env, 'POST', '/social/request', as(E, { who: D.id })); assert.equal(env.LIFT.writes, w1, 'doppelte Anfrage schreibt nicht');
  await call(env, 'POST', '/social/accept', as(D, { who: E.id }));
  const ed = JSON.parse(env.LIFT.m.get('sr:' + E.id)); ed.f = []; env.LIFT.m.set('sr:' + E.id, JSON.stringify(ed));   // E „verliert“ die Freundschaft
  assert.deepEqual((await call(env, 'POST', '/social/state', as(D))).j.friends, [], 'einseitige Freundschaft wird nicht angezeigt');
  // Nachrichten
  const F = await reg('Fred'), G = await reg('Gina');
  assert.equal((await call(env, 'POST', '/social/send', as(F, { who: G.id, text: 'hi' }))).status, 403, 'nur an Freunde');
  await call(env, 'POST', '/social/request', as(F, { who: G.id })); await call(env, 'POST', '/social/accept', as(G, { who: F.id }));
  assert.equal((await call(env, 'POST', '/social/send', as(F, { who: G.id, text: '   ' }))).status, 400, 'leer');
  await call(env, 'POST', '/social/send', as(F, { who: G.id, text: 'Hallo\u202e <b>Gina</b>\r\n\n\n\nTraining?' + 'x'.repeat(600) }));
  off += 5; await call(env, 'POST', '/social/send', as(G, { who: F.id, text: 'Klar!' }));
  let mm = (await call(env, 'POST', '/social/messages', as(G, { who: F.id }))).j.msgs;
  assert.equal(mm.length, 2); assert.equal(mm[0].me, false); assert.equal(mm[1].me, true);
  assert.ok(mm[0].x.length <= 500 && !mm[0].x.includes('\u202e') && !mm[0].x.includes('\n\n\n'), 'Text bereinigt und gekürzt');
  for (let i = 0; i < 49; i++) await call(env, 'POST', '/social/send', as(F, { who: G.id, text: 'm' + i }));
  assert.equal((await call(env, 'POST', '/social/send', as(F, { who: G.id, text: 'zu viel' }))).status, 429, 'Tageslimit je Absender');
  // Push an den Empfänger: G verknüpft sein Push-Abo; F schreibt → Push + /status liefert Absender und Text
  const { j: { id: gp } } = await call(env, 'POST', '/subscribe', { ...subBody('g'), hour: -1 });
  assert.equal(JSON.parse(env.LIFT.m.get('sub:' + gp)).hour, -1, 'Supplement-Erinnerung aus');
  assert.equal((await call(env, 'POST', '/social/pushlink', as(G, { pid: '00000000-0000-0000-0000-000000000000' }))).status, 400, 'unbekanntes Abo');
  await call(env, 'POST', '/social/pushlink', as(G, { pid: gp }));
  pushes.length = 0; off += 86400e3;   // nach dem Tageslimit-Test: neuer Tag
  const sr = await call(env, 'POST', '/social/send', as(F, { who: G.id, text: 'Bist du heute im Gym?' }));
  assert.equal(sr.j.pushed, true); assert.equal(pushes.length, 1, 'genau ein Push');
  const gstat = (await call(env, 'GET', '/status?id=' + gp)).j;
  assert.equal(gstat.hour, -1); assert.equal(gstat.msg.from, 'Fred'); assert.equal(gstat.msg.x, 'Bist du heute im Gym?'); assert.equal(gstat.msg.fid, F.id);
  off += 5 * 60000; const late = (await call(env, 'GET', '/status?id=' + gp)).j; assert.equal(late.msg.from, 'Fred', 'verspätet zugestellt: Nachricht weiter da');
  assert.equal((await call(env, 'GET', '/status?id=' + gp + '&seen=' + gstat.msg.t)).j.msg, undefined, 'schon gezeigte Nachricht nicht doppelt');
  const un = (await call(env, 'POST', '/social/unread', as(G))).j; assert.ok(un.m[F.id] > 0 && un.inc === 0);
  const gs = (await call(env, 'POST', '/social/state', as(G))).j; assert.ok(gs.friends[0].m > 0, 'neue Nachricht im Status');
  assert.equal((await call(env, 'POST', '/social/messages', as(C, { who: F.id }))).status, 403, 'Fremde lesen nicht mit');
  await call(env, 'POST', '/social/remove', as(G, { who: F.id }));
  assert.ok(![...env.LIFT.m.keys()].some(k => k.startsWith('sm:') && (k.includes(F.id) && k.includes(G.id))), 'Verlauf beim Entfernen gelöscht');
  // Tageslimit für neue Profile
  for (let i = 0; i < 70; i++) await call(env, 'POST', '/social/register', { name: 'x' + i });
  assert.equal((await call(env, 'POST', '/social/register', { name: 'zu viel' })).status, 429, 'Tageslimit');
  const big = await W.fetch(new Request('https://w.example/social/publish', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': '999999' }, body: '{}' }), env);
  assert.equal(big.status, 413, 'zu großer Body vor dem Parsen abgewiesen');
  console.log('Freunde: ok');
}
Date.now = realNow;
console.log('WORKER OK');
