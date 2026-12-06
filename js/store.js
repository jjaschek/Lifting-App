// Datenhaltung: alles liegt lokal im Gerät (localStorage), mit Migration von Version 1
import { uid, dk, fromKey, wdIdx } from './util.js';

const KEY = 'lift.v1';
export const GROUPS = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Core', 'Sonstige'];
export const COLORS = ['#fb923c', '#60a5fa', '#c084fc', '#f472b6', '#34d399', '#facc15', '#f87171', '#22d3ee'];

// Name, Gruppe, Aufwärmsätze, Wdh. min, Wdh. max, Steigerung (kg)
const EX = [
  ['Bayesian Cable Curls', 'Bizeps', 0, 10, 15, 2.5],
  ['Preacher Curls', 'Bizeps', 1, 8, 12, 2.5],
  ['Hammer Cable Curls', 'Bizeps', 0, 10, 15, 2.5],
  ['Trizepsdrücken Überkopf (Kabel)', 'Trizeps', 1, 10, 15, 2.5],
  ['Trizepsdrücken V-Bar', 'Trizeps', 0, 10, 15, 2.5],
  ['Seitheben Kurzhantel', 'Schultern', 0, 12, 20, 1],
  ['Seitheben (Kabel)', 'Schultern', 0, 12, 20, 1.25],
  ['Schulterdrücken (Maschine)', 'Schultern', 2, 6, 10, 2.5],
  ['Breites Rudern (Maschine)', 'Rücken', 2, 8, 12, 2.5],
  ['Cable Lat-Pullover', 'Rücken', 1, 10, 15, 2.5],
  ['Shrugs (Kurzhantel)', 'Rücken', 1, 10, 15, 2],
  ['Lat Cable Pulldown', 'Rücken', 2, 6, 10, 2.5],
  ['Incline Chest Press (Kurzhantel)', 'Brust', 2, 6, 10, 2],
  ['Cable Chest Flys', 'Brust', 0, 10, 15, 2.5],
  ['Brustpresse (Maschine)', 'Brust', 1, 8, 12, 2.5],
  ['Beinstrecker', 'Beine', 1, 10, 15, 2.5],
  ['Beinbeuger', 'Beine', 1, 10, 15, 2.5],
  ['Abduktoren', 'Beine', 0, 12, 20, 2.5],
  ['Adduktoren', 'Beine', 0, 12, 20, 2.5],
  ['Beinpresse schräg', 'Beine', 2, 8, 12, 5],
  ['Calf Press', 'Beine', 1, 10, 15, 5],
  ['Bankdrücken', 'Brust', 2, 6, 10, 2.5],
  ['Crunches', 'Core', 0, 15, 25, 2.5, 1],
  // Übungsbibliothek (v2.18) – [Name, Gruppe, Aufwärmsätze, Wdh min, Wdh max, Steigerung, Körpergewicht]
  ['Kurzhantel-Bankdrücken', 'Brust', 2, 6, 10, 2],
  ['Schrägbankdrücken (Langhantel)', 'Brust', 2, 6, 10, 2.5],
  ['Negativbankdrücken', 'Brust', 1, 6, 10, 2.5],
  ['Butterfly (Maschine)', 'Brust', 0, 10, 15, 2.5],
  ['Kurzhantel-Flys', 'Brust', 0, 10, 15, 2],
  ['Liegestütze', 'Brust', 0, 10, 20, 2.5, 1],
  ['Dips', 'Brust', 0, 6, 12, 2.5, 1],
  ['Klimmzüge', 'Rücken', 0, 5, 10, 2.5, 1],
  ['Chin-ups', 'Rücken', 0, 5, 10, 2.5, 1],
  ['Latzug eng', 'Rücken', 1, 8, 12, 2.5],
  ['Langhantelrudern', 'Rücken', 2, 6, 10, 2.5],
  ['Kurzhantelrudern einarmig', 'Rücken', 1, 8, 12, 2],
  ['Kabelrudern', 'Rücken', 1, 8, 12, 2.5],
  ['T-Bar-Rudern', 'Rücken', 2, 6, 10, 2.5],
  ['Kreuzheben', 'Rücken', 3, 3, 6, 5],
  ['Rumänisches Kreuzheben', 'Beine', 2, 6, 10, 2.5],
  ['Hyperextensions', 'Rücken', 0, 10, 15, 2.5, 1],
  ['Face Pulls', 'Schultern', 0, 12, 20, 2.5],
  ['Shrugs (Langhantel)', 'Rücken', 1, 8, 12, 2.5],
  ['Schulterdrücken (Langhantel)', 'Schultern', 2, 5, 8, 2.5],
  ['Schulterdrücken (Kurzhantel)', 'Schultern', 2, 6, 10, 2],
  ['Arnold Press', 'Schultern', 1, 8, 12, 2],
  ['Seitheben (Maschine)', 'Schultern', 0, 12, 20, 2.5],
  ['Frontheben', 'Schultern', 0, 10, 15, 1],
  ['Reverse Butterfly', 'Schultern', 0, 12, 20, 2.5],
  ['Aufrechtes Rudern', 'Schultern', 1, 10, 15, 2.5],
  ['Langhantel-Curls', 'Bizeps', 1, 8, 12, 2.5],
  ['Kurzhantel-Curls', 'Bizeps', 0, 8, 12, 1],
  ['Hammercurls (Kurzhantel)', 'Bizeps', 0, 8, 12, 1],
  ['SZ-Curls', 'Bizeps', 1, 8, 12, 2.5],
  ['Konzentrationscurls', 'Bizeps', 0, 10, 15, 1],
  ['Kabelcurls', 'Bizeps', 0, 10, 15, 2.5],
  ['Trizepsdrücken (Seil)', 'Trizeps', 0, 10, 15, 2.5],
  ['French Press (SZ)', 'Trizeps', 1, 8, 12, 2.5],
  ['Enges Bankdrücken', 'Trizeps', 2, 6, 10, 2.5],
  ['Trizeps-Kickbacks', 'Trizeps', 0, 10, 15, 1],
  ['Trizepsstrecken über Kopf (Kurzhantel)', 'Trizeps', 0, 10, 15, 2],
  ['Kniebeuge', 'Beine', 3, 5, 8, 2.5],
  ['Frontkniebeuge', 'Beine', 3, 5, 8, 2.5],
  ['Hackenschmidt-Kniebeuge', 'Beine', 2, 8, 12, 5],
  ['Bulgarian Split Squats', 'Beine', 1, 8, 12, 2],
  ['Ausfallschritte', 'Beine', 0, 10, 12, 2],
  ['Beinbeuger liegend', 'Beine', 1, 10, 15, 2.5],
  ['Hip Thrust', 'Beine', 2, 8, 12, 5],
  ['Goblet Squat', 'Beine', 1, 10, 15, 2],
  ['Step-ups', 'Beine', 0, 10, 12, 2],
  ['Wadenheben stehend', 'Beine', 1, 10, 15, 5],
  ['Wadenheben sitzend', 'Beine', 1, 12, 20, 2.5],
  ['Plank', 'Core', 0, 30, 60, 5, 1],
  ['Seitstütz', 'Core', 0, 20, 45, 5, 1],
  ['Beinheben hängend', 'Core', 0, 10, 15, 2.5, 1],
  ['Russian Twists', 'Core', 0, 15, 25, 2.5, 1],
  ['Kabel-Crunches', 'Core', 0, 12, 20, 2.5],
  ['Bauchmaschine', 'Core', 0, 12, 20, 2.5],
];
// Später ergänzte Übungen: werden bei bestehenden Daten einmalig hinzugefügt bzw. wieder eingeblendet
// Einseitige Varianten: links und rechts getrennt tracken
const UNI_BASE = [
  ['Bayesian Cable Curls', 'einarmig'], ['Preacher Curls', 'einarmig'], ['Hammer Cable Curls', 'einarmig'], ['Kurzhantel-Curls', 'einarmig'],
  ['Hammercurls (Kurzhantel)', 'einarmig'], ['Kabelcurls', 'einarmig'], ['Trizepsdrücken Überkopf (Kabel)', 'einarmig'], ['Trizepsdrücken (Seil)', 'einarmig'],
  ['Trizeps-Kickbacks', 'einarmig'], ['Trizepsstrecken über Kopf (Kurzhantel)', 'einarmig'], ['Seitheben Kurzhantel', 'einarmig'], ['Seitheben (Kabel)', 'einarmig'],
  ['Frontheben', 'einarmig'], ['Schulterdrücken (Kurzhantel)', 'einarmig'], ['Schulterdrücken (Maschine)', 'einarmig'], ['Kurzhantel-Bankdrücken', 'einarmig'],
  ['Brustpresse (Maschine)', 'einarmig'], ['Cable Chest Flys', 'einarmig'], ['Breites Rudern (Maschine)', 'einarmig'], ['Kabelrudern', 'einarmig'], ['Lat Cable Pulldown', 'einarmig'],
  ['Beinstrecker', 'einbeinig'], ['Beinbeuger', 'einbeinig'], ['Beinbeuger liegend', 'einbeinig'], ['Beinpresse schräg', 'einbeinig'], ['Calf Press', 'einbeinig'],
  ['Wadenheben stehend', 'einbeinig'], ['Hip Thrust', 'einbeinig'], ['Rumänisches Kreuzheben', 'einbeinig'],
];
const UNI_VARIANTS = [];
for (const [b, sfx] of UNI_BASE) { const r = EX.find(x => x[0] === b); if (r) { const n = `${b} · ${sfx}`; EX.push([n, r[1], Math.min(r[2], 1), r[3], r[4], Math.min(r[5], 2.5)]); UNI_VARIANTS.push(n); } }
export const UNI_NAMES = new Set([...UNI_VARIANTS, 'Kurzhantelrudern einarmig', 'Konzentrationscurls', 'Bulgarian Split Squats', 'Ausfallschritte', 'Step-ups']);

