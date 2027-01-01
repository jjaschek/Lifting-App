# Trainingsmodus: eine Übung im Mittelpunkt, −/+ am aktuellen Satz, automatisches Weiterspringen; Reihe und Eingaben für den iOS-Sperrbildschirm
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8848','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)); ok = ok and bool(c)
START = """async ss => { const { S, save } = await import('/js/store.js'), u = await import('/js/ui.js'), id = n => S.exercises.find(e => e.name === n);
  S.active = null; S.workouts = []; for (const n of ['Bankdrücken', 'Langhantelrudern', 'Beinstrecker']) Object.assign(id(n).cfg, { warm: 0, sets: 2, kg: 60, repMin: 8, repMax: 12, step: 2.5, rest: 90 }); id('Bankdrücken').cfg.warm = 1; id('Beinstrecker').uni = true;
  const ids = ['Bankdrücken', 'Langhantelrudern', 'Beinstrecker'].map(n => id(n).id); S.plans = S.plans.filter(p => p.id !== 'fp'); S.plans.push({ id: 'fp', name: 'Fokus', color: '#a3e635', ex: ids, ss: ss ? { [ids[0]]: true } : {} }); save(); u.closeAllSheets(); u.A.startPlan({ id: 'fp' }); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        A = lambda: pg.evaluate("async()=>JSON.parse(JSON.stringify((await import('/js/store.js')).S.active))")
        Q = lambda: pg.evaluate("async()=>(await import('/js/views/train.js')).liveQueue()")
        ap = lambda ops: pg.evaluate("async o=>(await import('/js/views/train.js')).applyLive(o)", ops)
        ex = lambda: pg.locator('[data-ex]').get_attribute('data-ex')
        V = lambda f: pg.inner_text(f'.set.cur [data-act=editSet][data-f={f}]')
        step = lambda f, v: pg.locator(f'.stps.{f} button').nth(0 if v < 0 else 1).click()
        await pg.goto('http://localhost:8848/'); await pg.evaluate(START, False); await pg.wait_for_selector('.stage')
        check(await pg.locator('[data-ex]').count() == 1 and await pg.locator('.rail [data-act=goEx]').count() == 3 and await pg.locator('header').is_hidden(), 'Eine Übung offen, Leiste mit allen')
        check(await pg.evaluate("document.querySelector('.wfoot').getBoundingClientRect().bottom<document.querySelector('nav').getBoundingClientRect().top"), 'Alles passt ohne Scrollen auf den Bildschirm')
        check(await pg.locator('.set.cur').count() == 1 and await pg.locator('.set.cur.w').count() == 1, 'Erster offener Satz ist hervorgehoben')
        await pg.click('.set.cur .chk'); check(await V('kg') == '60' and await V('reps') == '8', 'Vorschlag steht im aktuellen Satz')
        await step('kg', 1); await step('kg', 1); await step('reps', 1); await step('reps', -1); await step('reps', -1); check(await V('kg') == '65' and await V('reps') == '7', 'Gewicht und Wiederholungen mit −/+')
        await pg.screenshot(path=os.path.join(OUT, 'focus.png'))
        await pg.click('.set.cur .chk'); a = await A(); check(a['entries'][0]['sets'][1] | {'x': 0} == {'kg': '65', 'reps': '7', 'done': True, 'x': 0} and a['rest']['ex'] == 'Bankdrücken · Satz 2', 'Satz gespeichert, Pause nennt den nächsten')
        check(await pg.get_attribute('#restTxt', 'data-next') == 'Satz 2 · Bankdrücken' and await V('kg') == '65', 'Pausenleiste zeigt, was kommt')
        await pg.click('.set.cur .chk'); check(await ex() == '1' and await pg.locator('.rl.full').count() == 1, 'Übung fertig → weiter zur nächsten')
        await pg.click('.rail [data-ei="0"]'); check(await ex() == '0' and 'Weiter mit' in await pg.inner_text('.nextex'), 'Zurückspringen über die Leiste'); await pg.click('.nextex'); check(await ex() == '1', '„Weiter mit“')
        await pg.reload(); await pg.wait_for_selector('.stage'); check(await ex() == '1', 'Offene Übung bleibt nach Neustart')
        # Gewicht nie unter 0, Wiederholungen nie unter 1
        for _ in range(30): await pg.evaluate("async()=>{const u=await import('/js/ui.js');u.A.stepSet({ei:1,si:0,f:'kg',v:-2.5});u.A.stepSet({ei:1,si:0,f:'reps',v:-1})}")
        check(await V('kg') == '0' and await V('reps') == '1', 'Untergrenzen')
        # einseitig: −/+ ändert beide Seiten
        await pg.click('.rail [data-ei="2"]'); await pg.evaluate("async()=>{const m=await import('/js/store.js');Object.assign(m.S.active.entries[2].sets[0],{kg:'20',reps:'10',kgR:'20',repsR:'9'});(await import('/js/ui.js')).render()}")
        await step('kg', 1); await step('reps', 1); s = (await A())['entries'][2]['sets'][0]; check([s['kg'], s['kgR'], s['reps'], s['repsR']] == ['22,5', '22,5', '11', '10'], 'Einseitig: beide Seiten zusammen'); await pg.screenshot(path=os.path.join(OUT, 'focus_uni.png'))
        # Entfernen und Hinzufügen halten den Fokus gültig
        await pg.evaluate("async()=>{await (await import('/js/ui.js')).A.rmEx({ei:2})}"); check(await ex() == '1', 'Letzte Übung entfernt → Fokus bleibt gültig')
        # ---- Reihe für den Sperrbildschirm ----
        await pg.evaluate(START, True); q = await Q(); order = [(x['ei'], x['si']) for x in q]
        check(order == [(0,0),(0,1),(1,0),(0,2),(1,1),(2,0),(2,1)], f'Supersatz-Reihenfolge {order}')
        check([x['rest'] for x in q] == [45,0,90,0,90,90,0] and q[0]['label'] == 'Aufwärmsatz 1 von 1' and q[1]['label'] == 'Satz 1 von 2' and q[1]['kg'] == 60 and q[1]['reps'] == 8 and q[5]['kgR'] == 60, 'Pausen, Beschriftung und Vorschläge')
        # die App hakt in genau dieser Reihenfolge ab
        seen = []
        for _ in q: seen.append((int(await ex()), int(await pg.get_attribute('.set.cur .chk', 'data-si')))); await pg.click('.set.cur .chk')
        check(seen == order, 'Reihe stimmt mit der App überein'); check(await pg.locator('[data-act=finish]').count() == 1 and 'Alle Sätze geschafft' in await pg.inner_text('#main') and await pg.locator('#rest').is_hidden(), 'Am Ende: Training beenden, keine Pause'); await pg.screenshot(path=os.path.join(OUT, 'focus_done.png'))
        # ---- Eingaben vom Sperrbildschirm ----
        await pg.evaluate(START, False); a = await A(); W = a['id']; E = [e['exId'] for e in a['entries']]; now = await pg.evaluate("Date.now()")
        op = lambda seq, ei, si, kg, reps, done, at=0, **k: {'seq': seq, 'wid': W, 'ei': ei, 'si': si, 'ex': E[ei], 'kg': kg, 'reps': reps, 'done': done, 'at': now + at, **k}
        n = await ap([op(3, 0, 1, 72.5, 9, True, -20000), op(1, 0, 0, 40, 5, True, -120000), op(4, 0, 2, 70, 8, False)]); a = await A(); s = a['entries'][0]['sets']
        check(n == 3 and [x.get('done') for x in s] == [True, True, False] and s[1]['kg'] == '72,5' and s[1]['reps'] == '9' and s[2]['kg'] == '70', 'Sätze vom Sperrbildschirm übernommen')
        check(a['liveSeq'] == 4 and abs(a['rest']['end'] - (now - 20000 + 90000)) < 50, 'Pause läuft ab dem Zeitpunkt des Abhakens')
        check(await ap([op(3, 0, 1, 99, 1, True), op(4, 0, 2, 99, 1, True)]) == 0 and (await A())['entries'][0]['sets'][1]['kg'] == '72,5', 'Nichts wird doppelt übernommen')
        bad = op(5, 1, 0, 50, 8, True); bad['ex'] = 'falsch'; other = op(6, 1, 0, 50, 8, True); other['wid'] = 'anderes'
        await ap([bad, other, {**op(7, 1, 0, 50, 8, True), 'ei': 9, 'ex': 'x'}, {**op(8, 1, 0, 50, 8, True), 'si': 99}, op(9, 1, 0, -5, 0, True)]); check(not (await A())['entries'][1]['sets'][0]['done'], 'Unpassende Eingaben werden verworfen')
        await ap([{**op(10, 1, 0, 51, 8, False), 'ei': 9}]); check((await A())['entries'][1]['sets'][0]['kg'] == '51', 'Verschobene Übung wird wiedergefunden')
        await ap([op(11, 2, 0, 25, 12, True, -600000, kgR=22.5, repsR=11)]); s = (await A())['entries'][2]['sets'][0]; check([s['kg'], s['kgR'], s['reps'], s['repsR']] == ['25', '22,5', '12', '11'], 'Einseitige Übung mit beiden Seiten')
        await pg.wait_for_timeout(1300); check(await pg.locator('#rest').is_hidden(), 'Längst abgelaufene Pause erscheint nicht mehr')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
