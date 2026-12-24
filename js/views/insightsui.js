// Oberflächen für Hinweise, Schritte, Diät-Check-in und Körpermaße
import { esc, fk, dk, addDays, fromKey, icon, shortDate } from '../util.js';
import { S, save, modeOn, MODES } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, numpad, ask, toast, chart } from '../ui.js';
import { bars, line } from '../charts.js';
import { PUSH_URL } from '../push.js';
import { setPage, setOpen } from '../nav.js';
import {
  stepsOn, stepsKcal, stepsKm, setSteps, stepKey, makeStepKey, clearStepKey, stepPutUrl, pullSteps,
  weightCheck, tdeeEstimate, applyKcalGoal, strengthDrops, deloadActive, deloadAdvice, startDeload, endDeload, backupDue,
} from '../insights.js';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const PRIO = { warn: 0, good: 1, info: 2 };
const hint = (level, title, text, btn = '') => ({ level, html: `<details class="card hint ${level}"><summary><b>${title}</b><i class="chv"></i></summary><span>${text}</span>${btn}</details>` });
let hintsAll = false;
const goNav = t => document.querySelector(`nav [data-tab="${t}"]`)?.click();

// ---------------- Hinweise im Training-Tab ----------------
export function hintsCard() {
  const out = [], mode = modeOn(dk());
  const dl = deloadActive();
  if (dl) out.push(hint('info', 'Deload-Woche läuft', `Bis ${fromKey(dl.to).toLocaleDateString('de-DE', { weekday: 'long' })}: halbe Satzzahl, ca. 10 % weniger Gewicht. Neue Trainings werden automatisch angepasst.`,
    '<button class="btn sm" data-act="deloadEnd">Deload beenden</button>'));
  else { const adv = deloadAdvice(); if (adv) out.push(hint('info', 'Zeit für eine Deload-Woche?', `${adv.why}. Eine lockere Woche (halbe Sätze, etwas weniger Gewicht) lässt Gelenke und Nervensystem erholen – danach geht es meist stärker weiter.`,
    '<button class="btn sm" data-act="deloadStart">Deload diese Woche starten</button>')); }
  const wc = weightCheck();
  if (wc.ok && wc.level === 'warn') out.push(hint('warn', `Gewicht: ${wc.pct > 0 ? '+' : ''}${fk(wc.pct, 1)} % pro Woche`, wc.msg, '<button class="btn sm" data-act="goCheckin">Diät-Check-in ansehen</button>'));
  if (mode === 'cut') {
    const dr = strengthDrops();
    if (dr.length) out.push(hint('warn', 'Kraft sinkt im Cut', `${dr.slice(0, 3).map(x => `${esc(x.name)} (−${fk(x.drop, 0)} %)`).join(', ')} – deine letzten Einheiten lagen unter deinem Niveau. Häufige Ursachen: Defizit zu groß, zu wenig Schlaf oder Protein. Etwas mehr essen oder eine Deload-Woche einlegen.`));
  }
  const bd = backupDue();
  if (bd) out.push(hint('info', 'Backup fällig', bd.never ? 'Du hast noch nie ein Backup gemacht. Deine Daten liegen nur auf diesem iPhone – sichere sie z. B. in iCloud Drive.' : `Dein letztes Backup ist ${bd.days} Tage alt.`,
    '<button class="btn sm" data-act="export">Jetzt sichern</button>'));
  const now = new Date();
  if (now.getDate() <= 7) {
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1), key = pm.getFullYear() + '-' + pm.getMonth();
    const had = S.workouts.some(w => { const d = new Date(w.start); return d.getFullYear() === pm.getFullYear() && d.getMonth() === pm.getMonth(); });
    if (had && S.settings.reviewSeen !== key) out.push(hint('good', `Dein ${MONTHS[pm.getMonth()]}-Rückblick ist da`, 'Trainings, Bestleistungen, Gewicht und Ernährung des letzten Monats auf einen Blick.',
      `<button class="btn sm primary" data-act="reviewOpen" data-y="${pm.getFullYear()}" data-m="${pm.getMonth()}">Rückblick ansehen</button>`));
  }
  out.sort((a, b) => PRIO[a.level] - PRIO[b.level]);
  const shown = hintsAll ? out : out.slice(0, 1), more = out.length - shown.length;
  return shown.map(h => h.html).join('') + (more > 0 ? `<button class="morehints" data-act="hintsMore">${more} weitere${more === 1 ? 'r' : ''} Hinweis${more === 1 ? '' : 'e'} anzeigen</button>` : out.length > 1 ? '<button class="morehints" data-act="hintsMore">Weniger anzeigen</button>' : '');
}
A.hintsMore = () => { hintsAll = !hintsAll; render(); };
A.deloadStart = async () => { if (await ask('Deload-Woche ab heute bis Sonntag starten? Neue Trainings bekommen halbe Satzzahl und ca. 10 % weniger Gewicht.', 'Starten')) { startDeload(); render(); toast('Deload-Woche gestartet'); } };
A.deloadEnd = async () => { if (await ask('Deload-Woche vorzeitig beenden?', 'Beenden')) { endDeload(); render(); } };
A.goCheckin = () => { setPage('stats', 'body'); setOpen('body|Diät-Check-in'); goNav('stats'); };

