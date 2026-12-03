// Oberflächen-Bausteine: Aktionen, Sheets (Bottom Sheets), Zahlenblock, Toast, Diagramm-Container
import { $, esc, fk, fs, num, r2, icon } from './util.js';
import { hydrateMedia } from './media.js';

export let render = () => {};
export function setRender(f) { render = f; }
/** Alle Klick-Aktionen (data-act="name") landen hier */
export const A = {};

let toastT;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

// ---- Sheet-Stapel: mehrere Sheets übereinander (z. B. Zahlenblock über Lebensmittel) ----
const stack = [];
export const topSheet = () => stack[stack.length - 1];
export function openSheet(view, opts = {}) {
  stack.push({ view, ...opts });
  showTop();
  requestAnimationFrame(() => $('#modal').classList.add('open'));
}
function showTop() {
  const t = topSheet(), m = $('#modal'), sh = $('#sheet');
  if (!t) { m.classList.remove('open'); m.hidden = true; sh.innerHTML = ''; return; }
  sh.className = 'sheet ' + (t.cls || '');
  sh.innerHTML = '<div class="grab"></div>' + t.view();
  m.hidden = false;
  if (t.mounted) t.mounted(sh);
  hydrateMedia(sh);
}
export function refreshSheet() { if (stack.length) { const sh = $('#sheet'), y = sh.scrollTop; showTop(); sh.scrollTop = y; } }
export function closeSheet() {
  const t = stack.pop();
  showTop();
  if (t && t.onClose) t.onClose();
}
export function closeAllSheets() { while (stack.length) closeSheet(); }
export const sheetHead = (title, extra = '') => `<div class="sh-h"><b>${esc(title)}</b><div class="row">${extra}<button class="ic" data-act="closeSheet" aria-label="Schließen">${icon('x')}</button></div></div>`;
A.closeSheet = () => closeSheet();

/** Bestätigungsdialog als Sheet (statt confirm(), das in manchen Umgebungen blockiert ist) */
export function ask(msg, ok = 'OK', danger = false) {
  return new Promise(res => {
    let yes = false;
    openSheet(() => `<p style="font-size:17px;font-weight:600;margin:6px 2px 18px">${esc(msg)}</p>
      <div class="grid2"><button class="btn sm" data-act="closeSheet">Abbrechen</button>
      <button class="btn sm ${danger ? '' : 'primary'}" style="${danger ? 'background:var(--warn);color:#2a0606' : ''}" data-act="askYes">${esc(ok)}</button></div>`,
      { yes: () => { yes = true; }, onClose: () => res(yes) });
  });
}
A.askYes = () => { const t = topSheet(); t && t.yes && t.yes(); closeSheet(); };

/** Eigener Zahlenblock – funktioniert unabhängig von der iPhone-Tastatur */
export function numpad({ title, value, unit = '', dec = true, steps = [], onOk, max = 5, raw = false }) {
  let s = (value === null || value === undefined || value === '') ? '' : String(value).replace('.', ',');
  let fresh = true;
  const np = {
    key(k) {
      if (k === '⌫') { s = fresh ? '' : s.slice(0, -1); }
      else if (k === ',') { if (fresh || !s) s = '0,'; else if (!s.includes(',')) s += ','; }
      else {
        if (fresh || (s === '0' && !raw)) s = k;
        else { const [a, b] = s.split(','); if ((b !== undefined && b.length >= 2) || (b === undefined && a.length >= max)) return; s += k; }
      }
      fresh = false;
    },
    step(x) { const v = Math.max(0, r2((num(s) || 0) + x)); s = fs(v); fresh = false; },
    ok() { if (raw) { closeSheet(); onOk(s); return; } const v = s === '' ? null : num(s); closeSheet(); onOk(isNaN(v) ? null : v); },
  };
  openSheet(() => `<div class="np-t">${esc(title)}</div>
    <div class="np-v">${esc(s || '0')}<span>${esc(unit)}</span></div>
    ${steps.length ? `<div class="np-steps">${steps.map(x => `<button data-act="npStep" data-v="${x}">${x > 0 ? '+' : '−'}${fk(Math.abs(x))}</button>`).join('')}</div>` : ''}
    <div class="np-k">${['1', '2', '3', '4', '5', '6', '7', '8', '9', dec ? ',' : '', '0', '⌫'].map(k => k ? `<button data-act="npKey" data-k="${k}">${k}</button>` : '<span></span>').join('')}</div>
    <div class="grid2"><button class="btn sm" data-act="closeSheet">Abbrechen</button><button class="btn sm primary" data-act="npOk">Übernehmen</button></div>`,
    { np, cls: 'np-sheet' });
}
A.npKey = d => { topSheet().np.key(d.k); refreshSheet(); };
A.npStep = d => { topSheet().np.step(+d.v); refreshSheet(); };
A.npOk = () => topSheet().np.ok();

// ---- Diagramme: Platzhalter rendern, nach dem Einfügen mit echter Breite zeichnen ----
let charts = {};
export function chart(id, fn) { charts[id] = fn; return `<div class="chart" data-chart="${id}"></div>`; }
export function resetCharts() { charts = {}; }
export function mountCharts(root = document) {
  root.querySelectorAll('[data-chart]').forEach(el => {
    const fn = charts[el.dataset.chart]; if (!fn) return;
    try { el.innerHTML = fn(Math.max(240, el.clientWidth)); } catch (e) { console.error(e); el.innerHTML = ''; }
  });
}

// ---- Ton für den Pausentimer (muss durch eine Berührung freigeschaltet werden) ----
let ac;
export function unlockAudio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
export function beep() {
  if (!ac) return;
  try {
    [0, .22, .44].forEach(t => {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
      const s = ac.currentTime + t; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.35, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + .16); o.start(s); o.stop(s + .18);
    });
  } catch (e) {}
}
