"""v2.50: Supersätze, Dropsätze, RIR, Notizen, Scheibenrechner, Tagesform, Plan-Generator, Cardio-Arten, Wasser, Mikronährstoffe, Fotos."""
import asyncio, base64, io, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8798', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
ST = "async () => JSON.parse(JSON.stringify((await import('./js/store.js')).S))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8798/'); await pg.wait_for_selector('nav button')
        S = lambda: pg.evaluate(ST)
        act = lambda a, d={}: pg.evaluate("async ([a, d]) => { const u = await import('./js/ui.js'); await u.A[a](d); }", [a, d])
        shot = lambda n: pg.screenshot(path=f'v250_{n}.png')
        assert all(isinstance(p_['ss'], dict) for p_ in (await S())['plans']), 'Pläne ohne ss'
        # ---- Scheibenrechner ----
        r = await pg.evaluate("""async () => { const m = await import('./js/plates.js'), D = [25, 20, 15, 10, 5, 2.5, 1.25]; const ex = n => ({ name: n, cfg: {} });
          return [m.platesFor(100, 20, D), m.platesFor(62.5, 20, D), m.platesFor(61, 20, D), m.platesFor(15, 20, D), m.platesFor(20, 20, D), m.barOf(ex('Bankdrücken')), m.barOf(ex('Kurzhantel-Bankdrücken')), m.barOf(ex('SZ-Curls')), m.barOf(ex('Brustpresse (Maschine)')), m.barOf({ name: 'Bankdrücken', cfg: { bar: 0 } })]; }""")
        assert r[0] == {'list': [25, 15], 'rest': 0} and r[1] == {'list': [20, 1.25], 'rest': 0} and r[2] == {'list': [20], 'rest': 1} and r[3] is None and r[4]['list'] == [] and r[5:] == [20, 0, 10, 0, 0], r
        # ---- Supersatz + Dropsatz + RIR + Notiz im Training ----
        await pg.evaluate("""async () => { const { S, save } = await import('./js/store.js'), u = await import('./js/ui.js'), id = n => S.exercises.find(e => e.name === n);
          for (const n of ['Bankdrücken', 'Langhantelrudern', 'Beinstrecker']) Object.assign(id(n).cfg, { warm: 0, sets: 2, kg: 60, repMin: 8, repMax: 12, step: 2.5 });
          const ids = ['Bankdrücken', 'Langhantelrudern', 'Beinstrecker'].map(n => id(n).id); S.plans.push({ id: 'ssp', name: 'SS', color: '#a3e635', ex: ids, ss: { [ids[0]]: true } }); save(); u.A.startPlan({ id: 'ssp' }); }""")
        await pg.wait_for_timeout(300)
        assert await pg.locator('.rl.lnk').count() == 1 and await pg.locator('.sstag').first.inner_text() == 'Supersatz · Übung 1 von 2'
        done = lambda e, s: pg.click(f'[data-act=done][data-ei="{e}"][data-si="{s}"]')
        await done(0, 0); await pg.wait_for_timeout(200); assert await pg.locator('#rest').is_hidden() and 'Langhantelrudern' in await pg.inner_text('#toast'), 'im Supersatz keine Pause'
        await done(1, 0); await pg.wait_for_timeout(200); assert await pg.locator('#rest').is_visible(), 'Pause nach der Runde'
        assert (await S())['active']['rest']['ex'].startswith('Bankdrücken'), 'nächster Satz ist wieder Übung 1'
        # Dropsatz: ohne Pause, 20 % leichter vorgeschlagen
        await pg.click('.rail [data-ei="2"]'); await pg.click('[data-act=addSet][data-ei="2"]'); await pg.click('[data-act=setTypeOpen][data-ei="2"][data-si="1"]'); await pg.click('[data-act=setTypePick][data-v=d]'); await pg.wait_for_timeout(150)
        ph = await pg.inner_text('[data-act=editSet][data-ei="2"][data-si="1"][data-f=kg]'); assert ph == '47,5', ph
        await done(2, 0); await pg.wait_for_timeout(200); assert await pg.locator('#rest').is_hidden() and 'Dropsatz' in await pg.inner_text('#toast')
        await done(2, 1); await pg.wait_for_timeout(200); assert await pg.locator('#rest').is_visible()
        await pg.click('.rail [data-ei="2"]'); R = '[data-act=rirOpen][data-ei="2"][data-si="0"]'; assert await pg.inner_text(R) == '0', 'RIR steht standardmäßig auf 0'
        x = await pg.evaluate("s=>{const r=document.querySelector(s),c=r.parentNode.querySelector('.chk');return [c.getBoundingClientRect().right,r.getBoundingClientRect().left,r.getBoundingClientRect().right,innerWidth]}", R); assert x[0] < x[1] and x[2] < x[3], x
        await pg.click(R); await shot('rir'); await pg.click('[data-act=rirSet][data-v="2"]'); await pg.wait_for_timeout(150); assert await pg.inner_text(R) == '2'
        await pg.click('[data-act=setTypeOpen][data-ei="2"][data-si="0"]'); await shot('type'); await pg.click('[data-act=closeSheet]')
        # Notizen, Scheiben im Zahlenblock
        await pg.click('.rail [data-ei="0"]'); await pg.click('[data-act=exMenu][data-ei="0"]'); await shot('menu'); await pg.click('#sheet [data-act=noteEx]'); await pg.fill('#noteIn', 'Griff: <b>Ring</b>'); await pg.click('[data-act=noteOk]'); await pg.wait_for_timeout(150)
        assert await pg.locator('#modal').is_hidden() and 'Griff: <b>Ring</b>' in await pg.locator('.exnote').first.inner_text()
        await pg.click('[data-act=noteW]'); await pg.fill('#noteIn', 'Gut geschlafen'); await pg.click('[data-act=noteOk]')
        await pg.click('[data-act=editSet][data-ei="0"][data-si="1"][data-f=kg]'); await pg.wait_for_selector('.np-note'); t = await pg.inner_text('.np-note'); assert 'Je Seite: 20' in t, t
        for k in '105': await pg.click(f'[data-act=npKey][data-k="{k}"]')
        t = await pg.inner_text('.np-note'); assert '25 + 15 + 2,5' in t, t; await pg.wait_for_timeout(300); await shot('plates'); await pg.click('#sheet [data-act=closeSheet]')
        # Verschieben und Lösen
        await pg.click('.rail [data-ei="2"]'); await pg.click('[data-act=exMenu][data-ei="2"]'); await pg.click('[data-act=exUp]'); await pg.wait_for_timeout(200)
        a = (await S())['active']['entries']; assert a[0].get('ss') and not a[1].get('ss') and len(a[1]['sets']) == 3
        assert await pg.locator('[data-ex]').get_attribute('data-ex') == '1', 'Fokus folgt der verschobenen Übung'
        await pg.click('.rail [data-ei="0"]'); await pg.click('[data-act=exMenu][data-ei="0"]'); await pg.click('[data-act=ssTgl]'); await pg.wait_for_timeout(150); assert await pg.locator('.rl.lnk').count() == 0
        await shot('train')
        await pg.click('[data-act=finish]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(500)
        w = (await S())['workouts'][-1]; ds = [s for e in w['entries'] for s in e['sets'] if s.get('d')]; assert len(ds) == 1 and ds[0]['kg'] == 47.5 and w['note'] == 'Gut geschlafen' and any(s.get('rir') == 2 for e in w['entries'] for s in e['sets']) and all(('rir' in s) != bool(s.get('w')) for e in w['entries'] for s in e['sets']), w
        # ---- Tagesform ----
        await pg.evaluate("async () => { const m = await import('./js/store.js'); m.S.workouts = []; m.save(); (await import('./js/ui.js')).render(); }")
        await act('readyOpen'); await pg.click('[data-act=readySleep][data-v="5"]'); await pg.click('[data-act=readySore][data-v=Brust]'); await shot('ready'); await pg.click('[data-act=readySave]')
        await act('startPlan', {'id': 'ssp'}); await pg.wait_for_timeout(200); a = (await S())['active']['entries']
        assert len(a[0]['sets']) == 1 and a[0]['fac'] == .9 and len(a[1]['sets']) == 2 and a[1]['fac'] == .95, a
        assert await pg.inner_text('[data-act=editSet][data-ei="0"][data-si="0"][data-f=kg]') == '60'   # ohne Verlauf: Startgewicht
        assert 'An deine Tagesform angepasst' in await pg.inner_text('#main'); await act('readyClear')
        await pg.evaluate("async () => { const m = await import('./js/store.js'); m.S.active = null; m.save(); (await import('./js/ui.js')).render(); }")
        # ---- Plan-Generator: alle Kombinationen gültig, keine Doppelungen am Tag ----
        bad = await pg.evaluate("""async () => { const g = await import('./js/views/plangen.js'), { S, exById } = await import('./js/store.js'), out = [];
          for (const goal of ['muscle', 'strength', 'cut']) for (const days of [2, 3, 4, 5, 6]) for (const min of [45, 60, 75, 90]) for (const eq of ['g', 'k', 'b']) for (const focus of ['', 'Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Core']) {
            const p = g.buildPlan({ goal, days, min, eq, focus }); if (p.length !== days || new Set(p.map(x => x.day)).size !== days || new Set(p.map(x => x.name)).size !== days) out.push(['tage', days, eq]);
            for (const d of p) { const ids = d.items.map(i => i.ex); if (ids.length < (eq === 'b' ? 1 : 3) || new Set(ids).size !== ids.length || ids.some(i => !exById(i))) out.push([days, min, eq, focus, d.name, ids.length]); } }
          return out.slice(0, 8); }""")
        assert bad == [], bad
        await pg.click('nav [data-tab=plan]'); before = await S(); await pg.click('[data-act=pgOpen]'); await pg.click('[data-act=pgSet][data-k=days][data-v="3"]'); await pg.wait_for_timeout(300); await shot('gen'); await pg.click('[data-act=pgBuild]')
        first = await pg.locator('[data-act=pgSwap] b').first.inner_text(); await pg.locator('[data-act=pgSwap]').first.click(); assert await pg.locator('[data-act=pgSwap] b').first.inner_text() != first; await pg.wait_for_timeout(300); await shot('gen2')
        await pg.click('[data-act=pgSave]')
        if await pg.locator('[data-act=askYes]').count(): await pg.click('[data-act=askYes]')
        await pg.wait_for_timeout(400); s = await S(); assert len(s['plans']) == len(before['plans']) + 3 and sorted(s['week']) == ['0', '2', '4'], s['week']
        inplans = {i for pl in before['plans'] for i in pl['ex']}; o = {e['id']: e['cfg'] for e in before['exercises']}
        assert all(e['cfg'] == o[e['id']] for e in s['exercises'] if e['id'] in inplans), 'genutzte Übungen verändert'
        # ---- Cardio-Arten ----
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=cardioNew]'); await pg.click('[data-act=cdAll]'); assert await pg.locator('[data-act=cdType]').count() == 49; await pg.wait_for_timeout(300); await shot('cardio')
        kc = {}
        for t_ in await pg.evaluate("async () => Object.keys((await import('./js/views/cardio.js')).CARDIO_TYPES)"):
            if await pg.locator(f'[data-act=cdType][data-v={t_}]').count() == 0: await pg.click('[data-act=cdAll]')
            await pg.click(f'[data-act=cdType][data-v={t_}]'); await pg.click('[data-act=cdSave]'); await pg.wait_for_timeout(60); c = (await S())['cardio'][-1]; kc[t_] = c['kcal']; assert c['type'] == t_ and c['kcal'] > 0, c
            await pg.click('[data-act=cardioNew]')
        await pg.click('#sheet [data-act=closeSheet]')
        assert abs(kc['swim'] - round((5.8 - 1) * 3.5 * 75 / 200 * 45)) <= 25, kc   # Standardkörper: MET − Grundumsatz
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=cardio]'); await pg.wait_for_timeout(200)
        # ---- Wasser + Mikronährstoffe ----
        await pg.click('nav [data-tab=food]'); await pg.click('[data-act=waterAdd][data-v="500"]'); await pg.click('[data-act=waterAdd][data-v="250"]'); await pg.click('[data-act=waterAdd][data-v="-250"]'); s = await S(); assert list(s['food']['water'].values()) == [500]
        m = await pg.evaluate("""async () => { const o = await import('./js/off.js'), st = await import('./js/store.js'), d = (await import('./js/util.js')).dk();
          const p = o.parseOFF({ code: '1', product_name: 'Milch', nutriments: { 'energy-kcal_100g': 60, salt_100g: .1, calcium_100g: .12, 'vitamin-d_100g': 1e-6, 'vitamin-b12_100g': '' } }), n = st.scaleN(p.n, 200);
          st.S.food.log[d] = [{ id: 'a', meal: 'b', name: 'Milch', g: 200, n }, { id: 'b', meal: 'b', name: 'Alt', g: 100, n: { kcal: 10 } }]; st.save(); (await import('./js/ui.js')).render();
          const { sanitizeImport } = await import('./js/views/more.js'), im = sanitizeImport(JSON.parse(JSON.stringify(st.S))).data; return { t: st.microTotals(d), n, im: im.food.log[d][0].n.ca }; }""")
        assert abs(m['t']['ca']['v'] - 240) < 1e-6 and m['t']['ca']['n'] == 1 and abs(m['t']['vd']['v'] - 2) < 1e-6 and 'vb12' not in m['t'] and abs(m['im'] - 240) < 1e-6, m
        await pg.click('[data-act=microTgl]'); t = await pg.locator('.micro').all_inner_texts(); assert any('Kalzium' in x and '30 %' in x and '1 von 2' in x for x in t) and any('keine Angaben' in x for x in t), t
        await pg.locator('.micro').first.scroll_into_view_if_needed(); await shot('micro'); await pg.locator('.water').scroll_into_view_if_needed(); await shot('water')
        # ---- Fortschrittsfotos ----
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=body]')
        for pose in ('front', 'side'):
            await pg.click('[data-act=phAdd]'); await pg.click(f'[data-act=phPose][data-v={pose}]'); await pg.set_input_files('#photoIn', {'name': 'a.png', 'mimeType': 'image/png', 'buffer': PNG}); await pg.wait_for_timeout(400)
        assert len((await S())['photos']) == 2 and await pg.locator('.phgrid img[src^=blob]').count() == 2
        await pg.click('[data-act=phCompare]'); await pg.wait_for_timeout(300); await shot('photos'); assert await pg.locator('#sheet .grid2 img[src^=blob]').count() == 2; await pg.click('#sheet [data-act=closeSheet]')
        snap = await pg.evaluate("async () => JSON.stringify((await import('./js/social.js')).buildSnap())"); assert 'photo-' not in snap and 'Gut geschlafen' not in snap, 'privat bleibt privat'
        await pg.locator('[data-act=phOpen]').first.click(); await pg.click('[data-act=phDel]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(300); assert len((await S())['photos']) == 1
        await pg.reload(); await pg.wait_for_selector('nav button'); assert len((await S())['photos']) == 1
        print('ERR', errs); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