// ---------------- Schritte ----------------
export function stepsCard() {
  const k = dk(), n = stepsOn(k), goal = S.settings.stepGoal || 10000, frac = Math.min(1, n / goal);
  const sync = !!stepKey();
  return `<div class="card steps">
    <div class="row between"><div><div class="mute small" style="font-weight:700">Schritte heute</div>
      <div class="stepnum">${n ? fk(n, 0) : '–'} <small>/ ${fk(goal, 0)}</small></div></div>
      <button class="btn sm" style="width:auto" data-act="stepsPad">${n ? 'Ändern' : 'Eintragen'}</button></div>
    <div class="stepbar"><i style="width:${(frac * 100).toFixed(1)}%"></i></div>
    <div class="row between mute tiny" style="margin-top:6px"><span>${n ? `≈ ${fk(stepsKm(n), 1)} km · ≈ ${fk(stepsKcal(n), 0)} kcal durchs Gehen` : 'Trag deine Schritte aus der Health-App ein'}</span>
      <button class="plainlink" data-act="stepSetup">${sync ? 'Automatisch ✓' : 'Automatisch übernehmen'}</button></div></div>`;
}
A.stepsPad = () => numpad({ title: 'Schritte heute', value: stepsOn(dk()) || '', unit: 'Schritte', dec: false, steps: [-1000, 1000], max: 199999,
  onOk: v => { if (v == null) return; setSteps(dk(), v); render(); if (v >= (S.settings.stepGoal || 10000)) toast('Schrittziel erreicht 🎉'); } });
A.stepGoal = () => numpad({ title: 'Schrittziel pro Tag', value: S.settings.stepGoal, unit: 'Schritte', dec: false, steps: [-1000, 1000],
  onOk: v => { if (v >= 1000 && v <= 50000) { S.settings.stepGoal = v; save(); render(); } else toast('Bitte zwischen 1.000 und 50.000'); } });

