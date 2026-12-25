// Cardio: Laufband, Kickboxen und weitere Sportarten – Einheiten eintragen, bearbeiten, Liste
import { esc, fk, uid, dk, addDays, longDate, icon, fromKey } from '../util.js';
import { S, save } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, numpad, ask, toast } from '../ui.js';
import { animSvg, ANIM } from '../anim.js';
import { anyCardioCalc, KICK_LEVELS, bwOn, hasBody, DEFAULT_KG, ACT, actLevel } from '../energy.js';

export const CARDIO_COLOR = '#f472b6';
export const CARDIO_TYPES = { treadmill: 'Laufband', kickbox: 'Kickboxen', ...Object.fromEntries(Object.entries(ACT).map(([k, a]) => [k, a.label])) };
const typeName = x => CARDIO_TYPES[x.type || 'treadmill'] || 'Cardio';
/** Animation einer Sportart (jede hat eine eigene) */
const animKey = type => ANIM[type]?.cardio ? type : 'treadmill';
const thumb = (type, size) => animSvg(animKey(type), size);
const sortedC = () => (S.cardio || []).slice().sort((a, b) => b.start - a.start);
export const cardioOn = key => (S.cardio || []).filter(c => dk(new Date(c.start)) === key);
/** Kurzbeschreibung einer Einheit für Listen */
export const cardioLabel = x => `${typeName(x)} · ${fk(x.min, 0)} min`;
export const cardioDetail = x => x.type === 'kickbox'
  ? `Intensität ${(KICK_LEVELS[x.level] || KICK_LEVELS.normal).label}`
  : x.type === 'run' ? `${fk(x.kmh, 1)} km/h · ${fk(x.km, 2)} km`
  : ACT[x.type] ? `${actLevel(x)[0]}${x.dist ? ' · ' + fk(x.dist, 2) + ' km' : ''}`
  : `${fk(x.kmh, 1)} km/h · ${fk(x.incline, 1)} % · ${fk(x.km, 2)} km`;

