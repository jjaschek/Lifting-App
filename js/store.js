// Datenhaltung: alles liegt lokal im Gerät (IndexedDB, Spiegel in localStorage), mit Migration von Version 1
import { SUPP_ALL, SUPP_DEF } from './supps.js';
import { uid, dk, fromKey, wdIdx, addDays } from './util.js';

const KEY = 'lift.v1';
export const GROUPS = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Unterarme', 'Beine', 'Core', 'Sonstige'];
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
  ['Reverse Cable Flys (einarmig)', 'Schultern', 0, 12, 20, 1.25],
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
  // Zweite Erweiterung (v2.52)
  ['Bankdrücken (Multipresse)', 'Brust', 2, 6, 10, 2.5],
  ['Schrägbankdrücken (Maschine)', 'Brust', 1, 8, 12, 2.5],
  ['Kabel-Flys von unten', 'Brust', 0, 10, 15, 2.5],
  ['Kurzhantel-Pullover', 'Brust', 1, 10, 15, 2],
  ['Good Mornings', 'Rücken', 1, 8, 12, 2.5],
  ['Rack Pulls', 'Rücken', 2, 4, 8, 5],
  ['Rudern auf der Schrägbank (Kurzhantel)', 'Rücken', 1, 8, 12, 2],
  ['Invertiertes Rudern', 'Rücken', 0, 8, 15, 2.5, 1],
  ['Latzug Untergriff', 'Rücken', 1, 8, 12, 2.5],
  ['Superman', 'Rücken', 0, 12, 20, 2.5, 1],
  ['Power Clean', 'Rücken', 3, 3, 5, 2.5],
  ['Landmine Press', 'Schultern', 1, 8, 12, 2.5],
  ['Push Press', 'Schultern', 2, 4, 8, 2.5],
  ['Reverse Flys vorgebeugt (Kurzhantel)', 'Schultern', 0, 12, 20, 1],
  ['Frontheben (Kabel)', 'Schultern', 0, 10, 15, 1.25],
  ['Außenrotation (Kabel)', 'Schultern', 0, 12, 20, 1.25],
  ['Schrägbank-Curls (Kurzhantel)', 'Bizeps', 0, 8, 12, 1],
  ['Spider Curls', 'Bizeps', 0, 10, 15, 1],
  ['Reverse Curls', 'Unterarme', 0, 10, 15, 2.5],
  ['Bizepsmaschine', 'Bizeps', 0, 10, 15, 2.5],
  ['Bank-Dips', 'Trizeps', 0, 10, 15, 2.5, 1],
  ['Enge Liegestütze', 'Trizeps', 0, 8, 15, 2.5, 1],
  ['Trizepsdrücken Untergriff', 'Trizeps', 0, 10, 15, 2.5],
  ['Kniebeuge (Multipresse)', 'Beine', 2, 6, 10, 2.5],
  ['Sumo-Kniebeuge', 'Beine', 1, 10, 15, 2],
  ['Sumo-Kreuzheben', 'Beine', 3, 3, 6, 5],
  ['Trap-Bar-Kreuzheben', 'Beine', 3, 4, 8, 5],
  ['Rückwärts-Ausfallschritte', 'Beine', 0, 8, 12, 2],
  ['Nordic Curls', 'Beine', 0, 4, 8, 2.5, 1],
  ['Glute Bridge', 'Beine', 0, 12, 20, 5, 1],
  ['Kabel-Kickbacks (Gesäß)', 'Beine', 0, 12, 20, 2.5],
  ['Cable Pull-Through', 'Beine', 0, 12, 15, 2.5],
  ['Sissy Squats', 'Beine', 0, 8, 15, 2.5, 1],
  ['Beinbeuger stehend', 'Beine', 0, 10, 15, 2.5],
  ['Reverse Hyperextensions', 'Beine', 0, 12, 20, 2.5, 1],
  ['Wandsitzen', 'Beine', 0, 30, 60, 5, 1],
  ['Box Jumps', 'Beine', 0, 5, 8, 2.5, 1],
  ['Tibialis Raises', 'Beine', 0, 15, 25, 2.5, 1],
  ['Kettlebell Swings', 'Beine', 0, 12, 20, 4],
  ['Thruster', 'Beine', 2, 8, 12, 2.5],
  ['Ab Wheel', 'Core', 0, 8, 15, 2.5, 1],
  ['Knieheben hängend', 'Core', 0, 10, 15, 2.5, 1],
  ['Beinheben liegend', 'Core', 0, 10, 20, 2.5, 1],
  ['Dead Bug', 'Core', 0, 10, 16, 2.5, 1],
  ['Mountain Climbers', 'Core', 0, 20, 40, 5, 1],
  ['Bicycle Crunches', 'Core', 0, 16, 30, 2.5, 1],
  ['Sit-ups', 'Core', 0, 12, 25, 2.5, 1],
  ['Hollow Hold', 'Core', 0, 20, 45, 5, 1],
  ['Pallof Press', 'Core', 0, 10, 15, 1.25],
  ['Holzhacker (Kabel)', 'Core', 0, 10, 15, 2.5],
  ['Farmers Walk', 'Unterarme', 0, 30, 60, 4],
  ['Schlittenschieben', 'Sonstige', 1, 15, 30, 5],
  ['Dead Hang', 'Unterarme', 0, 30, 60, 5, 1],
  ['Handgelenkcurls', 'Unterarme', 0, 12, 20, 1],
  ['Reverse Handgelenkcurls', 'Unterarme', 0, 12, 20, 1],
  ['Handgelenkcurls (Kabel)', 'Unterarme', 0, 12, 20, 1.25],
  ['Handgelenkcurls hinter dem Rücken (Langhantel)', 'Unterarme', 0, 12, 20, 2.5],
  ['Fingercurls (Langhantel)', 'Unterarme', 0, 12, 20, 2.5],
  ['Reverse Curls (Kabel)', 'Unterarme', 0, 10, 15, 2.5],
  ['Zottman-Curls (Kurzhantel)', 'Unterarme', 0, 8, 12, 1],
  ['Unterarmrotation (Kurzhantel)', 'Unterarme', 0, 12, 20, 0.5],
  ['Handgelenk seitlich heben (Kurzhantel)', 'Unterarme', 0, 12, 20, 0.5],
  ['Wrist Roller', 'Unterarme', 0, 2, 4, 1.25],
  ['Handtrainer (Hand Gripper)', 'Unterarme', 0, 10, 20, 2.5],
  ['Scheiben halten (Plate Pinch)', 'Unterarme', 0, 20, 45, 1.25],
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
export const UNI_NAMES = new Set([...UNI_VARIANTS, 'Kurzhantelrudern einarmig', 'Reverse Cable Flys (einarmig)', 'Konzentrationscurls', 'Bulgarian Split Squats', 'Ausfallschritte', 'Step-ups', 'Außenrotation (Kabel)', 'Rückwärts-Ausfallschritte', 'Kabel-Kickbacks (Gesäß)', 'Beinbeuger stehend', 'Unterarmrotation (Kurzhantel)', 'Handgelenk seitlich heben (Kurzhantel)', 'Handtrainer (Hand Gripper)']);

