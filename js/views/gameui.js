// Spielkarte, Erfolge-Sheet und automatische Feiern
import { esc, fk, icon } from '../util.js';
import { S, save } from '../store.js';
import { A, openSheet, sheetHead } from '../ui.js';
import { computeGame, XP_RULES } from '../game.js';
import { badge, levelUp, achievementToast, floatXP, TIER_NAME } from '../fx.js';

/** Fortschrittsring mit Einblend-Animation */
const ring = (frac, size, stroke, color, inner = '') => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac)));
  return `<span class="gring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#262c39" stroke-width="${stroke}"/>
    <circle class="gring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--c:${c.toFixed(1)}"/></svg><span class="gring-in">${inner}</span></span>`;
};

export function gameCard() {
  const g = computeGame(), frac = (g.xp - g.levelStart) / (g.levelNext - g.levelStart);
  const st = g.streaks.active;
  return `<button class="card gamecard" data-act="openAch">
    <div class="row" style="gap:14px">
      ${ring(frac, 64, 6, 'url(#gl)', `<b>${g.level}</b>`).replace('<svg ', '<svg ').replace('<circle cx', '<defs><linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a3e635"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><circle cx')}
      <div class="grow" style="text-align:left">
        <div class="mute tiny" style="font-weight:700">LEVEL ${g.level}</div>
        <div style="font-size:18px;font-weight:800;letter-spacing:-.01em">${esc(g.title)}</div>
        <div class="xpbar"><i style="width:${(frac * 100).toFixed(1)}%"></i></div>
        <div class="mute tiny" style="margin-top:4px">${fk(g.xp - g.levelStart, 0)} / ${fk(g.levelNext - g.levelStart, 0)} XP bis Level ${g.level + 1}</div>
      </div>
      <div class="streak ${st ? 'on' : ''}"><span class="flame">${icon('flame', true)}</span><b>${st}</b><span class="tiny">${st === 1 ? 'Tag' : 'Tage'}</span></div>
    </div>
    <div class="quests">${g.quests.map(q => `<div class="quest ${q.done ? 'done' : ''}">${ring(q.frac, 30, 4, q.color, q.done ? icon('check') : '')}<span>${q.label}</span></div>`).join('')}
      <div class="quest"><span class="achcount">${g.unlocked}<small>/${g.ach.length}</small></span><span>Erfolge</span></div></div>
  </button>`;
}

A.openAch = () => openSheet(() => {
  const g = computeGame(), frac = (g.xp - g.levelStart) / (g.levelNext - g.levelStart);
  const sorted = g.ach.slice().sort((a, b) => (b.unlocked - a.unlocked) || (a.unlocked ? b.tier - a.tier : (b.value / b.goal) - (a.value / a.goal)));
  const tile = (label, cur, best) => `<div class="kpi"><span>${label}</span><b>${cur} <small>${cur === 1 ? 'Tag' : 'Tage'}</small></b><small>Rekord: ${best}</small></div>`;
  return `${sheetHead('Erfolge')}
    <div class="achhead">${ring(frac, 96, 8, '#a3e635', `<b style="font-size:30px">${g.level}</b>`)}
      <div><div class="mute tiny" style="font-weight:700">LEVEL ${g.level}</div><div style="font-size:22px;font-weight:850">${esc(g.title)}</div>
      <div class="mute small">${fk(g.xp, 0)} XP gesamt · noch ${fk(g.levelNext - g.xp, 0)} bis Level ${g.level + 1}</div></div></div>
    <div class="sec">Serien</div>
    <div class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tile('Aktiv', g.streaks.active, g.bestActive)}${tile('Supplemente', g.streaks.supp, g.bestSupp)}${tile('Ernährung', g.streaks.log, g.bestLog)}</div>
    <div class="sec">Abzeichen · ${g.unlocked} von ${g.ach.length}</div>
    <div class="achgrid">${sorted.map(a => `<div class="ach ${a.unlocked ? 'on' : ''}">${badge(a, 60)}
      <b>${esc(a.title)}</b><span>${esc(a.desc)}</span>
      ${a.unlocked ? `<em>${TIER_NAME[a.tier]}</em>` : `<div class="xpbar sm"><i style="width:${Math.min(100, a.value / a.goal * 100).toFixed(0)}%"></i></div><em>${fk(Math.min(a.value, a.goal), a.goal < 20 ? 0 : 0)} / ${fk(a.goal, 0)}</em>`}</div>`).join('')}</div>
    <details class="card mt"><summary><b>So sammelst du XP</b></summary><div class="list mt">${XP_RULES.map(([l, x]) => `<div class="li"><div class="t"><b style="font-weight:500">${l}</b></div><span class="v" style="color:var(--acc)">+${x}</span></div>`).join('')}</div></details>`;
});

/** Nach jeder Änderung prüfen, ob es etwas zu feiern gibt */
export function celebrate() {
  const g = computeGame();
  const seen = S.game;
  if (!seen) { S.game = { level: g.level, ach: g.ach.filter(a => a.unlocked).map(a => a.id), xp: g.xp }; save(); return; }
  let changed = false;
  if (g.xp > seen.xp) { const d = g.xp - seen.xp; if (d < 5000) floatXP(d); }
  if (g.xp !== seen.xp) { seen.xp = g.xp; changed = true; }
  if (g.level > seen.level) levelUp(g.level, g.title);
  if (g.level !== seen.level) { seen.level = g.level; changed = true; }
  const fresh = g.ach.filter(a => a.unlocked && !seen.ach.includes(a.id));
  fresh.slice(0, 3).forEach(a => achievementToast(a));
  if (fresh.length) { seen.ach = seen.ach.concat(fresh.map(a => a.id)); changed = true; }
  if (changed) save();
}
