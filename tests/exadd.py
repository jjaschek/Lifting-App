import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8780','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8780/'); await pg.wait_for_selector('nav button')   # Start lädt asynchron (IndexedDB)
        # Zustand wie bei dir: v2-Daten mit ausgeblendetem Bankdrücken (aus v1) und ohne Migration
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          s.exercises = s.exercises.filter(e => e.name !== 'Crunches'); const b = s.exercises.find(e => e.name === 'Bankdrücken');
          if (b) { b.id = 'oldbench'; b.hidden = true; } else s.exercises.push({id:'oldbench', name:'Bankdrücken', group:'Brust', hidden:true});
          delete s.mig; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(500)
        for i in range(2):
            st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
            bench=[e for e in st['exercises'] if e['name']=='Bankdrücken']; cr=[e for e in st['exercises'] if e['name']=='Crunches']
            print(f'Laden {i+1}: Bankdrücken', [(e['id'], e.get('hidden'), e['cfg']['repMin'], e['cfg']['repMax']) for e in bench], '| Crunches', [(e['group'], e['cfg']['kg']) for e in cr], '| mig', st.get('mig'))
            await pg.reload(); await pg.wait_for_timeout(400)
        await pg.click('nav [data-tab=plan]'); t = await pg.locator('#main').inner_text()
        print('Im Plan sichtbar:', 'Bankdrücken' in t, 'Crunches' in t, '| Animationen:', await pg.locator('[data-act=exCfgList] svg[data-anim=benchpress], [data-act=exCfgList] svg[data-anim=crunches]').count())
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
