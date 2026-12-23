// Gamification: XP, Level, Serien und Erfolge – alles wird aus den echten Daten berechnet
// (nichts kann „verloren“ gehen; Formeln gelten rückwirkend).
import { S, rev, sortedW, work, volume, e1rm, setE1, beatsPR, dayEntries, dayTotals, goalsFor, suppList, suppOn, exById } from './store.js';
import { coverage, MKEYS } from './muscles.js';
import { dk, addDays, fromKey, monday } from './util.js';

// ---- XP-Regeln ----
export const XP_RULES = [
  ['Arbeitssatz', 10], ['Krafttraining abgeschlossen', 20], ['Neuer Rekord (1RM)', 50],
  ['Cardio-Minute', 1], ['Tag mit Ernährung eingetragen', 10], ['Protein-Ziel erreicht', 20],
  ['Kalorien im Ziel (±10 %)', 20], ['Alle Supplemente abgehakt', 10], ['Körpergewicht eingetragen', 5],
  ['Schrittziel erreicht', 15], ['Körpermaße eingetragen', 10],
];
export const MAX_LEVEL = 100;
/** Gesamt-XP für ein Level. Bis Level 20 wie bisher (0, 100, 300, 600 …),
 *  danach wächst der Abstand langsamer: +1.900 XP, +40 XP je weiterem Level. Level 100 ≈ 300.600 XP. */
export function xpForLevel(L) {
  if (L <= 20) return 50 * L * (L - 1);
  const n = L - 20; return 19000 + 1900 * n + 20 * n * (n + 1);
}
export function levelOf(xp) { let L = 1; while (L < MAX_LEVEL && xpForLevel(L + 1) <= xp) L++; return L; }
export const LEVEL_TITLES = ['Einsteiger', 'Anfänger', 'Aufsteiger', 'Regelmäßig', 'Engagiert', 'Fortgeschritten', 'Athlet', 'Kraftpaket', 'Eiserner Wille', 'Stahlkörper',
  'Gym-Veteran', 'Kraftmeister', 'Elite', 'Titan', 'Koloss', 'Herkules', 'Champion', 'Großmeister', 'Mythos', 'Legende', 'Unsterblich'];
export const levelTitle = L => LEVEL_TITLES[L >= MAX_LEVEL ? 20 : Math.min(19, Math.floor((L - 1) / 5))];
/** Ränge mit eigener Farbe */
export const RANKS = [
  { min: 1, name: 'Grün', c: ['#a3e635', '#22d3ee'] }, { min: 10, name: 'Bronze', c: ['#f0b47a', '#a8692f'] },
  { min: 25, name: 'Silber', c: ['#f1f5f9', '#94a3b8'] }, { min: 50, name: 'Gold', c: ['#fde047', '#d97706'] },
  { min: 75, name: 'Platin', c: ['#a7f3d0', '#38bdf8'] }, { min: 100, name: 'Diamant', c: ['#f5d0fe', '#818cf8'] },
];
export const rankOf = L => RANKS.filter(r => L >= r.min).pop();

/** Rekorde: Einheiten, in denen das geschätzte 1RM einer Übung alle früheren übertrifft */
// Zwischengespeichert: Trainings werden nur angehängt, gefiltert oder ersetzt – Referenz + Länge erkennen jede Änderung
let prCache = null, prRef = null, prLen = -1;
function prList() {
  if (prCache && prRef === S.workouts && prLen === S.workouts.length) return prCache;
  const best = {}, prs = [];
  for (const w of sortedW().slice().reverse()) {
    for (const e of w.entries) {
      const ws = work(e.sets); if (!ws.length) continue;
      const v = Math.max(...ws.map(setE1));
      if (beatsPR(v, best[e.exId])) prs.push({ exId: e.exId, at: w.start, v });
      if (best[e.exId] === undefined || v > best[e.exId]) best[e.exId] = v;
    }
  }
  prRef = S.workouts; prLen = S.workouts.length;
  return (prCache = { prs, best });
}
export const bestE1rm = exId => prList().best[exId];

