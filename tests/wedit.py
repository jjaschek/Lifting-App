# Gespeicherte Trainings bearbeiten: Sätze (inkl. L/R), Satz hinzufügen/löschen, Übung entfernen,
# Datum/Uhrzeit/Dauer – danach müssen Rekorde, XP, Abzeichen, Volumen und kcal neu berechnet sein.
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8794','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def key(pg, digits):
    for k in digits: await pg.click(f'#sheet [data-act=npKey][data-k="{k}"]')
    await pg.click('#sheet [data-act=npOk]'); await pg.wait_for_timeout(120)
GAME = "import('./js/game.js').then(async g => { const s = await import('./js/store.js'); const e = await import('./js/energy.js'); const G = g.computeGame(); const b = s.S.exercises.find(x => x.name === 'Bankdrücken'); const w = s.S.workouts.find(x => x.id === 'w2'); return { xp: G.xp, prs: G.prs, sets: G.sets, early: G.sec.early, best: g.bestE1rm(b.id), vol: w ? s.volume(w) : null, kcal: w ? e.workoutKcal(w) : null, kexp: w ? e.strengthCalc(w.entries, e.bwOn(new Date(w.start).toISOString() && (await import('./js/util.js')).dk(new Date(w.start))), (w.end - w.start) / 60000) : null, min: w ? (w.end - w.start) / 60000 : null, n: s.S.workouts.length }; })"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8794/'); await pg.wait_for_timeout(400)
        # zwei frühere Trainings: w2 enthält einen Rekord (70×8 > 60×10? nein: 1RM 88,7 > 80) und einarmige Curls
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          const id = n => s.exercises.find(e => e.name === n).id, d = n => { const x = new Date(); x.setDate(x.getDate() - n); x.setHours(18, 0, 0, 0); return x.getTime(); };
          s.workouts = [
            { id: 'w1', start: d(5), end: d(5) + 3600000, planId: null, entries: [{ exId: id('Bankdrücken'), sets: [{ kg: 60, reps: 10 }] }] },
            { id: 'w2', start: d(2), end: d(2) + 3600000, planId: null, entries: [
              { exId: id('Bankdrücken'), sets: [{ kg: 40, reps: 8, w: true }, { kg: 70, reps: 8 }] },
              { exId: id('Kurzhantel-Curls · einarmig'), sets: [{ kg: 14, reps: 12, kgR: 14, repsR: 10 }] }] }];
          localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(700)
        g0 = await pg.evaluate(GAME); print('vorher:', g0)
        assert g0['prs'] == 1 and abs(g0['best'] - 70 * (1 + 8 / 30)) < .01, g0
        # Bearbeiten öffnen (neuestes Training steht oben)
        card = pg.locator('details.card:has([data-act=editW][data-id=w2])')
        await card.locator('summary').click(); await card.locator('[data-act=editW]').click(); await pg.wait_for_timeout(200)
        assert await pg.locator('#sheet .we-ex').count() == 2
        assert await pg.locator('#sheet .we-ex').nth(1).locator('.set.uni').count() == 1, 'L/R-Zeile für einseitigen Satz'
        await pg.screenshot(path='we_sheet.png')
        # Gewicht des Arbeitssatzes 70 → 50 (Rekord fällt weg)
        await pg.click('#sheet [data-act=weSet][data-ei="0"][data-si="1"][data-f=kg]'); await key(pg, '50')
        # rechte Seite der Curls: 10 → 11 Wdh
        await pg.click('#sheet [data-act=weSet][data-ei="1"][data-si="0"][data-f=repsR]'); await key(pg, '11')
        # Satz hinzufügen (übernimmt L/R) und Aufwärmsatz löschen
        await pg.click('#sheet [data-act=weAddSet][data-ei="1"]')
        await pg.click('#sheet [data-act=weRmSet][data-ei="0"][data-si="0"]')
        # Beginn 06:30, Dauer 45 min, einen Tag früher
        await pg.click('#sheet [data-act=weTime]'); await key(pg, '0630')
        await pg.click('#sheet [data-act=weDur]'); await key(pg, '45')
        await pg.click('#sheet [data-act=weDay][data-v="-1"]')
        txt = await pg.locator('#sheet').inner_text(); assert '06:30 Uhr' in txt and '45 min' in txt, txt
        await pg.screenshot(path='we_sheet2.png')
        await pg.click('#sheet [data-act=weSave]'); await pg.wait_for_timeout(500)
        assert await pg.locator('#modal').is_hidden()
        w = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'w2')")
        print('gespeichert:', json.dumps(w['entries']))
        assert w['entries'][0]['sets'] == [{'kg': 50, 'reps': 8}], w['entries'][0]
        assert w['entries'][1]['sets'] == [{'kg': 14, 'reps': 12, 'kgR': 14, 'repsR': 11}] * 2, w['entries'][1]
        assert w['end'] - w['start'] == 45 * 60000, w
        when = await pg.evaluate("(() => { const w = JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'w2'); const d = new Date(w.start), t = new Date(); t.setHours(0,0,0,0); return [d.getHours(), d.getMinutes(), Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)]; })()")
        assert when == [6, 30, 3], when
        g1 = await pg.evaluate(GAME); print('nachher:', g1)
        # Rekord weg (−50 XP), ein Arbeitssatz mehr (+10 XP), Frühaufsteher (vor 7 Uhr)
        assert g1['prs'] == 0 and abs(g1['best'] - 80) < .01, g1
        assert g1['xp'] == g0['xp'] - 40 and g1['sets'] == g0['sets'] + 1 and g1['early'] == 1, (g0, g1)
        assert abs(g1['vol'] - (50 * 8 + 2 * (14 * 12 + 14 * 11))) < .01, g1
        assert g1['min'] == 45 and g1['kcal'] == g1['kexp'] and g1['kcal'] != g0['kcal'], 'kcal aus neuen Sätzen und neuer Dauer'
        main = await pg.evaluate("document.getElementById('main').textContent"); assert '45 min' in main and 'L 14×12 / R 14×11' in main, main[:600]
        # Übung entfernen (mit Rückfrage) und speichern
        card = pg.locator('details.card:has([data-act=editW][data-id=w2])')
        await card.locator('summary').click(); await card.locator('[data-act=editW]').click(); await pg.wait_for_timeout(150)
        await pg.click('#sheet [data-act=weRmEx][data-ei="1"]'); await pg.wait_for_timeout(100)
        assert 'entfernen?' in await pg.locator('#sheet').inner_text()
        await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(100)
        assert await pg.locator('#sheet .we-ex').count() == 1
        await pg.click('#sheet [data-act=weSave]'); await pg.wait_for_timeout(500)
        n = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'w2').entries.length"); assert n == 1, n
        # Abbrechen mit Änderungen → Rückfrage, nichts gespeichert
        card = pg.locator('details.card:has([data-act=editW][data-id=w2])')
        await card.locator('summary').click(); await card.locator('[data-act=editW]').click(); await pg.wait_for_timeout(150)
        await pg.click('#sheet [data-act=weRmSet][data-ei="0"][data-si="0"]')
        await pg.click('#sheet [data-act=weCancel]'); await pg.wait_for_timeout(100)
        assert 'verwerfen?' in await pg.locator('#sheet').inner_text()
        await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(400)
        assert await pg.locator('#modal').is_hidden()
        n = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).workouts.find(w => w.id === 'w2').entries[0].sets.length"); assert n == 1, n
        # alle Arbeitssätze gelöscht → Speichern fragt nach Löschen des Trainings; Abbrechen lässt den Entwurf offen
        await card.locator('[data-act=editW]').click(); await pg.wait_for_timeout(150)
        await pg.click('#sheet [data-act=weRmSet][data-ei="0"][data-si="0"]'); await pg.click('#sheet [data-act=weSave]'); await pg.wait_for_timeout(100)
        assert 'löschen?' in await pg.locator('#sheet').inner_text()
        await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(100)
        assert await pg.locator('#sheet [data-act=weSave]').count() == 1, 'Editor bleibt offen'
        # Training löschen (mit Rückfrage)
        await pg.click('#sheet [data-act=weDel]'); await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(500)
        g2 = await pg.evaluate(GAME); assert g2['n'] == 1 and g2['vol'] is None, g2
        print('nach Löschen:', g2)
        # Hellmodus-Ansicht
        await pg.evaluate("import('./js/store.js').then(m => { m.S.settings.theme = 'light'; m.save(); })"); await pg.reload(); await pg.wait_for_timeout(500)
        c = pg.locator('details.card:has([data-act=editW])').first
        await c.locator('summary').click(); await c.locator('[data-act=editW]').click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path='we_sheet_light.png')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
