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
  let s = `<svg class="ch ch-i" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" data-t="${T}" data-b="${h - B}" style="--cc:${c}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c}" stop-opacity=".32"/><stop offset=".7" style="stop-color:${c}" stop-opacity=".06"/><stop offset="1" style="stop-color:${c}" stop-opacity="0"/></linearGradient></defs>`;
  for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3, y = Y(v); s += `<line x1="${L}" x2="${w - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="ch-grid"${k ? ' stroke-dasharray="2 4"' : ''}/><text x="${L - 8}" y="${(y + 3.5).toFixed(1)}" class="ch-axis" text-anchor="end">${fk(Math.round(v * 10) / 10, 1)}</text>`; }
  s += `<text x="${L}" y="${h - 6}" class="ch-axis">${shortDate(new Date(x0))}</text><text x="${w - R}" y="${h - 6}" class="ch-axis" text-anchor="end">${shortDate(new Date(x1))}</text>`;
  if (goal != null) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="ch-goal"/><text x="${L + 4}" y="${Y(goal) - 5}" class="ch-axis ch-goaltxt">Ziel</text>`;
  const P = pts.map(p => [X(p.x), Y(p.y)]);
  const mav = avg ? pts.map(p => { const win = pts.filter(q => q.x <= p.x && q.x > p.x - avg * 864e5); return win.reduce((a, q) => a + q.y, 0) / win.length; }) : null;
  const ma = mav ? pts.map((p, i) => [X(p.x), Y(mav[i])]) : null;
  const main = ma || P, d = smoothPath(main);
  s += `<path class="ch-area" d="${d} L${X(x1).toFixed(1)} ${h - B} L${X(x0).toFixed(1)} ${h - B} Z" fill="url(#${id})"/>`;
  if (ma) s += `<path class="ch-area" d="${P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')}" fill="none" style="stroke:${c}" stroke-width="1.3" stroke-opacity=".4" stroke-linejoin="round"/>`;
  s += `<path class="ch-line" pathLength="1" d="${d}" fill="none" style="stroke:${c}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (pts.length <= 16) P.slice(0, -1).forEach(p => { s += `<circle class="ch-area ch-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" style="stroke:${c}" stroke-width="1.8"/>`; });
  const lp = P[P.length - 1], lv = pts[pts.length - 1].y;
  s += `<g class="ch-pop"><circle class="ch-halo" cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="9" style="fill:${c}"/><circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="5" class="ch-now" style="fill:${c}"/></g>`;
  s += pill(lp[0], lp[1], fk(lv, 1) + (unit ? ' ' + unit : ''), w, c, lp[1] < T + 2);
  // Werte zum Antippen: [x, y, Datum, Wert, (Schnitt)]
  const u = unit ? ' ' + unit : '';
  const tip = pts.map((p, i) => [+P[i][0].toFixed(1), +P[i][1].toFixed(1), shortDate(new Date(p.x)), fk(p.y, 1) + u, mav ? `Ø ${fk(Math.round(mav[i] * 10) / 10, 1)}` : '']);
  return s.replace('<svg class="ch ch-i"', `<svg class="ch ch-i" data-tip="${esc(JSON.stringify(tip))}"`) + '</svg>';
}

