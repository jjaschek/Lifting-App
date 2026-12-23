# Schlankes Layout im laufenden Training: kompakt, aber gut zu treffen; Einstellungen im Menü; andere Ansichten unverändert
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8847','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)); ok = ok and bool(c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        for w in (390, 320):
            pg = await b.new_page(viewport={'width':w,'height':844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8847/'); h0 = await pg.evaluate("getComputedStyle(document.querySelector('header h1')).fontSize")
            await pg.evaluate("async()=>{const m=await import('/js/store.js'),u=await import('/js/ui.js');u.A.startPlan({id:m.S.plans[0].id});m.exById(m.S.active.entries[1].exId).uni=true;for(const e of m.S.active.entries.slice(0,2))for(const s of e.sets){s.kg='102,5';s.reps='12';s.kgR='102,5';s.repsR='12'}m.save();u.render()}"); await pg.wait_for_selector('.livebar')
            r = await pg.evaluate("""()=>{const q=s=>[...document.querySelectorAll('#main '+s)],H=l=>Math.min(...l.map(x=>x.getBoundingClientRect().height));return {card:q('.card[data-ex]')[0].offsetHeight,cell:H(q('.set .cell')),chk:H(q('.chk')),btn:H(q('.exfoot .btn')),over:q('.set .cell').filter(c=>c.scrollWidth>c.clientWidth+1).length,wide:document.documentElement.scrollWidth>innerWidth,gear:q('[data-act=exCfg]').length}}""")
            check(r['card'] <= 470 and r['cell'] >= 35 and r['chk'] >= 38 and r['btn'] >= 36 and not r['over'] and not r['wide'] and not r['gear'], f'{w} px: kompakt und gut zu treffen {r}')
            await pg.click('[data-act=exMenu][data-ei="0"]'); await pg.wait_for_timeout(300); await pg.click('#sheet [data-act=exCfg]'); await pg.wait_for_timeout(300)
            check(await pg.locator('#sheet [data-act=rmExM]').count() == 0 and 'Aufwärm' in await pg.inner_text('#sheet'), 'Einstellungen öffnen sich aus dem Menü'); await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(300)
            await pg.locator('[data-act=done]').first.click(); await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(OUT, f'slim_{w}.png'))
            await pg.click('nav [data-tab=food]'); check(await pg.evaluate("getComputedStyle(document.querySelector('header h1')).fontSize") == h0, 'Andere Bereiche bleiben, wie sie sind'); await pg.close()
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
