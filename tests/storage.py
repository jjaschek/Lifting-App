"""Speicher-Umstellung: IndexedDB (lift-db) als primärer Speicher, localStorage „lift.v1“ als Spiegel.
Prüft Übernahme alter Daten, Laden ohne Spiegel, localStorage voll (kein roter Balken, nichts geht verloren),
Vorrang des Spiegels bei direkter Änderung, veralteten Spiegel, Import + Rückgängig mit großem Zustand,
Hinweis bei Änderung in anderem Fenster ohne Spiegel und Betrieb ganz ohne IndexedDB."""
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
PORT = 8800; URL = f'http://localhost:{PORT}/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs = []
LS = "JSON.parse(localStorage.getItem('lift.v1'))"
# Wert aus IndexedDB lesen (Store „state“: S = Zustand als JSON-Text, meta, bak)
IDB = """k => new Promise(res => { const r = indexedDB.open('lift-db'); r.onerror = () => res(null);
  r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('state')) { d.close(); return res(null); }
    const g = d.transaction('state').objectStore('state').get(k); g.onsuccess = () => { d.close(); res(g.result === undefined ? null : g.result); }; g.onerror = () => { d.close(); res(null); }; }; })"""
MOD = "import('./js/store.js').then(m => (%s))"
FILL = """() => { let n = 0; for (const sz of [1 << 20, 1 << 16, 1 << 12, 1 << 8, 16]) { const s = 'x'.repeat(sz); for (;;) { try { localStorage.setItem('fill' + n, s); n++; } catch (e) { break; } } } return n; }"""
UNFILL = "() => { for (const k of Object.keys(localStorage)) if (k.startsWith('fill')) localStorage.removeItem(k); }"

async def idb(pg, k):
    v = await pg.evaluate(IDB, k)
    return json.loads(v) if k in ('S', 'bak') and isinstance(v, str) else v

