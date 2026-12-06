import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8775','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def pad(pg, s):
    for ch in s: await pg.click(f'[data-act=npKey][data-k="{ch}"]')
    await pg.click('[data-act=npOk]')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8775/'); await pg.click('nav [data-tab=food]')
        await pg.click('[data-act=foodAdd][data-m=b]'); await pg.click('[data-act=ownFood]'); await pg.fill('[data-in=ownName]','Haferflocken')
        for k,v in [('kcal','370'),('p','13'),('c','59'),('f','7')]:
            await pg.click(f'[data-act=ownPad][data-k={k}]'); await pad(pg,v)
        await pg.click('[data-act=ownPad][data-k=serving]'); await pad(pg,'30'); await pg.click('[data-act=ownSave]')
        st=lambda: pg.locator('.bigamt').inner_text()
        print('Start:', await st(), '|', await pg.locator('[data-act=portionAdd]').inner_text())
        for i in range(2): await pg.click('[data-act=portionAdd]')
        print('2× getippt:', await st(), '|', await pg.locator('[data-act=portionAdd]').inner_text())
        await pg.screenshot(path='port2.png')
        await pg.click('[data-act=gramsSet][data-v="50"]'); print('50 g:', await st()); await pg.click('[data-act=portionAdd]'); print('danach Portion:', await st())
        await pg.click('[data-act=portionAdd]'); await pg.click('[data-act=portionAdd]'); await pg.click('[data-act=amountSave]')
        print('Liste:', (await pg.locator('[data-act=entryEdit]').first.inner_text()).replace('\n',' | '))
        print('ERR',errs); await b.close()
asyncio.run(main()); srv.terminate()