function dayKeys() {
  const ks = new Set(Object.keys(S.food.log).filter(k => S.food.log[k].length));
  Object.keys(S.food.supp || {}).forEach(k => ks.add(k));
  S.workouts.forEach(w => ks.add(dk(new Date(w.start))));
  (S.cardio || []).forEach(c => ks.add(dk(new Date(c.start))));
  return [...ks];
}
const allSupps = k => { const l = suppList(k), on = suppOn(k); return l.length > 0 && l.every(x => on[x.id]); };
const activeOn = k => S.workouts.some(w => dk(new Date(w.start)) === k) || (S.cardio || []).some(c => dk(new Date(c.start)) === k);
const loggedOn = k => dayEntries(k).length > 0;
const sickOn = k => (S.sick || []).includes(k);
/** Serie: aufeinanderfolgende Tage bis heute (heute darf noch offen sein) */
// skip: Tage, die eine Serie überbrücken, ohne mitzuzählen (Krankheitstage bei der Trainingsserie)
const noSkip = () => false;
function streak(test, skip = noSkip) {
  let d = new Date(), n = 0;
  if (!test(dk(d))) d = addDays(d, -1);
  for (let guard = 0; guard < 4000; guard++) {
    const k = dk(d);
    if (test(k)) n++; else if (!skip(k)) break;
    d = addDays(d, -1);
  }
  return n;
}
function bestStreak(test, keys, skip = noSkip) {
  const ok = [...new Set(keys.filter(test))].sort(); let best = 0, run = 0, prev = null;
  for (const k of ok) {
    let linked = false;
    if (prev) { let d = addDays(fromKey(prev), 1), g = 0; while (dk(d) < k && skip(dk(d)) && g++ < 4000) d = addDays(d, 1); linked = dk(d) === k; }
    run = linked ? run + 1 : 1; best = Math.max(best, run); prev = k;
  }
  return best;
}

