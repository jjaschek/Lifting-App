// Hell/Dunkel-Modus
import { S } from './store.js';
const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
export function applyTheme() {
  const t = S.settings.theme || 'dark', light = t === 'light' || (t === 'auto' && mq && mq.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', light ? '#f4f5f8' : '#0a0c10');
}
if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);
