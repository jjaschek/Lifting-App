// Tab „Training“: heutiger Plan, laufendes Training, letzte Einheiten
import { esc, fk, fs, num, uid, dk, dur, longDate, addDays, monday, WD, icon, mmss } from '../util.js';
import { S, save, GROUPS, safeColor, beatsPR, exById, exName, planById, planFor, workoutsOn, isSick, setSick, SICK_COLOR, sortedW, lastSets, suggestion, work, volume, workSetCount, setE1, setTxt, rirTxt, setKg, setType } from '../store.js';
import { A, render, openSheet, closeSheet, sheetHead, numpad, ask, toast, beep } from '../ui.js';
import { openExPicker, openExCfg, openExInfo, exVisual } from '../exsheets.js';
import { cardioSection, cardioOn, CARDIO_COLOR } from './cardio.js';
import { strengthCalc, workoutKcal, workoutDetail, bwOn } from '../energy.js';
import { gameCard } from './gameui.js';
import { bestE1rm } from '../game.js';
import { prBanner } from '../fx.js';
import { e1rm } from '../store.js';
import { hintsCard, stepsCard } from './insightsui.js';
import { deloadActive } from '../insights.js';
import { scheduleRestPush, cancelRestPush } from '../push.js';
import { openWEdit, openSetType, openRir, applyType, openNote } from './wedit.js';
import { barOf, plateHtml } from '../plates.js';
import { readyOn, readyAdj, readyText } from './ready.js';

let showAll = false;
export const title = () => S.active ? 'Training läuft' : 'Training';

export function view() {
  return S.active ? activeView() : idleView();
}

// ---------- Ruhezustand ----------
function idleView() {
  const today = dk(), plan = planFor(today), done = workoutsOn(today);
  const mon = monday(new Date());
  const strip = WD.map((w, i) => {
    const d = addDays(mon, i), k = dk(d), p = planFor(k), did = workoutsOn(k).length > 0, cd = cardioOn(k).length > 0, sk = isSick(k) && !did;
    const col = did ? safeColor(planById(workoutsOn(k)[0].planId)?.color, '#a3e635') : sk ? SICK_COLOR : (p ? safeColor(p.color) : '');
    return `<button class="${k === today ? 'today' : ''}" data-tab="plan">${w}<span class="mark ${did ? 'done' : sk ? 'sick' : p ? '' : 'none'}" style="--pc:${col || 'transparent'}">${did ? icon('check') : sk ? icon('thermo') : ''}</span><span class="cdot" style="background:${cd ? CARDIO_COLOR : 'transparent'}"></span></button>`;
  }).join('');
  const ws = sortedW(), list = showAll ? ws : ws.slice(0, 4);
  const sick = isSick(today) && !done.length;
  const pc = sick ? SICK_COLOR : safeColor(plan?.color, '#a3e635');
  if (sick) return `<div class="hero sickhero" style="--pc:${pc}">
      <div class="hero-d">${longDate(new Date())}</div>
      <div class="hero-t">${icon('thermo')} Krank</div>
      <div class="hero-s">Gute Besserung! Heute wird nicht trainiert${plan ? ` (statt ${esc(plan.name)})` : ''} – deine Trainingsserie bleibt erhalten.</div>
      <button class="btn ghost" style="margin:0" data-act="sickToday" data-v="0">Doch nicht krank</button>
    </div>
    <div class="strip">${strip}</div>
    ${hintsCard()}
    ${stepsCard()}
    ${gameCard()}
    ${cardioSection()}
    ${recentSection(ws, list)}`;
  return `<div class="hero" style="--pc:${pc}">
      <div class="hero-d">${longDate(new Date())}</div>
      <div class="hero-t">${done.length ? 'Erledigt' : plan ? esc(plan.name) : 'Ruhetag'}</div>
      <div class="hero-s">${done.length ? `${done.length} Training heute · ${workSetCount(done[0])} Sätze · ${fk(Math.round(volume(done[0])))} kg Volumen · ≈ ${fk(workoutKcal(done[0]), 0)} kcal`
        : plan ? `${plan.ex.length} Übungen · ${esc(plan.ex.slice(0, 3).map(exName).join(', '))}${plan.ex.length > 3 ? ' …' : ''}`
        : 'Für heute ist nichts geplant. Genieß die Pause oder starte ein Training.'}</div>
      ${plan && !done.length ? `<button class="btn primary" data-act="startPlan" data-id="${plan.id}">${icon('dumbbell')} ${esc(plan.name)} starten</button>` : ''}
      <div class="grid2"><button class="btn ghost" style="margin:0" data-act="chooseStart">${plan && !done.length ? 'Anderes Training' : 'Krafttraining'}</button>
      <button class="btn ghost" style="margin:0;color:${CARDIO_COLOR};border-color:color-mix(in srgb,${CARDIO_COLOR} 40%,transparent)" data-act="cardioNew">${icon("flame")} Cardio</button></div>
      ${done.length ? '' : `<button class="sicklink" data-act="sickToday" data-v="1">${icon('thermo')} Heute krank</button><button class="sicklink" data-act="readyOpen">${icon('moon')} ${readyOn() ? 'Tagesform: ' + esc(readyText()) : 'Tagesform eintragen'}</button>`}
    </div>
    <div class="strip">${strip}</div>
    ${hintsCard()}
    ${stepsCard()}
    ${gameCard()}
    ${cardioSection()}
    ${recentSection(ws, list)}`;
}
const recentSection = (ws, list) => `<div class="sec">Letzte Krafttrainings ${ws.length > 4 ? `<button data-act="toggleAll">${showAll ? 'Weniger' : 'Alle anzeigen'}</button>` : ''}</div>
    ${list.length ? list.map(histCard).join('') : '<div class="card empty">Noch keine Trainings gespeichert.</div>'}`;
