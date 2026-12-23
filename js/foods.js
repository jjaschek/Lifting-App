// Eigene Lebensmittel-Datenbanken auf dem Gerät (ohne Suche im Netz, auch offline):
//  · Produkte in Deutschland – wöchentlicher Auszug aus Open Food Facts (ODbL), einmal laden (ca. 11 MB), liegt in IndexedDB „lift-foods“
//  · Grundnahrungsmittel – Bundeslebensmittelschlüssel 4.0 (Max Rubner-Institut, CC BY 4.0), data/bls.json, gehört zur App
// Beide bleiben getrennt (die ODbL würde sonst für die Mischung gelten). Erzeugt von tools/foods/build.py.
import { fold } from './util.js';

const BASES = ['https://raw.githubusercontent.com/jjaschek/Lifting-App/food-data/', 'https://cdn.jsdelivr.net/gh/jjaschek/Lifting-App@food-data/'];
const INFO = 'lift.foods', MAGIC = '#lift-foods 1 ';
const pause = () => new Promise(r => setTimeout(r, 0));

// ---------- Speicher ----------
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open('lift-foods', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const d = r.result, t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => { d.close(); res(q.result); }; t.onerror = t.onabort = () => { d.close(); rej(t.error || new Error('Speicher')); }; };
  });
}
/** { v: Stand, n: Anzahl, bytes, t: geladen am } oder null */
export const foodsInfo = () => { try { return JSON.parse(localStorage.getItem(INFO)) || null; } catch (e) { return null; } };
const setInfo = x => { try { x ? localStorage.setItem(INFO, JSON.stringify(x)) : localStorage.removeItem(INFO); } catch (e) {} };

async function unpack(buf) {
  const s = new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')));
  const t = new TextDecoder('windows-1252').decode(await s.arrayBuffer());
  if (!t.startsWith(MAGIC)) throw new Error('Datei beschädigt');
  return t;
}
// ---------- Laden ----------
let prog = null;   // Fortschritt 0–1, null = kein Laden
export const foodsProgress = () => prog;
export const foodsSupported = () => typeof DecompressionStream !== 'undefined' && typeof indexedDB !== 'undefined';
/** Produktdatenbank laden bzw. aktualisieren; onProg wird bei Fortschritt aufgerufen. true = neuer Stand geladen */
export async function loadFoods(onProg = () => {}) {
  if (prog != null) return false;
  prog = 0; onProg();
  let last;
  try {
    for (const base of BASES) {
      try {
        const m = await fetch(base + 'meta.json', { cache: 'no-store' }); if (!m.ok) throw new Error('HTTP ' + m.status);
        const meta = await m.json(), have = foodsInfo();
        if (meta.format !== 1) throw new Error('Format');
        if (have && have.v === meta.v && have.bytes === meta.bytes) { setInfo({ ...have, t: Date.now() }); return false; }
        const r = await fetch(base + 'foods.tsv.gz?v=' + encodeURIComponent(meta.v)); if (!r.ok) throw new Error('HTTP ' + r.status);
        const parts = []; let got = 0, shown = 0;
        if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; prog = Math.min(.99, got / meta.bytes); if (prog - shown > .02) { shown = prog; onProg(); } } }
        else parts.push(new Uint8Array(await r.arrayBuffer()));
        const buf = await new Blob(parts).arrayBuffer(), t = await unpack(buf);   // erst prüfen, dann den alten Stand ersetzen
        await idb('readwrite', s => s.put(buf, 'db'));
        txt = t; vocab = null; setInfo({ v: meta.v, n: meta.n, bytes: meta.bytes, t: Date.now() });
        return true;
      } catch (e) { last = e; }
    }
    throw last;
  } finally { prog = null; onProg(); }
}
export async function dropFoods() { txt = null; vocab = null; setInfo(null); try { await idb('readwrite', s => s.delete('db')); } catch (e) {} }

let txt = null, opening = null, vocab = null;
/** Text der Datenbank (beim ersten Zugriff entpackt) oder null */
async function text() {
  if (txt || !foodsInfo()) return txt;
  return opening = opening || (async () => {
    try { const b = await idb('readonly', s => s.get('db')); if (!b) throw new Error('fehlt'); txt = await unpack(b); }
    catch (e) { setInfo(null); }   // vom System gelöscht oder beschädigt → neu laden anbieten
    opening = null; return txt;
  })();
}
export const warmFoods = () => { text().catch(() => {}); bls().catch(() => {}); };

