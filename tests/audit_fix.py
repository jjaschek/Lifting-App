"""Regressionstest für die Befunde aus dem QA-Komplett-Check (Speichern, Tag-Wechsel, Pausentimer,
Import mit Rückgängig, Satz entfernen, Barcode offline, Schlüssel, Farben, Barrierefreiheit …)."""
import asyncio, subprocess, sys, time, json, datetime
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
PORT = 8792; URL = f'http://localhost:{PORT}/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs = []
ST = "JSON.parse(localStorage.getItem('lift.v1'))"

async def key(pg, digits):
    for k in digits: await pg.click(f'[data-act=npKey][data-k="{k}"]')
    await pg.click('[data-act=npOk]'); await pg.wait_for_timeout(120)

async def fresh(b, init=None, clock=None):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844})
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    if clock: await pg.clock.install(time=clock)
    if init: await pg.add_init_script(init)
    await pg.goto(URL); await pg.wait_for_timeout(400)
    return ctx, pg

async def set_state(pg, js):
    await pg.wait_for_timeout(350); await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('lift.v1')); (" + js + ")(s); localStorage.setItem('lift.v1', JSON.stringify(s)); }")
    await pg.reload(); await pg.wait_for_timeout(400)

async def start_plan(pg):
    await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick]').first.click(); await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- 1 + 2: Speichern fehlgeschlagen → dauerhafter Balken; persist(); Entprellen; Speicheranzeige ----
        ctx, pg = await fresh(b, init="""window.__persist = 0; if (navigator.storage) navigator.storage.persist = () => { window.__persist++; return Promise.resolve(true); };
          window.__writes = 0; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'lift.v1') { window.__writes++; if (window.__fail) throw new DOMException('voll', 'QuotaExceededError'); } return o.call(this, k, v); };
          // Speicher-voll heißt seit der IndexedDB-Umstellung: auch IndexedDB kann nicht schreiben
          const op = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (window.__fail && k === 'S') throw new DOMException('voll', 'QuotaExceededError'); return op.call(this, v, k); };
          if (navigator.storage) navigator.storage.estimate = () => Promise.resolve(window.__est || { usage: 3e6, quota: 2e10 });""")
        assert await pg.evaluate('window.__persist') >= 1, 'persist() nicht angefordert'
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await wege.seite(pg, 'more', 'backup'); await pg.wait_for_timeout(300); meter = await pg.locator('#storeMeter').inner_text(); print('Speicheranzeige:', meter.strip())
        assert 'Lift-Daten:' in meter and 'frei für die App: ca. 20 GB' in meter, meter
        w0 = await pg.evaluate('window.__writes')
        for v in ['60', '90', '120', '150', '180']: await pg.click(f'[data-act=restDef][data-v="{v}"]')
        await pg.wait_for_timeout(500)
        w1 = await pg.evaluate('window.__writes'); print('Schreibvorgänge für 5 schnelle Änderungen:', w1 - w0)
        assert w1 - w0 <= 2, w1 - w0
        assert (await pg.evaluate(ST))['settings']['rest'] == 180
        # Reload direkt nach einer Änderung: nichts geht verloren (pagehide schreibt sofort)
        await pg.click('[data-act=restDef][data-v="240"]'); await pg.reload(); await pg.wait_for_timeout(300)
        assert (await pg.evaluate(ST))['settings']['rest'] == 240, 'Änderung beim Reload verloren'
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.evaluate('window.__fail = true')
        await pg.click('[data-act=restDef][data-v="60"]'); await pg.wait_for_timeout(400)
        assert await pg.locator('#savebar').is_visible(), 'kein Hinweisbalken beim 1. Fehlschlag'
        txt = await pg.locator('#savebar').inner_text(); assert 'Speicher voll' in txt and await pg.locator('#savebar [data-act=export]').count() == 1, txt
        await pg.evaluate("document.getElementById('savebar').remove()")   # auch nach Entfernen: beim nächsten Fehlschlag wieder da
        await pg.click('[data-act=restDef][data-v="90"]'); await pg.wait_for_timeout(400)
        assert await pg.locator('#savebar').is_visible(), 'kein Hinweis beim 2. Fehlschlag'
        await pg.screenshot(path='af_savebar.png')
        await pg.evaluate('window.__fail = false')
        await pg.click('[data-act=restDef][data-v="120"]'); await pg.wait_for_timeout(400)
        assert await pg.locator('#savebar').count() == 0, 'Balken bleibt nach erfolgreichem Speichern'
        # Warnfarbe, wenn der Gerätespeicher laut Browser zu ≥ 80 % belegt ist
        await pg.evaluate("window.__est = { usage: 9e8, quota: 1e9 }"); await pg.click('nav [data-tab=train]'); await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(150)
        await wege.seite(pg, 'more', 'backup'); await pg.wait_for_timeout(300)
        assert 'warn' in (await pg.locator('#storeMeter').get_attribute('class')), 'keine Warnfarbe ab 70 %'
        print('1/2 ok'); await ctx.close()

        # ---- 3: Ernährungstag springt nach Mitternacht auf heute ----
        ctx, pg = await fresh(b, clock=datetime.datetime(2026, 12, 5, 23, 50))
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(200)
        assert await pg.locator('.datenav b').inner_text() == 'Heute'
        await pg.clock.set_system_time(datetime.datetime(2026, 12, 6, 7, 0))
        await pg.click('nav [data-tab=train]'); await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(200)
        lab = await pg.locator('.datenav b').inner_text(); print('nach Mitternacht:', lab); assert lab == 'Heute', lab
        await pg.locator('[data-act=foodAdd]').first.click(); await pg.click('[data-act=ownFood]')
        await pg.fill('[data-in=ownName]', 'Testbrot'); await pg.click('[data-act=ownPad][data-k=kcal]'); await key(pg, '250')
        await pg.click('[data-act=ownSave]'); await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(400)
        log = (await pg.evaluate(ST))['food']['log']; assert '2026-12-06' in log and '2026-12-05' not in log, list(log)
        # aktiv gewählter Tag bleibt beim Tab-Wechsel, nach > 3 h verborgen geht es zurück zu heute
        await pg.click('[data-act=fday][data-v="-1"]'); await pg.click('nav [data-tab=train]'); await pg.click('nav [data-tab=food]')
        assert await pg.locator('.datenav b').inner_text() == 'Gestern'
        hide = "h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }"
        await pg.evaluate(f"({hide})(true)"); await pg.clock.set_system_time(datetime.datetime(2026, 12, 6, 11, 30)); await pg.evaluate(f"({hide})(false)")
        await pg.wait_for_timeout(200); assert await pg.locator('.datenav b').inner_text() == 'Heute'
        print('3 ok'); await ctx.close()

        # ---- 4 + 6 + 13: Pausentimer übersteht Neustart; abgehakten Satz löschen mit Rückgängig; Toast-Position ----
        ctx, pg = await fresh(b)
        await start_plan(pg)
        card = pg.locator('#main .card').filter(has=pg.locator('[data-act=addSet]')).first
        n0 = await card.locator('.set:not(.head)').count()
        await card.locator('[data-act=editSet][data-f=kg]').last.click(); await key(pg, '50')
        await card.locator('[data-act=done]').last.click(); await pg.wait_for_timeout(400)
        a = (await pg.evaluate(ST))['active']; assert a.get('rest') and a['rest']['end'] > time.time() * 1000, a.get('rest')
        # abgehakten Satz löschen (rotes X) → Rückgängig stellt ihn samt Haken wieder her
        await pg.evaluate("n => import('./js/ui.js').then(m => m.A.delSet({ ei: 0, si: n - 1 }))", n0); await pg.wait_for_timeout(200)
        assert await card.locator('.set:not(.head)').count() == n0 - 1
        await pg.click('#toast button'); await pg.wait_for_timeout(400)
        assert await card.locator('.set:not(.head)').count() == n0 and await card.locator('.set.done').count() == 1
        await pg.reload(); await pg.wait_for_timeout(500)
        assert await pg.locator('#rest').is_visible() and 'Pause' in await pg.locator('#restTxt').inner_text(), 'Timer nach Neustart weg'
        # Toast liegt über der Timer-Leiste, nicht darauf
        await pg.evaluate("import('./js/ui.js').then(m => m.toast('Test'))"); await pg.wait_for_timeout(600)
        tb = await pg.locator('#toast').bounding_box(); rb = await pg.locator('#rest').bounding_box(); lb = await pg.locator('.livebar').bounding_box()
        assert tb['y'] + tb['height'] <= rb['y'] + 1, (tb, rb); assert tb['y'] >= lb['y'] + lb['height'], (tb, lb)
        await pg.screenshot(path='af_rest_toast.png')
        # Satz hinzufügen
        await pg.click('[data-act=goEx][data-ei="1"]'); card = pg.locator('#main .card').filter(has=pg.locator('[data-act=addSet]')).first
        n1 = await card.locator('.set:not(.head)').count(); await card.locator('[data-act=addSet]').click(); await pg.wait_for_timeout(200)
        assert await card.locator('.set:not(.head)').count() == n1 + 1
        # abgelaufene Pause beim Laden: läuft aus (> 30 s vorbei → weg)
        await pg.wait_for_timeout(400)
        await set_state(pg, "s => { s.active.rest = { end: Date.now() - 60000, len: 90 }; }")
        await pg.wait_for_timeout(600); assert not await pg.locator('#rest').is_visible(), 'alte Pause wird noch angezeigt'
        await pg.wait_for_timeout(400); assert 'rest' not in (await pg.evaluate(ST))['active']
        print('4/6/13 ok'); await ctx.close()

        # ---- 13: Toast verdeckt die Datumsnavigation nicht ----
        ctx, pg = await fresh(b)
        await pg.click('nav [data-tab=food]'); await pg.evaluate("import('./js/ui.js').then(m => m.toast('Test'))"); await pg.wait_for_timeout(600)
        tb = await pg.locator('#toast').bounding_box(); db = await pg.locator('.datenav').bounding_box()
        assert tb['y'] > db['y'] + db['height'], (tb, db)
        await ctx.close()

        # ---- 5 + 11: Import sichert alten Stand, verwirft kaputte Einträge, ohne v keine Standardwerte; Farben ----
        ctx, pg = await fresh(b)
        await set_state(pg, "s => { s.goals.kcal = 2500; s.workouts.push({ id: 'alt', start: Date.now() - 864e5, end: Date.now() - 864e5 + 3600e3, entries: [] }); }")
        cur = await pg.evaluate(ST); exid = cur['exercises'][0]['id']
        bak = {k: v for k, v in cur.items() if k != 'v'}
        bak['goals'] = {'kcal': 2777, 'p': 180, 'c': 200, 'f': 60, 'fib': 30}
        bak['plans'] = [{'id': 'p1', 'name': 'Mein Plan', 'color': 'red;background:url(https://x.invalid/a.png)', 'ex': [exid]}, {'id': 'p2', 'name': 'Kaputt'}]
        bak['workouts'] = [
            {'id': 'w1', 'start': 1764000000000, 'end': 1764003600000, 'entries': [{'exId': exid, 'sets': [{'kg': 50, 'reps': 8}, {'kg': 'abc', 'reps': 5}, None]}]},
            {'id': 'w2', 'start': 'gestern', 'entries': []}, 'quatsch']
        bak['food'] = {'log': {'2026-12-01': [{'id': 'e1', 'meal': 'b', 'name': 'Skyr', 'g': 150, 'n': {'kcal': 95, 'p': 16}}, {'id': 'e2', 'name': 'ohne n'}, 7]}, 'foods': {'x': {'name': 'ohne n'}}, 'recent': [], 'fav': []}
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#importIn', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(bak).encode()}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); print('Nachfrage:', await pg.locator('#sheet .ask-t').inner_text())
        await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST)
        assert await pg.evaluate("!!localStorage.getItem('lift.v1.bak')"), 'keine Sicherung lift.v1.bak'
        assert st['goals']['kcal'] == 2777 and st['goalModes'] == bak['goalModes'], st['goals']
        assert [p['name'] for p in st['plans']] == ['Mein Plan'], st['plans']
        assert st['plans'][0]['color'].startswith('#') and 'url' not in st['plans'][0]['color'], st['plans'][0]['color']
        assert len(st['workouts']) == 1 and st['workouts'][0]['entries'][0]['sets'] == [{'kg': 50, 'reps': 8}], st['workouts']
        assert [e['name'] for e in st['food']['log']['2026-12-01']] == ['Skyr'] and 'x' not in st['food']['foods'], st['food']
        assert await pg.locator('#toast [data-act=importUndo]').count() == 1, 'kein Rückgängig im Toast'
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(200)
        assert 'x.invalid' not in await pg.locator('#main').inner_html(), 'fremde Farbe im style-Attribut'
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        assert await pg.locator('#main [data-act=importUndo]').count() == 1, 'kein „Import rückgängig“ in Mehr'
        await pg.click('#main [data-act=importUndo]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(300)
        st = await pg.evaluate(ST)
        assert st['goals']['kcal'] == 2500 and any(w['id'] == 'alt' for w in st['workouts']), 'alter Stand nicht wiederhergestellt'
        assert not await pg.evaluate("!!localStorage.getItem('lift.v1.bak')")
        # kaputte Datei: kein Absturz
        await pg.set_input_files('#importIn', files=[{'name': 'k.json', 'mimeType': 'application/json', 'buffer': b'{"exercises":[],"workouts":[null,{"entries":7}],"food":5,"plans":"x"}'}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(200)
        print('5/11 ok'); await ctx.close()

        # ---- 7 + 8 + 9 + 12 + 14: Barcode offline, Eintrag ohne Lebensmittel, Schlüssel ohne Code, Quellen-URL, Dialoge ----
        ctx, pg = await fresh(b)
        await pg.route('**/*openfoodfacts.org/**', lambda r: r.abort())
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(200)
        opener = pg.locator('[data-act=foodAdd]').first; await opener.click(); await pg.wait_for_timeout(200)
        sh = pg.locator('#sheet')
        assert await sh.get_attribute('role') == 'dialog' and await sh.get_attribute('aria-modal') == 'true', 'Sheet ohne Dialog-Rolle'
        lid = await sh.get_attribute('aria-labelledby'); assert lid and 'hinzufügen' in await pg.locator('#' + lid).inner_text()
        assert await pg.evaluate("document.getElementById('sheet').contains(document.activeElement)"), 'Fokus nicht im Sheet'
        await pg.click('[data-act=scanStart]'); await pg.wait_for_timeout(200); await pg.click('[data-act=scanManual]')
        assert await pg.locator('#sheet .np-v').get_attribute('aria-live') == 'polite'
        await pg.evaluate("window.__npv = document.querySelector('#sheet .np-v')")
        for k in '4006040': await pg.click(f'[data-act=npKey][data-k="{k}"]')
        assert await pg.evaluate("window.__npv === document.querySelector('#sheet .np-v') && window.__npv.textContent.startsWith('4006040')"), 'aria-live-Bereich ersetzt'
        await pg.click('[data-act=npOk]'); await pg.wait_for_timeout(500)
        own = pg.locator('#sheet [data-act=ownFromScan][data-code="4006040"]')
        assert await own.count() == 1, 'ohne Netz kein „Selbst anlegen“'
        await pg.screenshot(path='af_offline.png')
        await own.click(); await pg.wait_for_timeout(200)
        await pg.fill('[data-in=ownName]', 'Müsli'); await pg.click('[data-act=ownPad][data-k=kcal]'); await key(pg, '380')
        await pg.click('[data-act=ownSave]'); await pg.wait_for_timeout(200); await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(400)
        assert 'off:4006040' in (await pg.evaluate(ST))['food']['foods'], 'Barcode nicht übernommen'
        assert await pg.evaluate("document.getElementById('modal').hidden")
        # 8: Eintrag ohne gespeichertes Lebensmittel bearbeiten → neuer Schlüssel auch im Eintrag
        await set_state(pg, "s => { const k = new Date(); const d = k.getFullYear() + '-' + String(k.getMonth()+1).padStart(2,'0') + '-' + String(k.getDate()).padStart(2,'0'); (s.food.log[d] = s.food.log[d] || []).push({ id: 'ent1', meal: 'l', name: 'Altes Essen', g: 200, n: { kcal: 400, p: 20 } }); }")
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=entryEdit][data-id=ent1]'); await pg.click('[data-act=gramsSet][data-v="100"]'); await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST); e = [x for v in st['food']['log'].values() for x in v if x['id'] == 'ent1'][0]
        print('Eintrag-Schlüssel:', e['key']); assert e['key'].startswith('own:') and e['key'] in st['food']['foods'] and round(e['n']['kcal']) == 200, e
        # 9: Treffer ohne Barcode bekommen eindeutige Schlüssel
        keys = await pg.evaluate("import('./js/off.js').then(m => [m.parseOFF({product_name:'Apfel', brands:'A'}).key, m.parseOFF({product_name:'Birne', brands:'B'}).key, m.parseOFF({code:'123', product_name:'X'}).key])")
        print('Schlüssel:', keys); assert len(set(keys)) == 3 and not any('undefined' in k for k in keys) and keys[2] == 'off:123', keys
        # 12: Quelle nur mit http(s) verlinken
        await pg.evaluate("import('./js/views/food.js').then(m => m.openOwn('', 'X', { cands: [{ host: 'böse', title: 't', url: 'javascript:alert(1)', n: { kcal: 100 } }], i: 0 }))"); await pg.wait_for_timeout(200)
        assert await pg.locator('#sheet a[href^="javascript"]').count() == 0, 'javascript:-Link'
        await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(200)
        # 14: Fokus kehrt zum Auslöser zurück
        btn = pg.locator('[data-act=foodAdd]').nth(1); await btn.focus(); await btn.click(); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(200)
        assert await pg.evaluate("document.activeElement && document.activeElement.dataset.act === 'foodAdd'"), 'Fokus nicht zurück'
        print('7/8/9/12/14 ok')

        # ---- 10: eine gemeinsame Rekord-Schwelle für Monatsrückblick und XP ----
        r = await pg.evaluate("""Promise.all([import('./js/store.js'), import('./js/insights.js'), import('./js/game.js')]).then(([st, ins, g]) => {
          const ex = st.S.exercises[0].id, now = new Date(), t1 = new Date(now.getFullYear(), now.getMonth(), 1, 10).getTime() - 20 * 864e5;
          st.S.workouts = [{ id: 'a', start: t1, end: t1 + 3600e3, entries: [{ exId: ex, sets: [{ kg: 100, reps: 1 }] }] },
            { id: 'b', start: Date.now() - 1000, end: Date.now(), entries: [{ exId: ex, sets: [{ kg: 100.05, reps: 1 }] }] }]; st.save();
          return [st.beatsPR(100.005, 100), st.beatsPR(100.05, 100), ins.monthStats(now.getFullYear(), now.getMonth()).prs.length, g.computeGame().prs]; })""")
        print('Rekord-Schwelle:', r); assert r == [False, True, 1, 1], r
        await ctx.close()
        await b.close()
    print('ERR', errs)

asyncio.run(main()); srv.terminate()
