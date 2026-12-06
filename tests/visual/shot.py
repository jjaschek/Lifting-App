import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8768','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1260,'height':900},device_scale_factor=1.5)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8768/tests/visual/anim.html'); await pg.wait_for_selector('body[data-done]')
        await pg.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'anim_grid.png'), full_page=True); print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
