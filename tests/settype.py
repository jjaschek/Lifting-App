"""Laufendes Training: Satz per Wischen gezielt löschen (rotes X, Rückgängig), Satz hinzufügen, Satzart inkl. Failure."""
import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8797', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = await c.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8797/'); await pg.wait_for_selector('nav button')
        await pg.evaluate("""async () => { const { S, save } = await import('./js/store.js'), u = await import('./js/ui.js');
          const e = S.exercises.find(x => x.name === 'Bankdrücken'); Object.assign(e.cfg, { warm: 2, sets: 3, kg: 100, step: 2.5 });
          const l = S.exercises.find(x => x.uni && !x.hidden); Object.assign(l.cfg, { warm: 1, sets: 2, kg: 10 });
          S.plans.push({ id: 'tp', name: 'Test', ex: [e.id, l.id], color: '#a3e635' }); save(); u.A.startPlan({ id: 'tp' }); }""")
        await pg.wait_for_timeout(300)
        sets = lambda ei=0: pg.evaluate("async ei => (await import('./js/store.js')).S.active.entries[ei].sets", ei)
        card = pg.locator('#main .card:has(.addset)').first; rows = card.locator('.swipe')
        labs = lambda: card.locator('button.sn').all_inner_texts()
        assert await labs() == ['A1', 'A2', '1', '2', '3'], await labs()
        cdp = await c.new_cdp_session(pg)
        async def swipe(row, dx, dy=0):
            bx = await row.bounding_box(); x, y = bx['x'] + bx['width'] * .7, bx['y'] + bx['height'] / 2
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            for i in range(1, 11):
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i / 10, 'y': y + dy * i / 10}]}); await pg.wait_for_timeout(12)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(400)
        vis = lambda r: r.locator('.swx').is_visible()
        # vor dem Wischen kein X, nach rechts auch nicht; nach links erscheint es, ohne den Zahlenblock zu öffnen
        r = rows.nth(3); assert not await vis(r)
        await swipe(r, 90); assert not await vis(r)
        await swipe(r, -90); assert await vis(r) and await pg.locator('.np-v').count() == 0, 'rotes X nach Wischen'
        assert await r.locator('.swx').evaluate("e => getComputedStyle(e).backgroundColor") == 'rgb(220, 38, 38)'
        await pg.screenshot(path='st_swipe.png')
        assert len(await sets()) == 5, 'Wischen allein löscht nichts'
        await swipe(rows.nth(2), -90); assert not await vis(r) and await vis(rows.nth(2)), 'nur eine Zeile offen'
        # genau der gewischte Satz verschwindet; Rückgängig setzt ihn an dieselbe Stelle
        await pg.evaluate("async () => { const s = (await import('./js/store.js')).S.active.entries[0].sets; s[2].kg = '101'; s[3].kg = '102'; s[4].kg = '103'; }")
        await rows.nth(2).locator('.swx').tap(); await pg.wait_for_timeout(200)
        assert [s['kg'] for s in (await sets())[2:]] == ['102', '103']
        await pg.locator('#toast button').click(); await pg.wait_for_timeout(200)
        assert [s['kg'] for s in (await sets())[2:]] == ['101', '102', '103'], 'Rückgängig'
        # Tippen funktioniert danach normal
        await pg.wait_for_timeout(400); await rows.nth(3).locator('[data-f=kg]').tap(); await pg.wait_for_selector('.np-v'); await pg.click('#sheet [data-act=closeSheet]')
        # ein Plus-Button je Übung hängt einen Arbeitssatz an
        assert await card.locator('[data-act=rmSet], [data-act=addWarm], [data-act=rmWarm]').count() == 0
        await card.locator('[data-act=addSet]').tap(); assert await labs() == ['A1', 'A2', '1', '2', '3', '4']; assert (await sets())[-1]['kg'] == '103'
        await swipe(rows.nth(5), -90); await rows.nth(5).locator('.swx').tap(); await pg.wait_for_timeout(400)
        await swipe(rows.nth(1), -90); await rows.nth(1).locator('.swx').tap(); await pg.wait_for_timeout(400); assert await labs() == ['A1', '1', '2', '3']
        # Satzart: Aufwärm → Arbeit (berechnete Werte weg), Arbeit → Failure, Arbeit → Aufwärm
        async def typ(i, t): await rows.nth(i).locator('button.sn').tap(); await pg.wait_for_selector('[data-act=setTypePick]'); await pg.screenshot(path='st_type.png'); await pg.locator(f'[data-act=setTypePick][data-v={t}]').tap(); await pg.wait_for_timeout(150)
        await typ(0, 'n'); s = (await sets())[0]; assert not s.get('w') and s['reps'] == '' and s['kg'] == '', s
        await typ(0, 'w'); await typ(3, 'f'); assert await labs() == ['A1', '1', '2', 'F'], await labs()
        await typ(2, 'w'); assert await labs() == ['A1', '1', 'A2', 'F']; await typ(2, 'n')
        # abhaken und speichern: f bleibt erhalten, zählt als Arbeitssatz
        for i in range(4):
            await rows.nth(i).locator('.chk').tap(); await pg.wait_for_timeout(120)
        assert await pg.locator('[data-ex]').get_attribute('data-ex') == '1', 'nach dem letzten Satz weiter zur nächsten Übung'
        await pg.locator('.rail [data-ei="0"]').tap(); await pg.wait_for_timeout(150); await pg.screenshot(path='st_done.png')
        await pg.evaluate("document.documentElement.dataset.theme='light'"); await swipe(rows.nth(3), -90); await pg.screenshot(path='st_light.png'); await pg.evaluate("document.documentElement.dataset.theme='dark'")
        # einseitige Übung: Wechsel in beide Richtungen, L/R nur bei Arbeitssätzen; Löschen über das Fenster
        await pg.locator('.rail [data-ei="1"]').tap(); await pg.wait_for_timeout(150); c2 = pg.locator('#main .card:has(.addset)').first; assert await c2.locator('.set.uni').count() == 2
        await c2.locator('button.sn').first.tap(); await pg.locator('[data-act=setTypePick][data-v=f]').tap(); await pg.wait_for_timeout(150); assert await c2.locator('.set.uni.f').count() == 1
        await c2.locator('button.sn').first.tap(); await pg.locator('[data-act=setTypeDel]').tap(); await pg.wait_for_timeout(150); assert await c2.locator('.set.uni').count() == 2
        await pg.locator('[data-act=finish]').tap(); await pg.locator('[data-act=askYes]').tap(); await pg.wait_for_timeout(500)
        w = await pg.evaluate("async () => { const m = await import('./js/store.js'), w = m.S.workouts.at(-1); return { sets: w.entries[0].sets, n: m.workSetCount(w), t: m.setTxt(w.entries[0].sets.at(-1), x => x) }; }")
        assert w['n'] == 3 and w['sets'][-1].get('f') is True and w['sets'][0].get('w') is True and w['t'].endswith(' F') and not any('auto' in x for x in w['sets']), w
        # nachträglich ändern
        await pg.evaluate("async () => { const m = await import('./js/store.js'); (await import('./js/ui.js')).A.editW({ id: m.S.workouts.at(-1).id }); }"); await pg.wait_for_timeout(300)
        await pg.locator('#sheet button.sn').nth(1).tap(); await pg.locator('[data-act=setTypePick][data-v=f]').tap(); await pg.wait_for_timeout(200)
        assert await pg.locator('#sheet .set.f').count() == 2; await pg.locator('[data-act=weSave]').tap(); await pg.wait_for_timeout(300)
        assert await pg.evaluate("async () => (await import('./js/store.js')).S.workouts.at(-1).entries[0].sets.filter(s => s.f).length") == 2
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
