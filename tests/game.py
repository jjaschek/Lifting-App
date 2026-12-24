import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8778','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def pad(pg, s):
    for ch in s: await pg.click(f'[data-act=npKey][data-k="{ch}"]')
    await pg.click('[data-act=npOk]')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto('http://localhost:8778/'); await pg.wait_for_timeout(600)
        # Verlauf erzeugen: 9 Trainings Brustpresse mit Steigerung + Cardio
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); const ex = s.exercises.find(e=>e.name==='Brustpresse (Maschine)');
          const day = 864e5, now = Date.now();
          for (let i=9;i>=1;i--) { const kg = 50 + (9-i)*2.5; s.workouts.push({id:'w'+i,start:now-i*day,end:now-i*day+3600e3,entries:[{exId:ex.id,sets:[{kg,reps:10},{kg,reps:10},{kg,reps:9}]}]});
            s.cardio.push({id:'c'+i,type:'treadmill',start:now-i*day+4000e3,min:60,kmh:4,incline:5,km:4,kcal:270}); }
          s.bw.push({d:new Date(now-2*day).toISOString().slice(0,10),kg:70}); delete s.game; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(1200)
        g0 = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).game"); print('Start (still):', g0['level'], 'Level,', g0['xp'], 'XP,', len(g0['ach']), 'Abzeichen | Overlay:', await pg.locator('.fx-overlay').count())
        await pg.screenshot(path='g_card.png')
        # Neues Training mit Rekord
        await pg.click('[data-act=chooseStart]'); await pg.click('[data-act=startPick][data-id=""]')
        await pg.click('[data-act=addEx]'); await pg.fill('#exQ','Brustpresse'); await pg.click('[data-act=exPick]')
        rows = await pg.locator('[data-act=done]').count()
        si = rows - 3
        await pg.click(f'[data-act=editSet][data-si="{si}"][data-f=kg]'); await pad(pg,'75')
        await pg.click(f'[data-act=editSet][data-si="{si}"][data-f=reps]'); await pad(pg,'10')
        await pg.click(f'[data-act=done][data-si="{si}"]'); await pg.wait_for_timeout(400)
        print('Rekord-Banner:', await pg.locator('.fx-pr').count(), '| Konfetti:', await pg.locator('.fx-canvas').count(), '(soll 0)')
        await pg.screenshot(path='g_pr.png')
        await pg.wait_for_timeout(3500)
        for i in range(si+1, rows): await pg.click(f'[data-act=done][data-si="{i}"]')
        await pg.click('[data-act=finish]')
        if await pg.locator('[data-act=askYes]').count(): await pg.click('[data-act=askYes]')
        await pg.wait_for_timeout(700)
        print('+XP:', await pg.locator('.fx-xp').all_inner_texts(), '| Level-Overlay:', await pg.locator('.fx-overlay').count(), '| Abzeichen-Toast:', await pg.locator('.fx-ach').count())
        await pg.screenshot(path='g_level.png')
        await pg.wait_for_timeout(5500); await pg.screenshot(path='g_after.png')
        await pg.click('[data-act=openAch]'); await pg.wait_for_timeout(1200); await pg.screenshot(path='g_ach.png', full_page=False)
        g1 = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).game"); print('Danach:', g1['level'], 'Level,', g1['xp'], 'XP,', g1['ach'])
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
