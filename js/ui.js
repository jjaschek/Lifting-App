// Oberflächen-Bausteine: Aktionen, Sheets (Bottom Sheets), Zahlenblock, Toast, Diagramm-Container
import { $, esc, fk, fs, num, r2, icon } from './util.js';
import { hydrateMedia } from './media.js';

export let render = () => {};
export function setRender(f) { render = f; }
/** Alle Klick-Aktionen (data-act="name") landen hier */
export const A = {};

let toastT;
/** Kurze Meldung; optional mit Knopf: toast('…', { label: 'Rückgängig', act: 'importUndo' }) */
export function toast(msg, opt = null) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  if (opt && opt.label && opt.act) { const b = document.createElement('button'); b.dataset.act = opt.act; b.textContent = opt.label; t.appendChild(b); }
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), opt?.ms || (opt ? 7000 : 2400));
}

// ---- Sheet-Stapel: mehrere Sheets übereinander (z. B. Zahlenblock über Lebensmittel) ----
const stack = [];
let lastFocus = null;
export const topSheet = () => stack[stack.length - 1];
/** Fokus ins Sheet (Bildschirmleser), ohne ein Eingabefeld zu aktivieren */
function focusSheet() { const sh = $('#sheet'); if (sh && !sh.contains(document.activeElement)) try { sh.focus({ preventScroll: true }); } catch (e) {} }
export function openSheet(view, opts = {}) {
  if (!stack.length) lastFocus = document.activeElement;
  stack.push({ view, ...opts });
  showTop();
  focusSheet();
  requestAnimationFrame(() => $('#modal').classList.add('open'));
}
function showTop() {
  const t = topSheet(), m = $('#modal'), sh = $('#sheet');
  if (!t) { m.classList.remove('open'); m.hidden = true; sh.innerHTML = ''; return; }
  sh.className = 'sheet ' + (t.cls || '');
  sh.innerHTML = '<div class="grab"></div>' + t.view();
  // Barrierefreiheit: Dialog mit Titel-Bezug
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.tabIndex = -1;
  const h = sh.querySelector('.sh-h b, .np-t, .ask-t');
  if (h) { h.id = 'shTitle'; sh.setAttribute('aria-labelledby', 'shTitle'); } else sh.removeAttribute('aria-labelledby');
  m.hidden = false;
  if (t.mounted) t.mounted(sh);
  hydrateMedia(sh);
}
export function refreshSheet() { if (stack.length) { const sh = $('#sheet'), y = sh.scrollTop; showTop(); sh.scrollTop = y; } }
export function closeSheet() {
  const t = stack.pop();
  showTop();
  if (stack.length) focusSheet();
  else if (lastFocus && document.contains(lastFocus) && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} lastFocus = null; }
  if (t && t.onClose) t.onClose();
}
export function closeAllSheets() { while (stack.length) closeSheet(); }
export const sheetHead = (title, extra = '') => `<div class="sh-h"><b>${esc(title)}</b><div class="row">${extra}<button class="ic" data-act="closeSheet" aria-label="Schließen">${icon('x')}</button></div></div>`;
A.closeSheet = () => closeSheet();

/** Bestätigungsdialog als Sheet (statt confirm(), das in manchen Umgebungen blockiert ist) */
export function ask(msg, ok = 'OK', danger = false) {
  return new Promise(res => {
    let yes = false;
    openSheet(() => `<p class="ask-t" style="font-size:17px;font-weight:600;margin:6px 2px 18px">${esc(msg)}</p>
      <div class="grid2"><button class="btn sm" data-act="closeSheet">Abbrechen</button>
      <button class="btn sm ${danger ? '' : 'primary'}" style="${danger ? 'background:var(--warn);color:#2a0606' : ''}" data-act="askYes">${esc(ok)}</button></div>`,
      { yes: () => { yes = true; }, onClose: () => res(yes) });
  });
}
A.askYes = () => { const t = topSheet(); t && t.yes && t.yes(); closeSheet(); };

/** Eigener Zahlenblock – funktioniert unabhängig von der iPhone-Tastatur */
export function numpad({ title, value, unit = '', dec = true, steps = [], onOk, max = 5, raw = false, note = null }) {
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
    text: () => s || '0',
    note: () => note ? note(num(s)) : '',
    ok() { if (raw) { closeSheet(); onOk(s); return; } const v = s === '' ? null : num(s); closeSheet(); onOk(isNaN(v) ? null : v); },
  };
  openSheet(() => `<div class="np-t">${esc(title)}</div>
    <div class="np-v" aria-live="polite"><b class="np-n" style="font-weight:inherit">${esc(s || '0')}</b><span>${esc(unit)}</span></div>
    ${note ? `<div class="np-note">${np.note()}</div>` : ''}
    ${steps.length ? `<div class="np-steps">${steps.map(x => `<button data-act="npStep" data-v="${x}">${x > 0 ? '+' : '−'}${fk(Math.abs(x))}</button>`).join('')}</div>` : ''}
    <div class="np-k">${['1', '2', '3', '4', '5', '6', '7', '8', '9', dec ? ',' : '', '0', '⌫'].map(k => k ? `<button data-act="npKey" data-k="${k}">${k}</button>` : '<span></span>').join('')}</div>
    <div class="grid2"><button class="btn sm" data-act="closeSheet">Abbrechen</button><button class="btn sm primary" data-act="npOk">Übernehmen</button></div>`,
    { np, cls: 'np-sheet' });
}
// Nur die Anzeige aktualisieren (bleibt als aria-live-Bereich bestehen, Bildschirmleser sagen den Wert an)
function npShow() { const np = topSheet().np, n = document.querySelector('#sheet .np-n'); if (n) n.textContent = np.text(); else refreshSheet(); const h = document.querySelector('#sheet .np-note'); if (h) h.innerHTML = np.note(); }
A.npKey = d => { topSheet().np.key(d.k); npShow(); };
A.npStep = d => { topSheet().np.step(+d.v); npShow(); };
A.npOk = () => topSheet().np.ok();

// ---- Diagramme: Platzhalter rendern, nach dem Einfügen mit echter Breite zeichnen ----
let charts = {};
export function chart(id, fn) { charts[id] = fn; return `<div class="chart" data-chart="${id}"></div>`; }
export function resetCharts() { charts = {}; }
// Einzeichnen-Animation nur, wenn ein Diagramm neu erscheint oder sich die Daten geändert haben –
// nicht bei jedem Neuzeichnen derselben Ansicht (z. B. nach einem Klick).
let drawn = {};
const sig = h => h.replace(/id="[^"]*"|url\(#[^)]*\)/g, '');
export function mountCharts(root = document) {
  const seen = {};
  root.querySelectorAll('[data-chart]').forEach(el => {
    const id = el.dataset.chart, fn = charts[id]; if (!fn) return;
    try {
      const h = fn(Math.max(240, el.clientWidth)), g = sig(h);
      el.classList.toggle('ch-anim', drawn[id] !== g); seen[id] = g; el.innerHTML = h;
    } catch (e) { console.error(e); el.innerHTML = ''; }
  });
  drawn = seen;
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
