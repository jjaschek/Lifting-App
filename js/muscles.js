// Muskelgruppen: Zuordnung Übung → Muskeln, Abdeckung von Plänen/Woche, Körperkarte (SVG)
import { S, exById, work } from './store.js';
import { addDays, esc } from './util.js';

export const MUSCLES = {
  chest: 'Brust', frontdelt: 'Vordere Schulter', sidedelt: 'Seitliche Schulter', reardelt: 'Hintere Schulter',
  biceps: 'Bizeps', triceps: 'Trizeps', forearm: 'Unterarme', abs: 'Bauch', obliques: 'Seitliche Bauchmuskeln',
  traps: 'Trapez / Nacken', lats: 'Latissimus', lowerback: 'Unterer Rücken', glutes: 'Gesäß',
  quads: 'Quadrizeps', hams: 'Beinbeuger', adductors: 'Adduktoren', abductors: 'Abduktoren', calves: 'Waden',
};
export const MKEYS = Object.keys(MUSCLES);

// [Muster, Hauptmuskeln, Hilfsmuskeln] – erste passende Regel gewinnt
const RULES = [
  // v2.63
  [/wrist ?roller/i, ['forearm'], ['frontdelt']], [/zottman/i, ['forearm', 'biceps'], []], [/finger-?curl|unterarmrotation|pronation|supination|gripper|handtrainer|pinch|scheiben halten/i, ['forearm'], []],
  // v2.52
  [/tibialis/i, [], ['calves']], [/wandsitz|wall sit|sissy/i, ['quads'], ['glutes']], [/box jump/i, ['quads', 'glutes'], ['calves', 'hams']],
  [/good ?morning/i, ['hams', 'lowerback'], ['glutes']], [/rack pull/i, ['lowerback', 'traps'], ['glutes', 'hams', 'forearm', 'lats']], [/power clean|umsetzen/i, ['glutes', 'hams', 'traps'], ['quads', 'frontdelt', 'lowerback', 'forearm']],
  [/sumo.*(kreuzheben|deadlift)/i, ['glutes', 'quads', 'adductors'], ['hams', 'lowerback', 'traps', 'forearm']], [/trap-?bar/i, ['quads', 'glutes', 'hams'], ['lowerback', 'traps', 'forearm']], [/sumo/i, ['quads', 'adductors', 'glutes'], ['hams']],
  [/reverse hyper/i, ['glutes', 'lowerback'], ['hams']], [/superman/i, ['lowerback'], ['glutes', 'hams', 'reardelt']], [/nordic/i, ['hams'], ['glutes', 'calves']], [/pull-?through|kickback.*(gesäß|glute)|kettlebell swing/i, ['glutes', 'hams'], ['lowerback']],
  [/thruster/i, ['quads', 'glutes', 'frontdelt'], ['triceps', 'sidedelt', 'abs']], [/schlitten|sled/i, ['quads', 'glutes'], ['calves', 'hams']], [/farmer/i, ['forearm', 'traps'], ['abs', 'obliques', 'glutes']], [/dead hang|aushängen/i, ['forearm'], ['lats']], [/handgelenk|wrist/i, ['forearm'], []],
  [/push press/i, ['frontdelt', 'sidedelt'], ['triceps', 'quads', 'traps']], [/landmine press/i, ['frontdelt', 'chest'], ['triceps', 'abs']], [/außenrotation|external rotation/i, ['reardelt'], []], [/reverse curl/i, ['forearm', 'biceps'], []], [/bizepsmaschine|spider|schrägbank-?curl|incline.*curl/i, ['biceps'], ['forearm']],
  [/bank-?dips|bench dip/i, ['triceps'], ['chest', 'frontdelt']], [/enge liegestütz/i, ['triceps', 'chest'], ['frontdelt']], [/flys von unten/i, ['chest', 'frontdelt'], []], [/(kurzhantel|dumbbell).*pullover/i, ['chest', 'lats'], ['triceps']], [/rudern auf der schrägbank|invertiertes rudern/i, ['lats', 'traps'], ['reardelt', 'biceps']], [/latzug untergriff/i, ['lats', 'biceps'], ['reardelt']],
  [/ab wheel|bauchroller/i, ['abs'], ['obliques', 'lats']], [/dead bug|hollow|knieheben|knee raise/i, ['abs'], ['obliques']], [/mountain climber/i, ['abs'], ['obliques', 'frontdelt', 'quads']], [/bicycle/i, ['abs', 'obliques'], []], [/pallof|holzhacker|wood ?chop/i, ['obliques'], ['abs']],
  [/wade|calf/i, ['calves'], []],
  [/russian twist|seitstütz|side plank/i, ['obliques'], ['abs']],
  [/crunch|bauchmaschine|sit-?up|beinheben|leg raise/i, ['abs'], ['obliques']],
  [/plank|unterarmstütz/i, ['abs'], ['obliques', 'frontdelt']],
  [/liegestütz|push-?up/i, ['chest'], ['triceps', 'frontdelt']],
  [/dips/i, ['chest', 'triceps'], ['frontdelt']],
  [/chin-?up/i, ['lats', 'biceps'], ['traps', 'forearm']],
  [/klimmz|pull-?up/i, ['lats'], ['biceps', 'traps', 'reardelt']],
  [/face pull/i, ['reardelt'], ['traps', 'sidedelt']],
  [/reverse (cable )?(butterfly|fly)|reverse-?fly/i, ['reardelt'], ['traps']],
  [/aufrechtes rudern|upright/i, ['sidedelt', 'traps'], ['biceps']],
  [/shrug/i, ['traps'], ['forearm']],
  [/rumänisch|romanian|rdl|stiff/i, ['hams', 'glutes'], ['lowerback']],
  [/kreuzheben|deadlift/i, ['glutes', 'hams', 'lowerback'], ['quads', 'traps', 'forearm', 'lats']],
  [/hyperext|rückenstreck/i, ['lowerback'], ['glutes', 'hams']],
  [/hip thrust|glute/i, ['glutes'], ['hams']],
  [/bulgarian|ausfall|split|step-?up|lunge/i, ['quads', 'glutes'], ['adductors', 'hams']],
  [/frontkniebeuge|front squat/i, ['quads'], ['glutes', 'abs']],
  [/goblet/i, ['quads'], ['glutes', 'adductors']],
  [/hackenschmidt|hack squat/i, ['quads'], ['glutes']],
  [/kniebeuge|squat/i, ['quads', 'glutes'], ['adductors', 'lowerback']],
  [/beinpresse|leg press/i, ['quads', 'glutes'], ['adductors']],
  [/beinstrecker|leg ext/i, ['quads'], []],
  [/beinbeuger|leg curl/i, ['hams'], ['calves']],
  [/abduktor|abductor/i, ['abductors'], ['glutes']],
  [/adduktor|adductor/i, ['adductors'], []],
  [/pullover/i, ['lats'], ['triceps', 'chest']],
  [/latzug|pulldown/i, ['lats'], ['biceps', 'reardelt']],
  [/breites rudern|wide row/i, ['lats', 'traps', 'reardelt'], ['biceps']],
  [/rudern|row/i, ['lats', 'traps'], ['reardelt', 'biceps']],
  [/enges bankdr|close.?grip/i, ['triceps', 'chest'], ['frontdelt']],
  [/trizeps|triceps|french press|skull|kickback|pushdown|v-bar/i, ['triceps'], []],
  [/schrägbank|incline/i, ['chest', 'frontdelt'], ['triceps']],
  [/negativ|decline/i, ['chest'], ['triceps']],
  [/bankdr|bench|brustpresse|chest press/i, ['chest'], ['triceps', 'frontdelt']],
  [/butterfly|fly|flys|cross/i, ['chest'], ['frontdelt']],
  [/frontheben|front raise/i, ['frontdelt'], ['chest']],
  [/seitheben|lateral/i, ['sidedelt'], ['traps']],
  [/schulterdr|shoulder press|arnold|military|overhead press/i, ['frontdelt', 'sidedelt'], ['triceps', 'traps']],
  [/hammer/i, ['biceps', 'forearm'], []],
  [/curl/i, ['biceps'], ['forearm']],
];
const BY_GROUP = { Brust: ['chest'], Rücken: ['lats'], Schultern: ['sidedelt'], Bizeps: ['biceps'], Trizeps: ['triceps'], Unterarme: ['forearm'], Beine: ['quads'], Core: ['abs'] };