// ---------- Produkte ----------
/** Code ohne führende Nullen ↔ übliche Schreibweise (EAN-8 bzw. EAN-13) */
const bare = c => String(c).replace(/\D/g, '').replace(/^0+/, '');
const full = c => c.padStart(c.length <= 8 ? 8 : 13, '0');
const nz = s => s === '' || s == null ? null : +s;
function toProd(line) {
  const [code, name, brand, kcal, p, c, sug, f, bad, fib, salt, serv, odd] = line.split('\t'), F = nz(f), B = nz(bad), C = full(code);
  const n = { kcal: nz(kcal), p: nz(p), c: nz(c), sug: nz(sug), f: F, good: F != null && B != null ? Math.round(Math.max(0, F - B) * 10) / 10 : null, bad: B, fib: nz(fib) };
  if (salt !== '') n.salt = +salt;
  return { key: 'off:' + C, code: C, name, brand, n, serving: +serv > 0 ? +serv : null, full: true, ...(odd ? { odd: true } : {}) };
}
export async function foodByCode(code) {
  const t = await text(), c = bare(code); if (!t || c.length < 5) return null;
  const i = t.indexOf('\n' + c + '\t'); if (i < 0) return null;
  return toProd(t.slice(i + 1, t.indexOf('\n', i + 1)));
}
const CLS = { a: '[aàáâãäåæ]e?', o: '[oòóôõöø]e?', u: '[uùúûü]e?', e: '[eèéêë]', i: '[iìíîï]', c: '[cç]', n: '[nñ]', s: 's', y: '[yýÿ]' };
/** Suchmuster, das direkt im Originaltext ä/ae/a, ß/ss usw. gleich behandelt (passend zu fold()) */
const rxOf = tok => tok.replace(/ss|./g, ch => ch === 'ss' ? '(?:ss|ß)' : CLS[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const toks = q => [...new Set(fold(q).split(/[\s,;]+/).map(t => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%!]+$/gu, '')).filter(Boolean))];
function rank(T, phrase, name, brand, i) {
  const n = fold(name), b = fold(brand); let s = -i * .06 - n.length * .12;
  if (n === phrase) s += 30; else if (n.startsWith(phrase)) s += 12;
  const words = new Set((n + ' ' + b).split(/[^\p{L}\p{N}%!]+/u));
  for (const t of T) s += words.has(t) ? 7 : new RegExp('(?:^|[^\\p{L}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(n + ' ' + b) ? 4 : 0;
  return s;
}
/** Kurze Wörter („ei“, „ja“) nur am Wortanfang, sonst passt fast alles */
const hasStart = (h, x) => { for (let i = h.indexOf(x); i >= 0; i = h.indexOf(x, i + 1)) if (!i || !/[\p{L}\p{N}]/u.test(h[i - 1])) return true; return false; };
/** Treffer in der Reihenfolge der Beliebtheit; läuft in Häppchen, damit die Oberfläche flüssig bleibt */
async function scan(t, T, alive, max = 220) {
  const rx = new RegExp(rxOf(T.slice().sort((a, b) => b.length - a.length)[0]), 'gi'), out = [], STEP = 3e6;
  let from = t.indexOf('\n', t.indexOf('\n') + 1) + 1;
  while (from < t.length && out.length < max) {
    let to = Math.min(t.length, from + STEP); to = to < t.length ? t.indexOf('\n', to) + 1 : to;
    const part = t.slice(from, to); let m; rx.lastIndex = 0;
    while (out.length < max && (m = rx.exec(part))) {
      const a = part.lastIndexOf('\n', m.index) + 1, e = part.indexOf('\n', m.index), line = part.slice(a, e), [, name, brand] = line.split('\t', 3), h = fold(name + ' ' + brand);
      if (T.every(x => x.length > 2 ? h.includes(x) : hasStart(h, x))) out.push([line, name, brand]);
      rx.lastIndex = Math.max(e, m.index + 1);
    }
    from = to; await pause(); if (!alive()) return null;
  }
  return out;
}
/** Abstand zweier Wörter (vertauschte Nachbarn = 1 Fehler), bricht oberhalb von max ab */
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c.push(v); if (v < lo) lo = v; }
    if (lo > max) return 9; p2 = p; p = c;
  }
  return p[b.length];
}
function correct(t, tok) {
  if (tok.length < 4 || /\d/.test(tok)) return tok;
  vocab = vocab || t.slice(t.indexOf('\n') + 1, t.indexOf('\n', t.indexOf('\n') + 1)).split(' ');
  if (vocab.some(w => w.startsWith(tok))) return tok;
  let best = tok, bd = tok.length >= 8 ? 3 : 2;   // häufige Wörter stehen vorn und gewinnen bei Gleichstand
  for (const w of vocab) { const d = dist(tok, w, bd - 1); if (d < bd) { bd = d; best = w; if (d === 1) break; } }
  return best;
}
/** { list, fix } – fix = korrigierter Suchbegriff, falls erst damit etwas gefunden wurde. null = veraltet (alive() ist false) */
export async function searchProducts(q, alive = () => true, limit = 40) {
  const t = await text(); let T = toks(q), fix = ''; if (!t || !T.length || T.join('').length < 2) return { list: [], fix };
  let hits = await scan(t, T, alive); if (!hits) return null;
  if (hits.length < 5) {   // auch falsch geschriebene Einträge gibt es – bei wenigen Treffern die Korrektur mitsuchen
    const C = T.map(x => correct(t, x));
    if (C.join(' ') !== T.join(' ')) { const more = await scan(t, C, alive); if (!more) return null; if (more.length > hits.length) { fix = C.join(' '); T = C; hits = more.concat(hits); } }
  }
  const phrase = T.join(' '), seen = new Set(), list = [];
  for (const [, line] of hits.map(([l, n, b], i) => [rank(T, phrase, n, b, i) - (l.endsWith('!') ? 10 : 0), l]).sort((a, b) => b[0] - a[0])) {
    const p = toProd(line), k = fold(p.name + '|' + p.brand) + '|' + p.n.kcal; if (seen.has(k)) continue;   // gleiche Packung mit mehreren Codes
    seen.add(k); list.push(p); if (list.length >= limit) break;
  }
  return { list, fix };
}