const ADDED = [
  { id: 'ex-2026-12-forearm', keep: true, names: [
  'Reverse Handgelenkcurls',
  'Handgelenkcurls (Kabel)',
  'Handgelenkcurls hinter dem Rücken (Langhantel)',
  'Fingercurls (Langhantel)',
  'Reverse Curls (Kabel)',
  'Zottman-Curls (Kurzhantel)',
  'Unterarmrotation (Kurzhantel)',
  'Handgelenk seitlich heben (Kurzhantel)',
  'Wrist Roller',
  'Handtrainer (Hand Gripper)',
  'Scheiben halten (Plate Pinch)'] },
  // keep: gleichnamige eigene Übungen bleiben unverändert
  { id: 'ex-2026-12-more', keep: true, names: [
  'Bankdrücken (Multipresse)',
  'Schrägbankdrücken (Maschine)',
  'Kabel-Flys von unten',
  'Kurzhantel-Pullover',
  'Good Mornings',
  'Rack Pulls',
  'Rudern auf der Schrägbank (Kurzhantel)',
  'Invertiertes Rudern',
  'Latzug Untergriff',
  'Superman',
  'Power Clean',
  'Landmine Press',
  'Push Press',
  'Reverse Flys vorgebeugt (Kurzhantel)',
  'Frontheben (Kabel)',
  'Außenrotation (Kabel)',
  'Schrägbank-Curls (Kurzhantel)',
  'Spider Curls',
  'Reverse Curls',
  'Bizepsmaschine',
  'Bank-Dips',
  'Enge Liegestütze',
  'Trizepsdrücken Untergriff',
  'Kniebeuge (Multipresse)',
  'Sumo-Kniebeuge',
  'Sumo-Kreuzheben',
  'Trap-Bar-Kreuzheben',
  'Rückwärts-Ausfallschritte',
  'Nordic Curls',
  'Glute Bridge',
  'Kabel-Kickbacks (Gesäß)',
  'Cable Pull-Through',
  'Sissy Squats',
  'Beinbeuger stehend',
  'Reverse Hyperextensions',
  'Wandsitzen',
  'Box Jumps',
  'Tibialis Raises',
  'Kettlebell Swings',
  'Thruster',
  'Ab Wheel',
  'Knieheben hängend',
  'Beinheben liegend',
  'Dead Bug',
  'Mountain Climbers',
  'Bicycle Crunches',
  'Sit-ups',
  'Hollow Hold',
  'Pallof Press',
  'Holzhacker (Kabel)',
  'Farmers Walk',
  'Schlittenschieben',
  'Dead Hang',
  'Handgelenkcurls'] },
  { id: 'ex-2026-12-unilateral', names: UNI_VARIANTS },
  { id: 'ex-2026-12-revcablefly', names: ['Reverse Cable Flys (einarmig)'] },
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
// Upper/Lower: gleiche Übungen wie Push/Pull/Beine, Oberkörper und Beine je 2× pro Woche
const UL_PLAN = [
  ['Upper A', '#fb923c', ['Incline Chest Press (Kurzhantel)', 'Lat Cable Pulldown', 'Brustpresse (Maschine)', 'Breites Rudern (Maschine)', 'Seitheben Kurzhantel', 'Trizepsdrücken Überkopf (Kabel)', 'Bayesian Cable Curls']],
  ['Lower A', '#c084fc', ['Beinpresse schräg', 'Beinbeuger', 'Beinstrecker', 'Abduktoren', 'Calf Press']],
  ['Upper B', '#60a5fa', ['Schulterdrücken (Maschine)', 'Cable Lat-Pullover', 'Cable Chest Flys', 'Shrugs (Kurzhantel)', 'Seitheben (Kabel)', 'Trizepsdrücken V-Bar', 'Preacher Curls', 'Hammer Cable Curls']],
  ['Lower B', '#34d399', ['Beinbeuger', 'Beinpresse schräg', 'Adduktoren', 'Beinstrecker', 'Calf Press']],
];
const LOWER_GROUPS = new Set(['Beine', 'Core']);
/** Fügt die vier Upper/Lower-Tage als neue Pläne an. Übungen aus den eigenen Plänen, die nicht in der Vorlage
 *  stehen, werden ergänzt (Oberkörper → Upper-Tag mit weniger Übungen, Beine/Core → Lower-Tag), damit der neue Plan
 *  alles abdeckt, was die bisherigen Pläne abdecken. */
function addUpperLower(d) {
  if (d.plans.some(p => /^Upper A\b/.test(p.name))) return;
  const live = new Map(d.exercises.map(e => [e.name.toLowerCase(), e]));
  const days = UL_PLAN.map(([name, color, names]) => ({ id: uid(), name, color, ex: names.map(n => live.get(n.toLowerCase())).filter(e => e && !e.hidden).map(e => e.id) }));
  const have = new Set(days.flatMap(p => p.ex)), byId = new Map(d.exercises.map(e => [e.id, e]));
  for (const p of d.plans) for (const id of p.ex) {
    const e = byId.get(id); if (!e || have.has(id)) continue;
    const lower = LOWER_GROUPS.has(e.group), [x, y] = lower ? [days[1], days[3]] : [days[0], days[2]];
    (x.ex.length <= y.ex.length ? x : y).ex.push(id); have.add(id);
  }
  d.plans.push(...days.filter(p => p.ex.length));
}
export const MODES = {
  cut: { label: 'Cut', color: '#60a5fa', ink: 'var(--m-cut)', desc: 'Kaloriendefizit · Fett verlieren, Muskeln halten' },
  maintain: { label: 'Maintain', color: '#a3e635', ink: 'var(--m-maintain)', desc: 'Erhaltung · Gewicht halten' },
  bulk: { label: 'Bulk', color: '#fb923c', ink: 'var(--m-bulk)', desc: 'Überschuss · Muskeln aufbauen' },
  reverse: { label: 'Reverse', color: '#22d3ee', ink: 'var(--m-reverse)', desc: 'Reverse Diet · nach der Diät Kalorien Woche für Woche bis zur Erhaltung anheben' },
};
/** Nur echte Farbwerte übernehmen (#hex) – z. B. aus importierten Backups; sonst Standardfarbe */
export const safeColor = (c, def = '#5d6575') => typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : def;
const DEF_CFG = { warm: 0, sets: 3, repMin: 8, repMax: 12, kg: null, step: 2.5, rest: null };

function normalize(d) {
  if (!d || typeof d !== 'object') d = {};
  d.exercises = Array.isArray(d.exercises) ? d.exercises : [];
  d.workouts = Array.isArray(d.workouts) ? d.workouts : [];
  d.watchSeen = Array.isArray(d.watchSeen) ? d.watchSeen.filter(x => typeof x === 'string').slice(-200) : [];   // schon übernommene Einträge der Uhr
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
  d.food.suppOwn = (Array.isArray(d.food.suppOwn) ? d.food.suppOwn : []).filter(o => o && /^own[a-z0-9]+$/i.test(o.id) && typeof o.label === 'string' && o.label.trim()).map(o => ({ id: o.id, label: o.label.trim().slice(0, 30) }));
  d.food.suppHist = (Array.isArray(d.food.suppHist) ? d.food.suppHist : []).filter(h => h && typeof h.from === 'string' && Array.isArray(h.ids)).map(h => ({ from: h.from, ids: h.ids.filter(i => typeof i === 'string') }));
  if (!d.food.suppHist.some(h => h.from === '')) d.food.suppHist.unshift({ from: '', ids: SUPP_DEF.slice() });   // bis v2.55: feste Auswahl
  // Schnelleinträge (nur kcal & Makros, Flag quick): Grammzahl ist nur Platzhalter (100), damit Umrechnungen je 100 g funktionieren
  for (const l of Object.values(d.food.log || {})) if (Array.isArray(l)) for (const e of l) if (e && e.quick && !(e.g > 0)) e.g = 100;
  d.goals = Object.assign({ kcal: 2000, p: 140, c: 220, f: 70, fib: 30 }, d.goals);
  // Ernährungs-Modi (ab v2.5): eigene Ziele je Modus, Verlauf welcher Modus ab wann galt
  if (!d.goalModes) { d.goalModes = { cut: { ...d.goals }, maintain: { ...d.goals }, bulk: { ...d.goals } }; }
  if (!d.goalModes.reverse && d.goalModes.cut) d.goalModes.reverse = { ...d.goalModes.cut };   // v2.41: Reverse startet vom Diät-Niveau
  for (const m of Object.keys(MODES)) d.goalModes[m] = Object.assign({ ...d.goals }, d.goalModes[m]);
  // Reverse Diet (v2.41): Zielwert (0 = Kalorienziel von Maintain), Steigerung pro Woche, ausgesetzte Wochen je Start
  d.revCfg = Object.assign({ target: 0, step: 100, holds: {} }, d.revCfg && typeof d.revCfg === 'object' ? d.revCfg : {});
  if (![50, 100, 150].includes(d.revCfg.step)) d.revCfg.step = 100;
  if (!(d.revCfg.target >= 0)) d.revCfg.target = 0;
  const obj = o => o && typeof o === 'object' && !Array.isArray(o), KEY = /^\d{4}-\d{2}-\d{2}$/;
  if (!obj(d.revCfg.holds)) d.revCfg.holds = {};
  for (const k of Object.keys(d.revCfg.holds)) {
    const l = Array.isArray(d.revCfg.holds[k]) ? [...new Set(d.revCfg.holds[k].filter(w => Number.isInteger(w) && w >= 1 && w < 1000))] : [];
    if (KEY.test(k) && l.length) d.revCfg.holds[k] = l; else delete d.revCfg.holds[k];
  }
  // je Reverse-Phase (Starttag) festgehaltene Startwerte, Zielwert und Schritt – spätere Änderungen wirken nicht rückwirkend
  if (!obj(d.revCfg.phases)) d.revCfg.phases = {};
  for (const k of Object.keys(d.revCfg.phases)) {
    const ph = d.revCfg.phases[k], st = ph && obj(ph.start) ? ph.start : null;
    if (!KEY.test(k) || !st || !(+st.kcal > 0) || !(+ph.target > 0) || ![50, 100, 150].includes(ph.step)) { delete d.revCfg.phases[k]; continue; }
    ph.start = Object.assign({ ...d.goalModes.reverse }, st);
  }
  if (!Array.isArray(d.modeHist) || !d.modeHist.length) d.modeHist = [{ from: '2000-01-01', mode: 'maintain' }];
  d.cardio = Array.isArray(d.cardio) ? d.cardio : [];
  d.body = Object.assign({ height: null, age: null, sex: null }, d.body);
  // ab v2.21: Schritte, Körpermaße, Mahlzeiten-Vorlagen, Deload
  d.steps = d.steps && typeof d.steps === 'object' ? d.steps : {};
  d.measures = Array.isArray(d.measures) ? d.measures : [];
  d.templates = Array.isArray(d.templates) ? d.templates : [];
  // ab v2.62: Gerichte aus Zutaten, eingetragen nach Portionen { id, name, portions, items: [{ key, name, brand, g, n }] }
  d.dishes = (Array.isArray(d.dishes) ? d.dishes : []).filter(x => x && Array.isArray(x.items));
  for (const x of d.dishes) if (!(x.portions > 0)) x.portions = 1;
  d.deloads = Array.isArray(d.deloads) ? d.deloads : [];
  // Freunde (v2.43): was Freunde sehen dürfen (Zugangsdaten liegen NICHT in S, sondern nur auf dem Gerät)
  d.share = Object.assign({ train: true, pr: true, body: true, food: true }, d.share && typeof d.share === 'object' ? d.share : {});
  for (const k of ['train', 'pr', 'body', 'food']) d.share[k] = d.share[k] !== false;
  // Krankheitstage (v2.42): Datumsschlüssel, an denen statt Training krank eingetragen ist
  d.sick = Array.isArray(d.sick) ? [...new Set(d.sick.filter(k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dk(fromKey(k)) === k))].sort() : [];
  d.settings = Object.assign({ stepGoal: 10000, theme: 'dark', lastBackup: 0, reviewSeen: '' }, d.settings);
  // ab v2.30: eigene Übungsbilder im Backup mitsichern (Standard an)
  if (typeof d.settings.backupImg !== 'boolean') d.settings.backupImg = true;
  // ab v2.50: Wasser, Tagesform, Fortschrittsfotos, Scheiben, Supersätze in Plänen
  if (!obj(d.food.water)) d.food.water = {};
  if (!(d.settings.waterGoal > 0)) d.settings.waterGoal = 2500;
  if (!obj(d.ready)) d.ready = {};
  for (const k of Object.keys(d.ready)) { const r = d.ready[k]; if (!KEY.test(k) || !obj(r)) { delete d.ready[k]; continue; } r.sore = Array.isArray(r.sore) ? r.sore.filter(g => GROUPS.includes(g)) : []; if (!(r.sleep > 0 && r.sleep < 24)) delete r.sleep; }
  d.photos = Array.isArray(d.photos) ? d.photos.filter(p => obj(p) && typeof p.id === 'string' && /^photo-[a-z0-9]+$/.test(p.id) && KEY.test(p.d)) : [];
  if (!Array.isArray(d.settings.plates) || !d.settings.plates.length) d.settings.plates = [25, 20, 15, 10, 5, 2.5, 1.25];
  d.settings.plates = d.settings.plates.filter(x => x > 0 && x <= 50);
  d.mig = Array.isArray(d.mig) ? d.mig : [];
  if (!obj(d.settings.foodGrp)) d.settings.foodGrp = {};   // Lebensmittel-Gruppen: 1 = offen, 0 = zu
  for (const m of ADDED) {
    if (d.mig.includes(m.id)) continue;
    for (const name of m.names) {
      const [, group, warm, repMin, repMax, step, bw] = EX.find(x => x[0] === name);
      let e = d.exercises.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (e && m.keep && !e.hidden) continue;
      if (!e) { e = { id: uid(), name, group }; d.exercises.push(e); }
      if (UNI_NAMES.has(name) && d.mig.includes('uni-flag-2026-12')) e.uni = true;   // neue einseitige Übung: gleich links/rechts tracken
      Object.assign(e, { group, hidden: false, cfg: { ...DEF_CFG, ...(e.cfg || {}), warm, repMin, repMax, step, ...(bw && e.cfg?.kg == null ? { kg: 0 } : {}) } });
    }
    d.mig.push(m.id);
  }
  // v2.63: eigene Gruppe „Unterarme“; selbst umsortierte Übungen bleiben, wo sie sind
  if (!d.mig.includes('grp-2026-12-forearm')) {
    for (const [n, g] of [['Handgelenkcurls', 'Sonstige'], ['Dead Hang', 'Sonstige'], ['Farmers Walk', 'Sonstige'], ['Reverse Curls', 'Bizeps']]) for (const e of d.exercises) if (e.name === n && e.group === g) e.group = 'Unterarme';
    d.mig.push('grp-2026-12-forearm');
  }
  // einseitig: links/rechts tracken – nur einmalig markieren, danach in den Übungseinstellungen abschaltbar
  if (!d.mig.includes('uni-flag-2026-12')) { for (const e of d.exercises) if (UNI_NAMES.has(e.name)) e.uni = true; d.mig.push('uni-flag-2026-12'); }
  // v2.40: zusätzlicher Upper/Lower-Plan (4 Tage) aus den vorhandenen Übungen – bestehende Pläne und Wochenplan bleiben unverändert
  if (!d.mig.includes('plan-2026-12-upper-lower')) { addUpperLower(d); d.mig.push('plan-2026-12-upper-lower'); }
  d.plans.forEach(p => { if (!obj(p.ss)) p.ss = {}; });   // { Übungs-ID: true } = Supersatz mit der nächsten Übung
  if (d.active && !Array.isArray(d.active.entries)) d.active = null;
  // ab v2.30: Speicher-Revision (Abgleich localStorage-Spiegel ↔ IndexedDB)
  if (!Number.isFinite(d.srev)) d.srev = 0;
  // Generations-ID (Zeitstempel.Zufall): neu bei frischem bzw. erstmals übernommenem Zustand. Ein frisch erzeugter
  // Standardzustand gewinnt so beim Laden nie gegen einen bestehenden Bestand anderer Generation.
  if (typeof d.gen !== 'string' || !d.gen) d.gen = Date.now().toString(36) + '.' + Math.random().toString(36).slice(2, 10);
  return d;
}

// ---- Speicher: IndexedDB (lift-db) ist primär, localStorage „lift.v1“ nur Spiegel, solange er hineinpasst ----
const DB = 'lift-db', OS = 'state', BAK = KEY + '.bak';
// Marker „wo liegen die Daten“ (klein, passt immer): { idb: true, srev, gen } – solange IndexedDB genutzt wird.
// Fehlt beim Start der aktuelle Spiegel und ist IndexedDB nicht erreichbar, startet die App NICHT mit Standarddaten.
const WHERE = KEY + '.where';
const genT = g => typeof g === 'string' ? parseInt(g.split('.')[0], 36) || 0 : 0;
let db = null;
const hasIDB = () => { try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch (e) { return false; } };
/** Datenbank öffnen; hängt sie (bekannter iOS-Fehler), nach 4 s ohne IndexedDB weiter */
function openDB() {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } else if (v) v.close(); };
    setTimeout(() => fin(null), 4000);
    const open = ver => {
      const r = ver ? indexedDB.open(DB, ver) : indexedDB.open(DB);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(OS)) r.result.createObjectStore(OS); };
      r.onsuccess = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains(OS)) { const v = d.version + 1; d.close(); if (!ver) open(v); else fin(null); return; }   // DB ohne Store: anlegen
        d.onversionchange = () => { d.close(); if (db === d) db = null; }; d.onclose = () => { if (db === d) db = null; }; fin(d);
      };
      r.onerror = () => fin(null);
    };
    try { open(0); } catch (e) { fin(null); }
  });
}
/** Einzelwerte lesen (nie Fehler: [] ohne Datenbank, null bei Lesefehler) */
function idbGet(keys) {
  return new Promise(res => {
    if (!db) return res([]);
    try {
      const os = db.transaction(OS, 'readonly').objectStore(OS), out = [];
      keys.forEach((k, i) => { const r = k === '#bak' ? os.count('bak') : os.get(k); r.onsuccess = () => { out[i] = r.result; if (i === keys.length - 1) res(out); }; r.onerror = () => res(null); });
    } catch (e) { res(null); }
  });
}
/** Schreiben/Löschen in einer Transaktion (alles oder nichts); Ergebnis true/false */
function idbWrite(puts, dels = []) {
  return new Promise(res => {
    if (!db) return res(false);
    let tx;
    try {
      tx = db.transaction(OS, 'readwrite'); const os = tx.objectStore(OS);
      tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false);
      for (const [k, v] of puts) os.put(v, k);
      for (const k of dels) os.delete(k);
      if (typeof tx.commit === 'function') tx.commit();   // sofort festschreiben (wichtig beim Schließen/Neuladen der App)
    } catch (e) { try { tx && tx.abort(); } catch (x) {} res(false); }
  });
}
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const readWhere = () => { try { const w = JSON.parse(lsGet(WHERE)); return w && w.idb === true ? w : null; } catch (e) { return null; } };
/** Laden: Spiegel vorhanden → er gewinnt (er wird synchron geschrieben und ist nie älter als IndexedDB;
 *  direkte Änderungen durch Tests, Import oder andere Fenster landen so ebenfalls). Ausnahmen: Spiegel gehört zu
 *  einer anderen Generation als der Bestand in IndexedDB, oder Spiegel war abgeschaltet und der übrig gebliebene
 *  Stand ist älter (srev) → IndexedDB. Ohne Spiegel → IndexedDB.
 *  Ist IndexedDB nicht erreichbar, obwohl der Marker sagt, dass die Daten dort liegen, und gibt es keinen aktuellen
 *  Spiegel: { blocked: true } – dann wird weder mit Standarddaten gestartet noch irgendetwas geschrieben. */
