// Auswertungen & Hinweise: Schritte, Gewichtstrend (Diät-Check-in), Kraftverlauf, Deload, Backup
import { S, save, sortedW, work, e1rm, setE1, exById, modeOn, workSetCount, volume, beatsPR, dayEntries, dayTotals } from './store.js';
import { dk, addDays, fromKey, monday } from './util.js';
import { PUSH_URL } from './push.js';

// ---------------- Schritte ----------------
export const stepsOn = key => S.steps[key] || 0;
/** Netto-Verbrauch durchs Gehen (über dem Ruheumsatz): ca. 0,5 kcal je kg Körpergewicht und km.
 *  Schrittlänge ≈ 41,5 % der Körpergröße (Standardwert 170 cm, 75 kg). */
export function stepsKcal(n) {
  const bw = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  const kg = bw ? bw.kg : 75, km = n * (S.body.height || 170) * .415 / 100000;
  return Math.round(.5 * kg * km);
}
export const stepsKm = n => n * (S.body.height || 170) * .415 / 100000;
export function setSteps(key, n) { if (n > 0) S.steps[key] = Math.round(n); else delete S.steps[key]; save(); }

// Abgleich mit dem iOS-Kurzbefehl über den Lift-Server
const SK = 'lift.stepKey';
export const stepKey = () => { try { return localStorage.getItem(SK) || ''; } catch (e) { return ''; } };
export function makeStepKey() { const k = crypto.randomUUID(); localStorage.setItem(SK, k); return k; }
export function clearStepKey() { localStorage.removeItem(SK); }
export const stepPutUrl = () => `${PUSH_URL}/steps/put?key=${stepKey()}&n=`;
let lastPull = 0;
/** Schritte vom Server holen; gibt die Zahl der aktualisierten Tage zurück (oder -1 bei Fehler) */
export async function pullSteps(force = false) {
  const k = stepKey(); if (!k || !PUSH_URL) return 0;
  if (!force && Date.now() - lastPull < 60000) return 0;
  lastPull = Date.now();
  try {
    const r = await fetch(`${PUSH_URL}/steps?key=${k}`, { cache: 'no-store' });
    if (!r.ok) return -1;
    const { days } = await r.json(); let n = 0;
    for (const [d, v] of Object.entries(days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && v >= 0 && S.steps[d] !== v) { S.steps[d] = v; n++; }
    if (n) save();
    return n;
  } catch (e) { return -1; }
}

// ---------------- Gewichtstrend ----------------
/** Ø-Gewicht in einem Zeitraum; t = Mittelwert der Datumsangaben (Tagesmitte, ms) für Abstände zwischen Zeiträumen */
const avgIn = (from, to) => { const l = S.bw.filter(b => b.d >= from && b.d <= to); return l.length ? { v: l.reduce((a, b) => a + b.kg, 0) / l.length, n: l.length, t: l.reduce((a, b) => a + fromKey(b.d).getTime(), 0) / l.length } : null; };
/** Diät-Check-in: Ø der letzten 7 Tage (heute bis vor 6 Tagen) gegen die 7 Tage davor (vor 7–13 Tagen) */
export function weightCheck() {
  const t = dk(), a = avgIn(dk(addDays(new Date(), -6)), t), b = avgIn(dk(addDays(new Date(), -13)), dk(addDays(new Date(), -7)));
  const mode = modeOn(t);
  if (!a || !b || a.n < 3 || b.n < 3) return { mode, ok: false, cur: a, prev: b };
  const diff = a.v - b.v, pct = diff / b.v * 100;
  let level = 'good', msg;
  if (mode === 'cut') {
    if (pct < -1) { level = 'warn'; msg = 'Du nimmst schneller ab als 1 % pro Woche – das erhöht das Risiko, Muskulatur zu verlieren. Etwas mehr essen (ca. +150–250 kcal) oder Protein hoch halten.'; }
    else if (pct <= -.4) msg = 'Gutes Tempo für einen Cut: 0,4–1 % pro Woche schützt die Muskulatur.';
    else if (pct < 0) { level = 'info'; msg = 'Langsamer Fortschritt. Wenn das zwei Wochen so bleibt, ca. 100–200 kcal weniger einplanen.'; }
    else { level = 'info'; msg = 'In den letzten 7 Tagen keine Abnahme. Kurzfristige Schwankungen (Wasser, Salz) sind normal – beobachte den Trend.'; }
  } else if (mode === 'bulk') {
    if (pct > .5) { level = 'warn'; msg = 'Du nimmst schneller zu als 0,5 % pro Woche – vermutlich mehr Fett als nötig. Etwas weniger essen.'; }
    else if (pct >= .1) msg = 'Gutes Tempo für einen Lean Bulk: 0,1–0,5 % pro Woche.';
    else { level = 'info'; msg = 'Kaum Zunahme. Für Muskelaufbau ca. 150–250 kcal mehr einplanen.'; }
  } else if (mode === 'reverse') {
    if (pct > .5) { level = 'warn'; msg = 'Dein Gewicht steigt schneller als 0,5 % pro Woche – setz die nächste Steigerung aus („Diese Woche nicht erhöhen“), bis es sich beruhigt.'; }
    else if (pct >= -.25) msg = 'Passt zur Reverse Diet: Gewicht stabil oder leicht steigend (anfangs oft Wasser und Glykogen). Steigerung fortsetzen.';
    else { level = 'info'; msg = 'Du nimmst noch ab – die Steigerung kann weiterlaufen, ggf. mit größerem Schritt (+150 kcal).'; }
  } else {
    if (Math.abs(pct) > .5) { level = 'info'; msg = `Dein Gewicht ${pct > 0 ? 'steigt' : 'sinkt'} um mehr als 0,5 % pro Woche – für Erhaltung ggf. Kalorien anpassen.`; }
    else msg = 'Gewicht stabil – passt zur Erhaltung.';
  }
  return { mode, ok: true, cur: a, prev: b, diff, pct, level, msg };
}

// ---------------- Bedarfsschätzung (TDEE) aus Gewichtstrend + gegessenen kcal ----------------
export const KCAL_PER_KG = 7700;   // Energiebilanz: ≈ 7.700 kcal je kg Körpergewicht
const r50 = v => Math.round(v / 50) * 50;
/** Zeitraum 21 Tage (sonst 14): Ø-Gewicht der ersten 7 gegen Ø der letzten 7 Tage (Abstand = Abstand der Datumsmittel),
 *  Essen = Ø aller Tage mit Einträgen (ohne heute, der Tag läuft noch). Ergebnis ist eine Schätzung. */
export function tdeeEstimate() {
  const t = new Date(), mode = modeOn(dk(t));
  let r = null;
  for (const len of [21, 14]) {
    const start = addDays(t, -(len - 1));
    const a = avgIn(dk(start), dk(addDays(start, 6))), b = avgIn(dk(addDays(t, -6)), dk(t));
    const days = [];
    for (let i = 1; i < len; i++) { const k = dk(addDays(t, -i)); if (dayEntries(k).length) days.push(dayTotals(k).kcal); }
    r = { len, a, b, days, minDays: Math.ceil((len - 1) * .6) };
    if (a && b && a.n >= 3 && b.n >= 3 && days.length >= r.minDays) break;
    r.fail = true;
  }
  if (r.fail) {   // es fehlt etwas: anhand des kürzesten Zeitraums (14 Tage) sagen, was
    const need = [];
    if (r.days.length < r.minDays) need.push(`noch ${r.minDays - r.days.length} Tag${r.minDays - r.days.length === 1 ? '' : 'e'} mit Essenseinträgen (mind. ${r.minDays} der letzten ${r.len - 1} Tage, ohne heute)`);
    if (!r.b || r.b.n < 3) need.push(`Gewicht: mind. 3 Einträge in den letzten 7 Tagen inkl. heute (bisher ${r.b ? r.b.n : 0})`);
    if (!r.a || r.a.n < 3) need.push(`Gewicht: mind. 3 Einträge vor ${r.len - 7}–${r.len - 1} Tagen (bisher ${r.a ? r.a.n : 0})`);
    return { ok: false, mode, need, foodDays: r.days.length };
  }
  // Abstand der beiden Zeiträume aus den tatsächlichen Datumsmittelwerten der Gewichtseinträge (nicht fest len − 7)
  const span = Math.max(3, Math.round((r.b.t - r.a.t) / 864e5 * 10) / 10), kg = r.b.v, perDay = (r.b.v - r.a.v) / span;
  const intake = r.days.reduce((s, v) => s + v, 0) / r.days.length;
  const tdee = Math.round((intake - perDay * KCAL_PER_KG) / 10) * 10;
  const odd = tdee < 1200 || tdee > 6000;
  const wk = p => p / 100 * kg * KCAL_PER_KG / 7;   // kcal pro Tag für p % Körpergewicht pro Woche
  const rec = { cut: Math.max(1200, r50(tdee - wk(.625))), maintain: r50(tdee), bulk: r50(tdee + wk(.25)) };
  return { ok: true, mode, len: r.len, foodDays: r.days.length, intake, tdee, odd, kg, kgWk: perDay * 7, pctWk: perDay * 7 / kg * 100,
    rec, cutRange: [r50(tdee - wk(.75)), r50(tdee - wk(.5))], target: mode === 'reverse' ? rec.maintain : rec[mode],
    goal: mode === 'reverse' ? Math.max(S.goalModes.reverse.kcal, S.revCfg.target || S.goalModes.maintain.kcal) : S.goalModes[mode].kcal };
}
/** Kalorienziel eines Modus setzen: Protein und Fett bleiben, Kohlenhydrate gleichen die Differenz aus */
export function applyKcalGoal(mode, kcal) {
  const g = S.goalModes[mode], dc = Math.round((kcal - g.kcal) / 4);
  g.c = Math.max(0, g.c + dc); g.kcal = kcal; save(); return dc;
}

// ---------------- Kraftverlauf ----------------
const sessionBest = en => Math.max(0, ...work(en.sets).map(setE1));
/** Übungen, deren Leistung zuletzt deutlich gesunken ist (letzte 2 Einheiten vs. beste der 3 davor) */
export function strengthDrops() {
  const since = Date.now() - 42 * 864e5, hist = {};
  for (const w of sortedW()) { if (w.start < since) break; for (const en of w.entries) { const b = sessionBest(en); if (b > 0) (hist[en.exId] = hist[en.exId] || []).push(b); } }
  const out = [];
  for (const [id, h] of Object.entries(hist)) {
    if (h.length < 4) continue;
    const recent = Math.max(h[0], h[1]), before = Math.max(...h.slice(2, 5));
    const drop = (before - recent) / before * 100;
    if (drop >= 5 && exById(id)) out.push({ id, name: exById(id).name, drop });
  }
  return out.sort((a, b) => b.drop - a.drop);
}
/** Übungen ohne Verbesserung seit mind. 4 Wochen (für den Deload-Vorschlag) */
function stalled() {
  const now = Date.now(), hist = {};
  for (const w of sortedW()) { if (w.start < now - 70 * 864e5) break; for (const en of w.entries) { const b = sessionBest(en); if (b > 0) (hist[en.exId] = hist[en.exId] || []).push([w.start, b]); } }
  let n = 0;
  for (const h of Object.values(hist)) {
    const recent = h.filter(x => x[0] >= now - 28 * 864e5), older = h.filter(x => x[0] < now - 28 * 864e5);
    if (recent.length >= 3 && older.length >= 2 && Math.max(...recent.map(x => x[1])) <= Math.max(...older.map(x => x[1])) * 1.005) n++;
  }
  return n;
}

// ---------------- Deload ----------------
export const deloadActive = () => { const t = dk(); return S.deloads.find(d => d.from <= t && d.to >= t) || null; };
export function startDeload() { const from = dk(monday(new Date())); S.deloads = S.deloads.filter(d => d.from !== from); S.deloads.push({ from, to: dk(addDays(fromKey(from), 6)) }); save(); }
export function endDeload() { const a = deloadActive(); if (a) { a.to = dk(addDays(new Date(), -1)); if (a.to < a.from) S.deloads = S.deloads.filter(d => d !== a); save(); } }
/** Trainingswochen am Stück (≥ 2 Einheiten) seit dem letzten Deload */
export function weeksSinceDeload() {
  const last = S.deloads.map(d => d.to).sort().pop() || '';
  let n = 0, mon = monday(new Date());
  for (let i = 1; i < 30; i++) {
    const a = addDays(mon, -7 * i), b = addDays(a, 7);
    if (last && dk(b) <= last) break;
    const c = S.workouts.filter(w => w.start >= a.getTime() && w.start < b.getTime()).length;
    if (c >= 2) n++; else break;
  }
  return n;
}
export function deloadAdvice() {
  if (deloadActive()) return null;
  const wk = weeksSinceDeload(), st = stalled();
  if (wk >= 8) return { wk, st, why: `${wk} Trainingswochen am Stück ohne Pause` };
  if (wk >= 5 && st >= 3) return { wk, st, why: `${st} Übungen stagnieren seit 4 Wochen` };
  return null;
}

// ---------------- Backup ----------------
export function backupDue() {
  const last = S.settings.lastBackup || 0, days = (Date.now() - last) / 864e5;
  if (!last) return S.workouts.length >= 3 || Object.keys(S.food.log).length >= 5 ? { never: true } : null;
  return days >= 7 ? { days: Math.floor(days) } : null;
}

// ---------------- Monatsrückblick ----------------
export function monthStats(y, m) {
  const a = new Date(y, m, 1), b = new Date(y, m + 1, 1), ka = dk(a), kb = dk(addDays(b, -1));
  const ws = S.workouts.filter(w => w.start >= a.getTime() && w.start < b.getTime());
  const days = new Set(ws.map(w => dk(new Date(w.start)))).size;
  const vol = ws.reduce((s, w) => s + volume(w), 0), sets = ws.reduce((s, w) => s + workSetCount(w), 0);
  const mins = ws.reduce((s, w) => s + Math.max(0, (w.end - w.start) / 60000), 0);
  // neue Bestleistungen (geschätztes 1RM) in diesem Monat
  const best = {}, prs = [];
  for (const w of S.workouts.slice().sort((p, q) => p.start - q.start)) for (const en of w.entries) {
    const v = sessionBest(en); if (!v) continue;
    if (w.start >= a.getTime() && w.start < b.getTime() && beatsPR(v, best[en.exId])) prs.push({ id: en.exId, v, gain: v - best[en.exId] });
    if (w.start < b.getTime()) best[en.exId] = Math.max(best[en.exId] || 0, v);
  }
  const prBy = {}; for (const p of prs) if (!prBy[p.id] || prBy[p.id].v < p.v) prBy[p.id] = p;
  const bw = S.bw.filter(x => x.d >= ka && x.d <= kb).sort((p, q) => p.d.localeCompare(q.d));
  const cardio = S.cardio.filter(c => c.start >= a.getTime() && c.start < b.getTime());
  const km = cardio.reduce((s, c) => s + (c.km || 0), 0);
  const foodDays = Object.keys(S.food.log).filter(k => k >= ka && k <= kb && S.food.log[k].length);
  const stepDays = Object.keys(S.steps).filter(k => k >= ka && k <= kb);
  const steps = stepDays.reduce((s, k) => s + S.steps[k], 0);
  return { a, ws, days, vol, sets, mins, prs: Object.values(prBy).sort((p, q) => q.gain - p.gain), bw, cardio, km, foodDays, steps, stepDays };
}