/** Automatische Zuordnung: { muskel: 1 (Hauptmuskel) | 0.5 (Hilfsmuskel) } */
export function autoMuscles(ex) {
  const r = RULES.find(([re]) => re.test(ex.name || ''));
  const [pri, sec] = r ? [r[1], r[2]] : [BY_GROUP[ex.group] || [], []];
  const m = {}; for (const k of sec) m[k] = .5; for (const k of pri) m[k] = 1; return m;
}
export const musclesFor = ex => (ex && ex.mus && Object.keys(ex.mus).length ? ex.mus : autoMuscles(ex || {}));

/** Abdeckung: Liste [Übung, Sätze] → { muskel: gewichtete Sätze } (Hilfsmuskeln zählen halb) */
export function coverage(items) {
  const c = {};
  for (const [ex, sets] of items) { if (!ex) continue; for (const [k, w] of Object.entries(musclesFor(ex))) c[k] = (c[k] || 0) + w * sets; }
  return c;
}
export const planCoverage = p => coverage((p?.ex || []).map(id => exById(id)).filter(Boolean).map(e => [e, e.cfg.sets || 3]));
export function weekCoverage() {
  const c = {};
  for (let i = 0; i < 7; i++) { const p = S.plans.find(x => x.id === S.week[i]); if (!p) continue; for (const [k, v] of Object.entries(planCoverage(p))) c[k] = (c[k] || 0) + v; }
  return c;
}
/** Tatsächlich trainiert: erledigte Arbeitssätze der letzten n Tage */
export function doneCoverage(days = 7) {
  const d0 = addDays(new Date(), -(days - 1)); d0.setHours(0, 0, 0, 0);
  const from = d0.getTime(), items = [];
  for (const w of S.workouts) if ((w.start || 0) >= from) for (const en of w.entries) { const n = work(en.sets).length; if (n) items.push([exById(en.exId), n]); }
  return coverage(items);
}
export const coveredCount = c => MKEYS.filter(k => (c[k] || 0) > 0).length;

