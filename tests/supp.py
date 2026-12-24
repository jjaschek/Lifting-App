import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8773','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8773/'); await pg.click('nav [data-tab=food]')
        g=lambda: pg.locator('.fstat').inner_text()
        print('vorher:', (await g()).split('\n')[1], '| übrig:', await pg.locator('.ringwrap .c b').inner_text())
        await pg.click('[data-act=suppToggle][data-id=creatine]'); await pg.click('[data-act=suppToggle][data-id=omega3]'); await pg.click('[data-act=suppToggle][data-id=vitd]')
        print('Kreatin+Omega-3:', (await g()).split('\n')[1], '| übrig:', await pg.locator('.ringwrap .c b').inner_text())
        await pg.screenshot(path='s_food.png')
        await pg.click('[data-act=suppToggle][data-id=omega3]'); print('Omega-3 aus:', (await g()).split('\n')[1]); await pg.click('[data-act=suppToggle][data-id=omega3]'); print('Fett-Karte:', (await pg.locator('.macro').nth(2).inner_text()).replace('\n',' ')); await pg.click('[data-act=suppToggle][data-id=omega3]')
        await pg.click('[data-act=suppToggle][data-id=omega3]')
        await pg.click('[data-act=fday][data-v="-1"]'); print('gestern abgehakt:', await pg.locator('.supp.on').count())
        await pg.reload(); await pg.click('nav [data-tab=food]'); print('nach Neuladen abgehakt:', await pg.locator('.supp.on').count())
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=food]')
        print('Statistik zeigt:', 'Supplemente' in await pg.locator('#main').inner_text() or 'leer (keine Mahlzeiten)')
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
