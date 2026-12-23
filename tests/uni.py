import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8791','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def key(pg, digits):
    if await pg.locator('[data-act=npClr]').count(): await pg.click('[data-act=npClr]')
    for k in digits: await pg.click(f'[data-act=npKey][data-k="{k}"]')
    await pg.click('[data-act=npOk]'); await pg.wait_for_timeout(120)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8791/'); await pg.wait_for_timeout(400)
        # bestehender Nutzer ohne die neue Migration
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); s.mig = s.mig.filter(m => m !== 'ex-2026-12-unilateral' && m !== 'uni-flag-2026-12');
          s.exercises = s.exercises.filter(e => !e.name.includes(' · ein')); s.exercises.forEach(e => delete e.uni); localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        uni = [e['name'] for e in st['exercises'] if e.get('uni')]
        print('einseitig:', len(uni), '| Beispiele:', uni[:3], '| Kurzhantelrudern einarmig uni:', 'Kurzhantelrudern einarmig' in uni)
        assert 'Kurzhantelrudern einarmig' in uni and any(' · ein' in n for n in uni), uni
        assert 'uni-flag-2026-12' in st['mig'], st['mig']
        # Freies Training mit einarmigen Curls
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick][data-id=""]').click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=addEx]'); await pg.fill('#sheet input', 'Kurzhantel-Curls · ein'); await pg.wait_for_timeout(300)
        await pg.locator('#sheet [data-act=pickEx], #sheet .li').first.click(); await pg.wait_for_timeout(300)
        rows = await pg.locator('.set.uni').count(); print('L/R-Zeilen:', rows); assert rows >= 1, rows
        await pg.locator('.set.uni [data-f=kg]').first.click(); await key(pg, '14')
        await pg.locator('.set.uni [data-f=reps]').first.click(); await key(pg, '12')
        await pg.locator('.set.uni [data-f=repsR]').first.click(); await key(pg, '10')
        await pg.locator('.set.uni').first.screenshot(path='u_row_before.png')
        await pg.locator('.set.uni .chk').first.click(); await pg.wait_for_timeout(400)   # Speichern ist entprellt (250 ms)
        a = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).active.entries[0].sets")
        s1 = [x for x in a if not x.get('w')][0]
        print('Satz 1 nach Abhaken:', {k: s1.get(k) for k in ('kg','reps','kgR','repsR','done')})
        assert s1['done'] and s1['kg'] == '14' and s1['reps'] == '12' and s1['kgR'] == '14' and s1['repsR'] == '10', s1
        await pg.locator('.card:has(.set.uni)').first.screenshot(path='u_card.png')
        await pg.click('[data-act=finish]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(500)
        w = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('lift.v1')); return s.workouts[s.workouts.length-1]; })()")
        print('gespeichert:', w['entries'][0]['sets'])
        ws = [x for x in w['entries'][0]['sets'] if not x.get('w')]
        assert len(ws) == 1 and ws[0] == {'kg': 14, 'reps': 12, 'kgR': 14, 'repsR': 10, 'rir': 0}, ws
        vol = await pg.evaluate("import('./js/store.js').then(m => { const s=m.S; const w=s.workouts[s.workouts.length-1]; return [m.volume(w), m.setE1(w.entries[0].sets[0])]; })")
        print('Volumen (14×12 + 14×10 = 308):', vol[0], '| 1RM stärkere Seite:', round(vol[1],1))
        e1 = await pg.evaluate("import('./js/store.js').then(m => [m.e1rm(14,12), m.e1rm(14,10)])")
        assert abs(vol[0] - 308) < 0.01, vol
        assert abs(vol[1] - max(e1)) < 0.01 and e1[0] > e1[1], (vol, e1)
        t = await pg.evaluate("document.getElementById('main').textContent"); print('Verlauf zeigt L/R:', 'L 14×12 / R 14×10' in t)
        # „Einseitig“ ausschalten → bleibt nach Neuladen aus
        await pg.evaluate("import('./js/store.js').then(m => { const e = m.S.exercises.find(x => x.name === 'Kurzhantel-Curls · einarmig') || m.S.exercises.find(x => x.name.includes(' · ein')); delete e.uni; m.save(); window._uniName = e.name; })")
        nm = await pg.evaluate("window._uniName")
        await pg.reload(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        ex = next(e for e in st['exercises'] if e['name'] == nm)
        assert not ex.get('uni'), ex; print('Einseitig aus nach Neuladen:', nm)
        # Ausschalten mitten im Training: keine R-Werte speichern
        await pg.evaluate("import('./js/store.js').then(m => { m.S.exercises.find(x => x.name === 'Kurzhantelrudern einarmig').uni = true; m.save(); })")
        await pg.reload(); await pg.wait_for_timeout(400)
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick][data-id=""]').click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=addEx]'); await pg.fill('#sheet input', 'Kurzhantelrudern einarmig'); await pg.wait_for_timeout(300)
        await pg.locator('#sheet [data-act=pickEx], #sheet .li').first.click(); await pg.wait_for_timeout(300)
        await pg.locator('.set.uni [data-f=kg]').first.click(); await key(pg, '20')
        await pg.locator('.set.uni [data-f=reps]').first.click(); await key(pg, '8')
        await pg.locator('.set.uni [data-f=kgR]').first.click(); await key(pg, '30')
        await pg.locator('.set.uni [data-f=repsR]').first.click(); await key(pg, '9')
        await pg.evaluate("import('./js/store.js').then(m => { delete m.S.exercises.find(x => x.name === 'Kurzhantelrudern einarmig').uni; m.save(); })")
        await pg.click('nav [data-tab=food]'); await pg.click('nav [data-tab=train]'); await pg.wait_for_timeout(300)
        assert await pg.locator('.set.uni').count() == 0
        await pg.locator('.set:not(.w):not(.head) .chk').first.click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=finish]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(500)
        w = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('lift.v1')); return s.workouts[s.workouts.length-1]; })()")
        ws = [x for x in w['entries'][0]['sets'] if not x.get('w')]
        print('nach Ausschalten gespeichert:', ws)
        assert ws == [{'kg': 20, 'reps': 8, 'rir': 0}], ws
        vol2 = await pg.evaluate("import('./js/store.js').then(m => m.volume(m.S.workouts[m.S.workouts.length-1]))")
        assert abs(vol2 - 160) < 0.01, vol2
        # Ernährung: eigene Grammzahl
        await pg.wait_for_timeout(350); await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); s.food.foods['own:hafer'] = {key:'own:hafer', name:'Haferflocken', brand:'', n:{kcal:370,p:13,c:59,f:7,sug:1,good:5,bad:1.3,fib:10}, serving:40}; s.food.recent=['own:hafer']; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        await pg.locator('[data-act=foodAdd]').first.click(); await pg.wait_for_timeout(300)
        await pg.locator('#sheet .li').filter(has_text='Haferflocken').first.click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path='u_amount.png')
        big0 = await pg.locator('#sheet .bigamt').text_content()
        await pg.locator('.chip[data-act=gramsPad]').click(); await key(pg, '123456789')
        big = await pg.locator('#sheet .bigamt').text_content(); print('vorher:', big0, '| nach 123456789:', big)
        assert big == big0, (big0, big)
        await pg.locator('.chip[data-act=gramsPad]').click(); await key(pg, '9000')
        big2 = await pg.locator('#sheet .bigamt').text_content(); print('nach 9000:', big2)
        assert big2 == big and '9000' not in big2.replace('.', ''), big2
        await pg.locator('.chip[data-act=gramsPad]').click(); await key(pg, '37')
        await pg.screenshot(path='u_amount2.png')
        await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(300)
        e = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('lift.v1')).food.log).flat().find(x => x.name==='Haferflocken')")
        print('Haferflocken gespeichert:', e['g'], 'g ·', round(e['n']['kcal']), 'kcal (erwartet 37 g · 137 kcal)')
        assert e['g'] == 37 and round(e['n']['kcal']) == 137, e
        assert not errs, errs
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
