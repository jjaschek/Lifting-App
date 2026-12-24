// Tab „Statistik“: Training, Körper, Ernährung
import { bodyMap, toVals, doneCoverage, coveredCount, muscleBars, MKEYS } from '../muscles.js';
import { esc, fk, dk, fromKey, addDays, monday, shortDate, isoWeek, icon } from '../util.js';
import { S, save, exById, exName, planById, sortedW, work, volume, workSetCount, e1rm, setE1, setKg, setVol, setTxt, dayEntries, sumN, GROUPS, goalsFor, modeOn, MODES, dayTotals, suppAll, suppList, suppOn } from '../store.js';
import { A, render, chart, ask } from '../ui.js';
import { line, bars, heat, hbars, donut } from '../charts.js';
import { openBw } from './more.js';
import { cardioOn, CARDIO_COLOR, CARDIO_TYPES } from './cardio.js';
import { burnedOn, workoutKcal } from '../energy.js';
import { stepsStats, checkinCard, measuresCard } from './insightsui.js';
import { photosCard } from './photos.js';
import { page, setPage, row, rows } from '../nav.js';
import { waterOn } from '../store.js';

let exSel = null;
const SEG = { training: 'Krafttraining', cardio: 'Cardio & Schritte', body: 'Körper', food: 'Ernährung', 'training/ex': 'Übungsfortschritt' };
export const title = () => SEG[page('stats')] || 'Statistik';
/** Auf Unterseiten lassen sich die Karten einklappen */
export const folds = () => !!page('stats');
const GCOL = { Brust: '#fb923c', 'Rücken': '#60a5fa', Schultern: '#facc15', Bizeps: '#34d399', Trizeps: '#22d3ee', Beine: '#c084fc', Core: '#f472b6', Sonstige: '#8a93a5' };

export function view() {
  const p = page('stats');
  if (p) return p === 'training' ? training() : p === 'training/ex' ? exProgress() : p === 'cardio' ? cardio() : p === 'body' ? body() : food();
  const from = Date.now() - 7 * 864e5, wk = S.workouts.filter(w => w.start > from), cd = (S.cardio || []).filter(c => c.start > from);
  const bw = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop(), pm = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
  const ks = []; for (let i = 0; i < 7; i++) { const k = dk(addDays(new Date(), -i)); if (dayEntries(k).length) ks.push(dayTotals(k).kcal); }
  return `<div class="mute small" style="padding:0 4px 10px">Letzte 7 Tage</div>
    ${rows([
      row({ p: 'training', ic: 'dumbbell', t: 'Krafttraining', v: `${wk.length} ${wk.length === 1 ? 'Training' : 'Trainings'}` }),
      row({ p: 'cardio', ic: 'flame', t: 'Cardio & Schritte', v: cd.length ? `${fk(cd.reduce((a, c) => a + c.min, 0), 0)} min` : '' }),
      row({ p: 'body', ic: 'scale', t: 'Körper', v: bw ? `${fk(bw.kg, 1)} kg` : '' }),
      row({ p: 'food', ic: 'food', t: 'Ernährung', v: ks.length ? `Ø ${fk(Math.round(ks.reduce((a, x) => a + x, 0) / ks.length), 0)} kcal` : '' })])}
    ${rows([row({ act: 'reviewOpen', ic: 'star', t: 'Monatsrückblick', s: 'Dein Monat als animierte Zusammenfassung', x: `data-y="${pm.getFullYear()}" data-m="${pm.getMonth()}"` })])}`;
}
A.statSeg = d => { setPage('stats', d.v); render(); };

