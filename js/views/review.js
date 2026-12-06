// Monatsrückblick: animierte Zusammenfassung eines Monats
import { esc, fk, dk, icon } from '../util.js';
import { spark, sparkbars } from '../charts.js';
import { S, save, exName, dayTotals, goalsFor } from '../store.js';
import { A, openSheet, refreshSheet, sheetHead, render } from '../ui.js';
import { monthStats, stepsKcal } from '../insights.js';
import { bodyMap, toVals, coverage, coveredCount, MKEYS, MUSCLES } from '../muscles.js';
import { exById, volume as volumeOf } from '../store.js';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
let Y = 0, M = 0;
const cnt = (v, dec = 0, suf = '') => `<b class="cnt" data-v="${v}" data-dec="${dec}" data-suf="${esc(suf)}">0${suf}</b>`;
const card = (i, cls, inner) => `<div class="rv ${cls}" style="--i:${i}">${inner}</div>`;
/** Mini-Diagramm rechts oben in einer Karte */
const mini = (svg, cap = '', wide = false) => svg ? `<div class="rvmini${wide ? ' wide' : ''}">${svg}${cap ? `<small>${cap}</small>` : ''}</div>` : '';
/** Tage des Monats als Punkt-Raster (Mo–So), Trainingstage leuchten */
function monthDots(y, m, on) {
  const first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, today = dk();
  let h = '<div class="rvcal" aria-hidden="true">' + ['M', 'D', 'M', 'D', 'F', 'S', 'S'].map(t => `<span class="h">${t}</span>`).join('') + '<span></span>'.repeat(lead);
  for (let d = 1; d <= n; d++) { const k = dk(new Date(y, m, d)); h += `<span class="${on.has(k) ? 'on' : ''}${k === today ? ' now' : ''}" style="--j:${d}"></span>`; }
  return h + '</div>';
}
/** Werte je Kalenderwoche des Monats (Mo-basiert) */
function perWeek(y, m, items) {
  const n = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7, out = Array(Math.ceil((n + lead) / 7)).fill(0);
  for (const [d, v] of items) out[Math.floor((d - 1 + lead) / 7)] += v;
  return out;
}

