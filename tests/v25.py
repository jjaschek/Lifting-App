import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8769','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8769/')
        # Plan zuweisen -> Push starten
        await pg.click('nav [data-tab=plan]'); await pg.click('.day.today'); await pg.click('[data-act=dayAssign] >> text=Push')
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=startPlan]')
        n=await pg.locator('#main svg[data-anim]').count(); print('Animationen im Training:', n)
        a1=await pg.locator('#main svg[data-anim]').first.inner_html(); await pg.wait_for_timeout(700); a2=await pg.locator('#main svg[data-anim]').first.inner_html()
        print('bewegt sich:', a1!=a2)
        await pg.screenshot(path='t_train.png')
        await pg.click('[data-act=exInfo] >> nth=0'); await pg.wait_for_selector('#sheet svg[data-anim]')
        print('Tipps:', await pg.locator('#sheet .li').count()); await pg.screenshot(path='t_info.png')
        await pg.set_input_files('#imgIn',{'name': 'image.gif', 'mimeType': 'image/gif', 'buffer': __import__('base64').b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')}); await pg.wait_for_selector('#sheet img[data-media][src]')
        print('eigenes GIF angezeigt:', await pg.locator('#sheet img[data-media][src]').count())
        await pg.click('[data-act=closeSheet]')
        print('GIF in Karte:', await pg.locator('#main img[data-media][src]').count())
        await pg.click('[data-act=discard]'); await pg.click('[data-act=askYes]')
        # Modi
        await pg.click('nav [data-tab=more]'); await pg.click('[data-act=goalMode][data-v=cut]')
        await pg.click('[data-act=goalPad][data-k=kcal]')
        for k in ['1','8','0','0']: await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]'); await pg.click('[data-act=goalActivate]')
        await pg.click('[data-act=goalMode][data-v=bulk]'); await pg.click('[data-act=goalPad][data-k=kcal]')
        for k in ['2','9','0','0']: await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]')
        await pg.screenshot(path='t_more.png')
        await pg.click('nav [data-tab=food]'); print('Ziel Cut:', (await pg.locator('.fstat').inner_text()).split('\n')[2:4])
        await pg.click('[data-act=modeSet][data-v=bulk]'); print('Ziel Bulk:', (await pg.locator('.fstat').inner_text()).split('\n')[2:4])
        await pg.screenshot(path='t_food.png')
        await pg.click('[data-act=fday][data-v="-1"]'); print('gestern:', await pg.evaluate("async()=>{(await import('/js/nav.js')).back()}") or await pg.locator('.ffoot span').first.inner_text())
        st=await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))"); print('modeHist', st['modeHist'], {k:v['kcal'] for k,v in st['goalModes'].items()})
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
