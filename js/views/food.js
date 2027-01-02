// Tab „Ernährung“: Kalorien, Makros, Mahlzeiten, Suche & Barcode-Scanner
import { esc, fk, uid, dk, fromKey, addDays, longDate, icon, r2, fold } from '../util.js';
import { S, save, dayEntries, sumN, scaleN, MODES, modeOn, goalsFor, setModeFrom, suppAll, suppList, suppShown, setSupps, suppOn, dayTotals, reverseInfo, startReverse, reversePreview, waterOn, microTotals, MICRO } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, closeAllSheets, sheetHead, numpad, ask, toast, topSheet } from '../ui.js';
import { ring, donut } from '../charts.js';
import { searchFoods, productByCode } from '../off.js';
import { foodByCode, searchProducts, searchBasics, foodsInfo, foodsProgress, foodsSupported, loadFoods, warmFoods } from '../foods.js';
import { parseLabel, plausible } from '../label.js';
import { friendProduct } from '../social.js';
import { webNutrition, getKey, setKey } from '../websearch.js';
import { burnedOn } from '../energy.js';
import { syncSupps } from '../push.js';
import { SUPP_GROUPS } from '../supps.js';
import { FOOD_TYPES, TYPE_NAME, typeOf, autoType, groupFoods } from '../foodtypes.js';

export const MEALS = [['b', 'Frühstück'], ['l', 'Mittagessen'], ['d', 'Abendessen'], ['s', 'Snacks']];
// Angezeigter Tag. Nicht aktiv gewählt → folgt immer „heute“ (sonst landet morgens alles auf „Gestern“).
let day = dk(), dayPicked = false, hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 3 * 3600e3) dayPicked = false;   // nach > 3 h verborgen wieder bei heute starten
  hiddenAt = 0;
});
export const title = () => 'Ernährung';

/** Reverse Diet: Woche, heutiges Ziel, nächste Steigerung, Fortschritt bis zur Erhaltung */
function reverseCard(day, isToday) {
  const r = reverseInfo(day); if (!r) return '';
  const C = MODES.reverse.color, pct = r.target > r.start ? (r.kcal - r.start) / (r.target - r.start) * 100 : 100;
  const nextDate = fromKey(r.next).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  return `<div class="card revcard" style="border-color:color-mix(in srgb,${C} 45%,transparent)">
    <div class="row between"><b style="color:${MODES.reverse.ink};white-space:nowrap">Reverse Diet · Woche ${r.week}${r.done ? '' : `/${r.weeks}`}</b><span class="mute small" style="white-space:nowrap">+${fk(r.step, 0)} kcal/Woche</span></div>
    <div class="row between mt"><span class="mute small">Start ${fk(r.start, 0)}</span><b>${r.done ? 'Erhaltung erreicht' : `heute ${fk(r.kcal, 0)} kcal`}</b><span class="mute small">Ziel ${fk(r.target, 0)}</span></div>
    <div class="bar" style="margin:8px 0"><i style="width:${Math.max(3, Math.min(100, pct)).toFixed(1)}%;background:${C}"></i></div>
    ${r.done ? `<div class="mute small">Du isst jetzt auf Erhaltungsniveau. Beobachte 1–2 Wochen dein Gewicht und wechsle dann zu Maintain.</div>${isToday ? '<button class="btn sm primary mt" data-act="revDone">Zu Maintain wechseln</button>' : ''}`
      : `<div class="mute small">${r.heldNow ? `Diese Woche bleibt das Ziel gleich. ` : ''}Nächste Steigerung am ${nextDate} auf ${fk(r.nextKcal, 0)} kcal. Protein bleibt gleich, das Plus kommt zu ≈ 70 % aus Kohlenhydraten und 30 % aus Fett.</div>
      ${isToday && r.week > 1 ? `<button class="btn sm mt" data-act="revHold">${r.heldNow ? 'Steigerung diese Woche doch machen' : 'Diese Woche nicht erhöhen'}</button>` : ''}`}
  </div>`;
}
const bar = (v, goal, color) => `<div class="bar"><i style="width:${Math.min(100, goal ? v / goal * 100 : 0).toFixed(1)}%;background:${color}"></i></div>`;

