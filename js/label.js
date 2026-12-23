// Nährwerttabelle vom Etikett lesen: aus erkannten Textstücken mit Position (iOS-App) oder aus reinem Text (Live-Text/Einfügen)
import { fold } from './util.js';

const KEYS = [   // Reihenfolge zählt: „davon gesättigte Fettsäuren“ vor „Fett“
  ['bad', /gesat+igte?|satur|saturi|verzadigd/], ['sug', /zucker|sugar|sucre|zuccher|suiker/], ['c', /kohlen?hydrat|carbohydr|glucid|carboidr|koolhydr/],
  ['f', /\bfett\b|\bfat\b|matieres grasses|lipid|grassi|vetten/], ['fib', /ballast|fib(re|er|ra)|vezel/], ['p', /eiwei|protein|eiwit/], ['salt', /\bsalz|\bsalt\b|\bsel\b|\bsale\b|\bzout/],
];
const num = s => parseFloat(s.replace(/[oO]/g, '0').replace(',', '.'));
/** Zahlen einer Zeile mit Einheit und geschätzter x-Position; Prozentangaben zählen nicht */
function numbers(row) {
  const out = [];
  for (const it of row) for (const m of it.t.matchAll(/(\d[\doO]{0,3}(?:[.,]\s?[\doO]{1,2})?|\b[oO][.,]\d{1,2})\s*(kcal|kj|mg|g|%|ml)?/gi)) {
    if (m[2] === '%') continue;
    let v = num(m[1].replace(/\s/g, '')); if (isNaN(v)) continue;
    const u = (m[2] || '').toLowerCase(); if (u === 'mg') v /= 1000;
    out.push({ v, u, x: it.x + it.w * (m.index + m[0].length / 2) / Math.max(1, it.t.length) });
  }
  return out;
}
function toRows(items) {
  const rows = [];
  for (const it of items.slice().sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2)) {
    const c = it.y + it.h / 2, r = rows[rows.length - 1];
    if (r && Math.abs(r.c - c) < Math.min(r.h, it.h) * .6) { r.items.push(it); r.c = (r.c * (r.items.length - 1) + c) / r.items.length; } else rows.push({ c, h: it.h, items: [it] });
  }
  return rows.map(r => r.items.sort((a, b) => a.x - b.x));
}
/** items: [{ t, x, y, w, h }] oder Text → Nährwerte je 100 g/ml { kcal, p, c, sug, f, bad, fib, salt } oder null */
export function parseLabel(input) {
  const items = typeof input === 'string'
    ? input.split(/\n+/).map((t, i) => ({ t: t.trim(), x: 0, y: i * 20, w: t.trim().length * 8, h: 10 })).filter(i => i.t)
    : (input || []).filter(i => i && typeof i.t === 'string' && i.t.trim());
  if (!items.length) return null;
  const rows = toRows(items), n = { kcal: null, p: null, c: null, sug: null, f: null, bad: null, fib: null, salt: null };
  // Spalte „100 g“ finden (neben „pro Portion“)
  let col = null;
  for (const it of items) { const m = /100\s*(g|ml)\b/i.exec(it.t); if (m && !KEYS.some(([, rx]) => rx.test(fold(it.t)))) { col = it.x + it.w * (m.index + m[0].length / 2) / it.t.length; break; } }
  const pick = l => !l.length ? null : col == null ? l[0] : l.reduce((a, b) => Math.abs(b.x - col) < Math.abs(a.x - col) ? b : a);
  const open = [], loose = [];
  for (const row of rows) {
    const s = fold(row.map(i => i.t).join(' ')), nums = numbers(row), kc = nums.filter(x => x.u === 'kcal');
    if (kc.length && n.kcal == null) n.kcal = pick(kc).v;
    if (/energie|brennwert|energy/.test(s) && n.kcal == null) { const kj = nums.filter(x => x.u === 'kj'); if (kj.length) n._kj = pick(kj).v; }
    if (/unges|insatur|unsatur/.test(s)) continue;
    const k = KEYS.find(([, rx]) => rx.test(s)), g = nums.filter(x => x.u !== 'kcal' && x.u !== 'kj' && !(x.v === 100 && /100\s*(g|ml)/i.test(s) && nums.length > 1));
    if (k) { if (n[k[0]] == null && g.length) n[k[0]] = pick(g).v; else if (!g.length && n[k[0]] == null) open.push(k[0]); }
    else if (g.length && !/kcal|kj|100/.test(s) && /^[\s<≤\d.,ogm]+$/i.test(s)) loose.push(pick(g).v);
  }
  if (open.length && open.length === loose.length) open.forEach((k, i) => { n[k] = loose[i]; });   // erst alle Namen, dann alle Zahlen untereinander
  if (n.kcal == null && n._kj) n.kcal = n._kj / 4.184;
  delete n._kj;
  if (n.kcal != null) n.kcal = n.kcal > 950 ? null : Math.round(n.kcal);
  for (const k of ['p', 'c', 'sug', 'f', 'bad', 'fib', 'salt']) if (n[k] != null && n[k] > 100) n[k] = null;
  if (n.sug != null && n.c != null && n.sug > n.c + .5) n.sug = null;
  if (n.bad != null && n.f != null && n.bad > n.f + .5) n.bad = null;
  return ['kcal', 'p', 'c', 'f'].filter(k => n[k] != null).length >= 2 ? n : null;
}
/** Passen die Kalorien zu den Nährwerten? (Lesefehler wie 45 statt 4,5 fallen so auf) */
export function plausible(n) {
  if ([n.kcal, n.p, n.c, n.f].some(v => v == null)) return true;
  const est = 4 * n.p + 4 * n.c + 9 * n.f + 2 * (n.fib || 0);
  return n.p + n.c + n.f <= 105 && Math.abs(est - n.kcal) <= Math.max(25, .2 * Math.max(est, n.kcal));
}
