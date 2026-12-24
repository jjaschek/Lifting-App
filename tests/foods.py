# Lebensmittel-Datenbank auf dem Gerät: laden, Suche beim Tippen, Tippfehler, Barcode offline, BLS, Etikett lesen, Produkte von Freunden
import asyncio, gzip, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8845','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)); ok = ok and bool(c)
P = ['4000000000017\tSkyr Natur\tMilbona\t63\t11\t4\t4\t0.2\t0.1\t0\t0.1\t150\t', '4000000000024\tMüsli Schoko\tKölln\t440\t9\t63\t22\t15\t4\t7\t0.2\t40\t', '4000000000031\tWeißbrot geröstet\tGolden Toast\t260\t8\t49\t4\t3\t0.5\t3\t1.1\t\t',
     '40111445\tSchokoriegel <b>Nuss</b>\tTest & Co\t520\t7\t55\t50\t30\t12\t2\t0.3\t45\t', '4000000000048\tGouda jung\tJa!\t900\t22\t0\t0\t28\t18\t0\t2\t\t!', '4000000000055\tSkyr Heidelbeere\tMilbona\t75\t9\t9\t9\t0.2\t0.1\t\t\t150\t']
VOC = 'skyr milbona musli kolln schoko weissbrot gerostet golden toast schokoriegel nuss gouda jung heidelbere'
TSV = '\n'.join([f'#lift-foods 1 2026-12-23 {len(P)}', VOC] + P) + '\n'
GZ = gzip.compress(TSV.encode('latin-1')); META = {'format': 1, 'v': '2026-12-23', 'n': len(P), 'bytes': len(GZ)}
LABEL = [('Nährwertangaben', 10, 0, 120), ('pro 100 g', 150, 0, 60), ('pro Portion 30 g', 240, 0, 90), ('Energie', 10, 20, 50), ('1523 kJ / 364 kcal', 130, 20, 100), ('457 kJ / 109 kcal', 240, 21, 90), ('Fett', 10, 40, 30), ('7,0 g', 160, 40, 35), ('2,1 g', 265, 41, 35),
         ('davon gesättigte Fettsäuren', 10, 60, 130), ('1,3g', 160, 60, 30), ('0,4 g', 265, 60, 30), ('Kohlenhydrate', 10, 80, 90), ('58 g', 162, 80, 30), ('17 g', 266, 80, 30), ('davon Zucker', 10, 100, 90), ('<0,7 g', 160, 100, 35), ('0,2 g', 266, 100, 30),
         ('Ballaststoffe', 10, 120, 80), ('10 g', 162, 120, 30), ('3 g', 268, 120, 20), ('Eiweiß', 10, 140, 45), ('13,5 g', 158, 140, 40), ('4,1 g', 266, 140, 30), ('Salz', 10, 160, 30), ('0,02 g', 158, 160, 40), ('0,01 g', 264, 160, 40)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); cx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2); pg = await cx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); hits = {'foods': 0, 'off': 0}; broken = {'v': False}
        async def data(r):
            u = r.request.url; h = {'access-control-allow-origin': '*'}
            if 'raw.githubusercontent' not in u and not broken['v']: return await r.fulfill(status=404, headers=h, body='')
            if u.endswith('meta.json'): return await r.fulfill(status=200, headers=h, body=json.dumps(META))
            hits['foods'] += 1; await r.fulfill(status=200, headers=h, body=GZ[:60] if broken['v'] else GZ)
        async def off(r): hits['off'] += 1; await r.fulfill(status=404 if '/product/' in r.request.url else 200, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body='{"products":[],"hits":[]}')
        await pg.route('**/food-data/**', data); await pg.route('**/Lifting-App@food-data/**', data); await pg.route('**/*openfoodfacts.org/**', off)
        async def scan(code):
            await pg.evaluate("async()=>{const u=await import('/js/ui.js');u.closeAllSheets();u.A.foodAdd({m:'s'});u.A.scanManual()}")
            for k in code: await pg.click(f'[data-act=npKey][data-k="{k}"]')
            await pg.click('[data-act=npOk]')
        await pg.goto('http://localhost:8845/'); await pg.click('nav [data-tab=food]'); await pg.click('[data-act=foodAdd][data-m=b]')
        # Grundnahrungsmittel auch ohne geladene Produktdatenbank
        await pg.fill('#foodQ', 'Haferflocken'); await pg.wait_for_selector('#foodBody [data-key="bls:C133000"]')
        check('Grundnahrungsmittel' in await pg.inner_text('#foodBody') and await pg.locator('[data-act=foodsLoad]').count() == 1, 'BLS findet „Haferflocken“, Laden wird angeboten')
        await pg.fill('#foodQ', 'Apfel roh'); await pg.wait_for_selector('[data-key="bls:F110100"]'); check(await pg.locator('#foodBody [data-act=foodPick]').first.get_attribute('data-key') == 'bls:F110100', 'Einfaches Lebensmittel steht oben')
        # beschädigter Download wird nicht übernommen
        broken['v'] = True; await pg.click('[data-act=foodsLoad]'); await pg.wait_for_timeout(700)
        check(await pg.evaluate("localStorage.getItem('lift.foods')") is None and await pg.locator('[data-act=foodsLoad]').count() == 1, 'Beschädigte Datei wird verworfen')
        broken['v'] = False; await pg.click('[data-act=foodsLoad]'); await pg.wait_for_function("localStorage.getItem('lift.foods')"); await pg.wait_for_timeout(200)
        check(await pg.locator('#foodsCard').count() == 0, 'Nach dem Laden verschwindet die Karte')
        async def find(q, key):
            await pg.fill('#foodQ', q)
            try: await pg.wait_for_selector(f'#foodBody [data-key="{key}"]', timeout=3000); return True
            except Exception: return False
        for q, key, m in [('skyr nat', 'off:4000000000017', 'Wortanfänge'), ('Kölln Müsli', 'off:4000000000024', 'Marke und Name in beliebiger Reihenfolge'), ('koelln muesli', 'off:4000000000024', 'ue/oe statt Umlaut'), ('weissbrot', 'off:4000000000031', 'ss statt ß'), ('sykr', 'off:4000000000017', 'Buchstabendreher'), ('schokoriegl', 'off:40111445', 'Tippfehler')]:
            check(await find(q, key), f'Suche beim Tippen: {m} ({q})')
        await pg.fill('#foodQ', 'ei'); await pg.wait_for_timeout(600); b0 = await pg.inner_text('#foodBody'); check('Hühnerei' in b0 and 'Heidelbeere' not in b0, 'Kurzes Wort „ei“: Hühnerei statt Zufallstreffer')
        await find('schokoriegl', 'off:40111445')
        check(await pg.locator('#foodBody b b').count() == 0 and '<b>Nuss</b>' in await pg.inner_text('#foodBody') and 'gesucht nach' in await pg.inner_text('#foodBody'), 'Namen werden sicher angezeigt, Korrektur wird genannt')
        await find('skyr', 'off:4000000000017'); await pg.screenshot(path=os.path.join(OUT, 'foods_search.png')); check(hits['off'] == 0, 'Dafür keine Online-Abfrage')
        # nach Neustart offline: Barcode und Suche
        await pg.reload(); await pg.wait_for_timeout(500); await pg.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})")
        n = hits['off']; await scan('4000000000017'); await pg.wait_for_selector('[data-act=amountSave]')
        check('Skyr Natur' in await pg.inner_text('#sheet') and hits['off'] == n, 'Barcode wird ohne Internet erkannt'); await pg.click('[data-act=amountSave]')
        await scan('40111445'); await pg.wait_for_selector('[data-act=amountSave]'); check('Schokoriegel' in await pg.inner_text('#sheet'), 'Kurzer Barcode (EAN-8)')
        await scan('4000000000048'); await pg.wait_for_selector('[data-act=amountSave]'); check('Vergleiche kurz mit der Packung' in await pg.inner_text('#sheet'), 'Unstimmige Nährwerte werden gekennzeichnet')
        await pg.evaluate("delete navigator.onLine")
        # Etikett
        items = [{'t': t, 'x': x, 'y': y, 'w': w, 'h': 12} for t, x, y, w in LABEL]
        want = {'kcal': 364, 'p': 13.5, 'c': 58, 'sug': .7, 'f': 7, 'bad': 1.3, 'fib': 10, 'salt': .02}
        P2 = "async x=>{const m=await import('/js/label.js');const n=m.parseLabel(x);return n&&{...n,_ok:m.plausible(n)}}"
        r = await pg.evaluate(P2, items); check({k: v for k, v in r.items() if k != '_ok'} == want and r['_ok'], f'Etikett mit zwei Spalten: 100-g-Spalte gelesen {r}')
        swap = [dict(i, x=i['x'] + (100 if 140 < i['x'] < 170 or i['t'].startswith('1523') or i['t'] == 'pro 100 g' else -100 if i['x'] >= 240 else 0)) for i in items]
        r = await pg.evaluate(P2, swap); check(r and {k: v for k, v in r.items() if k != '_ok'} == want, f'100-g-Spalte steht rechts {r}')
        txt = 'Nährwerte je 100 g\nBrennwert 1046 kJ\n250 kcal\nFett 10 g\ndavon gesättigte Fettsäuren 6,1 g\nKohlenhydrate 30 g\ndavon Zucker 5 g\nEiweiß 9,5 g\nSalz 1,25 g'
        r = await pg.evaluate(P2, txt); check(r['kcal'] == 250 and r['f'] == 10 and r['bad'] == 6.1 and r['p'] == 9.5 and r['salt'] == 1.25, f'Reiner Text {r}')
        r = await pg.evaluate(P2, '250 kcal\nFett\ndavon gesättigte Fettsäuren\nKohlenhydrate\ndavon Zucker\nEiweiß\n10 g\n6,1 g\n30 g\n5 g\n9,5 g'); check(r and r['f'] == 10 and r['bad'] == 6.1 and r['p'] == 9.5, f'Erst Namen, dann Zahlen {r}')
        check(await pg.evaluate(P2, 'Zutaten: Zucker, Kakaobutter 12%') is None, 'Ohne Nährwerttabelle kein Ergebnis')
        r = await pg.evaluate(P2, txt.replace('Fett 10 g', 'Fett 40 g')); check(r['_ok'] is False, 'Lesefehler fällt bei der Plausibilitätsprüfung auf')
        # unbekannter Barcode → Etikett → gespeichert, beim nächsten Scan erkannt, für Freunde enthalten
        await scan('4099999999990'); await pg.click('[data-act=ownFromScan][data-scan="1"]'); await pg.wait_for_selector('#labelIn'); await pg.wait_for_timeout(350);
        gap = await pg.evaluate("()=>{const q=s=>[...document.querySelectorAll(s)].pop();const b=document.createElement('div');b.style.cssText='position:absolute;visibility:hidden';b.innerHTML='<button class=\"btn sm mb\">a</button><input class=\"field\">';document.body.append(b);const g=b.children[1].getBoundingClientRect().top-b.children[0].getBoundingClientRect().bottom;b.remove();return g}"); check(gap >= 10, f'Abstand zwischen Scan-Knopf und Namensfeld {gap}')
        await pg.screenshot(path=os.path.join(OUT, 'foods_label.png'))
        await pg.fill('#labelIn', txt); await pg.click('[data-act=labelRead]'); await pg.wait_for_timeout(350); await pg.screenshot(path=os.path.join(OUT, 'foods_own.png'))
        check('Vom Etikett gelesen' in await pg.inner_text('#sheet') and '250 kcal' in await pg.inner_text('[data-act=ownPad][data-k=kcal]'), 'Werte vom Etikett sind eingetragen')
        await pg.fill('[data-in=ownName]', 'Omas Pizza'); await pg.click('[data-act=ownSave]'); await pg.wait_for_selector('[data-act=amountSave]'); check(await pg.locator('a[href*="4099999999990"]').count() == 1, 'Link zum Eintragen bei Open Food Facts'); await pg.click('[data-act=amountSave]')
        n = hits['off']; await scan('4099999999990'); await pg.wait_for_selector('[data-act=amountSave]'); check('Omas Pizza' in await pg.inner_text('#sheet') and hits['off'] == n, 'Beim nächsten Scan sofort erkannt')
        r = await pg.evaluate("async()=>{const s=await import('/js/social.js');const snap=s.buildSnap(),c=s.sanitizeSnap(JSON.parse(JSON.stringify(snap)));const bad=s.sanitizeSnap({prod:[['abc','x'],['4000','y',''],5,['4012345678901','<img>','',99999,1,1,1,1,1,1,1,null]]});const st=await import('/js/store.js');st.S.share.food=false;const off=s.buildSnap().prod;st.S.share.food=true;return {p:c.prod,bad:bad.prod,off}}")
        check(len(r['p']) == 1 and r['p'][0]['code'] == '4099999999990' and r['p'][0]['n']['kcal'] == 250 and r['p'][0]['n']['salt'] == 1.25 and r['off'] is None, f"Freunde bekommen das Produkt (nur mit Freigabe) {r['p']}")
        check(len(r['bad']) <= 1 and all(x['n']['kcal'] <= 950 for x in r['bad']), 'Fehlerhafte Angaben von anderen werden gefiltert')
        # Verwaltung
        await pg.evaluate("async()=>(await import('/js/ui.js')).closeAllSheets()"); await wege.seite(pg, 'more', 'foods'); check('Produkte auf dem Gerät' in await pg.inner_text('#main'), 'Stand unter „Mehr“'); 
        await pg.locator('[data-act=foodsDrop]').scroll_into_view_if_needed(); await pg.wait_for_timeout(200); await pg.screenshot(path=os.path.join(OUT, 'foods_more.png'))
        await pg.click('[data-act=foodsDrop]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(300); check(await pg.locator('#main [data-act=foodsLoad]').count() == 1, 'Datenbank lässt sich entfernen')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