// ---------- Training ----------
function training() {
  const ws = sortedW(), now = Date.now(), wk = ws.filter(w => w.start > now - 7 * 864e5);
  if (!ws.length) return '<div class="card empty">Sobald du Trainings gespeichert hast, erscheinen hier deine Auswertungen.</div>';
  const avgMin = Math.round(ws.slice(0, 10).reduce((a, w) => a + (w.end - w.start), 0) / Math.min(10, ws.length) / 60000);
  // Wochenvolumen (letzte 10 Wochen)
  const mon0 = monday(new Date()), weeks = [];
  for (let i = 9; i >= 0; i--) { const a = addDays(mon0, -7 * i), b = addDays(a, 7); weeks.push({ a, v: ws.filter(w => w.start >= a && w.start < b).reduce((s, w) => s + volume(w), 0) }); }
  // Heatmap (16 Wochen)
  const cols = [], today = dk();
  const cnt = {}; ws.forEach(w => { const k = dk(new Date(w.start)); cnt[k] = (cnt[k] || 0) + workSetCount(w); });
  for (let i = 15; i >= 0; i--) {
    const a = addDays(mon0, -7 * i), col = [];
    for (let j = 0; j < 7; j++) { const k = dk(addDays(a, j)); col.push(k > today ? null : { key: k, today: k === today, level: !cnt[k] ? 0 : cnt[k] < 10 ? 1 : cnt[k] < 20 ? 2 : 3 }); }
    cols.push(col);
  }
  // Sätze pro Muskelgruppe (7 Tage)
  const per = {}; GROUPS.forEach(g => per[g] = 0);
  wk.forEach(w => w.entries.forEach(e => { const g = exById(e.exId)?.group || 'Sonstige'; per[g] += work(e.sets).length; }));
  return `<div class="grid4">
      <div class="kpi"><span>Trainings · 7 T</span><b>${wk.length}</b></div>
      <div class="kpi"><span>Arbeitssätze · 7 T</span><b>${wk.reduce((a, w) => a + workSetCount(w), 0)}</b></div>
      <div class="kpi"><span>Volumen · 7 T</span><b>${fk(wk.reduce((a, w) => a + volume(w), 0) / 1000, 1)} <small>t</small></b></div>
      <div class="kpi"><span>Verbrauch · 7 T</span><b>≈ ${fk(wk.reduce((a, w) => a + workoutKcal(w), 0), 0)} <small>kcal</small></b></div></div>
    <div class="card"><h3>Wochenvolumen (kg)</h3>${chart('wv', w => bars(weeks.map(x => Math.round(x.v)), weeks.map(x => 'KW' + isoWeek(x.a)), { w, color: '#a3e635', fmt: v => fk(v / 1000, 1) + ' t' }))}</div>
    <div class="card"><h3>Trainingstage · letzte 16 Wochen</h3>${chart('hm', w => heat(cols, { w }))}<div class="mute tiny mt">Je heller, desto mehr Arbeitssätze an dem Tag.</div></div>
    ${(c => `<div class="card"><h3>Trainierte Muskeln · letzte 7 Tage</h3><div class="mapbox">${bodyMap(toVals(c, 14), { h: 200 })}</div>
      <div class="row between mb"><b>${coveredCount(c)} von ${MKEYS.length} Muskelgruppen</b><span class="mute small">erledigte Arbeitssätze</span></div>
      ${muscleBars(c, { ref: 20, unit: 'Sätze in den letzten 7 Tagen', target: [10, 20] })}</div>`)(doneCoverage(7))}
    ${rows([row({ p: 'training/ex', ic: 'chart', t: 'Übungsfortschritt', s: 'Maximalgewicht und Volumen je Übung' })])}`;
}
/** Unterseite: Fortschritt einer Übung */
function exProgress() {
  const ws = sortedW(); if (!ws.length) return '<div class="card empty">Noch keine Trainings gespeichert.</div>';
  const used = []; ws.forEach(w => w.entries.forEach(e => { if (!used.includes(e.exId)) used.push(e.exId); }));
  if (!used.includes(exSel)) exSel = used[0];
  const pts = ws.slice().reverse().map(w => { const e = w.entries.find(x => x.exId === exSel); if (!e) return null; const s = work(e.sets); return s.length ? { x: w.start, e1: Math.max(...s.map(setE1)), top: Math.max(...s.map(setKg)), vol: s.reduce((a, z) => a + setVol(z), 0), sets: s } : null; }).filter(Boolean);
  const best = pts.length ? Math.max(...pts.map(p => p.e1)) : 0, top = pts.length ? Math.max(...pts.map(p => p.top)) : 0;

  return `<div class="chips mb" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px">${used.map(id => `<button class="chip ${id === exSel ? 'on' : ''}" style="flex:none" data-act="statEx" data-id="${id}">${esc(exName(id))}</button>`).join('')}</div>
    <div class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      <div class="kpi"><span>Bestes 1RM*</span><b>${fk(Math.round(best * 10) / 10)}</b></div>
      <div class="kpi"><span>Max. Gewicht</span><b>${fk(top)}</b></div>
      <div class="kpi"><span>Einheiten</span><b>${pts.length}</b></div></div>
    <div class="card"><h3>Geschätztes Maximalgewicht (1RM, kg)</h3>${chart('e1', w => line(pts.map(p => ({ x: p.x, y: Math.round(p.e1 * 10) / 10 })), { w, color: '#a3e635' }))}</div>
    <div class="card"><h3>Volumen pro Einheit (kg)</h3>${chart('ev', w => bars(pts.slice(-12).map(p => Math.round(p.vol)), pts.slice(-12).map(p => shortDate(new Date(p.x))), { w, color: '#60a5fa' }))}</div>
    <div class="card"><h3>Letzte Einheiten</h3><div class="list sess">${pts.slice(-6).reverse().map(p => `<div class="li"><div class="t"><b style="font-weight:600">${shortDate(new Date(p.x))}</b></div><span class="small">${p.sets.map(s => setTxt(s, fk)).join(' · ')}</span></div>`).join('')}</div></div>
    <div class="mute tiny">* geschätzt nach Epley: Gewicht × (1 + Wdh/30)</div>`;
}
A.statEx = d => { exSel = d.id; render(); };