function body() {
  const st = monthStats(Y, M), now = new Date(), isFuture = new Date(Y, M, 1) > now;
  const nav = `<div class="rvnav"><button class="ic" data-act="rvMonth" data-v="-1" aria-label="Voriger Monat">‹</button><b>${MONTHS[M]} ${Y}</b>
    <button class="ic" data-act="rvMonth" data-v="1" aria-label="Nächster Monat" ${Y === now.getFullYear() && M === now.getMonth() ? 'disabled style="opacity:.3"' : ''}>›</button></div>`;
  const nothing = !st.ws.length && !st.bw.length && !st.foodDays.length && !st.cardio.length && !st.steps;
  if (isFuture || nothing) return nav + '<div class="card empty ill-review">Für diesen Monat gibt es noch keine Daten.</div>';
  let i = 0; const out = [];
  out.push(card(i++, 'hero', `${st.ws.length ? mini(monthDots(Y, M, new Set(st.ws.map(w => dk(new Date(w.start))))), 'Trainingstage') : ''}<span class="rvk">${MONTHS[M]} ${Y}</span><div class="rvbig">${cnt(st.ws.length)}</div><span class="rvl">${st.ws.length === 1 ? 'Krafttraining' : 'Krafttrainings'} an ${st.days} ${st.days === 1 ? 'Tag' : 'Tagen'}</span>
    <div class="rvrow"><span>${cnt(st.sets)}<small>Arbeitssätze</small></span><span>${cnt(st.mins / 60, 1)}<small>Stunden</small></span></div>
`));
  if (st.vol > 0) {
    const t = st.vol / 1000, cars = t / 1.4;
    const wk = perWeek(Y, M, st.ws.map(w => [new Date(w.start).getDate(), volumeOf(w) / 1000]));
    out.push(card(i++, 'vol', `${mini(sparkbars(wk, { w: 108, h: 40, color: 'var(--rc)', labels: wk.map((_, j) => 'W' + (j + 1)) }), 'Tonnen je Woche')}<span class="rvk">Gesamtvolumen</span><div class="rvbig">${cnt(t, 1, ' t')}</div><span class="rvl">bewegt – so viel wie ${cars >= 1 ? `etwa ${fk(Math.round(cars), 0)} ${Math.round(cars) === 1 ? 'Auto' : 'Autos'}` : 'ein halbes Auto'}</span>`));
  }
  if (st.prs.length) out.push(card(i++, 'pr', `<span class="rvk">Neue Bestleistungen</span><div class="rvbig">${cnt(st.prs.length)}</div>
    <div class="rvlist">${(mx => st.prs.slice(0, 4).map((p, j) => `<div style="--g:${Math.max(.08, p.gain / mx).toFixed(2)};--j:${j}"><span>${esc(exName(p.id))}</span><b>+${fk(p.gain, 1)} kg</b></div>`).join(''))(Math.max(...st.prs.slice(0, 4).map(p => p.gain), .1))}</div><span class="rvl tiny">geschätztes 1RM gegenüber deinem bisherigen Bestwert</span>`));
  if (st.ws.length) {
    const items = []; for (const w of st.ws) for (const en of w.entries) { const n = en.sets.filter(s => !s.w).length; if (n) items.push([exById(en.exId), n]); }
    const c = coverage(items), top = MKEYS.filter(k => c[k] > 0).sort((a, b) => c[b] - c[a]).slice(0, 3);
    out.push(card(i++, 'mus', `<span class="rvk">Trainierte Muskeln</span><div class="rvmap">${bodyMap(toVals(c, 40), { h: 150, labels: false })}</div>
      <span class="rvl">${coveredCount(c)} von ${MKEYS.length} Muskelgruppen · am meisten: ${top.map(k => MUSCLES[k]).join(', ')}</span>`));
  }
  if (st.bw.length >= 2) {
    const d = st.bw[st.bw.length - 1].kg - st.bw[0].kg;
    out.push(card(i++, 'bw', `${mini(spark(st.bw.map(b => b.kg), { w: 112, h: 44, color: 'var(--rc)' }), 'Verlauf')}<span class="rvk">Körpergewicht</span><div class="rvbig">${d > 0 ? '+' : d < 0 ? '−' : ''}${cnt(Math.abs(d), 1, ' kg')}</div>
      <span class="rvl">von ${fk(st.bw[0].kg, 1)} auf ${fk(st.bw[st.bw.length - 1].kg, 1)} kg · ${st.bw.length} Einträge</span>`));
  }
  if (st.foodDays.length) {
    const tot = st.foodDays.map(k => [dayTotals(k), goalsFor(k)]);
    const kcal = tot.reduce((a, [t]) => a + t.kcal, 0) / tot.length, p = tot.reduce((a, [t]) => a + t.p, 0) / tot.length;
    const pHit = tot.filter(([t, g]) => t.p >= g.p * .95).length;
    const goalAvg = tot.reduce((a, [, g]) => a + g.kcal, 0) / tot.length;
    out.push(card(i++, 'food', `${mini(spark(tot.map(([t]) => t.kcal), { w: 112, h: 44, color: 'var(--rc)', goal: goalAvg }), 'kcal · Linie = Ziel')}<span class="rvk">Ernährung</span><div class="rvrow"><span>${cnt(kcal)}<small>Ø kcal / Tag</small></span><span>${cnt(p)}<small>Ø g Protein</small></span></div>
      <span class="rvl">${st.foodDays.length} Tage getrackt · Proteinziel an ${pHit} ${pHit === 1 ? 'Tag' : 'Tagen'} erreicht</span>`));
  }
  if (st.cardio.length || st.steps) {
    const avgSteps = st.stepDays.length ? st.steps / st.stepDays.length : 0;
    const stepVals = st.stepDays.slice().sort().map(k => S.steps[k]);
    out.push(card(i++, 'move', `<span class="rvk">Bewegung</span><div class="rvrow">
      ${st.cardio.length ? `<span>${cnt(st.cardio.length)}<small>Cardio-Einheiten</small></span>` : ''}${st.km > 0 ? `<span>${cnt(st.km, 1)}<small>km Laufband</small></span>` : ''}
      ${avgSteps ? `<span>${cnt(avgSteps)}<small>Ø Schritte</small></span>` : ''}</div>
      ${avgSteps ? `<span class="rvl">≈ ${fk(stepsKcal(avgSteps), 0)} kcal pro Tag durchs Gehen</span>` : ''}
      ${stepVals.length >= 3 ? mini(sparkbars(stepVals, { w: 320, h: 34, color: 'var(--rc)' }), 'Schritte je Tag', true) : ''}`));
  }
  out.push(card(i++, 'end', `<span class="rvend">${icon(st.ws.length >= 8 ? 'trophy' : 'star')}</span><span class="rvl" style="font-size:16px">${st.ws.length >= 16 ? 'Starker Monat – bleib dran!' : st.ws.length >= 8 ? 'Solide Arbeit – weiter so!' : 'Jeder Monat zählt – auf den nächsten!'}</span>`));
  return nav + out.join('');
}

/** Zahlen hochzählen lassen */
function countUp() {
  const els = document.querySelectorAll('#sheet .cnt'); const t0 = performance.now(), D = 1100;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = now => {
    let busy = false;
    els.forEach(el => {
      const i = +getComputedStyle(el.closest('.rv')).getPropertyValue('--i') || 0;
      const x = reduce ? 1 : Math.min(1, Math.max(0, (now - t0 - i * 120 - 150) / D)), e = 1 - Math.pow(1 - x, 3);
      el.textContent = fk(+el.dataset.v * e, +el.dataset.dec) + el.dataset.suf;
      if (x < 1) busy = true;
    });
    if (busy) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function openReview(y, m) {
  Y = y; M = m;
  const now = new Date(), pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  if (y === pm.getFullYear() && m === pm.getMonth()) { S.settings.reviewSeen = y + '-' + m; save(); }
  openSheet(() => `${sheetHead('Monatsrückblick')}${body()}`, { onClose: () => render() });
  setTimeout(countUp, 30);
}
A.reviewOpen = d => openReview(+d.y, +d.m);
A.rvMonth = d => {
  const x = new Date(Y, M + +d.v, 1), now = new Date();
  if (x > now) return;
  Y = x.getFullYear(); M = x.getMonth(); refreshSheet(); setTimeout(countUp, 30);
};