/** Säulendiagramm. vals: Zahlen, labels: Beschriftungen */
export function bars(vals, labels, { w, h = 180, color = '#a3e635', goal = null, fmt = v => fk(v, 0), hiLast = true, empty = 'Noch keine Daten' } = {}) {
  if (!vals.length || vals.every(v => !v)) return emptyMsg(h, empty);
  const c = col(color), id = 'g' + (++gid), L = 8, R = 8, T = 30, B = 24, n = vals.length;
  const mx = Math.max(...vals, goal || 0) * 1.06 || 1;
  const bw = (w - L - R) / n, gap = Math.min(10, bw * .3);
  const Y = v => T + (h - T - B) * (1 - v / mx);
  const tip = [];
  let s = `<svg class="ch ch-i ch-ib" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" data-t="${T}" data-b="${h - B}" style="--cc:${c}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c}"/><stop offset="1" style="stop-color:${c}" stop-opacity=".45"/></linearGradient></defs>`;
  s += `<line x1="${L}" x2="${w - R}" y1="${h - B + .5}" y2="${h - B + .5}" class="ch-grid"/>`;
  const every = Math.max(1, Math.ceil(n / Math.floor((w - 20) / 44)));
  let lastLbl = '';
  vals.forEach((v, i) => {
    const bwe = Math.min(bw - gap, 40), cx = L + i * bw + bw / 2, x = cx - bwe / 2, bh = Math.max(v ? 3 : 0, h - B - Y(v)), last = hiLast && i === n - 1, yb = h - B;
    tip.push([+cx.toFixed(1), +(yb - bh).toFixed(1), String(labels[i] ?? ''), fmt(v), '']);
    if (bh > 0) {
      const r = Math.min(7, bwe / 2, bh), yt = yb - bh;
      s += `<path class="ch-bar${last ? ' on' : ''}" data-i="${i}" style="--i:${i}" d="M${x.toFixed(1)} ${yb}V${(yt + r).toFixed(1)}Q${x.toFixed(1)} ${yt.toFixed(1)} ${(x + r).toFixed(1)} ${yt.toFixed(1)}H${(x + bwe - r).toFixed(1)}Q${(x + bwe).toFixed(1)} ${yt.toFixed(1)} ${(x + bwe).toFixed(1)} ${(yt + r).toFixed(1)}V${yb}Z" fill="url(#${id})"${last ? '' : ' fill-opacity=".5"'}/>`;
      if (last) lastLbl = pill(cx, yt - 2, fmt(v), w, c);
    } else s += `<rect x="${(cx - 2).toFixed(1)}" y="${yb - 2}" width="4" height="2" rx="1" class="ch-zero"/>`;
    if ((n - 1 - i) % every === 0) s += `<text x="${cx.toFixed(1)}" y="${h - 7}" class="ch-axis${last ? ' ch-axison' : ''}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  if (goal) s += `<line x1="${L}" x2="${w - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="ch-goal"/><text x="${L + 2}" y="${Y(goal) - 5}" class="ch-axis ch-goaltxt">Ziel ${fmt(goal)}</text>`;
  return s.replace('<svg class="ch ch-i ch-ib"', `<svg class="ch ch-i ch-ib" data-tip="${esc(JSON.stringify(tip))}"`) + lastLbl + '</svg>';
}

/** Fortschrittsring (z. B. Kalorien); läuft beim nächsten Zeichnen vom vorigen Wert zum neuen */
const prevRing = {};
export function ring(frac, { size = 150, thick = 14, color = '#a3e635', over = '#fb7185', key = 'ring' + size } = {}) {
  const r = (size - thick) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac)), id = 'r' + (++gid), o = c * (1 - f);
  const o0 = prevRing[key] ?? c; prevRing[key] = o;
  const a = f * 360, a0 = (1 - o0 / c) * 360, cx = size / 2;
  // Leuchtpunkt am Bogenende: dreht mit derselben Kurve wie der Bogen mit
  const dot = f > .02 ? `<g class="ch-ringdot" style="--a0:${a0.toFixed(1)}deg;--a:${a.toFixed(1)}deg"><circle cx="${(cx + r).toFixed(1)}" cy="${cx}" r="${(thick * 1.05).toFixed(1)}" fill="url(#${id}h)" class="ch-dothalo"/><circle cx="${(cx + r).toFixed(1)}" cy="${cx}" r="${(thick * .26).toFixed(1)}" class="ch-dotcore"/></g>` : '';
  const isOver = frac > 1, c1 = isOver ? over : col(color), c2 = isOver ? '#f43f5e' : 'var(--acc2)';
  return `<svg class="ch-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${c1}"/><stop offset="1" style="stop-color:${c2}"/></linearGradient>
      <radialGradient id="${id}h"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" style="stop-color:${c2}" stop-opacity=".55"/><stop offset="1" style="stop-color:${c2}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="ch-track" stroke-width="${thick}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${(r - thick / 2 - 3).toFixed(1)}" fill="none" class="ch-tick" stroke-width="1" stroke-dasharray="1 ${(2 * Math.PI * (r - thick / 2 - 3) / 60 - 1).toFixed(2)}"/>
    ${f > 0 ? `<circle class="ch-ringfill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" style="--o0:${o0.toFixed(1)}"/>` : ''}${dot}</svg>`;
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

/** Makro-Ring: Hauptbogen (Ziel-Anteil, über 100 % zweite Runde), optional dünner Innenring mit Anteilen (z. B. Zucker, Fettarten) */
export function mring(frac, { size = 76, thick = 7, color = 'var(--acc)', key = 'm' + size, sub = null } = {}) {
  const cx = size / 2, r = (size - thick) / 2 - 1, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0)), o = c * (1 - f), id = 'm' + (++gid);
  const o0 = prevRing[key] ?? c; prevRing[key] = o;
  const ov = Math.max(0, Math.min(1, (frac || 0) - 1));
  let s = `<svg class="ch-mring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);--mc:${color}" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,${color} 62%,#fff)"/><stop offset="1" style="stop-color:${color}"/></linearGradient></defs>
    <circle cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" class="ch-mtrack" stroke-width="${thick}"/>`;
  if (f > 0) s += `<circle class="ch-ringfill ch-mfill" cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke="url(#${id})" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" style="--o0:${o0.toFixed(1)}"/>`;
  if (ov > 0) s += `<circle class="ch-mover" cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${(c * ov).toFixed(1)} ${c.toFixed(1)}" style="stroke:color-mix(in srgb,${color} 55%,#000)"/>`;
  if (sub) {
    const ri = r - thick / 2 - 3.2, ci = 2 * Math.PI * ri; let off = 0;
    s += `<circle cx="${cx}" cy="${cx}" r="${ri.toFixed(1)}" fill="none" class="ch-mtrack ch-msubtrack" stroke-width="2.2"/>`;
    sub.forEach((g, i) => { const len = ci * Math.max(0, Math.min(1 - off / ci, g.v)); if (len > .5) s += `<circle class="ch-msub" cx="${cx}" cy="${cx}" r="${ri.toFixed(1)}" fill="none" stroke-width="2.2" style="stroke:${g.color};--i:${i}" stroke-dasharray="${len.toFixed(1)} ${ci.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += len; });
  }
  return s + '</svg>';
}

/** Mini-Linie (Sparkline) ohne Achsen, für Karten wie den Monatsrückblick. vals: Zahlen */
export function spark(vals, { w = 120, h = 36, color = 'currentColor', goal = null, dots = false } = {}) {
  if (vals.length < 2) return '';
  const ys = vals.concat(goal != null ? [goal] : []); let [mn, mx] = niceRange(Math.min(...ys), Math.max(...ys), .15);
  const X = i => 3 + (w - 6) * i / (vals.length - 1), Y = v => 3 + (h - 6) * (1 - (v - mn) / (mx - mn)), id = 's' + (++gid);
  const P = vals.map((v, i) => [X(i), Y(v)]), d = smoothPath(P), lp = P[P.length - 1];
  return `<svg class="ch-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color}" stop-opacity=".35"/><stop offset="1" style="stop-color:${color}" stop-opacity="0"/></linearGradient></defs>
    ${goal != null ? `<line x1="0" x2="${w}" y1="${Y(goal).toFixed(1)}" y2="${Y(goal).toFixed(1)}" class="ch-sgoal"/>` : ''}
    <path d="${d} L${lp[0].toFixed(1)} ${h} L${P[0][0].toFixed(1)} ${h} Z" fill="url(#${id})" class="ch-sarea"/>
    <path d="${d}" fill="none" pathLength="1" class="ch-sline" style="stroke:${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots ? P.slice(0, -1).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.6" style="fill:${color}" opacity=".55"/>`).join('') : ''}
    <circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="3.4" class="ch-send" style="fill:${color}"/></svg>`;
}

/** Mini-Säulen ohne Achsen. vals: Zahlen; hi: Index hervorheben (Standard: Maximum) */
export function sparkbars(vals, { w = 120, h = 36, color = 'currentColor', hi = null, labels = null } = {}) {
  if (!vals.length || vals.every(v => !v)) return '';
  const n = vals.length, mx = Math.max(...vals) || 1, lh = labels ? 12 : 0, bw = w / n, bwe = Math.max(2, Math.min(bw * .64, 22)), top = hi ?? vals.indexOf(Math.max(...vals));
  let s = `<svg class="ch-spark" width="${w}" height="${h + lh}" viewBox="0 0 ${w} ${h + lh}" aria-hidden="true">`;
  vals.forEach((v, i) => {
    const bh = v ? Math.max(3, (h - 2) * v / mx) : 1.5, x = i * bw + (bw - bwe) / 2;
    s += `<rect class="ch-sbar" x="${x.toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${bwe.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(3, bwe / 2).toFixed(1)}" style="fill:${color};--i:${i}" opacity="${i === top ? 1 : v ? .45 : .2}"/>`;
    if (labels) s += `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${h + lh - 1}" text-anchor="middle" class="ch-slab">${esc(labels[i])}</text>`;
  });
  return s + '</svg>';
}

// ---------- Werte per Antippen/Ziehen (Linien- und Säulendiagramme) ----------
// Ein einziger, passiver Listener am Dokument. touch-action: pan-y (CSS) lässt senkrechtes Scrollen frei;
// waagerechtes Ziehen über dem Diagramm verschiebt das Fadenkreuz.
const NS = 'http://www.w3.org/2000/svg';
let tipSvg = null, tipPid = null, tipHide = 0;
function tipData(svg) {
  if (!svg._tip) { try { svg._tip = JSON.parse(svg.dataset.tip || '[]'); } catch (e) { svg._tip = []; } }
  return svg._tip;
}
function tipHideNow(svg) {
  if (!svg) return;
  svg.classList.remove('ch-hovering'); svg.querySelector('.ch-hover')?.remove();
  svg.querySelectorAll('.ch-bar.hi').forEach(b => b.classList.remove('hi')); svg._ti = -1;
}
function tipShow(svg, clientX) {
  const d = tipData(svg); if (!d.length) return;
  const rc = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (clientX - rc.left) * (vb.width / (rc.width || 1));
  let k = 0; for (let i = 1; i < d.length; i++) if (Math.abs(d[i][0] - x) < Math.abs(d[k][0] - x)) k = i;
  if (svg._ti === k) return; svg._ti = k;
  const [px, py, l1, l2, l3] = d[k], T = +svg.dataset.t, B = +svg.dataset.b, W = vb.width, isBar = svg.classList.contains('ch-ib');
  const v = l3 ? `${l2} · ${l3}` : l2, tw = Math.max(l1.length * 6 + 20, v.length * 6.7 + 20), th = 36;
  const tx = Math.max(1, Math.min(W - tw - 1, px - tw / 2)), below = py - th - 12 < -6, ty = below ? Math.min(B - th, py + 14) : py - th - 12;
  let g = svg.querySelector('.ch-hover');
  if (!g) { g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'ch-hover'); svg.appendChild(g); }
  g.innerHTML = (isBar ? '' : `<line x1="${px}" x2="${px}" y1="${T - 6}" y2="${B}" class="ch-cross"/><circle cx="${px}" cy="${py}" r="11" class="ch-hhalo"/><circle cx="${px}" cy="${py}" r="5.2" class="ch-hdot"/>`)
    + `<g class="ch-tip"><rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${tw.toFixed(1)}" height="${th}" rx="11" class="ch-tipbg"/>`
    + `<text x="${(tx + tw / 2).toFixed(1)}" y="${(ty + 14).toFixed(1)}" text-anchor="middle" class="ch-tipd">${esc(l1)}</text>`
    + `<text x="${(tx + tw / 2).toFixed(1)}" y="${(ty + 29).toFixed(1)}" text-anchor="middle" class="ch-tipv">${esc(v)}</text></g>`;
  if (isBar) svg.querySelectorAll('.ch-bar').forEach(b => b.classList.toggle('hi', +b.dataset.i === k));
  svg.classList.add('ch-hovering');
}
if (typeof document !== 'undefined') {
  const svgOf = e => e.target && e.target.closest ? e.target.closest('svg.ch-i') : null;
  document.addEventListener('pointerdown', e => {
    const svg = svgOf(e);
    if (tipSvg && tipSvg !== svg) tipHideNow(tipSvg);
    clearTimeout(tipHide); tipSvg = svg; tipPid = svg ? e.pointerId : null;
    if (svg) tipShow(svg, e.clientX);
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !e.buttons) {
      const svg = svgOf(e);
      if (svg) { if (tipSvg && tipSvg !== svg) tipHideNow(tipSvg); clearTimeout(tipHide); tipSvg = svg; tipShow(svg, e.clientX); }
      else if (tipSvg) { tipHideNow(tipSvg); tipSvg = null; }
      return;
    }
    if (tipSvg && e.pointerId === tipPid && tipSvg.isConnected) tipShow(tipSvg, e.clientX);
  }, { passive: true });
  const end = e => {
    if (!tipSvg || e.pointerId !== tipPid || e.pointerType === 'mouse') return;
    const s = tipSvg; clearTimeout(tipHide); tipHide = setTimeout(() => { tipHideNow(s); if (tipSvg === s) tipSvg = null; }, 2600);
  };
  document.addEventListener('pointerup', end, { passive: true });
  document.addEventListener('pointercancel', end, { passive: true });
}
