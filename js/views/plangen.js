// Plan-Generator: stellt aus Ziel, Tagen, Zeit und Ausstattung einen Wochenplan zusammen.
// Feste Trainingsregeln, alles auf dem Gerät – kein KI-Dienst, keine Datenübertragung.
import { esc, uid, icon, WD } from '../util.js';
import { S, save, exById, COLORS, GROUPS } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, closeAllSheets, sheetHead, toast, ask } from '../ui.js';

// Bewegungsmuster → Übungen je Ausstattung (beste zuerst): g = Studio, k = Kurzhanteln, b = Körpergewicht
const POOL = {
  chest: { g: ['Bankdrücken', 'Brustpresse (Maschine)', 'Kurzhantel-Bankdrücken'], k: ['Kurzhantel-Bankdrücken', 'Liegestütze'], b: ['Liegestütze', 'Dips'] },
  incline: { g: ['Incline Chest Press (Kurzhantel)', 'Schrägbankdrücken (Langhantel)'], k: ['Incline Chest Press (Kurzhantel)', 'Liegestütze'], b: ['Dips', 'Liegestütze'] },
  fly: { g: ['Cable Chest Flys', 'Butterfly (Maschine)', 'Kurzhantel-Flys'], k: ['Kurzhantel-Flys'], b: [] },
  press: { g: ['Schulterdrücken (Maschine)', 'Schulterdrücken (Kurzhantel)', 'Schulterdrücken (Langhantel)'], k: ['Schulterdrücken (Kurzhantel)', 'Arnold Press'], b: [] },
  lateral: { g: ['Seitheben (Kabel)', 'Seitheben Kurzhantel', 'Seitheben (Maschine)'], k: ['Seitheben Kurzhantel'], b: [] },
  rear: { g: ['Reverse Butterfly', 'Face Pulls', 'Reverse Cable Flys (einarmig)'], k: ['Kurzhantelrudern einarmig'], b: [] },
  vpull: { g: ['Lat Cable Pulldown', 'Klimmzüge', 'Latzug eng'], k: ['Klimmzüge', 'Chin-ups'], b: ['Klimmzüge', 'Chin-ups'] },
  row: { g: ['Breites Rudern (Maschine)', 'Kabelrudern', 'Langhantelrudern', 'T-Bar-Rudern'], k: ['Kurzhantelrudern einarmig'], b: ['Chin-ups', 'Klimmzüge'] },
  lat: { g: ['Cable Lat-Pullover'], k: ['Shrugs (Kurzhantel)'], b: [] },
  biceps: { g: ['Bayesian Cable Curls', 'SZ-Curls', 'Kabelcurls', 'Kurzhantel-Curls'], k: ['Kurzhantel-Curls', 'Konzentrationscurls'], b: ['Chin-ups'] },
  hammer: { g: ['Hammer Cable Curls', 'Hammercurls (Kurzhantel)', 'Preacher Curls'], k: ['Hammercurls (Kurzhantel)'], b: [] },
  triceps: { g: ['Trizepsdrücken V-Bar', 'Trizepsdrücken (Seil)', 'French Press (SZ)'], k: ['Trizeps-Kickbacks'], b: ['Dips'] },
  overhead: { g: ['Trizepsdrücken Überkopf (Kabel)', 'French Press (SZ)'], k: ['Trizepsstrecken über Kopf (Kurzhantel)'], b: [] },
  squat: { g: ['Beinpresse schräg', 'Kniebeuge', 'Hackenschmidt-Kniebeuge'], k: ['Goblet Squat', 'Bulgarian Split Squats'], b: ['Ausfallschritte', 'Step-ups'] },
  hinge: { g: ['Rumänisches Kreuzheben', 'Hip Thrust', 'Kreuzheben'], k: ['Rumänisches Kreuzheben', 'Hyperextensions'], b: ['Hyperextensions'] },
  quad: { g: ['Beinstrecker', 'Bulgarian Split Squats'], k: ['Bulgarian Split Squats', 'Ausfallschritte'], b: ['Step-ups', 'Ausfallschritte'] },
  ham: { g: ['Beinbeuger', 'Beinbeuger liegend'], k: ['Hyperextensions'], b: ['Hyperextensions'] },
  calf: { g: ['Calf Press', 'Wadenheben stehend', 'Wadenheben sitzend'], k: ['Wadenheben stehend'], b: ['Wadenheben stehend'] },
  core: { g: ['Kabel-Crunches', 'Beinheben hängend', 'Bauchmaschine'], k: ['Crunches', 'Plank'], b: ['Plank', 'Beinheben hängend', 'Crunches'] },
};
const COMP = new Set(['chest', 'incline', 'press', 'vpull', 'row', 'squat', 'hinge']);   // Grundübungen
const DAY = {   // Reihenfolge = Wichtigkeit; bei wenig Zeit entfällt hinten
  fullA: ['Ganzkörper A', ['squat', 'chest', 'row', 'press', 'ham', 'biceps', 'triceps', 'core']],
  fullB: ['Ganzkörper B', ['hinge', 'vpull', 'incline', 'quad', 'lateral', 'triceps', 'biceps', 'calf']],
  fullC: ['Ganzkörper C', ['squat', 'row', 'chest', 'lateral', 'ham', 'overhead', 'hammer', 'core']],
  upA: ['Oberkörper A', ['chest', 'row', 'press', 'vpull', 'lateral', 'triceps', 'biceps', 'rear']],
  upB: ['Oberkörper B', ['vpull', 'incline', 'row', 'lateral', 'fly', 'hammer', 'overhead', 'rear']],
  loA: ['Unterkörper A', ['squat', 'ham', 'quad', 'calf', 'core', 'hinge']],
  loB: ['Unterkörper B', ['hinge', 'squat', 'quad', 'calf', 'ham', 'core']],
  push: ['Push', ['chest', 'press', 'incline', 'lateral', 'triceps', 'fly', 'overhead']],
  pull: ['Pull', ['vpull', 'row', 'rear', 'biceps', 'lat', 'hammer']],
  legs: ['Beine', ['squat', 'hinge', 'quad', 'ham', 'calf', 'core']],
};
const SPLIT = { 2: ['fullA', 'fullB'], 3: ['fullA', 'fullB', 'fullC'], 4: ['upA', 'loA', 'upB', 'loB'], 5: ['push', 'pull', 'legs', 'upB', 'loB'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
const WEEK = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const FOCUS = { Brust: 'fly', 'Rücken': 'row', Schultern: 'lateral', Bizeps: 'hammer', Trizeps: 'overhead', Beine: 'quad', Core: 'core' };
const GOALS = { muscle: ['Muskelaufbau', 'Grundübungen 6–10, sonst 10–15 Wdh., 3 Sätze'], strength: ['Kraft', 'Grundübungen 3–6 Wdh., 4 Sätze'], cut: ['Diät', 'Muskeln halten, etwas weniger Sätze'] };
const SLOTS = { 45: 5, 60: 6, 75: 7, 90: 8 };

export function cfgFor(goal, slot) {
  const comp = COMP.has(slot);
  if (goal === 'strength') return comp ? { sets: 4, repMin: 3, repMax: 6, rest: 180, warm: 3 } : { sets: 3, repMin: 8, repMax: 12, rest: 90, warm: 0 };
  if (goal === 'cut') return comp ? { sets: 3, repMin: 6, repMax: 10, rest: 150, warm: 2 } : { sets: 2, repMin: 10, repMax: 15, rest: 90, warm: 0 };
  return comp ? { sets: 3, repMin: 6, repMax: 10, rest: 150, warm: 2 } : { sets: 3, repMin: 10, repMax: 15, rest: 90, warm: 0 };
}
const byName = n => S.exercises.find(e => e.name === n && !e.hidden);
const options = (slot, eq) => (POOL[slot][eq] || []).map(byName).filter(Boolean);
/** Vorschlag bauen: [{ name, day (0–6), items: [{ slot, i, ex }] }] */
export function buildPlan(o) {
  const seen = {};   // zweiter gleicher Tag bekommt andere Varianten
  return SPLIT[o.days].map((key, n) => {
    const [name, base] = DAY[key], rep = seen[key] = (seen[key] || 0) + 1, slots = base.slice(0, SLOTS[o.min]);
    const f = FOCUS[o.focus];   // Schwerpunkt: eine Übung zusätzlich, wo die Muskelgruppe ohnehin dran ist
    if (f && base.some(s => GRP[s] === o.focus)) { if (!slots.includes(f)) slots.push(f); else { const alt = Object.keys(GRP).find(s => GRP[s] === o.focus && !slots.includes(s)); if (alt) slots.push(alt); } }
    const items = [], used = new Set();
    for (const s of slots) {
      const l = options(s, o.eq); if (!l.length) continue;
      let i = (rep - 1) % l.length, t = 0; while (used.has(l[i].id) && t++ < l.length) i = (i + 1) % l.length;
      if (used.has(l[i].id)) continue; used.add(l[i].id); items.push({ slot: s, ex: l[i].id });
    }
    return { name: rep > 1 || (o.days === 6 && n < 3) ? `${name} ${rep === 1 ? 'A' : 'B'}` : name, day: WEEK[o.days][n], items };
  });
}
const GRP = { chest: 'Brust', incline: 'Brust', fly: 'Brust', press: 'Schultern', lateral: 'Schultern', rear: 'Schultern', vpull: 'Rücken', row: 'Rücken', lat: 'Rücken', biceps: 'Bizeps', hammer: 'Bizeps', triceps: 'Trizeps', overhead: 'Trizeps', squat: 'Beine', hinge: 'Beine', quad: 'Beine', ham: 'Beine', calf: 'Beine', core: 'Core' };

let o = { goal: 'muscle', days: 4, min: 60, eq: 'g', focus: '' }, plan = null, setWeek = true;
const chips = (k, list) => `<div class="chips">${list.map(([v, l]) => `<button class="chip ${String(o[k]) === String(v) ? 'on' : ''}" data-act="pgSet" data-k="${k}" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
A.pgOpen = () => { plan = null; openSheet(() => `${sheetHead('Trainingsplan erstellen')}
  <div class="sec" style="margin-top:4px">Ziel</div>${chips('goal', Object.entries(GOALS).map(([k, g]) => [k, g[0]]))}<div class="mute tiny" style="padding:6px 4px 0">${GOALS[o.goal][1]}</div>
  <div class="sec">Trainingstage pro Woche</div>${chips('days', [2, 3, 4, 5, 6].map(v => [v, v]))}
  <div class="sec">Zeit pro Training</div>${chips('min', [45, 60, 75, 90].map(v => [v, v + ' min']))}
  <div class="sec">Ausstattung</div>${chips('eq', [['g', 'Fitnessstudio'], ['k', 'Kurzhanteln'], ['b', 'Körpergewicht']])}
  <div class="sec">Schwerpunkt</div>${chips('focus', [['', 'Keiner'], ...GROUPS.filter(g => FOCUS[g]).map(g => [g, g])])}
  <button class="btn primary mt" data-act="pgBuild">Plan zusammenstellen</button>
  <div class="mute tiny" style="padding:0 4px">Der Plan entsteht nach festen Trainingsregeln direkt auf deinem Gerät. Du kannst danach alles ändern.</div>`); };
A.pgSet = d => { o[d.k] = ['days', 'min'].includes(d.k) ? +d.v : d.v; refreshSheet(); };
A.pgBuild = () => { plan = buildPlan(o); setWeek = true; openSheet(preview); };
const hasUse = id => S.workouts.some(w => w.entries.some(e => e.exId === id)) || S.plans.some(p => p.ex.includes(id));
function preview() {
  return `${sheetHead('Dein Vorschlag')}
    <div class="mute small mb">${GOALS[o.goal][0]} · ${o.days} Tage · ca. ${o.min} min. Tippe auf eine Übung, um sie gegen eine ähnliche zu tauschen.</div>
    ${plan.map((p, pi) => `<div class="card list" style="padding:12px 14px 2px"><div class="row between"><b>${esc(p.name)}</b><span class="mute small">${WD[p.day]}</span></div>
      ${p.items.map((it, i) => { const e = exById(it.ex), c = hasUse(it.ex) ? e.cfg : cfgFor(o.goal, it.slot), more = options(it.slot, o.eq).length > 1; return `<button class="li" data-act="pgSwap" data-p="${pi}" data-i="${i}" ${more ? '' : 'disabled'}><div class="t"><b>${esc(e.name)}</b><span>${c.sets} × ${c.repMin}–${c.repMax}</span></div>${more ? '<span class="mute small">tauschen</span>' : ''}</button>`; }).join('')}</div>`).join('')}
    <div class="card" style="padding:2px 16px"><div class="cfgrow"><span>Wochenplan ersetzen<small>Bisherige Zuordnung der Wochentage überschreiben. Deine alten Pläne bleiben erhalten.</small></span><button class="tgl ${setWeek ? 'on' : ''}" role="switch" aria-checked="${setWeek}" aria-label="Wochenplan ersetzen" data-act="pgWeek"><i></i></button></div></div>
    <button class="btn primary" data-act="pgSave">${icon('check')} Pläne anlegen</button>
    <div class="mute tiny" style="padding:0 4px">Sätze und Wiederholungen werden nur bei Übungen gesetzt, die du bisher nicht nutzt. Deine vorhandenen Einstellungen bleiben, wie sie sind.</div>`;
}
A.pgWeek = () => { setWeek = !setWeek; refreshSheet(); };
A.pgSwap = d => {
  const p = plan[+d.p], it = p.items[+d.i], l = options(it.slot, o.eq), used = new Set(p.items.map(x => x.ex)); let i = l.findIndex(e => e.id === it.ex);
  for (let t = 0; t < l.length; t++) { i = (i + 1) % l.length; if (!used.has(l[i].id)) { it.ex = l[i].id; return refreshSheet(); } }
  toast('Keine weitere passende Übung in diesem Training');
};
A.pgSave = async () => {
  if (setWeek && Object.keys(S.week).length && !(await ask('Deinen bisherigen Wochenplan durch den neuen ersetzen?', 'Ersetzen'))) return;
  const fresh = new Set(plan.flatMap(p => p.items.map(x => x.ex)).filter(id => !hasUse(id)));
  if (setWeek) S.week = {};
  plan.forEach((p, n) => {
    const np = { id: uid() + n, name: p.name, color: COLORS[(S.plans.length) % COLORS.length], ex: p.items.map(x => x.ex), ss: {} };
    S.plans.push(np); if (setWeek) S.week[p.day] = np.id;
    for (const it of p.items) if (fresh.has(it.ex)) { Object.assign(exById(it.ex).cfg, cfgFor(o.goal, it.slot)); fresh.delete(it.ex); }
  });
  save(); closeAllSheets(); render(); toast(`${plan.length} Pläne angelegt`);
};
