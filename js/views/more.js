// Tab „Mehr“: Körpergewicht, Ziele, Einstellungen, Datensicherung
import { fk, dk, icon, mmss, fromKey } from '../util.js';
import { S, save, replaceAll, restoreBackup, hasBackup, dropBackup, storageInfo, MODES, modeOn, setModeFrom, NK, MICRO, reverseInfo, revPhase, editReverse } from '../store.js';
import { A, render, numpad, ask, toast } from '../ui.js';
import { getKey, setKey } from '../websearch.js';
import { openKeySetup, foodsCard } from './food.js';
import { foodsInfo, foodsProgress, dropFoods } from '../foods.js';
import { stepKey } from '../insights.js';
import { applyTheme } from '../theme.js';
import { PUSH_URL, pushSupported, isStandalone, pushId, pushHour, enablePush, disablePush, setPushHour, testPush, restPushOn, setRestPush, pushFeatures, loadFeatures } from '../push.js';
import { friendsCard } from './friends.js';
import { linkPush } from '../social.js';
import { page, row, rows } from '../nav.js';
import { exportImages, importImages, restoreImageBackup, clearImageBackup } from '../media.js';

export const VERSION = '2.59';
const PAGES = { body: 'Körperdaten', goals: 'Ernährungsziele', steps: 'Schritte', rest: 'Satzpause', push: 'Erinnerungen', foods: 'Lebensmittel', theme: 'Darstellung', backup: 'Datensicherung', about: 'Über Lift' };
export const title = () => PAGES[page('more')] || 'Mehr';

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
const REV_LABEL = { kcal: 'Start-Kalorien', p: 'Protein (bleibt gleich)', c: 'Kohlenhydrate zum Start', f: 'Fett zum Start' };
const GOALS = [['kcal', 'Kalorien', 'kcal', 50], ['p', 'Protein', 'g', 5], ['c', 'Kohlenhydrate', 'g', 5], ['f', 'Fett', 'g', 5], ['fib', 'Ballaststoffe', 'g', 1]];

