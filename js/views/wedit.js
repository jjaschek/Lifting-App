// Gespeichertes Krafttraining bearbeiten: Sätze, Übungen, Datum/Uhrzeit, Dauer
// Gearbeitet wird auf einer Kopie; erst „Speichern“ ersetzt das Training. Weil dabei ein neues
// S.workouts-Array entsteht, rechnen Rekorde/XP (Zwischenspeicher in game.js), Statistik und kcal neu.
import { esc, fk, icon, dk, pad2, addDays, longDate } from '../util.js';
import { S, save, exById, exName, work, isUni, lastSets, setType, rirTxt } from '../store.js';
import { A, render, openSheet, closeSheet, refreshSheet, sheetHead, numpad, ask, toast } from '../ui.js';
import { openExPicker } from '../exsheets.js';

// ---------- Satzart wählen (auch im laufenden Training, siehe train.js) ----------
export const TYPES = [['w', 'A', 'Aufwärmsatz', 'Zählt nicht zu Volumen und Arbeitssätzen'], ['n', '1', 'Arbeitssatz', 'Normaler Satz'], ['f', 'F', 'Failure', 'Bis zum Muskelversagen, zählt als Arbeitssatz'], ['d', 'D', 'Dropsatz', 'Direkt nach dem Satz davor mit weniger Gewicht, ohne Pause']];
let pick = null;
/** Auswahlfenster; onPick('w' | 'n' | 'f'), onDel löscht den Satz (optional) */
export function openSetType(title, cur, onPick, onDel, rir = null) {   // rir: { get(), set(v) } – Wiederholungen im Tank
  pick = { onPick, onDel, rir };
  openSheet(() => `${sheetHead(title)}
    <div class="card list" style="padding:2px 14px" role="radiogroup" aria-label="Satzart">${TYPES.map(([k, l, n, h]) => `<button class="li" role="radio" aria-checked="${k === cur}" data-act="setTypePick" data-v="${k}"><span class="stype ${k}">${l}</span><div class="t"><b>${n}</b><span style="white-space:normal">${h}</span></div>${k === cur ? `<span style="color:var(--acc);width:22px">${icon('check')}</span>` : ''}</button>`).join('')}</div>
    ${rir && cur !== 'w' ? `<div class="sec" style="margin-top:14px">RIR · Wiederholungen im Tank</div><div class="chips mb">${rirChips(pick.rir.get() || 0, 'setRir')}</div><div class="mute tiny" style="padding:0 4px 12px">Wie viele Wiederholungen hättest du noch geschafft? 0 = keine mehr.</div>` : ''}
    ${onDel ? `<button class="btn danger" data-act="setTypeDel">${icon('trash')} Satz löschen</button>` : ''}`);
}
A.setTypePick = d => { const p = pick; closeSheet(); p?.onPick(d.v); };
A.setRir = d => { pick?.rir?.set(+d.v); refreshSheet(); };
const rirChips = (cur, act) => [0, 1, 2, 3, 4, 5].map(v => `<button class="chip ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${rirTxt(v)}</button>`).join('');
let rirPick = null;
/** RIR eines Satzes wählen; ein Tipp übernimmt und schließt */
export function openRir(title, cur, onPick) {
  rirPick = onPick;
  openSheet(() => `${sheetHead(title)}<div class="rirgrid">${rirChips(cur, 'rirSet')}</div><div class="mute small" style="padding:0 4px 8px">RIR: Wie viele Wiederholungen hättest du noch geschafft? 0 = keine mehr.</div>`);
}
A.rirSet = d => { const f = rirPick; rirPick = null; closeSheet(); f?.(+d.v); };
A.setTypeDel = () => { const p = pick; closeSheet(); p?.onDel?.(); };
/** Satzart am Satz eintragen */
export function applyType(s, t) { delete s.w; delete s.f; delete s.d; if (t !== 'n') s[t] = true; if (t === 'w') delete s.rir; }