let syncState = '';
A.stepSetup = () => {
  syncState = '';
  openSheet(() => {
    const k = stepKey(), url = k ? stepPutUrl() : '';
    const step = (n, t) => `<div class="li" style="align-items:flex-start"><b style="color:var(--acc);width:22px">${n}</b><div class="t" style="white-space:normal"><span style="white-space:normal;color:var(--text);font-size:14.5px">${t}</span></div></div>`;
    return `${sheetHead('Schritte automatisch übernehmen')}
      <div class="mute small mb">Web-Apps dürfen die Health-App nicht direkt lesen. Ein Kurzbefehl auf deinem iPhone kann die Schritte aber jeden Abend im Hintergrund an den Lift-Server schicken – die App holt sie beim Öffnen ab.</div>
      ${!PUSH_URL ? '<div class="card empty">Kein Lift-Server eingerichtet.</div>' : !k ? '<button class="btn primary" data-act="stepKeyNew">Persönlichen Link erzeugen</button>' : `
      <div class="card"><div class="mute small" style="font-weight:700;margin-bottom:6px">Dein persönlicher Link</div>
        <div class="codebox">${esc(url)}<i>Schritte</i></div>
        <button class="btn sm mt" data-act="stepCopy">Link kopieren</button>
        <div class="mute tiny mt">Der Link enthält einen zufälligen Schlüssel. Gib ihn nicht weiter – wer ihn kennt, kann Schritte für dich eintragen.</div></div>
      <div class="sec">So richtest du den Kurzbefehl ein</div>
      <div class="card list" style="padding:2px 14px">
        ${step(1, 'Öffne die App <strong>Kurzbefehle</strong> → Tab <strong>Automation</strong> → <strong>Neue Automation</strong> → <strong>Tageszeit</strong>, z. B. 21:45 Uhr, <strong>täglich</strong>, und wähle <strong>Sofort ausführen</strong>.')}
        ${step(2, 'Aktion <strong>Health-Samples suchen</strong>: Typ <strong>Schritte</strong>, Startdatum <strong>ist heute</strong>.')}
        ${step(3, 'Aktion <strong>Statistik berechnen</strong>: <strong>Summe</strong> der Health-Samples. Danach <strong>Zahl runden</strong> (auf Einer).')}
        ${step(4, 'Aktion <strong>URL</strong>: deinen Link einfügen und direkt dahinter die Variable <strong>Gerundete Zahl</strong>.')}
        ${step(5, 'Aktion <strong>Inhalte von URL abrufen</strong> mit dieser URL. Fertig – das läuft im Hintergrund, ohne dass sich Safari öffnet.')}
        ${step(6, 'Tipp: Denselben Kurzbefehl kannst du zusätzlich als <strong>Widget</strong> auf den Home-Bildschirm legen und tagsüber antippen.')}
      </div>
      <div class="card"><div class="row between"><b>Verbindung testen</b><button class="btn sm" style="width:auto" data-act="stepPull">Jetzt abgleichen</button></div>
        ${syncState ? `<div class="small mt" style="color:${syncState.startsWith('✓') ? 'var(--acc)' : 'var(--warn)'}">${esc(syncState)}</div>` : ''}</div>
      <button class="btn danger sm" data-act="stepKeyDel">Automatik ausschalten</button>`}`;
  });
};
A.stepKeyNew = () => { makeStepKey(); refreshSheet(); };
A.stepCopy = async () => { try { await navigator.clipboard.writeText(stepPutUrl()); toast('Link kopiert'); } catch (e) { toast('Kopieren nicht möglich – Link bitte markieren und kopieren'); } };
A.stepPull = async () => {
  syncState = 'Wird abgeglichen …'; refreshSheet();
  const n = await pullSteps(true);
  syncState = n < 0 ? 'Der Lift-Server kennt die Schritte-Funktion noch nicht oder ist nicht erreichbar. Der Server-Code muss einmal aktualisiert werden.'
    : n > 0 ? `✓ ${n} ${n === 1 ? 'Tag' : 'Tage'} übernommen` : '✓ Verbunden – noch keine neuen Schritte vom Kurzbefehl';
  refreshSheet(); render();
};
A.stepKeyDel = async () => { if (await ask('Automatische Schritte ausschalten? Den Kurzbefehl kannst du danach löschen.', 'Ausschalten', true)) { clearStepKey(); closeSheet(); render(); } };

