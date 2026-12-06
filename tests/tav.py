import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8767','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
TAV = {"results":[
 {"title":"Junk Shop","url":"https://www.shop.de/x","content":"Versandkostenfrei ab 50 €","raw_content":"100 g kosten 2,99 €"},
 {"title":"Proteinriegel XY Cookie – Nährwerte","url":"https://www.fddb.info/db/de/lebensmittel/xy_cookie/index.html","content":"","raw_content":"Nährwerte für 100 g. Brennwert 1659 kJ Kalorien 396 kcal Protein 33 g Kohlenhydrate 30 g davon Zucker 2 g Fett 14 g davon gesättigte Fettsäuren 6,5 g Ballaststoffe 13 g"},
 {"title":"XY Cookie Riegel online kaufen","url":"https://www.rewe.de/p/xy","content":"","raw_content":"Nährwerte pro 100 g\nEnergie 1650 kJ / 394 kcal\nFett 13,8 g\ndavon gesättigte Fettsäuren 6,4 g\nKohlenhydrate 31 g\ndavon Zucker 2,1 g\nEiweiß 32 g"}]}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        calls=[]
        async def off(route):
            u=route.request.url
            if '/api/v3/product/' in u: return await route.fulfill(status=404, headers={'access-control-allow-origin':'*'}, body='{}')
            await route.fulfill(status=200, headers={'access-control-allow-origin':'*','content-type':'application/json'}, body=json.dumps({'products':[],'hits':[]}))
        async def tav(route):
            calls.append(json.loads(route.request.post_data)); auth=route.request.headers.get('authorization')
            await route.fulfill(status=200, headers={'access-control-allow-origin':'*','content-type':'application/json'}, body=json.dumps(TAV))
        await pg.route('**/*openfoodfacts.org/**', off); await pg.route('https://api.tavily.com/**', tav)
        await pg.goto('http://localhost:8767/'); await pg.click('nav [data-tab=food]')
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.fill('#foodQ','Proteinriegel XY Cookie'); await pg.click('[data-act=foodSearch]')
        await pg.click('[data-act=webSearch]')
        await pg.wait_for_selector('[data-act=keySave]'); await pg.screenshot(path='tav_key.png')
        await pg.fill('[data-in=keyIn]','tvly-dev-TESTKEY1234567890'); await pg.click('[data-act=keySave]')
        await pg.wait_for_selector('[data-act=webCand]'); await pg.screenshot(path='tav_preview.png', full_page=False)
        print('query:', calls[0]['query'], '| raw:', calls[0]['include_raw_content'])
        vals = await pg.locator('[data-act=ownPad]').all_inner_texts(); print('Kandidat 1:', vals)
        await pg.click('[data-act=webCand][data-i="1"]'); print('Kandidat 2:', await pg.locator('[data-act=ownPad]').all_inner_texts())
        await pg.click('[data-act=webCand][data-i="0"]')
        await pg.click('[data-act=ownSave]'); await pg.wait_for_selector('[data-act=amountSave]')
        await pg.click('[data-act=gramsSet][data-v="50"]'); await pg.click('[data-act=amountSave]'); await pg.wait_for_timeout(400)   # Speichern entprellt
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        e = list(st['food']['log'].values())[0][0]; print('Eintrag:', e['name'], e['g'], 'g', {k:round(v,1) for k,v in e['n'].items()})
        print('Key im Backup?', 'tvly' in json.dumps(st), '| Key gespeichert:', await pg.evaluate("localStorage.getItem('lift.tavilyKey')"))
        await pg.click('nav [data-tab=more]'); await pg.screenshot(path='tav_more.png')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
