// Tab „Plan“: Wochenkalender, Trainingspläne, Übungen
import { esc, fk, uid, dk, addDays, monday, WD, WDL, isoWeek, icon, fromKey, wdIdx, longDate } from '../util.js';
import { S, save, safeColor, exById, exName, planById, planFor, workoutsOn, GROUPS, COLORS, isSick, setSick, SICK_COLOR, exMatches } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, ask, toast } from '../ui.js';
import { openExPicker, openExCfg, exVisual } from '../exsheets.js';
import { cardioOn } from './cardio.js';
import './plangen.js';
import { bodyMap, toVals, planCoverage, weekCoverage, coveredCount, muscleBars, MKEYS, MUSCLES, musclesFor } from '../muscles.js';

let off = 0;
export const title = () => 'Plan';

export function view() {
  const mon = addDays(monday(new Date()), off * 7), today = dk();
  const days = WD.map((w, i) => {
    const d = addDays(mon, i), k = dk(d), p = planFor(k), did = workoutsOn(k).length > 0, ov = S.overrides[k] !== undefined, sk = isSick(k) && !did;
    return `<button class="day ${p || sk ? 'has' : ''} ${sk ? 'sick' : ''} ${k === today ? 'today' : ''} ${k < today && !did ? 'past' : ''}" style="--pc:${sk ? SICK_COLOR : safeColor(p?.color)}" data-act="dayPick" data-k="${k}">
      <span class="dn">${w}</span><span class="dd">${d.getDate()}</span><span class="dp">${sk ? 'Krank' : p ? esc(p.name) : 'Ruhe'}</span>
      ${did ? `<span class="ok">${icon('check')}</span>` : ''}${cardioOn(k).length ? '<span class="cd" title="Cardio"></span>' : ''}${ov ? '<span class="ov"></span>' : ''}</button>`;
  }).join('');
  const end = addDays(mon, 6);
  const planned = WD.filter((_, i) => { const k = dk(addDays(mon, i)); return planFor(k) && !(isSick(k) && !workoutsOn(k).length); }).length;
  const sickN = WD.filter((_, i) => { const k = dk(addDays(mon, i)); return isSick(k) && !workoutsOn(k).length; }).length;
  const doneN = WD.filter((_, i) => workoutsOn(dk(addDays(mon, i))).length).length;
  return `<div class="wk-nav"><button class="ic" data-act="wk" data-v="-1" aria-label="Vorige Woche">${icon('chevL')}</button>
      <div><b>KW ${isoWeek(mon)}${off === 0 ? ' · diese Woche' : ''}</b><span>${mon.getDate()}.${mon.getMonth() + 1}. – ${end.getDate()}.${end.getMonth() + 1}.${end.getFullYear()}</span></div>
      <button class="ic" data-act="wk" data-v="1" aria-label="Nächste Woche">${icon('chevR')}</button></div>
    <div class="wk">${days}</div>
    <div class="row between mt mute small" style="padding:0 4px"><span>${planned ? `${doneN} von ${planned} geplanten Trainings erledigt` : `${doneN} ${doneN === 1 ? 'Training' : 'Trainings'} in dieser Woche`}${sickN ? ` · ${sickN} ${sickN === 1 ? 'Krankheitstag' : 'Krankheitstage'}` : ''}</span>${off ? '<button class="pill" style="border:0" data-act="wk" data-v="0">Zu heute</button>' : ''}</div>
    <div class="mute tiny" style="padding:6px 4px 0">Tippe auf einen Tag, um ein Training einzuplanen. Grauer Punkt unten = einmalige Änderung, pinker Punkt = Cardio erledigt.</div>

    <div class="sec">Trainingspläne <button data-act="planNew">${'+ Neuer Plan'}</button></div>
    <button class="btn ghost" data-act="pgOpen">${icon('target')} Trainingsplan erstellen lassen</button>
    ${S.plans.map(p => `<div class="card plan" style="--pc:${safeColor(p.color)}"><div class="pbar"></div><div class="grow">
        <div class="row between"><div><b style="font-size:17px">${esc(p.name)}</b><div class="mute small">${p.ex.length} Übungen · ${WD.filter((_, i) => S.week[i] === p.id).join(', ') || 'keinem Wochentag zugeordnet'}</div></div>
        <button class="ic" data-act="planEdit" data-id="${p.id}" aria-label="Bearbeiten">${icon('edit')}</button></div>
        <div class="exchips">${p.ex.map(id => `<span>${esc(exName(id))}</span>`).join('')}</div>
        ${p.ex.length ? (c => `<button class="pcov" data-act="planCov" data-id="${p.id}">${bodyMap(toVals(c, 6), { h: 64, labels: false })}<div class="t"><b>${coveredCount(c)} von ${MKEYS.length} Muskelgruppen</b><span>Abdeckung ansehen</span></div>${icon('chevR')}</button>`)(planCoverage(p)) : ''}</div></div>`).join('') || '<div class="card empty">Noch keine Pläne</div>'}

    ${weekCard()}
    <div class="sec">Übungen <button data-act="exAddList">+ Neue Übung</button></div>
    <input class="field mb" data-in="planExQ" placeholder="Übung suchen…" autocomplete="off" value="${esc(exQ)}">
    <div id="planExList">${exListHtml()}</div>`;
}
let exQ = '';
const WEEK_TARGET = [10, 20];
function weekCard() {
  const c = weekCoverage(), n = Object.keys(c).length;
  if (!n) return '';
  const ok = MKEYS.filter(k => c[k] >= WEEK_TARGET[0]).length;
  return `<div class="sec">Muskelabdeckung pro Woche</div><div class="card">
    <div class="mapbox">${bodyMap(toVals(c, 14), { h: 200 })}</div>
    <div class="row between mb"><b>${coveredCount(c)} von ${MKEYS.length} Muskelgruppen trainiert</b><span class="mute small">${ok} im Richtwert</span></div>
    ${muscleBars(c, { ref: 20, unit: 'Sätze pro Woche (laut Wochenplan)', target: WEEK_TARGET })}
    <div class="mute tiny mt">Richtwert für Muskelaufbau: etwa 10–20 Sätze pro Muskelgruppe und Woche. Gezählt werden die Arbeitssätze der Pläne, die deinen Wochentagen zugeordnet sind.</div>
    ${gapHints(c)}</div>`;
}
/** Vorschläge für Muskelgruppen mit zu wenig Sätzen */
function gapHints(c) {
  const used = new Set(S.plans.flatMap(p => p.ex));
  const gaps = MKEYS.filter(k => (c[k] || 0) < 6).sort((a, b) => (c[a] || 0) - (c[b] || 0)).slice(0, 4);
  if (!gaps.length) return '';
  const rows = gaps.map(k => {
    const ex = S.exercises.filter(e => !e.hidden && !used.has(e.id) && musclesFor(e)[k] === 1).sort((a, b) => Object.keys(musclesFor(a)).length - Object.keys(musclesFor(b)).length).slice(0, 3);
    if (!ex.length) return '';
    return `<div class="gap"><div class="small"><b>${MUSCLES[k]}</b> <span class="mute">· ${fk(c[k] || 0, 1)} Sätze/Woche</span></div>
      <div class="chips" style="margin-top:6px">${ex.map(e => `<button class="chip" data-act="gapAdd" data-id="${e.id}">${icon('plus')} ${esc(e.name)}</button>`).join('')}</div></div>`;
  }).join('');
  return rows ? `<div class="mute small" style="margin:16px 0 4px;font-weight:700">Lücken schließen</div><div class="mute tiny" style="margin-bottom:6px">Tippe auf eine Übung, um sie einem Plan hinzuzufügen.</div>${rows}` : '';
}
let gapEx = null;
A.gapAdd = d => {
  gapEx = d.id;
  openSheet(() => `${sheetHead('Zu welchem Plan?')}
    <div class="mute small mb">${esc(exName(gapEx))} hinzufügen zu:</div>
    <div class="card list" style="padding:4px 14px">${S.plans.map(p => `<button class="li" data-act="gapPick" data-id="${p.id}"><span class="dot" style="--pc:${safeColor(p.color)}"></span><div class="t"><b>${esc(p.name)}</b><span>${p.ex.length} Übungen · ${WD.filter((_, i) => S.week[i] === p.id).join(', ') || 'keinem Tag zugeordnet'}</span></div>${icon('plus')}</button>`).join('')}</div>`);
};
A.gapPick = d => { const p = planById(d.id); if (p && !p.ex.includes(gapEx)) p.ex.push(gapEx); save(); closeSheet(); render(); toast(`${exName(gapEx)} zu ${p.name} hinzugefügt`); };
function planCovHtml(p) {
  const c = planCoverage(p);
  return `<div class="mapbox">${bodyMap(toVals(c, 6), { h: 190 })}</div>
    <div class="row between mb"><b>${coveredCount(c)} von ${MKEYS.length} Muskelgruppen</b><span class="mute small">pro Einheit</span></div>
    ${muscleBars(c, { ref: 8, unit: 'Sätze pro Training' })}`;
}
A.planCov = d => openSheet(() => { const p = planById(d.id); return p ? `${sheetHead('Abdeckung: ' + esc(p.name))}${planCovHtml(p)}` : ''; });
function exListHtml() {
  const q = exQ.trim().toLowerCase();
  const h = GROUPS.map(g => {
      const list = S.exercises.filter(e => !e.hidden && e.group === g && (!q || exMatches(e.name, q) || g.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      if (!list.length) return '';
      return `<div class="mute small" style="font-weight:700;margin:12px 4px 6px">${g} · ${list.length}</div><div class="card list" style="padding:2px 14px">${list.map(e =>
        `<button class="li" data-act="exCfgList" data-id="${e.id}">${exVisual(e, 46)}<div class="t"><b>${esc(e.name)}</b><span>${e.uni ? '<b class="unitag">L/R</b> ' : ''}${e.cfg.sets} × ${e.cfg.repMin}–${e.cfg.repMax} ${/plank|seitstütz/i.test(e.name) ? 'Sek.' : 'Wdh'}${e.cfg.warm ? ' · ' + e.cfg.warm + ' Aufwärmsätze' : ''}${e.cfg.kg ? ' · Start ' + fk(e.cfg.kg) + ' kg' : e.cfg.kg === 0 ? ' · Körpergewicht' : ''}</span></div>${icon('gear')}</button>`).join('')}</div>`;
    }).join('');
  return h || '<div class="card empty ill-search">Keine Übung gefunden</div>';
}
A.planExQ = v => { exQ = v; const l = document.getElementById('planExList'); if (l) l.innerHTML = exListHtml(); };
A.wk = d => { off = +d.v === 0 ? 0 : off + +d.v; render(); };
A.exCfgList = d => openExCfg(d.id);
A.exAddList = () => openExPicker(id => openExCfg(id), 'Übung suchen oder anlegen');

// ---------- Tag zuordnen ----------
let dayKey = null, scope = 'week';
A.dayPick = d => {
  dayKey = d.k; scope = 'week';
  openSheet(() => {
    const date = fromKey(dayKey), wd = wdIdx(date), cur = planFor(dayKey), ov = S.overrides[dayKey] !== undefined;
    const opt = (id, name, color, on) => `<button class="li" data-act="dayAssign" data-id="${id}"><span class="dot" style="--pc:${color}"></span><div class="t"><b>${esc(name)}</b></div>${on ? `<span class="v" style="color:var(--acc)">${icon('check')}</span>` : ''}</button>`;
    return `${sheetHead(longDate(date))}
      <div class="seg"><button class="${scope === 'week' ? 'on' : ''}" data-act="dayScope" data-v="week">Jeden ${WDL[wd]}</button><button class="${scope === 'once' ? 'on' : ''}" data-act="dayScope" data-v="once">Nur an diesem Tag</button></div>
      <div class="card list" style="padding:2px 14px">${S.plans.map(p => opt(p.id, p.name, safeColor(p.color), cur?.id === p.id)).join('')}${opt('rest', 'Ruhetag', '#5d6575', !cur)}</div>
      ${ov ? '<button class="btn ghost" data-act="dayReset">Einmalige Änderung entfernen</button>' : ''}
      ${dayKey <= dk() && (isSick(dayKey) || !workoutsOn(dayKey).length) ? `<button class="btn ${isSick(dayKey) ? '' : 'ghost'} sickbtn" data-act="daySick">${icon('thermo')} ${isSick(dayKey) ? 'Krankheitstag entfernen' : 'Als Krankheitstag eintragen'}</button>
      <div class="mute tiny" style="padding:0 4px">Krankheitstage ersetzen das geplante Training und unterbrechen deine Trainingsserie nicht.</div>` : ''}`;
  });
};
A.dayScope = d => { scope = d.v; refreshSheet(); };
A.dayAssign = d => {
  const wd = wdIdx(fromKey(dayKey));
  if (scope === 'week') { if (d.id === 'rest') delete S.week[wd]; else S.week[wd] = d.id; delete S.overrides[dayKey]; }
  else S.overrides[dayKey] = d.id;
  save(); closeSheet(); render();
};
A.daySick = () => { const on = !isSick(dayKey); setSick(dayKey, on); closeSheet(); render(); toast(on ? 'Als Krankheitstag eingetragen' : 'Krankheitstag entfernt'); };
A.dayReset = () => { delete S.overrides[dayKey]; save(); closeSheet(); render(); };

// ---------- Plan bearbeiten ----------
let editId = null;
A.planNew = () => { const p = { id: uid(), name: 'Neuer Plan', color: COLORS[S.plans.length % COLORS.length], ex: [], ss: {} }; S.plans.push(p); save(); A.planEdit({ id: p.id }); };
A.planEdit = d => {
  editId = d.id;
  openSheet(() => {
    const p = planById(editId); if (!p) return '';
    return `${sheetHead('Plan bearbeiten')}
      <input class="field mb" data-in="planName" value="${esc(p.name)}" placeholder="Name des Plans" autocomplete="off">
      <div class="swatches mb">${COLORS.map(c => `<button class="sw ${p.color === c ? 'on' : ''}" style="--c:${c}" data-act="planColor" data-c="${c}" aria-label="Farbe"></button>`).join('')}</div>
      <div class="card list" style="padding:2px 10px 2px 14px">${p.ex.map((id, i) => `<div class="li"><div class="t"><b>${esc(exName(id))}</b><span>${exById(id) ? exById(id).cfg.sets + ' × ' + exById(id).cfg.repMin + '–' + exById(id).cfg.repMax : ''}</span>${i < p.ex.length - 1 ? `<button class="plainlink" style="padding:4px 0 0;text-align:left" data-act="planSs" data-id="${esc(id)}">${p.ss?.[id] ? '✓ Supersatz mit der nächsten' : '+ Supersatz mit der nächsten'}</button>` : ''}</div>
        <button class="ic plain" data-act="planMove" data-i="${i}" data-v="-1" aria-label="Nach oben">${icon('up')}</button>
        <button class="ic plain" data-act="planMove" data-i="${i}" data-v="1" aria-label="Nach unten">${icon('down')}</button>
        <button class="ic plain" data-act="planRm" data-i="${i}" aria-label="Entfernen">${icon('x')}</button></div>`).join('') || '<div class="empty small ill-plan">Noch keine Übungen</div>'}</div>
      <button class="btn" data-act="planAddEx">${icon('plus')} Übung hinzufügen</button>
      ${p.ex.length ? `<div class="card mt"><h3>Abgedeckte Muskeln</h3>${planCovHtml(p)}</div>` : ''}
      <button class="btn danger" data-act="planDel">${icon('trash')} Plan löschen</button>`;
  }, { onClose: () => render() });
};
A.planName = v => { const p = planById(editId); if (p && v.trim()) { p.name = v.trim(); save(); } };
A.planColor = d => { if (!COLORS.includes(d.c)) return; planById(editId).color = d.c; save(); refreshSheet(); };
A.planMove = d => { const ex = planById(editId).ex, i = +d.i, j = i + +d.v; if (j < 0 || j >= ex.length) return; [ex[i], ex[j]] = [ex[j], ex[i]]; save(); refreshSheet(); };
A.planSs = d => { const p = planById(editId); p.ss = p.ss || {}; if (p.ss[d.id]) delete p.ss[d.id]; else p.ss[d.id] = true; save(); refreshSheet(); };
A.planRm = d => { planById(editId).ex.splice(+d.i, 1); save(); refreshSheet(); };
A.planAddEx = () => openExPicker(id => { const p = planById(editId); if (!p.ex.includes(id)) p.ex.push(id); save(); refreshSheet(); });
A.planDel = async () => {
  const p = planById(editId);
  if (await ask(`Plan „${p.name}“ löschen? Gespeicherte Trainings bleiben erhalten.`, 'Löschen', true)) {
    S.plans = S.plans.filter(x => x.id !== p.id);
    Object.keys(S.week).forEach(k => { if (S.week[k] === p.id) delete S.week[k]; });
    Object.keys(S.overrides).forEach(k => { if (S.overrides[k] === p.id) delete S.overrides[k]; });
    save(); closeSheet(); toast('Plan gelöscht');
  }
};