// ---------------- Körperkarte ----------------
// Anatomische Formen für die linke Körperhälfte (x ≤ 50), werden gespiegelt.
// Koordinaten: Figur 100 × 200, Mittellinie x = 50.
const SIL_F = 'M50,3 C44.2,3 40.6,7.6 40.9,14 C41.1,19.2 42.6,23.4 44.6,26 L44.9,30.4 C41,32.4 36.2,33.4 32,34.7 C27.4,36.1 25.1,40 24.7,45 C24.3,52 23.5,58 22.5,64 C21.5,70 20.5,76 19.5,82 C18.6,88 18,93 17.6,98 C17.1,102 16.6,106 18,108.6 C19.6,110.6 22,109.2 22.8,106 C23.6,102.4 24.1,99 25.1,95 C26.7,88 28.5,80 29.6,73 C30.6,67 31.1,62 31.7,57.5 C32.8,66 34.3,76 35.3,86 C35.3,90.5 34.2,95 33.6,100.5 C33,108 33.4,118 34.6,128 C35.6,136 37.1,142 37.1,148 C36.7,156 36.5,166 37.3,176 L37.6,182 C36,184.6 33.6,186.4 33.8,188.6 C34.2,190.4 40.6,190.6 43.4,189.8 C44.2,187 43.8,184 43.6,181 C43.8,172 45,162 45.4,154 C45.8,148 45.3,144 45.7,140 C46.7,130 48,118 48.8,108 L50,104.5 Z';
// [Muskel, Pfad] – Muskel null = immer neutral (Sehnen, Knochenrelief)
const FRONT = [
  [null, 'M45.4,23.8 C46.2,26.6 47.4,29.4 48.6,31.8 L47.2,32 C46.1,29.8 45.1,27.2 44.6,24.6 Z'],
  ['traps', 'M44.9,29.6 C42.2,31.6 38.4,33 34.4,34.4 L42.6,33.7 C44.1,33.2 45.1,32.1 45.4,30.6 Z'],
  ['sidedelt', 'M27.2,37.4 C25.1,39.6 24.4,43.2 24.8,47.2 C25.3,49.6 26.5,51.1 27.9,52.1 C26.9,48 26.4,42.2 27.2,37.4 Z'],
  ['frontdelt', 'M34.2,34.9 C29.8,35.4 27,38.4 26.4,43.4 C26.8,47 28,49.6 29.8,50.6 C31.6,46 33.7,41.6 36.8,37.6 C36.1,36.2 35.2,35.3 34.2,34.9 Z'],
  ['chest', 'M49.4,35.6 L37.8,36.3 C35.2,38 32.8,41 31.2,45 C33.2,46 36.6,45 40.1,44.1 C43.6,43.3 47,43.4 49.4,44 Z'],
  ['chest', 'M49.4,44.7 C45,44.1 40.6,44.7 37.1,45.7 C34.1,46.7 31.9,47.6 30.9,48.7 C32.7,52.3 36.1,55.1 40.6,55.6 C44.6,56 47.6,55.1 49.4,54.1 Z'],
  ['lats', 'M33.4,47.4 C32.8,51.4 33.2,55.6 34.6,58.8 L35.9,58.1 C35.1,54.2 35.1,50.6 35.7,47.9 Z'],
  ['obliques', 'M36.4,50.6 L40,52.4 L36.6,53.6 Z M36.6,54.4 L40.6,56.2 L36.9,57.4 Z'],
  ['biceps', 'M29.5,51.6 C27.1,53.1 25.7,57.1 25.4,61.6 C25.3,65.6 26.1,69.1 27.3,71.1 C28.9,69.1 30.3,65.1 30.8,61.1 C31.2,57.1 30.7,53.6 29.5,51.6 Z'],
  ['biceps', 'M25.1,58.2 C24.3,62.2 24.2,66.6 25.3,70.6 L26.3,70.1 C25.4,66.1 25.4,62.2 25.9,58.7 Z'],
  ['forearm', 'M26.8,72.6 C24.5,74.1 22.8,78.1 22.3,83.1 C22,88 21.8,92 21.6,96 L23,96.5 C24,91 25.6,85 26.8,80 C27.6,77 27.8,74.6 26.8,72.6 Z'],
  ['forearm', 'M27.5,74.1 C27.7,79.1 26.7,85.1 25.3,91.1 C24.7,93.6 24.1,95.6 23.7,97.1 L24.9,97.4 C26.3,92.1 28.3,85.1 29.1,79.1 C29.3,76.6 28.7,74.9 27.5,74.1 Z'],
  ['abs', 'M44.3,57.2 h5.1 v7 h-5.1 Z M44.3,65.1 h5.1 v7.2 h-5.1 Z M44.3,73.2 h5.1 v7.4 h-5.1 Z M44.4,81.5 h5 v7 C49.4,91 48.4,93.6 46.8,95 C45.6,93 44.8,90.6 44.4,88 Z'],
  ['obliques', 'M43.6,56.2 C40,56.4 37.1,58 35.7,60.2 C35.7,66.2 36.3,73.2 37.3,80.2 C38.3,85.6 40.3,90.1 43.6,93.6 Z'],
  ['abductors', 'M35.5,92.2 C34.1,95.2 33.5,99.2 33.7,103.2 C34.9,104.2 36.3,103.2 37.7,101.2 C37.9,98.2 37.3,94.7 35.5,92.2 Z'],
  ['quads', 'M35.7,104.2 C34,110.2 33.9,119.2 35.1,128.2 C35.9,133.2 37.1,137.7 38.5,140.2 C39.5,134.2 39.7,124.2 39.1,116.2 C38.7,111.2 37.7,107.2 35.7,104.2 Z'],
  ['quads', 'M44.7,100.2 C41.1,102.7 39.3,108.2 39.3,116.2 C39.3,124.2 40.3,132.2 41.9,137.7 C43.5,132.2 45.1,124.2 45.5,116.2 C45.7,109.2 45.5,104.2 44.7,100.2 Z'],
  ['quads', 'M45.7,122.2 C44.5,128.2 43.5,134.2 43.1,139.7 C44.7,141.2 46.7,140.7 47.5,138.7 C47.9,134.2 47.3,128.2 45.7,122.2 Z'],
  ['adductors', 'M49.6,102.2 C47.9,103.2 46.5,106.2 45.9,110.2 C45.9,115.2 46.1,120.2 46.5,124.2 C47.9,118.2 49.1,112.2 49.6,106.2 Z'],
  [null, 'M40.2,141.2 C39.4,143.4 39.8,146 41.2,147.4 C42.6,148 44.2,147.6 45,146.4 C45.4,144.4 45,142.4 43.8,141.2 Z'],
  ['calves', 'M38.1,146.4 C36.7,152.4 36.7,160.4 37.9,167.4 L39.1,166.6 C38.7,159.4 38.7,152.4 39.3,146.6 Z'],
  [null, 'M41.4,149 C40.8,157 41.2,166 42.2,176 L43.6,176 C44.2,166 44.4,157 43.8,149 Z'],
  ['calves', 'M45.3,146.6 C46.9,152.6 47.2,160.6 46.2,168.4 L45,168.2 C45.4,160.6 45.4,152.6 45.3,146.6 Z'],
];
const BACK = [
  ['traps', 'M50,23.6 C47.6,26.8 44.2,30 37.2,34 C40.6,35.6 44.6,36.6 48,38 L50,38 Z'],
  ['traps', 'M50,38.6 L45.9,38.6 C43.1,41 41.1,43.6 40.6,46.6 C43.6,51 46.6,56 50,62.2 Z'],
  ['sidedelt', 'M27.2,37.4 C25.1,39.6 24.4,43.2 24.8,47.2 C25.3,49.6 26.5,51.1 27.9,52.1 C26.9,48 26.4,42.2 27.2,37.4 Z'],
  ['reardelt', 'M33.6,35.6 C29.6,36.6 26.7,39.6 26.2,44.1 C26.5,47.6 27.7,50.1 29.7,51.1 C31.7,46.1 34.7,41.6 38.5,38.7 C37.1,37.1 35.5,36.1 33.6,35.6 Z'],
  ['reardelt', 'M40.1,40.2 C37.1,41.6 34.7,44.1 33.7,47.6 C35.7,48.7 38.1,48.7 40.7,47.7 C40.3,45.1 40.1,42.6 40.1,40.2 Z'],
  ['lats', 'M41.1,48.9 C38.1,49.6 35.7,51.1 34.5,53.1 C34.5,60.1 35.7,68.1 37.9,75.1 C40.6,81.1 44.6,85.6 48.6,88.1 L48.6,72.1 C47.1,66.1 45.1,60.1 41.1,48.9 Z'],
  ['triceps', 'M29.9,51.6 C28.5,55.1 28.1,59.6 28.5,64.1 C28.9,67.6 29.7,70.1 30.5,71.1 C31.1,67.1 31.5,62.1 31.3,58.1 C31.2,55.1 30.7,53.1 29.9,51.6 Z'],
  ['triceps', 'M28.3,50.9 C26.1,53.1 25.1,57.1 25.1,61.6 C25.1,64.6 25.7,67.1 26.7,69.1 C27.5,66.1 27.7,61.6 27.9,57.6 C28,55.1 28.1,52.7 28.3,50.9 Z'],
  ['forearm', 'M26.7,72.6 C24.3,75.1 22.7,80.1 22.3,86.1 C22.1,90.1 21.9,93.6 21.7,96.6 L24.3,97.1 C25.5,91.1 27.1,85.1 28.1,80.1 C28.7,76.6 28.1,74.1 26.7,72.6 Z'],
  ['lowerback', 'M48.7,62.6 C46.5,65.1 45.3,70.6 45.3,76.6 C45.3,83.6 45.9,89.6 46.7,94.6 L49.4,95.6 L49.4,64.4 Z'],
  ['abductors', 'M36.5,90.1 C34.5,92.6 33.7,96.1 34.1,99.6 C36.5,98.7 39.1,96.7 41.1,94.1 C40.1,92.1 38.5,90.7 36.5,90.1 Z'],
  ['glutes', 'M41.7,94.1 C38.5,96.5 35.1,99.1 34.3,104.1 C34.1,108.1 35.5,112.1 38.7,114.1 C42.5,115.7 46.5,115.1 49.4,113.1 L49.4,98.1 C47.1,96.1 44.5,94.7 41.7,94.1 Z'],
  ['hams', 'M37.7,116.1 C35.7,122.1 35.3,129.1 36.3,136.1 C37.1,140.1 38.3,143.1 39.5,145.1 C40.7,140.1 41.7,133.1 41.9,126.1 C41.9,122.1 40.7,118.7 37.7,116.1 Z'],
  ['hams', 'M42.7,116.1 C42.7,123.1 42.5,131.1 41.5,139.1 C42.5,142.1 44.1,143.7 45.7,144.1 C46.7,138.1 47.5,131.1 47.5,124.1 C47.5,120.1 45.9,117.5 42.7,116.1 Z'],
  ['adductors', 'M49.5,114.6 C48.5,118.6 48.1,123.1 48.5,128.1 L49.7,124.1 Z'],
  ['calves', 'M38.7,148.1 C36.7,152.1 36.3,158.1 37.3,164.1 C38.3,167.1 39.7,168.7 41.3,168.9 C41.9,163.1 41.9,156.1 41.3,150.6 C40.7,149.1 39.7,148.3 38.7,148.1 Z'],
  ['calves', 'M42.5,148.7 C42.1,154.1 42.1,161.1 42.7,168.7 C44.5,168.1 45.9,165.7 46.5,162.1 C47.1,157.1 46.5,152.1 44.5,149.1 C43.9,148.7 43.1,148.5 42.5,148.7 Z'],
  ['calves', 'M39.3,169.6 C39.7,173.4 40.5,177.2 41.3,180.8 L42.7,180.8 C42.9,177.2 43.5,173.4 44.5,169.6 C42.8,170.4 41,170.4 39.3,169.6 Z'],
];
// Feine Faserlinien (rein dekorativ, über allen Muskeln)
const FIB_F = 'M48.4,38.6 Q41,39.6 33.6,44.2 M48.4,42.4 Q41.4,42.8 34.6,45.6 M48.4,48 Q41.6,47.6 33.4,48.8 M48.4,52 Q42.2,52 36,51 M30.2,38.6 Q28,44 28.6,50 M33,37.4 Q30.6,42.4 30.4,48 M28.4,55 Q27.2,62 27.6,69.4 M42.4,104.6 Q42,120 41.9,136 M37,109 Q36.6,121 38.2,136 M46.6,126 Q45.6,132 45.4,138.6 M40,60 Q39.6,72 41.6,86 M25.2,77 Q23.8,86 22.8,94';
const FIB_B = 'M48.4,28.6 Q44.4,32.4 39.6,35.4 M48.4,42 Q45.6,46 43.6,49.6 M44.2,56 Q40.4,64 38.4,74 M46.8,62 Q44.4,72 42.4,81 M30.6,38.6 Q28.6,44 29,50 M44.6,98 Q40.2,104 37,111 M47.4,100 Q44,107 41,114 M39.6,120 Q38.6,130 39.6,141 M44.8,120 Q44.8,130 44.2,140 M39.4,152 Q38.6,159 39.8,166 M44.4,152 Q44.8,159 44.2,166 M47.6,68 L47.6,90';