const ADDED = [
  { id: 'ex-2026-12-unilateral', names: UNI_VARIANTS },
  { id: 'ex-2026-12-crunch-bench', names: ['Bankdrücken', 'Crunches'] },
  { id: 'ex-2026-12-library', names: [
  'Kurzhantel-Bankdrücken',
  'Schrägbankdrücken (Langhantel)',
  'Negativbankdrücken',
  'Butterfly (Maschine)',
  'Kurzhantel-Flys',
  'Liegestütze',
  'Dips',
  'Klimmzüge',
  'Chin-ups',
  'Latzug eng',
  'Langhantelrudern',
  'Kurzhantelrudern einarmig',
  'Kabelrudern',
  'T-Bar-Rudern',
  'Kreuzheben',
  'Rumänisches Kreuzheben',
  'Hyperextensions',
  'Face Pulls',
  'Shrugs (Langhantel)',
  'Schulterdrücken (Langhantel)',
  'Schulterdrücken (Kurzhantel)',
  'Arnold Press',
  'Seitheben (Maschine)',
  'Frontheben',
  'Reverse Butterfly',
  'Aufrechtes Rudern',
  'Langhantel-Curls',
  'Kurzhantel-Curls',
  'Hammercurls (Kurzhantel)',
  'SZ-Curls',
  'Konzentrationscurls',
  'Kabelcurls',
  'Trizepsdrücken (Seil)',
  'French Press (SZ)',
  'Enges Bankdrücken',
  'Trizeps-Kickbacks',
  'Trizepsstrecken über Kopf (Kurzhantel)',
  'Kniebeuge',
  'Frontkniebeuge',
  'Hackenschmidt-Kniebeuge',
  'Bulgarian Split Squats',
  'Ausfallschritte',
  'Beinbeuger liegend',
  'Hip Thrust',
  'Goblet Squat',
  'Step-ups',
  'Wadenheben stehend',
  'Wadenheben sitzend',
  'Plank',
  'Seitstütz',
  'Beinheben hängend',
  'Russian Twists',
  'Kabel-Crunches',
  'Bauchmaschine'] },
];
const PLANS = [
  ['Push', '#fb923c', ['Incline Chest Press (Kurzhantel)', 'Brustpresse (Maschine)', 'Cable Chest Flys', 'Schulterdrücken (Maschine)', 'Seitheben Kurzhantel', 'Seitheben (Kabel)', 'Trizepsdrücken Überkopf (Kabel)', 'Trizepsdrücken V-Bar']],
  ['Pull', '#60a5fa', ['Lat Cable Pulldown', 'Breites Rudern (Maschine)', 'Cable Lat-Pullover', 'Shrugs (Kurzhantel)', 'Bayesian Cable Curls', 'Preacher Curls', 'Hammer Cable Curls']],
  ['Beine', '#c084fc', ['Beinpresse schräg', 'Beinstrecker', 'Beinbeuger', 'Abduktoren', 'Adduktoren', 'Calf Press']],
];
export const MODES = {
  cut: { label: 'Cut', color: '#60a5fa', desc: 'Kaloriendefizit · Fett verlieren, Muskeln halten' },
  maintain: { label: 'Maintain', color: '#a3e635', desc: 'Erhaltung · Gewicht halten' },
  bulk: { label: 'Bulk', color: '#fb923c', desc: 'Überschuss · Muskeln aufbauen' },
};
/** Nur echte Farbwerte übernehmen (#hex) – z. B. aus importierten Backups; sonst Standardfarbe */
export const safeColor = (c, def = '#5d6575') => typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : def;
const DEF_CFG = { warm: 0, sets: 3, repMin: 8, repMax: 12, kg: null, step: 2.5, rest: null };