// ---------- Notizfenster (Training, Übung) ----------
let noteT = null;
export function openNote(title, val, onOk) {
  noteT = { onOk };
  openSheet(() => `${sheetHead(title)}<textarea class="field" id="noteIn" rows="4" maxlength="500" placeholder="Deine Notiz" aria-label="Notiz">${esc(val || '')}</textarea><button class="btn primary mt" data-act="noteOk">Speichern</button>`);
}
A.noteOk = () => { const v = (document.getElementById('noteIn')?.value || '').trim(), n = noteT; closeSheet(); n?.onOk(v); };

let ed = null;   // { id, w: Kopie, dirty }
const T = () => ed.w;
const hm = t => { const d = new Date(t); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const mins = w => Math.max(1, Math.round((w.end - w.start) / 60000));

export function openWEdit(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  ed = { id, w: JSON.parse(JSON.stringify(w)), dirty: false };
  openSheet(view, { onClose: () => { ed = null; } });
}

function view() {
  if (!ed) return '';
  const w = T(), d = new Date(w.start), noNext = addDays(d, 1).getTime() > Date.now();   // Beginn nie in der Zukunft
  return `${sheetHead('Training bearbeiten')}
    <div class="card" style="padding:2px 16px">
      <div class="cfgrow"><span>Datum<small>${esc(longDate(d))}</small></span><div class="row">
        <button class="ic" data-act="weDay" data-v="-1" aria-label="Einen Tag früher">${icon('chevL')}</button>
        <button class="ic" data-act="weDay" data-v="1" aria-label="Einen Tag später" ${noNext ? 'disabled' : ''}>${icon('chevR')}</button></div></div>
      <div class="cfgrow"><span>Beginn</span><button class="valbtn" data-act="weTime">${hm(w.start)} Uhr</button></div>
      <div class="cfgrow"><span>Dauer</span><button class="valbtn" data-act="weDur">${fk(mins(w), 0)} min</button></div>
    </div>
    ${w.note ? `<div class="card small"><b>Notiz</b><div class="mute" style="white-space:pre-wrap">${esc(w.note)}</div></div>` : ''}
    ${w.entries.map(entryCard).join('') || '<div class="card empty">Keine Übungen mehr.</div>'}
    <button class="btn ghost sm" data-act="weAddEx">${icon('plus')} Übung hinzufügen</button>
    <div class="grid2 mt"><button class="btn sm" style="margin:0" data-act="weCancel">Abbrechen</button><button class="btn sm primary" style="margin:0" data-act="weSave">${icon('check')} Speichern</button></div>
    <button class="btn danger sm mt" data-act="weDel">${icon('trash')} Training löschen</button>`;
}
function entryCard(en, i) {
  let wi = 0, wj = 0;
  const rows = en.sets.map((s, si) => {
    const nr = s.w ? ++wi : ++wj, lab = `<button class="sn" data-act="weType" data-ei="${i}" data-si="${si}" aria-label="${s.w ? 'Aufwärmsatz' : s.d ? 'Dropsatz' : s.f ? 'Failure-Satz' : 'Satz'} ${nr}, Satzart ändern">${s.w ? 'A' + nr : s.d ? 'D' : s.f ? 'F' : nr}${s.rir ? `<small>RIR ${rirTxt(s.rir)}</small>` : ''}</button>`;
    const cell = f => `<button class="cell" data-act="weSet" data-ei="${i}" data-si="${si}" data-f="${f}" aria-label="${f.startsWith('kg') ? 'Gewicht' : 'Wiederholungen'}${f.endsWith('R') ? ' rechts' : isUni(s) ? ' links' : ''}">${s[f] === '' || s[f] == null ? '–' : esc(fk(s[f]))}</button>`;
    const del = `<button class="ic" data-act="weRmSet" data-ei="${i}" data-si="${si}" aria-label="Satz löschen">${icon('trash')}</button>`;
    if (isUni(s)) return `<div class="set uni ${s.f ? 'f' : s.d ? 'd' : ''}">${lab}<div class="lr"><div class="side"><i>L</i>${cell('kg')}${cell('reps')}</div><div class="side"><i>R</i>${cell('kgR')}${cell('repsR')}</div></div>${del}</div>`;
    return `<div class="set ${s.w ? 'w' : s.f ? 'f' : s.d ? 'd' : ''}">${lab}${cell('kg')}${cell('reps')}${del}</div>`;
  }).join('');
  return `<div class="card we-ex">
    <div class="row between"><b>${esc(exName(en.exId))}</b><button class="ic" data-act="weRmEx" data-ei="${i}" aria-label="Übung entfernen">${icon('x')}</button></div>
    <div class="set head"><span>Satz</span><span>kg</span><span>Wdh</span><span></span></div>
    ${rows || '<div class="mute small">Keine Sätze</div>'}
    <button class="btn sm" style="margin-top:6px" data-act="weAddSet" data-ei="${i}">${icon('plus')} Satz hinzufügen</button>
    <button class="exnote ennew ${en.note ? '' : 'blank'}" data-act="weNote" data-ei="${i}" aria-label="Notiz zu ${esc(exName(en.exId))}">${icon('edit')} ${en.note ? esc(en.note) : 'Notiz zu dieser Übung'}</button></div>`;
}
const changed = () => { ed.dirty = true; refreshSheet(); };

A.weNote = d => { const en = T().entries[+d.ei]; openNote(`Notiz · ${exName(en.exId)}`, en.note, v => { if (!ed) return; if (v) en.note = v; else delete en.note; changed(); }); };
A.weDay = d => {
  const w = T(), n = addDays(new Date(w.start), +d.v);
  if (dk(n) > dk()) return;
  if (n.getTime() > Date.now()) { toast('Der Beginn darf nicht in der Zukunft liegen – zuerst die Uhrzeit anpassen'); return; }
  const len = w.end - w.start; w.start = n.getTime(); w.end = w.start + len; changed();
};
A.weTime = () => numpad({
  title: 'Beginn (Uhrzeit, z. B. 1830)', value: hm(T().start).replace(':', ''), unit: 'Uhr', dec: false, max: 4, raw: true,
  onOk: v => {
    const t = String(v || '').replace(/\D/g, ''); if (!t) return;
    const h = t.length <= 2 ? +t : +t.slice(0, -2), m = t.length <= 2 ? 0 : +t.slice(-2);
    if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) { toast('Bitte eine gültige Uhrzeit eingeben, z. B. 1830'); return; }
    const w = T(), len = w.end - w.start, n = new Date(w.start); n.setHours(h, m, 0, 0);
    if (n.getTime() > Date.now()) { toast(`Der Beginn darf nicht in der Zukunft liegen (heute höchstens ${hm(Date.now())} Uhr)`); return; }
    w.start = n.getTime(); w.end = w.start + len; changed();
  },
});
A.weDur = () => numpad({
  title: 'Dauer', value: mins(T()), unit: 'min', dec: false, max: 3, steps: [-5, 5],
  onOk: v => {
    if (!(v >= 1 && v <= 600)) { toast('Bitte eine Dauer zwischen 1 und 600 Minuten eingeben'); return; }
    const w = T(); w.end = w.start + Math.round(v) * 60000; changed();
  },
});
A.weSet = d => {
  const en = T().entries[+d.ei], s = en.sets[+d.si], isKg = d.f.startsWith('kg'), c = exById(en.exId)?.cfg || { step: 2.5 };
  const n = s.w ? 'Aufwärmsatz' : 'Satz ' + (en.sets.slice(0, +d.si).filter(x => !x.w).length + 1);
  const side = d.f.endsWith('R') ? ' rechts' : isUni(s) ? ' links' : '';
  numpad({
    title: `${exName(en.exId)} · ${n} · ${isKg ? 'Gewicht' : 'Wiederholungen'}${side}`,
    value: s[d.f] ?? '', unit: isKg ? 'kg' : 'Wdh', dec: isKg, steps: isKg ? [-(c.step || 2.5), c.step || 2.5] : [-1, 1],
    onOk: v => {
      if (v == null) return;
      if (!isKg && !(v >= 1)) { toast('Mindestens 1 Wiederholung'); return; }
      s[d.f] = isKg ? Math.round(v * 100) / 100 : Math.round(v); changed();
    },
  });
};
A.weType = d => {
  const en = T().entries[+d.ei], s = en.sets[+d.si];
  openSetType('Satzart', setType(s), t => {
    if (t === setType(s)) return;
    applyType(s, t);
    if (t === 'w') { delete s.kgR; delete s.repsR; } else if (exById(en.exId)?.uni && !isUni(s)) { s.kgR = s.kg; s.repsR = s.reps; }
    changed();
  }, null, { get: () => s.rir, set: v => { if (v == null) delete s.rir; else s.rir = v; ed.dirty = true; } });
};
A.weAddSet = d => {
  const en = T().entries[+d.ei], last = work(en.sets).pop() || en.sets[en.sets.length - 1], uni = exById(en.exId)?.uni;
  const s = last ? { kg: last.kg, reps: last.reps } : { kg: 0, reps: 8 };
  if (last && isUni(last)) Object.assign(s, { kgR: last.kgR, repsR: last.repsR });
  else if (uni) Object.assign(s, { kgR: s.kg, repsR: s.reps });
  en.sets.push(s); changed();
};
// Vergessene Übung nachtragen: Sätze wie beim letzten Mal (sonst Vorgabe der Übung), danach anpassbar
A.weAddEx = () => openExPicker(id => {
  if (!ed) return;
  const e = exById(id), c = e?.cfg || { sets: 3, repMin: 8, kg: null }, last = lastSets(id);
  const sets = last ? last.map(s => ({ kg: s.kg, reps: s.reps, ...(isUni(s) ? { kgR: s.kgR, repsR: s.repsR } : {}) }))
    : Array.from({ length: c.sets || 3 }, () => ({ kg: c.kg ?? 0, reps: c.repMin || 8, ...(e?.uni ? { kgR: c.kg ?? 0, repsR: c.repMin || 8 } : {}) }));
  T().entries.push({ exId: id, sets }); changed();
}, 'Übung nachtragen');
A.weRmSet = d => { T().entries[+d.ei].sets.splice(+d.si, 1); changed(); };
A.weRmEx = async d => {
  const en = T().entries[+d.ei];
  if (!(await ask(`${exName(en.exId)} aus diesem Training entfernen?`, 'Entfernen', true))) return;
  T().entries.splice(+d.ei, 1); changed();
};
A.weCancel = async () => {
  if (ed?.dirty && !(await ask('Änderungen verwerfen?', 'Verwerfen', true))) return;
  closeSheet();
};
function delNow() { const id = ed.id; closeSheet(); S.workouts = S.workouts.filter(w => w.id !== id); save(); render(); toast('Training gelöscht'); }
A.weDel = async () => { if (await ask('Dieses Training löschen?', 'Löschen', true)) delNow(); };
A.weSave = async () => {
  const w = T();
  // Übungen ohne Arbeitssatz fallen weg (wie beim Beenden eines Trainings)
  const keep = w.entries.filter(e => work(e.sets).length);
  if (!keep.length) { if (await ask('Keine Arbeitssätze mehr übrig. Das ganze Training löschen?', 'Löschen', true)) delNow(); return; }
  w.entries = keep;
  for (const e of w.entries) for (const s of e.sets) {
    s.kg = +s.kg || 0; s.reps = Math.max(1, Math.round(+s.reps || 1));
    if (isUni(s)) { s.kgR = +s.kgR || 0; s.repsR = Math.max(1, Math.round(+s.repsR || 1)); }
  }
  const id = ed.id;
  closeSheet();
  S.workouts = S.workouts.map(x => x.id === id ? w : x);   // neues Array → Rekord-Cache rechnet neu
  save(); render(); toast('Training aktualisiert');
};
