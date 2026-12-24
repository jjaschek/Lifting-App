# Krankheitstage (v2.42): heute krank melden/zurücknehmen, im Plan-Tab für vergangene Tage eintragen,
# Anzeige in Wochenleiste und Plan, Serie wird überbrückt (zählt nicht mit), Migration
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8802','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8802/'
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('nav button')
        # Plan für heute, dann krank melden
        await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js');
          st.S.week[u.wdIdx(new Date())] = st.S.plans[0].id; st.save(); }""")
        await pg.click('nav [data-tab=plan]'); await pg.click('nav [data-tab=train]')
        await pg.click('[data-act=sickToday][data-v="1"]'); await pg.wait_for_timeout(300)
        hero = await pg.locator('.hero').inner_text(); print(hero.replace('\n', ' | '))
        assert 'Krank' in hero and 'statt Push' in hero and await pg.locator('[data-act=startPlan]').count() == 0
        assert await pg.locator('.strip .mark.sick').count() == 1
        await pg.screenshot(path=os.path.join(OUT, 'sick_train.png'))
        # Plan-Tab: Tag zeigt Krank, geplante Trainings ohne Krankheitstag
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(200)
        assert await pg.locator('.day.sick .dp').inner_text() == 'Krank'
        assert 'Krankheitstag' in await pg.locator('main').inner_text()
        await pg.screenshot(path=os.path.join(OUT, 'sick_plan.png'))
        # zurücknehmen
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=sickToday][data-v="0"]'); await pg.wait_for_timeout(200)
        assert await pg.locator('[data-act=startPlan]').count() == 1 and await pg.locator('.strip .mark.sick').count() == 0
        # Vergangenen Tag im Plan-Tab als krank eintragen; zukünftige Tage bieten das nicht an
        await pg.click('nav [data-tab=plan]')
        past = await pg.evaluate("async () => { const u = await import('/js/util.js'); return u.dk(u.addDays(new Date(), -1)); }")
        fut = await pg.evaluate("async () => { const u = await import('/js/util.js'); return u.dk(u.addDays(new Date(), 1)); }")
        if await pg.locator(f'[data-act=dayPick][data-k="{fut}"]').count():
            await pg.click(f'[data-act=dayPick][data-k="{fut}"]'); await pg.wait_for_timeout(200)
            assert await pg.locator('[data-act=daySick]').count() == 0; await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.locator(f'[data-act=dayPick][data-k="{past}"]').count():
            await pg.click(f'[data-act=dayPick][data-k="{past}"]'); await pg.click('[data-act=daySick]'); await pg.wait_for_timeout(200)
            assert await pg.evaluate(f"async () => (await import('/js/store.js')).isSick('{past}')")
        # Serie: Training vor 3 und vor 1 Tag(en), dazwischen krank → Serie 2 (Krankheitstag zählt nicht, unterbricht nicht)
        g = await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'), gm = await import('/js/game.js');
          const at = n => { const d = u.addDays(new Date(), -n); d.setHours(10, 0, 0, 0); return +d; };
          st.S.sick = []; st.S.workouts = [3, 1].map(n => ({ id: 'w' + n, planId: '', start: at(n), end: at(n) + 3600e3, entries: [] }));
          st.save(); const a = gm.computeGame().streaks.active;
          st.setSick(u.dk(u.addDays(new Date(), -2)), true); const b = gm.computeGame();
          return [a, b.streaks.active, b.bestActive]; }""")
        print('Serie', g); assert g == [1, 2, 2], g
        # Migration: alter Stand ohne sick, kaputte Einträge werden bereinigt
        st = await pg.evaluate("async () => JSON.parse(JSON.stringify((await import('/js/store.js')).S))")
        st['sick'] = ['2026-12-01', 'x', 5, '2026-12-01', '2026-13-45', None]
        ctx = await b.new_context(); pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.goto(URL + 'version.json'); await pg2.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(st))
        await pg2.goto(URL); await pg2.wait_for_selector('nav button')
        assert await pg2.evaluate("async () => (await import('/js/store.js')).S.sick") == ['2026-12-01']
        await b.close()
    print('ERR', errs)
    assert not errs, errs
asyncio.run(main()); srv.terminate()
