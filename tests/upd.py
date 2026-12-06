import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8771','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        loads=[]; pg.on('load', lambda: loads.append(1))
        await pg.goto('http://localhost:8771/'); await pg.wait_for_timeout(2500)
        print('gleiche Version -> Neuladen:', len(loads)-1, '| Leiste:', await pg.locator('#updbar').count())
        await pg.route('**/version.json*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"v":"9.9"}'))
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(2500)
        print('neue Version -> neu geladen:', len(loads)-1, '| Leiste nach erneutem Versuch:', await pg.locator('#updbar').count())
        await pg.wait_for_timeout(1000); print('Leiste (Schleifenschutz):', await pg.locator('#updbar').count())
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
