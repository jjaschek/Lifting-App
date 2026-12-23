// Freunde (v2.43): Profil auf dem Lift-Server, Freundschaft nur nach Anfrage + Bestätigung,
// geteilter Trainingsstand (Schnappschuss), den nur bestätigte Freunde abrufen können.
// Zugangsdaten (id + geheimer Schlüssel) bleiben NUR auf diesem Gerät (localStorage „lift.social“) –
// sie stehen nicht in S und damit auch nicht im Backup.
import { S, sortedW, work, volume, setE1, setTxt, exName, planById, dayTotals, goalsFor, modeOn, MODES, isSick } from './store.js';
import { computeGame } from './game.js';
import { PUSH_URL, pushId } from './push.js';
import { dk, addDays, fk, fromKey, monday } from './util.js';
import { burnedOn } from './energy.js';
import { stepsOn, stepsKcal } from './insights.js';

const KEY = 'lift.social', PUB = 'lift.social.pub';
const MEAS = ['waist', 'hip', 'chest', 'arm', 'thigh'];
export const SHARE = [['train', 'Trainings & Level', 'inkl. Serie, Abzeichen und Krankheitstage'], ['pr', 'Bestwerte', 'bester Satz und 1RM je Übung'], ['body', 'Körpergewicht & Maße', 'Verlauf der letzten 6 Monate'], ['food', 'Ernährung', 'kcal und Makros der letzten 14 Tage']];

const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
export const account = () => { const a = read(KEY); return a && /^[0-9a-f]{12}$/.test(a.id) && typeof a.secret === 'string' ? a : null; };
export const socialReady = () => !!PUSH_URL;

