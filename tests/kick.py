import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8772','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def pad(pg, s):
    for ch in s: await pg.click(f'[data-act=npKey][data-k="{ch}"]')
    await pg.click('[data-act=npOk]')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8772/'); await pg.click('nav [data-tab=more]')
        await pg.click('[data-act=bwOpen]'); await pad(pg,'70')
        await pg.click('[data-act=bodyPad][data-k=height]'); await pad(pg,'168')
        await pg.click('[data-act=bodyPad][data-k=age]'); await pad(pg,'28'); await pg.click('[data-act=bodySex][data-v=m]')
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=cardioNew]')
        await pg.click('[data-act=cdType][data-v=kickbox]')
        print('Normal 60 min:', (await pg.locator('#sheet .grid2').inner_text()).replace('\n',' '))
        await pg.click('[data-act=cdLevel][data-v=hard]'); print('Intensiv:', (await pg.locator('#sheet .grid2').inner_text()).replace('\n',' '))
        await pg.click('[data-act=cdLevel][data-v=normal]'); await pg.screenshot(path='k_sheet.png')
        await pg.click('[data-act=cdSave]')
        await pg.click('[data-act=cardioNew]'); print('Neue Einheit startet als:', await pg.locator('[data-act=cdType].on').inner_text())
        await pg.click('[data-act=cdType][data-v=treadmill]'); await pg.click('[data-act=cdSave]')
        print('Liste:', await pg.locator('[data-act=cardioEdit]').all_inner_texts())
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=cardio]'); await pg.screenshot(path='k_stats.png', full_page=True)
        await pg.click('nav [data-tab=food]'); print('Verbrannt:', (await pg.locator('.fstat').inner_text()).split('\n')[4:6])
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
