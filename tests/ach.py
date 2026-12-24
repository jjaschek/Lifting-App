import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8787','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/'); await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          const day = 864e5, now = Date.now(), dk = t => { const d = new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
          const ex = n => s.exercises.find(e => e.name===n).id;
          s.workouts = [];
          for (let i = 120; i >= 1; i -= 2) { const t = now - i*day + (i===120 ? -16*day : 0); const st = new Date(t); st.setHours(i===10 ? 6 : 18, 0, 0, 0);
            s.workouts.push({id:'w'+i, start:st.getTime(), end:st.getTime()+ (i===20 ? 130 : 70)*60000, entries:[
              {exId:ex('Bankdrücken'), sets:[{kg:70+(120-i)*.2,reps:8},{kg:70,reps:8},{kg:70,reps:8}]},
              {exId:ex('Kniebeuge'), sets:[{kg:100+(120-i)*.3,reps:6},{kg:100,reps:6},{kg:100,reps:6}]},
              {exId:ex('Kreuzheben'), sets:[{kg:130+(120-i)*.3,reps:5},{kg:130,reps:5}]}]}); }
          s.bw = []; for (let i = 40; i >= 0; i--) s.bw.push({d: dk(now - i*day), kg: 84 - (40-i)*0.08});
          s.steps = {}; for (let i = 20; i >= 0; i--) s.steps[dk(now - i*day)] = i === 3 ? 21500 : 10500;
          localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='a_toast.png')
        await pg.locator('.gamecard').scroll_into_view_if_needed(); await pg.wait_for_timeout(800); await pg.locator('.gamecard').screenshot(path='a_card.png')
        await pg.click('.gamecard'); await pg.wait_for_timeout(1300)
        await pg.screenshot(path='a_sheet1.png')
        await pg.locator('.catchips').scroll_into_view_if_needed(); await pg.wait_for_timeout(500); await pg.screenshot(path='a_sheet2.png')
        await pg.locator('#sheet').evaluate("e => e.scrollTop = 760"); await pg.wait_for_timeout(600); await pg.screenshot(path='a_grid.png')
        await pg.click('[data-act=achCat][data-v=Geheim]'); await pg.wait_for_timeout(500); await pg.locator('#sheet').evaluate("e => e.scrollTop = 760"); await pg.wait_for_timeout(600); await pg.screenshot(path='a_sheet3.png')
        info = await pg.evaluate("import('./js/game.js').then(m => { const g = m.computeGame(); return {lvl:g.level, xp:g.xp, rank:g.rank.name, n:g.ach.length, un:g.unlocked, big:g.big, rel:g.rel, sec:g.sec, bestWeeks:g.bestWeeks, maxMus:g.maxMus, col:g.col, curve:[1,2,20,21,50,100].map(m.xpForLevel), lv300k:m.levelOf(1e7)} })")
        print(info)
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
