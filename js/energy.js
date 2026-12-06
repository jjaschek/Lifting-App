// Kalorienverbrauch schätzen (Aktivkalorien = zusätzlich zum Grundumsatz)
//
// Laufband: ACSM-Gleichungen für Gehen (< 8 km/h) und Laufen (≥ 8 km/h)
//   Gehen:  VO2 = 0,1·v + 1,8·v·Steigung + 3,5   (ml/kg/min, v in m/min)
//   Laufen: VO2 = 0,2·v + 0,9·v·Steigung + 3,5
//   kcal/min (brutto) = VO2 · kg / 1000 · 5
//   Davon wird der Grundumsatz abgezogen: Mifflin-St Jeor (Gewicht, Größe, Alter, Geschlecht),
//   ohne vollständige Körperdaten der Standardwert 3,5 ml/kg/min.
//
// Kickboxen: MET-Werte aus dem 2024 Adult Compendium (Sport, Code 15425 / 15457 / 15430)
//   locker 5,3 · normal 7,3 · intensiv 10,3 MET; kcal = MET × 3,5 × kg / 200 × min, minus Grundumsatz.
//
// Krafttraining: MET-Werte aus dem 2024 Adult Compendium of Physical Activities –
//   3,5 MET (mehrere Übungen, 8–15 Wdh., Code 02054) bis 5,8 MET (sehr dichtes Training, Code 02055).
//   Die Intensität innerhalb dieser Spanne ergibt sich aus Gewicht × Wiederholungen pro Minute
//   im Verhältnis zum Körpergewicht. Die Dauer ist die echte Trainingszeit; ist sie unplausibel
//   (z. B. nachträglich eingetragen), wird sie aus Sätzen, Wiederholungen und Pausen geschätzt.
//   Aktivkalorien = MET-Verbrauch minus Grundumsatz. Grobe Schätzung – Pausen und Tempo beeinflussen den echten Wert stark.

import { S, exById, work } from './store.js';
import { dk } from './util.js';

export const DEFAULT_KG = 75;

/** Körpergewicht an einem Tag (letzter Eintrag bis dahin, sonst erster Eintrag, sonst Standard) */
export function bwOn(key = dk()) {
  const l = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d));
  let v = null; for (const b of l) { if (b.d <= key) v = b.kg; }
  return v ?? (l[0] ? l[0].kg : null);
}
export const hasBody = () => !!(S.body && S.body.height && S.body.age && S.body.sex);

/** Grundumsatz in kcal pro Minute */
export function restPerMin(kg) {
  const b = S.body || {};
  if (b.height && b.age && b.sex) {
    const bmr = 10 * kg + 6.25 * b.height - 5 * b.age + (b.sex === 'w' ? -161 : 5);
    return bmr / 1440;
  }
  return 3.5 * kg / 1000 * 5;
}

/** Laufband-Einheit: { min, kmh, incline } → { kcal, km, gross } */
export function cardioCalc(s, kg) {
  kg = kg || DEFAULT_KG;
  const v = (s.kmh || 0) * 1000 / 60, g = (s.incline || 0) / 100, min = s.min || 0;
  const vo2 = s.kmh >= 8 ? 0.2 * v + 0.9 * v * g + 3.5 : 0.1 * v + 1.8 * v * g + 3.5;
  const grossMin = vo2 * kg / 1000 * 5;
  const active = Math.max(0, grossMin - restPerMin(kg)) * min;
  return { kcal: Math.round(active), gross: Math.round(grossMin * min), km: Math.round((s.kmh || 0) * min / 60 * 100) / 100 };
}

export const KICK_LEVELS = {
  light: { label: 'Locker', met: 5.3, desc: 'Technik, ruhiges Tempo, Anfänger' },
  normal: { label: 'Normal', met: 7.3, desc: 'Typisches Kickbox-Training' },
  hard: { label: 'Intensiv', met: 10.3, desc: 'Hohes Tempo, Pratzen, Sparring' },
};
/** Kickboxen: { min, level } → { kcal } */
export function kickCalc(s, kg) {
  kg = kg || DEFAULT_KG;
  const met = (KICK_LEVELS[s.level] || KICK_LEVELS.normal).met, min = s.min || 0;
  const gross = met * 3.5 * kg / 200 * min;
  return { kcal: Math.max(0, Math.round(gross - restPerMin(kg) * min)), gross: Math.round(gross), km: 0, met };
}
/** Beliebige Cardio-Einheit berechnen */
export const anyCardioCalc = (s, kg) => s.type === 'kickbox' ? kickCalc(s, kg) : cardioCalc(s, kg);

const TUT = 4;                 // Sekunden pro Wiederholung
const MET_LOW = 3.5, MET_HIGH = 5.8, DENS_HIGH = 6; // DENS = kg bewegte Last pro Minute je kg Körpergewicht

/** Geschätzte Dauer aus Sätzen: Wiederholungen × 4 s + Pause (Aufwärmsätze 45 s) */
export function setBasedMin(entries) {
  let sec = 0;
  for (const e of entries) {
    const rest = exById(e.exId)?.cfg?.rest || S.settings.rest || 90;
    for (const s of e.sets) sec += ((+s.reps || 0) + (+s.repsR || 0)) * TUT + (s.w ? 45 : rest);
  }
  return sec / 60;
}
/** Krafttraining → Aufschlüsselung { kcal, min, estimated, vol, met, sets, bodyKg } */
export function strengthDetail(entries, bodyKg, actualMin) {
  const known = !!bodyKg; bodyKg = bodyKg || DEFAULT_KG;
  const vol = entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (+s.kg || 0) * (+s.reps || 0) + (+s.kgR || 0) * (+s.repsR || 0), 0), 0);
  const sets = entries.reduce((a, e) => a + e.sets.length, 0);
  const est = setBasedMin(entries);
  if (!est) return { kcal: 0, min: 0, estimated: true, vol, met: MET_LOW, sets, bodyKg, known };
  const real = actualMin && actualMin >= est * 0.5 && actualMin <= est * 2.5;
  const min = real ? actualMin : est;
  const met = MET_LOW + (MET_HIGH - MET_LOW) * Math.min(1, vol / min / bodyKg / DENS_HIGH);
  const gross = met * 3.5 * bodyKg / 200 * min;            // kcal = MET × 3,5 × kg / 200 × min
  return { kcal: Math.max(0, Math.round(gross - restPerMin(bodyKg) * min)), min, estimated: !real, vol, met, sets, bodyKg, known };
}
/** Krafttraining → Aktivkalorien. entries: [{exId, sets:[{kg, reps, w?}]}], actualMin: echte Dauer */
export const strengthCalc = (entries, bodyKg, actualMin) => strengthDetail(entries, bodyKg, actualMin).kcal;
/** Gespeichertes Training → kcal (immer mit der aktuellen Formel berechnet) */
export const workoutDetail = w => strengthDetail(w.entries, bwOn(dk(new Date(w.start))), (w.end - w.start) / 60000);
export const workoutKcal = w => workoutDetail(w).kcal;

/** Aktivkalorien eines Tages: Kraft + Cardio */
export function burnedOn(key) {
  const strength = S.workouts.filter(w => dk(new Date(w.start)) === key).reduce((a, w) => a + workoutKcal(w), 0);
  const cardio = (S.cardio || []).filter(c => dk(new Date(c.start)) === key).reduce((a, c) => a + (c.kcal || 0), 0);
  return { strength, cardio, total: strength + cardio };
}