export function view() {
  if (!dayPicked || day > dk()) { day = dk(); dayPicked = false; }
  const es = dayEntries(day), t = dayTotals(day), g = goalsFor(day), isToday = day === dk(), mode = modeOn(day);
  const left = g.kcal - t.kcal, frac = g.kcal ? t.kcal / g.kcal : 0, burn = burnedOn(day);
  const kP = t.p * 4, kC = t.c * 4, kF = t.f * 9, kT = kP + kC + kF;
  const pct = v => kT ? Math.round(v / kT * 100) : 0;
  const fatTot = Math.max(t.f, t.good + t.bad);
  return `<div class="datenav"><button class="ic" data-act="fday" data-v="-1" aria-label="Vortag">${icon('chevL')}</button>
      <b>${isToday ? 'Heute' : day === dk(addDays(new Date(), -1)) ? 'Gestern' : longDate(fromKey(day))}</b>
      <button class="ic" data-act="fday" data-v="1" aria-label="Nächster Tag" ${isToday ? 'disabled style="opacity:.3"' : ''}>${icon('chevR')}</button></div>

    ${isToday ? `<div class="seg" style="margin-bottom:12px">${Object.entries(MODES).map(([k, m]) => `<button class="${mode === k ? 'on' : ''}" style="${mode === k ? `background:${m.color};color:#0b0d12` : ''}" data-act="modeSet" data-v="${k}">${m.label}</button>`).join('')}</div>`
      : `<div class="pill mb" style="background:color-mix(in srgb,${MODES[mode].color} 18%,transparent);color:${MODES[mode].ink}">Modus an diesem Tag: ${MODES[mode].label}</div>`}
    ${mode === 'reverse' ? reverseCard(day, isToday) : ''}
    <div class="card fhero">
      <div class="ringwrap">${ring(frac, { size: 150, thick: 15 })}<div class="c"><b>${fk(Math.abs(Math.round(left)), 0)}</b><span>${left >= 0 ? 'kcal übrig' : 'kcal drüber'}</span></div></div>
      <div class="fstat">
        <div><span>Gegessen</span><b>${fk(Math.round(t.kcal), 0)} kcal</b></div>
        <div><span>Ziel</span><b>${fk(g.kcal, 0)} kcal</b></div>
        <div><span style="color:#ef4444">Verbrannt</span><b style="color:#ef4444">${fk(burn.total, 0)} kcal</b></div>
        <div style="align-items:center"><span>Verteilung</span><span style="display:flex;align-items:center;gap:8px">${donut([{ v: kP, color: 'var(--prot)' }, { v: kC, color: 'var(--carb)' }, { v: kF, color: 'var(--fat)' }], { size: 44, thick: 7 })}</span></div>
        <div class="tiny" style="gap:8px;justify-content:flex-start;flex-wrap:wrap"><span class="lg" style="--c:var(--prot)">P ${pct(kP)} %</span><span class="lg" style="--c:var(--carb)">K ${pct(kC)} %</span><span class="lg" style="--c:var(--fat)">F ${pct(kF)} %</span></div>
      </div>
    </div>

    ${suppHead(day)}<div class="supps" style="--n:${suppCols(suppShown(day).length)}">${suppShown(day).map(x => { const on = !!suppOn(day)[x.id]; return `<button class="supp ${on ? 'on' : ''}" data-act="suppToggle" data-id="${x.id}" aria-pressed="${on}" aria-label="${esc(x.label)}">
      <span class="box">${on ? icon('check') : ''}</span><span class="sl">${esc(x.s)}${x.n.kcal ? `<small>+${x.n.kcal} kcal · ${fk(x.n.f, 1)} g Fett</small>` : ''}</span></button>`; }).join('')}</div>
    ${burn.total ? `<div class="mute tiny" style="margin:-4px 4px 12px">Verbrannt durch Sport (geschätzt): Kraft ≈ ${fk(burn.strength, 0)} · Cardio ≈ ${fk(burn.cardio, 0)} kcal – wird nicht von deinem Ziel abgezogen.</div>` : ''}
    <div class="grid2 mb">
      <div class="macro"><div class="mh"><span>Protein</span><span>${goalPct(t.p, g.p)}</span></div><div class="mv">${fk(Math.round(t.p), 0)} <small>/ ${fk(g.p, 0)} g</small></div>${bar(t.p, g.p, 'var(--prot)')}</div>
      <div class="macro"><div class="mh"><span>Kohlenhydrate</span><span>${goalPct(t.c, g.c)}</span></div><div class="mv">${fk(Math.round(t.c), 0)} <small>/ ${fk(g.c, 0)} g</small></div>${bar(t.c, g.c, 'var(--carb)')}<div class="ms"><span>davon Zucker ${fk(Math.round(t.sug), 0)} g</span></div></div>
      <div class="macro"><div class="mh"><span>Fett</span><span>${goalPct(t.f, g.f)}</span></div><div class="mv">${fk(Math.round(t.f), 0)} <small>/ ${fk(g.f, 0)} g</small></div>
        <div class="bar stack"><i style="width:${g.f ? Math.min(100, t.good / g.f * 100) : 0}%;background:var(--good)"></i><i style="width:${g.f ? Math.min(100, t.bad / g.f * 100) : 0}%;background:var(--bad)"></i><i style="width:${g.f ? Math.max(0, Math.min(100, (t.f - t.good - t.bad) / g.f * 100)) : 0}%;background:#5d6575"></i></div>
        <div class="ms"><span class="lg" style="--c:var(--good)">ungesättigt ${fk(Math.round(t.good), 0)} g</span><span class="lg" style="--c:var(--bad)">gesättigt ${fk(Math.round(t.bad), 0)} g</span></div></div>
      <div class="macro"><div class="mh"><span>Ballaststoffe</span><span>${goalPct(t.fib, g.fib)}</span></div><div class="mv">${fk(Math.round(t.fib), 0)} <small>/ ${fk(g.fib, 0)} g</small></div>${bar(t.fib, g.fib, 'var(--fib)')}</div>
    </div>


    ${waterCard()}
    ${isToday && es.length ? restCard(t, g) : ''}
    ${MEALS.map(([m, name]) => {
      const list = es.filter(e => e.meal === m), k = list.reduce((a, e) => a + e.n.kcal, 0);
      return `<div class="card meal"><div class="mhd"><div><b>${name}</b><span>${fk(Math.round(k), 0)} kcal</span></div><button class="addbtn" data-act="foodAdd" data-m="${m}" aria-label="${name} hinzufügen">${icon('plus')}</button></div>
        ${list.length ? `<div class="tplbtns"><button class="plainlink tplbtn" data-act="tplSave" data-m="${m}">Als Vorlage speichern</button><button class="plainlink tplbtn" data-act="dishFromMeal" data-m="${m}">Als Gericht speichern</button></div>` : ''}
        ${list.length ? `<div class="list">${list.map(e => `<button class="li" data-act="entryEdit" data-id="${e.id}"><div class="t"><b>${esc(e.name)}</b><span>${e.dish ? portTxt(e.portions || 1) : `${e.portions > 1 ? fk(e.portions) + ' Portionen · ' : ''}${e.quick ? 'Schnelleintrag' : fk(e.g, 0) + ' g'}${e.brand ? ' · ' + esc(e.brand) : ''}`} · P ${fk(Math.round(e.n.p), 0)} · K ${fk(Math.round(e.n.c), 0)} · F ${fk(Math.round(e.n.f), 0)}</span></div><span class="v">${fk(Math.round(e.n.kcal), 0)}</span></button>`).join('')}</div>` : ''}
      </div>`;
    }).join('')}
    ${es.length ? '' : `<button class="btn ghost" data-act="copyDay">Mahlzeiten vom Vortag übernehmen</button>`}
    ${microCard(es)}
    <div class="mute tiny" style="padding:4px">„Gesättigt“ umfasst gesättigte Fettsäuren und Transfette. Fehlt beim Produkt die Angabe zu ungesättigten Fetten, wird sie aus Gesamtfett minus gesättigte Fette geschätzt.</div>`;
}
// ---------- Wasser ----------
function waterCard() {
  const v = waterOn(day), goal = S.settings.waterGoal, l = x => fk(x / 1000, 2);
  return `<div class="card water"><div class="row between"><button class="plainbtn" data-act="waterPad" aria-label="Wassermenge eingeben" style="text-align:left"><div class="mute small" style="font-weight:700">Wasser</div><div class="stepnum">${l(v)} <small>/ ${l(goal)} l</small></div></button>
      <div class="row" style="gap:8px">${v ? '<button class="ic" data-act="waterAdd" data-v="-250" aria-label="250 ml abziehen">−</button>' : ''}<button class="btn sm" style="width:auto" data-act="waterAdd" data-v="250">+250</button><button class="btn sm" style="width:auto" data-act="waterAdd" data-v="500">+500</button></div></div>
    <div class="stepbar"><i style="width:${Math.min(100, v / goal * 100).toFixed(1)}%;background:linear-gradient(90deg,#38bdf8,#22d3ee)"></i></div>
    <div class="row between mute tiny" style="margin-top:6px"><span>${v >= goal ? 'Tagesziel erreicht' : `noch ${l(goal - v)} l`}</span><button class="plainlink" data-act="waterGoal">Ziel ändern</button></div></div>`;
}
const setWater = v => { v = Math.max(0, Math.min(15000, Math.round(v))); if (v) S.food.water[day] = v; else delete S.food.water[day]; save(); render(); };
A.waterAdd = d => setWater(waterOn(day) + +d.v);
A.waterPad = () => numpad({ title: 'Wasser an diesem Tag', value: waterOn(day) || '', unit: 'ml', dec: false, steps: [-250, 250], onOk: v => { if (v != null) setWater(v); } });
A.waterGoal = () => numpad({ title: 'Wasserziel pro Tag', value: S.settings.waterGoal, unit: 'ml', dec: false, steps: [-250, 250], onOk: v => { if (v >= 500 && v <= 10000) { S.settings.waterGoal = v; save(); render(); } else if (v != null) toast('Bitte zwischen 500 und 10.000 ml'); } });

// ---------- Mikronährstoffe ----------
let microOpen = false;
A.microTgl = () => { microOpen = !microOpen; render(); };
function microCard(es) {
  if (!es.length) return '';
  const m = microTotals(day), n = es.length;
  return `<div class="card"><button class="plainbtn row between" style="width:100%;text-align:left" data-act="microTgl" aria-expanded="${microOpen}"><b>Mikronährstoffe</b><span class="mute">${icon(microOpen ? 'up' : 'down')}</span></button>
    ${microOpen ? `<div class="mt">${Object.entries(MICRO).map(([k, [l, u, , ref]]) => { const x = m[k], p = x ? x.v / ref * 100 : 0, over = k === 'salt' && p > 100;
      return `<div class="micro"><div class="row between small"><span>${l}</span><span>${x ? `<b>${fk(x.v, x.v < 10 ? 1 : 0)} ${u}</b> <span class="mute">· ${Math.round(p)} %${k === 'salt' ? ' der Obergrenze' : ''}</span>` : '<span class="mute">keine Angaben</span>'}</span></div>
        ${x ? `<div class="bar"><i style="width:${Math.min(100, p).toFixed(1)}%;background:${over ? 'var(--warn)' : 'var(--fib)'}"></i></div><div class="mute tiny">aus ${x.n} von ${n} ${n === 1 ? 'Eintrag' : 'Einträgen'}</div>` : ''}</div>`; }).join('')}</div>
      <div class="mute tiny mt">Nur soweit beim Produkt angegeben – viele Hersteller nennen nur Salz. Niedrige Werte heißen deshalb nicht, dass dir etwas fehlt. Supplemente sind nicht eingerechnet. Vergleich: EU-Referenzmengen für Erwachsene, bei Salz höchstens 6 g pro Tag.</div>` : ''}</div>`;
}
const goalPct = (v, g) => g ? Math.round(v / g * 100) + ' %' : '';
/** Makro-Kachel mit Ring (Wert in der Mitte), optional Innenring + Legende */

// ---------- Noch offen heute + Vorschläge aus eigenen Lebensmitteln ----------
function restSuggestions(kLeft, pLeft) {
  const keys = [...new Set([...S.food.fav, ...S.food.recent])].filter(k => S.food.foods[k]).slice(0, 60);
  const out = [];
  for (const k of keys) {
    const f = S.food.foods[k]; if (!f.n || !(f.n.kcal > 0)) continue;
    const g = f.serving || 100, n = scaleN(f.n, g);
    if (n.kcal > kLeft + 40 || n.p < 4) continue;
    out.push({ k, f, g, n, score: n.p / Math.max(n.kcal, 1) + (n.p >= pLeft * .5 ? .05 : 0) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}
function restCard(t, g) {
  const kLeft = Math.round(g.kcal - t.kcal), pLeft = Math.round(g.p - t.p);
  if (kLeft <= 0 && pLeft <= 0) return `<div class="card rest done"><b>Tagesziele erreicht</b><span class="mute small">Kalorien und Protein sind für heute erledigt ✓</span></div>`;
  const sug = kLeft > 50 && pLeft > 5 ? restSuggestions(kLeft, pLeft) : [];
  const h = new Date().getHours();
  return `<div class="card rest"><div class="row between"><b>Noch offen heute</b><span class="mute tiny">${h >= 17 ? 'für den Abend' : 'bis heute Abend'}</span></div>
    <div class="restnums"><div><b>${kLeft > 0 ? fk(kLeft, 0) : 0}</b><span>kcal</span></div><div><b style="color:var(--prot)">${pLeft > 0 ? fk(pLeft, 0) : 0}</b><span>g Protein</span></div>
      <div><b style="color:var(--carb)">${fk(Math.max(0, Math.round(g.c - t.c)), 0)}</b><span>g Kohlenh.</span></div><div><b style="color:var(--fat)">${fk(Math.max(0, Math.round(g.f - t.f)), 0)}</b><span>g Fett</span></div></div>
    ${kLeft > 0 && pLeft > kLeft / 8 ? '<div class="mute tiny" style="margin-top:6px">Viel Protein bei wenig Kalorien offen – greif zu sehr eiweißreichen Lebensmitteln.</div>' : ''}
    ${sug.length ? `<div class="mute small" style="margin:10px 0 2px;font-weight:700">Passt noch rein</div><div class="list">${sug.map(x => `<div class="li"><div class="t"><b>${esc(x.f.name)}</b><span>${fk(x.g, 0)} g${x.f.serving ? ' (1 Portion)' : ''} · ${fk(Math.round(x.n.kcal), 0)} kcal · ${fk(Math.round(x.n.p), 0)} g Protein</span></div><button class="ic" data-act="restAdd" data-key="${esc(x.k)}" aria-label="Hinzufügen">${icon('plus')}</button></div>`).join('')}</div>` : ''}</div>`;
}
A.restAdd = d => {
  const f = S.food.foods[d.key]; if (!f) return;
  const g = f.serving || 100, m = mealOfNow();
  (S.food.log[day] = S.food.log[day] || []).push({ id: uid(), meal: m, key: d.key, name: f.name, brand: f.brand, g, n: scaleN(f.n, g), ...(f.serving ? { portions: 1 } : {}) });
  S.food.recent = [d.key, ...S.food.recent.filter(x => x !== d.key)].slice(0, 40);
  save(); render(); toast(`${f.name} zu ${MEALS.find(x => x[0] === m)[1]} hinzugefügt`);
};

// ---------- Mahlzeiten-Vorlagen ----------
let tplMeal = 'b', tplName = '';
A.tplSave = d => {
  tplMeal = d.m; tplName = MEALS.find(x => x[0] === d.m)[1];
  openSheet(() => {
    const list = dayEntries(day).filter(e => e.meal === tplMeal), k = list.reduce((a, e) => a + e.n.kcal, 0);
    return `${sheetHead('Als Vorlage speichern')}
      <input class="field mb" data-in="tplName" value="${esc(tplName)}" placeholder="Name, z. B. Skyr-Bowl" autocomplete="off">
      <div class="card list" style="padding:2px 14px">${list.map(e => `<div class="li"><div class="t"><b>${esc(e.name)}</b><span>${e.quick ? 'Schnelleintrag' : fk(e.g, 0) + ' g'}</span></div><span class="v">${fk(Math.round(e.n.kcal), 0)}</span></div>`).join('')}</div>
      <div class="mute small mb">${list.length} Lebensmittel · ${fk(Math.round(k), 0)} kcal</div>
      <button class="btn primary" data-act="tplSaveOk">Vorlage speichern</button>`;
  });
};
A.tplName = v => { tplName = v; };
A.tplSaveOk = () => {
  const name = tplName.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
  const items = dayEntries(day).filter(e => e.meal === tplMeal).map(({ id, meal: _m, ...rest }) => ({ ...rest, n: { ...rest.n } }));
  S.templates.push({ id: uid(), name, items }); save(); closeSheet(); toast(`Vorlage „${name}“ gespeichert`);
};
A.tplUse = d => {
  const tp = S.templates.find(x => x.id === d.id); if (!tp) return;
  (S.food.log[day] = S.food.log[day] || []).push(...tp.items.map(it => ({ ...it, id: uid(), meal, n: { ...it.n } })));
  save(); closeAllSheets(); render(); toast(`${tp.name} eingetragen`);
};
A.tplDel = async d => {
  const tp = S.templates.find(x => x.id === d.id);
  if (tp && await ask(`Vorlage „${tp.name}“ löschen?`, 'Löschen', true)) { S.templates = S.templates.filter(x => x !== tp); save(); refreshSheet(); }
};
// Vorlage bearbeiten: Entwurf, erst „Speichern“ übernimmt Name und Bestandteile
let tplEd = null;
A.tplEdit = d => {
  const tp = S.templates.find(x => x.id === d.id); if (!tp) return;
  tplEd = { id: tp.id, name: tp.name, items: tp.items.map(it => ({ ...it, n: { ...it.n } })) };
  openSheet(() => {
    const its = tplEd.items, k = its.reduce((a, it) => a + (it.n.kcal || 0), 0);
    return `${sheetHead('Vorlage bearbeiten')}
      <input class="field mb" data-in="tplEdName" value="${esc(tplEd.name)}" placeholder="Name der Vorlage" autocomplete="off" aria-label="Name der Vorlage">
      ${its.length ? listCard(its.map((it, i) => `<div class="li"><div class="t"><b>${esc(it.name)}</b><span>${fk(Math.round(it.n.kcal || 0), 0)} kcal · P ${fk(Math.round(it.n.p || 0), 0)} g</span></div>
        ${it.quick || !(it.g > 0) ? '<span class="mute tiny">Schnelleintrag</span>' : `<button class="valbtn" data-act="tplItemG" data-i="${i}" aria-label="Menge ${esc(it.name)}">${fk(it.g, 0)} g</button>`}
        <button class="ic plain" data-act="tplItemDel" data-i="${i}" aria-label="${esc(it.name)} entfernen">${icon('x')}</button></div>`).join(''))
        : '<div class="card empty small">Keine Lebensmittel mehr in der Vorlage.</div>'}
      <div class="mute small mb">${its.length} Lebensmittel · ${fk(Math.round(k), 0)} kcal</div>
      <button class="btn primary" data-act="tplEdSave">Speichern</button>
      <button class="btn danger" data-act="tplEdDel">${icon('trash')} Vorlage löschen</button>`;
  });
};
A.tplEdName = v => { tplEd.name = v; };
A.tplItemG = d => {
  const it = tplEd.items[+d.i]; if (!it) return;
  numpad({ title: it.name + ' · Menge', value: it.g, unit: 'g', steps: [-10, 10], onOk: v => {
    if (v != null && v > 0 && v <= 5000) { const f = v / it.g; for (const k in it.n) if (typeof it.n[k] === 'number') it.n[k] *= f; it.g = Math.round(v * 10) / 10; if (it.dish) it.portions = r2((it.portions || 1) * f); else delete it.portions; }
    else if (v != null) toast('Bitte eine Menge zwischen 0 und 5000 g eingeben');
    refreshSheet();
  } });
};
A.tplItemDel = d => { tplEd.items.splice(+d.i, 1); refreshSheet(); };
A.tplEdSave = () => {
  const tp = S.templates.find(x => x.id === tplEd.id), name = tplEd.name.trim(); if (!tp) return closeSheet();
  if (!name) { toast('Bitte einen Namen eingeben'); return; }
  if (!tplEd.items.length) { toast('Die Vorlage ist leer – lösche sie stattdessen'); return; }
  tp.name = name; tp.items = tplEd.items; save(); closeSheet(); refreshSheet(); toast(`Vorlage „${name}“ gespeichert`);
};
A.tplEdDel = async () => {
  const tp = S.templates.find(x => x.id === tplEd.id); if (!tp) return;
  if (await ask(`Vorlage „${tp.name}“ löschen?`, 'Löschen', true)) { S.templates = S.templates.filter(x => x !== tp); save(); closeSheet(); refreshSheet(); toast('Vorlage gelöscht'); }
};

// ---------- Gerichte: aus Zutaten zusammengestellt, eingetragen nach Portionen ----------
// dishEd = Entwurf im Editor. Ein neues Gericht bleibt beim Schließen als Entwurf erhalten, bis es gespeichert oder verworfen wird.
let dishEd = null, dishPick = false;   // dishPick: Die Lebensmittelsuche sucht gerade eine Zutat
const nSum = items => { const o = {}; for (const it of items) for (const k in it.n) if (typeof it.n[k] === 'number') o[k] = (o[k] || 0) + it.n[k]; return o; };
const nMul = (n, f) => { const o = {}; for (const k in n) if (typeof n[k] === 'number') o[k] = n[k] * f; return o; };
const gSum = items => items.reduce((a, it) => a + (it.quick ? 0 : +it.g || 0), 0);
const portTxt = p => `${fk(p, 2)} ${p === 1 ? 'Portion' : 'Portionen'}`;
const nutGrid = n => `<div class="nutgrid"><div><b>${fk(Math.round(n.kcal || 0), 0)}</b><span>kcal</span></div><div><b style="color:var(--prot)">${fk(n.p || 0, 1)}</b><span>Protein</span></div><div><b style="color:var(--carb)">${fk(n.c || 0, 1)}</b><span>Kohlenh.</span></div><div><b style="color:var(--fat)">${fk(n.f || 0, 1)}</b><span>Fett</span></div></div>`;
const dishRow = (x, local) => { const n = nMul(nSum(x.items), 1 / x.portions);
  return `<div class="li"><button class="plainbtn t" style="text-align:left" data-act="dishUse" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><span>${local ? 'Gericht · ' : ''}je Portion ${fk(Math.round(n.kcal || 0), 0)} kcal · P ${fk(Math.round(n.p || 0), 0)} g</span></button>${local ? '' : `<button class="ic plain" data-act="dishEdit" data-id="${esc(x.id)}" aria-label="Gericht ${esc(x.name)} bearbeiten">${icon('edit')}</button>`}<button class="ic" data-act="dishUse" data-id="${esc(x.id)}" aria-label="${esc(x.name)} eintragen">${icon('plus')}</button></div>`; };
const toItem = ({ id, meal: _m, portions, dish, ...rest }) => ({ ...rest, n: { ...rest.n } });

function openDishEd() {
  openSheet(() => {
    const its = dishEd.items, p = dishEd.portions, n = nMul(nSum(its), 1 / p);
    return `${sheetHead(dishEd.id ? 'Gericht bearbeiten' : 'Neues Gericht')}
      <input class="field mb" data-in="dishName" value="${esc(dishEd.name)}" placeholder="Name, z. B. Chili con Carne" autocomplete="off" aria-label="Name des Gerichts">
      ${its.length ? listCard(its.map((it, i) => `<div class="li"><div class="t"><b>${esc(it.name)}</b><span>${fk(Math.round(it.n.kcal || 0), 0)} kcal · P ${fk(Math.round(it.n.p || 0), 0)} g</span></div>
        ${it.quick || !(it.g > 0) ? '<span class="mute tiny">Schnelleintrag</span>' : `<button class="valbtn" data-act="dishItemG" data-i="${i}" aria-label="Menge ${esc(it.name)}">${fk(it.g, 1)} g</button>`}
        <button class="ic plain" data-act="dishItemDel" data-i="${i}" aria-label="${esc(it.name)} entfernen">${icon('x')}</button></div>`).join(''))
        : '<div class="card empty small">Füge die Zutaten mit der Menge für das ganze Gericht hinzu.</div>'}
      <button class="btn sm mb" data-act="dishItemAdd">${icon('plus')} Zutat hinzufügen</button>
      <div class="card" style="padding:2px 16px"><div class="cfgrow"><span>Das Gericht ergibt</span><button class="valbtn" data-act="dishPortions">${portTxt(p)}</button></div></div>
      ${its.length ? `<div class="mute small" style="font-weight:700;margin:4px 4px 0">Eine Portion</div>${nutGrid(n)}` : ''}
      <button class="btn primary" data-act="dishSave">Gericht speichern</button>
      ${dishEd.id ? `<button class="btn danger" data-act="dishDel">${icon('trash')} Gericht löschen</button><div class="mute tiny">Bereits Eingetragenes bleibt beim Bearbeiten und Löschen unverändert.</div>`
        : its.length ? '<button class="btn ghost" data-act="dishDrop">Entwurf verwerfen</button>' : ''}`;
  }, { dishEd: true });
}
const draftOk = async () => !(dishEd && !dishEd.id && dishEd.items.length) || ask(`Du hast noch einen Entwurf${dishEd.name.trim() ? ` „${dishEd.name.trim()}“` : ''} offen. Verwerfen und weiter?`, 'Verwerfen', true);
A.dishNew = () => { if (!dishEd || dishEd.id) dishEd = { id: '', name: '', portions: 1, items: [] }; openDishEd(); };
A.dishFromMeal = async d => {
  const items = dayEntries(day).filter(e => e.meal === d.m).map(toItem); if (!items.length || !(await draftOk())) return;
  dishEd = { id: '', name: '', portions: 1, items }; openDishEd();
};
A.dishEdit = async d => {
  const x = S.dishes.find(x => x.id === d.id); if (!x || !(await draftOk())) return;
  dishEd = { id: x.id, name: x.name, portions: x.portions, items: x.items.map(it => ({ ...it, n: { ...it.n } })) }; openDishEd();
};
A.dishName = v => { dishEd.name = v; };
A.dishPortions = () => numpad({ title: 'Wie viele Portionen ergibt es?', value: dishEd.portions, steps: [-1, 1], max: 3, onOk: v => { if (v > 0 && v <= 100) dishEd.portions = v; else if (v != null) toast('Bitte zwischen 0 und 100 Portionen'); refreshSheet(); } });
A.dishItemAdd = () => { A.foodAdd({ m: meal, dish: true }); };
A.dishItemG = d => {
  const it = dishEd.items[+d.i]; if (!it) return;
  numpad({ title: it.name + ' · Menge', value: it.g, unit: 'g', steps: [-10, 10], onOk: v => {
    if (v > 0 && v <= 20000) { it.n = nMul(it.n, v / it.g); it.g = Math.round(v * 10) / 10; } else if (v != null) toast('Bitte eine Menge zwischen 0 und 20.000 g eingeben');
    refreshSheet();
  } });
};
A.dishItemDel = d => { dishEd.items.splice(+d.i, 1); refreshSheet(); };
A.dishDrop = async () => { if (await ask('Diesen Entwurf verwerfen?', 'Verwerfen', true)) { dishEd = null; closeSheet(); refreshSheet(); } };
A.dishSave = () => {
  const name = dishEd.name.trim();
  if (!name) { toast('Bitte einen Namen eingeben'); return; }
  if (!dishEd.items.length) { toast('Bitte mindestens eine Zutat hinzufügen'); return; }
  const x = S.dishes.find(x => x.id === dishEd.id), v = { name, portions: dishEd.portions, items: dishEd.items };
  if (x) Object.assign(x, v); else S.dishes.unshift({ id: uid(), ...v });
  dishEd = null; tab = 'dish'; save(); closeSheet(); refreshSheet(); toast(`Gericht „${name}“ gespeichert`);
};
A.dishDel = async () => {
  const x = S.dishes.find(x => x.id === dishEd.id); if (!x) return;
  if (await ask(`Gericht „${x.name}“ löschen? Bereits Eingetragenes bleibt erhalten.`, 'Löschen', true)) { S.dishes = S.dishes.filter(y => y !== x); dishEd = null; save(); closeSheet(); refreshSheet(); toast('Gericht gelöscht'); }
};
// Eintragen: Portionen wählen. per = Nährwerte einer Portion; beim Bearbeiten aus dem Eintrag, damit spätere Änderungen am Gericht nichts Altes ändern
let du = null;
function openDishUse(x, entry) {
  if (entry) { const p = entry.portions > 0 ? entry.portions : 1; du = { id: entry.dish, name: entry.name, entry, p, per: nMul(entry.n, 1 / p), g: entry.g / p, all: 0 }; meal = entry.meal; }
  else du = { id: x.id, name: x.name, entry: null, p: 1, per: nMul(nSum(x.items), 1 / x.portions), g: gSum(x.items) / x.portions, all: x.portions };
  openSheet(() => {
    const opts = [...new Set([.5, 1, 1.5, 2, 3, ...(du.all ? [du.all] : [])])].sort((a, b) => a - b);
    return `${sheetHead(du.entry ? 'Eintrag bearbeiten' : 'Portionen')}
      <div style="font-size:18px;font-weight:750">${esc(du.name)}</div><div class="mute small">1 Portion · ${fk(Math.round(du.per.kcal || 0), 0)} kcal${du.g > 0 ? ` · ${fk(Math.round(du.g), 0)} g Zutaten` : ''}</div>
      <button class="bigamt amtfield" data-act="dishP" aria-label="Eigene Portionszahl eingeben"><span>${fk(du.p, 2)} <small>${du.p === 1 ? 'Portion' : 'Portionen'}</small></span>${icon('edit')}</button>
      <div class="chips">${opts.map(v => `<button class="chip ${v === du.p ? 'on' : ''}" data-act="dishPSet" data-v="${v}">${v === du.all && v !== 1 ? `Alles (${fk(v, 2)})` : fk(v, 2)}</button>`).join('')}</div>
      ${nutGrid(nMul(du.per, du.p))}
      <div class="seg">${MEALS.map(([m, l]) => `<button class="${meal === m ? 'on' : ''}" data-act="mealSet" data-v="${m}">${l.replace('essen', '')}</button>`).join('')}</div>
      <button class="btn primary" data-act="dishAdd">${du.entry ? 'Speichern' : 'Hinzufügen'}</button>
      ${du.entry ? `<button class="btn danger" data-act="entryDel">${icon('trash')} Eintrag löschen</button>` : ''}`;
  });
}
/** Tagebuch-Werte für p Portionen eines Gerichts (gleich für iPhone und Uhr) */
const dishVals = (per, g, p) => ({ g: Math.round(g * p * 10) / 10 || 100, portions: p, n: nMul(per, p) });
export const dishEntry = (x, p) => ({ dish: x.id, name: x.name, brand: '', ...dishVals(nMul(nSum(x.items), 1 / x.portions), gSum(x.items) / x.portions, p) });
A.dishUse = d => { const x = S.dishes.find(x => x.id === d.id); if (x) openDishUse(x); };
A.dishPSet = d => { du.p = +d.v; refreshSheet(); };
A.dishP = () => numpad({ title: 'Wie viele Portionen?', value: du.p, steps: [-.5, .5], max: 3, onOk: v => { if (v > 0 && v <= 100) du.p = v; else if (v != null) toast('Bitte zwischen 0 und 100 Portionen'); refreshSheet(); } });
A.dishAdd = () => {
  const v = { meal, ...dishVals(du.per, du.g, du.p) };
  if (du.entry) Object.assign(du.entry, v); else (S.food.log[day] = S.food.log[day] || []).push({ id: uid(), dish: du.id, name: du.name, brand: '', ...v });
  save(); closeAllSheets(); render(); toast(du.entry ? 'Gespeichert' : `${du.name} · ${portTxt(du.p)} hinzugefügt`);
};

// ---------- Schnelleintrag: nur kcal & Makros, ohne Lebensmittel ----------
const QK = [['kcal', 'Kalorien', 'kcal'], ['p', 'Protein', 'g'], ['c', 'Kohlenhydrate', 'g'], ['f', 'Fett', 'g']];
let qk = null;
function openQuick(entry) {
  qk = { entry: entry || null, name: entry && entry.name !== 'Schnelleintrag' ? entry.name : '', n: Object.fromEntries(QK.map(([k]) => [k, entry ? entry.n[k] ?? null : null])) };
  if (entry) meal = entry.meal;
  openSheet(() => `${sheetHead(qk.entry ? 'Schnelleintrag bearbeiten' : 'Nur kcal & Makros')}
    <input class="field mb" data-in="qkName" placeholder="Name (optional), z. B. Kantine" value="${esc(qk.name)}" autocomplete="off" aria-label="Name (optional)">
    <div class="card" style="padding:2px 16px">${QK.map(([k, l, u]) => `<div class="cfgrow"><span>${l}${k === 'kcal' ? '' : '<small>optional</small>'}</span><button class="valbtn" data-act="qkPad" data-k="${k}">${qk.n[k] == null ? '–' : fk(qk.n[k], k === 'kcal' ? 0 : 1) + ' ' + u}</button></div>`).join('')}</div>
    <div class="seg">${MEALS.map(([m, l]) => `<button class="${meal === m ? 'on' : ''}" data-act="mealSet" data-v="${m}">${l.replace('essen', '')}</button>`).join('')}</div>
    <button class="btn primary" data-act="qkSave">${qk.entry ? 'Speichern' : 'Hinzufügen'}</button>
    ${qk.entry ? `<button class="btn danger" data-act="qkDel">${icon('trash')} Eintrag löschen</button>` : ''}`);
}
A.quickAdd = () => openQuick(null);
A.qkName = v => { qk.name = v; };
A.qkPad = d => {
  const [, l, u] = QK.find(x => x[0] === d.k);
  numpad({ title: l, value: qk.n[d.k], unit: u, dec: d.k !== 'kcal', max: 4, onOk: v => { qk.n[d.k] = v; refreshSheet(); } });
};
A.qkSave = () => {
  const n = qk.n; if (!(n.kcal > 0)) { toast('Bitte die Kalorien eingeben'); return; }
  const nn = { kcal: n.kcal, p: n.p || 0, c: n.c || 0, f: n.f || 0, sug: 0, good: 0, bad: 0, fib: 0 }, name = qk.name.trim() || 'Schnelleintrag';
  if (qk.entry) Object.assign(qk.entry, { name, meal, n: nn });
  else (S.food.log[day] = S.food.log[day] || []).push({ id: uid(), meal, quick: true, name, g: 100, n: nn });
  save(); closeAllSheets(); render(); toast(qk.entry ? 'Gespeichert' : `${name} hinzugefügt`);
};
A.qkDel = async () => {
  if (!(await ask('Eintrag löschen?', 'Löschen', true))) return;
  S.food.log[day] = dayEntries(day).filter(x => x !== qk.entry); save(); closeAllSheets(); render();
};

A.modeSet = async d => {
  if (d.v === modeOn(dk())) return;
  if (d.v === 'reverse') {
    const pv = reversePreview(dk());
    if (pv.start.kcal >= pv.target && !(await ask(`Dein aktuelles Ziel (${fk(pv.start.kcal, 0)} kcal) liegt schon auf oder über der Erhaltung (${fk(pv.target, 0)} kcal). Die Reverse Diet ist für die Zeit nach einer Diät gedacht. Trotzdem starten?`, 'Starten'))) return;
    startReverse(dk()); render(); const r = reverseInfo(dk());
    toast(`Reverse Diet: Start ${fk(r.start, 0)} kcal, diese Woche ${fk(r.kcal, 0)} kcal, Ziel ${fk(r.target, 0)} kcal`); return;
  }
  setModeFrom(dk(), d.v); render();
  const g = S.goalModes[d.v];
  toast(`${MODES[d.v].label}: ${fk(g.kcal, 0)} kcal · ${fk(g.p, 0)} g Protein`);
};
/** Reverse Diet: Steigerung dieser Woche aussetzen bzw. wieder aufnehmen (frühere Wochen bleiben) */
A.revHold = () => {
  const r = reverseInfo(dk()); if (!r) return;
  const l = S.revCfg.holds[r.from] = (S.revCfg.holds[r.from] || []).filter(w => w !== r.week - 1);
  if (!r.heldNow) l.push(r.week - 1);
  save(); render(); toast(r.heldNow ? 'Steigerung diese Woche wieder aktiv' : 'Diese Woche bleibt das Ziel gleich');
};
A.revDone = () => { const r = reverseInfo(dk()), g = S.goalModes.maintain;
  if (r && r.target !== g.kcal) { g.c = Math.max(0, g.c + Math.round((r.target - g.kcal) / 4)); g.kcal = r.target; }   // Maintain übernimmt den erreichten Wert
  setModeFrom(dk(), 'maintain'); render(); toast(`Maintain: ${fk(S.goalModes.maintain.kcal, 0)} kcal`); };
A.suppToggle = d => {
  const m = S.food.supp[day] = S.food.supp[day] || {};
  m[d.id] = !m[d.id]; if (!m[d.id]) delete m[d.id];
  if (!Object.keys(m).length) delete S.food.supp[day];
  save(); render(); syncSupps();
};
// ---------- Supplemente auswählen ----------
const suppCols = n => n <= 5 ? Math.max(3, n) : n === 6 || n === 9 ? 3 : 4;
const suppHead = key => `<div class="row between supphead"><b>Supplemente</b><button class="plainlink" data-act="suppEdit">${suppShown(key).length ? 'Auswahl ändern' : 'Auswählen'}</button></div>`;
A.suppEdit = () => openSheet(() => {
  const cur = suppList(dk()).map(x => x.id), own = suppAll().filter(x => x.own);
  const grp = (t, l) => { const h = [...new Set(l.filter(x => cur.includes(x.id) && x.hint).map(x => x.hint))].map(t => `<div class="mute tiny supphint"><b>${l.filter(x => cur.includes(x.id) && x.hint === t).map(x => esc(x.label)).join(', ')}:</b> ${t}</div>`).join('');
    return `<div class="sec">${t}</div><div class="chips suppsel">${l.map(x => `<button class="chip ${cur.includes(x.id) ? 'on' : ''}" data-act="suppPick" data-id="${x.id}" aria-pressed="${cur.includes(x.id)}">${esc(x.label)}</button>`).join('')}</div>${h}`; };
  return `${sheetHead('Supplemente auswählen')}<div class="mute small" style="padding:0 4px">Tippe an, was du täglich abhaken willst. Die Auswahl gilt ab heute, frühere Tage bleiben unverändert.</div>
    ${SUPP_GROUPS.map(([t, l]) => grp(t, l)).join('')}
    ${own.length ? grp('Eigene', own) : '<div class="sec">Eigene</div>'}
    <div class="row suppnew" style="gap:8px"><input class="field" id="suppNew" maxlength="30" placeholder="Eigenes Supplement" aria-label="Eigenes Supplement" autocomplete="off"><button class="btn sm" data-act="suppAdd">Hinzufügen</button></div>
    <div class="mute tiny" style="padding:12px 4px">Die Liste ist keine Empfehlung. Bei Erkrankungen, Medikamenten oder Schwangerschaft vorher ärztlich abklären.</div>
    <button class="btn primary" data-act="closeSheet">Fertig · ${cur.length} ausgewählt</button>`;
});
const suppSave = ids => { setSupps(ids, dk()); save(); refreshSheet(); render(); syncSupps(); };
A.suppPick = d => {
  const cur = suppList(dk()).map(x => x.id), off = cur.includes(d.id), ids = off ? cur.filter(i => i !== d.id) : [...cur, d.id], F = S.food;
  // eigenes, nie benutztes Supplement verschwindet beim Abwählen ganz
  if (off && d.id.startsWith('own') && !Object.values(F.supp).some(o => o[d.id]) && !F.suppHist.some(h => h.from !== dk() && h.ids.includes(d.id))) F.suppOwn = F.suppOwn.filter(o => o.id !== d.id);
  suppSave(ids);
};
A.suppAdd = () => {
  const v = (document.getElementById('suppNew')?.value || '').trim().slice(0, 30); if (!v) return;
  const cur = suppList(dk()).map(x => x.id); let x = suppAll().find(x => fold(x.label) === fold(v) || fold(x.s.replace(/\u00ad/g, '')) === fold(v));
  if (!x) { if (S.food.suppOwn.length >= 20) { toast('Höchstens 20 eigene Supplemente'); return; } x = { id: 'own' + uid(), label: v }; S.food.suppOwn.push(x); }
  suppSave(cur.includes(x.id) ? cur : [...cur, x.id]); toast(`${x.label} hinzugefügt`);
};
A.fday = d => { const nd = addDays(fromKey(day), +d.v); if (dk(nd) <= dk()) { day = dk(nd); dayPicked = day !== dk(); render(); } };
A.copyDay = () => {
  const prev = dayEntries(dk(addDays(fromKey(day), -1)));
  if (!prev.length) { toast('Am Vortag ist nichts eingetragen'); return; }
  S.food.log[day] = prev.map(e => ({ ...e, id: uid(), n: { ...e.n } })); save(); render(); toast(prev.length + ' Einträge übernommen');
};

// ---------- Hinzufügen: Suche, Zuletzt, Favoriten ----------
let meal = 'b', q = '', results = null, loading = false, err = '', tab = 'recent';
const mealOfNow = () => { const h = new Date().getHours(); return h < 10 ? 'b' : h < 15 ? 'l' : h < 21 ? 'd' : 's'; };
const foodSub = p => `${p.brand ? esc(p.brand) + ' · ' : ''}${p.n.kcal == null ? 'Nährwerte beim Antippen laden' : `${fk(Math.round(p.n.kcal), 0)} kcal · P ${fk(p.n.p ?? 0, 1)} · K ${fk(p.n.c ?? 0, 1)} · F ${fk(p.n.f ?? 0, 1)} je 100 g`}`;
const foodItem = p => `<button class="li" data-act="foodPick" data-key="${esc(p.key)}"><div class="t"><b>${esc(p.name)}</b><span>${foodSub(p)}</span></div>${icon('chevR')}</button>`;
/** Zeile mit Zusatzknopf (Entfernen/Bearbeiten) – Antippen des Textes wählt das Lebensmittel */
const foodRow = (p, extra) => `<div class="li"><button class="plainbtn t" style="text-align:left" data-act="foodPick" data-key="${esc(p.key)}"><b>${esc(p.name)}</b><span>${foodSub(p)}</span></button>${extra}</div>`;
const isOwn = f => !!f && (!!f.own || String(f.key || '').startsWith('own:'));
export const ownList = () => Object.values(S.food.foods).filter(isOwn).sort((a, b) => a.name.localeCompare(b.name, 'de'));
const tplSum = (tp, k) => Math.round(tp.items.reduce((a, it) => a + ((it.n && it.n[k]) || 0), 0));
const tplRow = (tp, local) => `<div class="li"><button class="plainbtn t" style="text-align:left" data-act="tplUse" data-id="${tp.id}"><b>${esc(tp.name)}</b><span>${local ? 'Vorlage · ' : ''}${tp.items.length} Lebensmittel · ${fk(tplSum(tp, 'kcal'), 0)} kcal · P ${fk(tplSum(tp, 'p'), 0)} g</span></button>${local ? '' : `<button class="ic plain" data-act="tplEdit" data-id="${tp.id}" aria-label="Vorlage ${esc(tp.name)} bearbeiten">${icon('edit')}</button>`}<button class="ic" data-act="tplUse" data-id="${tp.id}" aria-label="Eintragen">${icon('plus')}</button></div>`;
const listCard = rows => `<div class="card list" style="padding:2px 14px">${rows}</div>`;

/** Gespeicherte Lebensmittel nach Typ, jede Gruppe auf- und zuklappbar. Lange Listen beginnen zugeklappt; was du umschaltest, merkt sich Lift. */
function typeList(foods, row) {
  const gs = groupFoods(foods), st = S.settings.foodGrp;
  return gs.map(([k, l, fs]) => {
    const open = gs.length === 1 || (st[k] ?? (foods.length <= 12 ? 1 : 0)) === 1;
    return `<div class="card list fgrp"><button class="fgrp-h" data-act="foodGrp" data-k="${k}" data-v="${open ? 0 : 1}" aria-expanded="${open}"${gs.length === 1 ? ' disabled' : ''}><span class="t"><b>${l}</b>${open ? '' : `<span>${esc(fs.map(f => f.name).join(', '))}</span>`}</span><i aria-label="${fs.length} Lebensmittel">${fs.length}</i>${gs.length === 1 ? '' : icon('chevR')}</button>${open ? fs.map(row).join('') : ''}</div>`;
  }).join('');
}
A.foodGrp = d => { S.settings.foodGrp[d.k] = +d.v; save(); updateBody(); };
/** Typ von Hand wählen; '' = wieder automatisch */
function pickType(p, set) {
  openSheet(() => `${sheetHead('Typ wählen')}<div class="card list" style="padding:2px 14px">
    ${[['', `Automatisch (${TYPE_NAME[autoType(p)]})`], ...FOOD_TYPES].map(([k, l]) => `<button class="li" data-act="foodTypeSet" data-v="${k}"><div class="t"><b>${l}</b></div>${(p.type || '') === k ? icon('check') : ''}</button>`).join('')}</div>`);
  typeSet = set;
}
let typeSet = null;
A.foodTypeSet = d => { typeSet(d.v); closeSheet(); refreshSheet(); };
const setType = (p, t) => { if (t) p.type = t; else delete p.type; };
const curT = () => ({ ...cur, type: S.food.foods[cur.key]?.type || cur.type });   // beim Bearbeiten eines Eintrags steht der Typ am gespeicherten Lebensmittel
A.foodType = () => pickType(curT(), t => { setType(cur, t); const f = S.food.foods[cur.key]; if (f && f !== cur) setType(f, t); if (f) save(); });
A.ownType = () => pickType({ key: '', name: own.name, brand: own.brand, type: own.type }, t => { own.type = t; });

// ---------- Offline-Suche: Zuletzt, Favoriten, eigene Lebensmittel und Vorlagen lokal filtern ----------
export function localHits(term) {
  const toks = fold(term).split(/\s+/).filter(Boolean); if (!toks.length) return { foods: [], tpls: [], dishes: [] };
  const hit = s => { const h = fold(s); return toks.every(t => h.includes(t)); };
  const keys = [...new Set([...S.food.fav, ...S.food.recent, ...ownList().map(f => f.key)])];
  const foods = keys.map(k => S.food.foods[k]).filter(f => f && f.n && hit(f.name + ' ' + (f.brand || ''))).slice(0, 25);
  if (dishPick) return { foods, tpls: [], dishes: [] };
  return { foods, dishes: S.dishes.filter(x => hit(x.name)).slice(0, 10), tpls: S.templates.filter(tp => hit(tp.name + ' ' + tp.items.map(it => it.name).join(' '))).slice(0, 10) };
}
const offline = () => navigator.onLine === false;
function localBlock(term, compact, quiet = false) {
  const h = localHits(term), n = h.foods.length + h.tpls.length + h.dishes.length;
  const tip = quiet ? '' : offline() ? '<div class="mute tiny" style="margin:-4px 4px 10px">Offline – durchsucht werden nur deine gespeicherten Lebensmittel und Vorlagen.</div>'
    : compact ? '' : '<div class="mute tiny" style="margin:-4px 4px 10px">Tippe auf die Lupe, um zusätzlich online zu suchen.</div>';
  if (!n) return compact ? tip : `<div class="card empty small">Nichts Gespeichertes zu „${esc(term)}“.</div>${tip}`;
  return `<div class="mute small" style="font-weight:700;margin:2px 4px 6px">Bei dir gespeichert</div>${listCard(h.dishes.map(x => dishRow(x, true)).join('') + h.foods.map(foodItem).join('') + h.tpls.map(tp => tplRow(tp, true)).join(''))}${tip}`;
}
// ---------- Datenbank auf dem Gerät: Treffer schon beim Tippen ----------
let dbRes = null, dbT = null;   // { term, basics, list, fix }
async function runDb(term, now) {
  clearTimeout(dbT); if (!term) { dbRes = null; return; }
  const alive = () => q.trim() === term;
  const go = async () => {
    const [basics, r] = await Promise.all([searchBasics(term).catch(() => []), searchProducts(term, alive).catch(() => ({ list: [], fix: '' }))]);
    if (!r || !alive()) return;
    [...basics, ...r.list].forEach(p => { if (!S.food.foods[p.key]) found[p.key] = p; else delete found[p.key]; });   // Gespeichertes (evtl. selbst korrigiert) hat Vorrang
    dbRes = { term, basics, ...r }; if (document.getElementById('foodQ')) updateBody();
  };
  if (now) return go();
  dbT = setTimeout(go, 160);
}
const dbHas = term => !!dbRes && dbRes.term === term && dbRes.basics.length + dbRes.list.length > 0;
const secHead = t => `<div class="mute small" style="font-weight:700;margin:12px 4px 6px">${t}</div>`;
function dbBlock(term) {
  if (!dbHas(term)) return '';
  const { basics, list, fix } = dbRes;
  return (basics.length ? secHead('Grundnahrungsmittel') + listCard(basics.map(foodItem).join('')) : '')
    + (list.length ? secHead(fix ? `Produkte – gesucht nach „${esc(fix)}“` : 'Produkte') + listCard(list.map(foodItem).join('')) : '');
}
/** Einmal laden: Knopf bzw. Fortschritt; danach nichts mehr */
export function foodsCard() {
  const p = foodsProgress(), i = foodsInfo();
  if (!foodsSupported() || (i && p == null)) return '';
  if (p != null) return `<div class="card" id="foodsCard"><div class="row between"><b>Produktdatenbank wird geladen</b><span class="mute small">${Math.round(p * 100)} %</span></div><div class="bar mt"><i style="width:${Math.round(p * 100)}%;background:var(--acc)"></i></div></div>`;
  return `<div class="card" id="foodsCard"><b>Deutsche Produkte aufs Handy laden</b><div class="mute small" style="margin:4px 0 10px">Über 360.000 Produkte direkt beim Tippen finden und Barcodes ohne Internet erkennen. Einmalig etwa 11 MB.</div><button class="btn primary sm" data-act="foodsLoad">Jetzt laden</button></div>`;
}
A.foodsLoad = async () => {
  const draw = () => { const el = document.getElementById('foodsCard'); if (el) { const h = foodsCard(); if (h) el.outerHTML = h; } };
  try {
    const neu = await loadFoods(draw), i = foodsInfo();
    toast(neu ? `${fk(i.n, 0)} Produkte geladen` : 'Produktdatenbank ist aktuell');
  } catch (e) { toast(offline() ? 'Keine Internetverbindung' : 'Laden hat nicht geklappt. Bitte später erneut versuchen.', { ms: 5000 }); }
  if (document.getElementById('foodBody')) { if (q.trim()) await runDb(q.trim(), true); updateBody(); } else render();
};
/** Beim Öffnen der Suche vorbereiten; einmal im Monat still auf den neuesten Stand bringen */
function prepFoods() {
  warmFoods(); const i = foodsInfo();
  if (i && !offline() && Date.now() - i.t > 30 * 864e5) loadFoods().catch(() => {});
}
function addBody() {
  const term = q.trim(), back = '<button class="pill mb" style="border:0" data-act="foodClear">← Zuletzt & Favoriten</button>';
  if (loading) return (term ? localBlock(term, true) + dbBlock(term) : '') + '<div class="spin"></div>';
  if (err) return back + localBlock(term, true, true) + dbBlock(term) + `<div class="card empty small">${esc(err)}</div>`;
  const known = dbHas(term) ? new Set(dbRes.list.map(p => p.key)) : null, more = results && known ? results.filter(p => !known.has(p.key)) : results;
  if (results) return back + localBlock(term, true) + dbBlock(term) + (more.length
    ? `<div class="mute small" style="font-weight:700;margin:2px 4px 6px">Open Food Facts${known ? ' (online)' : ''}</div>${listCard(more.map(foodItem).join(''))}${webCard(false)}` : webCard(!known));
  if (term) { const has = dbHas(term); return localBlock(term, has, has) + dbBlock(term) + (has && !offline() ? '<div class="mute tiny" style="margin:-4px 4px 10px">Nicht dabei? Tippe auf die Lupe, um zusätzlich online zu suchen.</div>' : '') + foodsCard(); }
  const x = (k, l) => `<button class="ic plain" data-act="foodUnlist" data-key="${esc(k)}" data-l="${l}" aria-label="Aus ${l === 'fav' ? 'Favoriten' : 'Zuletzt'} entfernen">${icon('x')}</button>`;
  const seg = [['recent', 'Zuletzt'], ['fav', 'Favoriten'], ['own', 'Eigene'], ...(dishPick ? [] : [['dish', 'Gerichte'], ['tpl', 'Vorlagen']])].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="foodTab" data-v="${k}">${l}</button>`).join('');
  let list;
  if (tab === 'dish') list = `${S.dishes.length ? listCard(S.dishes.map(x => dishRow(x)).join('')) : '<div class="card empty small">Stell ein Gericht aus Zutaten zusammen und leg fest, wie viele Portionen es ergibt. Beim Eintragen wählst du nur noch die Portionen.</div>'}<button class="btn sm mb" data-act="dishNew">${icon('plus')} ${dishEd && !dishEd.id && dishEd.items.length ? 'Entwurf fortsetzen' : 'Neues Gericht'}</button>`;
  else if (tab === 'tpl') list = S.templates.length ? listCard(S.templates.map(tp => tplRow(tp)).join(''))
    : '<div class="card empty small">Noch keine Vorlagen. Trag eine Mahlzeit ein und tippe in der Mahlzeit auf „Als Vorlage speichern“ – danach kannst du sie hier mit einem Tipp eintragen.</div>';
  else if (tab === 'own') { const l = ownList(); list = l.length ? typeList(l, f => foodRow(f, `<button class="ic plain" data-act="ownEdit" data-key="${esc(f.key)}" aria-label="${esc(f.name)} bearbeiten">${icon('edit')}</button>`))
    : '<div class="card empty small">Hier erscheinen Lebensmittel, die du selbst angelegt hast. Du kannst sie bearbeiten oder löschen.</div>'; }
  else { const keys = (tab === 'recent' ? S.food.recent : S.food.fav).filter(k => S.food.foods[k]);
    const row = f => foodRow(f, x(f.key, tab)), fs = keys.map(k => ({ ...S.food.foods[k], key: k })), top = tab === 'recent' ? fs.splice(0, fs.length > 8 ? 5 : 8) : [];   // die letzten fünf bleiben ganz oben griffbereit
    list = keys.length ? (top.length ? listCard(top.map(row).join('')) : '') + (fs.length ? typeList(fs, row) : '')
      : `<div class="card empty small">${tab === 'recent' ? 'Hier erscheinen deine zuletzt gegessenen Lebensmittel.' : 'Markiere Lebensmittel mit dem Stern, um sie hier zu sammeln.'}</div>`; }
  return `<div class="seg foodseg">${seg}</div>${list}${foodsCard()}`;
}
/** Nur den Inhaltsbereich neu zeichnen – das Suchfeld behält Fokus und Cursor */
function updateBody() { const el = document.getElementById('foodBody'); if (el) el.innerHTML = addBody(); else refreshSheet(); }
const found = {};
A.foodAdd = d => {
  const prev = d.dish ? { q, tab, results, err, dbRes } : null;   // Zutatensuche: danach die Liste darunter wie vorher
  meal = d.m || mealOfNow(); q = ''; results = null; err = ''; loading = false; dbRes = null; prepFoods(); dishPick = !!d.dish;
  if (dishPick && (tab === 'tpl' || tab === 'dish')) tab = 'recent';
  openSheet(() => {
    const name = (MEALS.find(m => m[0] === meal) || [])[1];
    return `${sheetHead(dishPick ? 'Zutat hinzufügen' : name + ' hinzufügen')}
      <div class="searchrow"><input id="foodQ" class="field" data-in="foodQ" data-enter="foodSearch" placeholder="Lebensmittel suchen, z. B. Skyr" value="${esc(q)}" autocomplete="off" enterkeyhint="search"><button class="btn primary" data-act="foodSearch" aria-label="Suchen">${icon('search')}</button></div>
      <div class="grid2 mb"><button class="btn sm" data-act="scanStart">${icon('barcode')} Barcode scannen</button><button class="btn sm" data-act="ownFood">${icon('plus')} Selbst anlegen</button></div>
      ${dishPick ? '' : `<button class="btn sm quickbtn" style="margin-bottom:12px" data-act="quickAdd">${icon('bolt')} Nur kcal & Makros</button>`}
      <div id="foodBody">${addBody()}</div>
      <div class="mute tiny mt">Nährwerte: <b>Open Food Facts</b> (freie Datenbank, ODbL) und <b>Bundeslebensmittelschlüssel 4.0</b>, Max Rubner-Institut (CC BY 4.0). Angaben können unvollständig sein.</div>`;
  }, { onClose: () => { dishPick = false; if (prev) ({ q, tab, results, err, dbRes } = prev); } });
};
A.foodUnlist = d => {
  const l = d.l === 'fav' ? 'fav' : 'recent', f = S.food.foods[d.key];
  S.food[l] = S.food[l].filter(k => k !== d.key); save(); updateBody();
  toast(`${f ? f.name : 'Eintrag'} aus ${l === 'fav' ? 'Favoriten' : 'Zuletzt'} entfernt`);
};
A.ownEdit = d => { const f = S.food.foods[d.key]; if (f) openOwn(f.code || '', '', null, f); };
/** Internetsuche nach Nährwerten: die App sucht selbst (Tavily) und schlägt einen Eintrag vor */
const webUrl = term => 'https://www.google.com/search?q=' + encodeURIComponent(term + ' Nährwerte pro 100 g');
function webCard(empty) {
  const term = (q || '').trim();
  if (!term) return '';
  return `<div class="card" style="${empty ? '' : 'margin-top:12px'}">
    <div style="font-weight:700;margin-bottom:4px">${empty ? 'Nicht in der Datenbank gefunden' : 'Nicht das Richtige dabei?'}</div>
    <div class="mute small mb">${empty ? `Für „${esc(term)}“ gibt es bei Open Food Facts keinen Eintrag. ` : ''}Lift kann die Nährwerte im Internet suchen und dir einen fertigen Eintrag zum Prüfen vorschlagen.</div>
    <button class="btn primary" data-act="webSearch" data-term="${esc(term)}">${icon('search')} Im Internet suchen</button>
    <div class="grid2"><button class="btn sm" data-act="ownFromQuery">${icon('plus')} Selbst anlegen</button><a class="btn sm" href="${webUrl(term)}" target="_blank" rel="noopener" style="text-decoration:none">In Google öffnen</a></div>
  </div>`;
}
A.ownFromQuery = () => openOwn('', (q || '').trim());
A.foodQ = v => { q = v; if (!loading) { results = null; err = ''; } updateBody(); runDb(v.trim()); };   // sofort lokal filtern
A.foodTab = d => { tab = d.v; refreshSheet(); };
A.foodClear = () => { results = null; err = ''; q = ''; dbRes = null; refreshSheet(); };
A.foodSearch = async () => {
  if (!q.trim() || loading) return;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  if (offline()) { results = null; err = 'Keine Internetverbindung – angezeigt werden nur deine gespeicherten Treffer.'; refreshSheet(); return; }
  const asked = q;
  loading = true; err = ''; results = null; refreshSheet();
  let res = null;
  try { res = await searchFoods(asked); res.forEach(p => found[p.key] = p); }
  catch (e) { err = offline() ? 'Keine Internetverbindung – angezeigt werden nur deine gespeicherten Treffer.' : 'Die Datenbank antwortet gerade nicht. Bitte gleich nochmal versuchen.'; }
  loading = false;
  if (q !== asked) { err = ''; updateBody(); return; }   // inzwischen weitergetippt: Ergebnis gehört zur alten Eingabe
  results = res; updateBody();
};
A.foodPick = d => openAmount(found[d.key] || S.food.foods[d.key]);

