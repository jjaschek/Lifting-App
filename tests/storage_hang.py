"""IndexedDB hängt beim Start (bekannter iOS-Fehler): Ist der localStorage-Spiegel abgeschaltet (Daten nur in
IndexedDB, Marker lift.v1.where vorhanden), darf die App NICHT mit Standarddaten starten und nichts schreiben,
sondern zeigt einen Fehlerbildschirm (Neu laden / Erneut versuchen). Mit aktuellem Spiegel normaler Start aus dem
Spiegel; echter Erststart weiterhin möglich. Außerdem: fremde Generation im Spiegel verliert gegen den Bestand,
Hinweis bei verlorenem letzten Schreiben."""
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
PORT = 8801; URL = f'http://localhost:{PORT}/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs = []
# ?hang: indexedDB.open('lift-db') liefert nie ein Ergebnis, solange window.__hang gesetzt ist; Schreibzugriffe auf lift.v1* zählen
HANG = """(() => { if (!location.search.includes('hang')) return; window.__hang = true; const o = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function(n, v) { if (n === 'lift-db' && window.__hang) return {}; return o.apply(this, arguments); };
  window.__lw = []; const s = Storage.prototype.setItem, r = Storage.prototype.removeItem;
  Storage.prototype.setItem = function(k, v) { if (String(k).startsWith('lift.v1')) window.__lw.push(String(k)); return s.apply(this, arguments); };
  Storage.prototype.removeItem = function(k) { if (String(k).startsWith('lift.v1')) window.__lw.push('-' + k); return r.apply(this, arguments); }; })()"""
IDB = """k => new Promise(res => { const r = indexedDB.open('lift-db'); r.onerror = () => res(null); r.onsuccess = () => { const d = r.result;
  const g = d.transaction('state').objectStore('state').get(k); g.onsuccess = () => { d.close(); res(g.result === undefined ? null : g.result); }; }; })"""
SETIDB = """([k, v]) => new Promise(res => { const r = indexedDB.open('lift-db'); r.onsuccess = () => { const d = r.result; const t = d.transaction('state', 'readwrite'); t.objectStore('state').put(v, k); t.oncomplete = () => { d.close(); res(true); }; }; })"""
MOD = "import('./js/store.js').then(m => (%s))"
FILL = """() => { let n = 0; for (const sz of [1 << 20, 1 << 16, 1 << 12, 1 << 8, 16]) { const s = 'x'.repeat(sz); for (;;) { try { localStorage.setItem('fill' + n, s); n++; } catch (e) { break; } } } return n; }"""
UNFILL = "() => { for (const k of Object.keys(localStorage)) if (k.startsWith('fill')) localStorage.removeItem(k); }"
WHERE = "JSON.parse(localStorage.getItem('lift.v1.where'))"

