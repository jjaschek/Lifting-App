import asyncio, json, subprocess, time, sys
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8765','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
old = {"v":1,"exercises":[{"id":"a1","name":"Bankdrücken","group":"Brust"},{"id":"a2","name":"Beinstrecker","group":"Beine"},{"id":"a3","name":"Mein Curl","group":"Eigene"}],
 "workouts":[{"id":"w1","start":int(time.time()*1000)-3*864e5,"end":int(time.time()*1000)-3*864e5+3600e3,"entries":[{"exId":"a2","sets":[{"kg":40,"reps":15},{"kg":40,"reps":15},{"kg":40,"reps":15}]}]}],
 "bw":[],"active":None,"settings":{"rest":90}}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True)
        errs=[]; pg.on('pageerror',lambda e:errs.append('PAGE '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append('CON '+m.text))
        await pg.goto('http://localhost:8765/')
        await pg.evaluate("d=>localStorage.setItem('lift.v1',JSON.stringify(d))", old)
        await pg.reload(); await pg.wait_for_selector('.hero')
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        print('v',st['v'],'visible',sum(1 for e in st['exercises'] if not e.get('hidden')),'plans',[x['name'] for x in st['plans']])
        print('Beinstrecker same id:', any(e['id']=='a2' and not e.get('hidden') for e in st['exercises']), 'custom kept:', any(e['id']=='a3' and not e.get('hidden') for e in st['exercises']))
        # Plan: Montag-Fr zuordnen -> heute Push
        await pg.click('nav [data-tab=plan]'); await pg.screenshot(path='p_plan.png',full_page=True)
        today_btn = pg.locator('.day.today'); await today_btn.click()
        await pg.click('[data-act=dayAssign] >> text=Push'); 
        await pg.click('nav [data-tab=train]'); await pg.screenshot(path='p_train_idle.png')
        await pg.click('[data-act=startPlan]')
        # Beinstrecker nicht in Push; erste Übung Incline: warmups?
        await pg.click('[data-act=editSet][data-ei="0"][data-f=kg] >> nth=2')  # erster Arbeitssatz (nach 2 Aufwärm)
        for k in ['3','0']: await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]')
        await pg.click('[data-act=editSet][data-ei="0"][data-si="2"][data-f=reps]')
        for k in ['1','0']: await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]')
        await pg.click('[data-act=done][data-ei="0"][data-si="2"]')
        await pg.click('[data-act=done][data-ei="0"][data-si="3"]')
        await pg.screenshot(path='p_train_live.png')
        await pg.click('[data-act=finish]'); await pg.click('[data-act=askYes]')
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        print('workouts', len(st['workouts']), st['workouts'][-1]['entries'])
        # Gewicht
        await pg.click('nav [data-tab=more]'); await pg.click('[data-act=bwOpen]')
        for k in ['7','1',',','4']: await pg.click(f'[data-act=npKey][data-k="{k}"]')
        await pg.click('[data-act=npOk]')
        print('bw', (await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).bw")))
        await pg.screenshot(path='p_more.png',full_page=True)
        # Ernährung: eigenes Lebensmittel
        await pg.click('nav [data-tab=food]'); await pg.click('[data-act=foodAdd][data-m=b]')
        await pg.click('[data-act=ownFood]'); await pg.fill('[data-in=ownName]','Skyr Natur')
        for key,val in [('kcal','63'),('p','11'),('c','4'),('f','0,2'),('bad','0,1'),('fib','0')]:
            await pg.click(f'[data-act=ownPad][data-k={key}]')
            for ch in val: await pg.click(f'[data-act=npKey][data-k="{ch}"]')
            await pg.click('[data-act=npOk]')
        await pg.click('[data-act=ownSave]'); await pg.click('[data-act=gramsSet][data-v="250"]')
        await pg.screenshot(path='p_amount.png')
        await pg.click('[data-act=amountSave]')
        await pg.screenshot(path='p_food.png',full_page=True)
        for sgm in ['training','body','food']:
            await pg.click('nav [data-tab=stats]'); await pg.click(f'[data-act=statSeg][data-v={sgm}]'); await pg.screenshot(path=f'p_stats_{sgm}.png',full_page=True)
        # Übungseinstellungen
        await pg.click('nav [data-tab=plan]'); await pg.click('[data-act=exCfgList] >> nth=0'); await pg.screenshot(path='p_cfg.png')
        print('ERR', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