// ---------- Menge wählen ----------
let cur = null, grams = 100, editEntry = null, pc = 0;   // pc = Anzahl Portionen über den Portion-Button (0 = freie Grammzahl)
function openAmount(prod, entry) {
  if (!prod) return;
  if (!prod.code && prod.n && prod.n.kcal == null) prod.loadFailed = true;   // ohne Barcode lässt sich nichts nachladen
  cur = prod; editEntry = entry || null;
  grams = entry ? entry.g : (prod.serving || 100);
  pc = entry ? (entry.portions || 0) : (prod.serving ? 1 : 0);
  if (entry) meal = entry.meal;
  openSheet(() => {
    if (cur.n.kcal == null) return `${sheetHead('Menge')}<div style="font-size:18px;font-weight:750">${esc(cur.name)}</div><div class="mute small">${esc(cur.brand || '')}</div>
      ${cur.loadFailed ? `<div class="card empty mt">Für dieses Produkt sind keine Nährwerte hinterlegt.</div><button class="btn primary" data-act="ownFromCur">Nährwerte selbst eintragen</button>` : '<div class="spin"></div><div class="mute small" style="text-align:center">Lade Nährwerte …</div>'}`;
    const n = scaleN(cur.n, grams), fav = S.food.fav.includes(cur.key);
    const chips = [...new Set([cur.serving, 50, 100, 150, 200, 250].filter(Boolean))];
    return `${sheetHead(editEntry ? 'Eintrag bearbeiten' : 'Menge', `<button class="ic" data-act="favToggle" aria-label="Favorit" style="color:${fav ? 'var(--carb)' : ''}">${icon('star', fav)}</button>`)}
      <div style="font-size:18px;font-weight:750">${esc(cur.name)}</div><div class="mute small">${esc(cur.brand || '')}${cur.code ? ' · ' + esc(cur.code) : ''}</div>
      <button class="typebtn" data-act="foodType" aria-label="Typ ändern">${TYPE_NAME[typeOf(curT())]}${icon('edit')}</button>
      <button class="bigamt amtfield" data-act="gramsPad" aria-label="Eigene Grammzahl eingeben"><span>${fk(grams, 1)} <small>g</small></span>${icon('edit')}</button>
      <div class="mute tiny" style="text-align:center;margin:-4px 0 8px">Tippe auf die Zahl, um eine eigene Grammzahl einzugeben</div>
      <div class="chips">${cur.serving ? `<button class="chip ${pc ? 'on' : ''}" data-act="portionAdd">${pc > 1 ? fk(pc) + ' × ' : ''}Portion · ${fk(cur.serving)} g${pc ? ' <b>+</b>' : ''}</button>` : ''}${chips.filter(v => v !== cur.serving).map(v => `<button class="chip ${!pc && v === grams ? 'on' : ''}" data-act="gramsSet" data-v="${v}">${fk(v)} g</button>`).join('')}<button class="chip ${!pc && !chips.includes(grams) ? 'on' : ''}" data-act="gramsPad">${icon('edit')} ${!pc && !chips.includes(grams) ? fk(grams, 1) + ' g' : 'Eigene Menge'}</button></div>
      ${cur.odd ? '<div class="mute small" style="margin-top:6px;color:var(--warn)">Bei diesem Produkt passen Kalorien und Nährwerte nicht zusammen. Vergleiche kurz mit der Packung.</div>' : ''}
      ${cur.serving ? `<div class="mute tiny" style="margin-top:6px">Jeder Tipp auf „Portion“ fügt eine weitere Portion hinzu.</div>` : ''}
      <div class="nutgrid"><div><b>${fk(Math.round(n.kcal), 0)}</b><span>kcal</span></div><div><b style="color:var(--prot)">${fk(n.p, 1)}</b><span>Protein</span></div><div><b style="color:var(--carb)">${fk(n.c, 1)}</b><span>Kohlenh.</span></div><div><b style="color:var(--fat)">${fk(n.f, 1)}</b><span>Fett</span></div></div>
      <div class="card list" style="padding:2px 14px">
        ${[['davon Zucker', 'sug'], ['Ungesättigte Fette', 'good'], ['Gesättigte Fette', 'bad'], ['Ballaststoffe', 'fib']].map(([l, k]) => `<div class="li"><div class="t"><b style="font-weight:500">${l}</b></div><span class="v">${cur.n[k] == null ? '<span class="mute">k. A.</span>' : fk(n[k], 1) + ' g'}</span></div>`).join('')}
      </div>
      ${dishPick ? '' : `<div class="seg">${MEALS.map(([m, l]) => `<button class="${meal === m ? 'on' : ''}" data-act="mealSet" data-v="${m}">${l.replace('essen', '')}</button>`).join('')}</div>`}
      <button class="btn primary" data-act="amountSave">${editEntry ? 'Speichern' : dishPick ? 'Zum Gericht hinzufügen' : 'Hinzufügen'}</button>
      ${!editEntry && cur.own && cur.code ? `<a class="btn ghost" style="text-decoration:none" href="https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&action=process&code=${encodeURIComponent(cur.code)}" target="_blank" rel="noopener">Für alle bei Open Food Facts eintragen ↗</a>` : ''}
      ${editEntry ? `<button class="btn danger" data-act="entryDel">${icon('trash')} Eintrag löschen</button>` : ''}`;
  });
  // Unvollständige Suchtreffer im Hintergrund mit vollständigen Nährwerten ergänzen
  if (!entry && prod.code && prod.key.startsWith('off:') && !prod.full) {
    productByCode(prod.code).then(full => {
      if (!full || cur !== prod) return;
      for (const k in full.n) if (full.n[k] != null) prod.n[k] = full.n[k];
      prod.serving = prod.serving || full.serving; prod.full = true;
      if (!entry && grams === 100 && full.serving) grams = full.serving;
      if (topSheet() && cur === prod) refreshSheet();
    }).catch(() => {}).finally(() => { if (prod.n.kcal == null) { prod.loadFailed = true; if (cur === prod) refreshSheet(); } });
  }
}
A.ownFromCur = () => { const code = cur.code; closeSheet(); openOwn(code); };
A.gramsPad = () => numpad({ title: 'Eigene Menge in Gramm', value: '', unit: 'g', steps: [-10, 10], max: 5, onOk: v => { if (v != null && v > 0 && v <= 5000) { grams = Math.round(v * 10) / 10; pc = 0; } else if (v != null) toast('Bitte eine Menge zwischen 0 und 5000 g eingeben'); refreshSheet(); } });
A.gramsSet = d => { grams = +d.v; pc = 0; refreshSheet(); };
A.portionAdd = () => { pc = pc + 1; grams = Math.round(pc * cur.serving * 10) / 10; refreshSheet(); };
A.mealSet = d => { meal = d.v; refreshSheet(); };
// Beim Bearbeiten eines Eintrags trägt cur die Nährwerte des Eintrags – das gespeicherte Lebensmittel nicht damit überschreiben
const keepFood = () => { const k = cur.key; if (!editEntry || !S.food.foods[k]) { const { _entry, ...p } = cur, t = cur.type || S.food.foods[k]?.type; S.food.foods[k] = _entry ? p : cur; if (t) S.food.foods[k].type = t; } return k; };
A.favToggle = () => {
  const k = keepFood();
  S.food.fav = S.food.fav.includes(k) ? S.food.fav.filter(x => x !== k) : [k, ...S.food.fav];
  save(); refreshSheet();
};
A.amountSave = () => {
  const k = keepFood();
  S.food.recent = [k, ...S.food.recent.filter(x => x !== k)].slice(0, 40);
  const n = scaleN(cur.n, grams);
  if (dishPick) {   // Zutat: zurück in den Gericht-Editor
    dishEd.items.push({ key: k, name: cur.name, brand: cur.brand, g: grams, n }); save();
    while (topSheet() && !topSheet().dishEd) closeSheet();
    refreshSheet(); return;
  }
  if (editEntry) { Object.assign(editEntry, { key: k, g: grams, meal, n }); if (pc) editEntry.portions = pc; else delete editEntry.portions; }
  else (S.food.log[day] = S.food.log[day] || []).push({ id: uid(), meal, key: k, name: cur.name, brand: cur.brand, g: grams, n, ...(pc ? { portions: pc } : {}) });
  save(); closeAllSheets(); render();
  toast(editEntry ? 'Gespeichert' : `${cur.name} hinzugefügt`);
};
A.entryEdit = d => {
  const e = dayEntries(day).find(x => x.id === d.id); if (!e) return;
  if (e.quick) return openQuick(e);
  if (e.dish) { editEntry = e; return openDishUse(null, e); }
  const per100 = Object.fromEntries(Object.entries(e.n).map(([k, v]) => [k, v * 100 / e.g])), f = S.food.foods[e.key];
  // Nährwerte immer aus dem Eintrag: ein später bearbeitetes Lebensmittel ändert alte Einträge nicht
  const prod = f ? { ...f, name: e.name, brand: e.brand, n: Object.fromEntries(Object.keys({ ...f.n, ...per100 }).map(k => [k, f.n[k] == null && !per100[k] ? null : per100[k] ?? 0])), _entry: true }
    : { key: e.key || 'own:' + uid(), name: e.name, brand: e.brand, n: per100 };
  openAmount(prod, e);
};
A.entryDel = async () => {
  if (!(await ask('Eintrag löschen?', 'Löschen', true))) return;
  S.food.log[day] = dayEntries(day).filter(x => x !== editEntry); save(); closeAllSheets(); render();
};

