import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8766','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def off(route):
            u=route.request.url
            if 'search.pl' in u: body={'products':[]}
            elif '/api/v3/product/' in u: return await route.fulfill(status=404, headers={'access-control-allow-origin':'*'}, body='{}')
            else: body={'hits':[]}
            await route.fulfill(status=200, headers={'access-control-allow-origin':'*','content-type':'application/json'}, body=json.dumps(body))
        await pg.route('**/*openfoodfacts.org/**', off)
        await pg.goto('http://localhost:8766/'); await pg.click('nav [data-tab=food]')
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.fill('#foodQ','Proteinriegel XY Cookie'); await pg.click('[data-act=foodSearch]')
        await pg.wait_for_selector('[data-act=ownFromQuery]')
        href=await pg.get_attribute('a.btn[target=_blank]','href'); print('link:',href)
        await pg.screenshot(path='web_empty.png')
        await pg.click('[data-act=ownFromQuery]'); print('vorbefüllt:', await pg.input_value('[data-in=ownName]'))
        await pg.click('[data-act=closeSheet]'); await pg.click('[data-act=closeSheet]')
        # Barcode unbekannt
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.click('[data-act=scanStart]'); await pg.click('[data-act=scanManual]')
        for k in '4012345678901': await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]'); await pg.wait_for_selector('[data-act=ownFromScan]')
        print('scan-link:', await pg.get_attribute('#sheet a.btn','href'))
        await pg.screenshot(path='web_scan.png')
        await pg.click('[data-act=ownFromScan]'); print('own sheet open:', await pg.locator('[data-act=ownSave]').count())
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
