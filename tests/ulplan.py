# Upper/Lower-Plan (v2.40): wird zusätzlich angelegt, alte Pläne und Wochenplan bleiben unverändert,
# deckt alle Übungen der bisherigen Pläne ab (auch selbst ergänzte), nur einmal angelegt
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8800','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8800/'
STATE = "async () => { const st = await import('/js/store.js'); return JSON.parse(JSON.stringify(st.S)); }"
async def fresh(b, errs, seed=None):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    if seed:
        await pg.goto(URL + 'version.json'); await pg.evaluate("s => localStorage.setItem('lift.v1', s)", json.dumps(seed))
    await pg.goto(URL); await pg.wait_for_selector('nav button'); await pg.wait_for_timeout(300)
    return ctx, pg
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await fresh(b, errs); S = await pg.evaluate(STATE)
        names = [x['name'] for x in S['plans']]; print('Neu:', names)
        assert names[:3] == ['Push', 'Pull', 'Beine'] and names[3:] == ['Upper A', 'Lower A', 'Upper B', 'Lower B'], names
        ex = {e['id']: e for e in S['exercises']}
        old = {i for pl in S['plans'][:3] for i in pl['ex']}; new = {i for pl in S['plans'][3:] for i in pl['ex']}
        assert old <= new, 'Upper/Lower fehlt: ' + str([ex[i]['name'] for i in old - new])
        for pl in S['plans'][3:]:
            lower = pl['name'].startswith('Lower')
            assert all((ex[i]['group'] in ('Beine', 'Core')) == lower for i in pl['ex']), pl['name']
        # Bestandsnutzer mit eigenem Plan (Face Pulls, Crunches ergänzt) und Wochenplan
        seed = S; seed['mig'] = [m for m in seed['mig'] if m != 'plan-2026-12-upper-lower']
        seed['plans'] = seed['plans'][:3]
        byname = {e['name']: e['id'] for e in seed['exercises']}
        extra = [n for n in ('Face Pulls', 'Crunches') if n in byname]
        seed['plans'][0]['ex'] += [byname[n] for n in extra]
        seed['week'] = {'0': seed['plans'][0]['id'], '2': seed['plans'][1]['id'], '4': seed['plans'][2]['id']}
        before = json.dumps(seed['plans']); week = json.dumps(seed['week'])
        await ctx.close(); ctx, pg = await fresh(b, errs, seed); S2 = await pg.evaluate(STATE)
        print('Bestand:', [x['name'] for x in S2['plans']], extra)
        assert json.dumps(S2['plans'][:3]) == before, 'alte Pläne verändert'
        assert json.dumps(S2['week']) == week, 'Wochenplan verändert'
        new2 = {i for pl in S2['plans'][3:] for i in pl['ex']}
        assert all(byname[n] in new2 for n in extra), 'eigene Übungen fehlen im Upper/Lower-Plan'
        # Nur einmal: neu laden legt keine weiteren Pläne an
        await pg.reload(); await pg.wait_for_selector('nav button'); S3 = await pg.evaluate(STATE)
        assert len(S3['plans']) == 7, len(S3['plans'])
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(500)
        txt = await pg.inner_text('main'); assert 'Upper A' in txt and 'Lower B' in txt, 'Pläne nicht im Plan-Tab'
        await pg.screenshot(path=os.path.join(OUT, 'ulplan.png'), full_page=True)
        await b.close()
    print('ERR', errs)
asyncio.run(main()); srv.terminate()