// ---------- Eigenes Lebensmittel ----------
let own = null;
const OWN = [['kcal', 'Kalorien', 'kcal'], ['p', 'Protein', 'g'], ['c', 'Kohlenhydrate', 'g'], ['sug', 'davon Zucker', 'g'], ['f', 'Fett', 'g'], ['bad', 'davon gesättigte Fette', 'g'], ['fib', 'Ballaststoffe', 'g'], ['salt', 'Salz', 'g']];
export function openOwn(code = '', name = '', web = null, edit = null) {
  own = { name, brand: '', code, serving: null, n: { kcal: null, p: null, c: null, sug: null, f: null, bad: null, fib: null, salt: null }, good: null, web, type: '' };
  if (edit) Object.assign(own, { name: edit.name || '', brand: edit.brand || '', code: edit.code || '', serving: edit.serving || null, good: edit.n.good ?? null, editKey: edit.key, type: edit.type || '',
    n: Object.fromEntries(OWN.map(([k]) => [k, edit.n[k] ?? null])) });
  if (web) applyCand(web.cands[web.i]);
  openSheet(() => {
    const w = own.web, c = w && w.cands[w.i];
    return `${sheetHead(w ? 'Aus dem Internet – bitte prüfen' : own.editKey ? 'Lebensmittel bearbeiten' : 'Eigenes Lebensmittel')}
    ${w ? `<div class="card" style="border-color:rgba(163,230,53,.35)">
        <div class="mute tiny" style="font-weight:700">QUELLE</div>
        <div style="font-weight:700;margin:2px 0">${esc(c.host)}</div>
        <div class="mute small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.title)}</div>
        ${/^https?:\/\//i.test(c.url || '') ? `<a class="pill mt" style="text-decoration:none" href="${esc(c.url)}" target="_blank" rel="noopener">Quelle öffnen ↗</a>` : ''}
        ${w.cands.length > 1 ? `<div class="mute tiny mt" style="font-weight:700">ANDERE QUELLEN</div><div class="chips mt" style="margin-top:6px">${w.cands.map((x, i) => `<button class="chip ${i === w.i ? 'on' : ''}" data-act="webCand" data-i="${i}">${esc(x.host)} · ${fk(x.n.kcal, 0)} kcal</button>`).join('')}</div>` : ''}
      </div>
      <div class="mute small mb">Die Werte wurden automatisch von der Seite gelesen. Prüfe sie und korrigiere sie bei Bedarf durch Antippen.</div>` : ''}
    ${w || own.editKey ? '' : own.scan ? `<div class="card" style="border-color:${own.scan === 'ok' ? 'rgba(163,230,53,.35)' : 'var(--warn)'}"><b>${own.scan === 'ok' ? 'Vom Etikett gelesen – bitte kurz prüfen' : 'Bitte genau prüfen'}</b><div class="mute small">${own.scan === 'ok' ? 'Vergleiche die Werte mit der Packung und ergänze den Namen.' : 'Kalorien und Nährwerte passen nicht zusammen. Vielleicht wurde eine Zahl falsch gelesen.'}</div><button class="btn sm mt" data-act="labelScan">Noch einmal scannen</button></div>` : `<button class="btn sm mb" data-act="labelScan">${icon('camera')} Nährwerttabelle scannen</button>`}
    <input class="field mb" data-in="ownName" placeholder="Name, z. B. Haferflocken" value="${esc(own.name)}" autocomplete="off">
    <input class="field mb" data-in="ownBrand" placeholder="Marke (optional)" value="${esc(own.brand)}" autocomplete="off">
    <div class="card" style="padding:2px 16px"><div class="cfgrow"><span>Typ</span><button class="valbtn" data-act="ownType">${own.type ? TYPE_NAME[own.type] : own.name ? TYPE_NAME[autoType({ key: '', name: own.name, brand: own.brand })] : 'Automatisch'}</button></div></div>
    <div class="mute small" style="font-weight:700;margin:4px 4px 6px">Nährwerte je 100 g</div>
    <div class="card" style="padding:2px 16px">${OWN.map(([k, l, u]) => `<div class="cfgrow"><span>${l}</span><button class="valbtn" data-act="ownPad" data-k="${k}">${own.n[k] == null ? '–' : fk(own.n[k], 1) + ' ' + u}</button></div>`).join('')}
      <div class="cfgrow"><span>Portionsgröße<small>optional</small></span><button class="valbtn" data-act="ownPad" data-k="serving">${own.serving ? fk(own.serving) + ' g' : '–'}</button></div></div>
    <button class="btn primary" data-act="ownSave">${w ? icon('check') + ' Werte stimmen – speichern' : own.editKey ? 'Änderungen speichern' : 'Speichern & Menge wählen'}</button>
    ${w ? '<button class="btn danger" data-act="closeSheet">Verwerfen</button>' : ''}
    ${own.editKey ? `<button class="btn danger" data-act="ownDel">${icon('trash')} Lebensmittel löschen</button><div class="mute tiny">Bereits eingetragene Mahlzeiten bleiben beim Bearbeiten und Löschen unverändert.</div>` : ''}`;
  });
}
function applyCand(c) {
  for (const k of Object.keys(own.n)) own.n[k] = c.n[k] ?? null;
  own.good = c.n.good ?? null;
}
A.webCand = d => { own.web.i = +d.i; applyCand(own.web.cands[own.web.i]); refreshSheet(); };
A.ownFood = () => openOwn();
// ---------- Nährwerttabelle vom Etikett ----------
function applyLabel(input) {
  const n = parseLabel(input);
  if (!n || !own) { toast('Keine Nährwerttabelle erkannt. Fotografiere sie gerade, nah und ohne Spiegelung.', { ms: 6000 }); return false; }
  for (const k in n) if (n[k] != null) own.n[k] = n[k];
  own.good = null; own.scan = plausible(own.n) ? 'ok' : 'check'; return true;
}
let labelTxt = '';
A.labelScan = async () => {
  labelTxt = '';
  openSheet(() => `${sheetHead('Nährwerttabelle scannen')}
    <div class="card list" style="padding:2px 14px">
      <div class="li"><div class="t"><b>1. Unten ins Feld tippen</b><span>Dann noch einmal tippen, bis das Menü erscheint</span></div></div>
      <div class="li"><div class="t"><b>2. „Text scannen“ wählen</b><span>Kamera auf die Nährwerttabelle halten</span></div></div>
      <div class="li"><div class="t"><b>3. Auslesen</b><span>Lift trägt die Werte ein, du prüfst sie</span></div></div></div>
    <textarea class="field mb" id="labelIn" data-in="labelIn" placeholder="Text der Nährwerttabelle"></textarea>
    <button class="btn primary" data-act="labelRead">Werte auslesen</button>
    <div class="mute tiny">Du kannst auch Text einfügen, den du aus einem Foto kopiert hast.</div>`);
};
A.labelIn = v => { labelTxt = v; };
A.labelRead = () => { if (!labelTxt.trim()) { toast('Bitte zuerst den Text einfügen'); return; } if (applyLabel(labelTxt)) { closeSheet(); refreshSheet(); } };
A.ownName = v => { own.name = v; };
A.ownBrand = v => { own.brand = v; };
A.ownPad = d => {
  const def = d.k === 'serving' ? ['Portionsgröße', 'g'] : OWN.find(o => o[0] === d.k).slice(1);
  numpad({ title: def[0] + (d.k === 'serving' ? '' : ' je 100 g'), value: d.k === 'serving' ? own.serving : own.n[d.k], unit: def[1], onOk: v => { if (d.k === 'serving') own.serving = v; else { if ((d.k === 'f' || d.k === 'bad') && v !== own.n[d.k]) own.good = null; own.n[d.k] = v; } refreshSheet(); } });
};
A.ownSave = () => {
  if (!own.name.trim() || own.n.kcal == null) { toast('Bitte mindestens Name und Kalorien angeben'); return; }
  // ungesättigte Fette: übernommener Wert (Web/bisheriger Eintrag) bleibt, solange Fett und gesättigte Fette unverändert sind
  // (beim Ändern von f oder bad wird own.good verworfen); sonst neu berechnen: max(0, f − bad)
  const n = { ...own.n }; n.good = own.good != null && (own.web || own.editKey) ? Math.min(own.good, n.f ?? own.good) : (n.f != null && n.bad != null ? Math.max(0, n.f - n.bad) : null);
  const f = own.editKey && S.food.foods[own.editKey];
  if (f) {   // bearbeiten: Schlüssel bleibt, Tagebuch-Einträge behalten ihre gespeicherten Nährwerte
    Object.assign(f, { name: own.name.trim(), brand: own.brand.trim(), n: { ...f.n, ...n }, serving: own.serving, own: true }); setType(f, own.type);
    save(); closeSheet(); refreshSheet(); toast('Gespeichert'); return;
  }
  const prod = { key: own.code ? 'off:' + own.code : 'own:' + uid(), code: own.code, name: own.name.trim(), brand: own.brand.trim(), n, serving: own.serving, full: true, own: true }; setType(prod, own.type);
  S.food.foods[prod.key] = prod; save(); closeSheet(); openAmount(prod);
};
A.ownDel = async () => {
  const k = own.editKey, f = S.food.foods[k]; if (!f) return;
  if (!(await ask(`„${f.name}“ löschen? Bereits eingetragene Mahlzeiten bleiben erhalten.`, 'Löschen', true))) return;
  delete S.food.foods[k]; S.food.fav = S.food.fav.filter(x => x !== k); S.food.recent = S.food.recent.filter(x => x !== k);
  save(); closeSheet(); refreshSheet(); toast(`${f.name} gelöscht`);
};

// ---------- Barcode-Scanner ----------
let stream = null, zxControls = null, scanning = false;
A.scanStart = () => {
  openSheet(() => `${sheetHead('Barcode scannen')}
    <div class="scan"><video id="scanV" playsinline muted autoplay></video><div class="frame"></div></div>
    <div id="scanMsg" class="mute small" style="text-align:center">Halte den Barcode in den Rahmen</div>
    <button class="btn ghost mt" data-act="scanManual">Nummer eintippen</button>`,
    { onClose: stopScan, mounted: () => { if (!scanning) startScan(); } });
};
function setMsg(t) { const m = document.getElementById('scanMsg'); if (m) m.textContent = t; }
async function startScan() {
  scanning = true;
  const video = document.getElementById('scanV');
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream; await video.play();
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const loop = async () => {
        if (!scanning) return;
        try { const r = await det.detect(video); if (r.length) return onCode(r[0].rawValue); } catch (e) {}
        setTimeout(loop, 180);
      };
      loop();
    } else {
      if (!window.ZXingBrowser) await loadScript('vendor/zxing-browser.min.js');
      const reader = new window.ZXingBrowser.BrowserMultiFormatReader();
      zxControls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (res) => { if (res && scanning) onCode(res.getText()); });
    }
  } catch (e) {
    scanning = false;
    setMsg(e && e.name === 'NotAllowedError' ? 'Kein Kamerazugriff. Bitte in den iPhone-Einstellungen erlauben (Safari → Kamera).' : 'Kamera konnte nicht gestartet werden. Du kannst die Nummer eintippen.');
  }
}
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function stopScan() {
  scanning = false;
  try { zxControls && zxControls.stop(); } catch (e) {}
  try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  const v = document.getElementById('scanV'); if (v && v.srcObject) { try { v.srcObject.getTracks().forEach(t => t.stop()); } catch (e) {} }
  zxControls = null; stream = null;
}
async function onCode(code) {
  if (!scanning) return;
  stopScan();
  try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
  closeSheet();
  lookup(code);
}
async function lookup(code) {
  const known = S.food.foods['off:' + code];
  if (known) return openAmount(known);
  const own1 = await foodByCode(code).catch(() => null);   // Datenbank auf dem Gerät (auch ohne Netz)
  if (own1) { const k = S.food.foods[own1.key]; if (!k) found[own1.key] = own1; return openAmount(k || own1); }
  toast('Suche Produkt ' + code + ' …');
  try {
    const p = await productByCode(code);
    if (p && p.n.kcal != null) { p.full = true; found[p.key] = p; openAmount(p); return; }
    const fr = await friendProduct(code).catch(() => null);   // hat ein Freund das Produkt angelegt?
    if (fr) { found[fr.key] = fr; openAmount(fr); toast(`Von ${fr.by} eingetragen`); return; }
    q = p ? p.name : code;
    const term = p ? (p.name + ' ' + (p.brand || '')).trim() : code;
    openSheet(() => `${sheetHead(p ? 'Keine Nährwerte hinterlegt' : 'Produkt nicht gefunden')}
      <div class="mute small mb">${p ? `„${esc(p.name)}“ ist bei Open Food Facts ohne Nährwerte eingetragen.` : `Der Barcode ${esc(code)} ist bei Open Food Facts nicht bekannt.`} Trag es einmal ein – beim nächsten Scan wird es sofort erkannt, auch bei deinen Freunden.</div>
      <button class="btn primary" data-act="ownFromScan" data-scan="1" data-code="${esc(code)}" data-name="${esc(p ? p.name : '')}">${icon('camera')} Nährwerttabelle scannen</button>
      <button class="btn" data-act="webSearch" data-term="${esc(term)}" data-code="${esc(code)}" data-name="${esc(p ? p.name : '')}">${icon('search')} Im Internet suchen</button>
      <div class="grid2"><button class="btn sm" data-act="ownFromScan" data-code="${esc(code)}" data-name="${esc(p ? p.name : '')}">${icon('plus')} Selbst anlegen</button><a class="btn sm" href="${webUrl(term)}" target="_blank" rel="noopener" style="text-decoration:none">In Google öffnen</a></div>`);
  } catch (e) {
    // Ohne Netz bzw. Datenbank nicht erreichbar: trotzdem selbst anlegen können (Barcode vorausgefüllt)
    openSheet(() => `${sheetHead('Datenbank nicht erreichbar')}
      <div class="mute small mb">${navigator.onLine === false ? 'Keine Internetverbindung.' : 'Open Food Facts antwortet gerade nicht.'} Du kannst das Produkt mit dem Barcode ${esc(code)} selbst anlegen oder es später erneut versuchen.</div>
      <button class="btn primary" data-act="ownFromScan" data-code="${esc(code)}" data-name="">${icon('plus')} Selbst anlegen</button>
      <button class="btn" data-act="lookupRetry" data-code="${esc(code)}">Erneut versuchen</button>`);
  }
}
A.lookupRetry = d => { closeSheet(); lookup(d.code); };
A.ownFromScan = d => { closeSheet(); openOwn(d.code, d.name); if (d.scan) A.labelScan(); };
A.scanManual = () => { stopScan(); closeSheet(); numpad({ title: 'Barcode-Nummer (EAN)', value: '', dec: false, max: 14, raw: true, onOk: v => { if (v && v.length >= 6) lookup(v); } }); };

