# Aufgeräumte Oberfläche: kurze Startseiten, Unterseiten mit Zurück, aufklappbare Bereiche; nichts läuft über den Rand
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8849','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    if not c or 'px ' not in str(msg): print(('OK  ' if c else 'FEHLER ') + str(msg))
    ok = ok and bool(c)
SEED = """async()=>{const m=await import('/js/store.js'),u=await import('/js/util.js');const S=m.S,D=864e5,n=Date.now();
  for(let w=1;w<40;w+=2){const P=S.plans[(w>>1)%S.plans.length];S.workouts.push({id:'w'+w,planId:P.id,start:n-w*D,end:n-w*D+36e5,entries:P.ex.slice(0,5).map(id=>({exId:id,sets:[{kg:50,reps:8},{kg:50,reps:8}]}))})}
  S.cardio.push({id:'c1',type:'treadmill',start:n-D,min:30,kmh:6,inc:2,kcal:200,km:3});S.week={0:S.plans[0].id,1:S.plans[1].id,2:S.plans[0].id,3:S.plans[1].id,4:S.plans[0].id,5:S.plans[1].id,6:S.plans[0].id};
  for(let i=0;i<20;i++){const k=u.dk(u.addDays(new Date(),-i));S.bw.push({d:k,kg:80});S.food.log[k]=[{id:'x'+i,meal:'b',name:'Haferflocken mit einem wirklich sehr langen Namen',g:80,n:{kcal:300,p:11,c:48,f:6,sug:1,good:3,bad:1,fib:8}}]}
  S.settings.lastBackup=n;m.save();(await import('/js/ui.js')).render()}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        for w in (390, 320):
            pg = await b.new_page(viewport={'width': w, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8849/'); await pg.evaluate(SEED); n = 0
            for t, mx in (('train', 14), ('plan', 24), ('food', 18), ('stats', 6), ('more', 12)):
                await pg.click(f'nav [data-tab={t}]'); await pg.wait_for_timeout(80)
                c = await pg.locator('#main button:visible, #main input:visible').count(); h = await pg.evaluate("document.querySelector('#main').offsetHeight")
                check(c <= mx and h <= 1300, f'Startseite {t} bleibt schlank: {c} Bedienelemente, {h} hoch'); check(await pg.locator('#back').is_hidden(), f'{t}: px Startseite ohne Zurück')
                todo, seen = [''], set()
                while todo:   # jede Unterseite öffnen, alles aufklappen
                    q = todo.pop(); seen.add(q); n += 1
                    await pg.evaluate("async([t,q])=>{const n=await import('/js/nav.js');n.setPage(t,q);(await import('/js/ui.js')).render()}", [t, q])
                    ti = await pg.inner_text('#title'); check(ti and 'undefined' not in ti and (q == '') == await pg.locator('#back').is_hidden(), f'{w} px {t}/{q}: Titel „{ti}“ und Zurück')
                    for _ in range(14):
                        f = pg.locator('#main [data-act=fold][aria-expanded=false], #main [data-act=foldCard][aria-expanded=false]')
                        if not await f.count(): break
                        await f.first.click()
                    x = await pg.evaluate("()=>({w:document.documentElement.scrollWidth>innerWidth||document.body.scrollWidth>innerWidth,o:[...document.querySelectorAll('#main .navrow,#main .ft,#main .fhero2,#main h3')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.innerText.slice(0,40)),t:/undefined|NaN|\\[object/.test(document.querySelector('#main').innerText)})")
                    check(not x['w'] and not x['o'] and not x['t'], f'{w} px {t}/{q}: passt {x}')
                    todo += [z for z in await pg.evaluate("()=>[...new Set([...document.querySelectorAll('#main [data-act=go]')].map(x=>x.dataset.p))]") if z not in seen and z not in todo]
                await pg.evaluate("async t=>{(await import('/js/nav.js')).setPage(t,'')}", t)
            print('OK  ' if ok else 'FEHLER ', f'{n} Seiten bei {w} px geprüft'); await pg.close()
        # Zurück: Knopf, Tab-Tipp, Wischen vom Rand; Scrollposition; verschachtelt
        pg = await b.new_page(viewport={'width': 390, 'height': 700}); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto('http://localhost:8849/'); await pg.evaluate(SEED)
        T = lambda: pg.inner_text('#title')
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-p=training]'); await pg.click('[data-p="training/ex"]'); check(await T() == 'Übungsfortschritt', 'Zwei Ebenen tief')
        await pg.click('#back'); check(await T() == 'Krafttraining', 'Zurück geht eine Ebene hoch'); await pg.click('nav [data-tab=stats]'); check(await T() == 'Statistik', 'Tipp auf den Tab führt zur Startseite')
        await pg.click('[data-p=food]'); await pg.mouse.move(8, 400); await pg.mouse.down(); await pg.mouse.move(140, 405, steps=6); await pg.mouse.up(); check(await T() == 'Statistik', 'Wischen vom linken Rand = zurück')
        await pg.click('nav [data-tab=more]'); await pg.locator('[data-p=backup]').scroll_into_view_if_needed(); y = await pg.evaluate("document.body.scrollTop"); await pg.click('[data-p=backup]'); check(await pg.evaluate("document.body.scrollTop") == 0, 'Unterseite beginnt oben'); await pg.click('#back'); check(abs(await pg.evaluate("document.body.scrollTop") - y) < 3, 'Zurück an die alte Stelle')
        # Mahlzeit klappt nach dem Eintragen auf; Status im Titel
        await pg.click('nav [data-tab=food]'); check(await pg.locator('[data-act=entryEdit]').count() == 0 and '300 kcal' in await pg.inner_text('[data-fold=meal-b]'), 'Mahlzeiten eingeklappt mit Summe')
        await pg.click('[data-act=foodAdd][data-m=b]'); await pg.evaluate("async()=>(await import('/js/ui.js')).closeAllSheets()"); await pg.evaluate("async()=>(await import('/js/ui.js')).render()"); check(await pg.locator('[data-act=entryEdit]').count() == 1, 'Nach dem Hinzufügen offen')
        # Training starten von einer Unterseite aus, danach wieder Startseite
        await pg.click('nav [data-tab=train]'); await pg.click('[data-p=hist]'); check(await pg.locator('#main details.card').count() == 15, 'Verlauf zeigt 15'); await pg.click('[data-act=toggleAll]'); check(await pg.locator('#main details.card').count() == 20, 'Alle anzeigen')
        await pg.evaluate("async()=>{const u=await import('/js/ui.js'),s=await import('/js/store.js');u.A.startPlan({id:s.S.plans[0].id})}"); check(await pg.locator('.livebar').count() == 1, 'Laufendes Training hat Vorrang')
        # roter Speicher-Balken verdeckt nichts
        await pg.evaluate("async()=>{(await import('/js/store.js')).S.active=null;(await import('/js/ui.js')).render();window.dispatchEvent(new Event('lift-save-failed'))}"); await pg.click('nav [data-tab=more]'); await pg.click('[data-p=rest]')
        r = await pg.evaluate("[document.querySelector('#savebar').getBoundingClientRect().bottom,document.querySelector('#back').getBoundingClientRect().top]"); check(r[0] <= r[1] + 1, f'Fehlerbalken verdeckt nichts {r}')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