/** Startseite: gruppierte Menüzeilen mit dem aktuellen Wert, alles Weitere auf Unterseiten */
export function view() {
  const f = VIEWS[page('more')]; if (f) return f();
  const last = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  const mode = modeOn(dk()), rv = mode === 'reverse' ? reverseInfo(dk()) : null, st = S.settings, fi = foodsInfo();
  return `${friendsCard()}
    <div class="sec">Du</div>
    ${rows([
      row({ p: 'body', ic: 'scale', t: 'Körperdaten', v: last ? fk(last.kg, 1) + ' kg' : '' }),
      row({ p: 'goals', ic: 'target', t: 'Ernährungsziele', v: `${fk(rv ? rv.kcal : S.goalModes[mode].kcal, 0)} kcal` }),
      row({ p: 'steps', ic: 'steps', t: 'Schritte', v: fk(st.stepGoal || 10000, 0) })])}
    <div class="sec">App</div>
    ${rows([
      row({ p: 'rest', ic: 'dumbbell', t: 'Satzpause', v: mmss(st.rest) + ' min' }),
      PUSH_URL ? row({ p: 'push', ic: 'moon', t: 'Erinnerungen', v: pushId() ? 'an' : 'aus' }) : '',
      row({ p: 'foods', ic: 'food', t: 'Lebensmittel', v: fi ? fk(fi.n, 0) + ' Produkte' : 'nicht geladen' }),
      row({ p: 'theme', ic: 'sun', t: 'Darstellung', v: { light: 'Hell', auto: 'Wie iPhone' }[st.theme] || 'Dunkel' })])}
    <div class="sec">Daten</div>
    ${rows([
      row({ p: 'backup', ic: 'lock', t: 'Datensicherung', v: st.lastBackup ? new Date(st.lastBackup).toLocaleDateString('de-DE') : 'noch nie' }),
      row({ p: 'about', ic: 'star', t: 'Über Lift', v: VERSION })])}`;
}
const VIEWS = {
  body: () => {
    const last = S.bw.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
    const b = S.body;
    return `<div class="card" style="padding:2px 16px">
      <div class="cfgrow"><span>Körpergewicht<small>${last ? (last.d === dk() ? 'heute eingetragen' : 'zuletzt am ' + fromKey(last.d).toLocaleDateString('de-DE')) : 'noch kein Eintrag'}</small></span><button class="valbtn" data-act="bwOpen">${last ? fk(last.kg, 1) + ' kg' : '–'}</button></div>
      <div class="cfgrow"><span>Körpergröße</span><button class="valbtn" data-act="bodyPad" data-k="height">${b.height ? fk(b.height, 0) + ' cm' : '–'}</button></div>
      <div class="cfgrow"><span>Alter</span><button class="valbtn" data-act="bodyPad" data-k="age">${b.age ? fk(b.age, 0) + ' Jahre' : '–'}</button></div>
      <div class="cfgrow"><span>Geschlecht</span><div class="chips">${[['m', 'männlich'], ['w', 'weiblich']].map(([k, l]) => `<button class="chip ${b.sex === k ? 'on' : ''}" data-act="bodySex" data-v="${k}">${l}</button>`).join('')}</div></div>
    </div>
    <div class="mute tiny" style="padding:0 4px">Für die Schätzung des Kalorienverbrauchs. Größe, Alter und Geschlecht bestimmen den Grundumsatz, der vom Cardio-Verbrauch abgezogen wird.</div>`;
  },
  steps: () => `<div class="card" style="padding:2px 16px">
      <div class="cfgrow"><span>Tagesziel</span><button class="valbtn" data-act="stepGoal">${fk(S.settings.stepGoal || 10000, 0)}</button></div>
      <div class="cfgrow"><span>Automatisch per Kurzbefehl<small>${stepKey() ? 'eingerichtet' : 'aus'}</small></span><button class="valbtn" data-act="stepSetup">${stepKey() ? 'Ändern' : 'Einrichten'}</button></div>
    </div>`,
  theme: () => `<div class="seg">${[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Wie iPhone']].map(([k, l]) => `<button class="${(S.settings.theme || 'dark') === k ? 'on' : ''}" data-act="themeSet" data-v="${k}">${l}</button>`).join('')}</div>`,
  goals: () => {
    const active = modeOn(dk()); if (!editMode) editMode = active;
    const rv = editMode === 'reverse' ? reverseInfo(dk()) : null, rp = rv ? revPhase(rv.from) : null;   // laufende Reverse-Phase
    const g = rp ? rp.start : S.goalModes[editMode], kFromMacros = g.p * 4 + g.c * 4 + g.f * 9, M = MODES[editMode];
    return `<div class="seg">${Object.entries(MODES).map(([k, m]) => `<button class="${editMode === k ? 'on' : ''}" data-act="goalMode" data-v="${k}">${m.label}${active === k ? ' ●' : ''}</button>`).join('')}</div>
    <div class="card" style="padding:12px 16px 2px;border-color:color-mix(in srgb,${M.color} 40%,transparent)">
      <div class="row between"><div><b style="color:${M.ink};font-size:17px">${M.label}</b><div class="mute small">${M.desc}</div></div>
      ${active === editMode ? '<span class="pill" style="background:color-mix(in srgb,' + M.color + ' 18%,transparent);color:' + M.ink + '">aktiv</span>' : '<button class="btn sm" style="width:auto" data-act="goalActivate">Ab heute aktiv</button>'}</div>
      ${GOALS.map(([k, l, u]) => `<div class="cfgrow"><span>${editMode === 'reverse' ? REV_LABEL[k] || l : l}</span><button class="valbtn" data-act="goalPad" data-k="${k}">${fk(g[k], 0)} ${u}</button></div>`).join('')}
      ${editMode === 'reverse' ? `<div class="cfgrow"><span>Zielwert (Erhaltung)<small>${rp ? 'laufende Phase' : S.revCfg.target ? 'eigener Wert' : 'aus dem Kalorienziel von Maintain'}</small></span><button class="valbtn" data-act="revTarget">${fk(rp ? rp.target : S.revCfg.target || S.goalModes.maintain.kcal, 0)} kcal</button></div>
      <div class="cfgrow"><span>Steigerung<small>pro Woche, in kcal</small></span><div class="chips" style="flex-wrap:nowrap;flex:none">${[50, 100, 150].map(v => `<button class="chip ${(rp ? rp.step : S.revCfg.step) === v ? 'on' : ''}" data-act="revStep" data-v="${v}">+${v}</button>`).join('')}</div></div>` : ''}</div>
    ${editMode === 'reverse' ? `<div class="mute tiny" style="padding:0 4px 6px">Startwerte = dein Diät-Niveau (beim Wechsel im Ernährung-Tab werden die Ziele des bisherigen Modus übernommen). Jede Woche steigen die Kalorien um den gewählten Schritt, bis der Zielwert erreicht ist – Protein bleibt gleich, das Plus geht zu ≈ 70 % in Kohlenhydrate, 30 % in Fett. Üblich sind 50–150 kcal pro Woche über 4–10 Wochen. Steigt dein Gewicht schneller als ≈ 0,5 % pro Woche, setz eine Woche aus.</div>` : ''}
    <div class="mute tiny" style="padding:0 4px">Aus deinen Makros ergeben sich ${fk(kFromMacros, 0)} kcal${Math.abs(kFromMacros - g.kcal) > 100 ? ' – das weicht von deinem Kalorienziel ab.' : '.'}</div>`;
  },
  push: () => pushCard(),
  foods: () => `<div class="sec" style="margin-top:0">Produktdatenbank</div>
    ${foodsInfo() && foodsProgress() == null ? `<div class="card"><div class="row between"><div><b>${fk(foodsInfo().n, 0)} Produkte auf dem Gerät</b><div class="mute small">Stand ${foodsInfo().v.split('-').reverse().join('.')} · ${fk(foodsInfo().bytes / 1e6, 0)} MB · wird monatlich erneuert</div></div></div>
      <div class="grid2 mt"><button class="btn sm" data-act="foodsUpd">Jetzt aktualisieren</button><button class="btn sm danger" data-act="foodsDrop">Entfernen</button></div></div>` : foodsCard()}
    <div class="sec">Internetsuche für Lebensmittel</div>
    <div class="card"><div class="row between"><div><b>Tavily</b><div class="mute small">${getKey() ? 'Eingerichtet · Schlüssel nur auf diesem Gerät' : 'Nicht eingerichtet'}</div></div>
      <button class="btn sm" style="width:auto" data-act="keyOpen">${getKey() ? 'Ändern' : 'Einrichten'}</button></div>
      ${getKey() ? '<button class="btn danger sm mt" data-act="keyDel">Schlüssel entfernen</button>' : ''}
      <div class="mute tiny mt">Sucht Nährwerte im Internet, wenn ein Produkt nicht in der Datenbank ist. Kostenlos bis 1.000 Suchen im Monat.</div></div>`,
  rest: () => `<div class="chips">${[60, 90, 120, 150, 180, 240].map(s => `<button class="chip ${S.settings.rest === s ? 'on' : ''}" data-act="restDef" data-v="${s}">${mmss(s)} min</button>`).join('')}</div>
    <div class="mute tiny" style="padding:6px 4px 0">Pro Übung lässt sich die Pause im Plan-Tab einzeln festlegen.</div>`,
  backup: () => `<div class="card"><div class="mute small mb">Alle Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig, z. B. in iCloud Drive: Backup exportieren → „In Dateien sichern“ → iCloud Drive.
      <br><b style="color:var(--text)">Letztes Backup: ${S.settings.lastBackup ? new Date(S.settings.lastBackup).toLocaleDateString('de-DE') : 'noch nie'}</b>${S.settings.lastBackup ? '' : ''}. Lift erinnert dich im Training-Tab, wenn es älter als 7 Tage ist.</div>
      ${storeMeter()}
      <div class="cfgrow" style="padding:12px 0;margin-top:6px"><span>Bilder mitsichern<small>Übungsbilder und Fortschrittsfotos ins Backup aufnehmen</small></span>
        <button class="tgl ${S.settings.backupImg ? 'on' : ''}" role="switch" aria-checked="${!!S.settings.backupImg}" aria-label="Bilder mitsichern" data-act="backupImgTgl"><i></i></button></div>
      <button class="btn" data-act="export">Backup exportieren</button>
      <label class="btn" style="margin:0">Backup importieren<input type="file" id="importIn" accept="application/json,.json" hidden></label>
      ${hasBackup() ? `<div class="mute tiny mt">Der Stand vor dem letzten Import ist noch gesichert.</div><div class="grid2"><button class="btn sm" data-act="importUndo">Import rückgängig</button><button class="btn sm" data-act="importBakDrop">Sicherung löschen</button></div>` : ''}</div>`,
  about: () => `<div class="mute tiny" style="text-align:center;padding:14px">Lift ${VERSION} · Nährwerte: Open Food Facts (ODbL), Bundeslebensmittelschlüssel 4.0, Max Rubner-Institut (CC BY 4.0) · Barcode: ZXing (MIT)</div>`,
};
function pushCard() {
  const on = !!pushId(), h = pushHour();
  let inner;
  if (on) inner = `<div class="row between"><div><b>Benachrichtigungen aktiv</b><div class="mute small">${h >= 0 ? `Supplement-Erinnerung täglich um ${h}:00 Uhr, wenn ein Supplement noch nicht abgehakt ist` : 'Supplement-Erinnerung aus – Nachrichten von Freunden und Pausen-Push kommen weiter'}</div></div></div>
      <div class="chips mt">${[18, 19, 20, 21, 22].map(x => `<button class="chip ${x === h ? 'on' : ''}" data-act="pushHour" data-v="${x}">${x}:00</button>`).join('')}<button class="chip ${h < 0 ? 'on' : ''}" data-act="pushHour" data-v="-1">Aus</button></div>
      <div class="grid2 mt"><button class="btn sm" data-act="pushTest">Test senden</button><button class="btn sm danger" data-act="pushOff">Ausschalten</button></div>
      ${restRow()}`;
  else if (!isStandalone()) inner = `<div class="mute small">Öffne Lift über das Icon auf dem Home-Bildschirm (nicht in Safari), um Erinnerungen einzuschalten. Benötigt iOS 16.4 oder neuer.</div>`;
  else if (!pushSupported()) inner = `<div class="mute small">Dieses Gerät unterstützt keine Benachrichtigungen für Web-Apps (iOS 16.4 oder neuer nötig).</div>`;
  else inner = `<div class="mute small mb">Erinnert dich um ${h}:00 Uhr auf dem Sperrbildschirm, wenn du ein Supplement noch nicht abgehakt hast.</div><button class="btn primary sm" data-act="pushOn">Erinnerung einschalten</button>`;
  return `<div class="card">${inner}</div>`;
}
/** Schalter „Push bei Pausenende“ – nur nutzbar, wenn der Server die Funktion meldet (GET /features) */
let featAsked = false;
function restRow() {
  const f = pushFeatures(), ok = !!f.rest, on = ok && restPushOn();
  if (!featAsked) { featAsked = true; loadFeatures().then(n => { if (!!n.rest !== ok) render(); }); }
  return `<div class="cfgrow" style="padding:12px 0 2px;margin-top:10px;border-top:1px solid var(--line)"><span>Push bei Pausenende<small>${ok ? 'Meldet sich auf dem Sperrbildschirm, wenn die Satzpause vorbei ist' + (f.precise ? '' : ' (bis ca. 1 Minute später)') : 'Der Push-Server unterstützt das noch nicht (Server-Update nötig)'}</small></span>
    <button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Push bei Pausenende" data-act="restPushTgl" ${ok ? '' : 'disabled'}><i></i></button></div>`;
}
A.restPushTgl = () => { if (!pushFeatures().rest) return; setRestPush(!restPushOn()); render(); toast(restPushOn() ? 'Push bei Pausenende eingeschaltet' : 'Push bei Pausenende ausgeschaltet'); };
A.pushOn = async () => {
  try { await enablePush(pushHour() < 0 ? 20 : pushHour()); linkPush().catch(() => {}); render(); toast('Erinnerung eingeschaltet'); }
  catch (e) { toast(e.code === 'denied' ? 'Mitteilungen wurden nicht erlaubt – in den iPhone-Einstellungen unter Mitteilungen → Lift änderbar' : 'Einschalten hat nicht geklappt. Bitte erneut versuchen.'); }
};
A.pushOff = async () => { if (await ask('Alle Benachrichtigungen ausschalten? Dann kommen auch keine Nachrichten von Freunden und kein Pausen-Push mehr. Nur die Supplement-Erinnerung abschalten geht über den Chip „Aus“.', 'Alle ausschalten', true)) { await disablePush(); linkPush().catch(() => {}); render(); toast('Benachrichtigungen ausgeschaltet'); } };
A.pushHour = async d => { try { await setPushHour(+d.v); render(); toast(+d.v < 0 ? 'Supplement-Erinnerung aus' : 'Erinnerung um ' + d.v + ':00 Uhr'); } catch (e) { toast('Speichern hat nicht geklappt'); } };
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
A.foodsUpd = () => { A.foodsLoad(); render(); };
A.foodsDrop = async () => { if (await ask('Produktdatenbank vom Gerät entfernen? Deine Einträge bleiben erhalten, die Suche läuft dann wieder nur online.', 'Entfernen', true)) { await dropFoods(); render(); } };
A.keyOpen = () => openKeySetup();
A.keyDel = async () => { if (await ask('Schlüssel für die Internetsuche entfernen?', 'Entfernen', true)) { setKey(''); render(); } };
A.goalPad = d => {
  const [k, l, u, st] = GOALS.find(x => x[0] === d.k);
  if (editMode === 'reverse') {   // Startwerte: laufende Phase (falls aktiv) und Vorlage für die nächste
    const rv = reverseInfo(dk()), cur = rv ? revPhase(rv.from).start : S.goalModes.reverse;
    return numpad({ title: `Reverse · ${l}`, value: cur[k], unit: u, dec: false, steps: [-st, st], onOk: v => { if (v > 0) { editReverse({}, { [k]: v }); render(); } } });
  }
  numpad({ title: `${MODES[editMode].label} · ${l}`, value: S.goalModes[editMode][k], unit: u, dec: false, steps: [-st, st], onOk: v => { if (v > 0) { S.goalModes[editMode][k] = v; save(); render(); } } });
};
A.goalMode = d => { editMode = d.v; render(); };
A.revTarget = () => { const rv = reverseInfo(dk()), cur = rv ? revPhase(rv.from).target : S.revCfg.target || S.goalModes.maintain.kcal;
  numpad({ title: 'Reverse · Zielwert (Erhaltung)', value: cur, unit: 'kcal', dec: false, steps: [-50, 50],
    onOk: v => { if (!(v > 0)) return; if (v < 1000 || v > 6000) return toast('Bitte einen Wert zwischen 1.000 und 6.000 kcal');
      editReverse({ target: v === S.goalModes.maintain.kcal ? 0 : v }); render(); } }); };
