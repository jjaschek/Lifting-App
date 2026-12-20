# Übungssuche (v2.46): englische Begriffe und Schreibweisen finden deutsche Namen, z. B. „t-bar row“ → T-Bar-Rudern
import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8805', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
CASES = [('t-bar row', 'T-Bar-Rudern'), ('T Bar Row', 'T-Bar-Rudern'), ('tbar', 'T-Bar-Rudern'), ('bench press', 'Bankdrücken'), ('deadlift', 'Kreuzheben'),
         ('lat pulldown', 'Latzug'), ('reverse cable fly', 'Reverse Cable Flys (einarmig)'), ('leg press', 'Beinpresse'), ('chest press', 'Brustpresse'),
         ('pull up', 'Klimmzüge'), ('pullups', 'Klimmzüge'), ('romanian deadlift', 'Rumänisches Kreuzheben'), ('incline dumbbell press', 'Incline Chest Press (Kurzhantel)'),
         ('leg curl', 'Beinbeuger'), ('cable bayesian', 'Bayesian Cable Curls'), ('brustpresse maschine', 'Brustpresse'), ('single leg', 'Beinpresse')]
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8805/'); await pg.wait_for_selector('nav button')
        for q, want in CASES:
            hits = await pg.evaluate("async q => { const st = await import('/js/store.js'); return st.S.exercises.filter(e => !e.hidden && st.exMatches(e.name, q)).map(e => e.name); }", q)
            print(q, '→', hits[:6]); assert any(h.startswith(want) for h in hits), (q, hits)
        assert await pg.evaluate("async () => (await import('/js/store.js')).exMatches('Kniebeuge', 'bankdrücken')") is False
        # im Plan-Editor
        await pg.click('nav [data-tab=plan]'); await pg.click('[data-act=planEdit]') if await pg.locator('[data-act=planEdit]').count() else None
        await b.close()
    print('ERR', errs); assert not errs, errs
try: asyncio.run(main())
finally: srv.terminate()