function normalize(d) {
  if (!d || typeof d !== 'object') d = {};
  d.exercises = Array.isArray(d.exercises) ? d.exercises : [];
  d.workouts = Array.isArray(d.workouts) ? d.workouts : [];
  d.bw = Array.isArray(d.bw) ? d.bw : [];
  d.settings = Object.assign({ rest: 90 }, d.settings);
  // Backup ohne Versionsangabe, aber mit Daten ab v2 (Ernährung/Pläne/Ziele): nicht als Altbestand behandeln
  if (!d.v && (Array.isArray(d.plans) || (d.food && typeof d.food === 'object') || (d.goals && typeof d.goals === 'object'))) d.v = 2;
  if (!d.v || d.v < 2) {
    const byName = n => d.exercises.find(e => e.name.toLowerCase() === n.toLowerCase());
    const keep = new Set();
    for (const [name, group, warm, repMin, repMax, step, bw] of EX) {
      let e = byName(name);
      if (!e) { e = { id: uid(), name, group }; d.exercises.push(e); }
      Object.assign(e, { group, hidden: false, cfg: { ...DEF_CFG, warm, repMin, repMax, step, ...(bw ? { kg: 0 } : {}) } });
      keep.add(e.id);
    }
    d.exercises.forEach(e => {
      if (e.group === 'Eigene') e.group = 'Sonstige';
      else if (!keep.has(e.id)) e.hidden = true;   // alte Standardübungen ausblenden (Verlauf bleibt erhalten)
    });
    d.plans = PLANS.map(([name, color, names]) => ({ id: uid(), name, color, ex: names.map(n => byName(n).id) }));
    d.week = {}; d.overrides = {};
    d.food = { log: {}, foods: {}, recent: [], fav: [] };
    d.goals = { kcal: 2000, p: 140, c: 220, f: 70, fib: 30 };
    d.v = 2;
  }
  d.exercises.forEach(e => { e.cfg = Object.assign({}, DEF_CFG, e.cfg); if (!GROUPS.includes(e.group)) e.group = 'Sonstige'; });
  d.plans = Array.isArray(d.plans) ? d.plans : [];
  d.plans.forEach((p, i) => { p.color = safeColor(p.color, COLORS[i % COLORS.length]); if (!Array.isArray(p.ex)) p.ex = []; });
  d.week = d.week || {}; d.overrides = d.overrides || {};
  d.food = Object.assign({ log: {}, foods: {}, recent: [], fav: [], supp: {} }, d.food);
  d.food.supp = d.food.supp || {};
  d.goals = Object.assign({ kcal: 2000, p: 140, c: 220, f: 70, fib: 30 }, d.goals);
  // Ernährungs-Modi (ab v2.5): eigene Ziele je Modus, Verlauf welcher Modus ab wann galt
  if (!d.goalModes) { d.goalModes = { cut: { ...d.goals }, maintain: { ...d.goals }, bulk: { ...d.goals } }; }
  for (const m of Object.keys(MODES)) d.goalModes[m] = Object.assign({ ...d.goals }, d.goalModes[m]);
  if (!Array.isArray(d.modeHist) || !d.modeHist.length) d.modeHist = [{ from: '2000-01-01', mode: 'maintain' }];
  d.cardio = Array.isArray(d.cardio) ? d.cardio : [];
  d.body = Object.assign({ height: null, age: null, sex: null }, d.body);
  // ab v2.21: Schritte, Körpermaße, Mahlzeiten-Vorlagen, Deload
  d.steps = d.steps && typeof d.steps === 'object' ? d.steps : {};
  d.measures = Array.isArray(d.measures) ? d.measures : [];
  d.templates = Array.isArray(d.templates) ? d.templates : [];
  d.deloads = Array.isArray(d.deloads) ? d.deloads : [];
  d.settings = Object.assign({ stepGoal: 10000, theme: 'dark', lastBackup: 0, reviewSeen: '' }, d.settings);
  d.mig = Array.isArray(d.mig) ? d.mig : [];
  for (const m of ADDED) {
    if (d.mig.includes(m.id)) continue;
    for (const name of m.names) {
      const [, group, warm, repMin, repMax, step, bw] = EX.find(x => x[0] === name);
      let e = d.exercises.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (!e) { e = { id: uid(), name, group }; d.exercises.push(e); }
      Object.assign(e, { group, hidden: false, cfg: { ...DEF_CFG, ...(e.cfg || {}), warm, repMin, repMax, step, ...(bw && e.cfg?.kg == null ? { kg: 0 } : {}) } });
    }
    d.mig.push(m.id);
  }
  // einseitig: links/rechts tracken – nur einmalig markieren, danach in den Übungseinstellungen abschaltbar
  if (!d.mig.includes('uni-flag-2026-12')) { for (const e of d.exercises) if (UNI_NAMES.has(e.name)) e.uni = true; d.mig.push('uni-flag-2026-12'); }
  if (d.active && !Array.isArray(d.active.entries)) d.active = null;
  return d;
}

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
export let S = normalize(load());
/** Änderungszähler: steigt bei jedem save() – Ansichten erkennen daran, ob sich Daten geändert haben */
export let rev = 0;
let saveT = 0, saveFailed = false, lastLen = 0, lastStr = null;
/** Sofort schreiben. Bei jedem Fehlschlag (z. B. Speicher voll) Ereignis auslösen, nach Erfolg Entwarnung. */
export function flush() {
  clearTimeout(saveT); saveT = 0;
  try {
    const str = JSON.stringify(S);
    try { localStorage.setItem(KEY, str); }
    catch (e) { if (!hasBackup()) throw e; dropBackup(); localStorage.setItem(KEY, str); }   // aktuelle Daten gehen vor der Import-Sicherung
    lastLen = str.length; lastStr = str;
    if (saveFailed) { saveFailed = false; window.dispatchEvent(new CustomEvent('lift-save-ok')); }
    return true;
  } catch (e) { saveFailed = true; window.dispatchEvent(new CustomEvent('lift-save-failed')); return false; }
}
/** Speichern entprellt (250 ms): viele Eingaben kurz hintereinander serialisieren den Zustand nur einmal */
export function save() { rev++; if (!saveT) saveT = setTimeout(flush, 250); return true; }
export const savePending = () => !!saveT;
export const saveOk = () => !saveFailed;
// Beim Verlassen/Verbergen der App sofort schreiben, damit nichts verloren geht
const flushNow = () => { if (saveT) flush(); };
// Ein anderes Fenster (z. B. Safari neben der Home-Bildschirm-App) hat die Daten geändert → Hinweis zum Neuladen
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue != null && e.newValue !== lastStr) window.dispatchEvent(new CustomEvent('lift-external-change')); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
window.addEventListener('pagehide', flushNow);
window.addEventListener('beforeunload', flushNow);
/** Belegter lokaler Speicher (Zeichen ≈ Bytes; Browser erlauben meist ca. 5 Mio. Zeichen) */
export function storageUsed() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (k === KEY && lastLen && !saveT ? lastLen : k === BAK ? bakSize() : (localStorage.getItem(k) || '').length); } } catch (e) {}
  return n;
}
export const STORAGE_QUOTA = 5e6;
const BAK = KEY + '.bak';
let bakLen = null;   // Länge der Import-Sicherung (zwischengespeichert)
const bakSize = () => { if (bakLen == null) { try { bakLen = (localStorage.getItem(BAK) || '').length; } catch (e) { bakLen = 0; } } return bakLen; };
export const hasBackup = () => bakSize() > 0;
/** Gesamten Zustand ersetzen (Import). Vorher alten Stand unter lift.v1.bak sichern. */
export function replaceAll(data) {
  try { const b = JSON.stringify(S); localStorage.setItem(BAK, b); bakLen = b.length; } catch (e) { return false; }
  S = normalize(data); rev++; return flush();
}
/** Import rückgängig: gesicherten Stand zurückholen */
export function restoreBackup() {
  let d; try { d = JSON.parse(localStorage.getItem(BAK)); } catch (e) { d = null; }
  if (!d) return false;
  S = normalize(d); rev++;
  if (!flush()) return false;
  try { localStorage.removeItem(BAK); } catch (e) {} bakLen = 0;
  return true;
}
export function dropBackup() { try { localStorage.removeItem(BAK); } catch (e) {} bakLen = 0; }
flush();
try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch (e) {}

