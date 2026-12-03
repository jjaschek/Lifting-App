// Eigene SVG-Diagramme (keine externe Bibliothek nötig, funktionieren offline)
import { fk, esc, shortDate } from './util.js';

const GRID = 'rgba(255,255,255,.07)', TXT = '#7d8596';
let gid = 0;
const emptyMsg = (h, msg) => `<div style="height:${h}px;display:grid;place-items:center;color:${TXT};font-size:13px;text-align:center;padding:0 20px">${esc(msg)}</div>`;
function niceRange(mn, mx, padFrac = .12) {
  if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
  const p = (mx - mn) * padFrac; return [mn - p, mx + p];
}

/** Liniendiagramm. pts: [{x: Zeitstempel, y}] */
export function line(pts, { w, h = 190, color = '#a3e635', avg = 0, goal = null, unit = '', empty = 'Ab 2 Einträgen siehst du hier einen Verlauf', minZero = false } = {}) {
  if (pts.length < 2) return emptyMsg(h, empty);
  const id = 'g' + (++gid), L = 40, R = 12, T = 14, B = 24;
  const ys = pts.map(p => p.y).concat(goal != null ? [goal] : []);
  let [mn, mx] = niceRange(Math.min(...ys), Math.max(...ys));
  if (minZero) mn = Math.min(0, mn);
  const x0 = pts[0].x, x1 = pts[pts.length - 1].x || x0 + 1;
  const X = x => L + (w - L - R) * ((x - x0) / ((x1 - x0) || 1)), Y = v => T + (h - T - B) * (1 - (v - mn) / (mx - mn));
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
  for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3, y = Y(v); s += `<line x1="${L}" x2="${w - R}" y1="${y}" y2="${y}" stroke="${GRID}"/><text x="${L - 7}" y="${y + 4}" fill="${TXT}" font-size="11" text-anchor="end">${fk(Math.round(v * 10) / 10, 1)}</text>`; }
  s += `<text x="${L}" y="${h - 6}" fill="${TXT}" font-size="11">${shortDate(new Date(x0))}</text><text x="${w - R}" y="${h - 6}" fill="${TXT}" font-size="11" text-anchor="end">${shortDate(new Date(x1))}</text>`;
  if (goal != null) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#fff" stroke-opacity=".35" stroke-dasharray="4 4"/><text x="${w - R}" y="${Y(goal) - 5}" fill="${TXT}" font-size="10.5" text-anchor="end">Ziel</text>`;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
  s += `<path d="${d} L${X(x1)} ${h - B} L${X(x0)} ${h - B} Z" fill="url(#${id})"/>`;
  s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${avg ? 1.6 : 2.6}" stroke-opacity="${avg ? .55 : 1}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (avg) {
    const ma = pts.map((p, i) => { const win = pts.filter(q => q.x <= p.x && q.x > p.x - avg * 864e5); return { x: p.x, y: win.reduce((a, q) => a + q.y, 0) / win.length }; });
    s += `<path d="${ma.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  if (pts.length <= 40) pts.forEach(p => { s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="#0a0c10" stroke="${color}" stroke-width="2"/>`; });
  const lp = pts[pts.length - 1];
  s += `<circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="5" fill="${color}"/>`;
  return s + '</svg>';
}