/** Heute krank melden bzw. zurücknehmen */
A.sickToday = d => { const on = d.v === '1'; setSick(dk(), on); render(); toast(on ? 'Gute Besserung! Heute ist als Krankheitstag eingetragen.' : 'Krankheitstag entfernt'); };
function histCard(w) {
  const p = planById(w.planId), d = new Date(w.start);
  return `<details class="card"><summary class="row">
      <span class="dot" style="--pc:${safeColor(p?.color)}"></span>
      <div class="grow"><b>${esc(p?.name || 'Training')}</b> <span class="mute small">· ${longDate(d)}</span>
      <div class="mute small">${Math.max(1, Math.round((w.end - w.start) / 60000))} min · ${workSetCount(w)} Sätze · ${fk(Math.round(volume(w)))} kg · ${w.kcal ? '' : '≈ '}${fk(workoutKcal(w), 0)} kcal${w.hr ? ` · Ø ${w.hr} Puls` : ''}</div></div></summary>
    <div class="list mt">${w.entries.map(e => `<div class="li"><div class="t"><b>${esc(exName(e.exId))}${e.ss ? ' <small class="mute">+ Supersatz</small>' : ''}</b><span>${work(e.sets).map(s => setTxt(s, fk)).join(' · ')}</span>${e.note ? `<span class="ennote">${icon('edit')} ${esc(e.note)}</span>` : ''}</div></div>`).join('')}</div>
    ${w.note ? `<div class="small mt" style="white-space:pre-wrap"><b>Notiz:</b> ${esc(w.note)}</div>` : ''}
    ${kcalNote(w)}
    <div class="grid2 mt"><button class="btn sm" style="margin:0" data-act="editW" data-id="${esc(w.id)}">${icon('edit')} Bearbeiten</button>
    <button class="btn danger sm" style="margin:0" data-act="delW" data-id="${esc(w.id)}">${icon('trash')} Löschen</button></div></details>`;
}
function kcalNote(w) {
  const d = workoutDetail(w);
  return `<div class="card" style="background:var(--card2);margin:10px 0 0;padding:12px 14px">
    <div class="small" style="font-weight:700;margin-bottom:4px">Verbrauch ${d.measured ? '' : '≈ '}${fk(d.kcal, 0)} kcal${w.hr ? ` · Puls Ø ${w.hr}${w.hrMax ? `, max. ${w.hrMax}` : ''}` : ''}</div>
    <div class="mute tiny">${fk(Math.round(d.min), 0)} min ${d.estimated ? '(aus Sätzen geschätzt)' : 'Trainingszeit'} · ${d.sets} Sätze inkl. Aufwärmen · ${fk(Math.round(d.vol), 0)} kg bewegt · ${d.measured ? 'Kalorien gemessen von der Apple Watch' : `Intensität ${fk(d.met, 1)} MET · ${d.known ? fk(d.bodyKg, 1) + ' kg Körpergewicht' : 'Standard 75 kg (kein Gewicht eingetragen)'} · Grundumsatz abgezogen`}</div></div>`;
}
A.toggleAll = () => { showAll = !showAll; render(); };
A.editW = d => openWEdit(d.id);
A.delW = async d => { if (await ask('Dieses Training löschen?', 'Löschen', true)) { S.workouts = S.workouts.filter(w => w.id !== d.id); save(); render(); } };

// ---------- Training starten ----------
const WARM = { 1: [[.6, 8]], 2: [[.5, 10], [.75, 5]], 3: [[.4, 10], [.6, 6], [.8, 3]], 4: [[.4, 10], [.55, 8], [.7, 5], [.85, 2]], 5: [[.4, 10], [.5, 8], [.6, 6], [.75, 4], [.85, 2]] };
const roundTo = (v, step) => Math.max(0, Math.round(v / step) * step);
function makeEntry(exId) {
  const e = exById(exId), c = e.cfg, last = lastSets(exId), dl = !!deloadActive(), sug = dl ? null : suggestion(exId);
  let K = sug?.kg ?? (last ? Math.max(...last.map(setKg)) : c.kg);
  if (dl && K) K = roundTo(K * .9, c.step);
  const adj = readyAdj(e.group);   // Tagesform
  if (adj.f < 1 && K) K = roundTo(K * adj.f, c.step);
  const warm = (WARM[c.warm] || []).map(([p, r]) => ({ kg: K ? fs(roundTo(K * p, c.step)) : '', reps: String(r), done: false, w: true, p, auto: true }));   // auto: noch nicht von Hand geändert
  const sets = Array.from({ length: Math.max(1, (dl ? Math.ceil(c.sets / 2) : c.sets) - (dl ? 0 : adj.less)) }, () => ({ kg: '', reps: '', ...(e.uni ? { kgR: '', repsR: '' } : {}), done: false }));
  return { exId, sets: warm.concat(sets), ...(adj.f < 1 ? { fac: adj.f } : {}) };
}
/** Neues Training mit Vorschlägen für jeden Satz, noch nicht gestartet */
export function buildActive(planId, exIds = (planById(planId)?.ex || []).filter(id => exById(id) && !exById(id).hidden)) {
  const ss = planById(planId)?.ss || {};
  return { id: uid(), start: Date.now(), planId: planId || null, entries: exIds.map((id, i) => ({ ...makeEntry(id), ...(ss[id] && i < exIds.length - 1 ? { ss: true } : {}) })), ...(deloadActive() ? { deload: true } : {}) };
}
function start(planId, exIds) { S.active = buildActive(planId, exIds); save(); render(); document.body.scrollTo(0, 0); }
A.startPlan = d => { const p = planById(d.id); if (p) start(p.id); };
A.chooseStart = () => openSheet(() => `${sheetHead('Training starten')}
  <div class="card list" style="padding:4px 14px">${S.plans.map(p => `<button class="li" data-act="startPick" data-id="${esc(p.id)}"><span class="dot" style="--pc:${safeColor(p.color)}"></span><div class="t"><b>${esc(p.name)}</b><span>${p.ex.length} Übungen</span></div>${icon('chevR')}</button>`).join('')}
  <button class="li" data-act="startPick" data-id=""><span class="dot"></span><div class="t"><b>Freies Training</b><span>Übungen selbst hinzufügen</span></div>${icon('chevR')}</button></div>`);
A.startPick = d => { closeSheet(); if (d.id) A.startPlan(d); else start(null, []); };