// Farbe nach Intensität: Hilfsmuskel (orange) → Hauptmuskel (rot)
const HEAT = [[0, [255, 176, 64]], [.5, [255, 122, 56]], [1, [255, 52, 86]]];
function heat(v) {
  const i = v <= .5 ? 0 : 1, [a, ca] = HEAT[i], [b, cb] = HEAT[i + 1], k = (v - a) / (b - a);
  return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(',')})`;
}
export const MCOL = '#ff3456';
let MID = 0;
const mirG = s => `${s}<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;

function figure(shapes, fib, vals, o, ox, label, uid) {
  const { anim, detail, tap } = o;
  let off = '', on = '', glow = '', clip = '', i = 0;
  const groups = {};
  for (const [k, d] of shapes) {
    const v = k ? Math.max(0, Math.min(1, vals[k] || 0)) : 0;
    if (!v) { off += `<path d="${d}" class="${k ? 'mo0' : 'mon'}"${tap && k ? ` data-act="musTog" data-k="${k}"` : ''}/>`; continue; }
    (groups[k] = groups[k] || { v, d: [] }).d.push(d);
  }
  for (const [k, g] of Object.entries(groups)) {
    const col = heat(g.v), dd = g.d.join(' ');
    const shape = `<path d="${dd}" fill="${col}" fill-opacity="${(.55 + .45 * g.v).toFixed(2)}" class="mo1"${tap ? ` data-act="musTog" data-k="${k}"` : ''}/>` +
      (detail ? `<path d="${dd}" fill="url(#mmShade${uid})" class="mosh"/>` : '');
    const delay = (i++ * .08).toFixed(2);
    on += anim ? `<g class="mo" style="--d:${delay}s">${mirG(shape)}</g>` : mirG(shape);
    if (detail) { glow += `<path d="${dd}" fill="${col}"/>`; clip += `<path d="${dd}"/>`; }
  }
  const glowG = detail && glow ? `<g class="mglow" filter="url(#mmBlur${uid})" opacity="${anim ? .0 : .55}">${mirG(glow)}</g>` : '';
  const shimmer = detail && anim && clip ? `<clipPath id="mmClip${uid}${ox}">${mirG(clip)}</clipPath>
    <g clip-path="url(#mmClip${uid}${ox})"><rect class="mshim" x="0" y="-40" width="100" height="36" fill="url(#mmShim${uid})" style="--d:${(i * .08 + .6).toFixed(2)}s"/></g>` : '';
  return `<g transform="translate(${ox} 0)">
    <path d="${SIL_F}" class="msil"/><path d="${SIL_F}" class="msil" transform="matrix(-1 0 0 1 100 0)"/>
    <ellipse cx="50" cy="13.6" rx="7.6" ry="9.6" class="mhead"/>
    ${glowG}<g class="moff">${mirG(off)}</g>${on}${o.detail ? `<g class="mfib">${mirG(`<path d="${fib}"/>`)}</g>` : ''}${shimmer}
    ${label ? `<text x="50" y="204" text-anchor="middle" class="mlab">${label}</text>` : ''}</g>`;
}
/** Körperkarte vorne + hinten. vals: { muskel: 0..1 }. tap: Muskeln antippbar (data-act="musTog") */
export function bodyMap(vals, { h = 200, anim = true, labels = true, tap = false } = {}) {
  const uid = ++MID, detail = h >= 110, H = labels ? 210 : 194;
  const o = { anim, detail, tap };
  const defs = detail ? `<defs>
    <filter id="mmBlur${uid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>
    <radialGradient id="mmShade${uid}" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
    <linearGradient id="mmShim${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>` : '';
  return `<svg class="mmap${anim ? ' mm' : ''}${detail ? ' mmd' : ''}" viewBox="0 0 210 ${H}" style="height:${h}px;width:${Math.round(h * 210 / H)}px" role="img" aria-label="Muskelkarte">
    ${defs}${figure(FRONT, FIB_F, vals, o, 0, labels && 'Vorne', uid)}${figure(BACK, FIB_B, vals, o, 110, labels && 'Hinten', uid)}</svg>`;
}

