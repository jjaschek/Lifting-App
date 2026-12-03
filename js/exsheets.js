// Gemeinsame Sheets für Übungen: Auswahl und Einstellungen
import { esc, fk, icon, uid } from './util.js';
import { S, save, exById, GROUPS } from './store.js';
import { A, openSheet, refreshSheet, closeSheet, sheetHead, numpad, ask, render, toast } from './ui.js';

// ---- Übung auswählen ----
let pickQ = '', pickCb = null;
export function openExPicker(cb, title = 'Übung hinzufügen') {
  pickQ = ''; pickCb = cb;
  openSheet(() => `${sheetHead(title)}
    <input id="exQ" class="field mb" data-in="exQ" placeholder="Suchen oder neue Übung eingeben…" autocomplete="off" value="${esc(pickQ)}">
    <div id="exList">${pickList()}</div>`);
}
function pickList() {
  const q = pickQ.trim().toLowerCase();
  const ex = S.exercises.filter(e => !e.hidden && e.name.toLowerCase().includes(q));
  const exact = S.exercises.some(e => !e.hidden && e.name.toLowerCase() === q);
  let h = q && !exact ? `<button class="btn ghost" data-act="exNew">${icon('plus')} „${esc(pickQ.trim())}“ anlegen</button>` : '';
  for (const g of GROUPS) {
    const list = ex.filter(e => e.group === g).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!list.length) continue;
    h += `<div class="sec" style="margin-top:14px">${g}</div><div class="card list" style="padding:4px 14px">${list.map(e =>
      `<button class="li" data-act="exPick" data-id="${e.id}"><div class="t"><b>${esc(e.name)}</b><span>${e.cfg.sets}×${e.cfg.repMin}–${e.cfg.repMax}${e.cfg.warm ? ' · ' + e.cfg.warm + ' Aufw.' : ''}</span></div>${icon('plus')}</button>`).join('')}</div>`;
  }
  return h || '<div class="empty">Keine Übung gefunden</div>';
}
A.exQ = v => { pickQ = v; const l = document.getElementById('exList'); if (l) l.innerHTML = pickList(); };
A.exPick = d => { const cb = pickCb; closeSheet(); cb && cb(d.id); };
A.exNew = () => {
  const name = pickQ.trim(); if (!name) return;
  const e = { id: uid(), name, group: 'Sonstige', cfg: { warm: 0, sets: 3, repMin: 8, repMax: 12, kg: null, step: 2.5, rest: null } };
  S.exercises.push(e); save();
  const cb = pickCb; closeSheet(); cb && cb(e.id);
  openExCfg(e.id);
};

// ---- Übungseinstellungen ----
let cfgId = null;
export function openExCfg(id) {
  cfgId = id;
  openSheet(() => {
    const e = exById(cfgId); if (!e) return '';
    const c = e.cfg;
    const stp = (k, v, unit = '') => `<div class="stp"><button data-act="cfgStep" data-k="${k}" data-v="-1">−</button><b>${v}${unit}</b><button data-act="cfgStep" data-k="${k}" data-v="1">+</button></div>`;
    return `${sheetHead('Übung bearbeiten')}
    <input class="field mb" data-in="cfgName" value="${esc(e.name)}" placeholder="Name" autocomplete="off">
    <div class="chips mb">${GROUPS.map(g => `<button class="chip ${e.group === g ? 'on' : ''}" data-act="cfgGroup" data-g="${g}">${g}</button>`).join('')}</div>
    <div class="card" style="padding:4px 16px">
      <div class="cfgrow"><span>Aufwärmsätze<small>Gewicht wird automatisch berechnet</small></span>${stp('warm', c.warm)}</div>
      <div class="cfgrow"><span>Arbeitssätze</span>${stp('sets', c.sets)}</div>
      <div class="cfgrow"><span>Wiederholungen min.</span>${stp('repMin', c.repMin)}</div>
      <div class="cfgrow"><span>Wiederholungen max.<small>Erreicht → Gewicht steigern</small></span>${stp('repMax', c.repMax)}</div>
      <div class="cfgrow"><span>Startgewicht<small>Wird genutzt, solange es keinen Verlauf gibt</small></span><button class="valbtn" data-act="cfgKg">${c.kg != null ? fk(c.kg) + ' kg' : '–'}</button></div>
    </div>
    <div class="sec">Steigerung pro Schritt</div>
    <div class="chips">${[1, 1.25, 2, 2.5, 5, 10].map(v => `<button class="chip ${c.step === v ? 'on' : ''}" data-act="cfgSet" data-k="step" data-v="${v}">${fk(v)} kg</button>`).join('')}</div>
    <div class="sec">Pause nach Arbeitssätzen</div>
    <div class="chips">${[null, 60, 90, 120, 150, 180, 240].map(v => `<button class="chip ${c.rest === v ? 'on' : ''}" data-act="cfgSet" data-k="rest" data-v="${v ?? ''}">${v ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') : 'Standard'}</button>`).join('')}</div>
    <button class="btn danger mt" data-act="cfgHide">${icon('trash')} Übung ausblenden</button>`;
  }, { onClose: () => render() });
}
A.cfgName = v => { const e = exById(cfgId); if (e && v.trim()) { e.name = v.trim(); save(); } };
A.cfgGroup = d => { exById(cfgId).group = d.g; save(); refreshSheet(); };
A.cfgStep = d => {
  const c = exById(cfgId).cfg, lim = { warm: [0, 5], sets: [1, 10], repMin: [1, 50], repMax: [1, 50] }[d.k];
  c[d.k] = Math.min(lim[1], Math.max(lim[0], c[d.k] + +d.v));
  if (c.repMin > c.repMax) d.k === 'repMin' ? c.repMax = c.repMin : c.repMin = c.repMax;
  save(); refreshSheet();
};
A.cfgSet = d => { exById(cfgId).cfg[d.k] = d.v === '' ? null : +d.v; save(); refreshSheet(); };
A.cfgKg = () => { const c = exById(cfgId).cfg; numpad({ title: 'Startgewicht', value: c.kg, unit: 'kg', steps: [-c.step, c.step], onOk: v => { c.kg = v; save(); refreshSheet(); } }); };
A.cfgHide = async () => {
  const e = exById(cfgId);
  if (await ask(`„${e.name}“ ausblenden? Dein Verlauf bleibt erhalten.`, 'Ausblenden', true)) {
    e.hidden = true; S.plans.forEach(p => p.ex = p.ex.filter(x => x !== e.id)); save(); closeSheet(); toast('Übung ausgeblendet');
  }
};