// ---------- Laufendes Training ----------
function placeholder(en, wj) {
  const c = exById(en.exId)?.cfg || {}, dl = !!S.active?.deload, sug = dl ? null : suggestion(en.exId), last = lastSets(en.exId);
  const both = o => ({ ...o, kgR: o.kgR ?? o.kg, repsR: o.repsR ?? o.reps }), fac = (dl ? .9 : 1) * (en.fac || 1);
  if (sug?.up && fac === 1) return both({ kg: sug.kg, reps: c.repMin });
  const dk9 = k => fac < 1 && k ? roundTo(k * fac, c.step || 2.5) : k;
  if (last) { const s = last[Math.min(wj, last.length - 1)]; return both({ kg: dk9(s.kg), reps: s.reps, ...(s.repsR != null ? { kgR: dk9(s.kgR), repsR: s.repsR } : {}) }); }
  const prev = work(en.sets).slice(0, wj).reverse().find(x => x.kg !== '' && x.reps !== '');
  if (prev) return both({ kg: num(prev.kg), reps: parseInt(prev.reps, 10), ...(prev.repsR ? { kgR: num(prev.kgR || prev.kg), repsR: parseInt(prev.repsR, 10) } : {}) });
  return both({ kg: c.kg, reps: c.repMin });
}
/** Platzhalter für einen bestimmten Satz; Dropsatz: ca. 20 % leichter als der Satz davor */
function setPh(en, si) {
  const s = en.sets[si]; if (s.w) return { kg: warmPh(en, s), reps: null };
  const wj = work(en.sets.slice(0, si)).length, ph = placeholder(en, wj);
  if (!s.d || !wj) return ph;
  const p = work(en.sets.slice(0, si)).pop(), step = exById(en.exId)?.cfg?.step || 2.5, b = p.kg !== '' ? num(p.kg) : setPh(en, en.sets.indexOf(p)).kg, bR = p.kgR !== '' && p.kgR != null ? num(p.kgR) : b;
  return { ...ph, kg: b ? roundTo(b * .8, step) : b, kgR: bR ? roundTo(bR * .8, step) : bR };
}
// ---------- Supersätze: verbundene Übungen (en.ss = mit der nächsten Übung verbunden) ----------
/** Bereich [erster, letzter] der Gruppe, zu der die Übung gehört; null = kein Supersatz */
function ssGroup(ei) {
  const es = S.active.entries; let a = ei, b = ei;
  while (a > 0 && es[a - 1].ss) a--; while (b < es.length - 1 && es[b].ss) b++;
  return a === b ? null : [a, b];
}
/** Aufwärm-Platzhalter: Anteil vom ersten Arbeitssatz (eingetragen oder vorgeschlagen) */
function warmPh(en, s) {
  const c = exById(en.exId)?.cfg || { step: 2.5 };
  const first = work(en.sets)[0]; if (!first || !s.p) return null;
  const K = first.kg !== '' ? num(first.kg) : placeholder(en, 0).kg;
  return K ? roundTo(K * s.p, c.step) : null;
}
// ---------- Fokus: Es ist immer genau eine Übung offen (S.active.cur) ----------
const openSi = en => en.sets.findIndex(x => !x.done);
function curEi() {
  const es = S.active.entries, c = S.active.cur; if (Number.isInteger(c) && c >= 0 && c < es.length) return c;
  return Math.max(0, es.findIndex(e => openSi(e) >= 0));
}
/** Was kommt nach diesem Satz? { ei, si, rest } – Dropsatz und Supersatz ohne Pause; ei fehlt, wenn nichts mehr offen ist */
function nextOpen(ei, si, isD = (i, k) => S.active.entries[i].sets[k].done) {
  const es = S.active.entries, s = es[ei].sets[si], after = es[ei].sets[si + 1];
  const first = (i, from = 0) => es[i].sets.findIndex((x, k) => k >= from && !isD(i, k));
  if (after?.d && !isD(ei, si + 1)) return { ei, si: si + 1, rest: 0 };
  const rest = s.w ? 45 : (exById(es[ei].exId)?.cfg?.rest || S.settings.rest), g = s.w ? null : ssGroup(ei);
  if (g) {
    const round = work(es[ei].sets.slice(0, si)).length;
    for (let i = ei + 1; i <= g[1]; i++) { const w = work(es[i].sets)[round]; if (w && !isD(i, es[i].sets.indexOf(w))) return { ei: i, si: first(i), rest: 0 }; }
    for (let i = g[0]; i <= g[1]; i++) if (first(i) >= 0) return { ei: i, si: first(i), rest };
  }
  if (first(ei, si + 1) >= 0) return { ei, si: first(ei, si + 1), rest };
  for (let n = 0; n < es.length; n++) { const i = (ei + n) % es.length; if (first(i) >= 0) return { ei: i, si: first(i), rest }; }
  return { rest: 0 };
}
A.goEx = d => { if (!S.active?.entries[+d.ei]) return; S.active.cur = +d.ei; save(); render(); document.body.scrollTo(0, 0); };
/** Gewicht/Wiederholungen des aktuellen Satzes mit −/+ ändern; bei einseitigen Übungen beide Seiten */
A.stepSet = d => {
  const en = S.active?.entries[+d.ei], s = en?.sets[+d.si]; if (!s) return;
  const ph = setPh(en, +d.si), v = +d.v, kg = d.f === 'kg', has = x => x !== '' && x != null;
  const next = (val, p) => kg ? fs(Math.max(0, Math.round(((has(val) ? num(val) : p || 0) + v) * 100) / 100)) : String(Math.max(1, (has(val) ? parseInt(val, 10) : p || 0) + v));
  const R = d.f + 'R'; if (!s.w && exById(en.exId)?.uni && has(s[R])) s[R] = next(s[R]);
  s[d.f] = next(s[d.f], ph[d.f]); delete s.auto; save(); render();
};
function rail(a, cur) {
  return `<div class="rail" id="rail">${a.entries.map((en, i) => { const w = work(en.sets), d = w.filter(s => s.done).length, full = w.length && d === w.length;
    return `<button class="rl ${i === cur ? 'on' : ''} ${full ? 'full' : ''} ${en.ss && i < a.entries.length - 1 ? 'lnk' : ''}" style="--p:${w.length ? d / w.length * 100 : 0}%" data-act="goEx" data-ei="${i}" aria-label="${esc(exName(en.exId))}, ${d} von ${w.length} Sätzen"${i === cur ? ' aria-current="true"' : ''}><span class="ring">${exVisual(exById(en.exId), 38)}</span>${full ? `<em>${icon('check')}</em>` : ''}</button>`; }).join('')}
    <button class="rl add" data-act="addEx" aria-label="Übung hinzufügen"><span class="ring">${icon('plus')}</span></button></div>`;
}
function activeView() {
  const a = S.active, p = planById(a.planId), cur = curEi(), en = a.entries[cur];
  const done = a.entries.reduce((n, e) => n + work(e.sets).filter(s => s.done).length, 0);
  const total = a.entries.reduce((n, e) => n + work(e.sets).length, 0), all = total > 0 && a.entries.every(e => openSi(e) < 0);
  let nx = -1; for (let n = 1; n < a.entries.length; n++) { const i = (cur + n) % a.entries.length; if (openSi(a.entries[i]) >= 0) { nx = i; break; } }
  setTimeout(() => { const el = document.querySelector('#rail .on'), box = el?.parentNode; if (box) box.scrollLeft = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2; }, 0);
  return `<div class="livebar"><div class="tb"><div class="timer" id="elapsed">${dur(Date.now() - a.start)}</div><div class="lname">${esc(p?.name || 'Freies Training')}</div>
      <div class="right"><b>${done}/${total}</b><span class="kc"> · ${fk(liveKcal(), 0)} kcal</span></div>${all ? '' : '<button class="fin" data-act="finish">Beenden</button>'}</div><i class="lprog" style="width:${total ? (done / total * 100).toFixed(1) : 0}%"></i></div>
    ${rail(a, cur)}
    ${a.deload ? '<div class="tnote"><b>Deload-Training:</b> halbe Satzzahl, ca. 10 % leichter. 3–4 Wiederholungen vor dem Muskelversagen aufhören.</div>' : ''}
    ${en?.fac ? `<div class="tnote"><b>An deine Tagesform angepasst:</b> ${esc(readyText() || 'etwas leichter als sonst')}. Diese Übung startet leichter${readyAdj(exById(en.exId)?.group).less ? ' und mit einem Satz weniger' : ''}.</div>` : ''}
    ${all ? `<div class="alldone"><b>Alle Sätze geschafft</b><button class="btn primary" data-act="finish">${icon('check')} Training beenden</button></div>` : ''}
    ${en ? exCard(en, cur) : `<div class="card empty">Füge deine erste Übung hinzu.<button class="btn primary mt" data-act="addEx">${icon('plus')} Übung</button></div>`}
    ${nx >= 0 ? `<button class="nextex ${openSi(en) < 0 ? 'go' : ''}" data-act="goEx" data-ei="${nx}"><span>${openSi(en) < 0 ? 'Weiter mit' : 'Danach'}</span><b>${esc(exName(a.entries[nx].exId))}</b>${icon('chevR')}</button>` : ''}
    ${a.note ? `<button class="exnote" data-act="noteW">${icon('edit')} ${esc(a.note)}</button>` : ''}
    <div class="wfoot">${a.note ? '' : '<button data-act="noteW">Notiz zum Training</button>'}<button class="red" data-act="discard">Training verwerfen</button></div>`;
}
/** Rechte Seite nur, wenn die Übung (noch) einseitig ist und es kein Aufwärmsatz ist – sonst weglassen */
const sideR = (exId, s) => !s.w && exById(exId)?.uni && s.repsR !== '' && s.repsR != null ? { kgR: num(s.kgR !== '' && s.kgR != null ? s.kgR : s.kg), repsR: parseInt(s.repsR, 10) } : {};
function liveKcal() {
  const ents = S.active.entries.map(e => ({ exId: e.exId, sets: e.sets.filter(x => x.done).map(x => ({ kg: num(x.kg), reps: parseInt(x.reps, 10), ...sideR(e.exId, x) })) }));
  return strengthCalc(ents, bwOn(dk()), (Date.now() - S.active.start) / 60000);
}
/** Notiz zu dieser Übung aus dem jüngsten Training, in dem sie vorkam */
function lastNote(exId) {
  let b = null; for (const w of S.workouts) if ((!b || w.start > b.start) && w.entries.some(e => e.exId === exId)) b = w;
  return b?.entries.find(e => e.exId === exId)?.note || '';
}
function exCard(en, i) {
  const e = exById(en.exId) || { name: 'Gelöschte Übung', group: '', cfg: { sets: 0, repMin: 0, repMax: 0 } }, c = e.cfg;
  const last = lastSets(en.exId), lastN = lastNote(en.exId), sug = S.active?.deload ? null : suggestion(en.exId);
  let wi = 0, wj = 0; const cs = openSi(en);
  const rows = en.sets.map((s, si) => {
    const isW = !!s.w, nr = isW ? ++wi : ++wj, ph = setPh(en, si);
    if (!isW && e.uni) { if (s.kg !== '' && s.kg != null) ph.kgR = num(s.kg); if (s.reps !== '' && s.reps != null) ph.repsR = parseInt(s.reps, 10); }
    const lab = `<button class="sn" data-act="setTypeOpen" data-ei="${i}" data-si="${si}" aria-label="${isW ? 'Aufwärmsatz' : s.d ? 'Dropsatz' : s.f ? 'Failure-Satz' : 'Satz'} ${nr}, Satzart ändern">${isW ? 'A' + nr : s.d ? 'D' : s.f ? 'F' : nr}</button>`;
    const wrap = h => `<div class="swipe"><button class="swx" data-act="delSet" data-ei="${i}" data-si="${si}" aria-label="Satz löschen">${icon('x')}</button>${h}</div>`;
    const cell = f => { const has = s[f] !== '' && s[f] != null; return `<button class="cell ${has ? '' : 'ph'}" data-act="editSet" data-ei="${i}" data-si="${si}" data-f="${f}">${has ? esc(s[f]) : ph[f] != null ? fk(ph[f]) : '–'}</button>`; };
    const chk = `<button class="chk" data-act="done" data-ei="${i}" data-si="${si}" aria-label="Satz erledigt">${icon('check')}</button>`;
    const rir = isW ? '<span></span>' : `<button class="cell rir ${s.rir || s.done ? '' : 'ph'}" data-act="rirOpen" data-ei="${i}" data-si="${si}" aria-label="RIR ${rirTxt(s.rir)} ändern">${rirTxt(s.rir)}</button>`;
    const stp = f => { const v = f === 'kg' ? c.step || 2.5 : 1, b = (x, l) => `<button data-act="stepSet" data-ei="${i}" data-si="${si}" data-f="${f}" data-v="${x}" aria-label="${f === 'kg' ? 'Gewicht' : 'Wiederholungen'} ${l}">${l}</button>`; return `<span class="stps ${f}">${b(-v, '−' + fk(v))}${b(v, '+' + fk(v))}</span>`; };
    const now = si === cs, cu = now ? 'cur' : '';
    if (!isW && e.uni) return wrap(`<div class="set rr uni ${s.f ? 'f' : s.d ? 'd' : ''} ${s.done ? 'done' : ''} ${cu}">${lab}<div class="lr"><div class="side"><i>L</i>${cell('kg')}${cell('reps')}</div><div class="side"><i>R</i>${cell('kgR')}${cell('repsR')}</div>${now ? `<div class="side"><i></i>${stp('kg')}${stp('reps')}</div>` : ''}</div>${chk}${rir}</div>`);
    return wrap(`<div class="set rr ${isW ? 'w' : s.f ? 'f' : s.d ? 'd' : ''} ${s.done ? 'done' : ''} ${cu}">${lab}${cell('kg')}${cell('reps')}${chk}${rir}${now ? stp('kg') + stp('reps') : ''}</div>`);
  }).join('');
  const g = ssGroup(i);
  return `<div class="card stage" data-ex="${i}">
    <div class="ex-h"><div class="grow">${g ? `<div class="sstag">Supersatz · Übung ${i - g[0] + 1} von ${g[1] - g[0] + 1}</div>` : ''}<div class="ex-n">${esc(e.name)}</div><div class="ex-m">${esc(e.group)} · Ziel ${c.sets} × ${c.repMin}–${c.repMax}${e.uni ? ' · einseitig' : ''}</div></div>
      <button class="plainbtn" data-act="exInfo" data-id="${en.exId}" aria-label="Ausführung ansehen">${exVisual(exById(en.exId), 58)}</button>
      <button class="ic" data-act="exMenu" data-ei="${i}" aria-label="Mehr: Einstellungen, Notiz, Supersatz, Verschieben, Entfernen">${icon('dots')}</button></div>
    ${e.note ? `<button class="exnote" data-act="noteEx" data-id="${en.exId}">${icon('edit')} ${esc(e.note)}</button>` : ''}
    ${sug?.up ? `<div class="pill up mb">${icon('up')} Ziel erreicht – heute ${fk(sug.kg)} kg probieren</div>`
      : `<div class="lastt">${last ? 'Letztes Mal: ' + last.map(s => setTxt(s, fk)).join(' · ') : 'Erstes Mal – viel Erfolg!'}</div>`}
    ${lastN ? `<div class="lastnote mute small">Notiz vom letzten Mal: ${esc(lastN)}</div>` : ''}
    <div class="set head rr"><span>Satz</span><span>kg</span><span>Wdh</span><span></span><span>RIR</span></div>
    ${rows}
    ${en.note ? `<button class="exnote ennew" data-act="noteEn" data-ei="${i}" aria-label="Notiz zu ${esc(e.name)}">${icon('edit')} ${esc(en.note)}</button>` : ''}
    <div class="exfoot"><button class="btn sm addset" data-act="addSet" data-ei="${i}">${icon('plus')} Satz</button>${en.note ? '' : `<button class="btn sm" data-act="noteEn" data-ei="${i}" aria-label="Notiz zu ${esc(e.name)}">${icon('edit')} Notiz</button>`}</div>
    ${S.workouts.length > 5 ? '' : '<div class="mute tiny sethint">Links wischen: löschen · Nummer antippen: Satzart</div>'}
  </div>`;
}
A.exCfg = d => { if (document.querySelector('#sheet [data-act=rmExM]')) closeSheet(); openExCfg(d.id); };
A.addEx = () => openExPicker(id => { S.active.cur = S.active.entries.push(makeEntry(id)) - 1; save(); render(); document.body.scrollTo(0, 0); });
A.rmEx = async d => {
  const en = S.active.entries[+d.ei];
  if (en.sets.some(s => s.done) && !(await ask(`${exName(en.exId)} mit erledigten Sätzen entfernen?`, 'Entfernen', true))) return;
  dropEntry(S.active, +d.ei); save(); render();
};
function dropEntry(a, ei) {
  const c = Number.isInteger(a.cur) ? a.cur : Math.max(0, a.entries.findIndex(e => openSi(e) >= 0));
  if (ei > 0 && !a.entries[ei].ss) delete a.entries[ei - 1].ss;   // Ende eines Supersatzes: Verbindung zur Übung davor lösen
  a.entries.splice(ei, 1); a.cur = Math.max(0, Math.min(ei < c ? c - 1 : c, a.entries.length - 1));
}
// ---------- Menü einer Übung: Notiz, Supersatz, Reihenfolge, Entfernen ----------
A.exMenu = d => {
  const i = +d.ei;
  openSheet(() => {
    const es = S.active?.entries || [], en = es[i]; if (!en) return '';
    const e = exById(en.exId), nx = es[i + 1], row = (act, ic, l, sub = '', x = '') => `<button class="li" data-act="${act}" data-ei="${i}" data-id="${en.exId}" ${x}><span class="mic">${icon(ic)}</span><div class="t"><b>${l}</b>${sub ? `<span style="white-space:normal">${sub}</span>` : ''}</div></button>`;
    return `${sheetHead(exName(en.exId))}<div class="card list" style="padding:2px 14px">
      ${row('exCfg', 'gear', 'Einstellungen', 'Zielsätze, Wiederholungen, Gewichtsschritte, Pause')}
      ${row('noteEx', 'edit', e?.note ? 'Dauerhafte Notiz bearbeiten' : 'Dauerhafte Notiz', 'z. B. Sitzhöhe oder Griff – erscheint bei jedem Training')}
      ${nx ? row('ssTgl', 'bolt', en.ss ? 'Supersatz lösen' : 'Supersatz mit der nächsten Übung', esc(exName(nx.exId)) + (en.ss ? '' : ' · Pause erst nach beiden Übungen')) : ''}
      ${i > 0 ? row('exUp', 'up', 'Nach oben') : ''}${nx ? row('exDown', 'down', 'Nach unten') : ''}
      ${row('rmExM', 'trash', 'Aus diesem Training entfernen')}</div>`;
  });
};
A.rmExM = d => { closeSheet(); A.rmEx(d); };
A.ssTgl = d => {
  const a = S.active, en = a.entries[+d.ei]; if (en.ss) delete en.ss; else en.ss = true;
  save(); closeSheet(); render(); toast(en.ss ? 'Supersatz: Pause erst nach der letzten Übung' : 'Supersatz gelöst');
};
function moveEx(i, v) {   // Supersatz-Verbindungen gehören zur Position, nicht zur Übung
  const es = S.active.entries, j = i + v; if (j < 0 || j >= es.length) return;
  const l = es.map(e => !!e.ss); [es[i], es[j]] = [es[j], es[i]]; es.forEach((e, k) => { if (l[k]) e.ss = true; else delete e.ss; });
  const c = curEi(); S.active.cur = c === i ? j : c === j ? i : c; save(); closeSheet(); render();
}
A.exUp = d => moveEx(+d.ei, -1);
A.exDown = d => moveEx(+d.ei, 1);
A.noteEx = d => { const e = exById(d.id); if (!e) return; if (document.querySelector('#sheet [data-act=ssTgl], #sheet [data-act=rmExM]')) closeSheet(); openNote(`Dauerhafte Notiz · ${e.name}`, e.note, v => { if (v) e.note = v; else delete e.note; save(); render(); }); };
A.noteEn = d => { const en = S.active?.entries[+d.ei]; if (en) openNote(`Notiz · ${exName(en.exId)}`, en.note, v => { if (!S.active?.entries.includes(en)) return; if (v) en.note = v; else delete en.note; save(); render(); }); };
A.noteW = () => openNote('Notiz zum Training', S.active?.note, v => { if (!S.active) return; if (v) S.active.note = v; else delete S.active.note; save(); render(); });
A.addSet = d => { pushSet(S.active.entries[+d.ei]); save(); render(); };
/** Neuer Arbeitssatz mit den Werten des letzten */
function pushSet(en) { const sets = en.sets, p = work(sets).pop(), uni = exById(en.exId)?.uni; sets.push({ kg: p && !p.w ? p.kg : '', reps: p && !p.w ? p.reps : '', ...(uni ? { kgR: p && !p.w ? (p.kgR ?? '') : '', repsR: p && !p.w ? (p.repsR ?? '') : '' } : {}), done: false }); }
function dropSet(en, s) {
  const k = en.sets.indexOf(s); if (k < 0 || !S.active) return;
  en.sets.splice(k, 1); resetPR(en); save(); render();
}
/** Einen bestimmten Satz löschen (Wischen → rotes X, oder im Fenster „Satzart“); mit Rückgängig */
let undo = null;
A.delSet = d => {
  const en = S.active?.entries[+d.ei], s = en?.sets[+d.si]; if (!s) return;
  undo = { id: S.active.id, en, s, k: +d.si };
  dropSet(en, s); toast('Satz gelöscht', { label: 'Rückgängig', act: 'delSetUndo', ms: 5000 });
};
A.delSetUndo = () => {
  const u = undo; undo = null;
  if (!u || S.active?.id !== u.id || !S.active.entries.includes(u.en)) return;
  u.en.sets.splice(Math.min(u.k, u.en.sets.length), 0, u.s); resetPR(u.en); save(); render(); toast('Satz wiederhergestellt');
};
/** Satzart ändern: Aufwärmsatz, Arbeitssatz, Failure */
A.setTypeOpen = d => {
  const en = S.active.entries[+d.ei], s = en.sets[+d.si]; if (!s) return;
  const nr = en.sets.slice(0, +d.si + 1).filter(x => !!x.w === !!s.w).length;
  openSetType(`${exName(en.exId)} · ${s.w ? 'Aufwärmsatz' : 'Satz'} ${nr}`, setType(s), t => {
    if (!S.active || t === setType(s)) return;
    const wasW = !!s.w; applyType(s, t);
    if (t === 'w') {
      if (!s.p) s.p = .75;
      if (s.reps === '') { s.reps = '5'; if (s.kg === '') s.auto = true; }
    } else {
      if (wasW && s.auto && !s.done) { s.kg = ''; s.reps = ''; }   // berechnete Aufwärmwerte nicht als Arbeitsgewicht übernehmen
      delete s.auto;
      if (exById(en.exId)?.uni) { s.kgR = s.kgR ?? (s.done ? s.kg : ''); s.repsR = s.repsR ?? (s.done ? s.reps : ''); }
    }
    resetPR(en); save(); render();
  }, () => A.delSet({ ei: S.active.entries.indexOf(en), si: en.sets.indexOf(s) }));
};
A.rirOpen = d => {
  const en = S.active?.entries[+d.ei], s = en?.sets[+d.si]; if (!s) return;
  openRir(`RIR · Satz ${work(en.sets).indexOf(s) + 1}`, s.rir || 0, v => { if (!S.active?.entries.includes(en)) return; s.rir = v; save(); render(); });
};
/** Nach Löschen oder Ändern der Satzart: gemerkten Rekord dieser Einheit aus den übrigen Sätzen neu bestimmen */
function resetPR(en) {
  const pr = S.active?.prs; if (!pr || pr[en.exId] == null) return;
  const best = bestE1rm(en.exId), v = Math.max(0, ...work(en.sets).filter(s => s.done).map(s => setE1({ kg: num(s.kg), reps: parseInt(s.reps, 10), ...sideR(en.exId, s) })));
  if (best !== undefined && beatsPR(v, best)) pr[en.exId] = v; else delete pr[en.exId];
}

