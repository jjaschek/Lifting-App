import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8784','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('https://lift-push.r7dyn4m2cy.workers.dev/steps?*', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body='{"days":{"2026-12-03":11234,"2026-12-04":6400}}'))
        await pg.goto('http://localhost:8784/'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=stepSetup]'); await pg.click('[data-act=stepKeyNew]'); await pg.wait_for_timeout(200)
        print('Link:', (await pg.locator('.codebox').inner_text())[:80])
        await pg.click('[data-act=stepPull]'); await pg.wait_for_timeout(600)
        print('Status:', await pg.locator('#sheet .small.mt').inner_text())
        await pg.screenshot(path='s_setup.png')
        print('Schritte:', await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).steps"))
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
