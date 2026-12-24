// Einstieg: Navigation, Ereignisse, Rendern
import { $, icon } from './util.js';
// store.js lädt den Zustand asynchron (IndexedDB, top-level await): alle folgenden Module – und damit
// Theme, Push-/Schritte-Abgleich, Feiern und das erste Rendern – laufen erst nach dem Laden
import * as store from './store.js';
import { S } from './store.js';
import { A, setRender, resetCharts, mountCharts, unlockAudio, closeSheet, toast } from './ui.js';
import { hydrateMedia } from './media.js';
import { onImageFile } from './exsheets.js';
import './anim.js';
import { syncSupps } from './push.js';
import { celebrate } from './views/gameui.js';
import './views/review.js';
import { applyTheme } from './theme.js';
import { setTab, page, setPage, foldCards } from './nav.js';
import { pullSteps } from './insights.js';
import { handleFriendLink, pollMessages, updateBadge, openChatFromUrl } from './views/friends.js';
import { publish, linkPush } from './social.js';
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

$('#back').innerHTML = icon('chevL');
let celT, celRev = -1;
function render() {
  const t = TABS.find(x => x[0] === tab), mod = t[3];
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  setTab(tab); if (S.active) setPage('train', '');
  $('#title').textContent = mod.title(); $('#back').hidden = !page();
  resetCharts();
  $('#main').innerHTML = mod.view();
  if (mod.folds?.()) foldCards($('#main'));
  mountCharts($('#main'));
  updateBadge();
  hydrateMedia($('#main'));
  train.tick();
  // Feiern (XP/Level/Abzeichen) nur prüfen, wenn sich seit der letzten Prüfung Daten geändert haben
  if (store.rev !== celRev) { clearTimeout(celT); celT = setTimeout(() => { if (store.rev === celRev) return; try { celebrate(); } catch (e) { console.error(e); } celRev = store.rev; }, 450); }
}
setRender(render);

// ---- Ereignisse (Event-Delegation) ----
document.addEventListener('click', e => {
  unlockAudio();
  if (e.target.id === 'modal') { closeSheet(); return; }
  const t = e.target.closest('[data-act],[data-tab]'); if (!t) return;
  if (t.dataset.tab) {
    if (!document.getElementById('modal').hidden) return;
    if (tab === t.dataset.tab) setPage(tab, '');   // Tipp auf den offenen Tab: zurück zur Startseite
    tab = t.dataset.tab; try { sessionStorage.setItem('lift.tab', tab); } catch (x) {}
    render(); document.body.scrollTo(0, 0); return;
  }
  const fn = A[t.dataset.act];
  if (fn) { e.preventDefault(); fn({ ...t.dataset }, t, e); }
});
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.in; if (k && A[k]) A[k](e.target.value, e.target); });
document.addEventListener('keydown', e => {
  const modal = document.getElementById('modal');
  if (modal && !modal.hidden) {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Tab') {   // Fokus im Sheet halten
      const f = [...document.querySelectorAll('#sheet button:not([disabled]), #sheet input, #sheet select, #sheet textarea, #sheet [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
      if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); } }
      return;
    }
  }
  if (e.key !== 'Enter') return;
  const k = e.target.dataset && e.target.dataset.enter;
  if (k && A[k]) { e.preventDefault(); A[k]({}, e.target); }
  else if (e.target.id === 'exQ') { const b = document.querySelector('#exList [data-act="exPick"], #exList [data-act="exNew"]'); b && b.click(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'importIn' && e.target.files[0]) { more.importFile(e.target.files[0]); e.target.value = ''; }
  if (e.target.id === 'imgIn') onImageFile(e.target);
});
// Speichern fehlgeschlagen: dauerhafter roter Hinweis, bis wieder erfolgreich gespeichert wurde
window.addEventListener('lift-external-change', () => toast('Daten wurden in einem anderen Fenster geändert', { label: 'Neu laden', act: 'reloadApp', ms: 12000 }));
A.reloadApp = () => location.reload();
window.addEventListener('lift-save-failed', () => {
  if (document.getElementById('savebar')) return;
  const b = document.createElement('div');
  b.id = 'savebar'; b.className = 'savebar'; b.setAttribute('role', 'alert');
  b.innerHTML = `<span>Speichern fehlgeschlagen – Speicher voll. Bitte jetzt ein Backup exportieren.</span><button class="btn sm" data-act="export">Backup exportieren</button>`;
  document.body.appendChild(b);
});
window.addEventListener('lift-save-ok', () => { const b = document.getElementById('savebar'); if (b) b.remove(); toast('Wieder gespeichert'); });
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => mountCharts($('#main')), 150); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkUpdate(); syncSupps(); stepSync(); socialSync(); } else publish(false, true).catch(() => {}); });
// Freunde: Freundes-Link aus der Adresse verarbeiten, eigenen Stand teilen (nur bei Änderung, gedrosselt)
function socialSync() { publish().catch(() => {}); linkPush().catch(() => {}); pollMessages(true); }
setTimeout(() => { handleFriendLink(); openChatFromUrl(); socialSync(); }, 1200);
setInterval(() => pollMessages(), 60000);   // solange Lift offen ist: jede Minute nach neuen Nachrichten sehen
addEventListener('hashchange', () => handleFriendLink());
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
// Letztes Schreiben beim Schließen kam nicht mehr in der App-Datenbank an (nur ohne localStorage-Spiegel möglich)
if (store.lostWrite) setTimeout(() => toast('Die letzten Eingaben vor dem Schließen wurden eventuell nicht gespeichert – bitte kurz prüfen.', { ms: 9000 }), 700);
// iOS 26 (als App vom Home-Bildschirm): Safari meldet die Bildschirmhöhe teils zu kurz (z. B. nach der Tastatur).
// Dann bleibt unten ein Streifen frei und unten fixierte Elemente sitzen zu hoch. Abhilfe ohne Nachmessen
// (sonst Rückkopplung → Springen): Im Vollbild-App-Modus wird die feste Bildschirmhöhe verwendet und
// Tab-Leiste, Pausen-Timer, Hinweise und Fenster werden von OBEN aus positioniert – der obere Rand stimmt immer.
const fitViewport = () => {
  const r = document.documentElement, forced = +(r.dataset.vfixTest || 0);   // vfixTest nur für Tests
  const solo = forced || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const portrait = matchMedia('(orientation: portrait)').matches, sw = screen.width || 0, sh = screen.height || 0;
  const realW = portrait ? Math.min(sw, sh) : Math.max(sw, sh), realH = forced || (portrait ? Math.max(sw, sh) : Math.min(sw, sh));
  const full = forced || (solo && realH > 0 && Math.abs(innerWidth - realW) <= 2);  // nur Vollbild (kein Split View)
  const h = full ? Math.round(realH) + 'px' : '';
  if (r.style.getPropertyValue('--appH') !== h) { if (h) r.style.setProperty('--appH', h); else r.style.removeProperty('--appH'); }
  r.classList.toggle('vfix', !!full);
};
window.fitViewport = fitViewport;
addEventListener('orientationchange', () => setTimeout(fitViewport, 300));
matchMedia('(orientation: portrait)').addEventListener?.('change', fitViewport);
fitViewport();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
