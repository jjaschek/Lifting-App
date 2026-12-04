// Gamification: XP, Level, Serien und Erfolge – alles wird aus den echten Daten berechnet
// (nichts kann „verloren“ gehen; Formeln gelten rückwirkend).
import { S, sortedW, work, volume, e1rm, dayEntries, dayTotals, goalsFor, SUPPS, suppOn } from './store.js';
import { dk, addDays, fromKey, monday } from './util.js';

// ---- XP-Regeln ----
export const XP_RULES = [
  ['Arbeitssatz', 10], ['Krafttraining abgeschlossen', 20], ['Neuer Rekord (1RM)', 50],
  ['Cardio-Minute', 1], ['Tag mit Ernährung eingetragen', 10], ['Protein-Ziel erreicht', 20],
  ['Kalorien im Ziel (±10 %)', 20], ['Alle Supplemente abgehakt', 10], ['Körpergewicht eingetragen', 5],
];
/** Gesamt-XP, die für ein Level nötig sind: 0, 100, 300, 600, 1000, … */
export const xpForLevel = L => 50 * L * (L - 1);
export function levelOf(xp) { let L = 1; while (xpForLevel(L + 1) <= xp) L++; return L; }
export const LEVEL_TITLES = ['Einsteiger', 'Anfänger', 'Aufsteiger', 'Regelmäßig', 'Engagiert', 'Fortgeschritten', 'Athlet', 'Kraftpaket', 'Eiserner Wille', 'Legende'];
export const levelTitle = L => LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((L - 1) / 2))];

/** Rekorde: Einheiten, in denen das geschätzte 1RM einer Übung alle früheren übertrifft */
function prList() {
  const best = {}, prs = [];
  for (const w of sortedW().slice().reverse()) {
    for (const e of w.entries) {
      const ws = work(e.sets); if (!ws.length) continue;
      const v = Math.max(...ws.map(s => e1rm(s.kg, s.reps)));
      if (best[e.exId] !== undefined && v > best[e.exId] + 0.01) prs.push({ exId: e.exId, at: w.start, v });
      if (best[e.exId] === undefined || v > best[e.exId]) best[e.exId] = v;
    }
  }
  return { prs, best };
}
export const bestE1rm = exId => prList().best[exId];

function dayKeys() {
  const ks = new Set(Object.keys(S.food.log).filter(k => S.food.log[k].length));
  Object.keys(S.food.supp || {}).forEach(k => ks.add(k));
  S.workouts.forEach(w => ks.add(dk(new Date(w.start))));
  (S.cardio || []).forEach(c => ks.add(dk(new Date(c.start))));
  return [...ks];
}
const allSupps = k => SUPPS.every(x => suppOn(k)[x.id]);
const activeOn = k => S.workouts.some(w => dk(new Date(w.start)) === k) || (S.cardio || []).some(c => dk(new Date(c.start)) === k);
const loggedOn = k => dayEntries(k).length > 0;
/** Serie: aufeinanderfolgende Tage bis heute (heute darf noch offen sein) */
function streak(test) {
  let d = new Date(), n = 0;
  if (!test(dk(d))) d = addDays(d, -1);
  while (test(dk(d))) { n++; d = addDays(d, -1); }
  return n;
}
function bestStreak(test, keys) {
  const ok = new Set(keys.filter(test)); let best = 0;
  for (const k of ok) { if (ok.has(dk(addDays(fromKey(k), -1)))) continue; let n = 0, d = fromKey(k); while (ok.has(dk(d))) { n++; d = addDays(d, 1); } best = Math.max(best, n); }
  return best;
}