async def page(ctx):
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2); await ctx.add_init_script(HANG)
        pg = await page(ctx)
        t0 = int(time.time() * 1000) - 30 * 864e5
        old = {'v': 2, 'exercises': [{'id': 'e1', 'name': 'Bankdrücken', 'group': 'Brust'}], 'plans': [], 'goals': {'kcal': 2345},
               'workouts': [{'id': 'w%d' % i, 'start': t0 + i * 864e5, 'end': t0 + i * 864e5 + 3600e3, 'entries': [{'exId': 'e1', 'sets': [{'kg': 80, 'reps': 8}]}]} for i in range(20)]}
        await pg.goto(URL + 'version.json'); await pg.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(old))
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(500)
        meta = await pg.evaluate(IDB, 'meta'); w = await pg.evaluate(WHERE)
        assert meta['gen'] and w and w['idb'] is True and w['gen'] == meta['gen'] and w['srev'] == meta['srev'], (meta, w)
        print('Übernahme: Generation + Marker ok', meta['gen'])

        # ---- 1: Szenario QA (hang.py): Spiegel aus (meta.mirror=false, Spiegel entfernt), IndexedDB hängt ----
        await pg.goto(URL + 'version.json')
        await pg.evaluate(SETIDB, ['meta', {**meta, 'srev': meta['srev'] + 20, 'mirror': False}])
        await pg.evaluate("localStorage.removeItem('lift.v1')")
        before = await pg.evaluate("JSON.stringify(localStorage)")
        t = time.time(); await pg.goto(URL + '?hang=1'); await pg.wait_for_selector('#loadErr', timeout=15000)
        print('Fehlerbildschirm nach %.1f s' % (time.time() - t))
        txt = await pg.locator('#loadErr').inner_text()
        assert 'Deine Daten konnten gerade nicht geladen werden' in txt and 'Neu laden' in txt, txt
        assert await pg.locator('nav button').count() == 0, 'App trotz Hänger gestartet'
        await pg.screenshot(path='storage_hang_err.png')
        # Erneut versuchen, IndexedDB hängt weiter → wieder Fehlerbildschirm, weiterhin keine Schreibzugriffe
        await pg.click('#loadRetry'); await pg.wait_for_timeout(300); await pg.wait_for_selector('#loadErr', timeout=15000)
        # Eingaben „versuchen“: Tippen auf die Seite darf nichts auslösen
        await pg.mouse.click(195, 700); await pg.wait_for_timeout(300)
        lw = await pg.evaluate("window.__lw")
        assert lw == [], f'Schreibzugriffe im Fehlerzustand: {lw}'
        assert await pg.evaluate("JSON.stringify(localStorage)") == before, 'localStorage verändert'
        await pg.evaluate("window.__hang = false")
        assert len(json.loads(await pg.evaluate(IDB, 'S'))['workouts']) == 20
        # Erneut versuchen, IndexedDB antwortet jetzt → normaler Start mit allen Daten
        await pg.click('#loadRetry'); await pg.wait_for_selector('nav button', timeout=10000); await pg.wait_for_timeout(300)
        assert await pg.evaluate(MOD % "m.S.workouts.length") == 20
        # normaler Neustart: alle 20 Trainings vorhanden
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.gen]"); assert r == [20, meta['gen']], r
        assert len(json.loads(await pg.evaluate(IDB, 'S'))['workouts']) == 20
        print('1 Hänger bei abgeschaltetem Spiegel: Fehlerbildschirm, nichts geschrieben, 20 Trainings ok')

        # ---- 2: echter Spiegel-aus-Zustand (localStorage voll) + Hänger ----
        await pg.evaluate(FILL)
        await pg.evaluate(MOD % "(m.S.bw.push({ d: '2026-12-01', kg: 79.9 }), m.S.settings.pad = 'x'.repeat(20000), m.flush())"); await pg.wait_for_timeout(500)
        assert await pg.evaluate("localStorage.getItem('lift.v1')") is None and await pg.evaluate(WHERE)
        await pg.goto(URL + '?hang=1'); await pg.wait_for_selector('#loadErr', timeout=15000); await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.__lw") == []
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.bw.at(-1).kg, m.mirrorOn()]"); assert r == [20, 79.9, False], r
        print('2 localStorage voll + Hänger ok')

        # ---- 3: letztes Schreiben kam nicht an (Marker neuer als IndexedDB) → Hinweis ----
        await pg.goto(URL + 'version.json'); await pg.wait_for_timeout(300)   # App verlassen (pagehide schreibt ggf. noch), dann Marker vorstellen
        await pg.evaluate("() => { const w = JSON.parse(localStorage.getItem('lift.v1.where')); w.srev += 5; localStorage.setItem('lift.v1.where', JSON.stringify(w)); }")
        await pg.goto(URL); await pg.wait_for_selector('nav button')
        await pg.wait_for_function("document.getElementById('toast').textContent.includes('nicht gespeichert')", timeout=5000)
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(1200)
        assert 'nicht gespeichert' not in await pg.locator('#toast').inner_text(), 'Hinweis bei normalem Start'
        print('3 Hinweis „letzte Eingaben“ ok')

        # ---- 4: Hänger mit aktuellem Spiegel → normaler Start aus dem Spiegel ----
        await pg.evaluate(UNFILL); await pg.evaluate(MOD % "(m.S.settings.pad = '', m.flush())"); await pg.wait_for_timeout(300)
        assert await pg.evaluate("localStorage.getItem('lift.v1')") is not None
        await pg.goto(URL + '?hang=1'); await pg.wait_for_selector('nav button', timeout=15000); await pg.wait_for_timeout(300)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.bw.at(-1).kg, m.mirrorOn()]"); assert r == [20, 79.9, True], r
        assert await pg.locator('#loadErr').count() == 0
        print('4 Hänger mit Spiegel → Start aus dem Spiegel ok')

        # ---- 5: fremde Generation im Spiegel (z. B. frischer Standardzustand) verliert gegen den Bestand ----
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
        await pg.goto(URL + 'version.json')
        await pg.evaluate("localStorage.setItem('lift.v1', JSON.stringify({ v: 2, gen: 'zz.fremd', srev: 9999, exercises: [], workouts: [] }))")
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.gen]"); assert r == [20, meta['gen']], r
        orphan = await pg.evaluate(IDB, 'orphan'); assert orphan and json.loads(orphan)['gen'] == 'zz.fremd', 'verworfener Stand nicht aufgehoben'
        print('5 fremde Generation ok')
        await ctx.close()

        # ---- 6: echter Erststart (kein Marker, kein Spiegel) – mit und ohne Hänger ----
        for q in ('?hang=1', ''):
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}); await ctx.add_init_script(HANG); pg = await page(ctx)
            await pg.goto(URL + q); await pg.wait_for_selector('nav button', timeout=15000); await pg.wait_for_timeout(300)
            r = await pg.evaluate(MOD % "[m.S.workouts.length, m.S.exercises.length > 5, !!m.S.gen]"); assert r == [0, True, True], r
            await ctx.close()
        print('6 Erststart ok')
        await b.close()
    print('ERR', errs)

asyncio.run(main()); srv.terminate()