// ---------- Wischen von rechts nach links: rotes X zum Löschen ----------
const SW = 64;
let sw = null, swOpen = null, swBlock = 0;
const swClose = () => { if (!swOpen) return; swOpen.classList.remove('open', 'mv'); const r = swOpen.querySelector('.set'); if (r) r.style.transform = ''; swOpen = null; };
document.addEventListener('pointerdown', e => {
  const box = e.target.closest?.('.swipe');
  if (swOpen && !swOpen.isConnected) swOpen = null;
  if (swOpen && box !== swOpen) swClose();
  sw = box && e.isPrimary && !e.button && !e.target.closest('.swx') ? { box, row: box.querySelector('.set'), x: e.clientX, y: e.clientY, base: box === swOpen ? -SW : 0, dx: 0, on: false } : null;
});
document.addEventListener('pointermove', e => {
  if (!sw || !e.isPrimary) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    sw.on = true; sw.box.classList.add('mv', 'drag');
  }
  sw.dx = Math.max(-SW - 16, Math.min(0, sw.base + dx));
  sw.row.style.transform = `translateX(${sw.dx}px)`;
});
function swEnd(cancel) {
  const s = sw; sw = null; if (!s || !s.on) return;
  s.box.classList.remove('drag'); swBlock = Date.now();
  if (!s.box.isConnected) return;
  const open = cancel ? s.base < 0 : s.base < 0 ? s.dx < -SW * .7 : s.dx < -SW * .4;
  swOpen = s.box; if (!open) return swClose();
  s.box.classList.add('open'); s.row.style.transform = `translateX(${-SW}px)`;
}
document.addEventListener('pointerup', () => swEnd(false));
document.addEventListener('pointercancel', () => swEnd(true));
// Nach dem Wischen keinen Tipp auf Gewicht/Wdh. auslösen; Tipp auf eine geöffnete Zeile schließt sie nur
document.addEventListener('click', e => {
  const box = e.target.closest?.('.swipe'), x = e.target.closest?.('.swx');
  if (box && !x && (Date.now() - swBlock < 350 || box === swOpen)) { e.preventDefault(); e.stopPropagation(); if (Date.now() - swBlock >= 350) swClose(); }
}, true);
A.editSet = d => {
  const en = S.active.entries[+d.ei], s = en.sets[+d.si], c = exById(en.exId)?.cfg || { step: 2.5 };
  const wj = en.sets.slice(0, +d.si).filter(x => !x.w).length, ph = setPh(en, +d.si);
  if (d.f === 'kgR' && s.kg !== '') ph.kgR = num(s.kg);
  if (d.f === 'repsR' && s.reps !== '') ph.repsR = parseInt(s.reps, 10);
  const kind = s.w ? 'Aufwärmsatz' : 'Satz ' + (wj + 1) + (s.d ? ' (Dropsatz)' : s.f ? ' (Failure)' : ''), bar = d.f === 'kg' ? barOf(exById(en.exId)) : 0;
  const isKg = d.f.startsWith('kg'), side = d.f.endsWith('R') ? ' rechts' : exById(en.exId)?.uni && !s.w ? ' links' : '';
  const cur = s[d.f] !== '' && s[d.f] != null ? s[d.f] : (ph[d.f] ?? '');
  numpad({
    title: `${exName(en.exId)} · ${kind} · ${isKg ? 'Gewicht' : 'Wiederholungen'}${side}`,
    value: cur, unit: isKg ? 'kg' : 'Wdh', dec: isKg, steps: isKg ? [-c.step, c.step] : [-1, 1], note: bar ? v => plateHtml(v, bar) : null,
    onOk: v => { s[d.f] = v == null ? '' : fs(v); delete s.auto; save(); render(); },
  });
};
A.done = d => {
  const en = S.active.entries[+d.ei], s = en.sets[+d.si];
  if (s.done) { s.done = false; save(); render(); return; }
  if (s.w && s.kg === '') { const k = warmPh(en, s); if (k != null) s.kg = fs(k); }
  if (!s.w) {
    const ph = setPh(en, +d.si);
    const prev = en.sets.slice(0, +d.si).reverse().find(x => !x.w);
    const kgT = s.kg !== '', repsT = s.reps !== '';
    if (s.kg === '') s.kg = ph.kg != null ? fs(ph.kg) : prev ? prev.kg : '';
    if (s.reps === '') s.reps = ph.reps != null ? String(ph.reps) : prev ? prev.reps : '';
    if (exById(en.exId)?.uni) {
      if (s.kgR === '' || s.kgR == null) s.kgR = kgT || ph.kgR == null ? s.kg : fs(ph.kgR);
      if (s.repsR === '' || s.repsR == null) s.repsR = repsT || ph.repsR == null ? s.reps : String(ph.repsR);
      if (!(num(s.kgR) >= 0) || !(parseInt(s.repsR, 10) > 0)) { toast('Bitte auch die rechte Seite eintragen'); return; }
    }
  }
  if (!(num(s.kg) >= 0) || !(parseInt(s.reps, 10) > 0)) { toast('Bitte Gewicht und Wiederholungen eintragen'); return; }
  s.done = true; const nxt = nextOpen(+d.ei, +d.si); S.active.cur = nxt.ei ?? +d.ei; save(); render();
  if (!s.w) checkPR(en, s);
  if (nxt.ei == null) { stopRest(); return; }   // alles geschafft: keine Pause mehr
  const n = S.active.entries[nxt.ei].sets[nxt.si];
  if (!nxt.rest) { stopRest(); if (!d.at) toast(n.d && nxt.ei === +d.ei ? 'Dropsatz: Gewicht runter und direkt weiter' : `Weiter ohne Pause: ${exName(S.active.entries[nxt.ei].exId)}`); return; }
  startRest(nxt.rest, setName(nxt.ei, nxt.si), d.at);
};
const setName = (ei, si) => { const e = S.active.entries[ei], x = e.sets[si]; return `${exName(e.exId)} · ${x.w ? 'Aufwärmsatz' : 'Satz ' + (work(e.sets.slice(0, si)).length + 1)}`; };