// ---------- Internetsuche (Tavily) ----------
let webBusy = false, pendingWeb = null, keyDraft = '';
A.webSearch = d => runWeb(d.term, d.code || '', d.name || '');
async function runWeb(term, code, name) {
  term = (term || '').trim(); if (!term || webBusy) return;
  if (!getKey()) { pendingWeb = { term, code, name }; openKeySetup(); return; }
  webBusy = true;
  let state = { loading: true, err: '' };
  openSheet(() => `${sheetHead('Internetsuche')}
    ${state.loading ? `<div class="spin"></div><div class="mute small" style="text-align:center">Suche Nährwerte für „${esc(term)}“ …</div>`
      : `<div class="card empty">${esc(state.err)}</div>
         <button class="btn primary" data-act="ownFromWebFail">${icon('plus')} Selbst anlegen</button>
         <a class="btn" href="${webUrl(term)}" target="_blank" rel="noopener" style="text-decoration:none">In Google öffnen</a>`}`,
    { webTerm: term });
  try {
    const cands = await webNutrition(term);
    webBusy = false;
    if (!cands.length) { state = { loading: false, err: 'Im Internet wurde keine Nährwerttabelle gefunden, die sich auslesen lässt.' }; refreshSheet(); return; }
    closeSheet();
    openOwn(code, name || term, { cands, i: 0 });
  } catch (e) {
    webBusy = false;
    if (e.code === 'key') { closeSheet(); setKey(''); pendingWeb = { term, code, name }; openKeySetup('Der gespeicherte Schlüssel wurde abgelehnt. Bitte prüfe ihn.'); return; }
    state = { loading: false, err: e.code === 'limit' ? 'Das kostenlose Monatskontingent der Internetsuche ist aufgebraucht.' : e.code === 'net' ? 'Keine Verbindung – die Internetsuche braucht Internet.' : 'Die Internetsuche hat gerade nicht funktioniert. Bitte später erneut versuchen.' };
    refreshSheet();
  }
}
A.ownFromWebFail = () => { const t = topSheet().webTerm; closeSheet(); openOwn('', t); };

