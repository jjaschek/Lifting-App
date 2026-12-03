// Cardio (Laufband): Einheiten eintragen, bearbeiten, Liste
import { esc, fk, uid, dk, addDays, longDate, icon, fromKey } from '../util.js';
import { S, save } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, numpad, ask, toast } from '../ui.js';
import { cardioCalc, bwOn, hasBody, DEFAULT_KG } from '../energy.js';

export const CARDIO_COLOR = '#f472b6';
const sortedC = () => (S.cardio || []).slice().sort((a, b) => b.start - a.start);
export const cardioOn = key => (S.cardio || []).filter(c => dk(new Date(c.start)) === key);

let c = null, editId = null;
export function openCardio(id) {
  const ex = id ? S.cardio.find(x => x.id === id) : null, last = sortedC()[0];
  editId = ex ? ex.id : null;
  c = ex ? { ...ex } : { start: Date.now(), min: last ? last.min : 30, kmh: last ? last.kmh : 5, incline: last ? last.incline : 0 };
  openSheet(() => {
    const key = dk(new Date(c.start)), kg = bwOn(key), r = cardioCalc(c, kg);
    const field = (k, label, val, unit) => `<div class="cfgrow"><span>${label}</span><button class="valbtn" data-act="cdPad" data-k="${k}">${val} ${unit}</button></div>`;
    const days = [0, 1, 2].map(i => dk(addDays(new Date(), -i)));
    return `${sheetHead(editId ? 'Cardio bearbeiten' : 'Cardio eintragen')}
      <div class="pill mb" style="background:color-mix(in srgb,${CARDIO_COLOR} 16%,transparent);color:${CARDIO_COLOR}">Laufband</div>
      <div class="chips mb">${days.map((d, i) => `<button class="chip ${key === d ? 'on' : ''}" data-act="cdDay" data-d="${d}">${i === 0 ? 'Heute' : i === 1 ? 'Gestern' : longDate(fromKey(d)).split(',')[0]}</button>`).join('')}</div>
      <div class="card" style="padding:2px 16px">
        ${field('min', 'Dauer', fk(c.min, 0), 'min')}
        ${field('kmh', 'Geschwindigkeit', fk(c.kmh, 1), 'km/h')}
        ${field('incline', 'Steigung', fk(c.incline, 1), '%')}
      </div>
      <div class="grid2 mb">
        <div class="kpi"><span>Strecke</span><b>${fk(r.km, 2)} <small>km</small></b></div>
        <div class="kpi"><span>Verbrauch (aktiv)</span><b style="color:${CARDIO_COLOR}">≈ ${fk(r.kcal, 0)} <small>kcal</small></b></div>
      </div>
      <div class="mute tiny mb">Geschätzt nach ACSM aus Geschwindigkeit, Steigung und ${kg ? fk(kg, 1) + ' kg Körpergewicht' : DEFAULT_KG + ' kg (noch kein Gewicht eingetragen)'}; der Grundumsatz ist bereits abgezogen${hasBody() ? '' : ' (genauer mit Größe, Alter und Geschlecht unter „Mehr“)'}.</div>
      <button class="btn primary" data-act="cdSave">${icon('check')} ${editId ? 'Speichern' : 'Einheit speichern'}</button>
      ${editId ? `<button class="btn danger" data-act="cdDel">${icon('trash')} Einheit löschen</button>` : ''}`;
  });
}
A.cardioNew = () => openCardio();
A.cardioEdit = d => openCardio(d.id);
A.cdDay = d => { const t = new Date(c.start), n = fromKey(d.d); n.setHours(t.getHours(), t.getMinutes()); c.start = d.d === dk() ? Date.now() : n.getTime(); refreshSheet(); };
A.cdPad = d => {
  const cfg = { min: ['Dauer', 'min', false, [-5, 5]], kmh: ['Geschwindigkeit', 'km/h', true, [-0.5, -0.1, 0.1, 0.5]], incline: ['Steigung', '%', true, [-1, -0.5, 0.5, 1]] }[d.k];
  numpad({ title: cfg[0], value: c[d.k], unit: cfg[1], dec: cfg[2], steps: cfg[3], onOk: v => {
    if (v == null) return;
    if (d.k === 'min' && !(v > 0 && v <= 600)) return toast('Bitte eine Dauer zwischen 1 und 600 Minuten');
    if (d.k === 'kmh' && !(v > 0 && v <= 30)) return toast('Bitte eine Geschwindigkeit bis 30 km/h');
    if (d.k === 'incline' && !(v >= 0 && v <= 30)) return toast('Bitte eine Steigung zwischen 0 und 30 %');
    c[d.k] = v; refreshSheet();
  } });
};
A.cdSave = () => {
  const r = cardioCalc(c, bwOn(dk(new Date(c.start))));
  const rec = { id: editId || uid(), type: 'treadmill', start: c.start, min: c.min, kmh: c.kmh, incline: c.incline, km: r.km, kcal: r.kcal };
  if (editId) S.cardio = S.cardio.map(x => x.id === editId ? rec : x); else S.cardio.push(rec);
  save(); closeSheet(); render(); toast(`Cardio gespeichert · ≈ ${fk(r.kcal, 0)} kcal`);
};
A.cdDel = async () => {
  if (!(await ask('Diese Cardio-Einheit löschen?', 'Löschen', true))) return;
  S.cardio = S.cardio.filter(x => x.id !== editId); save(); closeSheet(); render();
};

let showAllC = false;
A.toggleAllC = () => { showAllC = !showAllC; render(); };
export function cardioSection() {
  const list = sortedC(), shown = showAllC ? list : list.slice(0, 3);
  return `<div class="sec">Cardio ${list.length > 3 ? `<button data-act="toggleAllC">${showAllC ? 'Weniger' : 'Alle anzeigen'}</button>` : ''}</div>
    ${shown.length ? `<div class="card list" style="padding:2px 14px">${shown.map(x => `<button class="li" data-act="cardioEdit" data-id="${x.id}">
      <span class="dot" style="--pc:${CARDIO_COLOR}"></span>
      <div class="t"><b>Laufband · ${fk(x.min, 0)} min</b><span>${longDate(new Date(x.start))} · ${fk(x.kmh, 1)} km/h · ${fk(x.incline, 1)} % · ${fk(x.km, 2)} km</span></div>
      <span class="v" style="color:${CARDIO_COLOR}">${fk(x.kcal, 0)} kcal</span></button>`).join('')}</div>`
      : '<div class="card empty small">Noch keine Cardio-Einheiten. Trag dein Laufband-Training über „Cardio eintragen“ ein.</div>'}`;
}