// ---- Erfolge ----
// [id, Kategorie, Titel, Beschreibung, Stufe (1 Bronze … 5 Diamant), Icon, Wert-Funktion, Ziel, geheim?]
export const ACH_CATS = ['Training', 'Rekorde', 'Volumen', 'Cardio', 'Schritte', 'Ernährung', 'Supplemente', 'Körper', 'Serien', 'Muskeln', 'Level', 'Sammler', 'Geheim'];
const T = 'Training', R = 'Rekorde', V = 'Volumen', C = 'Cardio', ST = 'Schritte', E = 'Ernährung', SU = 'Supplemente', K = 'Körper', SE = 'Serien', MU = 'Muskeln', L = 'Level', SA = 'Sammler', G = 'Geheim';
const ACH = [
  // Training
  ['first', T, 'Erster Schritt', 'Erstes Krafttraining abgeschlossen', 1, 'dumbbell', g => g.workouts, 1],
  ['w10', T, 'Dranbleiber', '10 Krafttrainings', 1, 'dumbbell', g => g.workouts, 10],
  ['w25', T, 'Gewohnheitstier', '25 Krafttrainings', 1, 'dumbbell', g => g.workouts, 25],
  ['w50', T, 'Gym-Stammgast', '50 Krafttrainings', 2, 'dumbbell', g => g.workouts, 50],
  ['w100', T, 'Eisenfresser', '100 Krafttrainings', 3, 'dumbbell', g => g.workouts, 100],
  ['w250', T, 'Hantelheld', '250 Krafttrainings', 4, 'dumbbell', g => g.workouts, 250],
  ['w500', T, 'Lebenswerk', '500 Krafttrainings', 5, 'dumbbell', g => g.workouts, 500],
  ['sets500', T, 'Satz für Satz', '500 Arbeitssätze', 1, 'check', g => g.sets, 500],
  ['sets2500', T, 'Satzsammler', '2.500 Arbeitssätze', 2, 'check', g => g.sets, 2500],
  ['sets10k', T, 'Zehntausend', '10.000 Arbeitssätze', 4, 'check', g => g.sets, 10000],
  ['reps10k', T, 'Wiederholungstäter', '10.000 Wiederholungen', 2, 'bolt', g => g.reps, 10000],
  ['reps50k', T, 'Unermüdlich', '50.000 Wiederholungen', 4, 'bolt', g => g.reps, 50000],
  ['ex10', T, 'Neugierig', '10 verschiedene Übungen trainiert', 1, 'search', g => g.exUsed, 10],
  ['ex25', T, 'Vielseitig', '25 verschiedene Übungen trainiert', 2, 'search', g => g.exUsed, 25],
  ['ex50', T, 'Übungs-Enzyklopädie', '50 verschiedene Übungen trainiert', 3, 'search', g => g.exUsed, 50],
  ['week5', T, 'Fünf-Tage-Woche', '5 Krafttrainings in einer Woche', 2, 'cal', g => g.maxWeek, 5],
  ['week6', T, 'Kein Ruhetag', '6 Krafttrainings in einer Woche', 3, 'cal', g => g.maxWeek, 6],
  ['wk4', T, 'Ein Monat Routine', '4 Wochen am Stück mind. 3 Trainings', 2, 'cal', g => g.bestWeeks, 4],
  ['wk12', T, 'Ein Quartal Disziplin', '12 Wochen am Stück mind. 3 Trainings', 3, 'cal', g => g.bestWeeks, 12],
  ['wk26', T, 'Halbjahres-Maschine', '26 Wochen am Stück mind. 3 Trainings', 4, 'cal', g => g.bestWeeks, 26],
  ['wk52', T, 'Ein ganzes Jahr', '52 Wochen am Stück mind. 3 Trainings', 5, 'crown', g => g.bestWeeks, 52],
  // Rekorde
  ['pr1', R, 'Rekordjäger', 'Ersten persönlichen Rekord aufgestellt', 1, 'up', g => g.prs, 1],
  ['pr10', R, 'Stärker als gestern', '10 persönliche Rekorde', 2, 'up', g => g.prs, 10],
  ['pr25', R, 'Fortschritt pur', '25 persönliche Rekorde', 2, 'up', g => g.prs, 25],
  ['pr50', R, 'Rekordmaschine', '50 persönliche Rekorde', 3, 'up', g => g.prs, 50],
  ['pr100', R, 'Grenzensprenger', '100 persönliche Rekorde', 4, 'up', g => g.prs, 100],
  ['pr250', R, 'Unaufhaltsamer Fortschritt', '250 persönliche Rekorde', 5, 'trophy', g => g.prs, 250],
  ['bench1', R, 'Eigengewicht gedrückt', 'Bankdrücken: geschätztes 1RM ≥ Körpergewicht', 3, 'trophy', g => g.rel.bench, 1],
  ['bench100', R, 'Dreistellig', 'Bankdrücken: geschätztes 1RM 100 kg', 4, 'trophy', g => g.big.bench, 100],
  ['squat15', R, 'Starke Basis', 'Kniebeuge: geschätztes 1RM ≥ 1,5 × Körpergewicht', 3, 'trophy', g => g.rel.squat, 1.5],
  ['dead2', R, 'Doppeltes Gewicht', 'Kreuzheben: geschätztes 1RM ≥ 2 × Körpergewicht', 4, 'trophy', g => g.rel.dead, 2],
  ['big300', R, 'Big Three 300', 'Bankdrücken + Kniebeuge + Kreuzheben ≥ 300 kg (1RM)', 3, 'muscle', g => g.big.total, 300],
  ['big400', R, 'Big Three 400', 'Bankdrücken + Kniebeuge + Kreuzheben ≥ 400 kg (1RM)', 4, 'muscle', g => g.big.total, 400],
  ['big500', R, 'Big Three 500', 'Bankdrücken + Kniebeuge + Kreuzheben ≥ 500 kg (1RM)', 5, 'muscle', g => g.big.total, 500],
  // Volumen
  ['vol5', V, 'Ordentlich gepumpt', '5 Tonnen in einem Training', 1, 'chart', g => g.maxVol / 1000, 5],
  ['vol10', V, 'Tonnenschwer', '10 Tonnen in einem Training', 2, 'chart', g => g.maxVol / 1000, 10],
  ['vol20', V, 'Schwertransport', '20 Tonnen in einem Training', 4, 'chart', g => g.maxVol / 1000, 20],
  ['vol100', V, 'Erste 100 Tonnen', '100 Tonnen insgesamt bewegt', 1, 'chart', g => g.totalVol / 1000, 100],
  ['vol250', V, 'Schwerlast', '250 Tonnen insgesamt bewegt', 3, 'chart', g => g.totalVol / 1000, 250],
  ['vol1000', V, 'Tausend Tonnen', '1.000 Tonnen insgesamt bewegt', 4, 'chart', g => g.totalVol / 1000, 1000],
  ['vol5000', V, 'Bergversetzer', '5.000 Tonnen insgesamt bewegt', 5, 'crown', g => g.totalVol / 1000, 5000],
  // Cardio
  ['cardio1', C, 'Pulsbeschleuniger', 'Erste Cardio-Einheit', 1, 'flame', g => g.cardioN, 1],
  ['km50', C, 'Laufband-Pilger', '50 km auf dem Laufband', 1, 'flame', g => g.km, 50],
  ['km100', C, 'Hundert Kilometer', '100 km auf dem Laufband', 2, 'flame', g => g.km, 100],
  ['km250', C, 'Marathon x6', '250 km auf dem Laufband', 3, 'flame', g => g.km, 250],
  ['km500', C, 'Ultraläufer', '500 km auf dem Laufband', 4, 'flame', g => g.km, 500],
  ['cardio10', C, 'Ausdauer-Profi', '10 Stunden Cardio', 2, 'flame', g => g.cardioMin / 60, 10],
  ['cardio50', C, 'Herz aus Stahl', '50 Stunden Cardio', 4, 'flame', g => g.cardioMin / 60, 50],
  ['kick10', C, 'Kämpferherz', '10 Kickbox-Einheiten', 2, 'bolt', g => g.kick, 10],
  ['kick50', C, 'Ringveteran', '50 Kickbox-Einheiten', 3, 'bolt', g => g.kick, 50],
  // Schritte
  ['steps1', ST, 'Losgelaufen', 'Schrittziel zum ersten Mal erreicht', 1, 'steps', g => g.stepDays, 1],
  ['steps10d', ST, 'Gut zu Fuß', 'Schrittziel an 10 Tagen erreicht', 1, 'steps', g => g.stepDays, 10],
  ['steps50d', ST, 'Wandersmann', 'Schrittziel an 50 Tagen erreicht', 2, 'steps', g => g.stepDays, 50],
  ['steps100d', ST, 'Immer unterwegs', 'Schrittziel an 100 Tagen erreicht', 3, 'steps', g => g.stepDays, 100],
  ['steps20k', ST, 'Großer Ausflug', '20.000 Schritte an einem Tag', 2, 'steps', g => g.maxSteps, 20000],
  ['steps30k', ST, 'Tagesmarsch', '30.000 Schritte an einem Tag', 4, 'steps', g => g.maxSteps, 30000],
  ['stepst7', ST, 'Schritt-Woche', '7 Tage am Stück Schrittziel erreicht', 2, 'steps', g => g.bestSteps, 7],
  ['stepst30', ST, 'Schritt-Monat', '30 Tage am Stück Schrittziel erreicht', 4, 'steps', g => g.bestSteps, 30],
  ['steps1m', ST, 'Millionär', '1 Million Schritte gesamt', 3, 'steps', g => g.totalSteps, 1e6],
  ['steps5m', ST, 'Weltenbummler', '5 Millionen Schritte gesamt', 5, 'steps', g => g.totalSteps, 5e6],
  // Ernährung
  ['log1', E, 'Erster Bissen', 'Erste Mahlzeit eingetragen', 1, 'food', g => g.logDays, 1],
  ['log7', E, 'Ernährungs-Tagebuch', '7 Tage in Folge Essen eingetragen', 1, 'food', g => g.bestLog, 7],
  ['log30', E, 'Disziplin am Teller', '30 Tage in Folge Essen eingetragen', 3, 'food', g => g.bestLog, 30],
  ['log100', E, 'Kalorien-Kenner', 'An 100 Tagen Essen eingetragen', 3, 'food', g => g.logDays, 100],
  ['log365', E, 'Ein Jahr getrackt', 'An 365 Tagen Essen eingetragen', 5, 'crown', g => g.logDays, 365],
  ['prot10', E, 'Proteinprofi', '10 Tage Protein-Ziel erreicht', 2, 'food', g => g.protDays, 10],
  ['prot50', E, 'Muskelfutter', '50 Tage Protein-Ziel erreicht', 3, 'food', g => g.protDays, 50],
  ['prot100', E, 'Eiweiß-Experte', '100 Tage Protein-Ziel erreicht', 4, 'food', g => g.protDays, 100],
  ['kcal10', E, 'Punktlandung', '10 Tage Kalorien im Ziel (±10 %)', 2, 'target', g => g.kcalDays, 10],
  ['kcal50', E, 'Präzisionsesser', '50 Tage Kalorien im Ziel (±10 %)', 3, 'target', g => g.kcalDays, 50],
  ['kcal100', E, 'Kalorien-Scharfschütze', '100 Tage Kalorien im Ziel (±10 %)', 4, 'target', g => g.kcalDays, 100],
  ['fib10', E, 'Ballaststoff-Fan', '10 Tage Ballaststoffziel erreicht', 2, 'food', g => g.fibDays, 10],
  ['foods25', E, 'Vorratskammer', '25 Lebensmittel gespeichert', 1, 'barcode', g => g.foods, 25],
  ['tpl1', E, 'Meal-Prepper', 'Erste Mahlzeiten-Vorlage gespeichert', 1, 'food', g => g.tpls, 1],
  // Supplemente
  ['supp1', SU, 'Gut versorgt', 'Erster Tag mit allen Supplementen', 1, 'pill', g => g.suppDays, 1],
  ['supp7', SU, 'Wochenration', '7 Tage am Stück alle Supplemente', 1, 'pill', g => g.bestSupp, 7],
  ['supp30', SU, 'Routine-Meister', '30 Tage am Stück alle Supplemente', 3, 'pill', g => g.bestSupp, 30],
  ['supp100', SU, 'Nie vergessen', 'An 100 Tagen alle Supplemente', 4, 'pill', g => g.suppDays, 100],
  ['supp365', SU, 'Uhrwerk', 'An 365 Tagen alle Supplemente', 5, 'pill', g => g.suppDays, 365],
  // Körper
  ['bw1', K, 'Ausgangspunkt', 'Erstes Mal Körpergewicht eingetragen', 1, 'scale', g => g.bwN, 1],
  ['bw30', K, 'Waagen-Freund', '30 Mal Körpergewicht eingetragen', 2, 'scale', g => g.bwN, 30],
  ['bw100', K, 'Datenprofi', '100 Mal Körpergewicht eingetragen', 3, 'scale', g => g.bwN, 100],
  ['meas1', K, 'Maßband gezückt', 'Erste Körpermaße eingetragen', 1, 'ruler', g => g.measN, 1],
  ['meas10', K, 'Genau hingeschaut', '10 Mal Körpermaße eingetragen', 2, 'ruler', g => g.measN, 10],
  ['lost2', K, 'Es geht los', '2 kg unter deinem Höchstgewicht', 2, 'scale', g => g.lost, 2],
  ['lost5', K, 'Sichtbarer Erfolg', '5 kg unter deinem Höchstgewicht', 3, 'scale', g => g.lost, 5],
  ['lost10', K, 'Verwandlung', '10 kg unter deinem Höchstgewicht', 4, 'scale', g => g.lost, 10],
  // Serien
  ['act7', SE, 'Eine Woche am Stück', '7 Tage in Folge aktiv', 1, 'flame', g => g.bestActive, 7],
  ['act14', SE, 'Zwei Wochen Feuer', '14 Tage in Folge aktiv', 2, 'flame', g => g.bestActive, 14],
  ['act30', SE, 'Unaufhaltsam', '30 Tage in Folge aktiv', 3, 'flame', g => g.bestActive, 30],
  ['act60', SE, 'Brennt für den Sport', '60 Tage in Folge aktiv', 4, 'flame', g => g.bestActive, 60],
  ['act100', SE, 'Hundert Tage Feuer', '100 Tage in Folge aktiv', 5, 'flame', g => g.bestActive, 100],
  // Muskeln
  ['mus12', MU, 'Breit aufgestellt', '12 Muskelgruppen in einer Woche trainiert', 1, 'muscle', g => g.maxMus, 12],
  ['musall', MU, 'Ganzkörper-Meister', 'Alle 18 Muskelgruppen in einer Woche trainiert', 3, 'muscle', g => g.maxMus, 18],
  ['deload1', MU, 'Kluge Pause', 'Erste Deload-Woche abgeschlossen', 2, 'moon', g => g.deloads, 1],
  // Level
  ['lvl5', L, 'Level 5', 'Level 5 erreicht', 1, 'star', g => g.level, 5],
  ['lvl10', L, 'Level 10', 'Level 10 erreicht · Rang Bronze', 1, 'star', g => g.level, 10],
  ['lvl20', L, 'Level 20', 'Level 20 erreicht', 2, 'star', g => g.level, 20],
  ['lvl25', L, 'Level 25', 'Level 25 erreicht · Rang Silber', 2, 'star', g => g.level, 25],
  ['lvl40', L, 'Level 40', 'Level 40 erreicht', 3, 'star', g => g.level, 40],
  ['lvl50', L, 'Level 50', 'Level 50 erreicht · Rang Gold', 3, 'star', g => g.level, 50],
  ['lvl60', L, 'Level 60', 'Level 60 erreicht', 4, 'star', g => g.level, 60],
  ['lvl75', L, 'Level 75', 'Level 75 erreicht · Rang Platin', 4, 'star', g => g.level, 75],
  ['lvl90', L, 'Level 90', 'Level 90 erreicht', 5, 'star', g => g.level, 90],
  ['lvl100', L, 'Level 100', 'Maximales Level · Rang Diamant', 5, 'crown', g => g.level, 100],
  // Sammler (zählen die übrigen Abzeichen)
  ['col10', SA, 'Sammler', '10 Abzeichen freigeschaltet', 1, 'trophy', g => g.col, 10],
  ['col25', SA, 'Vitrine', '25 Abzeichen freigeschaltet', 2, 'trophy', g => g.col, 25],
  ['col50', SA, 'Ruhmeshalle', '50 Abzeichen freigeschaltet', 3, 'trophy', g => g.col, 50],
  ['col75', SA, 'Trophäenjäger', '75 Abzeichen freigeschaltet', 4, 'trophy', g => g.col, 75],
  ['col100', SA, 'Komplettist', '100 Abzeichen freigeschaltet', 5, 'crown', g => g.col, 100],
  // Geheim
  ['early', G, 'Frühaufsteher', 'Krafttraining vor 7 Uhr begonnen', 2, 'sun', g => g.sec.early, 1, 1],
  ['late', G, 'Nachteule', 'Krafttraining nach 21 Uhr begonnen', 2, 'moon', g => g.sec.late, 1, 1],
  ['weekend', G, 'Wochenendkrieger', 'Samstag und Sonntag desselben Wochenendes trainiert', 1, 'cal', g => g.sec.weekend, 1, 1],
  ['marathon', G, 'Sitzfleisch', 'Ein Krafttraining über 2 Stunden', 2, 'dumbbell', g => g.sec.marathon, 1, 1],
  ['comeback', G, 'Comeback', 'Nach mind. 14 Tagen Pause wieder trainiert', 2, 'up', g => g.sec.comeback, 1, 1],
  ['perfect', G, 'Perfekter Tag', 'Training, Protein- und Kalorienziel, alle Supplemente und Schrittziel an einem Tag', 4, 'star', g => g.sec.perfect, 1, 1],
  ['newyear', G, 'Guter Vorsatz', 'Am 1. Januar trainiert', 3, 'gift', g => g.sec.newyear, 1, 1],
  ['xmas', G, 'Weihnachts-Gains', 'An Weihnachten (24.–26.12.) trainiert', 3, 'gift', g => g.sec.xmas, 1, 1],
];
export const ACH_COUNT = ACH.length;

