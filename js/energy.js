// Kalorienverbrauch schätzen (Aktivkalorien = zusätzlich zum Grundumsatz)
//
// Laufband: ACSM-Gleichungen für Gehen (< 8 km/h) und Laufen (≥ 8 km/h)
//   Gehen:  VO2 = 0,1·v + 1,8·v·Steigung + 3,5   (ml/kg/min, v in m/min)
//   Laufen: VO2 = 0,2·v + 0,9·v·Steigung + 3,5
//   kcal/min (brutto) = VO2 · kg / 1000 · 5
//   Davon wird der Grundumsatz abgezogen: Mifflin-St Jeor (Gewicht, Größe, Alter, Geschlecht),
//   ohne vollständige Körperdaten der Standardwert 3,5 ml/kg/min.
//
// Krafttraining: mechanische Arbeit aus Gewicht × Wiederholungen × Bewegungsweg,
//   bei ca. 10 % Wirkungsgrad der Muskulatur, plus Grundaufwand je Wiederholung (Körper stabilisieren/bewegen).
//   Das ist eine grobe Schätzung – echte Werte schwanken stark je nach Pausen, Tempo und Übung.

import { S, exById, work } from './store.js';
import { dk } from './util.js';
import { animFor } from './anim.js';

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

// Bewegungsweg der Last pro Wiederholung in Metern (grob, je Bewegungsmuster)
const ROM = { bayesian: .45, preacher: .4, hammercable: .4, tricepsoverhead: .45, pushdown: .35, lateraldb: .55, lateralcable: .55, shoulderpress: .5, widerow: .45, pullover: .6, shrugs: .1, pulldown: .55, inclinepress: .45, cablefly: .6, chestpress: .45, legext: .4, legcurl: .4, abductor: .25, adductor: .25, legpress: .35, calfpress: .08 };
const EFF = 0.10;

/** Krafttraining: Sätze mit {kg, reps} (Aufwärmsätze zählen mit) → kcal */
export function strengthCalc(entries, bodyKg) {
  bodyKg = bodyKg || DEFAULT_KG;
  let kcal = 0;
  for (const e of entries) {
    const ex = exById(e.exId), rom = ROM[animFor(ex)] ?? .45;
    for (const s of e.sets) {
      const kg = +s.kg || 0, reps = +s.reps || 0;
      kcal += kg * reps * 9.81 * rom / EFF / 4184;   // Arbeit der Last
      kcal += reps * 0.1 * bodyKg / 70;              // Grundaufwand je Wiederholung
    }
  }
  return Math.round(kcal);
}
/** Gespeichertes Training → kcal (bei älteren Trainings nachträglich berechnet) */
export const workoutKcal = w => w.kcal ?? strengthCalc(w.entries, bwOn(dk(new Date(w.start))));

/** Aktivkalorien eines Tages: Kraft + Cardio */
export function burnedOn(key) {
  const strength = S.workouts.filter(w => dk(new Date(w.start)) === key).reduce((a, w) => a + workoutKcal(w), 0);
  const cardio = (S.cardio || []).filter(c => dk(new Date(c.start)) === key).reduce((a, c) => a + (c.kcal || 0), 0);
  return { strength, cardio, total: strength + cardio };
}
