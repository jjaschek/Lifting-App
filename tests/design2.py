# Grafik-Runde 2: Makro-Ringe, Leuchtpunkt, Diagrammwerte per Antippen, Leer-Illustrationen, Abzeichen, Rückblick
import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8803', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8803/'
SEED = """() => { const s = JSON.parse(localStorage.getItem('lift.v1')); const day = 864e5, now = Date.now();
  const dk = t => { const d = new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
  const ex = s.exercises[0].id; s.workouts = [];
  for (let i = 60; i >= 1; i -= 3) s.workouts.push({id:'w'+i, start: now - i*day, end: now - i*day + 3600e3, planId: s.plans[0].id, entries:[{exId: ex, sets:[{kg: 60 + (60-i)*.3, reps: 8}, {kg: 60, reps: 8}]}]});
  s.bw = []; for (let i = 40; i >= 0; i--) s.bw.push({d: dk(now - i*day), kg: 84 - (40-i)*.05});
  s.food.log[dk(now)] = [{id:'e1', meal:'b', key:'x', name:'Test', g:100, n:{kcal:900, p:80, c:90, f:30, sug:12, good:18, bad:8, fib:6}}];
  s.game = {level: 999, ach: [], xp: 1e9};
  localStorage.setItem('lift.v1', JSON.stringify(s)); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        def ok(label, cond):
            print(label, bool(cond))
            if not cond: errs.append('Prüfung fehlgeschlagen: ' + label)
        # 1) Leer-Zustände: Illustration je Tab
        await pg.goto(URL); await pg.wait_for_timeout(500)
        ill = "sel => getComputedStyle(document.querySelector(sel)).getPropertyValue('--ill-b').includes('data:image/svg')"
        await wege.seite(pg, 'train', 'hist')
        ok('Leer Training mit Illustration:', await pg.evaluate(ill, '#main .empty'))
        await wege.seite(pg, 'stats', 'training'); await pg.wait_for_timeout(300)
        ok('Leer Statistik mit Illustration:', await pg.evaluate(ill, '#main .empty'))
        await pg.click('[data-act=statSeg][data-v=cardio]'); await pg.wait_for_timeout(300)
        ok('Cardio eigene Illustration:', await pg.evaluate("document.querySelector('#main .empty').classList.contains('ill-cardio')"))
        # 2) Daten anlegen
        await pg.evaluate(SEED); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(400)
        ok('Makro-Kacheln mit Balken wie vor v2.30 (4/4):', await pg.locator('.macro').count() == 4 and await pg.locator('.macro .bar').count() == 4)
        print('Fett-Karte:', (await pg.locator('.macro').nth(2).inner_text()).replace('\n', ' '))
        await wege.seite(pg, 'food')
        ok('Leuchtpunkt am Kalorienring:', await pg.locator('.ringwrap .ch-ringdot').count() == 1)
        # 3) Diagrammwerte per Antippen
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=body]'); await pg.wait_for_timeout(500)
        svg = pg.locator('[data-chart=bw] svg.ch-i'); await svg.scroll_into_view_if_needed(); bb = await svg.bounding_box()
        ok('touch-action pan-y (Scrollen frei):', await svg.evaluate("e => getComputedStyle(e).touchAction") == 'pan-y')
        await pg.mouse.move(bb['x'] + bb['width'] * .3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(100)
        t1 = await pg.locator('[data-chart=bw] .ch-tipd').text_content()
        await pg.mouse.move(bb['x'] + bb['width'] * .8, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(100)
        t2 = await pg.locator('[data-chart=bw] .ch-tipd').text_content()
        ok('Plakette folgt dem Zeiger:', bool(t1) and t1 != t2); print('  Wert:', await pg.locator('[data-chart=bw] .ch-tipv').text_content())
        await pg.mouse.move(5, 5); await pg.wait_for_timeout(100)
        ok('Plakette weg beim Verlassen:', await pg.locator('[data-chart=bw] .ch-hover').count() == 0)
        # Touch (Pointer-Ereignisse vom Typ touch): Antippen zeigt, verschwindet nach kurzer Zeit
        await svg.dispatch_event('pointerdown', {'pointerType': 'touch', 'pointerId': 7, 'clientX': bb['x'] + bb['width'] * .5, 'clientY': bb['y'] + 60, 'bubbles': True})
        await pg.wait_for_timeout(50); shown = await pg.locator('[data-chart=bw] .ch-tip').count()
        await svg.dispatch_event('pointerup', {'pointerType': 'touch', 'pointerId': 7, 'bubbles': True}); await pg.wait_for_timeout(2900)
        ok('Touch: angezeigt und danach ausgeblendet:', shown == 1 and await pg.locator('[data-chart=bw] .ch-tip').count() == 0)
        await pg.click('[data-act=statSeg][data-v=training]')
        await pg.wait_for_timeout(400)
        bars = pg.locator('svg.ch-ib').first; await bars.scroll_into_view_if_needed(); bx = await bars.bounding_box()
        await pg.mouse.click(bx['x'] + bx['width'] * .5, bx['y'] + bx['height'] * .8); await pg.wait_for_timeout(100)
        ok('Säule hervorgehoben + Plakette:', await bars.locator('.ch-bar.hi').count() == 1 and await bars.locator('.ch-tip').count() == 1)
        # 4) Abzeichen: Fortschrittsrand bei gesperrten, Glanz bei freigeschalteten
        await pg.click('nav [data-tab=train]'); await pg.click('.gamecard'); await pg.wait_for_timeout(500)
        ok('Gesperrte mit Fortschrittsrand:', await pg.locator('.ach:not(.on) .bprog').count() > 0)
        ok('Freigeschaltete mit Glanz:', await pg.locator('.ach.on .bshine').count() > 0)
        print('Stufen-Balken:', await pg.locator('.tiercount i u').count())
        await pg.click('[data-act=closeSheet]'); await pg.wait_for_timeout(300)
        # 5) Monatsrückblick mit Mini-Diagrammen
        now = await pg.evaluate("[new Date().getFullYear(), new Date().getMonth()]")
        await pg.evaluate(f"import('./js/ui.js').then(u => u.A.reviewOpen({{y: {now[0]}, m: {now[1] - 1 if now[1] else 11}}}))") if now[1] else await pg.evaluate(f"import('./js/ui.js').then(u => u.A.reviewOpen({{y: {now[0] - 1}, m: 11}}))")
        await pg.wait_for_timeout(600)
        ok('Rückblick Mini-Diagramme + Monatsraster:', await pg.locator('#sheet .rvmini').count() > 0 and await pg.locator('#sheet .rvcal').count() == 1)
        # 6) Weniger Bewegung: keine Animationen
        await pg.emulate_media(reduced_motion='reduce'); await pg.reload(); await pg.wait_for_timeout(300)
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(300)
        ok('reduced-motion Ring-Animation aus:', await pg.evaluate("getComputedStyle(document.querySelector('.ch-ringfill')).animationName") == 'none')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
