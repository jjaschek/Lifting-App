"""Ernährung: Bedarfsschätzung (TDEE) im Diät-Check-in, eigene Lebensmittel/Vorlagen bearbeiten,
Offline-Suche im Hinzufügen-Sheet, Schnelleintrag (nur kcal & Makros)."""
import asyncio, subprocess, sys, time, json, math
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
PORT = 8797
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ST = "JSON.parse(localStorage.getItem('lift.v1'))"
DK = "const day = 864e5, now = Date.now(), dk = t => { const d = new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };"

async def key(pg, digits):
    for k in digits: await pg.click(f'[data-act=npKey][data-k="{k}"]')
    await pg.click('[data-act=npOk]')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        # Open Food Facts: verzögerte Antwort, damit lokale Treffer während der Suche sichtbar sind
        reqs = []
        async def off(route):
            reqs.append(route.request.url); await asyncio.sleep(1.2)
            body = {'products': [{'code': '4000000000001', 'product_name': 'Skyr Vanille (Online)', 'brands': 'Molkerei', 'nutriments': {'energy-kcal_100g': 80, 'proteins_100g': 10, 'carbohydrates_100g': 9, 'fat_100g': 0.2}}], 'hits': []}
            await route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body=json.dumps(body))
        await pg.route('**/*openfoodfacts.org/**', off)
        await pg.goto(f'http://localhost:{PORT}/'); await pg.wait_for_timeout(400)

        # Teststände über replaceAll() (läuft durch normalize(); eine noch ausstehende Speicherung der App kann sie nicht überschreiben)
        # ---------- Migration: alter Stand mit Schnelleintrag ohne Grammzahl, sonst nichts verloren ----------
        await pg.evaluate("""() => import('./js/store.js').then(m => { const s = JSON.parse(JSON.stringify(m.S)); %s
          s.food.log['2026-01-05'] = [{id:'old1', meal:'b', name:'Brot', g:80, n:{kcal:200,p:6}}, {id:'old2', meal:'l', quick:true, name:'Kantine', n:{kcal:700,p:30}}];
          m.replaceAll(s); })""" % DK)
        await pg.reload(); await pg.wait_for_timeout(500)
        st = await pg.evaluate(ST); l = st['food']['log']['2026-01-05']
        assert len(l) == 2 and l[0]['g'] == 80 and l[1]['g'] == 100 and l[1]['quick'] and l[1]['n']['kcal'] == 700, l

        # ---------- 1a: zu wenig Daten → Hinweis, was fehlt ----------
        await pg.evaluate("""() => import('./js/store.js').then(m => { const s = JSON.parse(JSON.stringify(m.S)); %s
          s.bw = [{d: dk(now), kg: 80}]; s.food.log = {}; for (let i = 1; i <= 3; i++) s.food.log[dk(now - i*day)] = [{id:'x'+i, meal:'b', name:'Essen', g:100, n:{kcal:2000,p:100}}];
          m.replaceAll(s); })""" % DK)
        await pg.reload(); await pg.wait_for_timeout(400)
        e = await pg.evaluate("import('./js/insights.js').then(m => m.tdeeEstimate())")
        print('zu wenig Daten:', e); assert not e['ok'] and any('Essenseinträgen' in x for x in e['need']) and any('letzten 7 Tagen' in x for x in e['need'])
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=body]'); await pg.wait_for_timeout(300)
        t = await pg.locator('#main').inner_text(); assert 'Kalorienbedarf (Schätzung)' in t and 'fehlt noch' in t and 'Essenseinträgen' in t
        assert await pg.locator('[data-act=tdeeApply]').count() == 0

        # ---------- Testdaten: 21 Tage Gewicht (−0,05 kg/Tag), 2.200 kcal/Tag, Cut; Lebensmittel, Vorlagen ----------
        await pg.evaluate("""() => import('./js/store.js').then(m => { const s = JSON.parse(JSON.stringify(m.S)); %s
          s.bw = []; for (let i = 20; i >= 0; i--) s.bw.push({d: dk(now - i*day), kg: Math.round((80 + i*0.05)*100)/100});
          s.modeHist = [{from:'2000-01-01', mode:'cut'}];
          s.goalModes.cut = {kcal: 2400, p: 160, c: 250, f: 70, fib: 30};
          s.food.foods = {
            'own:skyr': {key:'own:skyr', name:'Skyr natur', brand:'', n:{kcal:63,p:11,c:4,f:0.2,sug:4,good:0,bad:0.1,fib:0}, serving:250},
            'own:nuss': {key:'own:nuss', name:'Erdnüsse', brand:'', n:{kcal:600,p:25,c:12,f:49,sug:4,good:40,bad:8,fib:8}, serving:30},
            'own:hah': {key:'own:hah', name:'Hähnchenbrust', brand:'', n:{kcal:110,p:23,c:0,f:1.5,sug:0,good:1,bad:.4,fib:0}},
            'own:mues': {key:'own:mues', name:'Müsli Crunchy', brand:'Kölln', n:{kcal:420,p:9,c:65,f:13}},
            'off:111': {key:'off:111', code:'111', name:'Haferdrink', brand:'Oatly', n:{kcal:46,p:1,c:6.6,f:1.5}} };
          s.food.recent = ['own:skyr','own:nuss','own:hah','off:111']; s.food.fav = ['own:skyr','own:mues'];
          s.food.log = {};
          for (let i = 1; i <= 20; i++) s.food.log[dk(now - i*day)] = [{id:'d'+i, meal:'l', name:'Essen', g:500, n:{kcal:2200,p:150,c:220,f:70}}];
          s.food.log[dk(now)] = [{id:'e1', meal:'b', key:'own:skyr', name:'Skyr natur', g:250, n:{kcal:157.5,p:27.5,c:10,f:.5,sug:10,good:0,bad:.25,fib:0}, portions:1}];
          s.templates = [{id:'t1', name:'Skyr-Frühstück', items:[{key:'own:skyr', name:'Skyr natur', g:250, portions:1, n:{kcal:157.5,p:27.5,c:10,f:.5}}, {key:'own:nuss', name:'Erdnüsse', g:30, n:{kcal:180,p:7.5,c:3.6,f:14.7}}]},
                         {id:'t2', name:'Abendbrot', items:[{name:'Brot', g:100, n:{kcal:250,p:8,c:45,f:3}}]}];
          m.replaceAll(s); })""" % DK)
        await pg.reload(); await pg.wait_for_timeout(500)

        # ---------- 1b: Schätzung + Ein-Tipp-Übernahme ----------
        e = await pg.evaluate("import('./js/insights.js').then(m => m.tdeeEstimate())")
        print('Schätzung:', {k: e[k] for k in ('ok', 'len', 'foodDays', 'intake', 'tdee', 'kgWk', 'rec', 'target', 'goal')})
        assert e['ok'] and e['len'] == 21 and e['foodDays'] == 20 and abs(e['intake'] - 2200) < 1
        assert abs(e['tdee'] - 2585) <= 10, e['tdee']                       # 2.200 + 0,05 kg × 7.700
        kg = e['kg']; exp_cut = e['tdee'] - 0.00625 * kg * 7700 / 7
        assert abs(e['rec']['cut'] - exp_cut) <= 25 and e['rec']['cut'] % 50 == 0, e['rec']
        assert e['rec']['maintain'] == round(e['tdee'] / 50) * 50 and e['rec']['bulk'] > e['rec']['maintain'] and e['target'] == e['rec']['cut']
        assert e['cutRange'][0] < e['target'] < e['cutRange'][1]
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=body]'); await pg.wait_for_timeout(300)
        card = pg.locator('.card:has(.tdee)'); await card.scroll_into_view_if_needed(); await card.screenshot(path='nu_checkin.png')
        ct = await card.inner_text(); assert 'Ø gegessen' in ct and 'Bedarf' in ct and 'Schätzung' in ct
        btn = pg.locator('[data-act=tdeeApply]'); assert await btn.count() == 1 and f"{e['target']:,}".replace(',', '.') in await btn.inner_text()
        await btn.click(); await pg.wait_for_timeout(150)
        assert 'Protein' in await pg.locator('#sheet .ask-t').inner_text()
        await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(400)
        g = (await pg.evaluate(ST))['goalModes']['cut']
        print('neues Cut-Ziel:', g); assert g['kcal'] == e['target'] and g['p'] == 160 and g['f'] == 70 and g['c'] == 250 + math.floor((e['target'] - 2400) / 4 + .5)
        assert await pg.locator('[data-act=tdeeApply]').count() == 0, 'Knopf sollte nach Übernahme verschwinden'

        # ---------- 4: Schnelleintrag ----------
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=foodAdd][data-m=l]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='nu_add.png')
        await pg.click('[data-act=quickAdd]'); await pg.wait_for_timeout(150)
        await pg.click('[data-act=qkSave]'); await pg.wait_for_timeout(100)
        assert await pg.locator('[data-act=qkSave]').count() == 1, 'ohne kcal darf nicht gespeichert werden'
        await pg.fill('[data-in=qkName]', 'Kantine Pasta')
        await pg.click('[data-act=qkPad][data-k=kcal]'); await key(pg, '650')
        await pg.click('[data-act=qkPad][data-k=p]'); await key(pg, '35')
        await pg.screenshot(path='nu_quick.png')
        await pg.click('[data-act=qkSave]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST); today = [x for k, v in st['food']['log'].items() for x in v if x.get('quick')]
        assert len(today) == 1 and today[0]['meal'] == 'l' and today[0]['n']['kcal'] == 650 and today[0]['n']['p'] == 35 and today[0]['n']['c'] == 0 and today[0]['name'] == 'Kantine Pasta', today
        row = pg.locator(f'[data-act=entryEdit][data-id="{today[0]["id"]}"]'); rt = await row.inner_text()
        assert 'Schnelleintrag' in rt and ' g ·' not in rt.replace('P 35', ''), rt
        assert '650' in await pg.locator('[data-fold=meal-l]').inner_text()
        await row.click(); await pg.wait_for_timeout(150)
        assert await pg.input_value('[data-in=qkName]') == 'Kantine Pasta'
        await pg.click('[data-act=qkPad][data-k=kcal]'); await key(pg, '700'); await pg.click('[data-act=mealSet][data-v=d]')
        await pg.click('[data-act=qkSave]'); await pg.wait_for_timeout(400)
        q = [x for v in (await pg.evaluate(ST))['food']['log'].values() for x in v if x.get('quick')]
        assert len(q) == 1 and q[0]['n']['kcal'] == 700 and q[0]['meal'] == 'd', q

        # ---------- 2: eigene Lebensmittel bearbeiten / löschen, Listen bereinigen ----------
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.click('[data-act=foodTab][data-v=own]'); await pg.wait_for_timeout(150)
        ot = await pg.locator('#foodBody').inner_text()
        assert 'Skyr natur' in ot and 'Müsli Crunchy' in ot and 'Haferdrink' not in ot, ot   # nur eigene (own:)
        await pg.screenshot(path='nu_own.png')
        await pg.click('[data-act=ownEdit][data-key="own:skyr"]'); await pg.wait_for_timeout(150)
        assert await pg.input_value('[data-in=ownName]') == 'Skyr natur'
        await pg.fill('[data-in=ownName]', 'Skyr Light'); await pg.click('[data-act=ownPad][data-k=kcal]'); await key(pg, '50')
        await pg.click('[data-act=ownPad][data-k=serving]'); await key(pg, '150')
        await pg.screenshot(path='nu_ownedit.png')
        await pg.click('[data-act=ownSave]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST); f = st['food']['foods']['own:skyr']; e1 = [x for v in st['food']['log'].values() for x in v if x['id'] == 'e1'][0]
        assert f['name'] == 'Skyr Light' and f['n']['kcal'] == 50 and f['n']['p'] == 11 and f['serving'] == 150, f
        assert e1['name'] == 'Skyr natur' and e1['n']['kcal'] == 157.5 and e1['g'] == 250, e1                  # Tagebuch unverändert
        assert 'Skyr Light' in await pg.locator('#foodBody').inner_text()
        # Löschen
        await pg.click('[data-act=ownEdit][data-key="own:nuss"]'); await pg.click('[data-act=ownDel]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST)
        assert 'own:nuss' not in st['food']['foods'] and 'own:nuss' not in st['food']['recent'], st['food']['recent']
        assert 'Erdnüsse' not in await pg.locator('#foodBody').inner_text()
        # Zuletzt / Favoriten entfernen
        await pg.click('[data-act=foodTab][data-v=recent]'); await pg.click('[data-act=foodUnlist][data-key="own:hah"][data-l=recent]'); await pg.wait_for_timeout(350)
        await pg.click('[data-act=foodTab][data-v=fav]'); await pg.click('[data-act=foodUnlist][data-key="own:skyr"][data-l=fav]'); await pg.wait_for_timeout(350)
        st = await pg.evaluate(ST)
        assert 'own:hah' not in st['food']['recent'] and st['food']['fav'] == ['own:mues'] and 'own:hah' in st['food']['foods'], (st['food']['recent'], st['food']['fav'])
        await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(200)
        # Alten Eintrag öffnen + speichern: behält seine Nährwerte, überschreibt das bearbeitete Lebensmittel nicht
        await pg.click('[data-act=entryEdit][data-id=e1]'); await pg.wait_for_timeout(150)
        await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate(ST); e1 = [x for v in st['food']['log'].values() for x in v if x['id'] == 'e1'][0]
        assert abs(e1['n']['kcal'] - 157.5) < .01 and st['food']['foods']['own:skyr']['n']['kcal'] == 50 and st['food']['foods']['own:skyr']['name'] == 'Skyr Light', (e1, st['food']['foods']['own:skyr'])

        # ---------- 2: Vorlagen umbenennen, Mengen ändern, Bestandteile entfernen, löschen ----------
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.click('[data-act=foodTab][data-v=tpl]'); await pg.wait_for_timeout(150)
        await pg.click('[data-act=tplEdit][data-id=t1]'); await pg.wait_for_timeout(150)
        await pg.fill('[data-in=tplEdName]', 'Skyr-Bowl')
        await pg.click('[data-act=tplItemG][data-i="0"]'); await key(pg, '500')
        await pg.click('[data-act=tplItemDel][data-i="1"]'); await pg.wait_for_timeout(100)
        await pg.screenshot(path='nu_tpledit.png')
        await pg.click('[data-act=tplEdSave]'); await pg.wait_for_timeout(400)
        tp = [t for t in (await pg.evaluate(ST))['templates'] if t['id'] == 't1'][0]
        assert tp['name'] == 'Skyr-Bowl' and len(tp['items']) == 1 and tp['items'][0]['g'] == 500 and abs(tp['items'][0]['n']['kcal'] - 315) < .01 and 'portions' not in tp['items'][0], tp
        assert 'Skyr-Bowl' in await pg.locator('#foodBody').inner_text()
        await pg.click('[data-act=tplEdit][data-id=t2]'); await pg.click('[data-act=tplEdDel]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(400)
        tps = (await pg.evaluate(ST))['templates']; assert [t['id'] for t in tps] == ['t1'], tps

        # ---------- 3: Offline-Suche / lokale Treffer ----------
        await pg.locator('#foodQ').press_sequentially('MUESLI', delay=30); await pg.wait_for_timeout(100)
        assert await pg.input_value('#foodQ') == 'MUESLI' and await pg.evaluate("document.activeElement.id") == 'foodQ', 'Fokus/Eingabe verloren'
        lt = await pg.locator('#foodBody').inner_text(); assert 'Bei dir gespeichert' in lt and 'Müsli Crunchy' in lt, lt
        await pg.fill('#foodQ', 'kolln');  lt = await pg.locator('#foodBody').inner_text(); assert 'Müsli Crunchy' in lt, 'Marke ohne Umlaut'
        await pg.fill('#foodQ', 'bowl'); lt = await pg.locator('#foodBody').inner_text(); assert 'Skyr-Bowl' in lt and 'Vorlage' in lt, lt
        await pg.fill('#foodQ', 'hafer'); assert 'Haferdrink' in await pg.locator('#foodBody').inner_text()
        await pg.fill('#foodQ', 'xyzzy'); assert 'Nichts Gespeichertes' in await pg.locator('#foodBody').inner_text()
        # lokale Treffer bleiben während der Online-Suche sichtbar, danach beides
        await pg.fill('#foodQ', 'skyr'); await pg.click('[data-act=foodSearch]'); await pg.wait_for_timeout(300)
        assert await pg.locator('#foodBody .spin').count() == 1 and 'Skyr Light' in await pg.locator('#foodBody').inner_text()
        await pg.screenshot(path='nu_search_loading.png')
        await pg.wait_for_selector('#foodBody >> text=Skyr Vanille (Online)', timeout=5000)
        lt = await pg.locator('#foodBody').inner_text(); assert 'Skyr Light' in lt and 'Open Food Facts' in lt
        await pg.screenshot(path='nu_search.png')
        # Lokaler Treffer lässt sich eintragen
        await pg.locator('#foodBody [data-act=foodPick][data-key="own:skyr"]').click(); await pg.wait_for_timeout(150)
        assert 'Skyr Light' in await pg.locator('#sheet').inner_text(); await pg.click('[data-act=closeSheet]')
        # ohne Netz: keine Anfrage, nur lokale Treffer mit Hinweis
        await ctx.set_offline(True); n0 = len(reqs)
        await pg.fill('#foodQ', 'Müsli'); lt = await pg.locator('#foodBody').inner_text()
        assert 'Offline' in lt and 'Müsli Crunchy' in lt, lt
        await pg.click('[data-act=foodSearch]'); await pg.wait_for_timeout(300)
        lt = await pg.locator('#foodBody').inner_text()
        assert len(reqs) == n0 and 'Keine Internetverbindung' in lt and 'Müsli Crunchy' in lt, lt
        await pg.screenshot(path='nu_offline.png')
        await ctx.set_offline(False)
        await pg.click('[data-act=foodClear]'); await pg.wait_for_timeout(100)
        assert await pg.input_value('#foodQ') == '' and await pg.locator('#foodBody [data-act=foodTab]').count() == 4
        await pg.click('#sheet [data-act=closeSheet]')

        # Hellmodus-Ansicht
        await pg.click('nav [data-tab=more]'); await pg.click('[data-act=themeSet][data-v=light]'); await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.click('[data-act=foodTab][data-v=own]'); await pg.wait_for_timeout(200); await pg.screenshot(path='nu_light.png')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
