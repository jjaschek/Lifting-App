// Eigene Bilder/GIFs pro Übung – lokal im Gerät (IndexedDB), nicht im Repository; optional im Backup (Base64).
const DB = 'lift-media', STORE = 'img', BAK = 'bak';   // bak: beim letzten Import überschriebene Bilder ({ blob } bzw. { blob: null } = war leer)
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => { for (const s of [STORE, BAK]) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; res(d); };   // künftige Upgrades nicht blockieren
    r.onerror = () => { dbp = null; rej(r.error); };
    r.onblocked = () => { dbp = null; rej(new Error('lift-media blockiert – ein älteres Lift-Fenster ist noch geöffnet')); };
  });
  return dbp;
}
async function tx(mode, fn, store = STORE) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(store, mode), st = t.objectStore(store), q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
}
const urls = {};
export async function getUrl(id) {
  if (urls[id]) return urls[id];
  const blob = await tx('readonly', st => st.get(id));
  if (!blob) return null;
  return (urls[id] = URL.createObjectURL(blob));
}
/** Bild speichern. GIFs bleiben unverändert (Animation), Fotos werden auf max. 700 px (Fortschrittsfotos 1280 px) verkleinert. */
export async function putImage(id, file, max = 700) {
  let blob = file;
  if (!/gif/i.test(file.type) && /^image\//.test(file.type)) {
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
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

// ---- Backup: Bilder als Base64 exportieren und wiederherstellen ----
const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
/** Alle gespeicherten Bilder: [{ id, data: 'data:image/…;base64,…' }] */
export async function exportImages() {
  const d = await db();
  const items = await new Promise((res, rej) => {
    const out = [], t = d.transaction(STORE, 'readonly'), q = t.objectStore(STORE).openCursor();
    q.onsuccess = () => { const c = q.result; if (c) { out.push({ id: c.key, blob: c.value }); c.continue(); } };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
  });
  const list = [];
  for (const x of items) if (typeof x.id === 'string' && x.blob instanceof Blob) { try { list.push({ id: x.id, data: await toDataUrl(x.blob) }); } catch (e) {} }
  return list;
}
const IMG_RE = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const drop = id => { if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; } };
/** Sicherung der beim Import überschriebenen Bilder löschen */
export async function clearImageBackup() { await tx('readwrite', st => st.clear(), BAK).catch(() => {}); }
/** Import rückgängig: überschriebene Bilder zurückschreiben, neu hinzugekommene entfernen. Gibt die Anzahl zurück. */
export async function restoreImageBackup() {
  const d = await db();
  const n = await new Promise((res, rej) => {
    const t = d.transaction([STORE, BAK], 'readwrite'), img = t.objectStore(STORE), bak = t.objectStore(BAK), q = bak.openCursor(); let c = 0;
    q.onsuccess = () => { const k = q.result; if (!k) return; const v = k.value; if (v && v.blob instanceof Blob) img.put(v.blob, k.key); else img.delete(k.key); drop(k.key); c++; k.continue(); };
    t.oncomplete = () => res(c); t.onerror = () => rej(t.error);
  });
  await tx('readwrite', st => st.clear(), BAK).catch(() => {});
  return n;
}
/** Bilder aus einem Backup zurückschreiben. Ungültige Einträge werden übersprungen. Gibt die Anzahl zurück.
 *  Vorher: Sicherung des letzten Imports verwerfen; je Bild den bisherigen Stand sichern (für „Import rückgängig“). */
export async function importImages(list) {
  await clearImageBackup();
  if (!Array.isArray(list)) return 0;
  let n = 0;
  for (const x of list.slice(0, 2000)) {
    const m = x && typeof x.id === 'string' && x.id.length < 100 && typeof x.data === 'string' && x.data.length < 20e6 && IMG_RE.exec(x.data);
    if (!m) continue;
    try {
      const bin = atob(m[2].replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: m[1] }), d = await db();
      await new Promise((res, rej) => {   // alter Stand → bak (nur der erste je Bild), neues Bild → img, in einer Transaktion
        const t = d.transaction([STORE, BAK], 'readwrite'), img = t.objectStore(STORE), bak = t.objectStore(BAK), g = img.get(x.id), h = bak.getKey(x.id);
        h.onsuccess = () => { if (h.result === undefined) bak.put({ blob: g.result instanceof Blob ? g.result : null }, x.id); img.put(blob, x.id); };   // g ist hier schon fertig (Reihenfolge)
        t.oncomplete = res; t.onerror = () => rej(t.error);
      });
      drop(x.id);
      n++;
    } catch (e) {}
  }
  return n;
}
