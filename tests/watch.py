# Apple Watch: Vorlagen für die Uhr, Übernahme von Trainings/Cardio/Wasser/Supplementen – alles nur einmal, nichts geht verloren
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable,'-m','http.server','8850','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)[:400]); ok = ok and bool(c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8850/')
        D = lambda: pg.evaluate("async()=>(await import('/js/watch.js')).watchData()")
        AP = lambda r: pg.evaluate("async r=>(await import('/js/watch.js')).applyWatch(r)", r)
        S = lambda js: pg.evaluate("async()=>{const m=await import('/js/store.js'),S=m.S,u=await import('/js/util.js'),e=await import('/js/energy.js');return (" + js + ")}")
        d = await D(); P = d['plans'][0]; now = await pg.evaluate('Date.now()')
        check(len(d['plans']) == await S('S.plans.length') and P['queue'] and all({'ei','si','ex','name','label','kg','reps','rest','step'} <= set(q) for q in P['queue']) and await S('S.active') is None, 'Vorlagen für alle Pläne, ohne ein Training zu starten')
        check(len(d['week']) <= 7 and d['today']['kcalGoal'] > 0 and len(d['today']['supps']) == 5, 'Tagesstand und Wochenplan')
        check(len(__import__('zlib').compress(__import__('json').dumps(d).encode())) < 60000, f"Datenmenge {len(__import__('zlib').compress(__import__('json').dumps(d).encode()))} Byte gepackt")
        q = P['queue']; w1 = [x for x in q if not x['w']]
        op = lambda wid, x, seq, kg, reps, **k: {'seq': seq, 'wid': wid, 'ei': x['ei'], 'si': x['si'], 'ex': x['ex'], 'kg': kg, 'reps': reps, 'done': True, 'at': now - 60000, **k}
        ses = lambda wid, ops, fin=None, **k: {'wid': wid, 'foreign': True, 'planId': P['id'], 'start': now - 3000000, 'entries': P['entries'], 'ops': ops, 'finish': fin, **k}
        # 1) Komplett auf der Uhr trainiert
        F = {'at': now - 1000, 'kcal': 312.4, 'hr': 121.7, 'hrMax': 158, 'saved': True}
        r = await AP({'sessions': [ses('wA', [op('wA', w1[0], 1, 60, 10, rir=2), op('wA', w1[1], 2, 62.5, 9)], F)]}); w = await S("S.workouts.find(w=>w.id==='wA')")
        check(r['wids'] == ['wA'] and r['health'] == ['wA'] and w['kcal'] == 312 and w['hr'] == 122 and w['planId'] == P['id'] and w['end'] == now - 1000, 'Training der Uhr gespeichert, mit Puls und gemessenen Kalorien')
        sets = [s for e in w['entries'] for s in e['sets']]; check(len(sets) == 2 and sets[0]['kg'] == 60 and sets[0]['rir'] == 2 and sets[1]['kg'] == 62.5, f'Nur erledigte Sätze, RIR übernommen {sets}')
        check(await S("e.workoutKcal(S.workouts.find(w=>w.id==='wA'))") == 312, 'Gemessene Kalorien gehen vor Schätzung')
        r = await AP({'sessions': [ses('wA', [], F)]}); check(r['wids'] == ['wA'] and await S("S.workouts.filter(w=>w.id==='wA').length") == 1, 'Zweimal übertragen zählt einmal')
        t = await pg.locator('#main details.card').first.inner_text(); check('Ø 122 Puls' in t and '312 kcal' in t and '≈ 312' not in t, f'Verlauf zeigt den Puls {t}')
        # 2) Auf der Uhr gestartet, noch nicht fertig → läuft auf dem iPhone weiter
        r = await AP({'sessions': [ses('wB', [op('wB', q[0], 1, 40, 8)])]}); check(r['wids'] == [] and await S("S.active?.id") == 'wB' and await S("S.active.entries.flatMap(e=>e.sets).filter(s=>s.done).length") == 1 and await pg.locator('.livebar').count() == 1, 'Laufendes Training der Uhr erscheint in Lift')
        # 3) Zweites Training der Uhr wartet bzw. wird fertig daneben gespeichert
        r = await AP({'sessions': [ses('wC', [op('wC', w1[0], 1, 50, 5)])]}); check(r['wids'] == [] and await S("S.active.id") == 'wB', 'Laufendes Training wird nicht verdrängt')
        r = await AP({'sessions': [ses('wC', [op('wC', w1[0], 1, 50, 5)], {'at': now})]}); check(r['wids'] == ['wC'] and await S("S.active.id") == 'wB' and await S("!!S.workouts.find(w=>w.id==='wC')"), 'Fertiges wird daneben gespeichert')
        # 4) Beenden von der Uhr aus (Training läuft in Lift)
        own = {'wid': 'wB', 'foreign': False, 'start': now - 3000000, 'ops': [op('wB', w1[0], 2, 70, 6)], 'finish': {'at': now, 'kcal': 100, 'hr': 110}}
        r = await AP({'sessions': [own]}); check(await S("S.active") is None and r['wids'] == ['wB'] and r['health'] == [] and await S("S.workouts.find(w=>w.id==='wB').hr") == 110 and await pg.locator('#rest').is_hidden(), 'Von der Uhr beendet')
        # 4b) Sätze und Übungen auf der Uhr hinzufügen und entfernen
        cat = d['catalog']; ids = [x['ex'] for x in P['exs']]; x0 = P['exs'][0]; n0 = x0['n']; free = next(c for c in cat if c['id'] not in ids); i0 = [x for x in q if x['ei'] == 0]
        ms = await pg.evaluate("async()=>{const m=await import('/js/watch.js');const t=performance.now();m.watchData();return performance.now()-t}")
        check(len(cat) == await S('S.exercises.filter(e=>!e.hidden).length') and all(c['sets'] and c['rest'] > 0 and c['step'] > 0 for c in cat) and ms < 400, f'Übungsauswahl für die Uhr: {len(cat)} Übungen in {ms:.0f} ms')
        check(len(ids) == len({x["ei"] for x in q}) and x0['n'] == len(i0) and x0['t'] == len([x for x in i0 if not x['w']]) and x0['d'] == 0 and {'kg', 'reps', 'rest', 'step', 'name'} <= set(x0['tpl']), 'Übungen mit Satzzahl und Vorlage')
        ed = lambda wid, seq, kind, ei, ex, si=0: {'seq': seq, 'wid': wid, 'ei': ei, 'si': si, 'ex': ex, 'kg': 0, 'reps': 0, 'done': False, 'at': now, 'edit': kind}
        new = len(ids); fs = len(free['sets'])
        ops = [ed('wS', 1, 'addSet', 0, ids[0]), op('wS', {'ei': 0, 'si': n0, 'ex': ids[0]}, 2, 77.5, 7), ed('wS', 3, 'delSet', 0, ids[0], 0), ed('wS', 4, 'addEx', new, free['id']),
               op('wS', {'ei': new, 'si': fs - 1, 'ex': free['id']}, 5, 20, 12), ed('wS', 6, 'delEx', 1, ids[1]), op('wS', {'ei': new - 1, 'si': 0, 'ex': free['id']}, 7, 10, 10) if fs > 1 else ed('wS', 7, 'addSet', new - 1, free['id'])]
        chk = f"(()=>{{const e=S.active.entries;return {{ids:e.map(x=>x.exId),n:e[0].sets.length,d:e[0].sets.filter(s=>s.done).map(s=>+s.kg.replace(',','.')),nd:e.at(-1).sets.filter(s=>s.done).length,cur:S.active.cur}}}})()"
        r = await AP({'sessions': [ses('wS', ops)]}); t = await S(chk); want = [ids[0]] + ids[2:] + [free['id']]
        check(t['ids'] == want and t['n'] == n0 and t['d'] == [77.5] and t['nd'] >= 1, f'Änderungen der Uhr in der richtigen Reihenfolge übernommen {t}')
        r = await AP({'sessions': [ses('wS', ops)]}); check(await S(chk) == t, 'Erneut übertragen ändert nichts')
        bad = [ed('wS', 20, 'delSet', 0, ids[0], 99), ed('wS', 21, 'addEx', 0, 'gibtsnicht'), ed('wS', 22, 'addEx', 9, free['id']), ed('wS', 23, 'delEx', 0, 'gibtsnicht'), ed('wS', 24, 'quatsch', 0, ids[0]), ed('wS', 25, 'delSet', 0, ids[0], await S("S.active.entries[0].sets.findIndex(s=>s.done)"))]
        await AP({'sessions': [{'wid': 'wS', 'foreign': False, 'start': now, 'ops': bad}]}); t2 = await S(chk); check(t2['ids'] == t['ids'] and t2['n'] == t['n'] and t2['d'] == t['d'], 'Unpassendes und erledigte Sätze bleiben unberührt')
        await AP({'sessions': [{'wid': 'wS', 'foreign': False, 'start': now, 'ops': [], 'finish': {'at': now, 'discard': True}}]})
        r = await AP({'sessions': [ses('wT', ops, {'at': now})]}); w = await S("S.workouts.find(w=>w.id==='wT')"); check([e['exId'] for e in w['entries']] == [ids[0], free['id']] and w['entries'][0]['sets'][0]['kg'] == 77.5, 'Auch bei komplett auf der Uhr beendetem Training')
        # 4c) Essen: nur selbst angelegte Lebensmittel, jede Eingabe zählt einmal
        await S("""(()=>{const F=S.food,f=(key,name,n,o)=>F.foods[key]={key,name,brand:'',n:{kcal:n[0],p:n[1],c:n[2],f:n[3]},...o};
          f('own:a','Mein Skyr',[63,11,4,.2],{own:true,serving:150});f('off:1','Eigener Riegel',[400,30,40,12],{own:true,code:'1'});f('own:x','Ohne kcal',[null,1,1,1],{own:true});f('off:2','Fremdes Produkt',[100,1,1,1],{code:'2'});f('bls:3','Apfel',[52,0,12,0],{});
          F.recent=['off:2','own:a'];F.log={};return 1})()"""); d = await D(); day = d['today']['day']; fs = {f['key']: f for f in d['foods']}
        check(set(fs) == {'own:a', 'off:1'} and fs['own:a']['serving'] == 150 and fs['own:a']['last'] == 1 and 'last' not in fs['off:1'] and all(f['group'] for f in d['foods']), f'Nur eigene Lebensmittel mit Kalorien {d["foods"]}')
        fd = lambda i, sid, g, **k: {'id': i, 'kind': 'food', 'day': day, 'sid': sid, 'g': g, 'meal': 'l', 'name': 'Von der Uhr', 'kcal': 99, 'p': 9, **k}
        its = [fd('f-1', 'own:a', 300, portions=2), fd('f-2', 'off:1', 45), fd('f-3', 'weg', 100), fd('f-4', 'own:a', 150), {'id': 'f-5', 'kind': 'foodDel', 'day': day, 'sid': 'f-4'}, fd('f-6', 'own:a', -5), fd('f-7', 'own:a', 99999), {**fd('f-8', 'own:a', 100), 'day': '../x'}, {'id': 'f-9', 'kind': 'foodDel', 'day': '2020-01-01', 'sid': 'q'}]
        r = await AP({'items': its}); L = await S("S.food.log[u.dk()]"); await AP({'items': its}); L2 = await S("S.food.log"); t = (await D())['today']
        check([e['id'] for e in L] == ['f-1', 'f-2', 'f-3'] and len(r['items']) == 9 and L2 == {day: L}, 'Essen eingetragen, zurückgenommen, Unsinn verworfen, nichts doppelt')
        check(fs['own:a']['c'] == 4 and fs['own:a']['f'] == .2 and 'fib' not in fs['own:a'] and t['c'] >= 30 and t['f'] >= 6 and all(t[k] > 0 for k in ('cGoal', 'fGoal', 'fibGoal')) and 'fib' in t, 'Kohlenhydrate, Fett und Ballaststoffe für die Uhr')
        check(abs(L[0]['n']['kcal'] - 189) < .01 and L[0]['portions'] == 2 and L[0]['meal'] == 'l' and L[0]['name'] == 'Mein Skyr' and abs(L[1]['n']['p'] - 13.5) < .01, 'Nährwerte aus dem Lebensmittel berechnet')
        check(L[2]['quick'] and L[2]['n']['kcal'] == 99 and L[2]['name'] == 'Von der Uhr', 'Gelöschtes Lebensmittel bleibt als Schnelleintrag'); check(t['kcal'] >= 468 and await S('S.food.recent[0]') == 'own:a', 'Tagesstand und „Zuletzt“ stimmen')
        # Gerichte nach Portionen, gleiche Werte wie beim Eintragen auf dem iPhone
        await S("(S.dishes=[{id:'d1',name:'Chili',portions:4,items:[{key:'own:a',name:'Skyr',brand:'',g:400,n:{kcal:252,p:44,c:16,f:.8}},{key:'x',name:'Bohnen',brand:'',g:600,n:{kcal:600,p:40,c:80,f:4}}]},{id:'d2',name:'Leer',portions:1,items:[]}],1)")
        ds = [f for f in (await D())['foods'] if f.get('dish')]; check(len(ds) == 1 and ds[0]['key'] == 'd1' and abs(ds[0]['kcal'] - 213) < .01 and abs(ds[0]['p'] - 21) < .01, f'Gerichte mit Werten je Portion {ds}')
        di = lambda i, sid, por: {'id': i, 'kind': 'dish', 'day': day, 'sid': sid, 'portions': por, 'meal': 'd', 'name': 'Altes Gericht', 'kcal': 500, 'p': 30, 'c': 50, 'f': 12, 'fib': 9}
        dd = [di('g-1', 'd1', 1.5), di('g-2', 'weg', 1), di('g-3', 'd1', 0), di('g-4', 'd1', 2), {'id': 'g-5', 'kind': 'foodDel', 'day': day, 'sid': 'g-4'}]; await AP({'items': dd}); await AP({'items': dd}); L = [e for e in await S("S.food.log[u.dk()]") if e['id'][0] == 'g']
        check([e['id'] for e in L] == ['g-1', 'g-2'] and L[0]['dish'] == 'd1' and L[0]['portions'] == 1.5 and abs(L[0]['n']['kcal'] - 319.5) < .01 and L[0]['g'] == 375 and L[1]['quick'] and L[1]['n']['kcal'] == 500 and L[1]['n']['fib'] == 9 and ds[0]['c'] == 24, 'Gericht eingetragen, zurückgenommen, gelöschtes bleibt als Schnelleintrag')
        # Vorlagen: jedes Lebensmittel einzeln, Zurücknehmen entfernt alle
        await S("(S.templates=[{id:'t1',name:'Frühstück',items:[{key:'own:a',name:'Skyr',brand:'',g:150,n:{kcal:94.5,p:16.5,c:6,f:.3}},{quick:true,name:'Kaffee',g:100,n:{kcal:20,p:1,c:2,f:1}},{dish:'d1',name:'Chili',g:250,portions:1.5,n:{kcal:319.5,p:31,c:36,f:2,fib:8}}]},{id:'t2',name:'Leer',items:[]}],1)")
        ts = [f for f in (await D())['foods'] if f.get('tpl')]; check(len(ts) == 1 and abs(ts[0]['kcal'] - 434) < .01 and abs(ts[0]['p'] - 48.5) < .01 and ts[0]['fib'] == 8 and ts[0]['parts'] == ['Skyr, 150 g', 'Kaffee', 'Chili, 1,5 Port.'], f'Vorlagen mit Summe und Inhalt {ts}')
        ti = lambda i, sid: {'id': i, 'kind': 'tpl', 'day': day, 'sid': sid, 'meal': 'b', 'name': 'Alte Vorlage', 'kcal': 300, 'p': 20, 'c': 30, 'f': 5, 'fib': 2}
        tt = [ti('v1', 't1'), ti('v2', 'weg'), ti('v3', 't1'), {'id': 'v4', 'kind': 'foodDel', 'day': day, 'sid': 'v3'}, {'id': 'v5', 'kind': 'foodDel', 'day': day}]; n0 = len(await S("S.food.log[u.dk()]")); await AP({'items': tt}); await AP({'items': tt}); al = await S("S.food.log[u.dk()]"); L = [e for e in al if str(e['id'])[0] == 'v']
        check([e['id'] for e in L] == ['v1~0', 'v1~1', 'v1~2', 'v2'] and len(al) == n0 + 4 and all(e['meal'] == 'b' for e in L) and L[2]['dish'] == 'd1' and L[0]['n']['kcal'] == 94.5 and L[3]['quick'] and L[3]['n']['kcal'] == 300, 'Vorlage eingetragen, zurückgenommen, gelöschte bleibt als Schnelleintrag')
        await S("(S.food.log[u.dk()].find(e=>e.id==='v1~0').n.kcal=1,1)"); check(await S("S.templates[0].items[0].n.kcal") == 94.5, 'Bearbeiten im Tagebuch ändert die Vorlage nicht')
        await pg.evaluate("async()=>{const u=await import('/js/ui.js');u.render()}"); await pg.click('nav [data-tab=food]'); m = await pg.inner_text('#main'); check('Mein Skyr' in m and 'Chili' in m, 'Steht im Tagebuch')
        # 5) Verwerfen, leeres Training, kaputte Daten
        n = await S('S.workouts.length'); r = await AP({'sessions': [ses('wD', [op('wD', w1[0], 1, 70, 6)], {'at': now, 'discard': True}), ses('wE', [], {'at': now}), ses('wF', [], None, entries='kaputt'), ses('wG', [], None, entries='{"entries":[{"exId":"gibtsnicht","sets":[]}]}')]})
        check(sorted(r['wids']) == ['wD', 'wE', 'wF', 'wG'] and await S('S.workouts.length') == n and await S('S.active') is None, 'Verworfenes, Leeres und Kaputtes hinterlässt nichts')
        # 6) Cardio, Wasser, Supplemente – je einmal
        day = d['today']['day']; items = [{'id': 'c-1', 'kind': 'cardio', 'type': 'run', 'start': now - 1800000, 'min': 29.6, 'kcal': 310, 'km': 5.012, 'hr': 150, 'saved': True}, {'id': 'c-2', 'kind': 'cardio', 'type': 'bike', 'start': now - 1800000, 'min': 20}, {'id': 'c-3', 'kind': 'cardio', 'type': 'treadmill', 'start': now - 1800000, 'min': 30, 'km': 3, 'kcal': 0},
                 {'id': 'i-1', 'kind': 'water', 'day': day, 'ml': 250}, {'id': 'i-2', 'kind': 'supp', 'day': day, 'sid': 'zinc', 'on': True}, {'id': 'i-3', 'kind': 'stats', 'wid': 'wC', 'hr': 99, 'kcal': 200}, {'id': 'i-4', 'kind': 'water', 'day': '../x', 'ml': 9}]
        r = await AP({'items': items}); r2 = await AP({'items': items}); c = await S("S.cardio.filter(c=>c.id.startsWith('c-'))")
        check(len(r['items']) == 7 and r2['items'] == r['items'] and r2['n'] == 0 and len(c) == 3 and await S(f"S.food.water['{day}']") == 250, 'Einträge zählen nur einmal')
        check(c[0]['km'] == 5.01 and c[0]['kmh'] == 10.2 and c[0]['kcal'] == 310 and c[1]['kcal'] > 0 and c[2]['kmh'] == 6 and c[2]['kcal'] > 0 and r['health'] == ['c-1'], f'Cardio mit Strecke; ohne Messung geschätzt {c}')
        check(await S(f"S.food.supp['{day}'].zinc") is True and await S("S.workouts.find(w=>w.id==='wC').hr") == 99, 'Supplement abgehakt, Messwerte nachgetragen')
        await pg.wait_for_timeout(500); await pg.reload(); check(await S("S.watchSeen.length") == 26 and await S("S.cardio.length") == 3, 'Übersteht den Neustart')
        for t in ('train', 'stats'): await pg.click(f'nav [data-tab={t}]')
        await pg.click('nav [data-tab=train]'); await pg.click('[data-act=cardioEdit][data-id=c-1]'); await pg.click('[data-act=cdSave]'); check(await S("S.cardio.find(c=>c.id==='c-1').kcal") == 310 and await S("S.cardio.find(c=>c.id==='c-1').hr") == 150, 'Bearbeiten behält die Messwerte')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