/** Gemeinsame Rekord-Schwelle für Live-Banner, XP und Monatsrückblick */
export const beatsPR = (v, best) => best != null && best > 0 && v > best + 0.01;

// ---- Training ----
export const exById = id => S.exercises.find(e => e.id === id);
export const exName = id => (exById(id) || {}).name || 'Gelöschte Übung';
export const planById = id => S.plans.find(p => p.id === id);
export const sortedW = () => S.workouts.slice().sort((a, b) => b.start - a.start);
export const work = sets => sets.filter(s => !s.w);
export const e1rm = (kg, r) => r <= 1 ? kg : kg * (1 + r / 30);
/** Einseitige Sätze: kg/reps = linke Seite, kgR/repsR = rechte Seite */
export const isUni = s => !!s && s.repsR != null && s.repsR !== '';
export const setE1 = s => Math.max(e1rm(s.kg, s.reps), isUni(s) ? e1rm(s.kgR, s.repsR) : 0);   // stärkere Seite
export const setVol = s => s.kg * s.reps + (isUni(s) ? s.kgR * s.repsR : 0);                    // beide Seiten
export const setReps = s => isUni(s) ? Math.min(s.reps, s.repsR) : s.reps;                       // schwächere Seite
export const setKg = s => isUni(s) ? Math.max(s.kg, s.kgR) : s.kg;
export const setTxt = (s, fk) => isUni(s) ? `L ${fk(s.kg)}×${s.reps} / R ${fk(s.kgR)}×${s.repsR}` : `${fk(s.kg)} × ${s.reps}`;
export const volume = w => w.entries.reduce((n, e) => n + work(e.sets).reduce((m, s) => m + setVol(s), 0), 0);
export const workSetCount = w => w.entries.reduce((n, e) => n + work(e.sets).length, 0);

