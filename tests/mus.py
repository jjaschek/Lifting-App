import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8782','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8782/'); await pg.wait_for_timeout(400)
        # Wochenplan: Push Mo, Pull Di, Beine Do + ein erledigtes Training
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          s.week = {0: s.plans[0].id, 1: s.plans[1].id, 3: s.plans[2].id};
          const ex = s.exercises.find(e => e.name==='Kniebeuge'), ex2 = s.exercises.find(e => e.name==='Bankdrücken');
          s.workouts.push({id:'w9', start: Date.now()-3600e3, end: Date.now(), planId:null, entries:[{exId:ex.id, sets:[{kg:'80',reps:'8',done:true},{kg:'80',reps:'8',done:true},{kg:'80',reps:'8',done:true}]},{exId:ex2.id, sets:[{kg:'60',reps:'8',done:true},{kg:'60',reps:'8',done:true}]}]});
          localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(400)
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(1500)
        await pg.locator('.navlist').first.screenshot(path='m_plancard.png'); await wege.seite(pg, 'plan', 'cov')
        wk = pg.locator('.card:has(.mbars)').first; await wk.scroll_into_view_if_needed(); await wk.screenshot(path='m_week.png')
        await pg.locator('[data-act=planCov]').first.click(); await pg.wait_for_timeout(1300); await pg.screenshot(path='m_plancov.png')
        await pg.keyboard.press('Escape'); await pg.goto('http://localhost:8782/?tab=plan'); await pg.wait_for_timeout(500)
        await pg.fill('[data-in=planExQ]', 'Kreuzheben'); await pg.locator('[data-act=exCfgList]').first.click(); await pg.wait_for_timeout(300)
        await pg.click('text=Ausführung ansehen'); await pg.wait_for_timeout(1300); await pg.screenshot(path='m_exinfo.png')
        await pg.click('[data-act=musEdit]'); await pg.wait_for_timeout(300)
        await pg.click('.mgrid [data-act=musTog][data-k=calves]'); await pg.click('.mgrid [data-act=musTog][data-k=calves]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='m_edit.png')
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).exercises.find(e=>e.name==='Kreuzheben').mus")
        print('override', st)
        await pg.click('[data-act=musReset]'); st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).exercises.find(e=>e.name==='Kreuzheben').mus"); print('nach reset', st)
        await pg.goto('http://localhost:8782/?tab=stats'); await wege.seite(pg, 'stats', 'training'); await pg.wait_for_timeout(1500)
        c = pg.locator('.card:has(.mbars)').first; await c.scroll_into_view_if_needed(); await c.screenshot(path='m_stats.png')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
