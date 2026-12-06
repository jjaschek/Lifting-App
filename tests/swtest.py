import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8776','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8776/')
        r = await pg.evaluate("""async () => { try { const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
            const keys = await caches.keys(); const c = await caches.open(keys.find(k=>k.startsWith('lift-v'))); return {state:'active', cache: keys, files: (await c.keys()).length}; } catch(e) { return 'FEHLER ' + e; } }""")
        print('Service Worker:', r)
        await pg.reload(); print('kontrolliert:', await pg.evaluate("!!navigator.serviceWorker.controller"))
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
