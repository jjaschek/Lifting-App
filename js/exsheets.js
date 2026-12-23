// Gemeinsame Sheets für Übungen: Auswahl und Einstellungen
import { bodyMap, musclesFor, muscleChips, MUSCLES, MKEYS } from './muscles.js';
import { esc, fk, icon, uid } from './util.js';
import { S, save, exById, GROUPS, exMatches } from './store.js';
import { A, openSheet, refreshSheet, closeSheet, sheetHead, numpad, ask, render, toast } from './ui.js';
import { ANIM, animFor, animSvg } from './anim.js';
import { EX_LABEL } from './exfigs.js';
import { putImage, delImage } from './media.js';
import { barOf, BARS, PLATES } from './plates.js';

export const ANIM_LABEL = { ...EX_LABEL, bayesian: 'Bayesian Curl (Kabel)', preacher: 'Preacher Curl', hammercable: 'Hammer Curl (Kabel)', tricepsoverhead: 'Trizeps über Kopf', pushdown: 'Trizepsdrücken', lateraldb: 'Seitheben KH', lateralcable: 'Seitheben Kabel', shoulderpress: 'Schulterdrücken', widerow: 'Rudern', pullover: 'Lat-Pullover', shrugs: 'Shrugs', pulldown: 'Latzug', inclinepress: 'Schrägbankdrücken', cablefly: 'Cable Flys', chestpress: 'Brustpresse', legext: 'Beinstrecker', legcurl: 'Beinbeuger', abductor: 'Abduktoren', adductor: 'Adduktoren', legpress: 'Beinpresse', calfpress: 'Wadenpresse', benchpress: 'Bankdrücken', crunches: 'Crunches', squat: 'Kniebeuge', deadlift: 'Kreuzheben', lunge: 'Ausfallschritt', hipthrust: 'Hip Thrust', pullup: 'Klimmzug', dips: 'Dips', plank: 'Plank', pushup: 'Liegestütz', curl: 'Kurzhantel-Curl', bentrow: 'Vorgebeugtes Rudern', arnold: 'Arnold Press', frontraise: 'Frontheben', facepull: 'Face Pulls', revfly: 'Reverse Butterfly', revflycable: 'Reverse Cable Fly einarmig', uprightrow: 'Aufrechtes Rudern', frenchpress: 'French Press', kickback: 'Kickbacks', ohdb: 'Trizeps über Kopf KH', legraise: 'Beinheben hängend', hyperext: 'Hyperextensions', russiantwist: 'Russian Twists', calfstand: 'Wadenheben stehend', calfseat: 'Wadenheben sitzend' };
/** Bild der Übung: eigenes Bild/GIF > Animation > neutrales Symbol */
export function exVisual(ex, size = 56) {
  if (!ex) return '';
  const box = `width:${size}px;height:${size}px;border-radius:${Math.round(size / 4)}px`;
  if (ex.img) return `<span class="exvis${size < 100 ? ' sm' : ''}" style="${box}"><img data-media="${ex.id}" alt="" style="width:100%;height:100%;object-fit:cover"></span>`;
  const k = ex.anim === 'none' ? null : animFor(ex);
  return `<span class="exvis${size < 100 ? ' sm' : ''}" style="${box}">${k ? animSvg(k, size - 4) : `<span style="color:var(--dim)">${icon('dumbbell')}</span>`}</span>`;
}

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
  const ex = S.exercises.filter(e => !e.hidden && exMatches(e.name, q));
  const exact = S.exercises.some(e => !e.hidden && e.name.toLowerCase() === q);
  let h = q && !exact ? `<button class="btn ghost" data-act="exNew">${icon('plus')} „${esc(pickQ.trim())}“ anlegen</button>` : '';
  for (const g of GROUPS) {
    const list = ex.filter(e => e.group === g).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!list.length) continue;
    h += `<div class="sec" style="margin-top:14px">${g}</div><div class="card list" style="padding:4px 14px">${list.map(e =>
      `<button class="li" data-act="exPick" data-id="${e.id}">${exVisual(e, 44)}<div class="t"><b>${esc(e.name)}</b><span>${e.cfg.sets}×${e.cfg.repMin}–${e.cfg.repMax}${e.cfg.warm ? ' · ' + e.cfg.warm + ' Aufw.' : ''}</span></div>${icon('plus')}</button>`).join('')}</div>`;
  }
  return h || '<div class="empty ill-search">Keine Übung gefunden</div>';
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
    <div class="row mb">${exVisual(e, 76)}<div class="grow"><button class="btn sm" style="margin-bottom:8px" data-act="exInfo" data-id="${e.id}">Ausführung ansehen</button><button class="btn sm" data-act="visPick" data-id="${e.id}">Darstellung ändern</button></div></div>
    <input class="field mb" data-in="cfgName" value="${esc(e.name)}" placeholder="Name" autocomplete="off">
    <div class="chips mb">${GROUPS.map(g => `<button class="chip ${e.group === g ? 'on' : ''}" data-act="cfgGroup" data-g="${g}">${g}</button>`).join('')}</div>
    <div class="card" style="padding:4px 16px">
      <div class="cfgrow"><span>Aufwärmsätze<small>Gewicht wird automatisch berechnet</small></span>${stp('warm', c.warm)}</div>
      <div class="cfgrow"><span>Arbeitssätze</span>${stp('sets', c.sets)}</div>
      <div class="cfgrow"><span>Wiederholungen min.</span>${stp('repMin', c.repMin)}</div>
      <div class="cfgrow"><span>Wiederholungen max.<small>Erreicht → Gewicht steigern</small></span>${stp('repMax', c.repMax)}</div>
      <div class="cfgrow"><span>Startgewicht<small>Wird genutzt, solange es keinen Verlauf gibt</small></span><button class="valbtn" data-act="cfgKg">${c.kg != null ? fk(c.kg) + ' kg' : '–'}</button></div>
      <div class="cfgrow"><span>Einseitig<small>Gewicht und Wiederholungen für links und rechts getrennt tracken</small></span><button class="tgl ${e.uni ? 'on' : ''}" data-act="cfgUni" aria-label="Einseitig"><i></i></button></div>
    </div>
    <div class="sec">Steigerung pro Schritt</div>
    <div class="chips">${[1, 1.25, 2, 2.5, 5, 10].map(v => `<button class="chip ${c.step === v ? 'on' : ''}" data-act="cfgSet" data-k="step" data-v="${v}">${fk(v)} kg</button>`).join('')}</div>
    <div class="sec">Pause nach Arbeitssätzen</div>
    <div class="chips">${[null, 60, 90, 120, 150, 180, 240].map(v => `<button class="chip ${c.rest === v ? 'on' : ''}" data-act="cfgSet" data-k="rest" data-v="${v ?? ''}">${v ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') : 'Standard'}</button>`).join('')}</div>
    <div class="sec">Stange · für den Scheibenrechner</div>
    <div class="chips">${BARS.map(v => `<button class="chip ${barOf(e) === v ? 'on' : ''}" data-act="cfgSet" data-k="bar" data-v="${v}">${v ? v + ' kg' : 'Keine'}</button>`).join('')}</div>
    ${barOf(e) ? `<div class="mute small" style="margin:12px 4px 6px;font-weight:700">Scheiben in deinem Studio (kg)</div><div class="chips">${PLATES.map(v => `<button class="chip ${S.settings.plates.includes(v) ? 'on' : ''}" aria-pressed="${S.settings.plates.includes(v)}" data-act="plateTgl" data-v="${v}">${fk(v)}</button>`).join('')}</div>` : ''}
    <button class="btn danger mt" data-act="cfgHide">${icon('trash')} Übung ausblenden</button>`;
  }, { onClose: () => render() });
}
A.cfgName = v => { const e = exById(cfgId); if (e && v.trim()) { e.name = v.trim(); save(); } };
A.cfgUni = () => { const e = exById(cfgId); if (e.uni) delete e.uni; else e.uni = true; save(); refreshSheet(); };
A.cfgGroup = d => { exById(cfgId).group = d.g; save(); refreshSheet(); };
A.cfgStep = d => {
  const c = exById(cfgId).cfg, lim = { warm: [0, 5], sets: [1, 10], repMin: [1, 50], repMax: [1, 50] }[d.k];
  c[d.k] = Math.min(lim[1], Math.max(lim[0], c[d.k] + +d.v));
  if (c.repMin > c.repMax) d.k === 'repMin' ? c.repMax = c.repMin : c.repMin = c.repMax;
  save(); refreshSheet();
};
A.cfgSet = d => { exById(cfgId).cfg[d.k] = d.v === '' ? null : +d.v; save(); refreshSheet(); };
A.plateTgl = d => { const v = +d.v, l = S.settings.plates; if (l.includes(v)) { if (l.length === 1) return toast('Mindestens eine Scheibe muss übrig bleiben'); S.settings.plates = l.filter(x => x !== v); } else l.push(v); save(); refreshSheet(); };
A.cfgKg = () => { const c = exById(cfgId).cfg; numpad({ title: 'Startgewicht', value: c.kg, unit: 'kg', steps: [-c.step, c.step], onOk: v => { c.kg = v; save(); refreshSheet(); } }); };
A.cfgHide = async () => {
  const e = exById(cfgId);
  if (await ask(`„${e.name}“ ausblenden? Dein Verlauf bleibt erhalten.`, 'Ausblenden', true)) {
    e.hidden = true; S.plans.forEach(p => p.ex = p.ex.filter(x => x !== e.id)); save(); closeSheet(); toast('Übung ausgeblendet');
  }
};

// ---- Ausführung ansehen (große Animation + Tipps) ----
let infoId = null;
export function openExInfo(id) {
  infoId = id;
  openSheet(() => {
    const e = exById(infoId); if (!e) return '';
    const k = e.anim === 'none' ? null : animFor(e), d = k && ANIM[k];
    return `${sheetHead(e.name)}
      <div class="animstage">
        ${e.img ? `<img data-media="${e.id}" alt="" style="max-width:100%;max-height:300px;border-radius:14px">` : k ? animSvg(k, 260) : '<div class="mute small">Keine Darstellung vorhanden</div>'}</div>
      <div class="card"><div class="row between"><h3 style="margin:0">Beanspruchte Muskeln</h3><button class="pill" style="border:0" data-act="musEdit" data-id="${e.id}">${e.mus ? 'Angepasst · ändern' : 'Anpassen'}</button></div>
        <div class="mapbox" style="margin:10px 0 6px">${bodyMap(musclesFor(e), { h: 190 })}</div>
        <div class="mleg"><span><i></i>Hauptmuskel</span><span><i class="s"></i>Hilfsmuskel</span></div>${muscleChips(e)}</div>
      ${d ? `<div class="card list" style="padding:2px 14px">${d.cue.map((c, i) => `<div class="li"><b style="color:var(--acc);width:20px">${i + 1}</b><div class="t" style="white-space:normal"><span style="white-space:normal;color:var(--text);font-size:14.5px">${esc(c)}</span></div></div>`).join('')}</div>` : ''}
      <div class="grid2"><label class="btn sm" style="margin:0">Eigenes Bild/GIF<input type="file" id="imgIn" data-ex="${e.id}" accept="image/*" hidden></label>
        ${e.img ? '<button class="btn sm danger" data-act="imgDel">Eigenes Bild entfernen</button>' : `<button class="btn sm" data-act="visPick" data-id="${e.id}">Animation wählen</button>`}</div>
      <div class="mute tiny mt">Eigene Bilder werden nur auf diesem Gerät gespeichert (nicht im Backup).</div>`;
  }, { onClose: () => render() });
}
A.exInfo = d => openExInfo(d.id);

// ---- Muskeln einer Übung anpassen (aus → Hilfsmuskel → Hauptmuskel) ----
let musId = null;
A.musEdit = d => {
  musId = d.id;
  openSheet(() => {
    const e = exById(musId); if (!e) return '';
    const m = musclesFor(e);
    return `${sheetHead('Muskeln anpassen')}
      <div class="mapbox">${bodyMap(m, { h: 230, anim: false, tap: true })}</div>
      <div class="mute small mb">Tippe direkt auf die Figur oder unten auf einen Muskel: aus → Hilfsmuskel → Hauptmuskel.</div>
      <div class="mgrid">${MKEYS.map(k => `<button class="${m[k] === 1 ? 'p' : m[k] ? 's' : ''}" data-act="musTog" data-k="${k}">${MUSCLES[k]}<small>${m[k] === 1 ? 'Hauptmuskel' : m[k] ? 'Hilfsmuskel' : '–'}</small></button>`).join('')}</div>
      ${e.mus ? '<button class="btn ghost mt" data-act="musReset">Automatische Zuordnung wiederherstellen</button>' : ''}`;
  });
};
A.musTog = d => {
  const e = exById(musId), m = { ...musclesFor(e) }, v = m[d.k];
  if (!v) m[d.k] = .5; else if (v < 1) m[d.k] = 1; else delete m[d.k];
  e.mus = m; save(); refreshSheet();
};
A.musReset = () => { delete exById(musId).mus; save(); refreshSheet(); };
A.imgDel = async () => { const e = exById(infoId); await delImage(e.id); e.img = false; save(); refreshSheet(); toast('Eigenes Bild entfernt'); };
export async function onImageFile(input) {
  const f = input.files[0], e = exById(input.dataset.ex); input.value = '';
  if (!f || !e) return;
  if (f.size > 15e6) { toast('Datei ist zu groß (max. 15 MB)'); return; }
  try { await putImage(e.id, f); e.img = true; save(); refreshSheet(); toast('Bild gespeichert'); }
  catch (err) { toast('Bild konnte nicht gespeichert werden'); }
}

// ---- Animation auswählen ----
A.visPick = d => {
  const e = exById(d.id); if (!e) return;
  openSheet(() => `${sheetHead('Darstellung wählen')}
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
      ${Object.keys(ANIM).filter(k => !ANIM[k].cardio).map(k => `<button class="card" style="margin:0;padding:6px;display:flex;flex-direction:column;align-items:center;gap:4px;${animFor(e) === k && e.anim !== 'none' ? 'border-color:var(--acc)' : ''}" data-act="visSet" data-id="${e.id}" data-k="${k}">${animSvg(k, 80)}<span class="tiny mute" style="text-align:center">${ANIM_LABEL[k]}</span></button>`).join('')}
    </div>
    <button class="btn ghost mt" data-act="visSet" data-id="${e.id}" data-k="none">Keine Animation</button>`);
};
A.visSet = d => { const e = exById(d.id); e.anim = d.k; save(); closeSheet(); refreshSheet(); };
