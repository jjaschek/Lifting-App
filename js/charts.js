// Eigene SVG-Diagramme (keine externe Bibliothek nötig, funktionieren offline)
// Farben laufen über CSS-Klassen/Variablen (.ch-*), damit der helle Modus automatisch mitzieht.
// Einzeichnen-Animationen greifen nur, wenn der Container die Klasse .ch-anim trägt (setzt mountCharts).
import { fk, esc, shortDate } from './util.js';

let gid = 0;
/** Kräftige Standardfarben auf Theme-Variablen abbilden (heller Modus bekommt dunklere Töne) */
const CV = { '#a3e635': 'var(--acc)', '#60a5fa': 'var(--prot)', '#f472b6': 'var(--fat)', '#fbbf24': 'var(--carb)' };
const col = c => CV[c] || c;
/** Leer-Zustand mit kleiner eigener Illustration (angedeuteter Verlauf) */
const emptyMsg = (h, msg) => `<div class="ch-empty" style="height:${h}px"><svg width="92" height="46" viewBox="0 0 92 46" aria-hidden="true">
  <path class="ch-grid" d="M4 42H88M4 28H88M4 14H88" stroke-dasharray="2 4"/>
  <path d="M6 36 C20 34 24 22 36 24 S54 34 62 22 78 10 86 12" fill="none" class="ch-emptyline" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 6"/>
  <circle cx="86" cy="12" r="4" class="ch-emptydot"/></svg><span>${esc(msg)}</span></div>`;
