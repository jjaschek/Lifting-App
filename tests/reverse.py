# Reverse Diet (v2.41): vierter Modus, Start vom Diät-Niveau, wöchentliche Steigerung bis zur Erhaltung,
# Woche aussetzen, Ende → Maintain, Makros (Protein bleibt), Einstellungen unter Mehr, Migration
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8801','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8801/'
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('nav button')
        await pg.evaluate("""async () => { const st = await import('/js/store.js');
          st.S.goalModes.cut = { kcal: 1800, p: 150, c: 170, f: 55, fib: 30 }; st.S.goalModes.maintain = { kcal: 2400, p: 150, c: 300, f: 75, fib: 30 };
          st.setModeFrom(st.dk ? st.dk() : new Date().toISOString().slice(0,10), 'cut'); st.save(); }""")
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=modeOpen]'); btns = [x.split('\n')[0] for x in await pg.locator('#sheet [data-act=modePick]').all_inner_texts()]; await pg.click('#sheet [data-act=closeSheet]'); print(btns)
        assert btns == ['Cut', 'Maintain', 'Bulk', 'Reverse'], btns
        await pg.click('[data-act=modeSet][data-v=reverse]'); await pg.wait_for_timeout(300)
        G = """async k => { const st = await import('/js/store.js'), u = await import('/js/util.js'); const key = k || u.dk();
          return { g: st.goalsFor(key), r: st.reverseInfo(key), mode: st.modeOn(key) }; }"""
        r = await pg.evaluate(G, None); print('Start', r)
        assert r['mode'] == 'reverse' and r['r']['start'] == 1800 and r['g']['kcal'] == 1900 and r['r']['target'] == 2400 and r['r']['weeks'] == 6, r
        assert r['g']['p'] == 150 and r['g']['c'] == 170 + round(100 * .7 / 4) and r['g']['f'] == 55 + round(100 * .3 / 9), r['g']
        card = await pg.locator('.revcard').inner_text(); print(card.replace('\n', ' | '))
        assert 'Woche 1/6' in card and 'heute 1.900 kcal' in card
        await pg.screenshot(path=os.path.join(OUT, 'rev1.png'))
        # Vor 15 Tagen begonnen → Woche 3, 1.800 + 3×100; gestern davor bleibt Cut
        await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js');
          const from = u.dk(u.addDays(new Date(), -15)), cut = u.dk(u.addDays(new Date(), -40));
          st.S.modeHist = [{ from: '2000-01-01', mode: 'maintain' }, { from: cut, mode: 'cut' }, { from, mode: 'reverse' }]; st.save(); }""")
        r = await pg.evaluate(G, None); assert r['r']['week'] == 3 and r['g']['kcal'] == 2100, r
        old = await pg.evaluate("async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); const k = u.dk(u.addDays(new Date(), -16)); return [st.modeOn(k), st.goalsFor(k).kcal]; }")
        assert old == ['cut', 1800], old
        first = await pg.evaluate("async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); return st.goalsFor(u.dk(u.addDays(new Date(), -10))).kcal; }")
        # Woche aussetzen: aktuelle Woche zurück auf 2.000, frühere Woche unverändert
        await pg.click('nav [data-tab=train]'); await pg.click('nav [data-tab=food]'); await pg.click('[data-act=revHold]'); await pg.wait_for_timeout(200)
        r = await pg.evaluate(G, None); assert r['g']['kcal'] == 2000 and r['r']['heldNow'], r
        first2 = await pg.evaluate("async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); return st.goalsFor(u.dk(u.addDays(new Date(), -10))).kcal; }")
        assert first == first2 == 1900, (first, first2)   # Woche 1 bleibt unverändert
        await pg.click('[data-act=revHold]'); r = await pg.evaluate(G, None); assert r['g']['kcal'] == 2100, r
        # Eigener Zielwert und Schritt unter Mehr
        await pg.click('nav [data-tab=more]'); await pg.click('[data-act=goalMode][data-v=reverse]'); await pg.wait_for_timeout(200)
        txt = await pg.locator('main').inner_text(); assert 'Zielwert (Erhaltung)' in txt and 'Steigerung' in txt and 'pro Woche, in kcal' in txt
        await pg.click('[data-act=revStep][data-v="150"]'); r = await pg.evaluate(G, None)
        assert r['g']['kcal'] == 1800 + 3 * 150, r
        await pg.screenshot(path=os.path.join(OUT, 'rev_more.png'), full_page=True)
        # Ziel erreicht → Karte und Wechsel zu Maintain mit erreichtem Wert
        await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js');
          st.S.revCfg.target = 2500; st.S.modeHist[1].from = u.dk(u.addDays(new Date(), -100)); st.S.modeHist[2].from = u.dk(u.addDays(new Date(), -60)); st.save(); }""")
        r = await pg.evaluate(G, None); assert r['r']['done'] and r['g']['kcal'] == 2500, r
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(200)
        assert 'Erhaltung erreicht' in await pg.locator('.revcard').inner_text()
        await pg.click('[data-act=revDone]'); r = await pg.evaluate(G, None)
        assert r['mode'] == 'maintain' and r['g']['kcal'] == 2500, r
        # W1: zweite Reverse-Phase ändert die erste nicht rückwirkend
        w1 = await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js');
          const k = n => u.dk(u.addDays(new Date(), n)); const old = k(-190);
          st.S.modeHist = [{ from: '2000-01-01', mode: 'maintain' }, { from: k(-300), mode: 'cut' }];
          st.S.goalModes.cut.kcal = 1800; st.startReverse(k(-200));
          st.setModeFrom(k(-100), 'cut'); const before = st.goalsFor(old).kcal;
          st.S.goalModes.cut.kcal = 1500; st.startReverse(k(0)); st.editReverse({}, { kcal: 1550 });
          return [before, st.goalsFor(old).kcal, st.goalsFor(k(0)).kcal]; }""")
        print('W1', w1); assert w1[0] == w1[1] and w1[2] == 1650, w1
        # W2: Reverse → versehentlich Maintain → Reverse am selben Tag behält den Startwert
        w2 = await pg.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); const t = u.dk();
          const a = st.reverseInfo(t).start; st.setModeFrom(t, 'maintain'); st.startReverse(t); return [a, st.reverseInfo(t).start]; }""")
        assert w2[0] == w2[1] == 1550, w2
        # K1: Start ≥ Ziel fragt nach
        await pg.evaluate("async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); st.S.revCfg.phases = {}; st.setModeFrom(u.dk(), 'bulk'); st.S.goalModes.bulk.kcal = 2800; st.save(); }")
        await pg.click('nav [data-tab=train]'); await pg.click('nav [data-tab=food]'); await pg.click('[data-act=modeSet][data-v=reverse]')
        assert await pg.locator('[data-act=askYes]').count() == 1, 'keine Rückfrage bei Start über Erhaltung'
        await pg.click('[data-act=askNo]') if await pg.locator('[data-act=askNo]').count() else await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(300)
        assert await pg.evaluate("async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'); return st.modeOn(u.dk()); }") == 'bulk'
        # Migration: alter Stand ohne Reverse → Startwerte aus Cut, Standard-Schritt 100
        st = await pg.evaluate("async () => { const st = await import('/js/store.js'); return JSON.parse(JSON.stringify(st.S)); }")
        del st['goalModes']['reverse']; del st['revCfg']
        bad = json.loads(json.dumps(st)); bad['revCfg'] = {'holds': {'2026-03-23': {'a': 1}, 'x': [1]}, 'phases': {'2026-01-01': {'start': 5}}}
        ctx = await b.new_context(); pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.goto(URL + 'version.json'); await pg2.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(st))
        await pg2.goto(URL); await pg2.wait_for_selector('nav button')
        m = await pg2.evaluate("async () => { const st = await import('/js/store.js'); return [st.S.goalModes.reverse.kcal, st.S.revCfg.step, st.S.revCfg.target]; }")
        assert m == [st['goalModes']['cut']['kcal'], 100, 0], m
        # K2: beschädigte holds/phases aus einem Import werden bereinigt, Ernährung-Tab läuft
        await pg2.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(bad)); await ctx.close()
        ctx = await b.new_context(); pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.goto(URL + 'version.json'); await pg2.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(bad))
        await pg2.goto(URL); await pg2.wait_for_selector('nav button')
        c = await pg2.evaluate("async () => { const st = await import('/js/store.js'); return [st.S.revCfg.holds, st.S.revCfg.phases]; }")
        assert c == [{}, {}], c
        await pg2.click('nav [data-tab=food]'); await pg2.wait_for_timeout(300)
        await b.close()
    print('ERR', errs)
asyncio.run(main()); srv.terminate()