async function load() {
  const where = readWhere();
  if (db) { try { db.close(); } catch (e) {} db = null; }
  if (hasIDB()) db = await openDB();
  const got = await idbGet(['meta', '#bak']);
  const down = !db || got === null;   // IndexedDB hängt, fehlt oder liefert Fehler
  const [meta, nBak] = got || [];
  // Spiegel erst nach dem Warten lesen: ab hier läuft alles bis zur ersten Speicherung ohne Unterbrechung,
  // eine direkte Änderung während des Starts (Test, anderes Fenster) wird also nicht überschrieben
  let stale = null, orphan = null;
  const fromLs = () => {
    const ls = lsGet(KEY); if (ls == null) return null;
    let d; try { d = JSON.parse(ls); } catch (e) { return null; }
    if (!d || typeof d !== 'object') return null;
    if (meta && typeof meta.gen === 'string' && typeof d.gen === 'string' && d.gen !== meta.gen) { orphan = d; return null; }   // andere Generation
    // Übergang (Bestand noch ohne Generation): Zustand, der erst nach dem letzten IndexedDB-Schreiben entstand, ist kein Spiegel davon
    if (meta && meta.mirror === false && !meta.gen && genT(d.gen) > (+meta.t || 0)) { orphan = d; return null; }
    if (meta && meta.mirror === false && typeof d.srev === 'number' && d.srev < meta.srev) { stale = d; return null; }
    if (down && where && !(d.gen === where.gen && +d.srev >= +where.srev)) { stale = d; return null; }   // Spiegel nicht aktuell
    return d;
  };
  let d = fromLs(), lost = false;
  if (!d && down && where) return { blocked: true };
  if (!d && db && !down) {
    const r = await idbGet(['S']);
    if (r === null && where) return { blocked: true };
    const str = r && r[0];
    d = fromLs();   // während des Lesens direkt geschrieben?
    if (!d && typeof str === 'string') {
      try { const x = JSON.parse(str); if (x && typeof x === 'object') d = x; } catch (e) {}
      // Marker neuer als IndexedDB: das letzte Schreiben lief beim Schließen noch und kam nicht mehr an
      if (d && where && meta && where.gen === meta.gen && +where.srev > (+meta.srev || 0)) lost = true;
    }
  }
  if (orphan && d && db && !down) { try { idbWrite([['orphan', JSON.stringify(orphan)]]); } catch (e) {} }   // verworfenen Stand zur Sicherheit aufheben
  return { d: d || stale || orphan, meta: meta || null, where, lost, bak: lsGet(BAK) != null ? 'ls' : nBak > 0 ? 'idb' : '' };
}
/** Fehlerbildschirm, wenn die Daten gerade nicht erreichbar sind; löst erst bei „Erneut versuchen“ auf */
function blockedScreen() {
  return new Promise(res => {
    const m = document.getElementById('main'); if (!m) return;
    const t = document.getElementById('title'); if (t) t.textContent = 'Lift';
    const nav = document.querySelector('nav'); if (nav) nav.style.display = 'none';   // leere Tab-Leiste ausblenden
    if (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) document.documentElement.dataset.theme = 'light';   // Theme der Daten ist noch nicht geladen
    m.innerHTML = `<div class="card" id="loadErr" role="alert" style="margin-top:28px;text-align:center;padding:22px 18px">
      <svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true" style="margin:0 auto 10px;display:block;color:var(--acc)" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><ellipse cx="24" cy="12" rx="14" ry="5"/><path d="M10 12v24c0 2.8 6.3 5 14 5s14-2.2 14-5V12M10 24c0 2.8 6.3 5 14 5s14-2.2 14-5"/></svg>
      <h2 style="margin:0 0 8px;font-size:19px">Daten nicht erreichbar</h2>
      <p style="margin:0 0 6px;line-height:1.45">Deine Daten konnten gerade nicht geladen werden. Bitte die App schließen und neu öffnen.</p>
      <p style="margin:0 0 18px;color:var(--mute);font-size:14px;line-height:1.4">Es wurde nichts verändert – deine Daten sind weiterhin gespeichert.</p>
      <button class="btn primary" id="loadReload">Neu laden</button><button class="btn ghost" id="loadRetry">Erneut versuchen</button></div>`;
    m.querySelector('#loadReload').onclick = () => location.reload();
    m.querySelector('#loadRetry').onclick = () => { m.innerHTML = '<div class="spin"></div>'; if (nav) nav.style.display = ''; res(); };
  });
}
let L = await load();
while (L.blocked) { await blockedScreen(); L = await load(); }   // nichts speichern, solange die Daten nicht geladen sind
/** Beim Start erkannt: letzte Eingaben vor dem Schließen kamen eventuell nicht mehr in IndexedDB an */
export const lostWrite = !!L.lost;
export let S = normalize(L.d);
/** Änderungszähler: steigt bei jedem save() – Ansichten erkennen daran, ob sich Daten geändert haben */
export let rev = 0;
/** Speicher-Revision: steigt bei jedem Schreiben, liegt im Zustand und in den IndexedDB-Metadaten */
let srev = Math.max(+S.srev || 0, +(L.meta && L.meta.srev) || 0, +(L.where && L.where.srev) || 0);
let saveT = 0, saveFailed = false, lastLen = 0, lastStr = null;
let mirror = true, mirrorFail = { len: 0, t: 0 };   // Spiegel aktiv? Wenn zu groß: nicht bei jeder Eingabe neu versuchen
let bakLoc = L.bak;   // Import-Sicherung: '' | 'ls' | 'idb'
const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('lift-store') : null;
/** Import-Sicherung aus localStorage nach IndexedDB verschieben (macht Platz für den Spiegel) */
function bakToIdb() {
  const b = lsGet(BAK); if (b == null || !db) return false;
  idbWrite([['bak', b]]); try { localStorage.removeItem(BAK); } catch (e) {}
  bakLoc = 'idb'; return true;
}
/** Marker synchron schreiben; passt er nicht mehr, zuerst den veralteten Spiegel opfern */
function writeWhere(my) {
  const s = JSON.stringify({ idb: true, srev: my, gen: S.gen });
  try { localStorage.setItem(WHERE, s); return; } catch (e) {}
  if (!mirror) { try { localStorage.removeItem(KEY); lastStr = null; localStorage.setItem(WHERE, s); } catch (e) {} }
}
/** Spiegel synchron schreiben; true bei Erfolg */
function writeMirror(str) {
  if (!mirror && db && str.length >= mirrorFail.len && Date.now() - mirrorFail.t < 60000) return false;
  try { localStorage.setItem(KEY, str); mirror = true; return true; } catch (e) {}
  // Platz schaffen: Import-Sicherung wandert nach IndexedDB (ohne IndexedDB: aktuelle Daten gehen vor der Sicherung)
  if (bakLoc === 'ls') { if (!bakToIdb()) dropBackup(); try { localStorage.setItem(KEY, str); mirror = true; return true; } catch (e) {} }
  mirror = false; mirrorFail = { len: str.length, t: Date.now() };
  return false;
}
const failed = () => { saveFailed = true; window.dispatchEvent(new CustomEvent('lift-save-failed')); };
const succeeded = () => { if (saveFailed) { saveFailed = false; window.dispatchEvent(new CustomEvent('lift-save-ok')); } };
/** Sofort schreiben: Spiegel synchron, IndexedDB-Transaktion wird gestartet. Roter Hinweis nur, wenn gar nichts
 *  gespeichert werden konnte (IndexedDB fehlgeschlagen und Spiegel voll); nach Erfolg Entwarnung. */
