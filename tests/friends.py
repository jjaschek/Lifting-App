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
        # Nachrichten: A schreibt B (mit HTML), B sieht „neu“, antwortet; A liest die Antwort
        await A.evaluate("async () => { const s = await import('/js/social.js'); await s.sendMsg(s.cachedState().friends[0].id, '<img src=x onerror=window.__xss=9> Training heute 18 Uhr?'); }")
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300); await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        await B.click('nav [data-tab=train]'); await B.wait_for_timeout(200)
        await B.evaluate("async () => { const f = await import('/js/views/friends.js'); await f.pollMessages(); }")
        assert 'Neue Nachricht von Jonas' in await B.locator('#toast').inner_text(), 'kein Hinweis in der App'
        assert await B.locator('nav [data-tab=more] .navbadge').inner_text() == '1', 'kein Zähler an der Tab-Leiste'
        await B.screenshot(path=os.path.join(OUT, 'friends_notify.png'))
        await B.click('#toast [data-act=chatLatest]'); await B.wait_for_selector('.msg .bub'); await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        assert await B.locator('nav [data-tab=more] .navbadge').count() == 0, 'Zähler bleibt nach dem Lesen'
        # Minütliche Abfrage nimmt einem Eingabefeld nicht den Fokus
        await B.click('nav [data-tab=plan]'); await B.wait_for_timeout(200)
        inp = B.locator('main input').first
        if await inp.count():
            await inp.click(); await B.keyboard.type('bank')
            await B.evaluate("async () => { const f = await import('/js/views/friends.js'); await f.pollMessages(); await f.pollMessages(true); }")
            assert await B.evaluate("() => document.activeElement && document.activeElement.tagName") == 'INPUT', 'Fokus verloren'
        await B.evaluate("async () => { const s = await import('/js/social.js'); s.readMap(); localStorage.removeItem('lift.social.read'); await s.loadState(); }")
        await B.click('nav [data-tab=more]'); await B.wait_for_timeout(300)
        assert '1 Nachricht' in await B.locator('.frcard').inner_text()
        await B.click('[data-act=friendsOpen]'); await B.wait_for_selector('.frchat.on')
        await B.click('.frchat.on'); await B.wait_for_selector('.msg .bub')
        assert 'Training heute 18 Uhr?' in await B.locator('.chatlist').inner_text()
        assert await B.evaluate('window.__xss') is None and await B.locator('#sheet .chatlist img').count() == 0
        # Fokus und Entwurf bleiben, wenn neue Nachrichten eintreffen; neue Nachrichten unten sichtbar
        await B.click('#chatText'); await B.keyboard.type('Entwurf')
        await A.evaluate("async () => { const s = await import('/js/social.js'); for (let i = 0; i < 12; i++) await s.sendMsg(s.cachedState().friends[0].id, 'Nachricht ' + i); }")
        await B.wait_for_timeout(9000)
        f = await B.evaluate("() => [document.activeElement && document.activeElement.id, document.getElementById('chatText').value, (() => { const sh = document.getElementById('sheet'); return sh.scrollHeight - sh.scrollTop - sh.clientHeight; })()]")
        assert f[0] == 'chatText' and f[1] == 'Entwurf' and f[2] < 80, f
        assert 'Nachricht 11' in await B.locator('.chatlist').inner_text()
        await B.fill('#chatText', 'Klar,\nbin dabei!'); await B.click('[data-act=chatSend]'); await B.wait_for_timeout(800)
        assert await B.locator('.msg.me').count() == 1
        await B.screenshot(path=os.path.join(OUT, 'friends_chat.png'))
        m = await A.evaluate("async () => { const s = await import('/js/social.js'); return (await s.loadMsgs(s.cachedState().friends[0].id)).msgs.map(x => [x.me, x.x]); }")
        assert m[-1] == [False, 'Klar,\nbin dabei!'] and m[0][0] is True and len(m) == 14, m
        await B.keyboard.press('Escape'); await B.wait_for_timeout(1200)
        # Wochen-Ranking: beide machen diese Woche dieselbe Übung → Vergleich; Kategorien mit „Du“ und Freund
        for P, kg in ((A, 100), (B, 90)):
            await P.evaluate(f"""async () => {{ const st = await import('/js/store.js'), s = await import('/js/social.js'), u = await import('/js/util.js');
              const ex = st.S.exercises.find(e => e.name === 'Beinpresse schräg').id, t = +u.monday(new Date()) + 10 * 3600e3;
              st.S.workouts.push({{ id: 'rk{kg}', planId: '', start: t, end: t + 3000e3, entries: [{{ exId: ex, sets: [{{ kg: {kg}, reps: 10, done: true }}] }}] }});
              st.S.steps[u.dk()] = {kg} * 100; st.save(); await s.publish(true); }}""")
        await B.click('[data-act=rankOpen]'); await B.wait_for_selector('.rkrow')
        t = await B.locator('#sheet').inner_text(); assert 'Du' in t and 'Jonas' in t, t[:200]
        await B.click('[data-act=rankCat][data-v=steps]'); await B.wait_for_timeout(200)
        names = await B.locator('.rkrow b').all_inner_texts(); assert names[:2] == ['Jonas', 'Du'], names
        await B.click('[data-act=rankCat][data-v=ex]'); await B.wait_for_timeout(200)
        t = await B.locator('#sheet').inner_text(); assert 'Beinpresse schräg' in t and '100 × 10' in t and '90 × 10' in t, t[:400]
        assert (await B.locator('.rkrow b').all_inner_texts())[0] == 'Jonas'
        await B.screenshot(path=os.path.join(OUT, 'friends_rank.png'))
        # alle Übungen sichtbar, auch wenn nur eine Person sie gemacht hat; Fenster gleitet: vor 6 Tagen zählt, vor 7 Tagen nicht mehr
        await A.evaluate("""async () => { const st = await import('/js/store.js'), s = await import('/js/social.js'), u = await import('/js/util.js');
          const id = n => st.S.exercises.find(e => e.name === n).id, at = d => { const x = u.addDays(new Date(), -d); x.setHours(0, 5, 0, 0); return +x; };
          const w = (i, d, n, kg) => st.S.workouts.push({ id: i, planId: '', start: at(d), end: at(d) + 60e3, entries: [{ exId: id(n), sets: [{ kg, reps: 5 }] }] });
          w('g6', 6, 'Hip Thrust', 120); w('g7', 7, 'Kniebeuge', 140); for (const d of [6, 7]) st.S.steps[u.dk(u.addDays(new Date(), -d))] = d === 6 ? 1000 : 50000;
          st.save(); await s.publish(true); }""")
        await B.keyboard.press('Escape'); await B.wait_for_timeout(300)
        await B.click('[data-act=rankOpen]'); await B.wait_for_timeout(800)
        t = await B.locator('#sheet').inner_text(); assert 'Hip Thrust' in t and '120 × 5' in t and 'Nur von einer Person' in t and 'Kniebeuge' not in t and 'Letzte 7 Tage' in t, t[:600]
        one = B.locator('.rkexc', has_text='Hip Thrust'); assert await one.locator('.rkpos.m0').count() == 0, 'keine Medaille ohne Vergleich'
        await B.screenshot(path=os.path.join(OUT, 'friends_rank_all.png'))
        r = await B.evaluate("""async () => { const s = await import('/js/social.js'), u = await import('/js/util.js'), d = n => u.dk(u.addDays(new Date(), -n));
          const f = (await s.friendData(s.cachedState().friends[0].id)).snap.roll, own = s.rollSum(f);
          const bad = s.sanitizeSnap({ roll: { days: [{ d: 'x', steps: 9 }, { d: d(0), steps: '12', str: -5 }, { d: d(0), steps: 99 }, { d: d(9), steps: 7 }], ex: [{ n: 'A', d: 'nix' }, { n: 'B', e1: 'x', d: d(1) }, 5] } }).roll;
          return { steps: own.steps, n: f.days.length, bad: s.rollSum(bad), old: s.rollSum({ days: [{ d: d(8), steps: 5 }] }) }; }""")
        assert r['n'] == 7 and 11000 <= r['steps'] < 50000 and r['old'] is None and [e['n'] for e in r['bad']['ex']] == ['B'], r
        # Freund mit älterer Version (nur Werte seit Montag): wird gekennzeichnet angezeigt; offenes Ranking übernimmt neue Werte
        await A.evaluate("""async () => { const s = await import('/js/social.js'), a = s.account(), p = await import('/js/push.js'), snap = s.buildSnap(); delete snap.roll;
          await fetch(p.PUSH_URL + '/social/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid: a.id, secret: a.secret, snap }) }); }""")
        await B.click('[data-act=closeSheet]'); await B.click('[data-act=rankOpen]'); await B.wait_for_timeout(800); await B.click('[data-act=rankCat][data-v=steps]'); await B.wait_for_timeout(200)
        assert 'ältere App-Version' in await B.locator('#sheet').inner_text()
        await B.click('[data-act=closeSheet]'); await B.evaluate("() => { const o = window.setInterval; window.setInterval = (fn, ms) => { if (ms === 60000) window.__tick = fn; return o(fn, ms); }; }")
        await B.click('[data-act=rankOpen]'); await B.wait_for_function('() => window.__tick')
        await A.evaluate("async () => { const st = await import('/js/store.js'), s = await import('/js/social.js'), u = await import('/js/util.js'); st.S.steps[u.dk()] = 33333; await s.publish(true); }")
        await B.evaluate('() => window.__tick()'); await B.wait_for_timeout(600); t = await B.locator('#sheet').inner_text()
        assert '34.333' in t and 'ältere App-Version' not in t, t[:400]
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