// ---------- Grundnahrungsmittel (BLS) ----------
const BK = ['kcal', 'p', 'c', 'sug', 'f', 'bad', 'fib', 'salt', 'kal', 'ca', 'mg', 'fe', 'zn', 'vc', 'vd', 'vb12'];
let blsRows = null, blsGet = null;
async function bls() {
  if (blsRows) return blsRows;
  return blsGet = blsGet || fetch('./data/bls.json').then(r => { if (!r.ok) throw new Error('BLS'); return r.json(); })
    .then(j => blsRows = j.rows.map(r => { const h = fold(r[1]); return { r, h, j: h.replace(/[^\p{L}\p{N}%]+/gu, '') }; })).finally(() => { blsGet = null; });
}
function blsProd(r) {
  const n = {}; BK.forEach((k, i) => { if (r[i + 2] != null) n[k] = r[i + 2]; else if (i < 7) n[k] = null; });
  n.good = n.f != null && n.bad != null ? Math.round(Math.max(0, n.f - n.bad) * 10) / 10 : null;
  return { key: 'bls:' + r[0], code: '', name: r[1], brand: 'Grundnahrungsmittel', n, serving: null, full: true };
}
/** Alltagswörter und häufige Schreibfehler → Bezeichnung im BLS (gefaltet) */
const SYN = [[/^(ei|eier)$/, 'huhnerei'], [/^hanchen/, 'hahnchen'], [/^jogurt/, 'joghurt'], [/^magerquark$/, 'speisequarkmagerstufe']];
const syn = t => SYN.reduce((a, [r, x]) => a.replace(r, x), t);
/** Vergleicht auch ohne Leerzeichen („Haferflocken“ findet „Hafer Flocken“). Einfache Lebensmittel zuerst. */
export async function searchBasics(q, limit = 5) {
  const T = toks(q).map(syn); if (!T.length || T.join('').length < 3) return [];
  let rows; try { rows = await bls(); } catch (e) { return []; }
  const jq = T.join(''), out = [];
  for (const x of rows) {
    if (!T.every(t => x.j.includes(t))) continue;
    const first = x.h.split(/[\s,]/)[0];
    out.push([(x.j === jq ? 40 : 0) + (first === T[0] ? 14 : x.j.startsWith(jq) ? 12 : x.h.includes(' ' + T[0]) ? 3 : 0) + (/ roh$/.test(x.h) ? 4 : 0) - x.h.length * .25 - (x.h.match(/,/g) || []).length * 2, x.r]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => blsProd(x[1]));
}
