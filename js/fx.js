// Animierte Effekte für die Gamification (ohne Bibliotheken)
import { esc, icon, fk } from './util.js';

const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIER = { 1: ['#e0a96d', '#a8692f'], 2: ['#e5e9f0', '#9aa3b4'], 3: ['#fde047', '#d4a106'] };
export const TIER_NAME = { 1: 'Bronze', 2: 'Silber', 3: 'Gold' };

/** Abzeichen als SVG-Medaille (Sechseck) */
export function badge(a, size = 64) {
  const [c1, c2] = a.unlocked ? TIER[a.tier] : ['#2a303c', '#1d222d'], id = 'b' + a.id + size;
  const pts = [0, 1, 2, 3, 4, 5].map(i => { const t = Math.PI / 3 * i - Math.PI / 2; return (32 + 28 * Math.cos(t)).toFixed(1) + ',' + (32 + 28 * Math.sin(t)).toFixed(1); }).join(' ');
  return `<svg class="badge ${a.unlocked ? 'on' : ''}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <polygon points="${pts}" fill="url(#${id})" stroke="${a.unlocked ? 'rgba(255,255,255,.35)' : '#323949'}" stroke-width="2"/>
    <g transform="translate(20 20)" style="color:${a.unlocked ? '#1a1206' : '#5d6575'}">${icon(a.icon).replace('<svg ', '<svg width="24" height="24" ')}</g>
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
export function levelUp(level, title) {
  queue.push(done => {
    const el = document.createElement('div'); el.className = 'fx-overlay';
    el.innerHTML = `<div class="fx-card"><div class="fx-ring"><span>${level}</span></div>
      <div class="fx-kicker">Level-Aufstieg!</div><div class="fx-title">${esc(title)}</div>
      <div class="mute small">Du hast Level ${level} erreicht. Weiter so!</div><button class="btn primary sm mt">Stark!</button></div>`;
    const close = () => { el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 250); };
    el.addEventListener('click', close); document.body.appendChild(el);
    setTimeout(close, 4500);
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
