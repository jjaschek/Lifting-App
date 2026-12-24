import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8783','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto('http://localhost:8783/'); await pg.wait_for_timeout(400)
        # Testdaten: 10 Wochen Training (Kraft sinkt zuletzt), Gewicht -1,3 %/Woche im Cut, Essen, Lebensmittel
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1'));
          const day = 864e5, now = Date.now(), dk = t => { const d = new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
          const bench = s.exercises.find(e => e.name==='Bankdrücken').id, sq = s.exercises.find(e => e.name==='Kniebeuge').id;
          s.workouts = [];
          for (let i = 70; i >= 1; i -= 2) { const t = now - i*day; const kg = i > 8 ? 80 + (70-i)*0.2 : 80; 
            s.workouts.push({id:'w'+i, start:t, end:t+3600e3, planId:s.plans[0].id, entries:[{exId:bench, sets:[{kg:kg,reps:8},{kg:kg,reps:8},{kg:kg,reps:7}]},{exId:sq, sets:[{kg:kg+20,reps:6},{kg:kg+20,reps:6}]}]}); }
          s.bw = []; for (let i = 13; i >= 0; i--) s.bw.push({d: dk(now - i*day), kg: i >= 7 ? 82.0 : 80.9});
          s.modeHist = [{from:'2000-01-01', mode:'cut'}];
          s.food.foods['own:skyr'] = {key:'own:skyr', name:'Skyr natur', brand:'', n:{kcal:63,p:11,c:4,f:0.2,sug:4,good:0,bad:0.1,fib:0}, serving:250};
          s.food.foods['own:nuss'] = {key:'own:nuss', name:'Erdnüsse', brand:'', n:{kcal:600,p:25,c:12,f:49,sug:4,good:40,bad:8,fib:8}, serving:30};
          s.food.foods['own:hah'] = {key:'own:hah', name:'Hähnchenbrust', brand:'', n:{kcal:110,p:23,c:0,f:1.5,sug:0,good:1,bad:.4,fib:0}};
          s.food.recent = ['own:skyr','own:nuss','own:hah'];
          s.food.log[dk(now)] = [{id:'e1', meal:'b', key:'own:skyr', name:'Skyr natur', g:250, n:{kcal:157,p:27,c:10,f:.5,sug:10,good:0,bad:.2,fib:0}, portions:1},{id:'e2', meal:'b', key:'own:nuss', name:'Erdnüsse', g:30, n:{kcal:180,p:7.5,c:3.6,f:14.7,sug:1,good:12,bad:2.4,fib:2.4}}];
          s.week = {0: s.plans[0].id, 1: s.plans[1].id, 3: s.plans[2].id};
          localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(800)
        await pg.screenshot(path='f_train.png', full_page=True)
        t = await pg.locator('#main').inner_text()
        print('Hinweise:', [x for x in ['Deload','Gewicht:','Kraft sinkt','Backup fällig','Rückblick'] if x in t])
        # Schritte eintragen per Numpad
        await pg.click('[data-act=stepsPad]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=npClr]') if await pg.locator('[data-act=npClr]').count() else None
        for k in '8432': await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]'); await pg.wait_for_timeout(300)
        print('Schritte gespeichert:', await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('lift.v1')).steps)"))
        await pg.locator('.card.steps').screenshot(path='f_steps.png')
        # Deload starten
        await pg.click('[data-act=hintsMore]'); await pg.click('[data-act=deloadStart]'); await pg.click('[data-act=askYes]') ; await pg.wait_for_timeout(300)
        print('Deload:', await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).deloads"))
        await pg.click('[data-act=chooseStart]'); await pg.locator('[data-act=startPick]').first.click(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).active")
        print('Deload-Training: deload', st.get('deload'), 'Sätze je Übung', [len([x for x in e['sets'] if not x.get('w')]) for e in st['entries']][:3])
        ph = await pg.locator('.cell.ph').first.inner_text(); print('Platzhalter erstes Gewicht', ph)
        await pg.screenshot(path='f_deload.png')
        await pg.click('[data-act=discard]'); await pg.click('[data-act=askYes]'); await pg.wait_for_timeout(300)
        # Ernährung
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(400)
        await pg.locator('.card.rest').screenshot(path='f_rest.png')
        await pg.click('[data-act=restAdd]'); await pg.wait_for_timeout(300)
        print('Einträge nach Vorschlag:', await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('lift.v1')).food.log)[0].map(e=>e.name)"))
        await pg.click('[data-act=tplSave][data-m=b]'); await pg.fill('[data-in=tplName]', 'Skyr-Frühstück'); await pg.click('[data-act=tplSaveOk]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=foodAdd][data-m=s]'); await pg.click('[data-act=foodTab][data-v=tpl]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='f_tpl.png')
        await pg.locator('[data-act=tplUse]').last.click(); await pg.wait_for_timeout(300)
        print('Snacks nach Vorlage:', await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('lift.v1')).food.log)[0].filter(e=>e.meal==='s').map(e=>e.name)"))
        # Statistik Körper
        await pg.click('nav [data-tab=stats]'); await pg.click('[data-act=statSeg][data-v=body]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=measAdd]'); await pg.click('[data-act=measPad][data-k=waist]')
        for k in '84': await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]'); await pg.click('[data-act=measDone]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='f_body.png', full_page=True)
        await pg.click('[data-act=statSeg][data-v=cardio]'); await pg.wait_for_timeout(300); await pg.screenshot(path='f_cardio.png')
        # Rückblick
        await wege.seite(pg, 'stats'); await pg.click('[data-act=reviewOpen]'); await pg.wait_for_timeout(2200); await pg.screenshot(path='f_review.png', full_page=False)
        await pg.locator('#sheet').evaluate("e => e.scrollTop = 700"); await pg.wait_for_timeout(300); await pg.screenshot(path='f_review2.png')
        await pg.keyboard.press('Escape')
        # Plan-Lücken
        await pg.goto('http://localhost:8783/?tab=plan'); await pg.wait_for_timeout(500)
        await wege.seite(pg, 'plan', 'cov')
        g = pg.locator('.gap').first; await g.scroll_into_view_if_needed(); await pg.locator('.card:has(.gap)').screenshot(path='f_gap.png')
        await pg.locator('[data-act=gapAdd]').first.click(); await pg.locator('[data-act=gapPick]').first.click(); await pg.wait_for_timeout(300)
        # Mehr: hell
        await pg.click('nav [data-tab=more]'); await pg.click('[data-act=themeSet][data-v=light]'); await pg.wait_for_timeout(300)
        print('Theme', await pg.evaluate("document.documentElement.dataset.theme"))
        await pg.click('nav [data-tab=train]'); await pg.wait_for_timeout(400); await pg.screenshot(path='f_light.png')
        await pg.click('nav [data-tab=food]'); await pg.wait_for_timeout(400); await pg.screenshot(path='f_light2.png')
        await pg.click('[data-act=stepSetup]') if await pg.locator('[data-act=stepSetup]').count() else None
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