export function openKeySetup(msg = '') {
  keyDraft = '';
  openSheet(() => `${sheetHead('Internetsuche einrichten')}
    ${msg ? `<div class="pill mb" style="background:rgba(248,113,113,.15);color:var(--warn)">${esc(msg)}</div>` : ''}
    <div class="mute small mb">Für die automatische Suche nutzt Lift den Suchdienst <b>Tavily</b>. Er ist kostenlos (1.000 Suchen pro Monat, keine Kreditkarte). Einmalig einrichten:</div>
    <div class="card list" style="padding:2px 14px">
      <div class="li"><div class="t"><b>1. Konto anlegen</b><span>Auf tavily.com kostenlos registrieren</span></div><a class="pill" style="text-decoration:none" href="https://app.tavily.com" target="_blank" rel="noopener">Öffnen ↗</a></div>
      <div class="li"><div class="t"><b>2. API-Schlüssel kopieren</b><span>Im Dashboard, beginnt mit „tvly-“</span></div></div>
      <div class="li"><div class="t"><b>3. Hier einfügen</b><span>Der Schlüssel bleibt nur auf diesem iPhone</span></div></div>
    </div>
    <input class="field mb" data-in="keyIn" placeholder="tvly-…" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="btn primary" data-act="keySave">Speichern${pendingWeb ? ' & suchen' : ''}</button>`, { onClose: () => { pendingWeb = null; } });
}
A.keyIn = v => { keyDraft = v.trim(); };
A.keySave = () => {
  if (keyDraft.length < 10) { toast('Bitte den vollständigen Schlüssel einfügen'); return; }
  setKey(keyDraft); const p = pendingWeb; pendingWeb = null; closeSheet(); render(); toast('Schlüssel gespeichert');
  if (p) runWeb(p.term, p.code, p.name);
};