A.revStep = d => { editReverse({ step: +d.v }); render(); };
A.goalActivate = () => {
  if (editMode === 'reverse' && !S.revCfg.phases[dk()]) S.revCfg.phases[dk()] = { start: { ...S.goalModes.reverse }, target: S.revCfg.target || S.goalModes.maintain.kcal, step: S.revCfg.step }; setModeFrom(dk(), editMode); render(); toast(MODES[editMode].label + ' ist ab heute aktiv'); };
A.themeSet = d => { S.settings.theme = d.v; save(); applyTheme(); render(); };
A.restDef = d => { S.settings.rest = +d.v; save(); render(); };
A.backupImgTgl = () => { S.settings.backupImg = !S.settings.backupImg; save(); render(); };
A.export = async () => {
  const name = 'lift-backup-' + dk() + '.json';
  // Eigene Bilder (IndexedDB) als Base64 im Feld „media“ – nur im Backup, nie im localStorage
  let media = [];
  if (S.settings.backupImg) { try { media = await exportImages(); } catch (e) { media = []; } }
  const file = new File([JSON.stringify(media.length ? { ...S, media } : S)], name, { type: 'application/json' });
  const done = () => { S.settings.lastBackup = Date.now(); save(); render(); toast('Backup erstellt'); };
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Lift Backup' }); done(); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  done();
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
};
/** Speicherbedarf dezent anzeigen: Größe der Lift-Daten und freier Platz laut Browser (navigator.storage.estimate) */
let storeEst = null;
const fmtB = v => v >= 1e9 ? (v / 1e9).toLocaleString('de-DE', { maximumFractionDigits: v >= 1e10 ? 0 : 1 }) + ' GB' : (v / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB';
const meterWarn = i => !!i && i.quota > 0 && (i.usage / i.quota >= .8 || i.quota - i.usage < 50e6);
function meterHtml(i) {
  const free = i.quota ? Math.max(0, i.quota - i.usage) : null, frac = i.quota ? i.usage / i.quota : 0, warn = meterWarn(i);
  return `Lift-Daten: ${i.data < 5e4 ? 'unter 0,1 MB' : fmtB(i.data)}${free != null ? ` · frei für die App: ca. ${fmtB(free)}` : ''}${warn ? ' – Gerätespeicher fast voll, bitte ein Backup exportieren' : ''}
    ${!i.mirror && i.idb ? '<div>Gespeichert in der App-Datenbank (Schnellspeicher voll – kein Problem).</div>' : ''}
    ${i.quota ? `<div class="bar"><i style="width:${Math.min(100, Math.max(1, frac * 100)).toFixed(1)}%;background:var(--acc)"></i></div>` : ''}`;
}
function storeMeter() {
  // asynchron nachladen und nur das Element aktualisieren (kein erneutes Rendern)
  storageInfo().then(i => {
    storeEst = i; const el = document.getElementById('storeMeter'); if (!el) return;
    el.innerHTML = meterHtml(i); el.classList.toggle('warn', meterWarn(i));
  }).catch(() => {});
  const i = storeEst;
  return `<div class="storemeter mute tiny ${meterWarn(i) ? 'warn' : ''}" id="storeMeter">${i ? meterHtml(i) : 'Speicher wird ermittelt …'}</div>`;
}

// ---------- Import: Struktur prüfen, kaputte Einträge verwerfen ----------
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const fin = v => v !== '' && v != null && Number.isFinite(+v);
const okId = v => (typeof v === 'string' && v) || (typeof v === 'number' && Number.isFinite(v));
/** Gibt bereinigte Daten und die Zahl verworfener Einträge zurück */
export function sanitizeImport(data) {
  let bad = 0;
  const keep = (arr, fn) => Array.isArray(arr) ? arr.filter(x => { const ok = fn(x); if (!ok) bad++; return ok; }) : arr;
  const cleanN = n => { const o = {}; for (const k of [...NK, ...Object.keys(MICRO)]) if (fin(n[k])) o[k] = +n[k]; return o; };
  data.exercises = keep(data.exercises, e => isObj(e) && okId(e.id) && typeof e.name === 'string' && e.name.trim());
  data.workouts = keep(data.workouts, w => {
    if (!isObj(w) || !fin(w.start) || !Array.isArray(w.entries)) return false;
    w.start = +w.start; if (!fin(w.end)) w.end = w.start; else w.end = +w.end;
    w.entries = keep(w.entries, en => {
      if (!isObj(en) || !okId(en.exId) || !Array.isArray(en.sets)) return false;
      en.sets = keep(en.sets, st => {
        if (!isObj(st) || !fin(st.kg) || !fin(st.reps)) return false;
        st.kg = +st.kg; st.reps = +st.reps;
        if (st.repsR != null && st.repsR !== '') { if (fin(st.kgR) && fin(st.repsR)) { st.kgR = +st.kgR; st.repsR = +st.repsR; } else { delete st.kgR; delete st.repsR; } }
        return true;
      });
      return en.sets.length > 0;
    });
    return true;
  });
  if (Array.isArray(data.plans)) data.plans = keep(data.plans, p => isObj(p) && okId(p.id) && Array.isArray(p.ex) && (p.ex = p.ex.filter(okId), p.name = String(p.name ?? 'Plan'), true));
  else if (data.plans != null) { bad++; delete data.plans; }
  const food = data.food;
  if (food != null && !isObj(food)) { bad++; delete data.food; }
  else if (food) {
    if (isObj(food.log)) for (const k of Object.keys(food.log)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(food.log[k])) { bad++; delete food.log[k]; continue; }
      food.log[k] = keep(food.log[k], e => {
        if (!isObj(e) || !isObj(e.n)) return false;
        e.n = cleanN(e.n); if (!okId(e.id)) e.id = 'i' + Math.random().toString(36).slice(2, 10);
        e.name = String(e.name ?? 'Eintrag'); e.g = fin(e.g) && +e.g > 0 ? +e.g : 100; if (!['b', 'l', 'd', 's'].includes(e.meal)) e.meal = 's';
        return true;
      });
    } else if (food.log != null) { bad++; food.log = {}; }
    if (isObj(food.foods)) for (const k of Object.keys(food.foods)) { const f = food.foods[k]; if (!isObj(f) || !isObj(f.n)) { bad++; delete food.foods[k]; } else { f.key = k; f.name = String(f.name ?? 'Lebensmittel'); } }
    else if (food.foods != null) { bad++; food.foods = {}; }
    for (const k of ['recent', 'fav']) if (food[k] != null && !Array.isArray(food[k])) { bad++; food[k] = []; } else if (food[k]) food[k] = food[k].filter(x => typeof x === 'string');
  }
  if (data.goals != null && !isObj(data.goals)) { bad++; delete data.goals; }
  else if (data.goals) for (const k of Object.keys(data.goals)) if (!fin(data.goals[k])) { bad++; delete data.goals[k]; } else data.goals[k] = +data.goals[k];
  data.bw = keep(data.bw, b => isObj(b) && typeof b.d === 'string' && fin(b.kg) && (b.kg = +b.kg, true));
  data.cardio = keep(data.cardio, c => isObj(c) && fin(c.start));
  data.templates = keep(data.templates, t => isObj(t) && Array.isArray(t.items) && (t.items = t.items.filter(it => isObj(it) && isObj(it.n) && (it.n = cleanN(it.n), true)), t.name = String(t.name ?? 'Vorlage'), true));
  if (data.active != null && (!isObj(data.active) || !Array.isArray(data.active.entries))) { bad++; data.active = null; }
  return { data, bad };
}
export async function importFile(f) {
  let data;
  try {
    data = JSON.parse(await f.text());
    if (!isObj(data) || !Array.isArray(data.exercises) || !Array.isArray(data.workouts)) throw new Error('format');
  } catch (e) { toast('Datei ist kein gültiges Lift-Backup'); return; }
  const media = Array.isArray(data.media) ? data.media : [];   // Bilder getrennt behandeln (gehören nicht in den Zustand)
  delete data.media;
  let bad = 0;
  try { ({ data, bad } = sanitizeImport(data)); } catch (e) { toast('Datei ist kein gültiges Lift-Backup'); return; }
  if (!(await ask(`Aktuelle Daten durch das Backup ersetzen? (${data.workouts.length} Trainings${media.length ? `, ${media.length} Bilder` : ''})${bad ? ` · ${bad} beschädigte Einträge werden übersprungen` : ''}`, 'Ersetzen', true))) return;
  if (!replaceAll(data)) { toast('Import abgebrochen – nicht genug Speicher für die Sicherung des alten Stands'); return; }
  let imgs = 0;
  try { imgs = await importImages(media); } catch (e) { imgs = 0; }   // sichert überschriebene Bilder (auch ohne Bilder: alte Bild-Sicherung verwerfen)
  render();
  toast('Backup importiert' + (imgs ? ` · ${imgs} Bilder` : '') + (bad ? ` (${bad} beschädigte Einträge übersprungen)` : ''), { label: 'Rückgängig', act: 'importUndo' });
}
A.importUndo = async () => {
  if (!hasBackup()) { toast('Keine Sicherung vorhanden'); return; }
  if (!(await ask('Import rückgängig machen und den vorherigen Stand wiederherstellen?', 'Wiederherstellen'))) return;
  if (await restoreBackup()) { let n = 0; try { n = await restoreImageBackup(); } catch (e) {} render(); toast('Vorheriger Stand wiederhergestellt' + (n ? ` · ${n} Bilder` : '')); } else toast('Wiederherstellen fehlgeschlagen');
};
A.importBakDrop = async () => { if (await ask('Sicherung vor dem Import löschen? Danach ist kein Rückgängig mehr möglich.', 'Löschen', true)) { dropBackup(); clearImageBackup(); render(); } };
