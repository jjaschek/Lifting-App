import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8790','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8790/?tab=plan'); await pg.wait_for_timeout(800)
        n = await pg.locator('svg[data-anim]').count()
        t = await pg.evaluate("""import('./js/anim.js').then(m => { const t0 = performance.now(); for (let i=0;i<300;i++) m.frame('squat', (i%30)/30, false); const a = performance.now()-t0; const t1=performance.now(); for (let i=0;i<300;i++) m.frame('squat', (i%30)/30, true); return [a/300, (performance.now()-t1)/300]; })""")
        print('Animationen im Plan-Tab:', n, '| ms pro Bild klein/groß:', [round(x,3) for x in t])
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