/** Arbeitssätze der letzten Einheit dieser Übung */
export function lastSets(exId) {
  for (const w of sortedW()) {
    const en = w.entries.find(e => e.exId === exId);
    if (en) { const ws = work(en.sets); if (ws.length) return ws; }
  }
  return null;
}
/** Vorschlag zur Steigerung: alle Sätze am oberen Wiederholungsziel → Gewicht erhöhen */
export function suggestion(exId) {
  const ex = exById(exId); if (!ex) return null;
  const c = ex.cfg, last = lastSets(exId);
  if (!last) return c.kg ? { kg: c.kg, reps: c.repMin } : null;
  if (last.every(s => setReps(s) >= c.repMax)) return { kg: Math.max(...last.map(setKg)) + c.step, reps: c.repMin, up: true };
  return null;
}
export const planFor = key => {
  const o = S.overrides[key];
  if (o !== undefined) return o === 'rest' ? null : (planById(o) || null);
  const p = S.week[wdIdx(fromKey(key))];
  return p ? (planById(p) || null) : null;
};
export const workoutsOn = key => S.workouts.filter(w => dk(new Date(w.start)) === key);

// ---- Ernährung ----
export const NK = ['kcal', 'p', 'c', 'sug', 'f', 'good', 'bad', 'fib'];
export const dayEntries = key => S.food.log[key] || [];
export function sumN(entries) {
  const t = {}; NK.forEach(k => t[k] = 0);
  entries.forEach(e => NK.forEach(k => t[k] += (e.n && e.n[k]) || 0));
  return t;
}
// Supplemente: pro Tag abhakbar; ihre Nährwerte werden zur Tagessumme addiert
// Omega-3: 25 kcal ≈ 2,8 g Fett (9 kcal/g), vollständig ungesättigt
export const SUPPS = [
  { id: 'creatine', label: 'Kreatin', n: {} },
  { id: 'omega3', label: 'Omega-3', n: { kcal: 25, f: 25 / 9, good: 25 / 9 } },
  { id: 'magnesium', label: 'Magnesium', n: {} },
  { id: 'zinc', label: 'Zink', n: {} },
  { id: 'vitd', label: 'Vitamin D', n: {} },
];
export const suppOn = key => S.food.supp[key] || {};
/** Tagessumme: Mahlzeiten + abgehakte Supplemente */
export function dayTotals(key) {
  const t = sumN(dayEntries(key)), on = suppOn(key);
  for (const x of SUPPS) if (on[x.id]) for (const k in x.n) t[k] += x.n[k];
  return t;
}
/** Nährwerte pro 100 g auf eine Menge umrechnen (fehlende Werte zählen als 0) */
export function scaleN(n100, g) { const o = {}; NK.forEach(k => o[k] = ((n100 && n100[k]) || 0) * g / 100); return o; }

// ---- Ernährungs-Modi ----
/** Modus, der an einem Tag galt */
export function modeOn(key) {
  let m = 'maintain';
  for (const h of S.modeHist.slice().sort((a, b) => a.from.localeCompare(b.from))) if (h.from <= key) m = h.mode;
  return m;
}
export const goalsFor = key => S.goalModes[modeOn(key)];
/** Modus ab heute wechseln (frühere Tage behalten ihren Modus) */
export function setModeFrom(key, mode) {
  S.modeHist = S.modeHist.filter(h => h.from < key);
  if (modeOn(key) !== mode) S.modeHist.push({ from: key, mode });
  save();
}