let c = null, editId = null;
export function openCardio(id) {
  const ex = id ? S.cardio.find(x => x.id === id) : null;
  editId = ex ? ex.id : null;
  if (ex) c = { ...ex, type: ex.type || 'treadmill' };
  else {
    const last = sortedC()[0], type = last ? (last.type || 'treadmill') : 'treadmill';
    c = { start: Date.now(), type, ...defaultsFor(type) };
  }
  openSheet(view);
}
function defaultsFor(type) {
  const last = sortedC().find(x => (x.type || 'treadmill') === type);
  return type === 'kickbox'
    ? { min: last ? last.min : 60, level: last ? last.level : 'normal' }
    : type === 'run' ? { min: last ? last.min : 30, kmh: last ? last.kmh : 9 }
    : ACT[type] ? { min: last ? last.min : 45, level: last && ACT[type].lv[last.level] ? last.level : ACT[type].lv.normal ? 'normal' : Object.keys(ACT[type].lv)[0] }
    : { min: last ? last.min : 30, kmh: last ? last.kmh : 5, incline: last ? last.incline : 0 };
}
function view() {
  const key = dk(new Date(c.start)), kg = bwOn(key), r = anyCardioCalc(c, kg), run = c.type === 'run', act = !run && ACT[c.type], kick = c.type === 'kickbox' || !!act;
  const levels = act ? Object.entries(act.lv).map(([k, [label, met, desc]]) => [k, { label, met, desc }]) : Object.entries(KICK_LEVELS);
  const used = [...new Set(sortedC().map(x => x.type || 'treadmill'))], types = [...new Set(['treadmill', 'kickbox', ...used.slice(0, 4), c.type])], shownT = allTypes ? Object.keys(CARDIO_TYPES).sort((a, b) => CARDIO_TYPES[a].localeCompare(CARDIO_TYPES[b], 'de')) : types;
  const field = (k, label, val, unit) => `<div class="cfgrow"><span>${label}</span><button class="valbtn" data-act="cdPad" data-k="${k}">${val} ${unit}</button></div>`;
  const days = [0, 1, 2].map(i => dk(addDays(new Date(), -i)));
  const kgTxt = kg ? fk(kg, 1) + ' kg Körpergewicht' : DEFAULT_KG + ' kg (noch kein Gewicht eingetragen)';
  return `${sheetHead(editId ? 'Cardio bearbeiten' : 'Cardio eintragen')}
    <div class="chips mb">${shownT.map(k => `<button class="chip ${c.type === k ? 'on' : ''}" data-act="cdType" data-v="${k}">${CARDIO_TYPES[k]}</button>`).join('')}<button class="chip" data-act="cdAll">${allTypes ? 'Weniger' : 'Andere Sportart …'}</button></div>
    <div class="cdanim">${animSvg(animKey(c.type), 150)}</div>
    <div class="chips mb">${days.map((d, i) => `<button class="chip ${key === d ? 'on' : ''}" data-act="cdDay" data-d="${d}">${i === 0 ? 'Heute' : i === 1 ? 'Gestern' : longDate(fromKey(d)).split(',')[0]}</button>`).join('')}</div>
    <div class="card" style="padding:2px 16px">
      ${field('min', 'Dauer', fk(c.min, 0), 'min')}
      ${kick ? '' : field('kmh', run ? 'Ø Geschwindigkeit' : 'Geschwindigkeit', fk(c.kmh, 1), 'km/h') + (run ? '' : field('incline', 'Steigung', fk(c.incline, 1), '%'))}
      ${act?.dist ? field('dist', 'Strecke (optional)', c.dist ? fk(c.dist, 2) : '–', c.dist ? 'km' : '') : ''}
    </div>
    ${kick ? `<div class="mute small" style="font-weight:700;margin:4px 4px 6px">Intensität</div>
      <div class="card list" style="padding:2px 14px">${levels.map(([k, l]) => `<button class="li" data-act="cdLevel" data-v="${k}">
        <div class="t"><b>${l.label} <small class="mute" style="font-weight:500">· ${fk(l.met, 1)} MET</small></b><span>${l.desc}</span></div>
        ${c.level === k ? `<span class="v" style="color:var(--acc)">${icon('check')}</span>` : ''}</button>`).join('')}</div>` : ''}
    <div class="grid2 mb">
      ${kick ? `<div class="kpi"><span>Intensität</span><b>${fk(r.met, 1)} <small>MET</small></b></div>` : `<div class="kpi"><span>Strecke</span><b>${fk(r.km, 2)} <small>km</small></b></div>`}
      <div class="kpi"><span>Verbrauch (aktiv)</span><b style="color:${CARDIO_COLOR}">≈ ${fk(r.kcal, 0)} <small>kcal</small></b></div>
    </div>
    <div class="mute tiny mb">${kick
      ? `Geschätzt mit MET-Werten des 2024 Compendium of Physical Activities aus Dauer, Intensität und ${kgTxt}`
      : `Geschätzt nach ACSM aus Geschwindigkeit${run ? '' : ', Steigung'} und ${kgTxt}`}; der Grundumsatz ist bereits abgezogen${hasBody() ? '' : ' (genauer mit Größe, Alter und Geschlecht unter „Mehr“)'}.</div>
    <button class="btn primary" data-act="cdSave">${icon('check')} ${editId ? 'Speichern' : 'Einheit speichern'}</button>
    ${editId ? `<button class="btn danger" data-act="cdDel">${icon('trash')} Einheit löschen</button>` : ''}`;
}
A.cardioNew = () => openCardio();
A.cardioEdit = d => openCardio(d.id);
let allTypes = false;
A.cdAll = () => { allTypes = !allTypes; refreshSheet(); };
A.cdType = d => { if (c.type === d.v) return; allTypes = false; c = { start: c.start, type: d.v, ...defaultsFor(d.v) }; refreshSheet(); };
A.cdLevel = d => { c.level = d.v; refreshSheet(); };
A.cdDay = d => { const t = new Date(c.start), n = fromKey(d.d); n.setHours(t.getHours(), t.getMinutes()); c.start = d.d === dk() ? Date.now() : n.getTime(); refreshSheet(); };
A.cdPad = d => {
  const cfg = { min: ['Dauer', 'min', false, [-5, 5]], kmh: ['Geschwindigkeit', 'km/h', true, [-0.5, -0.1, 0.1, 0.5]], incline: ['Steigung', '%', true, [-1, -0.5, 0.5, 1]], dist: ['Strecke', 'km', true, [-1, 1]] }[d.k];
  numpad({ title: cfg[0], value: c[d.k], unit: cfg[1], dec: cfg[2], steps: cfg[3], onOk: v => {
    if (v == null) return;
    if (d.k === 'min' && !(v > 0 && v <= 600)) return toast('Bitte eine Dauer zwischen 1 und 600 Minuten');
    if (d.k === 'kmh' && !(v > 0 && v <= 30)) return toast('Bitte eine Geschwindigkeit bis 30 km/h');
    if (d.k === 'incline' && !(v >= 0 && v <= 30)) return toast('Bitte eine Steigung zwischen 0 und 30 %');
    if (d.k === 'dist' && !(v >= 0 && v <= 1000)) return toast('Bitte eine Strecke bis 1.000 km');
    c[d.k] = v; refreshSheet();
  } });
};
A.cdSave = () => {
  const r = anyCardioCalc(c, bwOn(dk(new Date(c.start))));
  const base = { id: editId || uid(), type: c.type, start: c.start, min: c.min, kcal: r.kcal };
  const rec = c.type === 'kickbox' ? { ...base, level: c.level, km: 0 } : c.type === 'run' ? { ...base, kmh: c.kmh, km: r.km } : ACT[c.type] ? { ...base, level: c.level, km: 0, ...(c.dist > 0 ? { dist: c.dist } : {}) } : { ...base, kmh: c.kmh, incline: c.incline, km: r.km };
  const old = S.cardio.find(x => x.id === editId); if (old?.hr) { rec.hr = old.hr; if (old.hrMax) rec.hrMax = old.hrMax; if (old.type === rec.type && old.min === rec.min) rec.kcal = old.kcal; }   // Messwerte der Uhr behalten
  if (editId) S.cardio = S.cardio.map(x => x.id === editId ? rec : x); else S.cardio.push(rec);
  save(); closeSheet(); render(); toast(`${CARDIO_TYPES[c.type]} gespeichert · ≈ ${fk(r.kcal, 0)} kcal`);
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
      <span class="exvis sm cdthumb">${thumb(x.type, 40)}</span>
      <div class="t"><b>${esc(cardioLabel(x))}</b><span>${longDate(new Date(x.start))} · ${esc(cardioDetail(x))}${x.hr ? ` · Ø ${x.hr} Puls` : ''}</span></div>
      <span class="v" style="color:${CARDIO_COLOR}">${fk(x.kcal, 0)} kcal</span></button>`).join('')}</div>`
      : '<div class="card empty small ill-cardio">Noch keine Cardio-Einheiten. Trag Laufen, Radfahren, Schwimmen und mehr über „Cardio“ ein.</div>'}`;
}