const BIG = { bench: /^bankdrücken$|^bench press$/i, squat: /^kniebeuge$|^squat$|^back squat$/i, dead: /^kreuzheben$|^deadlift$/i };

/** Alles auf einmal berechnen – zwischengespeichert, bis sich Daten (save) oder der Tag ändern */
let gameCache = null, gameKey = '';
export function computeGame() {
  const key = rev + '|' + dk() + '|' + S.workouts.length;
  if (gameCache && gameKey === key) return gameCache;
  gameCache = computeGameNow(); gameKey = key;
  return gameCache;
}
function computeGameNow() {
  const ws = S.workouts, { prs, best } = prList(), keys = dayKeys();
  let xp = 0, sets = 0, reps = 0;
  const exUsed = new Set(), perWeek = {}, sec = { early: 0, late: 0, weekend: 0, marathon: 0, comeback: 0, perfect: 0, newyear: 0, xmas: 0 };
  const wsSorted = ws.slice().sort((a, b) => a.start - b.start), wDays = new Set();
  let prevStart = 0;
  for (const w of wsSorted) {
    let n = 0;
    for (const e of w.entries) { const wk = work(e.sets); n += wk.length; if (wk.length) exUsed.add(e.exId); for (const x of wk) reps += (+x.reps || 0) + (+x.repsR || 0); }
    sets += n; xp += n * 10 + 20;
    const d = new Date(w.start), h = d.getHours(), key = dk(d); wDays.add(key);
    const mk = dk(monday(d)); perWeek[mk] = (perWeek[mk] || 0) + 1;
    if (h < 7) sec.early = 1; if (h >= 21) sec.late = 1;
    if (w.end && w.end - w.start >= 120 * 60000 && w.end - w.start < 6 * 3600000) sec.marathon = 1;
    if (prevStart && w.start - prevStart >= 14 * 864e5) sec.comeback = 1;
    if (d.getMonth() === 0 && d.getDate() === 1) sec.newyear = 1;
    if (d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26) sec.xmas = 1;
    prevStart = w.start;
  }
  for (const k of wDays) { const d = fromKey(k); if (d.getDay() === 6 && wDays.has(dk(addDays(d, 1)))) sec.weekend = 1; }
  xp += prs.length * 50;
  const cardio = S.cardio || [];
  const cardioMin = cardio.reduce((a, c) => a + (c.min || 0), 0); xp += Math.round(cardioMin);
  const stepGoal = S.settings?.stepGoal || 10000, steps = S.steps || {};
  const stepOk = k => (steps[k] || 0) >= stepGoal;
  let protDays = 0, kcalDays = 0, fibDays = 0, logDays = 0, suppDays = 0;
  for (const k of keys) {
    let prot = false, kc = false;
    if (loggedOn(k)) {
      xp += 10; logDays++;
      const t = dayTotals(k), g = goalsFor(k);
      if (g.p && t.p >= g.p) { xp += 20; protDays++; prot = true; }
      if (g.kcal && Math.abs(t.kcal - g.kcal) <= g.kcal * .1) { xp += 20; kcalDays++; kc = true; }
      if (g.fib && t.fib >= g.fib) fibDays++;
    }
    const sp = allSupps(k); if (sp) { xp += 10; suppDays++; }
    if (prot && kc && (sp || !suppList(k).length) && stepOk(k) && wDays.has(k)) sec.perfect = 1;
  }
  const stepKeys = Object.keys(steps), stepDays = stepKeys.filter(stepOk).length;
  xp += stepDays * 15;
  xp += S.bw.length * 5;
  const measN = (S.measures || []).length; xp += measN * 10;
  const level = levelOf(xp);
  const vols = ws.map(volume);
  // Bestwerte der großen Grundübungen, relativ zum aktuellen Körpergewicht
  const bwSorted = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)), bwNow = bwSorted.length ? bwSorted[bwSorted.length - 1].kg : 0;
  const big = { bench: 0, squat: 0, dead: 0 };
  for (const [id, v] of Object.entries(best)) { const ex = exById(id); if (!ex) continue; for (const [k, re] of Object.entries(BIG)) if (re.test(ex.name.trim())) big[k] = Math.max(big[k], v); }
  big.total = big.bench + big.squat + big.dead;
  const rel = { bench: bwNow ? big.bench / bwNow : 0, squat: bwNow ? big.squat / bwNow : 0, dead: bwNow ? big.dead / bwNow : 0 };
  // längste Serie an Wochen mit mind. 3 Trainings
  let bestWeeks = 0;
  { // Wochen mit mind. 3 Krankheitstagen überbrücken die Serie (zählen aber nicht mit)
    const sickWk = {}; for (const k of S.sick || []) { const mk = dk(monday(fromKey(k))); sickWk[mk] = (sickWk[mk] || 0) + 1; }
    const ks = Object.keys(perWeek).filter(k => perWeek[k] >= 3).sort(); let run = 0, prev = null;
    for (const k of ks) {
      let linked = false;
      if (prev) { let d = addDays(fromKey(prev), 7), g = 0; while (dk(d) < k && (sickWk[dk(d)] || 0) >= 3 && g++ < 600) d = addDays(d, 7); linked = dk(d) === k; }
      run = linked ? run + 1 : 1; bestWeeks = Math.max(bestWeeks, run); prev = k;
    } }
  // meiste trainierte Muskelgruppen in einer Woche
  let maxMus = 0;
  { const byWeek = {}; for (const w of ws) { const mk = dk(monday(new Date(w.start))); for (const e of w.entries) { const n = work(e.sets).length; if (n) (byWeek[mk] = byWeek[mk] || []).push([exById(e.exId), n]); } }
    for (const items of Object.values(byWeek)) { const c = coverage(items); maxMus = Math.max(maxMus, MKEYS.filter(k => c[k] > 0).length); } }
  const maxBw = bwSorted.reduce((m, b) => Math.max(m, b.kg), 0);
  const today = dk();
  const g = {
    xp, level, maxLevel: level >= MAX_LEVEL, levelStart: xpForLevel(level), levelNext: xpForLevel(Math.min(MAX_LEVEL, level + 1)), title: levelTitle(level), rank: rankOf(level),
    workouts: ws.length, sets, reps, exUsed: exUsed.size, maxWeek: Math.max(0, ...Object.values(perWeek)), bestWeeks,
    prs: prs.length, big, rel, maxVol: vols.length ? Math.max(...vols) : 0, totalVol: vols.reduce((a, v) => a + v, 0),
    km: cardio.reduce((a, c) => a + (c.km || 0), 0), cardioMin, cardioN: cardio.length, kick: cardio.filter(c => c.type === 'kickbox').length,
    stepDays, maxSteps: Math.max(0, ...stepKeys.map(k => steps[k])), totalSteps: stepKeys.reduce((a, k) => a + steps[k], 0), bestSteps: bestStreak(stepOk, stepKeys),
    logDays, protDays, kcalDays, fibDays, foods: Object.keys(S.food.foods || {}).length, tpls: (S.templates || []).length, suppDays,
    bwN: S.bw.length, measN, lost: maxBw && bwNow ? Math.max(0, maxBw - bwNow) : 0,
    maxMus, deloads: (S.deloads || []).filter(d => d.to < today).length, sec,
    streaks: { active: streak(activeOn, sickOn), supp: streak(allSupps), log: streak(loggedOn) },
    bestActive: bestStreak(activeOn, keys, sickOn), bestSupp: bestStreak(allSupps, keys), bestLog: bestStreak(loggedOn, keys),
  };
  const mk = ([id, cat, title, desc, tier, icon, fn, goal, secret]) => { const v = fn(g) || 0; return { id, cat, title, desc, tier, icon, goal, secret: !!secret, value: v, unlocked: v >= goal }; };
  const base = ACH.filter(a => a[1] !== SA).map(mk);
  g.col = base.filter(a => a.unlocked).length;
  g.ach = ACH.map(a => a[1] === SA ? mk(a) : base.find(b => b.id === a[0]));
  g.unlocked = g.ach.filter(a => a.unlocked).length;
  // Tages-Quests für heute
  const tt = dayTotals(today), tg = goalsFor(today), sl = suppList(today);
  g.quests = [
    { id: 'move', label: 'Bewegung', done: activeOn(today), frac: activeOn(today) ? 1 : 0, color: '#a3e635' },
    { id: 'protein', label: 'Protein', done: tg.p ? tt.p >= tg.p : false, frac: tg.p ? Math.min(1, tt.p / tg.p) : 0, color: '#60a5fa' },
    ...(sl.length ? [{ id: 'supps', label: 'Supplemente', done: allSupps(today), frac: sl.filter(x => suppOn(today)[x.id]).length / sl.length, color: '#a78bfa' }] : []),
  ];
  return g;
}