/** Schritte-Verlauf für die Statistik */
export function stepsStats() {
  const days = []; for (let i = 13; i >= 0; i--) { const d = addDays(new Date(), -i); days.push({ d, n: stepsOn(dk(d)) }); }
  const with7 = days.slice(-7).filter(x => x.n), avg = with7.length ? with7.reduce((a, x) => a + x.n, 0) / with7.length : 0;
  const goal = S.settings.stepGoal || 10000, hit = days.slice(-7).filter(x => x.n >= goal).length;
  if (!days.some(x => x.n)) return `<div class="card"><h3>Schritte</h3><div class="mute small mb">Noch keine Schritte eingetragen.</div><button class="btn sm" data-act="stepsPad">Schritte für heute eintragen</button></div>`;
  return `<div class="card"><h3>Schritte · 14 Tage</h3>
    <div class="grid2 mb"><div class="kpi"><span>Ø 7 Tage</span><b>${fk(Math.round(avg), 0)}</b></div><div class="kpi"><span>Ziel erreicht · 7 T</span><b>${hit} <small>von 7</small></b></div></div>
    ${chart('steps', w => bars(days.map(x => x.n), days.map(x => shortDate(x.d)), { w, color: '#22d3ee', goal, fmt: v => fk(v, 0) }))}
    <div class="mute tiny mt">Ø ≈ ${fk(stepsKcal(avg), 0)} kcal pro Tag durchs Gehen (geschätzt, wird nicht vom Ziel abgezogen).</div></div>`;
}

