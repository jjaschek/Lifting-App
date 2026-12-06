# Neue Übung „Reverse Cable Flys (einarmig)“: vorhanden bei Neu- und Bestandsnutzern, links/rechts getrennt,
# eigene Animation, Muskelzuordnung hintere Schulter
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable,'-m','http.server','8798','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8798/'; NAME = 'Reverse Cable Flys (einarmig)'
CHECK = """async n => { const st = await import('/js/store.js'), an = await import('/js/anim.js'), mu = await import('/js/muscles.js');
  const e = st.S.exercises.find(x => x.name === n); if (!e) return null;
  return { uni: e.uni === true, hidden: !!e.hidden, anim: an.animFor(e), mus: mu.musclesFor(e), sideUni: !!st.S.exercises.find(x => x.name === 'Kabelrudern · einarmig' && x.uni === false) }; }"""
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1: Neuer Nutzer
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('nav button'); r = await pg.evaluate(CHECK, NAME)
        print('Neu:', r)
        assert r and r['uni'] and not r['hidden'] and r['anim'] == 'revflycable' and 'reardelt' in r['mus'], r
        # 2: Bestandsnutzer: alle früheren Migrationen erledigt, eine einseitige Übung bewusst auf beidseitig gestellt
        await ctx.close(); ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(500)
        old = await pg.evaluate("async () => { const st = await import('/js/store.js'); return JSON.parse(JSON.stringify(st.S)); }")
        old['exercises'] = [e for e in old['exercises'] if e['name'] != NAME]
        for e in old['exercises']:
            if e['name'] == 'Kabelrudern · einarmig': e['uni'] = False
        old['mig'] = [m for m in old['mig'] if m != 'ex-2026-12-revcablefly']
        await ctx.close(); ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL + 'version.json'); await pg.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(old))
        await pg.goto(URL); await pg.wait_for_selector('nav button'); r = await pg.evaluate(CHECK, NAME)
        print('Bestand:', r)
        assert r and r['uni'] and r['anim'] == 'revflycable', r
        assert r['sideUni'], 'abgeschaltetes Links/Rechts einer anderen Übung wurde überschrieben'
        await b.close()
    print('ERR', errs)
asyncio.run(main()); srv.terminate()
