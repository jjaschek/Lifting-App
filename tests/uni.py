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
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); s.mig = s.mig.filter(m => m !== 'ex-2026-12-unilateral');
          s.exercises = s.exercises.filter(e => !e.name.includes(' · ein')); s.exercises.forEach(e => delete e.uni); localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        uni = [e['name'] for e in st['exercises'] if e.get('uni')]
        print('einseitig:', len(uni), '| Beispiele:', uni[:3], '| Kurzhantelrudern einarmig uni:', 'Kurzhantelrudern einarmig' in uni)
        # Freies Training mit einarmigen Curls
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick][data-id=""]').click(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=addEx]'); await pg.fill('#sheet input', 'Kurzhantel-Curls · ein'); await pg.wait_for_timeout(300)
        await pg.locator('#sheet [data-act=pickEx], #sheet .li').first.click(); await pg.wait_for_timeout(300)
        rows = await pg.locator('.set.uni').count(); print('L/R-Zeilen:', rows)
        await pg.locator('.set.uni [data-f=kg]').first.click(); await key(pg, '14')
        await pg.locator('.set.uni [data-f=reps]').first.click(); await key(pg, '12')
        await pg.locator('.set.uni [data-f=repsR]').first.click(); await key(pg, '10')
        await pg.locator('.set.uni').first.screenshot(path='u_row_before.png')
        await pg.locator('.set.uni .chk').first.click(); await pg.wait_for_timeout(200)
        a = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).active.entries[0].sets")
        print('Satz 1 nach Abhaken:', {k: a[-3][k] for k in ('kg','reps','kgR','repsR','done')} if len(a)>=3 else a)
        await pg.locator('.card:has(.set.uni)').first.screenshot(path='u_card.png')
        await pg.click('[data-act=finish]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(500)
        w = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('lift.v1')); return s.workouts[s.workouts.length-1]; })()")
        print('gespeichert:', w['entries'][0]['sets'])
        vol = await pg.evaluate("import('./js/store.js').then(m => { const s=m.S; const w=s.workouts[s.workouts.length-1]; return [m.volume(w), m.setE1(w.entries[0].sets[0])]; })")
        print('Volumen (14×12 + 14×10 = 308):', vol[0], '| 1RM stärkere Seite:', round(vol[1],1))
        t = await pg.evaluate("document.getElementById('main').textContent"); print('Verlauf zeigt L/R:', 'L 14×12 / R 14×10' in t)
        # Ernährung: eigene Grammzahl
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); s.food.foods['own:hafer'] = {key:'own:hafer', name:'Haferflocken', brand:'', n:{kcal:370,p:13,c:59,f:7,sug:1,good:5,bad:1.3,fib:10}, serving:40}; s.food.recent=['own:hafer']; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        await pg.locator('[data-act=foodAdd]').first.click(); await pg.wait_for_timeout(300)
        await pg.locator('#sheet .li').filter(has_text='Haferflocken').first.click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path='u_amount.png')
        await pg.locator('.chip[data-act=gramsPad]').click(); await key(pg, '37')
        await pg.screenshot(path='u_amount2.png')
        await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(300)
        e = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('lift.v1')).food.log).flat().find(x => x.name==='Haferflocken')")
        print('Haferflocken gespeichert:', e['g'], 'g ·', round(e['n']['kcal']), 'kcal (erwartet 37 g · 137 kcal)')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
