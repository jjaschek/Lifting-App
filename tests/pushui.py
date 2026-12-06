import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8777','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/lift-push.r7dyn4m2cy.workers.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin':'*'}, body='{"ok":true}'))
        await pg.goto('http://localhost:8777/'); await pg.click('nav [data-tab=more]')
        t = await pg.locator('#main').inner_text(); i = t.find('Supplement-Erinnerung'); print(t[i:i+170].replace('\n',' | '))
        await pg.goto('http://localhost:8777/?tab=food'); print('?tab=food öffnet:', await pg.locator('#title').inner_text(), '| URL bereinigt:', pg.url)
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
