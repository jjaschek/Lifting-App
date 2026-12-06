// Spielkarte, Erfolge-Sheet und automatische Feiern
import { esc, fk, icon } from '../util.js';
import { S, save } from '../store.js';
import { A, openSheet, refreshSheet, sheetHead } from '../ui.js';
import { computeGame, XP_RULES, RANKS, rankOf, levelTitle, ACH_CATS, MAX_LEVEL } from '../game.js';
import { badge, levelUp, achievementToast, floatXP, TIER_NAME } from '../fx.js';

/** Fortschrittsring mit Einblend-Animation */
const ring = (frac, size, stroke, color, inner = '') => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
  return `<span class="gring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#262c39" stroke-width="${stroke}"/>
    <circle class="gring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--c:${c.toFixed(1)}"/></svg><span class="gring-in">${inner}</span></span>`;
};

const gradRing = (g, size, stroke, inner) => {
  const id = 'gr' + size, [a, b] = g.rank.c, frac = g.maxLevel ? 1 : (g.xp - g.levelStart) / (g.levelNext - g.levelStart);
  return ring(frac, size, stroke, `url(#${id})`, inner).replace('<circle cx', `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><circle cx`);
};
const xpLine = g => g.maxLevel ? `${fk(g.xp, 0)} XP · Maximales Level erreicht` : `${fk(g.xp - g.levelStart, 0)} / ${fk(g.levelNext - g.levelStart, 0)} XP bis Level ${g.level + 1}`;

export function gameCard() {
  const g = computeGame(), frac = g.maxLevel ? 1 : (g.xp - g.levelStart) / (g.levelNext - g.levelStart);
  const st = g.streaks.active;
  return `<button class="card gamecard" data-act="openAch" style="--r1:${g.rank.c[0]};--r2:${g.rank.c[1]}">
    <div class="row" style="gap:14px">
      ${gradRing(g, 64, 6, `<b>${g.level}</b>`)}
      <div class="grow" style="text-align:left">
        <div class="mute tiny" style="font-weight:700">LEVEL ${g.level}${g.maxLevel ? ' · MAX' : ''} · <span class="rankname">${g.rank.name.toUpperCase()}</span></div>
        <div style="font-size:18px;font-weight:800;letter-spacing:-.01em">${esc(g.title)}</div>
        <div class="xpbar rk"><i style="width:${(frac * 100).toFixed(1)}%"></i></div>
        <div class="mute tiny" style="margin-top:4px">${xpLine(g)}</div>
      </div>
      <div class="streak ${st ? 'on' : ''}"><span class="flame">${icon('flame', true)}</span><b>${st}</b><span class="tiny">${st === 1 ? 'Tag' : 'Tage'}</span></div>
    </div>
    <div class="quests">${g.quests.map(q => `<div class="quest ${q.done ? 'done' : ''}">${ring(q.frac, 30, 4, q.color, q.done ? icon('check') : '')}<span>${q.label}</span></div>`).join('')}
      <div class="quest"><span class="achcount">${g.unlocked}<small>/${g.ach.length}</small></span><span>Abzeichen</span></div></div>
  </button>`;
}

/** Leitfarbe je Stufe (Bronze … Diamant) für Zähler-Balken */
const TIER_COL = { 1: '#e2a06a', 2: '#cbd5e1', 3: '#facc15', 4: '#5eead4', 5: '#c4b5fd' };
let achCat = 'Alle';
/** Levelweg: Meilensteine bis Level 100 */
function levelRoad(g) {
  const stops = [1, 10, 25, 50, 75, 100], pct = L => (L - 1) / 99 * 100;
  const cur = g.level + (g.maxLevel ? 0 : (g.xp - g.levelStart) / (g.levelNext - g.levelStart));
  return `<div class="card road"><div class="row between"><b>Levelweg</b><span class="mute tiny">${g.level} / ${MAX_LEVEL}</span></div>
    <div class="roadbar"><i style="width:${pct(Math.min(cur, 100)).toFixed(2)}%;background:linear-gradient(90deg,${RANKS.map(r => r.c[0]).join(',')})"></i>
      ${stops.map(L => { const r = rankOf(L), on = g.level >= L; return `<span class="stop ${on ? 'on' : ''}" style="left:${pct(L)}%;--c:${r.c[0]}"></span>`; }).join('')}
      <span class="me" style="left:${pct(Math.min(cur, 100)).toFixed(2)}%"></span></div>
    <div class="roadranks">${RANKS.map(r => `<div class="${g.level >= r.min ? 'on' : ''}"><i style="background:linear-gradient(135deg,${r.c[0]},${r.c[1]})"></i><b>${r.name}</b><span>ab Lv ${r.min}</span></div>`).join('')}</div>
    <div class="mute tiny" style="margin-top:8px">Nächster Titel: <b style="color:var(--text)">${g.maxLevel ? '–' : esc(levelTitle(Math.min(MAX_LEVEL, (Math.floor((g.level - 1) / 5) + 1) * 5 + 1)))}</b>${g.maxLevel ? '' : ` ab Level ${Math.min(MAX_LEVEL, (Math.floor((g.level - 1) / 5) + 1) * 5 + 1)}`}</div></div>`;
}

