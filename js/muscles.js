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
  [/wade|calf/i, ['calves'], []],
  [/russian twist|seitstütz|side plank/i, ['obliques'], ['abs']],
  [/crunch|bauchmaschine|sit-?up|beinheben|leg raise/i, ['abs'], ['obliques']],
  [/plank|unterarmstütz/i, ['abs'], ['obliques', 'frontdelt']],
  [/liegestütz|push-?up/i, ['chest'], ['triceps', 'frontdelt']],
  [/dips/i, ['chest', 'triceps'], ['frontdelt']],
  [/chin-?up/i, ['lats', 'biceps'], ['traps', 'forearm']],
  [/klimmz|pull-?up/i, ['lats'], ['biceps', 'traps', 'reardelt']],
  [/face pull/i, ['reardelt'], ['traps', 'sidedelt']],
  [/reverse (butterfly|fly)|reverse-?fly/i, ['reardelt'], ['traps']],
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
const BY_GROUP = { Brust: ['chest'], Rücken: ['lats'], Schultern: ['sidedelt'], Bizeps: ['biceps'], Trizeps: ['triceps'], Beine: ['quads'], Core: ['abs'] };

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
// Formen für die linke Körperhälfte (x < 50), werden gespiegelt
const el = (tag, a) => `<${tag} ${a}/>`;
const SIL = [ // Silhouette
  el('path', 'd="M50,32 L38,34 Q30,36 29,44 L31,60 Q34,80 36,96 L50,98 Z"'),
  el('line', 'x1="30" y1="42" x2="25.5" y2="72" stroke-width="10.5"'), el('line', 'x1="25.5" y1="72" x2="21.5" y2="97" stroke-width="8"'),
  el('circle', 'cx="20.8" cy="102" r="4"'),
  el('line', 'x1="43" y1="100" x2="41.5" y2="141" stroke-width="15"'), el('line', 'x1="41.5" y1="141" x2="41" y2="180" stroke-width="10"'),
  el('ellipse', 'cx="39.5" cy="187" rx="5.5" ry="3"'),
].join('');
const FRONT = {
  traps: ['path', 'd="M46,28 L36,35 L45,34.5 Z"'],
  sidedelt: ['ellipse', 'cx="28.6" cy="44" rx="3.6" ry="6.2"'],
  frontdelt: ['ellipse', 'cx="33" cy="41" rx="5" ry="6.5"'],
  chest: ['path', 'd="M49.4,37 L39,37 Q33.8,40 35,48 Q38.5,54.5 49.4,53 Z"'],
  biceps: ['ellipse', 'cx="27.6" cy="58" rx="4" ry="9" transform="rotate(9 27.6 58)"'],
  forearm: ['ellipse', 'cx="23.3" cy="83" rx="3.6" ry="10" transform="rotate(9 23.3 83)"'],
  obliques: ['path', 'd="M43.4,58 L37.2,57 Q37.8,74 39.2,88 L43.4,91.5 Z"'],
  abs: ['path', 'd="M44.6,56 h4.9 v10 h-4.9 Z M44.6,67.4 h4.9 v10 h-4.9 Z M44.6,78.8 h4.9 v12 h-4.9 Z"'],
  abductors: ['ellipse', 'cx="36.8" cy="99" rx="2.8" ry="6"'],
  quads: ['path', 'd="M47.2,101 Q36.5,100 35.6,110 Q35.6,128 39.2,142 L44.2,142 Q47.3,124 47.2,101 Z"'],
  adductors: ['path', 'd="M49.6,101 L48,101.5 Q46.6,116 45.4,126 Q48.6,118 49.6,108 Z"'],
  calves: ['ellipse', 'cx="38.2" cy="157" rx="2.6" ry="9"'],
};
const BACK = {
  traps: ['path', 'd="M50,24 L44.5,27.5 L36,35 L44,38.5 L50,58 Z"'],
  sidedelt: ['ellipse', 'cx="28.6" cy="44" rx="3.6" ry="6.2"'],
  reardelt: ['ellipse', 'cx="32.6" cy="42" rx="5" ry="6.3"'],
  lats: ['path', 'd="M44,40.5 L36.5,44 Q34.2,56 38,72 Q43,82 48.4,86 L48.4,62 Z"'],
  triceps: ['ellipse', 'cx="27.6" cy="58" rx="4.2" ry="9.4" transform="rotate(9 27.6 58)"'],
  forearm: ['ellipse', 'cx="23.3" cy="83" rx="3.6" ry="10" transform="rotate(9 23.3 83)"'],
  lowerback: ['path', 'd="M45,64 h4.5 v30 h-4.5 Z"'],
  abductors: ['ellipse', 'cx="38" cy="97" rx="4" ry="4.6"'],
  glutes: ['ellipse', 'cx="43.3" cy="105" rx="7.4" ry="8.4"'],
  hams: ['path', 'd="M48.2,114.5 Q37.4,114 36.4,124 Q37,136 40,143 L45,143 Q48.4,128 48.2,114.5 Z"'],
  adductors: ['path', 'd="M49.6,113 L48.8,113.5 Q48,121 47.6,128 L49.6,119 Z"'],
  calves: ['path', 'd="M41,147 Q35.4,150 36.2,160 Q37.6,169 41,170 Q45.6,168 45.6,158 Q45.4,149 41,147 Z"'],
};
const OFF = '#2d3341', MCOL = '#ff4d5e';
const mir = s => `${s}<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;

function figure(shapes, vals, anim, ox, label) {
  let off = '', on = '', i = 0;
  for (const [k, [tag, a]] of Object.entries(shapes)) {
    const v = Math.max(0, Math.min(1, vals[k] || 0));
    if (!v) { off += mir(el(tag, `${a} fill="${OFF}"`)); continue; }
    const shape = mir(el(tag, `${a} fill="${MCOL}" fill-opacity="${(.28 + .72 * v).toFixed(2)}"`));
    on += anim ? `<g class="mo" style="--d:${(i++ * .07).toFixed(2)}s">${shape}</g>` : shape;
  }
  return `<g transform="translate(${ox} 0)">
    <g fill="#1d222c" stroke="#1d222c" stroke-linecap="round">${mir(SIL)}<ellipse cx="50" cy="14.5" rx="9" ry="10.5"/><rect x="45" y="23" width="10" height="11" rx="3"/></g>
    ${off}${on}${label ? `<text x="50" y="205" text-anchor="middle" font-size="9" fill="#8a93a5" font-family="inherit">${label}</text>` : ''}</g>`;
}
/** Körperkarte vorne + hinten. vals: { muskel: 0..1 } */
export function bodyMap(vals, { h = 200, anim = true, labels = true } = {}) {
  const H = labels ? 210 : 196;
  return `<svg class="mmap${anim ? ' mm' : ''}" viewBox="0 0 210 ${H}" style="height:${h}px;width:${Math.round(h * 210 / H)}px" role="img" aria-label="Muskelkarte">
    ${figure(FRONT, vals, anim, 0, labels && 'Vorne')}${figure(BACK, vals, anim, 110, labels && 'Hinten')}</svg>`;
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