async function api(path, body = {}, auth = true) {
  const a = account(); if (auth && !a) throw new Error('Kein Profil');
  const payload = JSON.stringify(auth ? { uid: a.id, secret: a.secret, ...body } : body);
  const r = await fetch(`${PUSH_URL}/social/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    keepalive: payload.length < 60000, body: payload });   // keepalive: Senden klappt auch beim Verlassen der App
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && auth) throw Object.assign(new Error('Profil auf dem Server nicht gefunden'), { code: 401 });
  if (!r.ok) throw Object.assign(new Error(j.error || 'Server-Fehler ' + r.status), { code: r.status, j });
  return j;
}

export async function register(name) {
  const j = await api('register', { name }, false);
  write(KEY, { id: j.id, secret: j.secret, name: j.name }); write(PUB, null);
  publish(true).catch(() => {});
  return j;
}
export async function rename(name) { const j = await api('name', { name }); const a = account(); write(KEY, { ...a, name: j.name }); publish(true).catch(() => {}); return j; }
export async function deleteProfile() { await api('delete'); write(KEY, null); write(PUB, null); }
/** Nur das lokale Profil vergessen (z. B. wenn es auf dem Server nicht mehr existiert) */
export const forget = () => { const a = account(); if (a && pushId()) api('pushlink', { pid: '' }).catch(() => {}); write(KEY, null); write(PUB, null); write('lift.social.pl', null); };

let stateCache = null, stateAt = 0;
export const cachedState = () => stateCache;
export const stateAge = () => Date.now() - stateAt;
export async function loadState() { stateCache = await api('state'); stateAt = Date.now(); return stateCache; }
export const request = who => api('request', { who });
export const accept = who => api('accept', { who });
export const decline = who => api('decline', { who });
export const removeFriend = who => api('remove', { who });
export const friendData = async who => { const j = await api('friend', { who }); return { name: str(j.name, 30), t: num(j.t, 1e14), snap: sanitizeSnap(j.snap) }; };
export const lookup = who => api('lookup', { who }, false);
export const validCode = c => /^[0-9a-f]{12}$/.test(String(c || '').trim().toLowerCase());

/** Freundes-Link zum Teilen: öffnet die App und schlägt eine Anfrage an mich vor */
export function friendLink() {
  const a = account(); if (!a) return '';
  return `${location.origin}${location.pathname}#freund=${a.id}&n=${encodeURIComponent(a.name || '')}`;
}
/** Freundes-Link aus der Adresse lesen (und aus der Adresse entfernen) */
export function takeFriendLink() {
  const m = /[#&]freund=([0-9a-f]{12})(?:&n=([^&]*))?/.exec(location.hash || '');
  if (!m) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  let n = ''; try { n = decodeURIComponent(m[2] || '').slice(0, 30); } catch (e) {}
  return { id: m[1], name: n };
}

const PN = ['kcal', 'p', 'c', 'sug', 'f', 'bad', 'fib', 'salt'];
/** Vom Freund selbst angelegtes Produkt zu einem Barcode oder null (fragt höchstens 10 Freunde, max. 6 s) */
export async function friendProduct(code) {
  if (!account() || navigator.onLine === false) return null;
  const st = stateCache || await loadState(), ask = st.friends.slice(0, 10).map(async f => { const d = await friendData(f.id), p = (d.snap?.prod || []).find(x => x.code === code); if (!p) throw 0; return { ...p, by: d.name || f.name }; });
  return ask.length ? Promise.race([Promise.any(ask), new Promise((r, j) => setTimeout(j, 6000))]).catch(() => null) : null;
}
// ---------- Schnappschuss ----------
const r1 = v => Math.round(v * 10) / 10;
export function buildSnap() {
  const sh = S.share, a = account(), snap = { v: 1, name: a?.name || '', today: dk() };
  const ws = sortedW();   // neueste zuerst
  if (sh.train) {
    const g = computeGame();
    const weeks = []; for (let i = 7; i >= 0; i--) {
      const from = addDays(new Date(), -7 * i - ((new Date().getDay() + 6) % 7)); from.setHours(0, 0, 0, 0);
      const to = addDays(from, 7);
      weeks.push({ d: dk(from), n: ws.filter(w => w.start >= +from && w.start < +to).length, vol: Math.round(ws.filter(w => w.start >= +from && w.start < +to).reduce((s, w) => s + volume(w), 0)) });
    }
    snap.train = {
      level: g.level, title: g.title, rank: g.rank?.name || '', xp: g.xp, streak: g.streaks.active, best: g.bestActive,
      total: ws.length, badges: g.unlocked, badgesMax: g.ach.length, weeks,
      sick: S.sick.filter(k => k >= dk(addDays(new Date(), -28))).length,
      last: ws.slice(0, 10).map(w => ({ d: w.start, min: Math.max(1, Math.round((w.end - w.start) / 60000)), plan: (planById(w.planId)?.name || 'Training').slice(0, 40),
        sets: w.entries.reduce((s, e) => s + work(e.sets).length, 0), vol: Math.round(volume(w)),
        ex: w.entries.filter(e => work(e.sets).length).slice(0, 12).map(e => { const best = work(e.sets).reduce((b, s) => setE1(s) > setE1(b) ? s : b);
          return { n: exName(e.exId).slice(0, 60), s: work(e.sets).length, top: setTxt(best, fk) }; }) })),
      cardio: (S.cardio || []).slice().sort((x, y) => y.start - x.start).slice(0, 5).map(c => ({ d: c.start, type: c.type, min: c.min, km: c.km || 0 })),
    };
  }
  if (sh.pr) {
    const best = {}, used = {};
    for (const w of ws) for (const e of w.entries) for (const s of work(e.sets)) {
      used[e.exId] = (used[e.exId] || 0) + 1;
      const v = setE1(s); if (v > 0 && (!best[e.exId] || v > best[e.exId].e1)) best[e.exId] = { e1: v, top: setTxt(s, fk), d: w.start };
    }
    snap.pr = Object.keys(best).sort((x, y) => used[y] - used[x]).slice(0, 24)
      .map(id => ({ n: exName(id).slice(0, 60), e1: r1(best[id].e1), top: best[id].top, d: best[id].d }));
  }
  if (sh.body) {
    const since = dk(addDays(new Date(), -180));
    snap.body = { bw: S.bw.filter(b => b.d >= since).sort((x, y) => x.d.localeCompare(y.d)).slice(-120).map(b => [b.d, r1(b.kg)]),
      meas: S.measures.slice().sort((x, y) => x.d.localeCompare(y.d)).slice(-12).map(m => { const o = { d: m.d }; for (const k of MEAS) if (m[k] != null) o[k] = r1(m[k]); return o; }) };
  }
  if (sh.food) {
    const days = []; for (let i = 13; i >= 0; i--) {
      const k = dk(addDays(new Date(), -i)), t = dayTotals(k), g = goalsFor(k);
      days.push({ d: k, kcal: Math.round(t.kcal || 0), p: Math.round(t.p || 0), c: Math.round(t.c || 0), f: Math.round(t.f || 0), goal: Math.round(g.kcal || 0) });
    }
    const m = modeOn(dk()), g = goalsFor(dk());
    snap.food = { mode: MODES[m].label, goal: { kcal: Math.round(g.kcal), p: Math.round(g.p), c: Math.round(g.c), f: Math.round(g.f) }, days };
  }
  if (sh.food) {   // selbst angelegte Produkte mit Barcode: Freunde finden sie beim Scannen
    const own = Object.values(S.food.foods).filter(f => f && f.own && /^\d{6,14}$/.test(f.code || '') && f.n && f.n.kcal != null && f.name).slice(-80);
    if (own.length) snap.prod = own.map(f => [f.code, f.name.slice(0, 80), (f.brand || '').slice(0, 40), ...PN.map(k => f.n[k] ?? null), f.serving || null]);
  }
  snap.week = weekStats();   // für ältere Versionen
  snap.roll = rollStats();
  if (sh.train) snap.sickToday = isSick(dk());   // Krankheitstage nur mit Freigabe „Trainings & Level“
  return snap;
}

// Veröffentlichen: nur bei Änderung und höchstens alle 5 Minuten (außer erzwungen) – schont das KV-Schreibkontingent
let pubBusy = false;
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export async function publish(force = false, leaving = false) {
  const a = account(); if (!a || !PUSH_URL || pubBusy) return false;
  const snap = buildSnap(), body = JSON.stringify(snap), h = hash(body), last = read(PUB) || {};
  if (!force && last.h === h) return false;
  if (!force && Date.now() - (last.t || 0) < (leaving ? 60000 : 5 * 60000)) return false;   // beim Verlassen: geänderter Stand nach 1 min
  pubBusy = true;
  try { await api('publish', { snap }); write(PUB, { h, t: Date.now() }); return true; }
  finally { pubBusy = false; }
}
export const lastPublished = () => (read(PUB) || {}).t || 0;
/** Push-Abo dieses Geräts mit dem Freunde-Profil verknüpfen (für Benachrichtigungen bei Nachrichten) */
const PL = 'lift.social.pl';
export async function linkPush(force = false) {
  const a = account(); if (!a) return false;
  const pid = pushId(), done = read(PL);
  if (!force && done && done.id === a.id && done.pid === pid) return false;
  await api('pushlink', { pid }); write(PL, { id: a.id, pid }); return true;
}

// ---------- Wochen-Ranking (gleitend: letzte 7 Tage) ----------
export const ROLL = 7;
/** Eigene Werte je Tag für das gleitende 7-Tage-Fenster. Geteilt werden Tageswerte, damit das Fenster beim Betrachter
 *  jeden Tag weiterläuft – auch wenn ein Freund die App heute noch nicht geöffnet hat. */
export function rollStats() {
  const sh = S.share, days = [], out = { days };
  for (let i = ROLL - 1; i >= 0; i--) {
    const k = dk(addDays(new Date(), -i)), d = { d: k };
    if (sh.train) { const b = burnedOn(k), n = stepsOn(k); Object.assign(d, { str: Math.round(b.strength), cardio: Math.round(b.cardio), steps: Math.round(n), stepKcal: Math.round(stepsKcal(n) || 0) }); }
    if (sh.food) { const t = dayTotals(k), g = goalsFor(k), log = t.kcal > 0; Object.assign(d, { log: log ? 1 : 0, hit: log && g.kcal > 0 && Math.abs(t.kcal - g.kcal) <= g.kcal * .1 ? 1 : 0 }); }
    days.push(d);
  }
  if (sh.pr) {   // bester Satz je Übung und Tag
    const best = {}, from = days[0].d, to = days[days.length - 1].d;
    for (const wo of S.workouts) { const k = dk(new Date(wo.start)); if (k < from || k > to) continue;
      for (const e of wo.entries) for (const st of work(e.sets)) { const v = setE1(st), id = k + '|' + e.exId; if (v > 0 && (!best[id] || v > best[id].v)) best[id] = { v, st, d: k, x: e.exId }; } }
    out.ex = Object.values(best).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 150).map(b => ({ n: exName(b.x).slice(0, 60), e1: r1(b.v), top: setTxt(b.st, fk), d: b.d }));
  }
  return out;
}
/** Tageswerte (eigene oder geprüfte eines Freundes) zu Summen der letzten 7 Tage zusammenfassen; null = nichts im Fenster */
export function rollSum(r) {
  if (!r) return null;
  const from = dk(addDays(new Date(), -(ROLL - 1))), to = dk(), days = r.days.filter(d => d.d >= from && d.d <= to);
  if (!days.length) return null;
  const w = {}, sum = k => { const l = days.filter(d => d[k] != null); return l.length ? l.reduce((a, d) => a + d[k], 0) : null; };
  const str = sum('str'), cardio = sum('cardio'), hit = sum('hit');
  if (str != null) Object.assign(w, { str, cardio: cardio || 0, total: str + (cardio || 0), steps: sum('steps') || 0, stepKcal: sum('stepKcal') || 0 });
  if (hit != null) Object.assign(w, { goalDays: hit, logDays: sum('log') || 0, ofDays: ROLL });
  if (r.ex) w.ex = r.ex.filter(e => e.d >= from && e.d <= to);
  return w;
}
/** Werte seit Montag – nur noch für Freunde mit einer Version vor 2.49. Eigene Werte der laufenden Woche – je nach Freigabe (Trainings: kcal/Schritte, Ernährung: Ziel-Tage, Bestwerte: Übungen) */
export function weekStats() {
  const sh = S.share, mon = monday(new Date()), today = dk(), w = { wk: dk(mon) };
  const days = []; for (let d = new Date(mon); dk(d) <= today; d = addDays(d, 1)) days.push(dk(d));
  if (sh.train) {
    let str = 0, cardio = 0, steps = 0;
    for (const k of days) { const b = burnedOn(k); str += b.strength; cardio += b.cardio; steps += stepsOn(k); }
    Object.assign(w, { str: Math.round(str), cardio: Math.round(cardio), total: Math.round(str + cardio), steps: Math.round(steps), stepKcal: Math.round(stepsKcal(steps) || 0) });
  }
  if (sh.food) {
    let hit = 0, logged = 0;
    for (const k of days) { const t = dayTotals(k), g = goalsFor(k); if (!(t.kcal > 0)) continue; logged++; if (g.kcal > 0 && Math.abs(t.kcal - g.kcal) <= g.kcal * .1) hit++; }
    Object.assign(w, { goalDays: hit, logDays: logged, ofDays: days.length });
  }
  if (sh.pr) {
    const best = {}, from = +mon;
    for (const wo of S.workouts) { if (wo.start < from) continue; for (const e of wo.entries) for (const st of work(e.sets)) { const v = setE1(st); if (v > 0 && (!best[e.exId] || v > best[e.exId].v)) best[e.exId] = { v, st }; } }
    w.ex = Object.entries(best).slice(0, 40).map(([id, b]) => ({ n: exName(id).slice(0, 60), e1: r1(b.v), top: setTxt(b.st, fk) }));
  }
  return w;
}

// ---------- Nachrichten ----------
const READ = 'lift.social.read';
export const readMap = () => read(READ) || {};
export const markRead = (id, t) => { const m = readMap(); if (!(m[id] >= t)) { m[id] = t; write(READ, m); } };
export const unreadFrom = f => !!(f && f.m > 0 && f.m > (readMap()[f.id] || 0));
export const unreadCount = () => (stateCache?.friends || []).filter(unreadFrom).length;
/** Schlanke Abfrage für die minütliche Prüfung: nur Nachrichtenzeiten und Zahl der Anfragen (wenige Lesezugriffe) */
export async function loadUnread() {
  const j = await api('unread'); if (!stateCache) return null;
  for (const f of stateCache.friends) f.m = num(j.m?.[f.id], 1e14);
  const newFriend = Object.keys(j.m || {}).some(id => !stateCache.friends.some(f => f.id === id));
  return { inc: num(j.inc, 1e4), stale: newFriend || num(j.inc, 1e4) !== (stateCache.incoming || []).length };
}
export const sendMsg = (who, text) => api('send', { who, text: String(text || '').slice(0, 500) });
export async function loadMsgs(who) {
  const j = await api('messages', { who });
  return { name: str(j.name, 30), msgs: arr(j.msgs, 200).map(obj).filter(Boolean).map(m => ({ t: num(m.t, 1e14), x: str(m.x, 500), me: m.me === true })).filter(m => m.x) };
}

// ---------- Fremde Daten absichern ----------
// Der Stand eines Freundes kommt von einem anderen Gerät und ist NICHT vertrauenswürdig: nur bekannte Felder
// mit passendem Typ, begrenzter Länge und Anzahl übernehmen. Texte werden zusätzlich beim Anzeigen escaped.
const num = (v, max = 1e9) => { const n = +v; return Number.isFinite(n) ? Math.max(-max, Math.min(max, n)) : 0; };
const str = (v, n = 60) => typeof v === 'string' ? v.slice(0, n) : '';
const arr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
const dkey = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && dk(fromKey(v)) === v ? v : null;
export function sanitizeSnap(s) {
  s = obj(s); if (!s) return null;
  const out = { name: str(s.name, 30), sickToday: s.sickToday === true };
  const t = obj(s.train);
  if (t) out.train = {
    level: num(t.level, 1000), title: str(t.title, 40), rank: str(t.rank, 20), streak: num(t.streak, 1e5), best: num(t.best, 1e5),
    total: num(t.total, 1e6), badges: num(t.badges, 1e4), badgesMax: num(t.badgesMax, 1e4),
    weeks: arr(t.weeks, 12).map(obj).filter(w => w && dkey(w.d)).map(w => ({ d: w.d, n: num(w.n, 100), vol: num(w.vol) })),
    last: arr(t.last, 10).map(obj).filter(Boolean).map(w => ({ d: num(w.d, 1e14), min: num(w.min, 1e4), plan: str(w.plan, 40), sets: num(w.sets, 1e4), vol: num(w.vol),
      ex: arr(w.ex, 15).map(obj).filter(Boolean).map(e => ({ n: str(e.n, 60), s: num(e.s, 1e3), top: str(e.top, 40) })) })),
  };
  if (Array.isArray(s.pr)) out.pr = arr(s.pr, 24).map(obj).filter(Boolean).map(p => ({ n: str(p.n, 60), e1: num(p.e1, 1e4), top: str(p.top, 40), d: num(p.d, 1e14) }));
  const b = obj(s.body);
  if (b) out.body = { bw: arr(b.bw, 150).filter(x => Array.isArray(x) && dkey(x[0])).map(x => [x[0], num(x[1], 1000)]),
    meas: arr(b.meas, 12).map(obj).filter(m => m && dkey(m.d)).map(m => { const o = { d: m.d }; for (const k of MEAS) if (m[k] != null) o[k] = num(m[k], 1000); return o; }) };
  const w = obj(s.week);
  if (w && dkey(w.wk)) {
    out.week = { wk: w.wk };
    for (const k of ['str', 'cardio', 'total', 'steps', 'stepKcal', 'goalDays', 'logDays', 'ofDays']) if (w[k] != null) out.week[k] = num(w[k], 1e7);
    if (Array.isArray(w.ex)) out.week.ex = arr(w.ex, 40).map(obj).filter(Boolean).map(e => ({ n: str(e.n, 60), e1: num(e.e1, 1e4), top: str(e.top, 40) })).filter(e => e.n);
  }
  const ro = obj(s.roll);
  if (ro) {
    out.roll = { days: arr(ro.days, 8).map(obj).filter(d => d && dkey(d.d)).filter((d, i, l) => l.findIndex(x => x.d === d.d) === i)
      .map(d => { const o = { d: d.d }; for (const k of ['str', 'cardio', 'steps', 'stepKcal']) if (d[k] != null) o[k] = Math.max(0, num(d[k], 1e6)); for (const k of ['log', 'hit']) if (d[k] != null) o[k] = d[k] ? 1 : 0; return o; }) };
    if (Array.isArray(ro.ex)) out.roll.ex = arr(ro.ex, 150).map(obj).filter(Boolean).map(e => ({ n: str(e.n, 60), e1: num(e.e1, 1e4), top: str(e.top, 40), d: dkey(e.d) })).filter(e => e.n && e.d);
  }
  const f = obj(s.food), g = f && obj(f.goal);
  if (f && g) out.food = { mode: str(f.mode, 20), goal: { kcal: num(g.kcal, 1e5), p: num(g.p, 1e4), c: num(g.c, 1e4), f: num(g.f, 1e4) },
    days: arr(f.days, 14).map(obj).filter(d => d && dkey(d.d)).map(d => ({ d: d.d, kcal: num(d.kcal, 1e5), p: num(d.p, 1e4), c: num(d.c, 1e4), f: num(d.f, 1e4), goal: num(d.goal, 1e5) })) };
  if (Array.isArray(s.prod)) out.prod = arr(s.prod, 80).filter(x => Array.isArray(x) && /^\d{6,14}$/.test(x[0]) && typeof x[1] === 'string' && x[1].trim()).map(x => {
    const n = {}; PN.forEach((k, i) => { const v = x[i + 3]; n[k] = v == null ? null : Math.max(0, num(v, k === 'kcal' ? 950 : 100)); }); n.good = n.f != null && n.bad != null ? Math.max(0, n.f - n.bad) : null;
    return { key: 'off:' + x[0], code: x[0], name: str(x[1], 80), brand: str(x[2], 40), n, serving: num(x[11], 5000) || null, full: true };
  }).filter(p => p.n.kcal != null);
  return out;
}