// ---------- Live-Anzeige auf dem Sperrbildschirm (iOS-App) ----------
// Dort lassen sich Sätze eintragen, während die Web-Ansicht schläft: Die App bekommt alle offenen Sätze in der richtigen
// Reihenfolge (liveQueue), arbeitet sie selbst ab und gibt die Eingaben später zurück (applyLive).
export function liveQueue() {
  const a = S.active, sim = new Set(), out = [], isD = (i, k) => a.entries[i].sets[k].done || sim.has(i + '.' + k);
  if (!a.entries.length) return out;
  let ei = curEi(), si = openSi(a.entries[ei]); if (si < 0) { ei = a.entries.findIndex(e => openSi(e) >= 0); si = ei < 0 ? -1 : openSi(a.entries[ei]); }
  while (si >= 0 && out.length < 80) {
    const en = a.entries[ei], s = en.sets[si], same = en.sets.filter(x => !!x.w === !!s.w);
    sim.add(ei + '.' + si); const n = nextOpen(ei, si, isD);
    out.push({ ei, si, ex: en.exId, name: exName(en.exId), label: `${s.w ? 'Aufwärmsatz' : s.d ? 'Dropsatz' : 'Satz'} ${same.indexOf(s) + 1} von ${same.length}`, w: !!s.w, ...liveVals(en, si), rest: n.rest || 0,
      carry: !s.w && !s.d && s.kg === '' && !lastSets(en.exId) });   // ohne Vorgeschichte gilt das Gewicht des Satzes davor
    ei = n.ei; si = n.ei == null ? -1 : n.si;
  }
  return out;
}
/** Gewicht und Wiederholungen eines Satzes, leere Felder mit dem Vorschlag gefüllt */
function liveVals(en, si) {
  const s = en.sets[si], e = exById(en.exId), c = e?.cfg || {}, ph = setPh(en, si), uni = !s.w && !!e?.uni;
  const val = (f, alt) => s[f] !== '' && s[f] != null ? num(s[f]) : ph[f] ?? alt, kg = val('kg', 0), reps = Math.round(val('reps', c.repMin || 10));
  return { kg, reps, step: c.step || 2.5, ...(uni ? { kgR: s.kgR !== '' && s.kgR != null ? num(s.kgR) : s.kg !== '' ? kg : ph.kgR ?? kg, repsR: Math.round(s.repsR !== '' && s.repsR != null ? num(s.repsR) : s.reps !== '' ? reps : ph.repsR ?? reps) } : {}) };
}
/** Alle Übungen des laufenden Trainings für die Uhr: Sätze gesamt (n), Arbeitssätze (t), davon erledigt (d) und die Vorlage für einen weiteren Satz */
export function liveExs() {
  return S.active.entries.map((en, ei) => {
    const w = work(en.sets), e = exById(en.exId), x = { exId: en.exId, fac: en.fac, sets: en.sets.slice() }; if (!w.length) pushSet(x);
    return { ex: en.exId, name: exName(en.exId), n: en.sets.length, t: w.length, d: w.filter(s => s.done).length,
      tpl: { ei, si: 0, ex: en.exId, name: exName(en.exId), label: 'Satz', w: false, ...liveVals(x, x.sets.indexOf(work(x.sets).at(-1))), rest: e?.cfg?.rest || S.settings.rest, carry: false } };
  });
}
/** Auswahl zum Hinzufügen auf der Uhr: jede sichtbare Übung mit den Sätzen, die Lift dafür anlegen würde */
export function liveCatalog() {
  const keep = S.active, out = [];
  try {
    for (const e of S.exercises) if (!e.hidden) try {
      const en = makeEntry(e.id); S.active = { entries: [en], deload: !!deloadActive() };   // Vorschläge beziehen sich immer auf das laufende Training
      out.push({ id: e.id, name: e.name, group: e.group, step: e.cfg?.step || 2.5, rest: e.cfg?.rest || S.settings.rest, carry: !lastSets(e.id),
        sets: en.sets.map((s, si) => { const { step, ...v } = liveVals(en, si); return { ...(s.w ? { w: true } : {}), ...v }; }) });
      if (!out.at(-1).sets.length || out.at(-1).sets.some(v => Object.values(v).some(n => n !== true && !Number.isFinite(n)))) out.pop();
    } catch (x) {}   // eine Übung mit unvollständigem Verlauf darf die Uhr nicht blockieren
  } finally { S.active = keep; }
  return out.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name, 'de'));
}
/** Stelle der Übung; hat sich die Reihenfolge inzwischen geändert, zählt die Übung selbst */
const exAt = (a, o) => a.entries[o.ei]?.exId === o.ex ? o.ei : a.entries.findIndex(e => e.exId === o.ex);
/** Satz oder Übung von der Uhr aus hinzufügen oder entfernen; false, wenn es nicht (mehr) passt */
function putEdit(a, o) {
  const ei = exAt(a, o), en = a.entries[ei];
  if (o.edit === 'addEx') { if (en || !exById(o.ex)) return false; a.cur = a.entries.push(makeEntry(o.ex)) - 1; return true; }
  if (!en) return false;
  if (o.edit === 'addSet') { pushSet(en); a.cur = ei; return true; }
  if (o.edit === 'delEx') { dropEntry(a, ei); return true; }
  if (o.edit !== 'delSet' || !en.sets[o.si] || en.sets[o.si].done) return false;
  en.sets.splice(o.si, 1); if (a === S.active) resetPR(en); return true;
}
/** Werte einer Eingabe in den Satz schreiben; false, wenn sie nicht (mehr) passt */
function putOp(a, o) {
  const en = a.entries[exAt(a, o)], s = en?.sets[o.si]; if (!s || s.done || !(o.kg >= 0) || !(o.reps > 0)) return false;
  s.kg = fs(o.kg); s.reps = String(o.reps); delete s.auto;
  if (!s.w && exById(en.exId)?.uni) { s.kgR = fs(o.kgR ?? o.kg); s.repsR = String(o.repsR ?? o.reps); }
  if (!s.w && o.rir >= 0) s.rir = Math.min(5, Math.round(o.rir));
  return true;
}
/** Abgeschlossenes Training aus den abgehakten Sätzen; null, wenn kein Arbeitssatz dabei ist. m = Messwerte der Uhr */
export function workoutFrom(a, end = Date.now(), m = {}) {
  const entries = a.entries.map(e => ({ exId: e.exId, sets: e.sets.filter(s => s.done).map(s => ({ kg: num(s.kg), reps: parseInt(s.reps, 10), ...sideR(e.exId, s), ...(s.w ? { w: true } : s.d ? { d: true } : s.f ? { f: true } : {}), ...(s.w ? {} : { rir: s.rir || 0 }) })), ...(e.ss ? { ss: true } : {}), ...(e.note ? { note: e.note } : {}) })).filter(e => work(e.sets).length);
  return entries.length ? { id: a.id, start: a.start, end, planId: a.planId, entries, ...(a.note ? { note: a.note } : {}), ...measured(m) } : null;
}
/** Nur plausible Messwerte: Aktivkalorien und Puls der Apple Watch */
export const measured = m => ({ ...(m.kcal > 0 && m.kcal < 5000 ? { kcal: Math.round(m.kcal) } : {}), ...(m.hr > 30 && m.hr < 240 ? { hr: Math.round(m.hr) } : {}), ...(m.hrMax > 30 && m.hrMax < 250 ? { hrMax: Math.round(m.hrMax) } : {}) });
/** Komplett auf der Uhr absolviertes Training, ohne das laufende auf dem iPhone anzufassen */
export function workoutFromOps(a, ops, end, m) { for (const o of ops.slice().sort((x, y) => x.seq - y.seq)) if (o.edit) putEdit(a, o); else if (putOp(a, o) && o.done) a.entries[exAt(a, o)].sets[o.si].done = true; return workoutFrom(a, end, m); }
/** Laufendes Training ohne Rückfrage beenden (von der Uhr aus) */
export function endActive(end, m, discard) { const w = discard ? null : workoutFrom(S.active, end, m); if (w) S.workouts.push(w); S.active = null; stopRest(); return w; }
/** Eingaben vom Sperrbildschirm übernehmen; jede nur einmal (fortlaufende Nummer) und nur, wenn der Satz noch passt */
export function applyLive(ops) {
  const a = S.active; let n = 0; if (!a || !Array.isArray(ops)) return 0;
  for (const o of ops.slice().sort((x, y) => x.seq - y.seq)) {
    if (S.active !== a || o.wid !== a.id || !(o.seq > (a.liveSeq || 0))) continue;
    a.liveSeq = o.seq; n++;
    if (o.edit) putEdit(a, o); else if (putOp(a, o) && o.done) A.done({ ei: exAt(a, o), si: o.si, at: Math.min(Date.now(), +o.at || Date.now()) });
  }
  if (n) { save(); render(); }
  return n;
}
/** Neuer Rekord? Vergleicht das geschätzte 1RM des Satzes mit allen früheren Einheiten */
function checkPR(en, s) {
  const best = bestE1rm(en.exId); if (best === undefined) return;   // erste Einheit zählt nicht als Rekord
  const v = setE1({ kg: num(s.kg), reps: parseInt(s.reps, 10), ...sideR(en.exId, s) });
  S.active.prs = S.active.prs || {};
  const shown = S.active.prs[en.exId] || best;
  if (beatsPR(v, shown)) { S.active.prs[en.exId] = v; save(); prBanner(exName(en.exId), v); }
}
A.finish = async () => {
  const a = S.active;
  const w = workoutFrom(a);
  if (!w) { if (await ask('Noch keine Arbeitssätze abgehakt. Training verwerfen?', 'Verwerfen', true)) { S.active = null; stopRest(); save(); render(); } return; }
  const open = a.entries.some(e => e.sets.some(s => !s.done));
  if (open && !(await ask('Nicht abgehakte Sätze werden nicht gespeichert. Training beenden?', 'Beenden'))) return;
  S.workouts.push({ ...w, end: Date.now() });
  S.active = null; stopRest(); save(); render(); document.body.scrollTo(0, 0);
  toast('Training gespeichert 💪');
};
A.discard = async () => { if (await ask('Training wirklich verwerfen? Alle Einträge gehen verloren.', 'Verwerfen', true)) { S.active = null; stopRest(); save(); render(); } };