function niceRange(mn, mx, padFrac = .12) {
  if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
  const p = (mx - mn) * padFrac; return [mn - p, mx + p];
}
/** Weiche, monotone Kurve durch die Punkte (Fritsch-Carlson) – kein Überschwingen über echte Werte */
function smoothPath(P) {
  const n = P.length; if (n < 3) return P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = (P[i + 1][0] - P[i][0]) || 1e-6; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${(P[i][0] + h).toFixed(1)} ${(P[i][1] + t[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)} ${(P[i + 1][1] - t[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)} ${P[i + 1][1].toFixed(1)}`;
  }
  return d;
}
/** Wert-Plakette (aktueller Wert) */
function pill(x, y, txt, w, color, below = false) {
  const tw = Math.max(26, txt.length * 6.6 + 14), px = Math.max(2, Math.min(w - tw - 2, x - tw / 2)), py = below ? y + 10 : y - 30;
  return `<g class="ch-pop"><rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${tw.toFixed(1)}" height="20" rx="10" class="ch-pill" style="stroke:${color}"/><text x="${(px + tw / 2).toFixed(1)}" y="${(py + 14).toFixed(1)}" class="ch-pilltxt" text-anchor="middle">${esc(txt)}</text></g>`;
}

/** Liniendiagramm. pts: [{x: Zeitstempel, y}] */
export function line(pts, { w, h = 190, color = '#a3e635', avg = 0, goal = null, unit = '', empty = 'Ab 2 Einträgen siehst du hier einen Verlauf', minZero = false } = {}) {
  if (pts.length < 2) return emptyMsg(h, empty);
  const c = col(color), id = 'g' + (++gid), L = 38, R = 14, T = 34, B = 24;
  const ys = pts.map(p => p.y).concat(goal != null ? [goal] : []);
  let [mn, mx] = niceRange(Math.min(...ys), Math.max(...ys));
  if (minZero) mn = Math.min(0, mn);
  const x0 = pts[0].x, x1 = pts[pts.length - 1].x || x0 + 1;
  const X = x => L + (w - L - R) * ((x - x0) / ((x1 - x0) || 1)), Y = v => T + (h - T - B) * (1 - (v - mn) / (mx - mn));
  let s = `<svg class="ch" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c}" stop-opacity=".32"/><stop offset=".7" style="stop-color:${c}" stop-opacity=".06"/><stop offset="1" style="stop-color:${c}" stop-opacity="0"/></linearGradient></defs>`;
  for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3, y = Y(v); s += `<line x1="${L}" x2="${w - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="ch-grid"${k ? ' stroke-dasharray="2 4"' : ''}/><text x="${L - 8}" y="${(y + 3.5).toFixed(1)}" class="ch-axis" text-anchor="end">${fk(Math.round(v * 10) / 10, 1)}</text>`; }
  s += `<text x="${L}" y="${h - 6}" class="ch-axis">${shortDate(new Date(x0))}</text><text x="${w - R}" y="${h - 6}" class="ch-axis" text-anchor="end">${shortDate(new Date(x1))}</text>`;
  if (goal != null) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="ch-goal"/><text x="${L + 4}" y="${Y(goal) - 5}" class="ch-axis ch-goaltxt">Ziel</text>`;
  const P = pts.map(p => [X(p.x), Y(p.y)]);
  const ma = avg ? pts.map(p => { const win = pts.filter(q => q.x <= p.x && q.x > p.x - avg * 864e5); return [X(p.x), Y(win.reduce((a, q) => a + q.y, 0) / win.length)]; }) : null;
  const main = ma || P, d = smoothPath(main);
  s += `<path class="ch-area" d="${d} L${X(x1).toFixed(1)} ${h - B} L${X(x0).toFixed(1)} ${h - B} Z" fill="url(#${id})"/>`;
  if (ma) s += `<path class="ch-area" d="${P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')}" fill="none" style="stroke:${c}" stroke-width="1.3" stroke-opacity=".4" stroke-linejoin="round"/>`;
  s += `<path class="ch-line" pathLength="1" d="${d}" fill="none" style="stroke:${c}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (pts.length <= 16) P.slice(0, -1).forEach(p => { s += `<circle class="ch-area ch-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" style="stroke:${c}" stroke-width="1.8"/>`; });
  const lp = P[P.length - 1], lv = pts[pts.length - 1].y;
  s += `<g class="ch-pop"><circle class="ch-halo" cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="9" style="fill:${c}"/><circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="5" class="ch-now" style="fill:${c}"/></g>`;
  s += pill(lp[0], lp[1], fk(lv, 1) + (unit ? ' ' + unit : ''), w, c, lp[1] < T + 2);
  return s + '</svg>';
}

/** Säulendiagramm. vals: Zahlen, labels: Beschriftungen */
export function bars(vals, labels, { w, h = 180, color = '#a3e635', goal = null, fmt = v => fk(v, 0), hiLast = true, empty = 'Noch keine Daten' } = {}) {
  if (!vals.length || vals.every(v => !v)) return emptyMsg(h, empty);
  const c = col(color), id = 'g' + (++gid), L = 8, R = 8, T = 30, B = 24, n = vals.length;
  const mx = Math.max(...vals, goal || 0) * 1.06 || 1;
  const bw = (w - L - R) / n, gap = Math.min(10, bw * .3);
  const Y = v => T + (h - T - B) * (1 - v / mx);
  let s = `<svg class="ch" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c}"/><stop offset="1" style="stop-color:${c}" stop-opacity=".45"/></linearGradient></defs>`;
  s += `<line x1="${L}" x2="${w - R}" y1="${h - B + .5}" y2="${h - B + .5}" class="ch-grid"/>`;
  const every = Math.max(1, Math.ceil(n / Math.floor((w - 20) / 44)));
  let lastLbl = '';
  vals.forEach((v, i) => {
    const bwe = Math.min(bw - gap, 40), cx = L + i * bw + bw / 2, x = cx - bwe / 2, bh = Math.max(v ? 3 : 0, h - B - Y(v)), last = hiLast && i === n - 1, yb = h - B;
    if (bh > 0) {
      const r = Math.min(7, bwe / 2, bh), yt = yb - bh;
      s += `<path class="ch-bar${last ? ' on' : ''}" style="--i:${i}" d="M${x.toFixed(1)} ${yb}V${(yt + r).toFixed(1)}Q${x.toFixed(1)} ${yt.toFixed(1)} ${(x + r).toFixed(1)} ${yt.toFixed(1)}H${(x + bwe - r).toFixed(1)}Q${(x + bwe).toFixed(1)} ${yt.toFixed(1)} ${(x + bwe).toFixed(1)} ${(yt + r).toFixed(1)}V${yb}Z" fill="url(#${id})"${last ? '' : ' fill-opacity=".5"'}/>`;
      if (last) lastLbl = pill(cx, yt - 2, fmt(v), w, c);
    } else s += `<rect x="${(cx - 2).toFixed(1)}" y="${yb - 2}" width="4" height="2" rx="1" class="ch-zero"/>`;
    if ((n - 1 - i) % every === 0) s += `<text x="${cx.toFixed(1)}" y="${h - 7}" class="ch-axis${last ? ' ch-axison' : ''}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  if (goal) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="ch-goal"/><text x="${L + 2}" y="${Y(goal) - 5}" class="ch-axis ch-goaltxt">Ziel ${fmt(goal)}</text>`;
  return s + lastLbl + '</svg>';
}

/** Fortschrittsring (z. B. Kalorien); läuft beim nächsten Zeichnen vom vorigen Wert zum neuen */
const prevRing = {};
export function ring(frac, { size = 150, thick = 14, color = '#a3e635', over = '#fb7185', key = 'ring' + size } = {}) {
  const r = (size - thick) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac)), id = 'r' + (++gid), o = c * (1 - f);
  const o0 = prevRing[key] ?? c; prevRing[key] = o;
  const isOver = frac > 1, c1 = isOver ? over : col(color), c2 = isOver ? '#f43f5e' : 'var(--acc2)';
  return `<svg class="ch-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${c1}"/><stop offset="1" style="stop-color:${c2}"/></linearGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="ch-track" stroke-width="${thick}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${(r - thick / 2 - 3).toFixed(1)}" fill="none" class="ch-tick" stroke-width="1" stroke-dasharray="1 ${(2 * Math.PI * (r - thick / 2 - 3) / 60 - 1).toFixed(2)}"/>
    ${f > 0 ? `<circle class="ch-ringfill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" style="--o0:${o0.toFixed(1)}"/>` : ''}</svg>`;
}

/** Ringdiagramm mit Segmenten. segs: [{v, color}] */
export function donut(segs, { size = 130, thick = 18 } = {}) {
  const tot = segs.reduce((a, s) => a + s.v, 0), r = (size - thick) / 2, c = 2 * Math.PI * r, gap = Math.min(4, thick * .3);
  let s = `<svg class="ch-donut" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="ch-track" stroke-width="${thick}"/>`;
  if (tot > 0) { let off = 0, i = 0; segs.forEach(g => { const len = c * g.v / tot; if (len > 0) s += `<circle class="ch-seg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:${g.color};--i:${i++}" stroke-width="${thick}" stroke-dasharray="${Math.max(0, len - gap).toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += len; }); }
  return s + '</svg>';
}

/** Kalender-Heatmap: Spalten = Wochen, Zeilen = Mo–So. cells: [{key, level 0–3, today}] in Spalten-Reihenfolge */
export function heat(weeks, { w, color = '#a3e635' } = {}) {
  const n = weeks.length, L = 22, gap = 4, cell = Math.min(22, (w - L - gap * n) / n), h = 7 * (cell + gap) + 4, c = col(color);
  const op = [0, .4, .7, 1];
  let s = `<svg class="ch" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  ['Mo', '', 'Mi', '', 'Fr', '', 'So'].forEach((t, i) => { if (t) s += `<text x="0" y="${(i * (cell + gap) + cell * .72).toFixed(1)}" class="ch-axis">${t}</text>`; });
  weeks.forEach((col_, ci) => col_.forEach((cc, ri) => {
    if (!cc) return;
    const x = L + ci * (cell + gap), y = ri * (cell + gap);
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="${(cell * .3).toFixed(1)}" ${cc.level ? `class="ch-cell" style="fill:${c};--i:${ci}" fill-opacity="${op[cc.level]}"` : 'class="ch-cell0"'}/>`;
    if (cc.today) s += `<rect x="${(x - 1.5).toFixed(1)}" y="${(y - 1.5).toFixed(1)}" width="${(cell + 3).toFixed(1)}" height="${(cell + 3).toFixed(1)}" rx="${(cell * .34).toFixed(1)}" fill="none" class="ch-todayring"/>`;
  }));
  return s + '</svg>';
}

/** Horizontale Balken als HTML (für Muskelgruppen u. Ä.) */
export function hbars(rows, { color = '#a3e635', fmt = v => fk(v, 0), unit = '' } = {}) {
  const mx = Math.max(...rows.map(r => r.v)) || 1;
  if (!rows.some(r => r.v)) return `<div class="empty small">Noch keine Daten im Zeitraum</div>`;
  return rows.map((r, i) => `<div class="hbar" style="display:grid;grid-template-columns:92px minmax(0,1fr) 44px;gap:10px;align-items:center;margin:8px 0">
    <span class="small" style="font-weight:650">${esc(r.label)}</span>
    <div class="bar" style="height:10px"><i style="width:${(r.v / mx * 100).toFixed(1)}%;--c:${col(r.color || color)};--i:${i}"></i></div>
    <span class="small right" style="font-weight:700">${fmt(r.v)}${unit}</span></div>`).join('');
}
