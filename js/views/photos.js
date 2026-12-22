// Fortschrittsfotos: liegen nur auf dem Gerät (IndexedDB „lift-media“) und werden nie mit Freunden geteilt
import { uid, dk, fromKey, icon, esc } from '../util.js';
import { S, save } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, ask, toast } from '../ui.js';
import { putImage, delImage } from '../media.js';

const POSES = [['front', 'Vorne'], ['side', 'Seite'], ['back', 'Hinten']];
const dt = k => fromKey(k).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const sorted = () => S.photos.slice().sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id));
const img = (p, h) => `<img data-media="${esc(p.id)}" alt="Fortschrittsfoto ${dt(p.d)}" style="width:100%;height:${h}px;object-fit:cover;border-radius:12px;background:var(--card2)">`;
let pose = 'front', cmp = [];
export function photosCard() {
  const l = sorted();
  return `<div class="card"><h3>Fortschrittsfotos</h3>
    ${l.length ? `<div class="phgrid">${l.slice(0, 6).map(p => `<button class="plainbtn" data-act="phOpen" data-id="${esc(p.id)}">${img(p, 130)}<span class="mute tiny">${dt(p.d)} · ${POSES.find(x => x[0] === p.pose)?.[1] || ''}</span></button>`).join('')}</div>` : '<div class="mute small mb">Mach alle paar Wochen ein Foto bei gleichem Licht und gleicher Pose – so siehst du Veränderungen, die die Waage nicht zeigt.</div>'}
    <div class="${l.length > 1 ? 'grid2' : ''} mt"><button class="btn sm" data-act="phAdd">${icon('plus')} Foto hinzufügen</button>${l.length > 1 ? '<button class="btn sm" data-act="phCompare">Vergleichen</button>' : ''}</div>
    ${l.length > 6 ? `<button class="morehints" data-act="phAll">Alle ${l.length} Fotos ansehen</button>` : ''}
    <div class="mute tiny mt">Fotos bleiben auf diesem Gerät und werden nie mit Freunden geteilt. Ist „Bilder mitsichern“ an, stecken sie auch in deiner Backup-Datei.</div></div>`;
}
A.phAdd = () => openSheet(() => `${sheetHead('Foto hinzufügen')}
  <div class="seg">${POSES.map(([k, l]) => `<button class="${pose === k ? 'on' : ''}" data-act="phPose" data-v="${k}">${l}</button>`).join('')}</div>
  <label class="btn primary">Foto aufnehmen oder auswählen<input type="file" id="photoIn" accept="image/*" hidden></label>`);
A.phPose = d => { pose = d.v; refreshSheet(); };
document.addEventListener('change', async e => {
  if (e.target.id !== 'photoIn' || !e.target.files[0]) return;
  const f = e.target.files[0], id = 'photo-' + uid(); e.target.value = '';
  if (f.size > 40e6) return toast('Datei ist zu groß (max. 40 MB)');
  try { await putImage(id, f, 1280); S.photos.push({ id, d: dk(), pose }); save(); closeSheet(); render(); toast('Foto gespeichert'); }
  catch (err) { toast('Foto konnte nicht gespeichert werden'); }
});
A.phAll = () => openSheet(() => `${sheetHead('Fortschrittsfotos')}<div class="phgrid">${sorted().map(p => `<button class="plainbtn" data-act="phOpen" data-id="${esc(p.id)}">${img(p, 130)}<span class="mute tiny">${dt(p.d)}</span></button>`).join('')}</div>`);
A.phOpen = d => openSheet(() => { const p = S.photos.find(x => x.id === d.id); return p ? `${sheetHead(dt(p.d))}<img data-media="${esc(p.id)}" alt="Fortschrittsfoto" style="width:100%;border-radius:14px"><button class="btn danger mt" data-act="phDel" data-id="${esc(p.id)}">${icon('trash')} Foto löschen</button>` : ''; });
A.phDel = async d => {
  if (!(await ask('Foto löschen? Das lässt sich nicht rückgängig machen.', 'Löschen', true))) return;
  S.photos = S.photos.filter(p => p.id !== d.id); save(); await delImage(d.id).catch(() => {}); closeSheet(); refreshSheet(); render();
};
A.phCompare = () => {
  const l = sorted(), same = l.filter(p => p.pose === l[0].pose), a = same.length > 1 ? same : l;
  cmp = [a[a.length - 1].id, a[0].id];
  openSheet(() => {
    const [x, y] = cmp.map(i => S.photos.find(p => p.id === i)), days = x && y ? Math.round((fromKey(y.d) - fromKey(x.d)) / 864e5) : 0;
    const strip = i => `<div class="chips phstrip">${sorted().reverse().map(p => `<button class="chip ${cmp[i] === p.id ? 'on' : ''}" data-act="phPick" data-i="${i}" data-id="${esc(p.id)}">${dt(p.d)} · ${POSES.find(q => q[0] === p.pose)?.[1] || ''}</button>`).join('')}</div>`;
    return `${sheetHead('Vergleichen')}<div class="grid2">${[x, y].map(p => p ? `<div>${img(p, 280)}<div class="small" style="text-align:center;margin-top:6px;font-weight:650">${dt(p.d)}</div></div>` : '<div></div>').join('')}</div>
      <div class="mute small" style="text-align:center;margin:8px 0">${Math.abs(days)} Tage Abstand</div>
      <div class="mute small" style="font-weight:700">Links</div>${strip(0)}<div class="mute small mt" style="font-weight:700">Rechts</div>${strip(1)}`;
  });
};
A.phPick = d => { cmp[+d.i] = d.id; refreshSheet(); };
