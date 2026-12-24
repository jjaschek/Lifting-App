import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8781','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8781/'); await pg.wait_for_selector('nav button')   # Start lädt asynchron (IndexedDB)
        # bestehender Nutzer: Stand v2.17 (nur crunch-bench-Migration), eine alte ausgeblendete "Kniebeuge" mit Verlauf
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          const lib = new Set(['Kniebeuge','Plank','Klimmzüge','Hip Thrust']);
          s.exercises = s.exercises.filter(e => !lib.has(e.name) || e.name==='Kniebeuge');
          s.exercises = s.exercises.filter(e => e.name!=='Kniebeuge'); s.exercises.push({id:'oldsq', name:'Kniebeuge', group:'Beine', hidden:true, cfg:{kg:100}});
          s.workouts.push({id:'w1', date:'2026-11-01', entries:[{exId:'oldsq', sets:[{kg:'100',reps:'5',done:true}]}]});
          s.mig = ['ex-2026-12-crunch-bench']; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(500)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        vis=[e for e in st['exercises'] if not e.get('hidden')]
        sq=[e for e in st['exercises'] if e['name']=='Kniebeuge']
        print('sichtbare Übungen', len(vis), '| Kniebeuge', [(e['id'], e.get('hidden'), e['cfg']['kg']) for e in sq], '| mig', st['mig'])
        print('Plank/Klimmzüge kg', [(e['name'], e['cfg']['kg'], e['cfg']['repMin']) for e in st['exercises'] if e['name'] in ('Plank','Klimmzüge','Dips')])
        names=[e['name'].lower() for e in st['exercises']]; print('Duplikate', len(names)-len(set(names)))
        await pg.reload(); await pg.wait_for_timeout(300)
        st2 = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))"); print('stabil beim 2. Laden', len(st2['exercises'])==len(st['exercises']))
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(300)
        total = await pg.locator('[data-act=exCfgList]').count(); anim = await pg.locator('[data-act=exCfgList] svg[data-anim]').count()
        print('Plan-Liste', total, 'davon animiert', anim)
        await pg.fill('[data-in=planExQ]', 'curl'); await pg.wait_for_timeout(200)
        print('Suche "curl":', await pg.locator('[data-act=exCfgList]').count(), '| Fokus bleibt', await pg.evaluate("document.activeElement.dataset.in"))
        await pg.fill('[data-in=planExQ]', 'xyz'); print('leer:', await pg.locator('#planExList').inner_text())
        await pg.fill('[data-in=planExQ]', 'kniebeuge'); await pg.locator('[data-act=exCfgList]').first.click(); await pg.wait_for_timeout(400)
        await pg.screenshot(path='lib_cfg.png')
        await pg.goto('http://localhost:8781/'); await pg.wait_for_selector('nav button')
        # neuer Nutzer: localStorage und IndexedDB-Speicher (lift-db) leeren
        await pg.evaluate("() => new Promise(r => { localStorage.clear(); const q = indexedDB.deleteDatabase('lift-db'); q.onsuccess = q.onerror = q.onblocked = () => r(); })"); await pg.reload(); await pg.wait_for_timeout(400)
        st3 = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))"); print('Neuer Nutzer: Übungen', len([e for e in st3['exercises'] if not e.get('hidden')]), 'Pläne', len(st3['plans']))
        await pg.click('nav [data-tab=plan]'); await pg.wait_for_timeout(300); await pg.screenshot(path='lib_plan.png', full_page=False)
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
