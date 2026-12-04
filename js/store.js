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
  ['Crunches', 'Core', 0, 15, 25, 2.5],
];
// Später ergänzte Übungen: werden bei bestehenden Daten einmalig hinzugefügt bzw. wieder eingeblendet
const ADDED = [{ id: 'ex-2026-12-crunch-bench', names: ['Bankdrücken', 'Crunches'] }];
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
const DEF_CFG = { warm: 0, sets: 3, repMin: 8, repMax: 12, kg: null, step: 2.5, rest: null };

function normalize(d) {
  if (!d || typeof d !== 'object') d = {};
  d.exercises = Array.isArray(d.exercises) ? d.exercises : [];
  d.workouts = Array.isArray(d.workouts) ? d.workouts : [];
  d.bw = Array.isArray(d.bw) ? d.bw : [];
  d.settings = Object.assign({ rest: 90 }, d.settings);
  if (!d.v || d.v < 2) {
    const byName = n => d.exercises.find(e => e.name.toLowerCase() === n.toLowerCase());
    const keep = new Set();
    for (const [name, group, warm, repMin, repMax, step] of EX) {
      let e = byName(name);
      if (!e) { e = { id: uid(), name, group }; d.exercises.push(e); }
      Object.assign(e, { group, hidden: false, cfg: { ...DEF_CFG, warm, repMin, repMax, step } });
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
  d.plans = d.plans || []; d.week = d.week || {}; d.overrides = d.overrides || {};
  d.food = Object.assign({ log: {}, foods: {}, recent: [], fav: [], supp: {} }, d.food);
  d.food.supp = d.food.supp || {};
  d.goals = Object.assign({ kcal: 2000, p: 140, c: 220, f: 70, fib: 30 }, d.goals);
  // Ernährungs-Modi (ab v2.5): eigene Ziele je Modus, Verlauf welcher Modus ab wann galt
  if (!d.goalModes) { d.goalModes = { cut: { ...d.goals }, maintain: { ...d.goals }, bulk: { ...d.goals } }; }
  for (const m of Object.keys(MODES)) d.goalModes[m] = Object.assign({ ...d.goals }, d.goalModes[m]);
  if (!Array.isArray(d.modeHist) || !d.modeHist.length) d.modeHist = [{ from: '2000-01-01', mode: 'maintain' }];
  d.cardio = Array.isArray(d.cardio) ? d.cardio : [];
  d.body = Object.assign({ height: null, age: null, sex: null }, d.body);
  d.mig = Array.isArray(d.mig) ? d.mig : [];
  for (const m of ADDED) {
    if (d.mig.includes(m.id)) continue;
    for (const name of m.names) {
      const [, group, warm, repMin, repMax, step] = EX.find(x => x[0] === name);
      let e = d.exercises.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (!e) { e = { id: uid(), name, group }; d.exercises.push(e); }
      Object.assign(e, { group, hidden: false, cfg: { ...DEF_CFG, ...(e.cfg || {}), warm, repMin, repMax, step, ...(name === 'Crunches' ? { kg: 0 } : {}) } });
    }
    d.mig.push(m.id);
  }
  if (d.active && !Array.isArray(d.active.entries)) d.active = null;
  return d;
}

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
export let S = normalize(load());
let warned = false;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch (e) { if (!warned) { warned = true; window.dispatchEvent(new CustomEvent('lift-save-failed')); } return false; }
}
export function replaceAll(data) { S = normalize(data); save(); }
save();
try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {}

// ---- Training ----
export const exById = id => S.exercises.find(e => e.id === id);
export const exName = id => (exById(id) || {}).name || 'Gelöschte Übung';
export const planById = id => S.plans.find(p => p.id === id);
export const sortedW = () => S.workouts.slice().sort((a, b) => b.start - a.start);
export const work = sets => sets.filter(s => !s.w);
export const e1rm = (kg, r) => r <= 1 ? kg : kg * (1 + r / 30);
export const volume = w => w.entries.reduce((n, e) => n + work(e.sets).reduce((m, s) => m + s.kg * s.reps, 0), 0);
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
  if (last.every(s => s.reps >= c.repMax)) return { kg: Math.max(...last.map(s => s.kg)) + c.step, reps: c.repMin, up: true };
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
