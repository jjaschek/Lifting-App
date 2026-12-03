// Tab „Mehr“: Körpergewicht, Ziele, Einstellungen, Datensicherung
import { fk, dk, icon, mmss, fromKey } from '../util.js';
import { S, save, replaceAll, MODES, modeOn, setModeFrom } from '../store.js';
import { A, render, numpad, ask, toast } from '../ui.js';
import { getKey, setKey } from '../websearch.js';
import { openKeySetup } from './food.js';

export const VERSION = '2.5';
export const title = () => 'Mehr';

/** Körpergewicht über den eigenen Zahlenblock eintragen (vorbelegt mit dem letzten Wert) */
export function openBw() {
  const last = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  numpad({
    title: 'Körpergewicht heute', value: last ? last.kg : '', unit: 'kg', steps: [-0.5, -0.1, 0.1, 0.5],
    onOk: v => {
      if (!(v > 20 && v < 400)) { toast('Bitte ein gültiges Gewicht eingeben'); return; }
      const d = dk(); S.bw = S.bw.filter(b => b.d !== d); S.bw.push({ d, kg: v }); save(); render(); toast('Gewicht gespeichert');
    },
  });
}

let editMode = null;
const GOALS = [['kcal', 'Kalorien', 'kcal', 50], ['p', 'Protein', 'g', 5], ['c', 'Kohlenhydrate', 'g', 5], ['f', 'Fett', 'g', 5], ['fib', 'Ballaststoffe', 'g', 1]];

export function view() {
  const last = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  const active = modeOn(dk()); if (!editMode) editMode = active;
  const g = S.goalModes[editMode], kFromMacros = g.p * 4 + g.c * 4 + g.f * 9, M = MODES[editMode];
  return `<div class="card"><div class="row between"><div><h3 style="margin:0">Körpergewicht</h3>
      <div style="font-size:26px;font-weight:800;margin-top:4px">${last ? fk(last.kg, 1) + ' kg' : '–'}</div>
      <div class="mute small">${last ? (last.d === dk() ? 'heute eingetragen' : 'zuletzt am ' + fromKey(last.d).toLocaleDateString('de-DE')) : 'noch kein Eintrag'}</div></div>
      <button class="btn primary sm" style="width:auto" data-act="bwOpen">${icon('plus')} Eintragen</button></div></div>

    <div class="sec">Ernährungsziele je Modus</div>
    <div class="seg">${Object.entries(MODES).map(([k, m]) => `<button class="${editMode === k ? 'on' : ''}" data-act="goalMode" data-v="${k}">${m.label}${active === k ? ' ●' : ''}</button>`).join('')}</div>
    <div class="card" style="padding:12px 16px 2px;border-color:color-mix(in srgb,${M.color} 40%,transparent)">
      <div class="row between"><div><b style="color:${M.color};font-size:17px">${M.label}</b><div class="mute small">${M.desc}</div></div>
      ${active === editMode ? '<span class="pill" style="background:color-mix(in srgb,' + M.color + ' 18%,transparent);color:' + M.color + '">aktiv</span>' : '<button class="btn sm" style="width:auto" data-act="goalActivate">Ab heute aktiv</button>'}</div>
      ${GOALS.map(([k, l, u]) => `<div class="cfgrow"><span>${l}</span><button class="valbtn" data-act="goalPad" data-k="${k}">${fk(g[k], 0)} ${u}</button></div>`).join('')}</div>
    <div class="mute tiny" style="padding:0 4px">Aus deinen Makros ergeben sich ${fk(kFromMacros, 0)} kcal${Math.abs(kFromMacros - g.kcal) > 100 ? ' – das weicht von deinem Kalorienziel ab.' : '.'}</div>

    <div class="sec">Internetsuche für Lebensmittel</div>
    <div class="card"><div class="row between"><div><b>Tavily</b><div class="mute small">${getKey() ? 'Eingerichtet · Schlüssel nur auf diesem Gerät' : 'Nicht eingerichtet'}</div></div>
      <button class="btn sm" style="width:auto" data-act="keyOpen">${getKey() ? 'Ändern' : 'Einrichten'}</button></div>
      ${getKey() ? '<button class="btn danger sm mt" data-act="keyDel">Schlüssel entfernen</button>' : ''}
      <div class="mute tiny mt">Sucht Nährwerte im Internet, wenn ein Produkt nicht in der Datenbank ist. Kostenlos bis 1.000 Suchen im Monat.</div></div>

    <div class="sec">Standard-Pause</div>
    <div class="chips">${[60, 90, 120, 150, 180, 240].map(s => `<button class="chip ${S.settings.rest === s ? 'on' : ''}" data-act="restDef" data-v="${s}">${mmss(s)} min</button>`).join('')}</div>
    <div class="mute tiny" style="padding:6px 4px 0">Pro Übung lässt sich die Pause im Plan-Tab einzeln festlegen.</div>

    <div class="sec">Datensicherung</div>
    <div class="card"><div class="mute small mb">Alle Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig, z. B. in iCloud Drive.</div>
      <button class="btn" data-act="export">Backup exportieren</button>
      <label class="btn" style="margin:0">Backup importieren<input type="file" id="importIn" accept="application/json,.json" hidden></label></div>

    <div class="mute tiny" style="text-align:center;padding:14px">Lift ${VERSION} · Nährwerte: Open Food Facts (ODbL) · Barcode: ZXing (Apache 2.0)</div>`;
}
A.bwOpen = () => openBw();
A.keyOpen = () => openKeySetup();
A.keyDel = async () => { if (await ask('Schlüssel für die Internetsuche entfernen?', 'Entfernen', true)) { setKey(''); render(); } };
A.goalPad = d => {
  const [k, l, u, st] = GOALS.find(x => x[0] === d.k);
  numpad({ title: `${MODES[editMode].label} · ${l}`, value: S.goalModes[editMode][k], unit: u, dec: false, steps: [-st, st], onOk: v => { if (v > 0) { S.goalModes[editMode][k] = v; save(); render(); } } });
};
A.goalMode = d => { editMode = d.v; render(); };
A.goalActivate = () => { setModeFrom(dk(), editMode); render(); toast(MODES[editMode].label + ' ist ab heute aktiv'); };
A.restDef = d => { S.settings.rest = +d.v; save(); render(); };
A.export = async () => {
  const name = 'lift-backup-' + dk() + '.json';
  const file = new File([JSON.stringify(S)], name, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Lift Backup' }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
};
export async function importFile(f) {
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data.exercises) || !Array.isArray(data.workouts)) throw new Error('format');
    if (await ask(`Aktuelle Daten durch das Backup ersetzen? (${data.workouts.length} Trainings)`, 'Ersetzen', true)) { replaceAll(data); render(); toast('Backup importiert'); }
  } catch (e) { toast('Datei ist kein gültiges Lift-Backup'); }
}