/** Abdeckung → Intensität 0..1 (ref = Sätze für volle Farbe) */
export const toVals = (c, ref) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v > 0 ? Math.min(1, .25 + .75 * v / ref) : 0]));

/** Balkenliste je Muskel + nicht abgedeckte Muskeln */
export function muscleBars(c, { ref = 10, unit = 'Sätze', target = null } = {}) {
  const list = MKEYS.filter(k => (c[k] || 0) > 0).sort((a, b) => c[b] - c[a]);
  const miss = MKEYS.filter(k => !(c[k] > 0));
  const max = Math.max(ref, ...list.map(k => c[k]));
  const fmt = v => (Math.round(v * 2) / 2).toLocaleString('de-DE');
  const col = v => !target ? MCOL : v < target[0] * .6 ? '#fbbf24' : v < target[0] ? '#fde047' : v <= target[1] ? '#a3e635' : '#fb923c';
  return `<div class="mbars">${list.map(k => `<div class="mbar"><span>${MUSCLES[k]}</span><i><b style="width:${(c[k] / max * 100).toFixed(1)}%;background:${col(c[k])}"></b>${target ? `<u style="left:${(target[0] / max * 100).toFixed(1)}%;width:${((Math.min(target[1], max) - target[0]) / max * 100).toFixed(1)}%"></u>` : ''}</i><em>${fmt(c[k])}</em></div>`).join('')}</div>
    <div class="mute tiny" style="margin-top:6px">${unit}${target ? ` · Markierung = Richtwert ${target[0]}–${target[1]}` : ''} · Hilfsmuskeln zählen halb</div>
    ${miss.length ? `<div class="mute small" style="margin-top:12px;font-weight:700">Nicht abgedeckt</div><div class="mchips">${miss.map(k => `<span>${MUSCLES[k]}</span>`).join('')}</div>` : '<div class="mute small" style="margin-top:10px;color:var(--acc)">Alle Muskelgruppen abgedeckt 💪</div>'}`;
}
/** Haupt-/Hilfsmuskeln einer Übung als Text-Chips */
export function muscleChips(ex) {
  const m = musclesFor(ex), pri = MKEYS.filter(k => m[k] === 1), sec = MKEYS.filter(k => m[k] && m[k] < 1);
  return `<div class="mchips">${pri.map(k => `<span class="p">${esc(MUSCLES[k])}</span>`).join('')}${sec.map(k => `<span class="s">${esc(MUSCLES[k])}</span>`).join('')}</div>`;
}
