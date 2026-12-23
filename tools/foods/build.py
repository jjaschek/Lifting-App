"""Erzeugt die Lebensmittel-Datenbanken für Lift (läuft als GitHub Action, siehe .github/workflows/foods.yml).

  foods.tsv.gz  Produkte in Deutschland aus Open Food Facts (Lizenz ODbL 1.0) – beliebteste zuerst
  bls.tsv       Grundnahrungsmittel aus dem Bundeslebensmittelschlüssel 4.0 (Max Rubner-Institut, CC BY 4.0)
Beide Dateien bleiben bewusst getrennt: Eine Mischung müsste komplett unter der ODbL stehen.

Format foods.tsv (Latin-1, damit der Text im Handy nur 1 Byte je Zeichen braucht):
  Zeile 1: #lift-foods <Format> <Datum> <Anzahl>
  Zeile 2: Wortliste für die Tippfehlerkorrektur (häufigste zuerst)
  danach:  Code  Name  Marke  kcal  Eiweiß  Kohlenhydrate  Zucker  Fett  gesättigt  Ballaststoffe  Salz  Portion  Hinweis
  (Code ohne führende Nullen, Werte je 100 g/ml, Hinweis „!“ = Kalorien passen nicht zu den Nährwerten)
"""
import collections, datetime, gzip, html as htm, io, json, os, re, sys, unicodedata, urllib.request, zipfile

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'Lift-Foods/1.0 (https://github.com/jjaschek/Lifting-App)'}
PARQUET = 'https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet'
SWAP = str.maketrans({'’': "'", '‘': "'", '´': "'", '`': "'", '“': '"', '”': '"', '„': '"', '–': '-', '—': '-', '‑': '-', '…': '...', '•': '·', 'œ': 'oe', 'Œ': 'Oe', 'ẞ': 'SS', '€': 'EUR', '\u00a0': ' '})


def clean(s, n):
    s = unicodedata.normalize('NFC', str(s or '')).translate(SWAP)
    s = ''.join(c if ord(c) < 256 else (unicodedata.normalize('NFD', c)[0] if ord(unicodedata.normalize('NFD', c)[0]) < 256 else ' ') for c in s)
    s = re.sub(r'&quot;', '"', re.sub(r'&amp;', '&', s))
    return re.sub(r'[\x00-\x1f\x7f-\x9f\s]+', ' ', s).strip()[:n].strip()