async def page(ctx):
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        pg = await page(ctx)

        # ---- 1: Bestehender Nutzer (nur localStorage) → einmalige Übernahme nach IndexedDB ohne Datenverlust ----
        t0 = 1764000000000
        old = {'v': 2, 'exercises': [{'id': 'e1', 'name': 'Bankdrücken', 'group': 'Brust'}], 'plans': [], 'goals': {'kcal': 2345},
               'workouts': [{'id': 'w1', 'start': t0, 'end': t0 + 3600e3, 'entries': [{'exId': 'e1', 'sets': [{'kg': 80, 'reps': 8}]}]}],
               'food': {'log': {'2026-11-30': [{'id': 'f1', 'meal': 'b', 'name': 'Skyr', 'g': 150, 'n': {'kcal': 95, 'p': 16}}]}}}
        await pg.goto(URL + 'version.json')   # gleiche Herkunft, App noch nicht gestartet
        await pg.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(old))
        assert 'lift-db' not in [d['name'] for d in await pg.evaluate('indexedDB.databases()')], 'IndexedDB existiert schon vor dem Start'
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        st = await idb(pg, 'S'); meta = await idb(pg, 'meta')
        assert st and [w['id'] for w in st['workouts']] == ['w1'] and st['goals']['kcal'] == 2345 and st['food']['log']['2026-11-30'][0]['name'] == 'Skyr', st and st['workouts']
        assert meta['mirror'] is True and meta['srev'] >= 1 and meta['srev'] == st['srev'], meta
        assert (await pg.evaluate(LS))['workouts'][0]['id'] == 'w1', 'Spiegel fehlt nach der Übernahme'
        print('1 Übernahme alt → IndexedDB ok, srev', meta['srev'])

        # ---- 2: Spiegel entfernt → Laden aus IndexedDB, Spiegel wird neu angelegt ----
        await pg.evaluate("localStorage.removeItem('lift.v1')"); await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.goals.kcal, m.mirrorOn()]")
        assert r == [1, 2345, True], r
        assert (await pg.evaluate(LS))['goals']['kcal'] == 2345, 'Spiegel nicht neu geschrieben'
        print('2 Laden aus IndexedDB ok')

        # ---- 3: Spiegel-Vorrang: direkte Änderung in localStorage (Test/Import/anderes Fenster) gewinnt ----
        await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('lift.v1')); s.goals.kcal = 3333; localStorage.setItem('lift.v1', JSON.stringify(s)); }")
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        assert await pg.evaluate(MOD % "m.S.goals.kcal") == 3333
        assert (await idb(pg, 'S'))['goals']['kcal'] == 3333, 'direkte Änderung nicht nach IndexedDB übernommen'
        print('3 Spiegel-Vorrang ok')

        # ---- 4: localStorage nahezu voll → Eingaben bleiben erhalten, kein roter Balken ----
        snap = await pg.evaluate("localStorage.getItem('lift.v1')")   # älterer Stand für Schritt 6
        n = await pg.evaluate(FILL); print('Füllschlüssel:', n)
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=restDef][data-v="240"]')
        await pg.evaluate(MOD % "(m.S.bw.push({ d: '2026-12-01', kg: 81.5 }), m.S.settings.pad = 'x'.repeat(20000), m.save())")
        await pg.wait_for_timeout(700)
        assert await pg.locator('#savebar').count() == 0, 'roter Balken, obwohl IndexedDB gespeichert hat'
        assert await pg.evaluate("localStorage.getItem('lift.v1')") is None, 'veralteter Spiegel nicht entfernt'
        st = await idb(pg, 'S'); meta = await idb(pg, 'meta')
        assert st['settings']['rest'] == 240 and st['bw'][-1]['kg'] == 81.5 and meta['mirror'] is False, (st['settings']['rest'], meta)
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(MOD % "[m.S.settings.rest, m.S.bw.at(-1).kg, m.S.goals.kcal, m.mirrorOn()]")
        assert r == [240, 81.5, 3333, False], r
        assert await pg.locator('#savebar').count() == 0
        # weitere Eingabe über die Oberfläche nach dem Neustart
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(300)
        await wege.seite(pg, 'more', 'backup'); await pg.wait_for_timeout(300); meter = await pg.locator('#storeMeter').inner_text(); print('Speicheranzeige:', ' '.join(meter.split()))
        assert 'Lift-Daten:' in meter and 'App-Datenbank' in meter, meter
        await pg.screenshot(path='storage_more.png')
        await pg.click('[data-act=restDef][data-v="120"]'); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        assert await pg.evaluate(MOD % "m.S.settings.rest") == 120
        # Reload direkt nach der Eingabe: pagehide startet die IndexedDB-Transaktion
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=restDef][data-v="150"]'); await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        assert await pg.evaluate(MOD % "m.S.settings.rest") == 150, 'Eingabe beim sofortigen Reload verloren'
        print('4 localStorage voll ok')

        # ---- 5: ohne Spiegel erfährt ein anderes Fenster die Änderung (BroadcastChannel) ----
        p2 = await page(ctx); await p2.goto(URL); await p2.wait_for_selector('nav button'); await p2.wait_for_timeout(300)
        await p2.evaluate(MOD % "(m.S.settings.stepGoal = 12345, m.flush())"); await pg.wait_for_timeout(400)
        t = await pg.locator('#toast').inner_text()
        assert 'anderen Fenster' in t, f'kein Hinweis: {t!r}'
        await p2.close()
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)

        # ---- 6: veralteter Spiegel (älterer srev, Spiegel war abgeschaltet) verliert gegen IndexedDB ----
        await pg.evaluate(UNFILL)
        await pg.evaluate("s => localStorage.setItem('lift.v1', s)", snap)
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(MOD % "[m.S.settings.rest, m.S.settings.stepGoal, m.mirrorOn()]")
        assert r == [150, 12345, True], r
        assert (await pg.evaluate(LS))['settings']['rest'] == 150, 'Spiegel nach Platzgewinn nicht wieder aktuell'
        print('5/6 Fremdänderung, veralteter Spiegel ok')
        await ctx.close()

        # ---- 7: Import + Rückgängig mit großem Zustand: Sicherung liegt in IndexedDB statt lift.v1.bak ----
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await page(ctx)
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        nbig = await pg.evaluate(MOD % """(() => { const ex = m.S.exercises[0].id, D = 864e5, now = Date.now();
            for (let d = 1500; d >= 1; d--) m.S.workouts.push({ id: 'b' + d, start: now - d * D, end: now - d * D + 3600e3,
              entries: Array.from({ length: 6 }, () => ({ exId: ex, sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 7 }, { kg: 55, reps: 9 }] })) });
            m.flush(); return m.S.workouts.length; })()""")
        size = await pg.evaluate("localStorage.getItem('lift.v1').length"); print('großer Zustand:', round(size / 1e6, 2), 'Mio. Zeichen')
        assert size > 1e6, size
        await pg.wait_for_timeout(300)
        small = await pg.evaluate(LS); small['workouts'] = small['workouts'][:2]; small['goals']['kcal'] = 1999
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#importIn', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(small).encode()}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(500)
        assert await pg.evaluate("localStorage.getItem('lift.v1.bak')") is None, 'große Sicherung im localStorage'
        bak = await idb(pg, 'bak'); assert bak and len(bak['workouts']) == nbig, 'Sicherung fehlt in IndexedDB'
        assert (await pg.evaluate(LS))['goals']['kcal'] == 1999 and len((await idb(pg, 'S'))['workouts']) == 2
        # Sicherung übersteht einen Neustart
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(300)
        assert await pg.locator('#main [data-act=importUndo]').count() == 1, 'kein „Import rückgängig“ nach Neustart'
        await pg.click('#main [data-act=importUndo]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(500)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.goals.kcal, m.hasBackup()]")
        assert r[0] == nbig and r[1] != 1999 and r[2] is False, r
        assert await idb(pg, 'bak') is None, 'Sicherung nach Rückgängig nicht gelöscht'
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        assert await pg.evaluate(MOD % "m.S.workouts.length") == nbig
        # kleiner Zustand: Sicherung weiterhin als lift.v1.bak
        await pg.evaluate(MOD % "(m.S.workouts = m.S.workouts.slice(0, 3), m.flush())"); await pg.wait_for_timeout(200)
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#importIn', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(small).encode()}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(400)
        assert await pg.evaluate("!!localStorage.getItem('lift.v1.bak')") and await idb(pg, 'bak') is None
        print('7 Import + Rückgängig groß/klein ok')
        await ctx.close()

        # ---- 8: Browser ohne IndexedDB → wie bisher nur localStorage ----
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await page(ctx)
        await pg.add_init_script("Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })")
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=restDef][data-v="180"]'); await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        assert (await pg.evaluate(LS))['settings']['rest'] == 180 and await pg.locator('#savebar').count() == 0
        print('8 ohne IndexedDB ok')
        await ctx.close(); await b.close()
    print('ERR', errs)

asyncio.run(main()); srv.terminate()