A.openAch = () => { achCat = 'Alle'; openSheet(achSheet); };
A.achCat = d => { achCat = d.v; refreshSheet(); };
function achSheet() {
  const g = computeGame();
  const list = g.ach.filter(a => achCat === 'Alle' || (achCat === 'Freigeschaltet' ? a.unlocked : a.cat === achCat));
  const sorted = list.slice().sort((a, b) => (b.unlocked - a.unlocked) || (a.unlocked ? b.tier - a.tier : (b.value / b.goal) - (a.value / a.goal)));
  const tile = (label, cur, best) => `<div class="kpi"><span>${label}</span><b>${cur} <small>${cur === 1 ? 'Tag' : 'Tage'}</small></b><small>Rekord: ${best}</small></div>`;
  const tiers = [1, 2, 3, 4, 5].map(t => [t, g.ach.filter(a => a.tier === t && a.unlocked).length, g.ach.filter(a => a.tier === t).length]);
  const cats = ['Alle', 'Freigeschaltet', ...ACH_CATS];
  const catCount = c => c === 'Alle' ? g.ach.length : c === 'Freigeschaltet' ? g.unlocked : g.ach.filter(a => a.cat === c).length;
  return `${sheetHead('Level & Abzeichen')}
    <div class="achhead" style="--r1:${g.rank.c[0]};--r2:${g.rank.c[1]}">${gradRing(g, 96, 8, `<b style="font-size:30px">${g.level}</b>`)}
      <div><div class="mute tiny" style="font-weight:700">LEVEL ${g.level} · RANG <span class="rankname">${g.rank.name.toUpperCase()}</span></div><div style="font-size:22px;font-weight:850">${esc(g.title)}</div>
      <div class="mute small">${g.maxLevel ? `${fk(g.xp, 0)} XP · Maximales Level` : `${fk(g.xp, 0)} XP gesamt · noch ${fk(g.levelNext - g.xp, 0)} bis Level ${g.level + 1}`}</div></div></div>
    ${levelRoad(g)}
    <div class="sec">Serien</div>
    <div class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tile('Aktiv', g.streaks.active, g.bestActive)}${tile('Supplemente', g.streaks.supp, g.bestSupp)}${tile('Ernährung', g.streaks.log, g.bestLog)}</div>
    <div class="sec">Abzeichen · ${g.unlocked} von ${g.ach.length}</div>
    <div class="tiercount">${tiers.map(([t, n, all]) => `<div class="${n ? 'on' : ''}" style="--tc:${TIER_COL[t]}">${badge({ id: 'tc' + t, tier: t, icon: 'star', unlocked: n > 0 }, 34, { shine: false })}<b>${n}<small>/${all}</small></b><span>${TIER_NAME[t]}</span><i><u style="width:${all ? (n / all * 100).toFixed(0) : 0}%"></u></i></div>`).join('')}</div>
    <div class="catchips">${cats.map(c => `<button class="${achCat === c ? 'on' : ''}" data-act="achCat" data-v="${c}">${c} <small>${catCount(c)}</small></button>`).join('')}</div>
    <div class="achgrid">${sorted.map((a, i) => {
      const hide = a.secret && !a.unlocked;
      return `<div class="ach ${a.unlocked ? 'on' : ''} ${hide ? 'secret' : ''}">${badge(a, 60, { delay: a.unlocked ? +(.35 + Math.min(i, 14) * .09).toFixed(2) : 0 })}
      <b>${hide ? 'Geheim' : esc(a.title)}</b><span>${hide ? 'Wird verraten, sobald du es schaffst' : esc(a.desc)}</span>
      ${a.unlocked ? `<em class="t${a.tier}">${TIER_NAME[a.tier]}</em>` : hide ? `<em>${TIER_NAME[a.tier]}</em>` : `<em class="prog">${fk(Math.min(a.value, a.goal), a.goal < 10 && a.goal % 1 ? 1 : 0)} / ${fk(a.goal, a.goal % 1 ? 1 : 0)}</em>`}</div>`;
    }).join('') || '<div class="card empty ill-ach" style="grid-column:1/-1">Noch keine Abzeichen in dieser Kategorie.</div>'}</div>
    <details class="card mt"><summary><b>So sammelst du XP</b></summary><div class="list mt">${XP_RULES.map(([l, x]) => `<div class="li"><div class="t"><b style="font-weight:500">${l}</b></div><span class="v" style="color:var(--acc)">+${x}</span></div>`).join('')}</div>
      <div class="mute tiny mt">Bis Level 20 steigt der XP-Bedarf schnell, danach gleichmäßiger. Level 100 erreichst du nach etwa 300.000 XP – bei regelmäßigem Training und Tracking in rund 3–4 Jahren.</div></details>`;
}

/** Nach jeder Änderung prüfen, ob es etwas zu feiern gibt */
export function celebrate() {
  const g = computeGame();
  const seen = S.game;
  if (!seen) { S.game = { level: g.level, ach: g.ach.filter(a => a.unlocked).map(a => a.id), xp: g.xp }; save(); return; }
  let changed = false;
  if (g.xp > seen.xp) { const d = g.xp - seen.xp; if (d < 5000) floatXP(d); }
  if (g.xp !== seen.xp) { seen.xp = g.xp; changed = true; }
  if (g.level > seen.level) levelUp(g.level, g.title, g.rank, rankOf(seen.level).name !== g.rank.name);
  if (g.level !== seen.level) { seen.level = g.level; changed = true; }
  const fresh = g.ach.filter(a => a.unlocked && !seen.ach.includes(a.id));
  fresh.slice(0, 3).forEach(a => achievementToast(a));
  if (fresh.length) { seen.ach = seen.ach.concat(fresh.map(a => a.id)); changed = true; }
  if (changed) save();
}
