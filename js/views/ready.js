// Tagesform: Schlaf und Muskelkater eintragen – das Training des Tages wird daran angepasst
import { esc, dk, icon, fk } from '../util.js';
import { S, save, GROUPS } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, toast } from '../ui.js';

export const readyOn = (key = dk()) => S.ready[key] || null;
/** Anpassung für eine Muskelgruppe: { f: Gewichtsfaktor, less: Sätze weniger } */
export function readyAdj(group, r = readyOn()) {
  if (!r) return { f: 1, less: 0 };
  const sore = (r.sore || []).includes(group), short = r.sleep > 0 && r.sleep < 6;
  return { f: sore && short ? .9 : sore || short ? .95 : 1, less: sore ? 1 : 0 };
}
export const readyText = (r = readyOn()) => !r ? '' : [r.sleep ? `${fk(r.sleep, 1)} h Schlaf` : '', r.sore?.length ? 'Muskelkater: ' + r.sore.join(', ') : ''].filter(Boolean).join(' · ') || 'alles gut';
let ed = null;
A.readyOpen = () => {
  const r = readyOn(); ed = { sleep: r?.sleep || 0, sore: [...(r?.sore || [])] };
  openSheet(() => `${sheetHead('Wie fit bist du heute?')}
    <div class="sec" style="margin-top:4px">Schlaf letzte Nacht</div>
    <div class="chips">${[[5, 'unter 6 h'], [6.5, '6–7 h'], [7.5, '7–8 h'], [8.5, 'über 8 h']].map(([v, l]) => `<button class="chip ${ed.sleep && sleepBin(ed.sleep) === v ? 'on' : ''}" data-act="readySleep" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="sec">Muskelkater</div>
    <div class="chips">${GROUPS.filter(g => g !== 'Sonstige').map(g => `<button class="chip ${ed.sore.includes(g) ? 'on' : ''}" aria-pressed="${ed.sore.includes(g)}" data-act="readySore" data-v="${esc(g)}">${g}</button>`).join('')}</div>
    <div class="mute tiny" style="padding:12px 4px">Muskelkater: ein Satz weniger und ca. 5 % leichter bei Übungen dieser Gruppe. Unter 6 Stunden Schlaf: ca. 5 % leichter bei allen Übungen. Das gilt für Trainings, die du danach startest – nur heute.</div>
    <button class="btn primary" data-act="readySave">${icon('check')} Übernehmen</button>
    ${readyOn() ? '<button class="btn ghost" data-act="readyClear">Eintrag entfernen</button>' : ''}`);
};
const sleepBin = h => h < 6 ? 5 : h < 7 ? 6.5 : h <= 8 ? 7.5 : 8.5;
A.readySleep = d => { ed.sleep = ed.sleep && sleepBin(ed.sleep) === +d.v ? 0 : +d.v; refreshSheet(); };
A.readySore = d => { ed.sore = ed.sore.includes(d.v) ? ed.sore.filter(x => x !== d.v) : [...ed.sore, d.v]; refreshSheet(); };
A.readySave = () => { S.ready[dk()] = { ...(ed.sleep ? { sleep: ed.sleep } : {}), sore: ed.sore }; save(); closeSheet(); render(); toast('Tagesform eingetragen'); };
A.readyClear = () => { delete S.ready[dk()]; save(); closeSheet(); render(); };
