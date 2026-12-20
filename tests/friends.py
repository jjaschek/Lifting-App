# Freunde (v2.43) Ende-zu-Ende mit zwei Nutzern gegen den lokal laufenden Worker:
# Profil anlegen, Freundes-Link öffnen → Anfrage, bestätigen, Stand des Freundes ansehen, Freigaben, entfernen.
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8803', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
wk = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'worker_serve.mjs'), '8804'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
assert wk.stdout.readline().strip() == 'ready'; time.sleep(.6)
URL = 'http://localhost:8803/'; PUSH = 'https://lift-push.r7dyn4m2cy.workers.dev'
async def route(r):
    u = r.request.url.replace(PUSH, 'http://localhost:8804')
    resp = await r.fetch(url=u)
    await r.fulfill(response=resp, headers={**resp.headers, 'access-control-allow-origin': '*'})
async def user(b, errs):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    await ctx.route(PUSH + '/**', route)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); return ctx, pg
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ca, A = await user(b, errs); cb, B = await user(b, errs)
        await A.goto(URL); await A.wait_for_selector('nav button')
        # A: Trainingsdaten + Gewicht, dann Profil anlegen
        await A.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js');
          const ex = st.S.plans[0].ex[0], t = Date.now() - 86400e3;
          st.S.workouts.push({ id: 'w1', planId: st.S.plans[0].id, start: t, end: t + 3600e3, entries: [{ exId: ex, sets: [{ kg: 80, reps: 8, done: true }, { kg: 85, reps: 6, done: true }] }] });
          for (let i = 10; i >= 0; i -= 2) st.S.bw.push({ d: u.dk(u.addDays(new Date(), -i)), kg: 72 - i * .1 }); st.save(); }""")
        await A.click('nav [data-tab=more]'); await A.click('[data-act=friendsOpen]')
        await A.fill('#socName', 'Jonas'); await A.click('[data-act=socRegister]'); await A.wait_for_timeout(800)
        acc = await A.evaluate("async () => (await import('/js/social.js')).account()")
        assert acc and acc['name'] == 'Jonas', acc
        sjson = await A.evaluate("async () => JSON.stringify((await import('/js/store.js')).S)")
        assert acc['secret'] not in sjson, 'Schlüssel darf nicht im Datenstand/Backup stehen'
        link = await A.evaluate("async () => (await import('/js/social.js')).friendLink()")
        assert '#freund=' + acc['id'] in link
        await A.screenshot(path=os.path.join(OUT, 'friends_sheet.png'))
        # B öffnet den Link (andere App-Instanz) → Profil anlegen → Anfrage geht automatisch raus
        await B.goto(URL + '#freund=' + acc['id'] + '&n=Jonas'); await B.wait_for_selector('nav button')
        await B.wait_for_selector('[data-act=askYes]'); assert 'Jonas' in await B.locator('#sheet').inner_text()
        await B.click('[data-act=askYes]'); await B.wait_for_selector('#socName')
        await B.fill('#socName', 'Max'); await B.click('[data-act=socRegister]'); await B.wait_for_timeout(1200)
        st = await B.evaluate("async () => (await import('/js/social.js')).loadState()")
        assert [x['name'] for x in st['outgoing']] == ['Jonas'], st
        # Vor der Bestätigung sieht B nichts
        r = await B.evaluate(f"async () => {{ try {{ await (await import('/js/social.js')).friendData('{acc['id']}'); return 'ok'; }} catch (e) {{ return e.code; }} }}")
        assert r == 403, r
        # A: Anfrage annehmen (Badge „1 neu“ in der Karte)
        await A.keyboard.press('Escape'); await A.wait_for_timeout(300)
        await A.evaluate("async () => { const s = await import('/js/social.js'); await s.loadState(); }")   # wie nach 30 s bzw. erneutem Öffnen
        await A.click('nav [data-tab=train]'); await A.click('nav [data-tab=more]'); await A.wait_for_timeout(300)
        assert '1 neu' in await A.locator('.frcard').inner_text()
        await A.click('[data-act=friendsOpen]'); await A.wait_for_selector('[data-act=socAccept]'); await A.click('[data-act=socAccept]'); await A.wait_for_timeout(800)
        assert 'Max' in await A.locator('#sheet').inner_text()
        # B: Freund ansehen – Level, Training, Bestwerte, Gewicht, Ernährung
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        await B.evaluate("async () => { const s = await import('/js/social.js'); await s.loadState(); }")
        await B.click('nav [data-tab=train]'); await B.click('nav [data-tab=more]'); await B.click('[data-act=friendsOpen]')
        await B.wait_for_selector('[data-act=friendView]'); await B.click('[data-act=friendView]'); await B.wait_for_timeout(1000)
        txt = await B.locator('#sheet').inner_text(); print(txt[:300].replace('\n', ' | '))
        for w in ['Level', 'Letzte Trainings', 'Bestwerte', 'Körpergewicht', 'Ernährung']: assert w in txt, w
        assert 'Stand gerade eben' in txt or 'Stand vor 1 min' in txt, 'falsches Alter des Stands'
        assert await B.locator('#sheet .chart svg').count() >= 2, 'Diagramme fehlen'
        await B.screenshot(path=os.path.join(OUT, 'friends_view.png'), full_page=False)
        # Sicherheit: bösartiger Stand (HTML/Script in Zahlen- und Textfeldern) wird nicht ausgeführt
        await A.evaluate("""async () => { const s = await import('/js/social.js'), a = s.account();
          await fetch('https://lift-push.r7dyn4m2cy.workers.dev/social/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid: a.id, secret: a.secret, snap: { name: '<b>x</b>', sickToday: 'ja', train: { level: '<img src=x onerror="window.__xss=1">', title: '<img src=x onerror="window.__xss=2">',
              weeks: 'kaputt', last: [{ d: 'x', min: '<img src=x onerror="window.__xss=3">', ex: { a: 1 } }] }, pr: [{ n: '<img src=x onerror="window.__xss=4">', e1: '9' }], food: { goal: 5 } } }) }); }""")
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300); await B.click('[data-act=friendView]'); await B.wait_for_timeout(800)
        assert await B.evaluate('window.__xss') is None, 'XSS ausgeführt'
        assert await B.locator('#sheet img').count() == 0, 'eingeschleustes HTML im Sheet'
        assert 'Level 0' in await B.locator('#sheet').inner_text()
        await A.evaluate("async () => { const s = await import('/js/social.js'); await s.publish(true); }")
        # Krankheitstag nur mit Freigabe „Trainings & Level“
        await A.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'), s = await import('/js/social.js');
          st.setSick(u.dk(), true); st.S.share.train = false; st.save(); await s.publish(true); }""")
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300); await B.click('[data-act=friendView]'); await B.wait_for_timeout(800)
        assert 'krank' not in await B.locator('#sheet').inner_text(), 'Krankheitstag ohne Freigabe geteilt'
        await A.evaluate("""async () => { const st = await import('/js/store.js'), u = await import('/js/util.js'), s = await import('/js/social.js');
          st.S.share.train = true; st.save(); await s.publish(true); }""")
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300); await B.click('[data-act=friendView]'); await B.wait_for_timeout(800)
        assert 'heute krank' in await B.locator('#sheet').inner_text()
        # A teilt Ernährung nicht mehr → B sieht sie nicht
        await A.click('[data-act=socShareSet][data-k=food]'); await A.wait_for_timeout(800)
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300); await B.click('[data-act=friendView]'); await B.wait_for_timeout(800)
        assert 'Ernährung' not in await B.locator('#sheet').inner_text()
        # B entfernt A direkt aus der Liste (erst abbrechen, dann bestätigen) → beide ohne Freunde
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        await B.click('[data-act=friendDel]'); await B.wait_for_selector('[data-act=askYes]'); await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        assert await B.locator('[data-act=friendDel]').count() == 1, 'Abbrechen hat entfernt'
        await B.click('[data-act=friendDel]'); await B.click('[data-act=askYes]'); await B.wait_for_timeout(800)
        assert await B.locator('[data-act=friendDel]').count() == 0 and 'Noch keine Freunde' in await B.locator('#sheet').inner_text()
        st = await A.evaluate("async () => (await import('/js/social.js')).loadState()"); assert st['friends'] == [], st
        # Freundescode eingeben (z. B. wenn der Link im Browser statt in der App aufging)
        cc, C = await user(b, errs); await C.goto(URL); await C.wait_for_selector('nav button')
        await C.click('nav [data-tab=more]'); await C.click('[data-act=friendsOpen]'); await C.fill('#socName', 'Eva'); await C.click('[data-act=socRegister]'); await C.wait_for_timeout(800)
        await C.fill('#socCode', 'zzz'); await C.click('[data-act=socAddCode]'); await C.wait_for_timeout(200)
        assert '12 Zeichen' in await C.locator('#toast').inner_text()
        await C.fill('#socCode', acc['id'].upper()); await C.click('[data-act=socAddCode]'); await C.wait_for_selector('[data-act=askYes]')
        assert 'Jonas' in await C.locator('#sheet').inner_text(); await C.click('[data-act=askYes]'); await C.wait_for_timeout(800)
        st = await A.evaluate("async () => (await import('/js/social.js')).loadState()"); assert [x['name'] for x in st['incoming']] == ['Eva'], st
        await C.screenshot(path=os.path.join(OUT, 'friends_code.png'))
        # Eigener Link → Hinweis, keine Anfrage
        await A.goto(URL + '#freund=' + acc['id']); await A.wait_for_selector('nav button'); await A.wait_for_timeout(1600)
        assert 'eigener' in (await A.locator('#toast').inner_text())
        await b.close()
    print('ERR', errs)
    assert not errs, errs
try: asyncio.run(main())
finally: srv.terminate(); wk.terminate()
