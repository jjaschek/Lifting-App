# Pausenende als Push: Schalter in Mehr (nur wenn der Server /features meldet), Meldung an den Server
# beim Start/Ändern des Pausentimers, Stornieren bei Abbruch/Training-Ende, Service Worker zeigt Text.
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8795','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
PID = '11111111-2222-3333-4444-555555555555'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        errs = []
        # ---- 1) Alter Server ohne /features → Schalter gesperrt ----
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await ctx.route('**/lift-push.r7dyn4m2cy.workers.dev/**', lambda r: r.fulfill(status=404, content_type='application/json', headers={'access-control-allow-origin':'*'}, body='{"error":"not found"}'))
        await pg.goto('http://localhost:8795/'); await pg.evaluate(f"localStorage.setItem('lift.pushId', '{PID}')"); await pg.reload()
        await wege.seite(pg, 'more', 'push'); await pg.wait_for_timeout(500)
        t = pg.locator('[data-act=restPushTgl]')
        assert await t.count() == 1 and await t.is_disabled(), 'ohne Server-Funktion gesperrt'
        assert 'Server-Update nötig' in await pg.locator('#main').inner_text()
        await ctx.close()
        # ---- 2) Neuer Server ----
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        calls = []; mode = {'rest': True}
        async def api(route):
            req = route.request; path = req.url.split('workers.dev', 1)[1]
            body = json.loads(req.post_data) if req.post_data else None
            calls.append((path, body))
            res = {'rest': True, 'precise': True} if path.startswith('/features') else {'ok': True}
            if path.startswith('/status'): res = {'today': '2026-12-06', 'status': None, **({'rest': {'ex': 'Bankdrücken · Satz 2', 'at': 0}} if mode['rest'] else {}), **mode.get('extra', {})}
            await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin':'*'}, body=json.dumps(res))
        await ctx.route('**/lift-push.r7dyn4m2cy.workers.dev/**', api)
        await pg.goto('http://localhost:8795/'); await pg.evaluate(f"localStorage.setItem('lift.pushId', '{PID}')"); await pg.reload()
        # Pausen ohne eingeschalteten Schalter: keine Meldung
        await pg.evaluate("import('./js/views/train.js').then(m => {})")
        await wege.seite(pg, 'more', 'push'); await pg.wait_for_timeout(500)
        t = pg.locator('[data-act=restPushTgl]')
        assert not await t.is_disabled() and await t.get_attribute('aria-checked') == 'false'
        await pg.locator('.card:has([data-act=restPushTgl])').screenshot(path='rp_card_off.png')
        await t.click(); await pg.wait_for_timeout(200)
        assert await pg.evaluate("localStorage.getItem('lift.restPush')") == '1'
        assert await pg.locator('[data-act=restPushTgl]').get_attribute('aria-checked') == 'true'
        await pg.locator('.card:has([data-act=restPushTgl])').screenshot(path='rp_card_on.png')
        # Training mit Bankdrücken starten, ersten Arbeitssatz abhaken
        await pg.click('nav [data-tab=train]')
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick][data-id=""]').click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=addEx]'); await pg.fill('#sheet input', 'Bankdrücken'); await pg.wait_for_timeout(300)
        await pg.locator('#sheet .li', has_text='Bankdrücken').first.click(); await pg.wait_for_timeout(300)
        si = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).active.entries[0].sets.findIndex(s => !s.w)")
        await pg.click(f'[data-act=editSet][data-ei="0"][data-si="{si}"][data-f=kg]')
        for k in '60': await pg.click(f'#sheet [data-act=npKey][data-k="{k}"]')
        await pg.click('#sheet [data-act=npOk]')
        await pg.click(f'[data-act=editSet][data-ei="0"][data-si="{si}"][data-f=reps]')
        for k in '8': await pg.click(f'#sheet [data-act=npKey][data-k="{k}"]')
        await pg.click('#sheet [data-act=npOk]')
        calls.clear(); t0 = await pg.evaluate("Date.now()")
        await pg.click(f'[data-act=done][data-ei="0"][data-si="{si}"]'); await pg.wait_for_timeout(400)
        rest = [c for c in calls if c[0] == '/rest']
        print('Meldung:', rest)
        assert len(rest) == 1, calls
        r = rest[0][1]; assert r['id'] == PID and r['ex'] == 'Bankdrücken · Satz 2', r
        assert abs(r['at'] - (t0 + 90000)) < 3000, (r['at'] - t0)
        # +15 s → neue Meldung mit späterem Ende
        await pg.click('[data-act=restPlus]'); await pg.wait_for_timeout(300)
        rest = [c for c in calls if c[0] == '/rest']; assert len(rest) == 2 and rest[1][1]['at'] - rest[0][1]['at'] >= 14000, rest
        assert rest[1][1]['t'] >= rest[0][1]['t']
        # Pause abbrechen → Stornierung
        await pg.click('[data-act=restStop]'); await pg.wait_for_timeout(300)
        assert [c[0] for c in calls][-1] == '/rest/cancel', calls
        # Nach Neuladen läuft die Pause weiter und behält den Übungsnamen; Training beenden storniert
        await pg.click(f'[data-act=done][data-ei="0"][data-si="{si}"]'); await pg.click(f'[data-act=done][data-ei="0"][data-si="{si}"]'); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.wait_for_timeout(500)
        assert await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).active.rest.ex") == 'Bankdrücken · Satz 2'
        calls.clear()
        await pg.click('[data-act=finish]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(500)
        assert ('/rest/cancel' in [c[0] for c in calls]), calls
        # Schalter aus → keine Meldungen mehr
        await pg.evaluate("localStorage.removeItem('lift.restPush')")
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick][data-id=""]').click(); await pg.wait_for_timeout(200)
        calls.clear()
        await pg.evaluate("import('./js/views/train.js').then(m => { m.startRest(60, 'X'); m.stopRest(); })"); await pg.wait_for_timeout(300)
        assert not [c for c in calls if c[0].startswith('/rest')], calls
        # ---- 3) Service Worker: Push ohne Inhalt → „Pause vorbei – nächster Satz“ ----
        # (Benachrichtigungen gehen nur im neuen Headless-Modus: channel='chromium')
        await b.close(); b = await p.chromium.launch(channel='chromium')
        ctx = await b.new_context(); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await ctx.route('**/lift-push.r7dyn4m2cy.workers.dev/**', api)
        await ctx.grant_permissions(['notifications'], origin='http://localhost:8795')
        await pg.goto('http://localhost:8795/')
        await pg.evaluate(f"""async () => {{ await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
            await (await caches.open('lift-meta')).put('push-id', new Response('{PID}')); }}""")
        cdp = await ctx.new_cdp_session(pg)
        regs = []
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations']))
        await cdp.send('ServiceWorker.enable'); await pg.wait_for_timeout(500)
        reg = next(x for x in regs if 'localhost:8795' in x['scopeURL'])
        await cdp.send('ServiceWorker.deliverPushMessage', {'origin': 'http://localhost:8795', 'registrationId': reg['registrationId'], 'data': ''})
        notes = []
        for _ in range(20):
            await pg.wait_for_timeout(250)
            notes = await pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(ns => ns.map(n => ({ t: n.title, b: n.body, tag: n.tag, url: n.data && n.data.url })))")
            if notes: break
        print('Benachrichtigung:', notes)
        assert notes and notes[0]['t'] == 'Pause vorbei – nächster Satz' and notes[0]['b'] == 'Bankdrücken · Satz 2' and notes[0]['tag'] == 'rest' and notes[0]['url'] == './?tab=train', notes
        # ohne fällige Pause: wie bisher Supplement-Erinnerung
        mode['rest'] = False
        await cdp.send('ServiceWorker.deliverPushMessage', {'origin': 'http://localhost:8795', 'registrationId': reg['registrationId'], 'data': ''})
        for _ in range(20):
            await pg.wait_for_timeout(250)
            notes = await pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(ns => ns.map(n => n.title))")
            if 'Lift · Supplemente' in notes: break
        assert 'Lift · Supplemente' in notes, notes
        # Art des Pushs vom Server: „Pause vorbei“ nur bei einem echten Pausen-Push
        async def deliver(extra, rest=True):
            mode['rest'] = rest; mode['extra'] = extra
            await pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(ns => ns.forEach(n => n.close()))")
            await cdp.send('ServiceWorker.deliverPushMessage', {'origin': 'http://localhost:8795', 'registrationId': reg['registrationId'], 'data': ''})
            for _ in range(20):
                await pg.wait_for_timeout(250)
                ns = await pg.evaluate("navigator.serviceWorker.ready.then(r => r.getNotifications()).then(ns => ns.map(n => n.title))")
                if ns: return ns[0]
            return None
        assert await deliver({'push': 'supp', 'now': 1000}) == 'Lift · Supplemente', 'Supplement-Push trotz laufender Pause'
        assert await deliver({'push': 'rest', 'now': 1000}) == 'Pause vorbei – nächster Satz'
        assert await deliver({'push': 'rest', 'now': 1000}, rest=False) == 'Pause vorbei – nächster Satz', 'Pausen-Push ohne Details'
        assert await deliver({'push': None, 'now': 1000}) == 'Lift · Supplemente'
        mode['extra'] = {}
        # Server ohne push-Feld, aber mit Sendezeit: höchstens 20 s alt
        mode['restSent'] = True
        assert await deliver({'now': 100000, 'rest': {'ex': 'X', 'at': 0, 'sent': 95000}}) == 'Pause vorbei – nächster Satz'
        assert await deliver({'now': 100000, 'rest': {'ex': 'X', 'at': 0, 'sent': 50000}}) == 'Lift · Supplemente', 'alter Pausen-Push (> 20 s)'
        print('Art des Pushs ok')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
