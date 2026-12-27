# Gerichte aus Zutaten: anlegen, Portionen, eintragen, bearbeiten, aus Mahlzeit übernehmen, Backup
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.environ.get('LIFT_SHOTS')
srv = subprocess.Popen([sys.executable,'-m','http.server','8851','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)[:400]); ok = ok and bool(c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8851/')
        S = lambda js: pg.evaluate("async()=>{const m=await import('/js/store.js'),S=m.S,k=(await import('/js/util.js')).dk();return (" + js + ")}")
        async def shot(n):
            if OUT: await pg.wait_for_timeout(450); await pg.screenshot(path=f'{OUT}/{n}.png')
        async def num(t):
            for k in t: await pg.click(f'[data-act=npKey][data-k="{k}"]')
            await pg.click('[data-act=npOk]')
        await S("(S.food.foods={hack:{key:'hack',name:'Rinderhack',brand:'',n:{kcal:200,p:20,c:0,f:13,sug:0,good:7,bad:5,fib:0,salt:.2}},bohne:{key:'bohne',name:'Kidneybohnen',brand:'Bonduelle',serving:125,n:{kcal:100,p:8,c:14,f:1,sug:1,good:.5,bad:.2,fib:6}}},S.food.recent=['hack','bohne'],m.save(),1)")
        await pg.click('nav [data-tab=food]'); await pg.click('[data-act=foodAdd][data-m=l]'); await pg.click('[data-act=foodTab][data-v=dish]'); await shot('d1')
        w = await pg.evaluate("[...document.querySelectorAll('.foodseg button')].every(b=>b.scrollWidth<=b.clientWidth)"); check(w, 'Alle fünf Reiter passen in die Zeile')
        await pg.click('[data-act=dishNew]'); await pg.click('[data-act=dishSave]'); check(await S('S.dishes.length') == 0, 'Ohne Namen kein Gericht')
        await pg.fill('[data-in=dishName]', 'Chili con Carne'); await pg.click('[data-act=dishSave]'); check(await S('S.dishes.length') == 0, 'Ohne Zutaten kein Gericht')
        # Zutaten über die normale Suche
        await pg.click('[data-act=dishItemAdd]'); check(await pg.locator('[data-act=quickAdd],[data-v=tpl],[data-act=foodTab][data-v=dish]').count() == 0 and 'Zutat hinzufügen' in await pg.inner_text('.sh-h'), 'Suche im Zutaten-Modus')
        await pg.locator('[data-act=foodPick][data-key=hack]').click(); check(await pg.locator('#sheet [data-act=mealSet]').count() == 0, 'Keine Mahlzeit bei Zutaten')
        await pg.click('.amtfield'); await num('500'); await pg.click('[data-act=amountSave]')
        check(await pg.input_value('[data-in=dishName]') == 'Chili con Carne' and 'Rinderhack' in await pg.inner_text('#sheet') and await S('(S.food.log[k]||[]).length') == 0, 'Zurück im Editor, Name bleibt, nichts im Tagebuch')
        await pg.click('[data-act=dishItemAdd]'); await pg.fill('#foodQ', 'kidney'); await pg.locator('[data-act=foodPick][data-key=bohne]').first.click(); await pg.click('[data-act=portionAdd]'); await pg.click('[data-act=portionAdd]'); await pg.click('[data-act=portionAdd]'); await pg.click('[data-act=amountSave]')
        # versehentlich geschlossen → Entwurf bleibt
        await pg.click('[data-act=closeSheet]'); check('Entwurf fortsetzen' in await pg.inner_text('#sheet'), 'Entwurf bleibt erhalten'); await pg.click('[data-act=dishNew]')
        await pg.click('[data-act=dishPortions]'); await num('4'); await shot('d2')
        t = await pg.inner_text('#sheet .nutgrid'); check(t.startswith('375') and '35' in t, f'Je Portion (1000+500)/4 = 375 kcal {t.split()}')
        await pg.click('[data-act=dishSave]'); check(await S('S.dishes.length') == 1 and 'je Portion 375 kcal' in await pg.inner_text('#foodBody'), 'Gespeichert und in der Liste'); await shot('d3')
        # Eintragen: 1,5 Portionen
        await pg.click('.plainbtn[data-act=dishUse]'); await pg.click('[data-act=dishPSet][data-v="1.5"]'); await shot('d4'); await pg.click('[data-act=dishAdd]')
        e = await S('S.food.log[k][0]'); check(await S('S.food.log[k].length') == 1 and abs(e['n']['kcal'] - 562.5) < .01 and e['portions'] == 1.5 and e['meal'] == 'l' and abs(e['g'] - 375) < .1, f'Ein Eintrag mit 1,5 Portionen {e["n"]["kcal"]}')
        check(abs(e['n']['salt'] - .375) < .001 and '1,5 Portionen' in await pg.inner_text('#main'), 'Mikronährstoffe und Anzeige im Tagebuch'); await shot('d5')
        # Eintrag ändern: eigene Zahl
        await pg.locator('[data-act=entryEdit]').first.click(); await pg.click('[data-act=dishP]'); await num('2'); await pg.click('[data-act=dishAdd]'); check(abs(await S('S.food.log[k][0].n.kcal') - 750) < .01 and await S('S.food.log[k].length') == 1, 'Portionen nachträglich geändert')
        # Gericht ändern lässt den Eintrag in Ruhe
        await pg.click('[data-act=foodAdd][data-m=l]'); await pg.click('[data-act=dishEdit]'); await pg.locator('[data-act=dishItemG]').first.click(); await num('250'); await pg.click('[data-act=dishSave]')
        check('je Portion 250 kcal' in await pg.inner_text('#foodBody') and abs(await S('S.food.log[k][0].n.kcal') - 750) < .01, 'Gericht geändert, alter Eintrag unverändert')
        await pg.fill('#foodQ', 'chili'); check(await pg.locator('#foodBody .plainbtn[data-act=dishUse]').count() == 1, 'Gericht über die Suche gefunden'); await pg.click('[data-act=closeSheet]')
        # Mahlzeit als Gericht; Vorlage mit Gericht
        await pg.click('[data-act=dishFromMeal][data-m=l]'); await pg.fill('[data-in=dishName]', 'Reste'); await pg.click('[data-act=dishSave]'); d = await S('S.dishes[0]'); check(d['name'] == 'Reste' and 'dish' not in d['items'][0] and abs(d['items'][0]['n']['kcal'] - 750) < .01, 'Mahlzeit als Gericht gespeichert')
        await pg.click('[data-act=tplSave][data-m=l]'); await pg.click('[data-act=tplSaveOk]'); await pg.click('[data-act=foodAdd][data-m=d]'); await pg.click('[data-act=foodTab][data-v=tpl]'); await pg.click('.plainbtn[data-act=tplUse]'); check(await S("S.food.log[k].filter(e=>e.meal==='d'&&e.dish&&e.portions===2).length") == 1, 'Gericht in Vorlage bleibt nach Portionen')
        # Löschen des Eintrags und des Gerichts
        await pg.locator('[data-act=entryEdit]').first.click(); await pg.click('[data-act=entryDel]'); await pg.click('[data-act=askYes]'); check(await S('S.food.log[k].length') == 1, 'Eintrag gelöscht')
        await pg.click('[data-act=foodAdd][data-m=l]'); await pg.click('[data-act=foodTab][data-v=dish]'); await pg.locator('[data-act=dishEdit]').first.click(); await pg.click('[data-act=dishDel]'); await pg.click('[data-act=askYes]'); check(await S("S.dishes.map(x=>x.name).join()") == 'Chili con Carne', 'Gericht gelöscht')
        await pg.wait_for_timeout(500); await pg.reload(); check(await S('S.dishes[0].portions') == 4, 'Übersteht den Neustart')
        r = await pg.evaluate("async()=>{const {S}=await import('/js/store.js'),{sanitizeImport}=await import('/js/views/more.js');const d=JSON.parse(JSON.stringify(S));d.dishes.push(5,{id:'x',items:'nein'},{id:'y',name:'Ok',portions:-3,items:[{n:{kcal:9,p:'<b>'},g:0}]});return sanitizeImport(d).data.dishes}")
        check(len(r) == 2 and r[1]['portions'] == 1 and r[1]['items'][0] == {'n': {'kcal': 9}, 'g': 100, 'name': 'Zutat'}, 'Import: Kaputtes wird aussortiert')
        check(not errs, 'keine Fehler'); print('ERR', errs if ok else errs + ['Prüfung fehlgeschlagen']); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
sys.exit(0 if ok else 1)