function write(extra = []) {
  clearTimeout(saveT); saveT = 0;
  let str;
  try { S.srev = ++srev; str = JSON.stringify(S); } catch (e) { failed(); return false; }
  const lsOk = writeMirror(str);
  lastLen = str.length; if (lsOk) lastStr = str;
  if (!db) { lsOk ? succeeded() : failed(); return lsOk; }
  const my = srev;
  writeWhere(my);
  idbWrite([...extra, ['S', str], ['meta', { srev: my, mirror: lsOk, t: Date.now(), gen: S.gen }]]).then(ok => {
    if (ok || lsOk) succeeded(); else failed();
    // Spiegel passt nicht mehr: veralteten Stand erst entfernen, wenn IndexedDB sicher geschrieben hat
    if (ok && !lsOk && !mirror && my === srev) { try { localStorage.removeItem(KEY); } catch (e) {} lastStr = null; }
    if (ok && !lsOk && bc) bc.postMessage({ srev: my });   // andere Fenster erfahren es sonst über das storage-Ereignis
  });
  return true;
}
export const flush = () => write();
/** Speichern entprellt (250 ms): viele Eingaben kurz hintereinander serialisieren den Zustand nur einmal */
export function save() { rev++; if (!saveT) saveT = setTimeout(flush, 250); return true; }
export const savePending = () => !!saveT;
export const saveOk = () => !saveFailed;
/** Liegt der Spiegel in localStorage (false = Daten nur in IndexedDB, weil localStorage voll ist) */
export const mirrorOn = () => mirror;
// Beim Verlassen/Verbergen der App sofort schreiben, damit nichts verloren geht
const flushNow = () => { if (saveT) flush(); };
// Ein anderes Fenster (z. B. Safari neben der Home-Bildschirm-App) hat die Daten geändert → Hinweis zum Neuladen
const external = () => window.dispatchEvent(new CustomEvent('lift-external-change'));
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue != null && e.newValue !== lastStr) external(); });
if (bc) bc.onmessage = e => { const r = e.data && +e.data.srev; if (r > 0 && r !== srev) { srev = Math.max(srev, r); external(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
window.addEventListener('pagehide', flushNow);
window.addEventListener('beforeunload', flushNow);
/** Speicherbelegung: Größe der Lift-Daten (Zeichen ≈ Bytes) und – falls der Browser es verrät – Belegung/Kontingent der Website */
export async function storageInfo() {
  let est = null;
  try { if (navigator.storage && navigator.storage.estimate) est = await navigator.storage.estimate(); } catch (e) {}
  return { data: lastLen, usage: est && +est.usage || 0, quota: est && +est.quota || 0, mirror, idb: !!db };
}
export const hasBackup = () => !!bakLoc;
/** Gesamten Zustand ersetzen (Import). Vorher alten Stand sichern: klein in lift.v1.bak (localStorage),
 *  groß (> 1 Mio. Zeichen) in IndexedDB – dort in derselben Transaktion wie der neue Stand. */
export function replaceAll(data) {
  let b; try { b = JSON.stringify(S); } catch (e) { return false; }
  let extra = [];
  const toIdb = () => { if (!db) return false; extra = [['bak', b]]; try { localStorage.removeItem(BAK); } catch (e) {} bakLoc = 'idb'; return true; };
  if (b.length > 1e6 && toIdb()) {}
  else {
    try { localStorage.setItem(BAK, b); bakLoc = 'ls'; if (db) idbWrite([], ['bak']); }
    catch (e) { if (!toIdb()) return false; }
  }
  S = normalize(data); rev++; return write(extra);
}
/** Import rückgängig: gesicherten Stand zurückholen (asynchron, die Sicherung kann in IndexedDB liegen) */
export async function restoreBackup() {
  const str = bakLoc === 'ls' ? lsGet(BAK) : bakLoc === 'idb' ? ((await idbGet(['bak'])) || [])[0] : null;
  let d; try { d = JSON.parse(str); } catch (e) { d = null; }
  if (!d || typeof d !== 'object') return false;
  S = normalize(d); rev++;
  if (!flush()) return false;
  dropBackup();
  return true;
}
export function dropBackup() { try { localStorage.removeItem(BAK); } catch (e) {} if (db) idbWrite([], ['bak']); bakLoc = ''; }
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
/** Satzarten: w = Aufwärmsatz, f = Failure (bis zum Muskelversagen, zählt als Arbeitssatz), sonst Arbeitssatz */
export const setType = s => s.w ? 'w' : s.d ? 'd' : s.f ? 'f' : 'n';   // d = Dropsatz (Gewicht sofort reduziert, ohne Pause)
/** RIR (Wiederholungen im Tank); 0 ist der Standard und wird in Texten nicht genannt */
export const rirTxt = v => v >= 5 ? '5+' : String(v || 0);
export const setTxt = (s, fk) => (isUni(s) ? `L ${fk(s.kg)}×${s.reps} / R ${fk(s.kgR)}×${s.repsR}` : `${fk(s.kg)} × ${s.reps}`) + (s.w ? '' : (s.d ? ' D' : s.f ? ' F' : '') + (s.rir ? ` (${rirTxt(s.rir)} RIR)` : ''));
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
  const main = last.filter(s => !s.d), l2 = main.length ? main : last;   // Dropsätze zählen nicht für die Steigerung
  if (l2.every(s => setReps(s) >= c.repMax)) return { kg: Math.max(...last.map(setKg)) + c.step, reps: c.repMin, up: true };
  return null;
}
// Übungssuche: Bindestriche/Leerzeichen egal, englische Begriffe finden die deutschen Namen (z. B. „t-bar row“ → T-Bar-Rudern)
const SYN = [['pull ups', ['klimmzüg']], ['pull up', ['klimmzüg']], ['pullups', ['klimmzüg']], ['pullup', ['klimmzüg']], ['chin ups', ['chin']], ['leg curl', ['beinbeuger']],
  ['leg extension', ['beinstrecker']], ['leg press', ['beinpresse']], ['chest press', ['brustpresse', 'chest press']], ['bench press', ['bankdrücken']],
  ['hip thrust', ['hip thrust', 'hüft']], ['single arm', ['einarmig']], ['one arm', ['einarmig']], ['single leg', ['einbeinig']],
  ['row', ['rudern', 'row']], ['rows', ['rudern', 'row']], ['bench', ['bank']], ['press', ['drücken', 'presse', 'press']], ['squat', ['kniebeuge', 'squat']], ['squats', ['kniebeuge', 'squat']],
  ['deadlift', ['kreuzheben']], ['romanian', ['rumänisch']], ['rdl', ['rumänisch']], ['pulldown', ['latzug', 'pulldown']], ['raise', ['heben', 'raise']], ['raises', ['heben', 'raise']],
  ['lateral', ['seitheben', 'lateral']], ['shoulder', ['schulter', 'shoulder']], ['leg', ['bein', 'leg']], ['legs', ['bein', 'leg']], ['calf', ['wade', 'calf']], ['calves', ['wade', 'calf']],
  ['lunge', ['ausfallschritt', 'lunge']], ['lunges', ['ausfallschritt', 'lunge']], ['extension', ['strecker', 'extension']], ['dumbbell', ['kurzhantel', 'dumbbell']], ['db', ['kurzhantel']],
  ['barbell', ['langhantel', 'barbell']], ['bb', ['langhantel']], ['cable', ['kabel', 'cable']], ['incline', ['schräg', 'incline']], ['decline', ['negativ', 'decline']],
  ['dips', ['dip']], ['chest', ['brust', 'chest']], ['seated', ['sitzend', 'seated', 'maschine']], ['curl', ['curl']], ['fly', ['fly', 'flys', 'butterfly']], ['flies', ['fly']], ['flys', ['fly']]];
const normQ = t => t.toLocaleLowerCase('de-DE').replace(/[-_/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Passt ein Übungsname zur Suche? Jeder Suchbegriff (ein Wort oder eine bekannte Wortgruppe wie „leg press“) muss
 *  im Namen vorkommen – direkt oder über eine deutsche Entsprechung. Längere Wortgruppen werden zuerst erkannt. */
export function exMatches(name, q) {
  const n = normQ(name), nc = n.replace(/ /g, ''), t = normQ(q); if (!t) return true;
  if (n.includes(t) || nc.includes(t.replace(/ /g, ''))) return true;
  const has = w => n.includes(w) || nc.includes(w.replace(/ /g, ''));
  let rest = ` ${t} `; const terms = [];
  for (const [en, de] of SYN) { const k = ` ${en} `; while (rest.includes(k)) { terms.push([en, ...de]); rest = rest.replace(k, ' '); } }
  for (const w of rest.trim().split(' ')) if (w) terms.push([w]);
  return terms.every(alts => alts.some(has));
}
export const planFor = key => {
  const o = S.overrides[key];
  if (o !== undefined) return o === 'rest' ? null : (planById(o) || null);
  const p = S.week[wdIdx(fromKey(key))];
  return p ? (planById(p) || null) : null;
};
export const SICK_COLOR = '#fbbf24';
export const isSick = key => S.sick.includes(key);
/** Tag als krank markieren bzw. die Markierung entfernen */
export function setSick(key, on) {
  S.sick = S.sick.filter(k => k !== key);
  if (on) { S.sick.push(key); S.sick.sort(); }
  save();
}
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
// Auswahl mit Verlauf: S.food.suppHist = [{ from, ids }] – eine Änderung gilt ab heute, frühere Tage (XP, Serien) bleiben, wie sie waren
export const suppAll = () => [...SUPP_ALL, ...S.food.suppOwn.map(o => ({ id: o.id, label: o.label, s: o.label, n: {}, own: true }))];
const suppIds = key => { let r = null; for (const h of S.food.suppHist) if (h.from <= key && (!r || h.from >= r.from)) r = h; return r ? r.ids : []; };
/** An einem Tag verfolgte Supplemente */
export const suppList = key => { const ids = suppIds(key); return suppAll().filter(x => ids.includes(x.id)); };
/** Anzeige an einem Tag: verfolgte und alle, die dort abgehakt sind */
export const suppShown = key => { const ids = suppIds(key), on = suppOn(key); return suppAll().filter(x => ids.includes(x.id) || on[x.id]); };
export function setSupps(ids, from) {
  const h = S.food.suppHist.find(x => x.from === from);
  if (h) h.ids = ids; else S.food.suppHist.push({ from, ids });
}
export const suppOn = key => S.food.supp[key] || {};
/** Tagessumme: Mahlzeiten + abgehakte Supplemente */
export function dayTotals(key) {
  const t = sumN(dayEntries(key)), on = suppOn(key);
  for (const x of SUPP_ALL) if (on[x.id]) for (const k in x.n) t[k] += x.n[k];
  return t;
}
/** Nährwerte pro 100 g auf eine Menge umrechnen (fehlende Werte zählen als 0) */
export function scaleN(n100, g) { const o = {}; NK.forEach(k => o[k] = ((n100 && n100[k]) || 0) * g / 100); for (const k in MICRO) if (n100 && n100[k] != null) o[k] = n100[k] * g / 100; return o; }
/** Mikronährstoffe: [Name, Einheit, Faktor aus Gramm, Referenzmenge pro Tag]. Referenz: Nährstoffbezugswerte der
 *  EU-Lebensmittelinformationsverordnung (Anhang XIII); Salz ist eine Obergrenze. Fehlende Angaben bleiben leer. */
export const MICRO = {
  salt: ['Salz', 'g', 1, 6], kal: ['Kalium', 'mg', 1000, 2000], ca: ['Kalzium', 'mg', 1000, 800], mg: ['Magnesium', 'mg', 1000, 375], fe: ['Eisen', 'mg', 1000, 14], zn: ['Zink', 'mg', 1000, 10],
  vc: ['Vitamin C', 'mg', 1000, 80], vd: ['Vitamin D', 'µg', 1e6, 5], vb12: ['Vitamin B12', 'µg', 1e6, 2.5],
};
/** Summe eines Tages je Mikronährstoff: { k: { v, n } } – n = Einträge mit Angabe */
export function microTotals(key) {
  const o = {}; for (const e of dayEntries(key)) for (const k in MICRO) if (e.n && e.n[k] != null) { o[k] = o[k] || { v: 0, n: 0 }; o[k].v += +e.n[k] || 0; o[k].n++; }
  return o;
}
export const waterOn = key => +S.food.water[key] || 0;

// ---- Ernährungs-Modi ----
/** Modus, der an einem Tag galt */
export function modeOn(key) {
  let m = 'maintain';
  for (const h of S.modeHist.slice().sort((a, b) => a.from.localeCompare(b.from))) if (h.from <= key) m = h.mode;
  return m;
}
/** Reverse Diet an einem Tag: Woche seit Start, heutiges Kalorienziel, Zielwert, nächste Steigerung.
 *  Jede Woche (ab Start) steigt das Ziel um „step“ kcal, bis der Zielwert (Erhaltung) erreicht ist.
 *  Ausgesetzte Wochen (holds) zählen nicht als Steigerung – frühere Tage behalten ihr Ziel. */
export function reverseInfo(key = dk()) {
  if (modeOn(key) !== 'reverse') return null;
  const h = S.modeHist.filter(x => x.from <= key).sort((a, b) => a.from.localeCompare(b.from)).pop();
  const from = h ? h.from : key, cfg = S.revCfg, ph = revPhase(from);
  const start = ph.start.kcal, target = Math.max(start, ph.target), step = ph.step;
  const week = Math.floor(Math.round((fromKey(key) - fromKey(from)) / 864e5) / 7);   // 0 = erste Woche
  const held = new Set((cfg.holds[from] || []).filter(w => w <= week));
  const steps = week + 1 - held.size, kcal = Math.min(target, start + step * steps);
  const weeks = Math.max(1, Math.ceil((target - start) / step)) + (cfg.holds[from] || []).length;
  return { from, base: ph.start, week: week + 1, weeks, kcal, start, target, step, add: kcal - start, done: kcal >= target,
    heldNow: held.has(week), next: dk(addDays(fromKey(from), 7 * (week + 1))), nextKcal: Math.min(target, kcal + step) };
}
/** Ziele eines Tages; bei Reverse Diet: Startwerte plus Steigerung (Protein bleibt, ≈ 70 % Kohlenhydrate, 30 % Fett) */
export function goalsFor(key) {
  const m = modeOn(key);
  if (m !== 'reverse') return S.goalModes[m];
  const r = reverseInfo(key), g = r.base;
  return { ...g, kcal: r.kcal, c: Math.round(g.c + r.add * .7 / 4), f: Math.round(g.f + r.add * .3 / 9) };
}
/** Reverse-Phase ab Starttag „from“: festgehaltene Werte, sonst die aktuellen Einstellungen (ältere Daten ohne Eintrag) */
export function revPhase(from) {
  return S.revCfg.phases[from] || { start: S.goalModes.reverse, target: S.revCfg.target || S.goalModes.maintain.kcal, step: S.revCfg.step };
}
/** Startwerte, die eine neue Reverse-Phase heute bekäme (Ziele des aktiven Modus) */
export function reversePreview(key = dk()) {
  if (S.revCfg.phases[key]) return S.revCfg.phases[key];
  const g = goalsFor(key);
  return { start: { kcal: g.kcal, p: g.p, c: g.c, f: g.f, fib: g.fib }, target: S.revCfg.target || S.goalModes.maintain.kcal, step: S.revCfg.step };
}
/** Reverse Diet beginnen: Start = Ziele des bisher aktiven Modus (z. B. Cut). Wurde heute schon eine Phase
 *  begonnen (z. B. versehentlich kurz zu Maintain gewechselt), bleibt deren Startwert erhalten. */
export function startReverse(key = dk()) {
  if (modeOn(key) === 'reverse') return;
  const ph = reversePreview(key);
  S.revCfg.phases[key] = { start: { ...ph.start }, target: ph.target, step: ph.step };
  S.goalModes.reverse = { ...ph.start };
  setModeFrom(key, 'reverse');
}
/** Einstellungen der laufenden Reverse-Phase ändern (wirkt auf die ganze laufende Phase, nicht auf frühere Phasen) */
export function editReverse(patch, startPatch) {
  if (startPatch) Object.assign(S.goalModes.reverse, startPatch);
  if (patch.target !== undefined) S.revCfg.target = patch.target;
  if (patch.step !== undefined) S.revCfg.step = patch.step;
  const r = reverseInfo(dk());
  if (r && S.revCfg.phases[r.from]) {
    const ph = S.revCfg.phases[r.from];
    if (startPatch) Object.assign(ph.start, startPatch);
    if (patch.target !== undefined) ph.target = patch.target || S.goalModes.maintain.kcal;
    if (patch.step !== undefined) ph.step = patch.step;
  }
  save();
}
/** Modus ab heute wechseln (frühere Tage behalten ihren Modus) */
export function setModeFrom(key, mode) {
  S.modeHist = S.modeHist.filter(h => h.from < key);
  if (modeOn(key) !== mode) S.modeHist.push({ from: key, mode });
  save();
}