def fold(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(c for c in s if not unicodedata.combining(c)).replace('ß', 'ss')
    return re.sub(r'([aou])e', r'\1', s)


def num(v, hi, nd=1):
    try: v = float(v)
    except (TypeError, ValueError): return None
    return round(v, nd) if v == v and 0 <= v <= hi else None


def txt(v): return '' if v is None else ('%g' % v)


def foods():
    import duckdb
    db = duckdb.connect(); db.execute('INSTALL httpfs; LOAD httpfs; SET http_retries=8; SET http_timeout=600000;')
    if not os.path.exists('food.parquet'):
        print('lade', PARQUET, flush=True); urllib.request.urlretrieve(PARQUET, 'food.parquet')
    print('Größe', os.path.getsize('food.parquet') // 1000000, 'MB', flush=True)
    cols = {r[0]: r[1] for r in db.execute("DESCRIBE SELECT * FROM 'food.parquet'").fetchall()}
    for c in ('code', 'product_name', 'brands', 'countries_tags', 'nutriments', 'serving_quantity', 'unique_scans_n', 'lang'): print(' ', c, cols.get(c), flush=True)
    names = ['energy-kcal', 'energy-kj', 'energy', 'proteins', 'carbohydrates', 'sugars', 'fat', 'saturated-fat', 'fiber', 'salt', 'sodium']
    pick = ', '.join(f"""list_filter(nutriments, lambda x: x.name = '{n}')[1]."100g" """ for n in names)
    q = f"""SELECT code, product_name, generic_name, brands, serving_quantity, coalesce(unique_scans_n, 0), lang, {pick}
        FROM 'food.parquet' WHERE coalesce(obsolete, false) = false AND length(code) BETWEEN 6 AND 14
        AND (list_contains(countries_tags, 'en:germany') OR (length(code) = 13 AND code SIMILAR TO '4[0-4][0-9]*') OR lang = 'de')"""
    cur = db.execute(q); stat = collections.Counter(); rows = {}
    while True:
        part = cur.fetchmany(20000)
        if not part: break
        for r in part:
            stat['gefunden'] += 1
            code, pn, gn, brand, serv, scans, lang = r[:7]; kcal, kj, en, p, c, sug, f, sat, fib, salt, sod = r[7:]
            if not re.fullmatch(r'\d{6,14}', code or ''): stat['Code ungültig'] += 1; continue
            by = {x['lang']: x['text'] for x in (pn or []) if x and x.get('text')}
            gen = {x['lang']: x['text'] for x in (gn or []) if x and x.get('text')} if isinstance(gn, list) else {}
            name = clean(by.get('de') or by.get('main') or by.get(lang) or by.get('en') or gen.get('de') or next(iter(by.values()), ''), 90)
            if len(name) < 2: stat['ohne Namen'] += 1; continue
            p, c, f = num(p, 100), num(c, 100), num(f, 100); fib = num(fib, 100)
            est = None if None in (p, c, f) else 4 * p + 4 * c + 9 * f + 2 * (fib or 0)
            k = num(kcal, 5000)
            if k is None: kj = kj if kj is not None else en; k = None if kj is None else num(float(kj) / 4.184, 5000)
            if k is not None and est and k > est * 2.6 and abs(k / 4.184 - est) < .2 * est + 10: k = k / 4.184; stat['kJ als kcal korrigiert'] += 1
            if k is None and est is not None: k = est; stat['kcal berechnet'] += 1
            if k is None: stat['ohne Nährwerte'] += 1; continue
            if k > 950 or (None not in (p, c, f) and p + c + f > 106): stat['unmöglich'] += 1; continue
            sug, sat = num(sug, 100), num(sat, 100)
            if sug is not None and c is not None and sug > c + .5: sug = None
            if sat is not None and f is not None and sat > f + .5: sat = None
            salt = num(salt, 100, 2)
            if salt is None and sod is not None: salt = num(float(sod) * 2.5, 100, 2)
            odd = '!' if est is not None and abs(est - k) > max(60, .35 * max(k, est)) else ''
            key = code.lstrip('0')
            if len(key) < 5: stat['Code ungültig'] += 1; continue
            home = lang == 'de' or bool(re.fullmatch(r'4[0-4]\d{11}|0*[24]\d{7}', code)); scans = scans * (1 if home else .1)   # deutsche Produkte zuerst
            b = clean((brand or '').split(',')[0], 40)
            row = (round(scans, 1), key, name, b, round(k), p, c, sug, f, sat, fib, salt, num(serv, 2000), odd)
            if key not in rows or rows[key][0] < row[0]: rows[key] = row
    L = sorted(rows.values(), key=lambda r: (-r[0], bool(r[-1]), sum(v is None for v in r), r[1]))
    stat['übernommen'] = len(L); stat['Hinweis !'] = sum(1 for r in L if r[-1])
    words = collections.Counter()
    for r in L:
        for w in set(re.findall(r'[a-z]{4,}', fold(r[2] + ' ' + r[3]))): words[w] += 1
    vocab = [w for w, n in words.most_common(60000) if n >= 3]
    day = datetime.date.today().isoformat()
    body = '\n'.join([f'#lift-foods 1 {day} {len(L)}', ' '.join(vocab)] + ['\t'.join([r[1], r[2], r[3]] + [txt(v) for v in r[4:13]] + [r[13]]) for r in L]) + '\n'
    raw = body.encode('latin-1')
    with open(f'{OUT}/foods.tsv.gz', 'wb') as fh, gzip.GzipFile(fileobj=fh, mode='wb', compresslevel=9, mtime=0) as gz: gz.write(raw)
    size = os.path.getsize(f'{OUT}/foods.tsv.gz')
    print(json.dumps(stat, ensure_ascii=False, indent=1), f'\nWortliste {len(vocab)}, roh {len(raw)}, gepackt {size}', flush=True)
    if len(L) < 100000: sys.exit('Zu wenige Produkte – alter Stand bleibt online')
    json.dump({'format': 1, 'v': day, 'n': len(L), 'bytes': size, 'stat': stat}, open(f'{OUT}/meta.json', 'w'), ensure_ascii=False)


def bls():
    import openpyxl
    get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120).read()
    from urllib.parse import urljoin
    data = None
    for page in ('https://blsdb.de/download', 'https://www.openagrar.de/receive/openagrar_mods_00112643'):
        try: html = htm.unescape(get(page).decode('utf-8', 'replace')).replace('\\/', '/')
        except Exception as e: print(page, e); continue
        links = [urljoin(page, x) for x in re.findall(r'[\w:/.%?=&;-]*(?:BLS_4_0|derivate_\d+)[\w:/.%?=&;-]*', html)]
        links = list(dict.fromkeys(links)); print(page, len(html), links[:30], '' if links else re.sub(r'\s+', ' ', html)[:5000], flush=True)
        for u in sorted(links, key=lambda u: ('Daten_2025_DE.xlsx' not in u, '2025_DE.zip' not in u)):
            if not re.search(r'Daten_2025_DE\.xlsx|2025_DE\.zip', u): continue
            try: raw = get(u)
            except Exception as e: print(u, e); continue
            if raw[:2] != b'PK': print('keine Datei:', u, raw[:80]); continue
            z = zipfile.ZipFile(io.BytesIO(raw)); inner = [n for n in z.namelist() if 'Daten' in n and n.endswith('.xlsx')]
            data = z.read(inner[0]) if inner else raw; print('geladen', u, len(data)); break
        if data: break
    if not data: sys.exit('BLS-Daten nicht gefunden')
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True)
    it = wb.worksheets[0].iter_rows(values_only=True); head = [str(h or '') for h in next(it)]
    with open(f'{OUT}/bls-spalten.txt', 'w') as fh: fh.write('\n'.join(head))
    WANT = ['ENERCC', 'PROT625', 'CHO', 'SUGAR', 'FAT', 'FASAT', 'FIBT', 'NACL', 'K', 'CA', 'MG', 'FE', 'ZN', 'VITC', 'VITD', 'VITB12', 'ALC']
    idx = []
    for w in WANT:
        hit = [i for i, h in enumerate(head) if re.match(rf'{w}\b', h) and not re.search('Datenherkunft|Referenz', h)]
        print(w, [head[i] for i in hit]); idx.append(hit[0] if hit else None)
    ni = next(i for i, h in enumerate(head) if re.search(r'Lebensmittelbezeichnung|^Lebensmittel', h)); n = 0
    with open(f'{OUT}/bls.tsv', 'w', encoding='utf-8') as fh:
        fh.write('#bls 4.0 Max Rubner-Institut (2025), CC BY 4.0, DOI 10.25826/Data20251217-134202-0\n#Code\tName\t' + '\t'.join(head[i] if i is not None else w for i, w in zip(idx, WANT)) + '\n')
        for r in it:
            if not r[0] or not r[ni]: continue
            v = [None if i is None else num(str(r[i]).replace(',', '.') if r[i] is not None else None, 1e6, 3) for i in idx]
            if v[0] is None: continue
            fh.write('\t'.join([str(r[0]).strip(), re.sub(r'\s+', ' ', str(r[ni])).strip()] + [txt(x) for x in v]) + '\n'); n += 1
    print('BLS', n)


for part in sys.argv[2:] or ['bls', 'foods']: globals()[part]()