// ---------- Körper ----------
function body() {
  const bw = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d));
  const pts = bw.map(b => ({ x: fromKey(b.d).getTime(), y: b.kg }));
  const last = bw[bw.length - 1];
  const avg7 = (() => { const c = Date.now() - 7 * 864e5, l = pts.filter(p => p.x > c); return l.length ? l.reduce((a, p) => a + p.y, 0) / l.length : null; })();
  const ago = d => { const c = Date.now() - d * 864e5, p = pts.filter(q => q.x <= c).pop(); return p && last ? last.kg - p.y : null; };
  const d30 = ago(30), d7 = ago(7);
  const sign = v => v == null ? '–' : (v > 0 ? '+' : '') + fk(v, 1);
  return `<button class="btn primary" data-act="bwAdd">${icon('plus')} Gewicht eintragen</button>
    <div class="grid4">
      <div class="kpi"><span>Aktuell</span><b>${last ? fk(last.kg, 1) : '–'} <small>kg</small></b></div>
      <div class="kpi"><span>Ø 7 Tage</span><b>${avg7 ? fk(avg7, 1) : '–'} <small>kg</small></b></div>
      <div class="kpi"><span>Änderung 7 T</span><b>${sign(d7)} <small>kg</small></b></div>
      <div class="kpi"><span>Änderung 30 T</span><b>${sign(d30)} <small>kg</small></b></div></div>
    <div class="card"><h3>Körpergewicht · dicke Linie = 7-Tage-Schnitt</h3>${chart('bw', w => line(pts.slice(-90), { w, color: '#60a5fa', avg: 7 }))}</div>
    ${checkinCard()}
    ${measuresCard()}
    ${photosCard()}
    <div class="card"><h3>Einträge</h3><div class="list">${bw.slice(-14).reverse().map(b => `<div class="li"><div class="t"><b style="font-weight:600">${fromKey(b.d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</b></div><span class="v">${fk(b.kg, 1)} kg</span><button class="ic plain" data-act="bwDel" data-d="${b.d}" aria-label="Löschen">${icon('x')}</button></div>`).join('') || '<div class="empty small">Noch keine Einträge</div>'}</div></div>`;
}
A.bwAdd = () => openBw();
A.bwDel = async d => { if (await ask('Eintrag löschen?', 'Löschen', true)) { S.bw = S.bw.filter(b => b.d !== d.d); save(); render(); } };

// ---------- Ernährung ----------
function food() {
  const days = []; for (let i = 13; i >= 0; i--) { const d = addDays(new Date(), -i), k = dk(d); days.push({ d, k, t: dayTotals(k), n: dayEntries(k).length }); }
  const s7 = days.slice(-7), sup7 = suppAll().filter(x => suppList(dk()).some(y => y.id === x.id) || s7.some(dd => suppOn(dd.k)[x.id]));
  const logged = days.filter(x => x.n), last7 = days.slice(-7).filter(x => x.n), g = goalsFor(dk());
  if (!logged.length) return '<div class="card empty ill-food">Sobald du Mahlzeiten einträgst, siehst du hier deine Auswertungen.</div>';
  const avg = k => last7.length ? last7.reduce((a, x) => a + x.t[k], 0) / last7.length : 0;
  const inGoal = last7.filter(x => { const gg = goalsFor(x.k); return Math.abs(x.t.kcal - gg.kcal) <= gg.kcal * .1; }).length;
  const aP = avg('p') * 4, aC = avg('c') * 4, aF = avg('f') * 9, tot = aP + aC + aF || 1;
  return `<div class="grid4">
      <div class="kpi"><span>Ø Kalorien · 7 T</span><b>${fk(Math.round(avg('kcal')), 0)}</b></div>
      <div class="kpi"><span>Ø Protein · 7 T</span><b>${fk(Math.round(avg('p')), 0)} <small>g</small></b></div>
      <div class="kpi"><span>Ø Ballaststoffe</span><b>${fk(Math.round(avg('fib')), 0)} <small>g</small></b></div>
      <div class="kpi"><span>Tage im Ziel (±10 %)</span><b>${inGoal}<small>/${last7.length}</small></b></div></div>
    <div class="card"><h3>Kalorien pro Tag · 14 Tage <span style="color:${MODES[modeOn(dk())].ink}">· Ziel ${MODES[modeOn(dk())].label}</span></h3>${chart('fk', w => bars(days.map(x => Math.round(x.t.kcal)), days.map(x => shortDate(x.d).slice(0, 5)), { w, goal: g.kcal, color: '#a3e635' }))}</div>
    <div class="card"><h3>Ø Makro-Verteilung · 7 Tage</h3><div class="row" style="gap:18px">${donut([{ v: aP, color: 'var(--prot)' }, { v: aC, color: 'var(--carb)' }, { v: aF, color: 'var(--fat)' }], { size: 120, thick: 18 })}
      <div class="grow">${[['Protein', aP, avg('p'), 'var(--prot)'], ['Kohlenhydrate', aC, avg('c'), 'var(--carb)'], ['Fett', aF, avg('f'), 'var(--fat)']].map(([l, k, gr, c]) => `<div class="row between" style="margin:8px 0"><span class="lg small" style="--c:${c};font-weight:650">${l}</span><span class="small"><b>${Math.round(k / tot * 100)} %</b> <span class="mute">· ${fk(Math.round(gr), 0)} g</span></span></div>`).join('')}</div></div></div>
    <div class="card"><h3>Protein pro Tag (g)</h3>${chart('fp', w => line(logged.map(x => ({ x: x.d.getTime(), y: Math.round(x.t.p) })), { w, color: '#60a5fa', goal: g.p }))}</div>
    ${days.some(x => waterOn(x.k)) ? `<div class="card"><h3>Wasser pro Tag (Liter)</h3>${chart('wa', w => bars(days.map(x => waterOn(x.k) / 1000), days.map(x => shortDate(x.d).slice(0, 5)), { w, goal: S.settings.waterGoal / 1000, color: '#38bdf8', fmt: v => fk(v, 1) }))}</div>` : ''}
    ${sup7.length ? `<div class="card"><h3>Supplemente · letzte 7 Tage</h3>${hbars(sup7.map(x => ({ label: x.label, v: days.slice(-7).filter(dd => suppOn(dd.k)[x.id]).length, color: '#a78bfa' })), { fmt: v => v + '/7' })}</div>` : ''}
    <div class="card"><h3>Fette · ungesättigt vs. gesättigt (Ø 7 Tage)</h3>${hbars([{ label: 'Ungesättigt', v: avg('good'), color: 'var(--good)' }, { label: 'Gesättigt', v: avg('bad'), color: 'var(--bad)' }], { unit: ' g' })}</div>`;
}

// ---------- Cardio ----------
function cardio() {
  const all = (S.cardio || []).slice().sort((a, b) => a.start - b.start);
  if (!all.length) return stepsStats() + `<div class="card empty ill-cardio">Noch keine Cardio-Einheiten. Trag sie im Training-Tab über „Cardio eintragen“ ein.</div>`;
  const now = Date.now(), wk = all.filter(c => c.start > now - 7 * 864e5);
  const days = []; for (let i = 13; i >= 0; i--) { const d = addDays(new Date(), -i), k = dk(d), l = cardioOn(k); days.push({ d, k, min: l.reduce((a, c) => a + c.min, 0), km: l.reduce((a, c) => a + c.km, 0), b: burnedOn(k) }); }
  const sum = (l, k) => l.reduce((a, c) => a + (c[k] || 0), 0);
  const tm = all.filter(c => (c.type || 'treadmill') === 'treadmill');
  return stepsStats() + `<div class="grid4">
      <div class="kpi"><span>Einheiten · 7 T</span><b>${wk.length}</b></div>
      <div class="kpi"><span>Minuten · 7 T</span><b>${fk(sum(wk, 'min'), 0)}</b></div>
      <div class="kpi"><span>Laufstrecke · 7 T</span><b>${fk(sum(wk, 'km'), 1)} <small>km</small></b></div>
      <div class="kpi"><span>Verbrauch · 7 T</span><b>≈ ${fk(sum(wk, 'kcal'), 0)} <small>kcal</small></b></div></div>
    <div class="card"><h3>Cardio-Minuten pro Tag · 14 Tage</h3>${chart('cm', w => bars(days.map(x => Math.round(x.min)), days.map(x => shortDate(x.d)), { w, color: CARDIO_COLOR, empty: 'In den letzten 14 Tagen kein Cardio' }))}</div>
    <div class="card"><h3>Sport-Verbrauch pro Tag (Kraft + Cardio, kcal)</h3>${chart('bk', w => bars(days.map(x => x.b.total), days.map(x => shortDate(x.d)), { w, color: '#fb923c' }))}<div class="mute tiny mt">Geschätzte Aktivkalorien – werden nicht von den Ernährungszielen abgezogen.</div></div>
    <div class="card"><h3>Nach Art · letzte 30 Tage</h3>${hbars(Object.entries(CARDIO_TYPES).map(([k, l]) => { const m = all.filter(c => (c.type || 'treadmill') === k && c.start > now - 30 * 864e5); return { label: l, v: sum(m, 'min'), color: k === 'kickbox' ? '#fb7185' : CARDIO_COLOR }; }).filter(x => x.v > 0), { unit: ' min' })}</div>
    ${tm.length ? `<div class="card"><h3>Laufband · Geschwindigkeit je Einheit (km/h)</h3>${chart('cs', w => line(tm.slice(-30).map(c => ({ x: c.start, y: c.kmh })), { w, color: CARDIO_COLOR, unit: 'km/h' }))}
      <div class="mute tiny mt">Ø Steigung (letzte 10 Laufband-Einheiten): ${fk(sum(tm.slice(-10), 'incline') / Math.min(10, tm.length), 1)} %</div></div>` : ''}`;
}
