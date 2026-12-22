// Scheibenrechner: welche Scheiben gehören je Seite auf die Stange?
import { S } from './store.js';
import { fk } from './util.js';

export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5];
export const BARS = [0, 10, 15, 20];
const BAR20 = /langhantel|^(bankdrücken|negativbankdrücken|enges bankdrücken|kniebeuge|frontkniebeuge|kreuzheben|rumänisches kreuzheben|hip thrust|aufrechtes rudern)$/i;
/** Gewicht der Stange (0 = Übung ohne Stange); ohne eigene Einstellung nach dem Namen der Übung */
export const barOf = ex => !ex ? 0 : BARS.includes(ex.cfg?.bar) ? ex.cfg.bar : BAR20.test(ex.name) ? 20 : /\bSZ\b/.test(ex.name) ? 10 : 0;
/** Scheiben je Seite (größte zuerst); rest = kg insgesamt, die sich nicht auflegen lassen */
export function platesFor(kg, bar, set = S.settings.plates) {
  let left = Math.round((kg - bar) / 2 * 1000) / 1000; const list = [];
  if (!(left >= 0)) return null;
  for (const p of [...set].sort((a, b) => b - a)) while (left >= p - 1e-6) { list.push(p); left = Math.round((left - p) * 1000) / 1000; }
  return { list, rest: Math.round(left * 2 * 1000) / 1000 };
}
const H = { 25: 40, 20: 40, 15: 34, 10: 28, 5: 23, 2.5: 19, 1.25: 16, 1: 15, 0.5: 13 }, COL = { 25: '#dc2626', 20: '#2563eb', 15: '#ca8a04', 10: '#16a34a', 5: '#e5e7eb', 2.5: '#64748b', 1.25: '#94a3b8', 1: '#94a3b8', 0.5: '#94a3b8' };
/** Zeile für den Zahlenblock: kleine Zeichnung + Text */
export function plateHtml(kg, bar) {
  if (!bar || !(kg > 0)) return '';
  const r = platesFor(kg, bar); if (!r) return `<span>Leichter als die Stange (${fk(bar)} kg)</span>`;
  const cnt = []; for (const p of r.list) { const l = cnt[cnt.length - 1]; if (l && l[0] === p) l[1]++; else cnt.push([p, 1]); }
  let x = 16; const svg = r.list.slice(0, 12).map(p => { const h = H[p] || 16, s = `<rect x="${x}" y="${22 - h / 2}" width="6" height="${h}" rx="1.5" fill="${COL[p] || '#94a3b8'}"/>`; x += 7; return s; }).join('');
  return `<svg width="${x + 12}" height="44" viewBox="0 0 ${x + 12} 44" aria-hidden="true"><rect x="0" y="20" width="${x + 10}" height="4" rx="2" fill="#9ca3af"/><rect x="11" y="16" width="4" height="12" rx="1" fill="#9ca3af"/>${svg}</svg>
    <span>${r.list.length ? 'Je Seite: <b>' + cnt.map(([p, n]) => (n > 1 ? n + ' × ' : '') + fk(p)).join(' + ') + '</b>' : 'Nur die Stange'} <small>(Stange ${fk(bar)} kg)</small>${r.rest ? `<br><small>${fk(r.rest)} kg lassen sich mit deinen Scheiben nicht auflegen</small>` : ''}</span>`;
}
