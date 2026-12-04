// Einstieg: Navigation, Ereignisse, Rendern
import { $, icon } from './util.js';
import { S } from './store.js';
import { A, setRender, resetCharts, mountCharts, unlockAudio, closeSheet, toast } from './ui.js';
import { hydrateMedia } from './media.js';
import { onImageFile } from './exsheets.js';
import './anim.js';
import { syncSupps } from './push.js';
import { celebrate } from './views/gameui.js';
import './views/review.js';
import { applyTheme } from './theme.js';
import { pullSteps } from './insights.js';
applyTheme();
import * as train from './views/train.js';
import * as plan from './views/plan.js';
import * as food from './views/food.js';
import * as stats from './views/stats.js';
import * as more from './views/more.js';

const TABS = [['train', 'Training', 'dumbbell', train], ['plan', 'Plan', 'cal', plan], ['food', 'Ernährung', 'food', food], ['stats', 'Statistik', 'chart', stats], ['more', 'Mehr', 'dots', more]];
const qTab = new URLSearchParams(location.search).get('tab');
let tab = S.active ? 'train' : (qTab || sessionStorage.getItem('lift.tab') || 'train');
if (qTab) history.replaceState(null, '', location.pathname);
if (!TABS.some(t => t[0] === tab)) tab = 'train';

$('nav').innerHTML = TABS.map(([k, l, ic]) => `<button data-tab="${k}">${icon(ic)}${l}</button>`).join('');

let celT;
function render() {
  const t = TABS.find(x => x[0] === tab), mod = t[3];
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#title').textContent = mod.title();
  resetCharts();
  $('#main').innerHTML = mod.view();
  mountCharts($('#main'));
  hydrateMedia($('#main'));
  train.tick();
  clearTimeout(celT); celT = setTimeout(() => { try { celebrate(); } catch (e) { console.error(e); } }, 450);
}
setRender(render);

// ---- Ereignisse (Event-Delegation) ----
document.addEventListener('click', e => {
  unlockAudio();
  if (e.target.id === 'modal') { closeSheet(); return; }
  const t = e.target.closest('[data-act],[data-tab]'); if (!t) return;
  if (t.dataset.tab) {
    if (!document.getElementById('modal').hidden) return;
    tab = t.dataset.tab; try { sessionStorage.setItem('lift.tab', tab); } catch (x) {}
    render(); window.scrollTo(0, 0); return;
  }
  const fn = A[t.dataset.act];
  if (fn) { e.preventDefault(); fn({ ...t.dataset }, t, e); }
});
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.in; if (k && A[k]) A[k](e.target.value, e.target); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const k = e.target.dataset && e.target.dataset.enter;
  if (k && A[k]) { e.preventDefault(); A[k]({}, e.target); }
  else if (e.target.id === 'exQ') { const b = document.querySelector('#exList [data-act="exPick"], #exList [data-act="exNew"]'); b && b.click(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'importIn' && e.target.files[0]) { more.importFile(e.target.files[0]); e.target.value = ''; }
  if (e.target.id === 'imgIn') onImageFile(e.target);
});
window.addEventListener('lift-save-failed', () => toast('Speichern fehlgeschlagen – bitte Backup exportieren'));
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => mountCharts($('#main')), 150); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkUpdate(); syncSupps(); stepSync(); } });
syncSupps();
function stepSync() { pullSteps().then(n => { if (n > 0 && document.getElementById('modal').hidden) render(); }); }
setTimeout(stepSync, 800);

// ---- Updates: iOS lässt die App im Hintergrund weiterlaufen, daher selbst auf neue Versionen prüfen ----
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { v } = await r.json();
    if (!v || v === more.VERSION) return;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update().catch(() => {});
    const busy = S.active || !document.getElementById('modal').hidden;
    const tried = sessionStorage.getItem('lift.upd') === v;
    if (!busy && !tried) { sessionStorage.setItem('lift.upd', v); location.reload(); }
    else showUpdateBar(v);
  } catch (e) {}
}
function showUpdateBar(v) {
  if (document.getElementById('updbar')) return;
  const b = document.createElement('button');
  b.id = 'updbar'; b.className = 'updbar'; b.textContent = `Update auf Lift ${v} verfügbar – tippen zum Neuladen`;
  b.onclick = () => { sessionStorage.setItem('lift.upd', v); location.reload(); };
  document.body.appendChild(b);
}
setTimeout(checkUpdate, 1500);
setInterval(train.tick, 250);

render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