/** Säulendiagramm. vals: Zahlen, labels: Beschriftungen */
export function bars(vals, labels, { w, h = 180, color = '#a3e635', goal = null, fmt = v => fk(v, 0), hiLast = true, empty = 'Noch keine Daten' } = {}) {
  if (!vals.length || vals.every(v => !v)) return emptyMsg(h, empty);
  const L = 8, R = 8, T = 22, B = 24, n = vals.length;
  const mx = Math.max(...vals, goal || 0) * 1.08 || 1;
  const bw = (w - L - R) / n, gap = Math.min(10, bw * .28);
  const Y = v => T + (h - T - B) * (1 - v / mx);
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  const every = Math.max(1, Math.ceil(n / Math.floor((w - 20) / 44)));
  vals.forEach((v, i) => {
    const bwe = Math.min(bw - gap, 46), cx = L + i * bw + bw / 2, x = cx - bwe / 2, y = Y(v), bh = Math.max(v ? 3 : 0, h - B - y), last = hiLast && i === n - 1;
    s += `<rect x="${x}" y="${h - B - bh}" width="${bwe}" height="${bh}" rx="${Math.min(7, bwe / 2, bh / 2)}" fill="${color}" fill-opacity="${last ? 1 : .55}"/>`;
    if (last && v) s += `<text x="${cx}" y="${h - B - bh - 6}" fill="#eef1f6" font-size="11.5" font-weight="700" text-anchor="middle">${fmt(v)}</text>`;
    if ((n - 1 - i) % every === 0) s += `<text x="${cx}" y="${h - 7}" fill="${TXT}" font-size="10.5" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  if (goal) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#fff" stroke-opacity=".4" stroke-dasharray="4 4"/><text x="${w - R}" y="${Y(goal) - 5}" fill="${TXT}" font-size="10.5" text-anchor="end">Ziel ${fmt(goal)}</text>`;
  return s + '</svg>';
}

/** Fortschrittsring (z. B. Kalorien) */
export function ring(frac, { size = 150, thick = 14, color = '#a3e635', over = '#fb7185' } = {}) {
  const r = (size - thick) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac)), id = 'r' + (++gid);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${frac > 1 ? over : color}"/><stop offset="1" stop-color="${frac > 1 ? '#f43f5e' : '#4ade80'}"/></linearGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#262c39" stroke-width="${thick}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}

/** Ringdiagramm mit Segmenten. segs: [{v, color}] */
export function donut(segs, { size = 130, thick = 18 } = {}) {
  const tot = segs.reduce((a, s) => a + s.v, 0), r = (size - thick) / 2, c = 2 * Math.PI * r;
  let s = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#262c39" stroke-width="${thick}"/>`;
  if (tot > 0) { let off = 0; segs.forEach(g => { const len = c * g.v / tot; if (len > 0) s += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${g.color}" stroke-width="${thick}" stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += len; }); }
  return s + '</svg>';
}

/** Kalender-Heatmap: Spalten = Wochen, Zeilen = Mo–So. cells: [{key, level 0–3, today}] in Spalten-Reihenfolge */
export function heat(weeks, { w, color = '#a3e635' } = {}) {
  const n = weeks.length, L = 22, gap = 4, cell = Math.min(22, (w - L - gap * n) / n), h = 7 * (cell + gap) + 4;
  const op = [0, .45, .75, 1];
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  ['M', '', 'M', '', 'F', '', 'S'].forEach((t, i) => { if (t) s += `<text x="0" y="${i * (cell + gap) + cell * .75}" fill="${TXT}" font-size="10">${t === 'M' && i === 2 ? 'Mi' : t === 'M' ? 'Mo' : t === 'F' ? 'Fr' : 'So'}</text>`; });
  weeks.forEach((col, ci) => col.forEach((c, ri) => {
    if (!c) return;
    const x = L + ci * (cell + gap), y = ri * (cell + gap);
    s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${cell * .28}" fill="${c.level ? color : '#1d222d'}" fill-opacity="${c.level ? op[c.level] : 1}" ${c.today ? 'stroke="#eef1f6" stroke-width="1.5"' : ''}/>`;
  }));
  return s + '</svg>';
}

/** Horizontale Balken als HTML (für Muskelgruppen u. Ä.) */
export function hbars(rows, { color = '#a3e635', fmt = v => fk(v, 0), unit = '' } = {}) {
  const mx = Math.max(...rows.map(r => r.v)) || 1;
  if (!rows.some(r => r.v)) return `<div class="empty small">Noch keine Daten im Zeitraum</div>`;
  return rows.map(r => `<div style="display:grid;grid-template-columns:92px minmax(0,1fr) 44px;gap:10px;align-items:center;margin:8px 0">
    <span class="small" style="font-weight:650">${esc(r.label)}</span>
    <div class="bar" style="height:10px"><i style="width:${(r.v / mx * 100).toFixed(1)}%;background:${r.color || color}"></i></div>
    <span class="small right" style="font-weight:700">${fmt(r.v)}${unit}</span></div>`).join('');
}
