// Animierte Effekte für die Gamification (ohne Bibliotheken)
import { esc, icon, fk } from './util.js';

const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIER = { 1: ['#f0b47a', '#a8692f'], 2: ['#f1f5f9', '#94a3b8'], 3: ['#fde047', '#d97706'], 4: ['#a7f3d0', '#38bdf8'], 5: ['#f5d0fe', '#818cf8'] };
export const TIER_NAME = { 1: 'Bronze', 2: 'Silber', 3: 'Gold', 4: 'Platin', 5: 'Diamant' };

/** Abzeichen als SVG-Medaille: Sechseck (Bronze–Gold), Achteck mit Strahlen (Platin), Stern-Diamant (Diamant) */
const poly = (n, r, rot = -Math.PI / 2, r2) => Array.from({ length: n * (r2 ? 2 : 1) }, (_, i) => {
  const t = (Math.PI * 2 / (n * (r2 ? 2 : 1))) * i + rot, rr = r2 && i % 2 ? r2 : r;
  return (32 + rr * Math.cos(t)).toFixed(1) + ',' + (32 + rr * Math.sin(t)).toFixed(1);
}).join(' ');
export function badge(a, size = 64, { shine = true, delay = 0 } = {}) {
  const on = a.unlocked, t = a.tier || 1, [c1, c2] = on ? TIER[t] : [], id = 'b' + String(a.id).replace(/[^\w-]/g, '') + size;
  const shape = t === 5 ? poly(8, 29, -Math.PI / 2, 23) : t === 4 ? poly(8, 28, -Math.PI / 8) : poly(6, 28);
  const ico = a.secret && !on ? 'lock' : a.icon;
  const rays = on && t >= 4 ? `<g class="brays" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" opacity=".7">${Array.from({ length: 8 }, (_, i) => { const r = Math.PI / 4 * i; return `<path d="M${(32 + 30.5 * Math.cos(r)).toFixed(1)},${(32 + 30.5 * Math.sin(r)).toFixed(1)} L${(32 + 34 * Math.cos(r)).toFixed(1)},${(32 + 34 * Math.sin(r)).toFixed(1)}"/>`; }).join('')}</g>` : '';
  // Gesperrt: sanfter Fortschrittsrand entlang der Medaillenform (nicht bei geheimen Abzeichen)
  const prog = !on && !a.secret && a.goal ? Math.max(0, Math.min(1, (a.value || 0) / a.goal)) : 0;
  const stops = on ? `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` : '<stop offset="0" class="bk1"/><stop offset="1" class="bk2"/>';
  return `<svg class="badge ${on ? 'on t' + t : 'off'}" width="${size}" height="${size}" viewBox="-4 -4 72 72" aria-hidden="true"${delay ? ` style="--d:${delay}s"` : ''}>
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
      ${on && shine ? `<clipPath id="${id}c"><polygon points="${shape}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` : ''}</defs>
    ${rays}<polygon points="${shape}" fill="url(#${id})" class="${on ? 'bface' : 'bface0'}" stroke-width="2"/>
    ${prog > 0 ? `<polygon points="${shape}" fill="none" class="bprog" pathLength="100" stroke-dasharray="${(prog * 100).toFixed(1)} 100" stroke-width="2.6" stroke-linecap="round"/>` : ''}
    ${on ? `<polygon points="${t === 5 ? poly(8, 22, -Math.PI / 2, 17.5) : t === 4 ? poly(8, 21.5, -Math.PI / 8) : poly(6, 21.5)}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1.2"/><path d="M8,24 Q32,8 56,24 L56,14 Q32,-2 8,14 Z" fill="url(#${id}s)" opacity=".7"/>` : ''}
    ${on && shine ? `<g clip-path="url(#${id}c)"><rect class="bshine" x="-6" y="-10" width="22" height="84" fill="url(#${id}g)"/></g>` : ''}
    <g transform="translate(20 20)" class="bico" style="color:${on ? (t >= 4 ? '#0f1830' : '#1a1206') : 'var(--dim)'}">${icon(ico).replace('<svg ', '<svg width="24" height="24" ')}</g>
</svg>`;
}

/** Schwebende Anzeige, z. B. „+30 XP“ */
export function floatXP(n) {
  const el = document.createElement('div'); el.className = 'fx-xp'; el.textContent = `+${fk(n, 0)} XP`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 1600);
}

let queue = [], busy = false;
function next() {
  if (busy || !queue.length) return;
  busy = true; const f = queue.shift(); f(() => { busy = false; setTimeout(next, 250); });
}
/** Großes Overlay: Level-Aufstieg */
export function levelUp(level, title, rank, newRank) {
  queue.push(done => {
    const el = document.createElement('div'); el.className = 'fx-overlay';
    const c = rank ? rank.c : ['#a3e635', '#22d3ee'];
    el.innerHTML = `<div class="fx-card" style="--r1:${c[0]};--r2:${c[1]}"><div class="fx-ring"><span>${level}</span></div>
      <div class="fx-kicker">${level >= 100 ? 'Maximales Level!' : 'Level-Aufstieg!'}</div><div class="fx-title">${esc(title)}</div>
      ${newRank ? `<div class="fx-rank">Neuer Rang: ${esc(rank.name)}</div>` : ''}
      <div class="mute small">Du hast Level ${level}${level >= 100 ? ' von 100 – unfassbar' : ''} erreicht. Weiter so!</div><button class="btn primary sm mt">Stark!</button></div>`;
    const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 250); };
    el.addEventListener('click', close); document.body.appendChild(el);
    setTimeout(close, 5000);
  }); next();
}
/** Toast für ein freigeschaltetes Abzeichen */
export function achievementToast(a) {
  queue.push(done => {
    const el = document.createElement('div'); el.className = 'fx-ach';
    el.innerHTML = `${badge(a, 52)}<div><div class="fx-kicker">Erfolg freigeschaltet · ${TIER_NAME[a.tier]}</div><b>${esc(a.title)}</b><div class="mute small">${esc(a.desc)}</div></div>`;
    document.body.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 300); }, 3200);
  }); next();
}
/** Kurzes Banner bei neuem Rekord im Training */
export function prBanner(exName, kg) {
  queue.push(done => {
    const el = document.createElement('div'); el.className = 'fx-ach fx-pr';
    el.innerHTML = `<div class="fx-prico">${icon('up')}</div><div><div class="fx-kicker">Neuer Rekord!</div><b>${esc(exName)}</b><div class="mute small">Geschätztes 1RM jetzt ${fk(kg, 1)} kg</div></div>`;
    document.body.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 300); }, 2800);
  }); next();
}
