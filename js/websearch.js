// Internetsuche nach Nährwerten – ohne KI.
// Tavily liefert Suchtreffer samt Seitentext; die Nährwerttabelle wird per Mustererkennung ausgelesen
// (deutsche Pflichtangaben nach LMIV: Energie, Fett, gesättigte Fettsäuren, Kohlenhydrate, Zucker, Ballaststoffe, Eiweiß).
// Der API-Schlüssel liegt nur auf diesem Gerät (eigener Speicherplatz, nicht im Backup).

const KEY_STORE = 'lift.tavilyKey';
export const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } };
export const setKey = k => { try { k ? localStorage.setItem(KEY_STORE, k.trim()) : localStorage.removeItem(KEY_STORE); } catch (e) {} };

/** "1.523" (Tausenderpunkt) → 1523, "7,8" → 7.8 */
function toNum(s) {
  s = String(s).trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = parseFloat(s.replace(',', '.'));
  return isNaN(v) ? null : v;
}
const NUM = '(\\d{1,4}(?:[.,]\\d{1,3})?)';
const B = '(?:^|[^a-zäöüß])';        // Wortanfang (auch für Umlaute)
const GAP = '[^0-9\\n.!?]{0,30}?';       // Text zwischen Bezeichnung und Zahl
const fieldRx = {
  p: new RegExp(B + '(?:eiwei(?:ß|ss)|proteine?)' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  c: new RegExp(B + 'kohlenhydrate?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  sug: new RegExp(B + '(?:davon\\s+)?zucker(?:arten)?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  f: new RegExp(B + 'fett(?!s(?:ä|ae)ure)(?:\\s*gesamt)?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  sat: new RegExp(B + '(?:davon\\s+)?ges(?:ä|ae)ttigte(?:\\s+fetts(?:ä|ae)uren|\\s+fette)?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  mono: new RegExp('einfach\\s+unges(?:ä|ae)ttigte' + '(?:\\s+fetts(?:ä|ae)uren)?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  poly: new RegExp('mehrfach\\s+unges(?:ä|ae)ttigte' + '(?:\\s+fetts(?:ä|ae)uren)?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
  fib: new RegExp(B + 'ballaststoffe?' + GAP + NUM + '\\s*g(?![a-z])', 'i'),
};

/** Nährwerte pro 100 g aus einem Seitentext lesen. Gibt null zurück, wenn nichts Brauchbares gefunden wurde. */
export function extractNutrition(text) {
  if (!text) return null;
  const t = String(text).replace(/ | /g, ' ').replace(/[ \t]+/g, ' ');
  // Bevorzugt den Abschnitt rund um „100 g“ (dort steht meist die Tabelle)
  const m = /(?:je|pro|per|\/)?\s*100\s*(?:g|ml|gramm)\b/i.exec(t);
  const windows = m ? [t.slice(Math.max(0, m.index - 300), m.index + 1800), t] : [t];
  let best = null;
  for (const w of windows) {
    const n = parseWindow(w);
    if (n && (!best || score(n) > score(best))) best = n;
    if (best && score(best) >= 7) break;
  }
  return best;
}
function parseWindow(w) {
  const n = {};
  // Energie: kcal direkt, sonst aus kJ umrechnen
  let kc = null;
  const k1 = /(\d{1,4}(?:[.,]\d{1,3})?)\s*kcal/i.exec(w);
  const k2 = /kcal\)?\s*[:|]?\s*(\d{1,4}(?:[.,]\d{1,3})?)(?!\s*kj)/i.exec(w);
  if (k1) kc = toNum(k1[1]); else if (k2) kc = toNum(k2[1]);
  if (kc == null) { const kj = /(\d{1,2}\.?\d{2,3}(?:,\d)?)\s*kj/i.exec(w); if (kj) kc = toNum(kj[1]) / 4.184; }
  n.kcal = kc;
  for (const [k, rx] of Object.entries(fieldRx)) { const r = rx.exec(w); n[k] = r ? toNum(r[1]) : null; }
  // Plausibilität
  if (n.kcal != null && (n.kcal < 0 || n.kcal > 950)) n.kcal = null;
  for (const k of ['p', 'c', 'sug', 'f', 'sat', 'mono', 'poly', 'fib']) if (n[k] != null && n[k] > 100) n[k] = null;
  if (n.sug != null && n.c != null && n.sug > n.c + 0.5) n.sug = null;
  if (n.sat != null && n.f != null && n.sat > n.f + 0.5) n.sat = null;
  if (n.kcal == null && n.p == null && n.c == null && n.f == null) return null;
  return n;
}
/** Wie vollständig und stimmig sind die Werte? (höher = besser) */
export function score(n) {
  if (!n) return -1;
  let s = ['kcal', 'p', 'c', 'f', 'sug', 'sat', 'fib'].filter(k => n[k] != null).length;
  if (n.kcal != null && n.p != null && n.c != null && n.f != null) {
    const est = 4 * n.p + 4 * n.c + 9 * n.f + 2 * (n.fib || 0);
    const dev = Math.abs(est - n.kcal) / Math.max(n.kcal, 30);
    s += dev < 0.15 ? 3 : dev < 0.3 ? 1 : -2;
  }
  return s;
}
/** In das App-Format (ungesättigte/gesättigte Fette) umrechnen */
export function toAppN(n) {
  const bad = n.sat;
  const good = (n.mono != null || n.poly != null) ? (n.mono || 0) + (n.poly || 0) : (n.f != null && bad != null ? Math.max(0, n.f - bad) : null);
  return { kcal: n.kcal != null ? Math.round(n.kcal) : null, p: n.p, c: n.c, sug: n.sug, f: n.f, bad, good, fib: n.fib };
}

/** Sucht im Internet und gibt Kandidaten (beste zuerst) mit Quelle zurück. */
export async function webNutrition(term) {
  const key = getKey();
  if (!key) { const e = new Error('Kein API-Schlüssel'); e.code = 'nokey'; throw e; }
  const body = { query: `${term} Nährwerte pro 100 g`, search_depth: 'basic', max_results: 8, include_raw_content: 'text', topic: 'general', country: 'germany' };
  let r;
  try {
    r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
  } catch (e) { const x = new Error('Netzwerk'); x.code = 'net'; throw x; }
  if (r.status === 401 || r.status === 403) { const e = new Error('Schlüssel ungültig'); e.code = 'key'; throw e; }
  if (r.status === 429 || r.status === 432 || r.status === 433) { const e = new Error('Limit erreicht'); e.code = 'limit'; throw e; }
  if (!r.ok) { const e = new Error('Fehler ' + r.status); e.code = 'http'; throw e; }
  const j = await r.json();
  const out = [];
  for (const res of j.results || []) {
    const n = extractNutrition(res.raw_content) || extractNutrition(res.content);
    if (!n || n.kcal == null) continue;
    let host = ''; try { host = new URL(res.url).hostname.replace(/^www\./, ''); } catch (e) {}
    out.push({ url: res.url, host, title: res.title || host, raw: n, n: toAppN(n), score: score(n) });
  }
  return out.sort((a, b) => b.score - a.score);
}
