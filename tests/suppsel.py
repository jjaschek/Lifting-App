# Supplemente auswählen: Standard, Verlauf (frühere Tage unverändert), eigene Einträge, leere Auswahl, Statistik, Erinnerung
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8846','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)); ok = ok and bool(c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        st = lambda js: pg.evaluate("async()=>{const m=await import('/js/store.js'),u=await import('/js/util.js'),g=await import('/js/game.js');const S=m.S,T=u.dk(),Y=u.dk(u.addDays(new Date(),-1));return (" + js + ")}")
        shot = lambda n: pg.screenshot(path=os.path.join(OUT, f'supp_{n}.png'))
        await pg.goto('http://localhost:8846/')
        # alter Stand (v2.55): gestern alle fünf abgehakt, keine Auswahl gespeichert
        await st("(m.save(), 1)")
        await pg.evaluate("""async()=>{const u=await import('/js/util.js');const Y=u.dk(u.addDays(new Date(),-1)),d=JSON.parse(localStorage.getItem('lift.v1'));delete d.food.suppHist;delete d.food.suppOwn;d.food.supp={[Y]:{creatine:true,omega3:true,magnesium:true,zinc:true,vitd:true}};window.__d=JSON.stringify(d)}""")
        d = await pg.evaluate("__d"); await pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lift.v1'," + __import__('json').dumps(d) + ")}"); await pg.reload()
        await pg.click('nav [data-tab=food]')
        ids = lambda: pg.locator('.supps .supp').evaluate_all("l=>l.map(x=>x.dataset.id)")
        check(await ids() == ['creatine', 'magnesium', 'zinc', 'omega3', 'vitd'] or set(await ids()) == {'creatine', 'magnesium', 'zinc', 'omega3', 'vitd'}, 'Bestehende Nutzer behalten ihre fünf')
        check(await st("Object.keys(S.food.supp[Y]).length") == 5, 'Alte Haken sind noch da')
        n = await st("(await import('/js/supps.js')).SUPP_ALL.length"); u = await st("new Set((await import('/js/supps.js')).SUPP_ALL.map(x=>x.id)).size"); check(n == u and n >= 50, f'{n} Supplemente, alle IDs eindeutig')
        # abwählen und dazunehmen
        await pg.click('[data-act=suppEdit]'); await pg.wait_for_timeout(350); await shot('sheet')
        for i in ('zinc', 'vitd', 'caffeine', 'electrolytes', 'iron'): await pg.click(f'[data-act=suppPick][data-id={i}]')
        check('400 mg' in await pg.inner_text('#sheet') and 'nachgewiesenem Mangel' in await pg.inner_text('#sheet'), 'Hinweise zu ausgewählten Supplementen')
        # eigenes: gefährliche Zeichen, Doppeltes, wieder entfernen
        await pg.fill('#suppNew', '<img src=x onerror=alert(1)>'); await pg.click('[data-act=suppAdd]'); check(await pg.locator('#sheet .suppsel img').count() == 0 and await st("S.food.suppOwn.length") == 1, 'Eigenes Supplement, sicher angezeigt')
        await pg.fill('#suppNew', 'kreatin'); await pg.click('[data-act=suppAdd]'); check(await st("S.food.suppOwn.length") == 1, 'Vorhandenes wird nicht doppelt angelegt')
        await pg.click('[data-act=suppPick][data-id^=own]'); check(await st("S.food.suppOwn.length") == 0, 'Unbenutztes eigenes verschwindet beim Abwählen')
        await pg.fill('#suppNew', 'Vitamin A'); await pg.click('[data-act=suppAdd]'); await pg.click('#sheet .btn.primary[data-act=closeSheet]'); await pg.wait_for_timeout(300)
        now = await ids(); check(len(now) == 7 and 'zinc' not in now and 'caffeine' in now, f'Kacheln zeigen die Auswahl {now}'); await shot('food')
        check(await pg.locator('.supp .sl').evaluate_all("l=>l.every(x=>x.scrollWidth<=x.clientWidth+1)"), 'Beschriftungen passen in die Kacheln')
        # Verlauf: gestern unverändert und vollständig
        check(await st("m.suppList(Y).length") == 5 and await st("m.suppList(T).length") == 7, 'Gestern gilt die alte Auswahl')
        await pg.click('[data-act=fday][data-v="-1"]'); check(await pg.locator('.supp.on').count() == 5 and len(await ids()) == 5, 'Gestern weiter 5 von 5'); await pg.click('[data-act=fday][data-v="1"]')
        gm = await pg.evaluate("async()=>{const g=await import('/js/game.js');const r=g.computeGame();return [r.suppDays,(r.quests.find(q=>q.id==='supps')||{}).frac]}"); check(gm == [1, 0], f'Serie und XP von gestern bleiben {gm}')
        for i in await ids(): await pg.click(f'[data-act=suppToggle][data-id="{i}"]')
        gm = await pg.evaluate("async()=>{const g=await import('/js/game.js');const r=g.computeGame();return [r.suppDays,r.quests.find(q=>q.id==='supps').done]}"); check(gm == [2, True], f'Alle ausgewählten abgehakt zählt {gm}')
        # heute abgehakt und dann abgewählt: bleibt sichtbar, Kalorien stimmen mit der Anzeige überein
        await pg.click('[data-act=suppEdit]'); await pg.click('[data-act=suppPick][data-id=omega3]'); await pg.click('#sheet .btn.primary[data-act=closeSheet]'); await pg.wait_for_timeout(250)
        check('omega3' in await ids() and await st("m.dayTotals(T).kcal") == 25, 'Heute schon abgehaktes bleibt sichtbar'); await pg.click('[data-act=suppToggle][data-id=omega3]'); check('omega3' not in await ids() and await st("m.dayTotals(T).kcal") == 0, 'Ohne Haken verschwindet es')
        await st("(S.food.log[T]=[{id:'e1',meal:'b',name:'Test',g:100,n:{kcal:100,p:5,c:10,f:3}}], m.save(), 1)")
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=food]'); await pg.wait_for_timeout(300); t = await pg.locator('.card', has_text='Supplemente · letzte 7 Tage').inner_text()
        check('Koffein' in t and 'Vitamin A' in t and 'Zink' in t and 'Taurin' not in t, 'Statistik zeigt die Auswahl und alles, was in den 7 Tagen abgehakt war')
        # nichts ausgewählt
        await pg.click('nav [data-tab=food]'); await pg.evaluate("async()=>{const m=await import('/js/store.js'),u=await import('/js/util.js');delete m.S.food.supp[u.dk()];m.setSupps([],u.dk());m.save();(await import('/js/ui.js')).render()}")
        check(await pg.locator('.supp').count() == 0 and await pg.inner_text('[data-act=suppEdit]') == 'Auswählen', 'Leere Auswahl möglich')
        gm = await pg.evaluate("async()=>{const g=await import('/js/game.js');const r=g.computeGame();return [r.suppDays,r.quests.some(q=>q.id==='supps')]}"); check(gm == [1, False], f'Ohne Auswahl kein Tagesziel und keine geschenkten XP {gm}')
        await pg.reload(); check(await st("m.suppList(T).length") == 0 and await st("m.suppList(Y).length") == 5, 'Auswahl bleibt nach Neustart')
        # Erinnerung beim Server: leere Auswahl hält an, neue Auswahl setzt fort
        calls = []
        async def api(r): calls.append((r.request.url.split('/')[-1], r.request.post_data_json)); await r.fulfill(status=200, headers={'access-control-allow-origin':'*','content-type':'application/json'}, body='{}')
        await pg.route('**/*workers.dev/**', api)
        r = await pg.evaluate("async()=>{const src=await (await fetch('/js/push.js')).text();return (src.match(/ID_KEY = '([^']+)'/)||[])[1]}"); await pg.evaluate("k=>localStorage.setItem(k,'dev1')", r)
        await pg.evaluate("async()=>{await (await import('/js/push.js')).syncSupps(true)}"); check(any(c[0] == 'settings' and c[1]['hour'] == -1 for c in calls), 'Leere Auswahl: Erinnerung angehalten'); calls.clear()
        await pg.evaluate("async()=>{const m=await import('/js/store.js'),u=await import('/js/util.js');m.setSupps(['caffeine'],u.dk());await (await import('/js/push.js')).syncSupps(true)}"); check(any(c[0] == 'settings' and c[1]['hour'] == 20 for c in calls) and any(c[0] == 'status' and c[1]['missing'] == ['Koffein'] for c in calls), f'Neue Auswahl: Erinnerung läuft wieder {calls}')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
