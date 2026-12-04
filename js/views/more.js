// Tab „Mehr“: Körpergewicht, Ziele, Einstellungen, Datensicherung
import { fk, dk, icon, mmss, fromKey } from '../util.js';
import { S, save, replaceAll, MODES, modeOn, setModeFrom } from '../store.js';
import { A, render, numpad, ask, toast } from '../ui.js';
import { getKey, setKey } from '../websearch.js';
import { openKeySetup } from './food.js';
import { stepKey } from '../insights.js';
import { applyTheme } from '../theme.js';
import { PUSH_URL, pushSupported, isStandalone, pushId, pushHour, enablePush, disablePush, setPushHour, testPush } from '../push.js';

export const VERSION = '2.27';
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
  const b = S.body;
  return `<div class="sec" style="margin-top:4px">Körperdaten</div>
    <div class="card" style="padding:2px 16px">
      <div class="cfgrow"><span>Körpergewicht<small>${last ? (last.d === dk() ? 'heute eingetragen' : 'zuletzt am ' + fromKey(last.d).toLocaleDateString('de-DE')) : 'noch kein Eintrag'}</small></span><button class="valbtn" data-act="bwOpen">${last ? fk(last.kg, 1) + ' kg' : '–'}</button></div>
      <div class="cfgrow"><span>Körpergröße</span><button class="valbtn" data-act="bodyPad" data-k="height">${b.height ? fk(b.height, 0) + ' cm' : '–'}</button></div>
      <div class="cfgrow"><span>Alter</span><button class="valbtn" data-act="bodyPad" data-k="age">${b.age ? fk(b.age, 0) + ' Jahre' : '–'}</button></div>
      <div class="cfgrow"><span>Geschlecht</span><div class="chips">${[['m', 'männlich'], ['w', 'weiblich']].map(([k, l]) => `<button class="chip ${b.sex === k ? 'on' : ''}" data-act="bodySex" data-v="${k}">${l}</button>`).join('')}</div></div>
    </div>
    <div class="mute tiny" style="padding:0 4px">Für die Schätzung des Kalorienverbrauchs. Größe, Alter und Geschlecht bestimmen den Grundumsatz, der vom Cardio-Verbrauch abgezogen wird.</div>

    <div class="sec">Schritte</div>
    <div class="card" style="padding:2px 16px">
      <div class="cfgrow"><span>Tagesziel</span><button class="valbtn" data-act="stepGoal">${fk(S.settings.stepGoal || 10000, 0)}</button></div>
      <div class="cfgrow"><span>Automatisch per Kurzbefehl<small>${stepKey() ? 'eingerichtet' : 'aus'}</small></span><button class="valbtn" data-act="stepSetup">${stepKey() ? 'Ändern' : 'Einrichten'}</button></div>
    </div>

    <div class="sec">Darstellung</div>
    <div class="seg">${[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Wie iPhone']].map(([k, l]) => `<button class="${(S.settings.theme || 'dark') === k ? 'on' : ''}" data-act="themeSet" data-v="${k}">${l}</button>`).join('')}</div>

    <div class="sec">Ernährungsziele je Modus</div>
    <div class="seg">${Object.entries(MODES).map(([k, m]) => `<button class="${editMode === k ? 'on' : ''}" data-act="goalMode" data-v="${k}">${m.label}${active === k ? ' ●' : ''}</button>`).join('')}</div>
    <div class="card" style="padding:12px 16px 2px;border-color:color-mix(in srgb,${M.color} 40%,transparent)">
      <div class="row between"><div><b style="color:${M.color};font-size:17px">${M.label}</b><div class="mute small">${M.desc}</div></div>
      ${active === editMode ? '<span class="pill" style="background:color-mix(in srgb,' + M.color + ' 18%,transparent);color:' + M.color + '">aktiv</span>' : '<button class="btn sm" style="width:auto" data-act="goalActivate">Ab heute aktiv</button>'}</div>
      ${GOALS.map(([k, l, u]) => `<div class="cfgrow"><span>${l}</span><button class="valbtn" data-act="goalPad" data-k="${k}">${fk(g[k], 0)} ${u}</button></div>`).join('')}</div>
    <div class="mute tiny" style="padding:0 4px">Aus deinen Makros ergeben sich ${fk(kFromMacros, 0)} kcal${Math.abs(kFromMacros - g.kcal) > 100 ? ' – das weicht von deinem Kalorienziel ab.' : '.'}</div>

    ${PUSH_URL ? pushCard() : ''}
    <div class="sec">Internetsuche für Lebensmittel</div>
    <div class="card"><div class="row between"><div><b>Tavily</b><div class="mute small">${getKey() ? 'Eingerichtet · Schlüssel nur auf diesem Gerät' : 'Nicht eingerichtet'}</div></div>
      <button class="btn sm" style="width:auto" data-act="keyOpen">${getKey() ? 'Ändern' : 'Einrichten'}</button></div>
      ${getKey() ? '<button class="btn danger sm mt" data-act="keyDel">Schlüssel entfernen</button>' : ''}
      <div class="mute tiny mt">Sucht Nährwerte im Internet, wenn ein Produkt nicht in der Datenbank ist. Kostenlos bis 1.000 Suchen im Monat.</div></div>

    <div class="sec">Standard-Pause</div>
    <div class="chips">${[60, 90, 120, 150, 180, 240].map(s => `<button class="chip ${S.settings.rest === s ? 'on' : ''}" data-act="restDef" data-v="${s}">${mmss(s)} min</button>`).join('')}</div>
    <div class="mute tiny" style="padding:6px 4px 0">Pro Übung lässt sich die Pause im Plan-Tab einzeln festlegen.</div>

    <div class="sec">Datensicherung</div>
    <div class="card"><div class="mute small mb">Alle Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig, z. B. in iCloud Drive: Backup exportieren → „In Dateien sichern“ → iCloud Drive.
      <br><b style="color:var(--text)">Letztes Backup: ${S.settings.lastBackup ? new Date(S.settings.lastBackup).toLocaleDateString('de-DE') : 'noch nie'}</b>${S.settings.lastBackup ? '' : ''}. Lift erinnert dich im Training-Tab, wenn es älter als 7 Tage ist.</div>
      <button class="btn" data-act="export">Backup exportieren</button>
      <label class="btn" style="margin:0">Backup importieren<input type="file" id="importIn" accept="application/json,.json" hidden></label></div>

    <div class="mute tiny" style="text-align:center;padding:14px">Lift ${VERSION} · Nährwerte: Open Food Facts (ODbL) · Barcode: ZXing (Apache 2.0)</div>`;
}
function pushCard() {
  const on = !!pushId(), h = pushHour();
  let inner;
  if (on) inner = `<div class="row between"><div><b>Aktiv</b><div class="mute small">Täglich um ${h}:00 Uhr, wenn ein Supplement noch nicht abgehakt ist</div></div></div>
      <div class="chips mt">${[18, 19, 20, 21, 22].map(x => `<button class="chip ${x === h ? 'on' : ''}" data-act="pushHour" data-v="${x}">${x}:00</button>`).join('')}</div>
      <div class="grid2 mt"><button class="btn sm" data-act="pushTest">Test senden</button><button class="btn sm danger" data-act="pushOff">Ausschalten</button></div>`;
  else if (!isStandalone()) inner = `<div class="mute small">Öffne Lift über das Icon auf dem Home-Bildschirm (nicht in Safari), um Erinnerungen einzuschalten. Benötigt iOS 16.4 oder neuer.</div>`;
  else if (!pushSupported()) inner = `<div class="mute small">Dieses Gerät unterstützt keine Benachrichtigungen für Web-Apps (iOS 16.4 oder neuer nötig).</div>`;
  else inner = `<div class="mute small mb">Erinnert dich um ${h}:00 Uhr auf dem Sperrbildschirm, wenn du ein Supplement noch nicht abgehakt hast.</div><button class="btn primary sm" data-act="pushOn">Erinnerung einschalten</button>`;
  return `<div class="sec">Supplement-Erinnerung</div><div class="card">${inner}</div>`;
}
A.pushOn = async () => {
  try { await enablePush(); render(); toast('Erinnerung eingeschaltet'); }
  catch (e) { toast(e.code === 'denied' ? 'Mitteilungen wurden nicht erlaubt – in den iPhone-Einstellungen unter Mitteilungen → Lift änderbar' : 'Einschalten hat nicht geklappt. Bitte erneut versuchen.'); }
};
A.pushOff = async () => { if (await ask('Supplement-Erinnerung ausschalten?', 'Ausschalten', true)) { await disablePush(); render(); toast('Erinnerung ausgeschaltet'); } };
A.pushHour = async d => { try { await setPushHour(+d.v); render(); toast('Erinnerung um ' + d.v + ':00 Uhr'); } catch (e) { toast('Speichern hat nicht geklappt'); } };
A.pushTest = async () => { try { const r = await testPush(); toast(r.pushStatus >= 200 && r.pushStatus < 300 ? 'Test gesendet – gleich sollte sie erscheinen' : 'Push-Dienst meldet Fehler ' + r.pushStatus); } catch (e) { toast('Test fehlgeschlagen'); } };
A.bwOpen = () => openBw();
A.bodyPad = d => {
  const cfg = { height: ['Körpergröße', 'cm', [-1, 1], 100, 250], age: ['Alter', 'Jahre', [-1, 1], 10, 110] }[d.k];
  numpad({ title: cfg[0], value: S.body[d.k], unit: cfg[1], dec: false, steps: cfg[2], onOk: v => {
    if (v == null) return;
    if (v < cfg[3] || v > cfg[4]) { toast(`Bitte einen Wert zwischen ${cfg[3]} und ${cfg[4]} eingeben`); return; }
    S.body[d.k] = v; save(); render();
  } });
};
A.bodySex = d => { S.body.sex = S.body.sex === d.v ? null : d.v; save(); render(); };
A.keyOpen = () => openKeySetup();
A.keyDel = async () => { if (await ask('Schlüssel für die Internetsuche entfernen?', 'Entfernen', true)) { setKey(''); render(); } };
A.goalPad = d => {
  const [k, l, u, st] = GOALS.find(x => x[0] === d.k);
  numpad({ title: `${MODES[editMode].label} · ${l}`, value: S.goalModes[editMode][k], unit: u, dec: false, steps: [-st, st], onOk: v => { if (v > 0) { S.goalModes[editMode][k] = v; save(); render(); } } });
};
A.goalMode = d => { editMode = d.v; render(); };
A.goalActivate = () => { setModeFrom(dk(), editMode); render(); toast(MODES[editMode].label + ' ist ab heute aktiv'); };
A.themeSet = d => { S.settings.theme = d.v; save(); applyTheme(); render(); };
A.restDef = d => { S.settings.rest = +d.v; save(); render(); };
A.export = async () => {
  const name = 'lift-backup-' + dk() + '.json';
  const file = new File([JSON.stringify(S)], name, { type: 'application/json' });
  const done = () => { S.settings.lastBackup = Date.now(); save(); render(); toast('Backup erstellt'); };
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Lift Backup' }); done(); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  done();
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
