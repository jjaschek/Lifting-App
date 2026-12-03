// Eigene Bilder/GIFs pro Übung – nur lokal im Gerät (IndexedDB), nicht im Repository und nicht im Backup.
const DB = 'lift-media', STORE = 'img';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(STORE, mode), st = t.objectStore(STORE), q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
}
const urls = {};
export async function getUrl(id) {
  if (urls[id]) return urls[id];
  const blob = await tx('readonly', st => st.get(id));
  if (!blob) return null;
  return (urls[id] = URL.createObjectURL(blob));
}
/** Bild speichern. GIFs bleiben unverändert (Animation), Fotos werden auf max. 700 px verkleinert. */
export async function putImage(id, file) {
  let blob = file;
  if (!/gif/i.test(file.type) && /^image\//.test(file.type)) {
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 700 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)) || file;
    } catch (e) { blob = file; }
  }
  await tx('readwrite', st => st.put(blob, id));
  if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
}
export async function delImage(id) {
  await tx('readwrite', st => st.delete(id));
  if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
}
/** Alle <img data-media="…"> im Bereich mit dem gespeicherten Bild füllen */
export function hydrateMedia(root = document) {
  root.querySelectorAll('img[data-media]:not([src])').forEach(async img => {
    try { const u = await getUrl(img.dataset.media); if (u) img.src = u; } catch (e) {}
  });
}
