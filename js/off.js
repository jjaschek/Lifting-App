// Anbindung an Open Food Facts (freie Lebensmitteldatenbank, Lizenz ODbL)
// Limits laut Doku: ca. 10 Suchen und 15 Produktabfragen pro Minute → Suche nur auf Knopfdruck.
import { MICRO } from './store.js';
const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,serving_size,quantity';

const val = (n, k) => { const v = n[k + '_100g']; return (v === undefined || v === null || v === '' || isNaN(+v)) ? null : +v; };

/** Mikronährstoffe (Open Food Facts liefert „_100g“ immer in Gramm) → Einheiten aus MICRO; nur vorhandene Angaben */
const OFF_MICRO = { salt: 'salt', kal: 'potassium', ca: 'calcium', mg: 'magnesium', fe: 'iron', zn: 'zinc', vc: 'vitamin-c', vd: 'vitamin-d', vb12: 'vitamin-b12' };
function micro(n) { const o = {}; for (const k in OFF_MICRO) { const v = val(n, OFF_MICRO[k]); if (v != null && v >= 0 && v <= 100) o[k] = v * MICRO[k][2]; } return o; }

/** Rohdaten von Open Food Facts → einheitliches Produkt mit Nährwerten pro 100 g */
export function parseOFF(p) {
  const n = p.nutriments || {};
  let kcal = val(n, 'energy-kcal');
  if (kcal == null) { const kj = val(n, 'energy-kj') ?? val(n, 'energy'); if (kj != null) kcal = kj / 4.184; }
  const f = val(n, 'fat'), sat = val(n, 'saturated-fat'), trans = val(n, 'trans-fat');
  const mono = val(n, 'monounsaturated-fat'), poly = val(n, 'polyunsaturated-fat');
  const bad = (sat == null && trans == null) ? null : (sat || 0) + (trans || 0);
  // „good“ = ungesättigte Fette. Wenn nicht angegeben: Gesamtfett minus gesättigte/Trans-Fette.
  const good = (mono != null || poly != null) ? (mono || 0) + (poly || 0) : (f != null && bad != null ? Math.max(0, f - bad) : null);
  const brand = (Array.isArray(p.brands) ? p.brands[0] || '' : String(p.brands || '').split(',')[0]).replace(/^[a-z]{2}:/, '');
  const name = (p.product_name_de || p.product_name || '').trim() || 'Unbenanntes Produkt';
  // Ohne Barcode: eindeutiger Schlüssel aus Name + Marke (sonst überschreiben sich alle Treffer als „off:undefined“)
  const code = p.code != null && String(p.code).trim() ? String(p.code).trim() : '';
  const slug = (name + '|' + (brand || '').trim()).toLowerCase().replace(/\s+/g, ' ');
  return {
    key: code ? 'off:' + code : 'offn:' + slug, code, name, brand: (brand || '').trim(),
    n: { kcal, p: val(n, 'proteins'), c: val(n, 'carbohydrates'), sug: val(n, 'sugars'), f, good, bad, fib: val(n, 'fiber'), ...micro(n) },
    serving: +p.serving_quantity > 0 ? +p.serving_quantity : null, servingLabel: p.serving_size || '',
  };
}

const CGI = 'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=30&sort_by=unique_scans_n';
async function cgi(q, germany) {
  const r = await fetch(`${CGI}&search_terms=${encodeURIComponent(q)}${germany ? '&tagtype_0=countries&tag_contains_0=contains&tag_0=germany' : ''}&fields=${FIELDS}`);
  if (!r.ok) throw new Error('Suche nicht erreichbar (' + r.status + ')');
  return ((await r.json()).products || []).map(p => ({ ...parseOFF(p), full: true })).filter(p => p.n.kcal != null);
}
/** Suche: zuerst klassische Suche (mit Nährwerten, nach Beliebtheit, Produkte aus Deutschland),
 *  ersatzweise Search-a-licious (liefert oft nur Namen – Nährwerte werden beim Antippen geladen). */
export async function searchFoods(q) {
  q = q.trim(); if (!q) return [];
  try {
    let list = await cgi(q, true);
    if (list.length < 3) list = list.concat((await cgi(q, false)).filter(p => !list.some(x => x.key === p.key)));
    return list;
  } catch (e) {
    const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de&page_size=30&fields=${FIELDS}`);
    if (!r.ok) throw new Error('Suche nicht erreichbar (' + r.status + ')');
    return ((await r.json()).hits || []).map(parseOFF);
  }
}

export async function productByCode(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Datenbank nicht erreichbar (' + r.status + ')');
  const j = await r.json();
  return j.product ? parseOFF({ ...j.product, code: j.product.code || code }) : null;
}
