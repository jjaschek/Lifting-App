// Anbindung an Open Food Facts (freie Lebensmitteldatenbank, Lizenz ODbL)
// Limits laut Doku: ca. 10 Suchen und 15 Produktabfragen pro Minute → Suche nur auf Knopfdruck.
const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,serving_size,quantity';

const val = (n, k) => { const v = n[k + '_100g']; return (v === undefined || v === null || v === '' || isNaN(+v)) ? null : +v; };

/** Rohdaten von Open Food Facts → einheitliches Produkt mit Nährwerten pro 100 g */
export function parseOFF(p) {
  const n = p.nutriments || {};
  let kcal = val(n, 'energy-kcal');
  if (kcal == null) { const kj = val(n, 'energy-kj') ?? val(n, 'energy'); if (kj != null) kcal = kj / 4.184; }
  const f = val(n, 'fat'), sat = val(n, 'saturated-fat'), trans = val(n, 'trans-fat');
  const mono = val(n, 'monounsaturated-fat'), poly = val(n, 'polyunsaturated-fat');
  const bad = (sat == null && trans == null) ? null : (sat || 0) + (trans || 0);
  // „Gesund“ = ungesättigte Fette. Wenn nicht angegeben: Gesamtfett minus gesättigte/Trans-Fette.
  const good = (mono != null || poly != null) ? (mono || 0) + (poly || 0) : (f != null && bad != null ? Math.max(0, f - bad) : null);
  const brand = Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0];
  const name = (p.product_name_de || p.product_name || '').trim() || 'Unbenanntes Produkt';
  return {
    key: 'off:' + p.code, code: String(p.code || ''), name, brand: (brand || '').trim(),
    n: { kcal, p: val(n, 'proteins'), c: val(n, 'carbohydrates'), sug: val(n, 'sugars'), f, good, bad, fib: val(n, 'fiber') },
    serving: +p.serving_quantity > 0 ? +p.serving_quantity : null, servingLabel: p.serving_size || '',
  };
}

export async function searchFoods(q) {
  q = q.trim(); if (!q) return [];
  let list = null;
  try {
    const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de&page_size=30&fields=${FIELDS}`);
    if (r.ok) { const j = await r.json(); list = (j.hits || []).map(parseOFF); }
  } catch (e) {}
  if (!list) {   // Ersatzweg über die klassische Suche
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&lc=de&cc=de&fields=${FIELDS}`);
    if (!r.ok) throw new Error('Suche nicht erreichbar (' + r.status + ')');
    const j = await r.json(); list = (j.products || []).map(parseOFF);
  }
  return list.filter(p => p.n.kcal != null);
}

export async function productByCode(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Datenbank nicht erreichbar (' + r.status + ')');
  const j = await r.json();
  return j.product ? parseOFF({ ...j.product, code: j.product.code || code }) : null;
}
