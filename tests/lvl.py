import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8779','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8779/'); await pg.wait_for_timeout(800)
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); const now=Date.now();
          for (let i=1;i<=6;i++) s.cardio.push({id:'c'+i,type:'treadmill',start:now-i*864e5,min:60,kmh:4,incline:5,km:4,kcal:270});
          s.game = {level:1, xp:0, ach:[]}; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(900)
        print('Overlay:', await pg.locator('.fx-overlay').count(), '|', (await pg.locator('.fx-card').inner_text()).replace('\n',' | ') if await pg.locator('.fx-card').count() else '')
        await pg.screenshot(path='g_lvlup.png')
        await pg.click('.fx-overlay'); await pg.wait_for_timeout(600); print('Toast danach:', await pg.locator('.fx-ach').count())
        await pg.wait_for_timeout(4000); await pg.click('[data-act=openAch]'); await pg.wait_for_timeout(1000)
        await pg.locator('.ach:not(.on)').first.scroll_into_view_if_needed(); await pg.screenshot(path='g_locked.png')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
