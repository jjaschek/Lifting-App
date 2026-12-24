import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8770','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def pad(pg, s):
    for ch in s: await pg.click(f'[data-act=npKey][data-k="{ch}"]')
    await pg.click('[data-act=npOk]')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8770/')
        # Körperdaten
        await pg.click('nav [data-tab=more]')
        await pg.click('[data-act=bwOpen]'); await pad(pg,'70')
        await pg.click('[data-act=bodyPad][data-k=height]'); await pad(pg,'168')
        await pg.click('[data-act=bodyPad][data-k=age]'); await pad(pg,'28')
        await pg.click('[data-act=bodySex][data-v=m]')
        await pg.screenshot(path='c_more.png')
        # Cardio
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=cardioNew]')
        await pg.click('[data-act=cdPad][data-k=min]'); await pad(pg,'60')
        await pg.click('[data-act=cdPad][data-k=kmh]'); await pad(pg,'4')
        await pg.click('[data-act=cdPad][data-k=incline]'); await pad(pg,'5')
        print('Vorschau:', (await pg.locator('#sheet .grid2').inner_text()).replace('\n',' | '))
        await pg.screenshot(path='c_sheet.png')
        await pg.click('[data-act=cdSave]')
        # Krafttraining: freies Training mit 2 Übungen
        await pg.click('[data-act=chooseStart]'); await pg.click('[data-act=startPick][data-id=""]')
        await pg.click('[data-act=addEx]'); await pg.fill('#exQ','Brustpresse'); await pg.click('[data-act=exPick]')
        si = await pg.locator('[data-act=editSet][data-f=kg]').count()
        for i in range(si):
            await pg.click(f'[data-act=editSet][data-si="{i}"][data-f=kg]'); await pad(pg,'60')
            await pg.click(f'[data-act=editSet][data-si="{i}"][data-f=reps]'); await pad(pg,'10')
            await pg.click(f'[data-act=done][data-si="{i}"]')
        print('live:', await pg.locator('.livebar .right').inner_text())
        await pg.click('[data-act=finish]')
        if await pg.locator('[data-act=askYes]').count(): await pg.click('[data-act=askYes]')
        await pg.screenshot(path='c_train.png', full_page=True)
        await pg.wait_for_timeout(600)   # Speichern ist entprellt (350 ms)
        st=await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        print('cardio:', st['cardio'][0]['kcal'], 'kcal', st['cardio'][0]['km'], 'km | kraft:', st['workouts'][-1].get('kcal'), 'kcal')
        # Ernährung: Verbrauch daneben, Ziel unverändert
        await pg.click('nav [data-tab=food]')
        print('fstat:', (await pg.locator('.fstat').inner_text()).split('\n')[:6])
        await pg.screenshot(path='c_food.png')
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=cardio]'); await pg.screenshot(path='c_stats.png', full_page=True)
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
