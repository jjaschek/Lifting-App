# QA-Befunde Runde 3: ungesättigte Fette beim Bearbeiten, Zeitraum-Texte, TDEE-Abstand aus Datumsmitteln,
# Training bearbeiten (Beginn nicht in der Zukunft, Übung nachtragen), „Import rückgängig“ stellt Übungsbilder wieder her.
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
PORT = 8802; URL = f'http://localhost:{PORT}/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
GIF = 'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='
PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'   # Bytes beliebig, nur zum Unterscheiden
MOD = "import('./js/store.js').then(m => (%s))"
IMG = "id => import('./js/media.js').then(async m => { const u = await m.getUrl(id); if (!u) return null; const b = await (await fetch(u)).arrayBuffer(); return btoa(String.fromCharCode(...new Uint8Array(b))); })"
LS = "JSON.parse(localStorage.getItem('lift.v1'))"
async def key(pg, digits):
    for k in digits: await pg.click(f'#sheet [data-act=npKey][data-k="{k}"]')
    await pg.click('#sheet [data-act=npOk]'); await pg.wait_for_timeout(120)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)

        # ---- 1: eigenes Lebensmittel bearbeiten → ungesättigte Fette neu ----
        await pg.evaluate(MOD % """(m.S.food.foods['own:a'] = { key: 'own:a', name: 'Nussmix', brand: '', own: true, n: { kcal: 500, p: 10, c: 20, sug: 2, f: 10, bad: 4, good: 6, fib: 5 } },
            m.S.food.foods['own:b'] = { key: 'own:b', name: 'Öl-Mix', brand: '', own: true, n: { kcal: 800, p: 0, c: 0, sug: 0, f: 10, bad: 4, good: 5, fib: 0 } }, m.flush())""")
        await pg.evaluate("import('./js/ui.js').then(u => u.A.ownEdit({ key: 'own:a' }))"); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=ownPad][data-k=f]'); await key(pg, '20')
        await pg.click('#sheet [data-act=ownSave]'); await pg.wait_for_timeout(300)
        n = await pg.evaluate(MOD % "m.S.food.foods['own:a'].n"); assert n['f'] == 20 and n['good'] == 16, n
        await pg.evaluate("import('./js/ui.js').then(u => u.A.ownEdit({ key: 'own:a' }))"); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=ownPad][data-k=bad]'); await key(pg, '8')
        await pg.click('#sheet [data-act=ownSave]'); await pg.wait_for_timeout(300)
        n = await pg.evaluate(MOD % "m.S.food.foods['own:a'].n"); assert n['bad'] == 8 and n['good'] == 12, n
        # nur kcal geändert (bzw. Fett mit gleichem Wert bestätigt): eingetragener Wert für ungesättigte Fette bleibt
        await pg.evaluate("import('./js/ui.js').then(u => u.A.ownEdit({ key: 'own:b' }))"); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=ownPad][data-k=kcal]'); await key(pg, '810')
        await pg.click('#sheet [data-act=ownPad][data-k=f]'); await key(pg, '10')
        await pg.click('#sheet [data-act=ownSave]'); await pg.wait_for_timeout(300)
        n = await pg.evaluate(MOD % "m.S.food.foods['own:b'].n"); assert n['kcal'] == 810 and n['good'] == 5, n
        print('1 ungesättigte Fette ok')

        # ---- 2/3: Zeitraum-Texte und TDEE-Abstand aus den Datumsmitteln ----
        r = await pg.evaluate("""() => import('./js/store.js').then(async m => { const i = await import('./js/insights.js'), u = await import('./js/util.js'), ui = await import('./js/views/insightsui.js');
            const day = n => u.dk(u.addDays(new Date(), -n));
            m.S.bw = [13, 12].map(n => ({ d: day(n), kg: 80 })); m.S.food.log = {};
            const need = i.tdeeEstimate().need.join(' | '), card = ui.checkinCard();
            m.S.bw = [13, 12, 11].map(n => ({ d: day(n), kg: 80 })).concat([2, 1, 0].map(n => ({ d: day(n), kg: 79 })));
            for (let n = 1; n <= 13; n++) m.S.food.log[day(n)] = [{ id: 'x' + n, meal: 'l', name: 'Essen', g: 100, n: { kcal: 2000, p: 100, c: 200, f: 70 } }];
            const e = i.tdeeEstimate(); return { need, card, ok: e.ok, len: e.len, tdee: e.tdee, kgWk: e.kgWk, card2: ui.checkinCard() }; })""")
        print('TDEE:', {k: r[k] for k in ('ok', 'len', 'tdee', 'kgWk')})
        assert 'vor 7–13 Tagen' in r['need'] and '8–14' not in r['need'], r['need']
        assert 'in den letzten 7 Tagen und 3 in den 7 Tagen davor' in r['card'], r['card']
        # Gewichtsmittel 12 bzw. 1 Tag(e) zurück → Abstand 11 Tage: 2000 + 7700/11 = 2700 (fest 7 Tage ergäbe 3100)
        assert r['ok'] and r['len'] == 14 and r['tdee'] == 2700, r
        assert abs(r['kgWk'] - (-7 / 11)) < 1e-6, r['kgWk']
        assert 'Ø letzte 7 Tage' in r['card2'] and 'Ø 7 Tage davor' in r['card2'], r['card2']
        print('2/3 Texte + TDEE ok')

        # ---- 4: Training bearbeiten: Beginn nicht in der Zukunft, Übung nachtragen ----
        wid = await pg.evaluate(MOD % """(() => { const now = Date.now(), ex = m.S.exercises.find(e => e.name === 'Bankdrücken');
            m.S.workouts.push({ id: 'wt', start: now - 3600e3, end: now - 600e3, planId: null, entries: [{ exId: ex.id, sets: [{ kg: 60, reps: 8 }] }] }); m.flush(); return 'wt'; })()""")
        await pg.evaluate("import('./js/views/wedit.js').then(m => m.openWEdit('wt'))"); await pg.wait_for_timeout(200)
        assert await pg.locator('#sheet [data-act=weDay][data-v="1"]').is_disabled(), 'heute: nicht auf morgen schieben'
        start0 = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'wt').start")
        fut = await pg.evaluate("(() => { const d = new Date(Date.now() + 3600e3); return d.getDate() === new Date().getDate() ? String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') : ''; })()")
        if fut:
            await pg.click('#sheet [data-act=weTime]'); await key(pg, fut)
            t = await pg.locator('#toast').inner_text(); assert 'Zukunft' in t, t
            assert await pg.locator('#sheet .we-ex').count() == 1
        # Übung nachtragen
        await pg.click('#sheet [data-act=weAddEx]'); await pg.wait_for_timeout(200)
        await pg.fill('#exQ', 'Beinpresse'); await pg.wait_for_timeout(150)
        await pg.locator('#exList [data-act=exPick]').first.click(); await pg.wait_for_timeout(200)
        assert await pg.locator('#sheet .we-ex').count() == 2, 'Übung nicht hinzugefügt'
        await pg.screenshot(path='qf3_wedit.png')
        await pg.click('#sheet [data-act=weSet][data-ei="1"][data-si="0"][data-f=kg]'); await key(pg, '120')
        await pg.click('#sheet [data-act=weSave]'); await pg.wait_for_timeout(400)
        w = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'wt')")
        names = await pg.evaluate(MOD % f"{json.dumps([e['exId'] for e in w['entries']])}.map(m.exName)")
        assert len(w['entries']) == 2 and names[1].startswith('Beinpresse') and w['entries'][1]['sets'][0]['kg'] == 120, (names, w['entries'])
        assert w['start'] == start0 and w['start'] <= time.time() * 1000, 'Beginn verändert/in der Zukunft'
        print('4 Training bearbeiten ok')

        # ---- 7: Import rückgängig stellt überschriebene Bilder wieder her ----
        ids = await pg.evaluate(f"""() => import('./js/media.js').then(async m => {{ const s = await import('./js/store.js');
          const u = Uint8Array.from(atob('{GIF}'), c => c.charCodeAt(0)), ex = s.S.exercises.slice(0, 2);
          await m.putImage(ex[0].id, new File([u], 'a.gif', {{ type: 'image/gif' }})); ex[0].img = true; s.flush(); return ex.map(e => e.id); }})""")
        data = await pg.evaluate(LS); data['goals']['kcal'] = 1777
        data['media'] = [{'id': ids[0], 'data': 'data:image/png;base64,' + PNG}, {'id': ids[1], 'data': 'data:image/png;base64,' + PNG}]
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#importIn', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(data).encode()}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(600)
        assert await pg.evaluate(IMG, ids[0]) == PNG and await pg.evaluate(IMG, ids[1]) == PNG, 'Import hat Bilder nicht geschrieben'
        await pg.reload(); await pg.wait_for_selector('nav button'); await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(300)
        await pg.click('#main [data-act=importUndo]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(600)
        assert await pg.evaluate(MOD % "m.S.goals.kcal") != 1777
        assert await pg.evaluate(IMG, ids[0]) == GIF, 'überschriebenes Bild nicht wiederhergestellt'
        assert await pg.evaluate(IMG, ids[1]) is None, 'neu importiertes Bild nicht entfernt'
        # ein zweiter Import ohne Bilder verwirft die alte Bild-Sicherung
        data.pop('media')
        await pg.set_input_files('#importIn', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(data).encode()}])
        await pg.wait_for_selector('#sheet [data-act=askYes]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(500)
        nb = await pg.evaluate("""() => new Promise(res => { const r = indexedDB.open('lift-media'); r.onsuccess = () => { const d = r.result; const q = d.transaction('bak').objectStore('bak').count(); q.onsuccess = () => { d.close(); res(q.result); }; }; })""")
        assert nb == 0, nb
        print('7 Import rückgängig mit Bildern ok')
        await b.close()
    print('ERR', errs)
asyncio.run(main()); srv.terminate()