// ---- Erfolge ----  [id, Titel, Beschreibung, Stufe (1 Bronze, 2 Silber, 3 Gold), Icon, Wert-Funktion, Ziel]
const ACH = [
  ['first', 'Erster Schritt', 'Erstes Krafttraining abgeschlossen', 1, 'dumbbell', g => g.workouts, 1],
  ['w10', 'Dranbleiber', '10 Krafttrainings', 1, 'dumbbell', g => g.workouts, 10],
  ['w50', 'Gym-Stammgast', '50 Krafttrainings', 2, 'dumbbell', g => g.workouts, 50],
  ['w100', 'Eisenfresser', '100 Krafttrainings', 3, 'dumbbell', g => g.workouts, 100],
  ['pr1', 'Rekordjäger', 'Ersten persönlichen Rekord aufgestellt', 1, 'up', g => g.prs, 1],
  ['pr10', 'Stärker als gestern', '10 persönliche Rekorde', 2, 'up', g => g.prs, 10],
  ['pr50', 'Rekordmaschine', '50 persönliche Rekorde', 3, 'up', g => g.prs, 50],
  ['vol10', 'Tonnenschwer', '10 Tonnen in einem Training bewegt', 2, 'chart', g => g.maxVol / 1000, 10],
  ['vol250', 'Schwerlast', '250 Tonnen insgesamt bewegt', 3, 'chart', g => g.totalVol / 1000, 250],
  ['km50', 'Laufband-Pilger', '50 km auf dem Laufband', 1, 'flame', g => g.km, 50],
  ['km250', 'Marathon x6', '250 km auf dem Laufband', 3, 'flame', g => g.km, 250],
  ['cardio10', 'Ausdauer-Profi', '10 Stunden Cardio', 2, 'flame', g => g.cardioMin / 60, 10],
  ['kick10', 'Kämpferherz', '10 Kickbox-Einheiten', 2, 'flame', g => g.kick, 10],
  ['act7', 'Eine Woche am Stück', '7 Tage in Folge aktiv', 1, 'cal', g => g.bestActive, 7],
  ['act30', 'Unaufhaltsam', '30 Tage in Folge aktiv', 3, 'cal', g => g.bestActive, 30],
  ['supp7', 'Gut versorgt', '7 Tage alle Supplemente', 1, 'check', g => g.bestSupp, 7],
  ['supp30', 'Routine-Meister', '30 Tage alle Supplemente', 3, 'check', g => g.bestSupp, 30],
  ['log7', 'Ernährungs-Tagebuch', '7 Tage in Folge Essen eingetragen', 1, 'food', g => g.bestLog, 7],
  ['prot10', 'Proteinprofi', '10 Tage Protein-Ziel erreicht', 2, 'food', g => g.protDays, 10],
  ['lvl5', 'Level 5', 'Level 5 erreicht', 2, 'star', g => g.level, 5],
  ['lvl10', 'Level 10', 'Level 10 erreicht', 3, 'star', g => g.level, 10],
];

/** Alles auf einmal berechnen */
export function computeGame() {
  const ws = S.workouts, { prs } = prList(), keys = dayKeys();
  let xp = 0, sets = 0;
  for (const w of ws) { const n = w.entries.reduce((a, e) => a + work(e.sets).length, 0); sets += n; xp += n * 10 + 20; }
  xp += prs.length * 50;
  const cardio = S.cardio || [];
  const cardioMin = cardio.reduce((a, c) => a + (c.min || 0), 0); xp += Math.round(cardioMin);
  let protDays = 0;
  for (const k of keys) {
    if (loggedOn(k)) {
      xp += 10;
      const t = dayTotals(k), g = goalsFor(k);
      if (g.p && t.p >= g.p) { xp += 20; protDays++; }
      if (g.kcal && Math.abs(t.kcal - g.kcal) <= g.kcal * .1) xp += 20;
    }
    if (allSupps(k)) xp += 10;
  }
  xp += S.bw.length * 5;
  const level = levelOf(xp);
  const vols = ws.map(volume);
  const g = {
    xp, level, levelStart: xpForLevel(level), levelNext: xpForLevel(level + 1), title: levelTitle(level),
    workouts: ws.length, sets, prs: prs.length, maxVol: vols.length ? Math.max(...vols) : 0, totalVol: vols.reduce((a, v) => a + v, 0),
    km: cardio.reduce((a, c) => a + (c.km || 0), 0), cardioMin, kick: cardio.filter(c => c.type === 'kickbox').length, protDays,
    streaks: { active: streak(activeOn), supp: streak(allSupps), log: streak(loggedOn) },
    bestActive: bestStreak(activeOn, keys), bestSupp: bestStreak(allSupps, keys), bestLog: bestStreak(loggedOn, keys),
  };
  g.ach = ACH.map(([id, title, desc, tier, icon, fn, goal]) => { const v = fn(g); return { id, title, desc, tier, icon, goal, value: v, unlocked: v >= goal }; });
  g.unlocked = g.ach.filter(a => a.unlocked).length;
  // Tages-Quests für heute
  const today = dk(), tt = dayTotals(today), tg = goalsFor(today);
  g.quests = [
    { id: 'move', label: 'Bewegung', done: activeOn(today), frac: activeOn(today) ? 1 : 0, color: '#a3e635' },
    { id: 'protein', label: 'Protein', done: tg.p ? tt.p >= tg.p : false, frac: tg.p ? Math.min(1, tt.p / tg.p) : 0, color: '#60a5fa' },
    { id: 'supps', label: 'Supplemente', done: allSupps(today), frac: SUPPS.filter(x => suppOn(today)[x.id]).length / SUPPS.length, color: '#a78bfa' },
  ];
  return g;
}
