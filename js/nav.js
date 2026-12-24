// Navigation in die Tiefe: Unterseiten je Tab, Menüzeilen und aufklappbare Bereiche
// Startseiten zeigen nur das Tägliche; alles Weitere liegt genau eine Ebene tiefer.
import { esc, icon } from './util.js';
import { A, render } from './ui.js';

let tab = 'train';
const subs = {}, tops = {};               // offene Unterseite und Scrollposition der Startseite je Tab
export const curTab = () => tab;
export const setTab = t => { tab = t; };
/** Offene Unterseite, z. B. '' (Startseite), 'steps' oder 'training/ex' */
export const page = (t = tab) => subs[t] || '';
export const setPage = (t, p) => { subs[t] = p || ''; };
export function go(p, t = tab) {
  if (!page(t)) tops[t] = document.body.scrollTop;
  setPage(t, p); render(); document.body.scrollTo(0, 0);
}
/** Eine Ebene zurück; false, wenn die Startseite schon offen ist */
export function back() {
  const p = page(); if (!p) return false;
  const up = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  setPage(tab, up); render(); document.body.scrollTo(0, up ? 0 : tops[tab] || 0);
  return true;
}
A.go = d => go(d.p);
A.back = () => back();

/** Menüzeile zu einer Unterseite (p) oder Aktion (act) */
export const row = ({ p, act, ic, t, s = '', v = '', dot = '', x = '' }) => `<button class="li navrow" data-act="${act || 'go'}" ${p ? `data-p="${esc(p)}"` : ''} ${x}>${dot ? `<span class="dot" style="--pc:${dot}"></span>` : ic ? `<span class="nic">${icon(ic)}</span>` : ''}<div class="t"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div>${v ? `<span class="nv">${v}</span>` : ''}${icon('chevR')}</button>`;
export const rows = list => `<div class="card list navlist">${list.filter(Boolean).join('')}</div>`;

/** Aufklappbarer Bereich; der Inhalt wird nur im offenen Zustand erzeugt */
const open = {};
export const isOpen = (id, def = false) => open[id] ?? def;
export const setOpen = (id, v = true) => { open[id] = v; };
export function fold(id, title, info, body, { def = false, extra = '' } = {}) {
  const o = isOpen(id, def);
  return `<div class="card fold ${o ? 'open' : ''}" data-fold="${esc(id)}"><div class="fh"><button class="ft" data-act="fold" data-id="${esc(id)}" data-o="${o ? 1 : ''}" aria-expanded="${o}"><b>${title}</b>${info ? `<span>${info}</span>` : ''}<i class="chv"></i></button>${extra}</div>${o ? `<div class="fb">${body()}</div>` : ''}</div>`;
}
A.fold = d => { open[d.id] = !d.o; render(); };

/** Karten mit Überschrift auf einer Unterseite einklappen; die erste bleibt offen */
export function foldCards(root) {
  let first = true;
  root.querySelectorAll(':scope > .card, :scope > .exprog > .card').forEach(c => {
    const h = c.querySelector(':scope > h3, :scope > .row:first-child > h3'); if (!h) return;
    const id = page() + '|' + h.textContent.split(' · ')[0].trim(), o = isOpen(id, first); first = false;
    c.classList.add('fc'); c.classList.toggle('shut', !o);
    Object.assign(h.dataset, { act: 'foldCard', id, o: o ? 1 : '' });
    h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', o);
  });
}
A.foldCard = d => { open[d.id] = !d.o; render(); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.act === 'foldCard') { e.preventDefault(); e.target.click(); } });

// Vom linken Rand nach rechts wischen = zurück (wie in iOS-Apps)
let sx = null;
document.addEventListener('pointerdown', e => { sx = e.isPrimary && e.clientX < 26 && page() && document.getElementById('modal').hidden ? { x: e.clientX, y: e.clientY } : null; });
document.addEventListener('pointerup', e => { const s = sx; sx = null; if (s && e.clientX - s.x > 70 && Math.abs(e.clientY - s.y) < 60) back(); });
document.addEventListener('pointercancel', () => { sx = null; });