// ---------- Pausentimer ----------
// Ende der Pause liegt in S.active.rest – so übersteht der Timer einen Neustart der App
// Ist „Push bei Pausenende“ an, bekommt der Server bei jeder Änderung das neue Ende (bzw. die Stornierung)
let restEnd = 0, restLen = 90, beeped = false, restEx = '';
function keepRest() { if (!S.active) return; if (restEnd) S.active.rest = { end: restEnd, len: restLen, ...(restEx ? { ex: restEx } : {}) }; else delete S.active.rest; save(); }
export function startRest(sec, ex = '', at = Date.now()) {
  restLen = sec; restEnd = at + sec * 1000; beeped = restEnd <= Date.now(); restEx = ex; keepRest();
  if (beeped) cancelRestPush(); else scheduleRestPush(restEnd, restEx);
  tick();
}
export function stopRest() { const had = restEnd || S.active?.rest; restEnd = 0; if (had) { keepRest(); cancelRestPush(); } tick(); }
A.restMinus = () => { restEnd = Math.max(Date.now() + 1000, restEnd - 15000); keepRest(); scheduleRestPush(restEnd, restEx); tick(); };
A.restPlus = () => { restEnd += 15000; restLen += 15; beeped = false; keepRest(); scheduleRestPush(restEnd, restEx); tick(); };
A.restStop = () => stopRest();
// Beim Laden fortsetzen (bereits abgelaufene Pause nicht erneut ansagen)
if (S.active?.rest && +S.active.rest.end > 0) { restEnd = +S.active.rest.end; restLen = +S.active.rest.len || 90; restEx = S.active.rest.ex || ''; beeped = restEnd <= Date.now(); }
export function tick() {
  const el = document.getElementById('elapsed'); if (el && S.active) el.textContent = dur(Date.now() - S.active.start);
  const r = document.getElementById('rest'); if (!r) return;
  if (!restEnd) { r.hidden = true; return; }
  r.hidden = false; document.getElementById('restTxt').dataset.next = restEx.split(' · ').reverse().join(' · ');
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  document.getElementById('restProg').style.width = Math.max(0, Math.min(100, (1 - left / restLen) * 100)) + '%';
  if (left > 0) { document.getElementById('restTxt').textContent = 'Pause ' + mmss(left); r.classList.remove('over'); }
  else {
    document.getElementById('restTxt').textContent = 'Pause vorbei – los geht’s!'; r.classList.add('over');
    if (!beeped) { beeped = true; beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} }
    if (left < -30) stopRest();
  }
}
