// Apple Watch (nur iOS-App): Was die Uhr braucht (watchData) und was sie zurückgibt (applyWatch).
// Die Uhr trainiert auch ohne iPhone. Alles kommt mit fester Kennung an und zählt deshalb nur einmal.
import { S, save, exById, planFor, dayTotals, goalsFor, suppShown, suppOn, waterOn, scaleN } from './store.js';
import { dk, addDays } from './util.js';
import { render } from './ui.js';
import { buildActive, liveQueue, liveExs, liveCatalog, applyLive, workoutFromOps, endActive, measured } from './views/train.js';
import { ownList, dishEntry, MEALS } from './views/food.js';
import { groupFoods } from './foodtypes.js';
import { ACT, anyCardioCalc, bwOn } from './energy.js';

/** Kohlenhydrate, Fett und Ballaststoffe, soweit bekannt */
const macros = n => Object.fromEntries(['c', 'f', 'fib'].filter(k => Number.isFinite(n[k]) && n[k] >= 0).map(k => [k, n[k]]));
/** Selbst angelegte Lebensmittel nach Typ, Nährwerte je 100 g; `last` = Rang unter den zuletzt benutzten */
function watchFoods() {
  const rank = new Map(S.food.recent.map((k, i) => [k, i])), ok = v => Number.isFinite(v) && v >= 0;
  return groupFoods(ownList().filter(f => f.key && f.name && ok(f.n?.kcal))).flatMap(([, group, fs]) => fs.slice(0, 300).map(f => ({ key: f.key, name: String(f.name), group, kcal: f.n.kcal, p: ok(f.n.p) ? f.n.p : 0, ...macros(f.n),
    ...(ok(f.serving) && f.serving > 0 ? { serving: f.serving } : {}), ...(rank.has(f.key) ? { last: rank.get(f.key) } : {}) })));
}
/** Gerichte mit Werten je Portion */
function watchDishes() {
  return S.dishes.filter(x => x.items?.length && x.portions > 0).map(x => ({ x, n: dishEntry(x, 1).n })).filter(({ n }) => Number.isFinite(n.kcal)).slice(0, 200)
    .map(({ x, n }) => ({ key: x.id, name: String(x.name), group: 'Gerichte', kcal: n.kcal, p: Number.isFinite(n.p) ? n.p : 0, ...macros(n), dish: true })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
/** Mahlzeiten-Vorlagen: Summe aller Lebensmittel und was drin ist */
function watchTpls() {
  const sum = (x, k) => x.items.reduce((a, it) => a + (Number.isFinite(it.n?.[k]) ? it.n[k] : 0), 0);
  return S.templates.filter(x => x.items?.length).slice(0, 200).map(x => ({ key: x.id, name: String(x.name), group: 'Vorlagen', kcal: sum(x, 'kcal'), p: sum(x, 'p'), c: sum(x, 'c'), f: sum(x, 'f'), fib: sum(x, 'fib'), tpl: true,
    parts: x.items.slice(0, 30).map(it => it.portions > 0 && it.dish ? `${it.name}, ${String(it.portions).replace('.', ',')} Port.` : it.quick || !(it.g > 0) ? String(it.name) : `${it.name}, ${Math.round(it.g)} g`) })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
/** Pläne mit fertigen Satzvorschlägen und der heutige Stand */
export function watchData() {
  const day = dk(), week = {}, keep = S.active, plans = [];
  for (let i = 0; i < 7; i++) { const k = dk(addDays(new Date(), i)), p = planFor(k); if (p) week[k] = p.id; }   // damit die Uhr den Tagesplan auch ohne iPhone kennt
  try {
    for (const p of S.plans) {
      const a = buildActive(p.id); if (!a.entries.length) continue;
      S.active = a;   // liveQueue() arbeitet immer am laufenden Training
      plans.push({ id: p.id, name: p.name, color: p.color || '#a3e635', queue: liveQueue(), exs: liveExs(), entries: JSON.stringify({ entries: a.entries, deload: !!a.deload }) });
    }
  } finally { S.active = keep; }
  const t = dayTotals(day), g = goalsFor(day), on = suppOn(day), r = x => Math.round(x || 0);
  return { plans, week, catalog: liveCatalog(), foods: [...watchFoods(), ...watchDishes(), ...watchTpls()], today: { day, kcal: r(t.kcal), kcalGoal: r(g.kcal), p: r(t.p), pGoal: r(g.p), c: r(t.c), cGoal: r(g.c), f: r(t.f), fGoal: r(g.f), fib: r(t.fib), fibGoal: r(g.fib), water: waterOn(day), waterGoal: r(S.settings.waterGoal), supps: suppShown(day).map(x => ({ id: x.id, label: x.label, on: !!on[x.id] })) } };
}

const ofEntry = (e, id) => e.id === id || String(e.id).startsWith(id + '~');
const okDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
/** Auf der Uhr eingetragenes Essen. Eine Vorlage wird wie auf dem iPhone zu einzelnen Einträgen (Kennung~Nr.).
 *  Wurde das Lebensmittel, Gericht oder die Vorlage inzwischen gelöscht, bleibt es mit den Werten der Uhr als Schnelleintrag erhalten. */
function addFood(x) {
  const dish = x.kind === 'dish', tpl = x.kind === 'tpl', g = Math.round(x.g * 10) / 10, f = dish ? S.dishes.find(d => d.id === x.sid && d.items?.length && d.portions > 0) : tpl ? S.templates.find(t => t.id === x.sid && t.items?.length) : S.food.foods[x.sid], log = S.food.log[x.day] = S.food.log[x.day] || [], meal = MEALS.some(m => m[0] === x.meal) ? x.meal : 's';
  if (log.some(e => ofEntry(e, x.id))) return;
  if (!f) { log.push({ id: x.id, meal, quick: true, name: x.name || 'Essen', g: 100, n: { kcal: Math.max(0, +x.kcal || 0), p: Math.max(0, +x.p || 0), c: Math.max(0, +x.c || 0), f: Math.max(0, +x.f || 0), fib: Math.max(0, +x.fib || 0) } }); return; }
  if (tpl) { f.items.forEach((it, i) => log.push({ ...it, n: { ...it.n }, id: `${x.id}~${i}`, meal })); return; }
  if (dish) { log.push({ id: x.id, meal, ...dishEntry(f, x.portions) }); return; }
  log.push({ id: x.id, meal, key: x.sid, name: f.name, brand: f.brand, g, n: scaleN(f.n, g), ...(x.portions > 0 ? { portions: x.portions } : {}) });
  S.food.recent = [x.sid, ...S.food.recent.filter(k => k !== x.sid)].slice(0, 40);
}
const okTime = t => t > 1.5e12 && t < Date.now() + 6e5;
/** Training, das auf der Uhr gestartet wurde → wie ein hier gestartetes; null, wenn es unbrauchbar ist */
function fromWatch(s) {
  let d; try { d = JSON.parse(s.entries); } catch (e) { return null; }
  if (!Array.isArray(d?.entries) || !okTime(s.start)) return null;
  const entries = d.entries.filter(e => e && Array.isArray(e.sets));
  return entries.length === d.entries.length && entries.every(e => exById(e.exId)) ? { id: s.wid, start: s.start, planId: s.planId || null, entries, ...(d.deload ? { deload: true } : {}) } : null;
}
/** Trainings und Einträge der Uhr übernehmen. Ergebnis: was erledigt ist (die App löscht es erst nach dem Speichern)
 *  und was die Uhr schon selbst in Apple Health eingetragen hat. */
export function applyWatch({ sessions = [], items = [] } = {}) {
  const out = { wids: [], items: [], health: [], n: 0 };
  for (const s of sessions.slice().sort((a, b) => a.start - b.start)) {
    const f = s.finish, ops = Array.isArray(s.ops) ? s.ops : [];
    if (S.workouts.some(w => w.id === s.wid)) { if (f || s.foreign) out.wids.push(s.wid); continue; }
    if (s.foreign && S.active?.id !== s.wid) {
      if (f?.discard) { out.wids.push(s.wid); continue; }
      if (S.active && !f) continue;              // hier läuft schon etwas: warten, bis die Uhr fertig ist
      const a = fromWatch(s); if (!a) { out.wids.push(s.wid); continue; }
      if (f) { const w = workoutFromOps(a, ops, f.at, f); if (w) { S.workouts.push(w); if (f.saved) out.health.push(w.id); } out.wids.push(s.wid); out.n++; continue; }
      S.active = a; out.n++;
    }
    if (S.active?.id !== s.wid) { if (f) out.wids.push(s.wid); continue; }
    out.n += applyLive(ops);
    if (f) { const w = endActive(f.at, f, f.discard); if (w && f.saved) out.health.push(w.id); out.wids.push(s.wid); out.n++; }
  }
  for (const x of items) {
    out.items.push(x.id); if (S.watchSeen.includes(x.id)) continue;
    S.watchSeen.push(x.id); S.watchSeen = S.watchSeen.slice(-200); out.n++;
    if (x.kind === 'cardio' && okTime(x.start) && x.min > 0) {
      const km = x.km > 0 ? Math.round(x.km * 100) / 100 : 0, base = { id: x.id, type: x.type, start: x.start, min: Math.max(1, Math.round(x.min)), kcal: 0, ...measured(x) };
      const kmh = km ? Math.round(km / (x.min / 60) * 10) / 10 : 0;
      S.cardio.push(x.type === 'treadmill' ? { ...base, kmh, incline: 0, km } : x.type === 'run' ? { ...base, kmh, km } : { ...base, type: ACT[x.type] || x.type === 'kickbox' ? x.type : 'walk', level: 'normal', km: 0, ...(km && ACT[x.type]?.dist ? { dist: km } : {}) });
      const c = S.cardio.at(-1); if (!c.kcal) c.kcal = anyCardioCalc(c, bwOn(dk(new Date(c.start)))).kcal;
      if (x.saved) out.health.push(x.id);
    } else if (x.kind === 'water' && okDay(x.day)) S.food.water[x.day] = Math.max(0, Math.min(20000, waterOn(x.day) + (+x.ml || 0)));
    else if (x.kind === 'supp' && okDay(x.day)) { const o = S.food.supp[x.day] = S.food.supp[x.day] || {}; if (x.on) o[x.sid] = true; else delete o[x.sid]; }
    else if (x.kind === 'food' && okDay(x.day) && x.g > 0 && x.g <= 5000) addFood(x);
    else if (x.kind === 'dish' && okDay(x.day) && x.portions > 0 && x.portions <= 100) addFood(x);
    else if (x.kind === 'tpl' && okDay(x.day)) addFood(x);
    else if (x.kind === 'foodDel' && x.sid && S.food.log[x.day]) S.food.log[x.day] = S.food.log[x.day].filter(e => !ofEntry(e, x.sid));
    else if (x.kind === 'stats') { const w = S.workouts.find(w => w.id === x.wid); if (w) Object.assign(w, measured(x)); }
  }
  if (out.n) { save(); if (document.getElementById('modal').hidden) render(); }
  return out;
}