// ---------------- Diät-Check-in ----------------
export function checkinCard() {
  const wc = weightCheck(), M = MODES[wc.mode];
  const head = `<div class="row between"><h3 style="margin:0">Diät-Check-in</h3><span class="pill" style="background:color-mix(in srgb,${M.color} 18%,transparent);color:${M.ink}">${M.label}</span></div>`;
  if (!wc.ok) return `<div class="card">${head}<div class="mute small mt">Für den Wochenvergleich brauchst du mindestens 3 Gewichtseinträge in den letzten 7 Tagen und 3 in den 7 Tagen davor (vor 7–13 Tagen) – am besten morgens nach dem Aufstehen.</div>${tdeeBlock()}</div>`;
  const col = wc.level === 'warn' ? 'var(--warn)' : wc.level === 'info' ? 'var(--carb)' : 'var(--acc)';
  const sign = v => (v > 0 ? '+' : '') + fk(v, 2);
  return `<div class="card">${head}
    <div class="grid4 mt" style="margin-bottom:10px">
      <div class="kpi"><span>Ø letzte 7 Tage</span><b>${fk(wc.cur.v, 1)} <small>kg</small></b></div>
      <div class="kpi"><span>Ø 7 Tage davor</span><b>${fk(wc.prev.v, 1)} <small>kg</small></b></div>
      <div class="kpi"><span>Änderung</span><b style="color:${col}">${sign(wc.diff)} <small>kg</small></b></div>
      <div class="kpi"><span>pro Woche</span><b style="color:${col}">${sign(wc.pct)} <small>%</small></b></div></div>
    <div class="hintline" style="border-color:${col}">${esc(wc.msg)}</div>
    <div class="mute tiny mt">Verglichen werden die Durchschnitte der letzten 7 Tage (inkl. heute) und der 7 Tage davor (vor 7–13 Tagen) – so fallen Schwankungen durch Wasser und Salz kaum ins Gewicht.</div>${tdeeBlock()}</div>`;
}
/** Geschätzter Tagesbedarf + empfohlenes Ziel für den aktuellen Modus (Ein-Tipp-Übernahme) */
function tdeeBlock() {
  const e = tdeeEstimate(), M = MODES[e.mode];
  const head = '<div class="tdee"><div class="mute small" style="font-weight:700;margin:14px 0 6px">Kalorienbedarf (Schätzung)</div>';
  if (!e.ok) return `${head}<div class="mute small">Für eine Schätzung aus deinem Gewichtsverlauf und dem, was du isst, fehlt noch:</div>
    <ul class="mute small tdee-need" style="margin:6px 0 0;padding-left:18px">${e.need.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  const tip = { cut: `≈ 0,5–0,75 % Abnahme pro Woche (${fk(e.cutRange[0], 0)}–${fk(e.cutRange[1], 0)} kcal)`, maintain: 'Gewicht halten', bulk: '≈ +0,25 % pro Woche', reverse: 'Zielwert der Reverse Diet = geschätzte Erhaltung' }[e.mode];
  const same = Math.abs(e.target - e.goal) < 50;
  return `${head}<div class="grid2" style="margin-bottom:8px">
      <div class="kpi"><span>Ø gegessen</span><b>${fk(Math.round(e.intake), 0)} <small>kcal</small></b></div>
      <div class="kpi"><span>Bedarf ≈</span><b>${fk(e.tdee, 0)} <small>kcal</small></b></div>
      <div class="kpi"><span>${e.mode === 'reverse' ? 'Erhaltung (Reverse-Ziel)' : 'Empfohlen · ' + M.label}</span><b style="color:${M.ink}">${fk(e.target, 0)} <small>kcal</small></b></div>
      <div class="kpi"><span>${e.mode === 'reverse' ? 'Dein Zielwert' : 'Dein Ziel'}</span><b>${fk(e.goal, 0)} <small>kcal</small></b></div></div>
    ${e.odd ? '<div class="hintline" style="border-color:var(--carb)">Die Schätzung wirkt unplausibel – vermutlich sind nicht alle Mahlzeiten eingetragen. Trag ein paar Tage vollständig ein, dann wird sie genauer.</div>'
      : same ? `<div class="mute small">Dein Ziel passt bereits zur Schätzung (${esc(tip)}).</div>`
      : `<div class="mute small" style="margin-bottom:8px">Ziel für ${M.label}: ${esc(tip)}.</div><button class="btn sm primary" data-act="tdeeApply" data-v="${e.target}">Ziel auf ${fk(e.target, 0)} kcal setzen</button>`}
    <div class="mute tiny mt">Schätzung aus ${e.foodDays} Tagen mit Essenseinträgen und deinem Gewichtstrend (${e.kgWk > 0 ? '+' : ''}${fk(e.kgWk, 2)} kg/Woche) der letzten ${e.len} Tage, gerechnet mit ≈ 7.700 kcal je kg. Nicht eingetragene Snacks oder Wasserschwankungen verfälschen sie – nimm sie als Richtwert.</div></div>`;
}
A.tdeeApply = async d => {
  const mode = modeOn(dk()), kcal = +d.v, g = S.goalModes[mode], dc = Math.round((kcal - g.kcal) / 4);
  if (!(kcal > 0)) return;
  if (mode === 'reverse') {
    if (!(await ask(`Zielwert der Reverse Diet auf ${fk(kcal, 0)} kcal setzen? Die wöchentliche Steigerung läuft dann bis zu diesem Wert.`, 'Übernehmen'))) return;
    S.revCfg.target = kcal; save(); render(); toast(`Reverse-Zielwert: ${fk(kcal, 0)} kcal`); return;
  }
  if (!(await ask(`${MODES[mode].label}-Ziel auf ${fk(kcal, 0)} kcal setzen? Protein (${fk(g.p, 0)} g) und Fett bleiben gleich, Kohlenhydrate ${dc >= 0 ? '+' : '−'}${fk(Math.abs(dc), 0)} g.`, 'Übernehmen'))) return;
  applyKcalGoal(mode, kcal); render(); toast(`Ziel für ${MODES[mode].label}: ${fk(kcal, 0)} kcal`);
};

// ---------------- Körpermaße ----------------
export const MEAS = [['waist', 'Taille'], ['hip', 'Hüfte'], ['chest', 'Brust'], ['arm', 'Oberarm'], ['thigh', 'Oberschenkel']];
let measKey = 'waist';
const measSorted = () => S.measures.slice().sort((a, b) => a.d.localeCompare(b.d));
const lastOf = (k, before) => { const l = measSorted().filter(m => m[k] != null && (!before || m.d <= before)); return l[l.length - 1]; };
export function measuresCard() {
  const any = S.measures.length > 0;
  const ago = dk(addDays(new Date(), -28));
  const rows = MEAS.map(([k, l]) => {
    const cur = lastOf(k), old = lastOf(k, ago), first = measSorted().find(m => m[k] != null);
    const ref = old && old !== cur ? old : first && first !== cur ? first : null, diff = cur && ref ? cur[k] - ref[k] : null;
    return `<button class="li" data-act="measSel" data-k="${k}" style="${measKey === k ? 'background:var(--card2);border-radius:10px' : ''}"><div class="t"><b>${l}</b><span>${cur ? 'zuletzt ' + fromKey(cur.d).toLocaleDateString('de-DE') : 'noch kein Wert'}</span></div>
      <span class="v" style="color:var(--text)">${cur ? fk(cur[k], 1) + ' cm' : '–'}</span>${diff != null ? `<span class="tiny" style="width:54px;text-align:right;color:${diff < 0 ? 'var(--acc)' : diff > 0 ? 'var(--carb)' : 'var(--mute)'}">${diff > 0 ? '+' : ''}${fk(diff, 1)}</span>` : '<span style="width:54px"></span>'}</button>`;
  }).join('');
  const pts = measSorted().filter(m => m[measKey] != null).map(m => ({ x: fromKey(m.d).getTime(), y: m[measKey] }));
  return `<div class="card"><div class="row between"><h3 style="margin:0">Körpermaße</h3><button class="btn sm primary" style="width:auto" data-act="measAdd">${icon('plus')} Messen</button></div>
    ${any ? `<div class="list mt" style="padding:0 2px">${rows}</div>
      ${pts.length >= 2 ? `<div class="mute small" style="margin:12px 0 4px;font-weight:700">${MEAS.find(x => x[0] === measKey)[1]} im Verlauf</div>${chart('meas', w => line(pts, { w, color: '#f472b6' }))}` : ''}
      <div class="mute tiny mt">Änderung gegenüber der Messung vor ca. 4 Wochen. Im Cut zeigt eine sinkende Taille bei stabilen Armen, dass du Fett verlierst und Muskeln hältst.</div>`
    : '<div class="mute small mt">Miss alle 1–2 Wochen morgens mit einem Maßband – Taille auf Höhe des Bauchnabels, Arm und Oberschenkel an der dicksten Stelle.</div>'}</div>`;
}
A.measSel = d => { measKey = d.k; render(); };
let measDay = dk();
A.measAdd = () => {
  measDay = dk();
  openSheet(() => {
    const m = S.measures.find(x => x.d === measDay) || {};
    return `${sheetHead('Körpermaße · heute')}
      <div class="card" style="padding:2px 16px">${MEAS.map(([k, l]) => { const prev = lastOf(k); return `<div class="cfgrow"><span>${l}${prev && prev.d !== measDay ? `<small>zuletzt ${fk(prev[k], 1)} cm</small>` : ''}</span><button class="valbtn" data-act="measPad" data-k="${k}">${m[k] != null ? fk(m[k], 1) + ' cm' : '–'}</button></div>`; }).join('')}</div>
      <div class="mute tiny">Nur die gemessenen Werte eintragen – leere Felder bleiben leer.</div>
      <button class="btn primary mt" data-act="measDone">Fertig</button>`;
  }, { onClose: () => render() });
};
A.measPad = d => {
  const [, l] = MEAS.find(x => x[0] === d.k), m = S.measures.find(x => x.d === measDay), prev = lastOf(d.k);
  numpad({ title: l, value: m?.[d.k] ?? prev?.[d.k] ?? '', unit: 'cm', steps: [-1, -0.5, 0.5, 1], onOk: v => {
    if (v == null) return;
    if (!(v > 10 && v < 250)) { toast('Bitte einen Wert in cm eingeben'); return; }
    let rec = S.measures.find(x => x.d === measDay); if (!rec) { rec = { d: measDay }; S.measures.push(rec); }
    rec[d.k] = v; save(); refreshSheet();
  } });
};
A.measDone = () => closeSheet();
