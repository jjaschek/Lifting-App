# Anatomie aller Animationen: Knie beugen nur nach hinten, Beine behalten ihre Länge; neue Übungen (v2.52) vollständig, Migration ohne Datenverlust
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable,'-m','http.server','8844','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + msg); ok = ok and bool(c)
JOINTS = """async()=>{const m=await import('/js/anim.js'),bad=[];
const ang=(A,B)=>Math.atan2(B[0]-A[0],B[1]-A[1])*180/Math.PI,n=x=>((x+540)%360+360)%360-180;
for(const k of Object.keys(m.ANIM)){const e=new Set();for(let i=0;i<=40;i++){const p=i/40;if(/NaN|undefined|Infinity/.test(m.frame(k,p,true)))e.add('ungültig');
if(m.ANIM[k].view!=='side')continue;const J=m.poseOf(k,p);for(const[K,A]of[[J.K,J.A],[J.K2,J.A2]]){const f=n(ang(J.H,K)-ang(K,A));if(f<-3)e.add('Knie überstreckt '+f.toFixed(0));if(f>160)e.add('Knie zu stark gebeugt '+f.toFixed(0));if(Math.abs(Math.hypot(K[0]-A[0],K[1]-A[1])-36)>2.5)e.add('Bein gedehnt')}}
if(e.size)bad.push(k+': '+[...e].join(', '))}return bad}"""
LIB = """async()=>{const {S}=await import('/js/store.js'),a=await import('/js/anim.js'),m=await import('/js/muscles.js');
const ex=S.exercises.filter(e=>!e.hidden),names=ex.map(e=>e.name);
return {n:ex.length,dup:names.filter((x,i)=>names.indexOf(x)!==i),noAnim:ex.filter(e=>!a.animFor(e)).map(e=>e.name),noMus:ex.filter(e=>!Object.keys(m.musclesFor(e)).length).map(e=>e.name),
cue:Object.keys(a.ANIM).filter(k=>!a.ANIM[k].cardio&&!(a.ANIM[k].cue?.length===3&&a.ANIM[k].muscles)),uni:ex.filter(e=>['Außenrotation (Kabel)','Beinbeuger stehend'].includes(e.name)).map(e=>e.uni)}}"""
MAP = {'Kabel-Kickbacks (Gesäß)': 'cablekick', 'Trizeps-Kickbacks': 'kickback', 'Reverse Hyperextensions': 'revhyper', 'Hyperextensions': 'hyperext', 'Beinheben hängend': 'legraise', 'Beinheben liegend': 'lyingleg',
       'Rumänisches Kreuzheben': 'rdl', 'Schrägbank-Curls (Kurzhantel)': 'inclinecurl', 'Sumo-Kreuzheben': 'sumodl', 'Kreuzheben': 'deadlift', 'Bank-Dips': 'benchdip', 'Dips': 'dips', 'Arnold Press': 'arnold', 'Crunches': 'crunches'}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8844/'); await pg.wait_for_selector('nav [data-tab]')
        bad = await pg.evaluate(JOINTS); check(bad == [], f'Kniegelenke aller Animationen anatomisch richtig {bad}')
        r = await pg.evaluate(LIB)
        check(r['n'] >= 150 and not r['dup'], f"{r['n']} Übungen, keine doppelt {r['dup']}")
        check(not r['noAnim'] and not r['noMus'] and not r['cue'], f"Jede Übung hat Animation, Muskeln und Hinweise {r['noAnim']} {r['noMus']} {r['cue']}")
        got = await pg.evaluate("async n=>{const a=await import('/js/anim.js');return Object.fromEntries(n.map(x=>[x,a.animFor({name:x})]))}", list(MAP))
        check(got == MAP, f'Ähnliche Namen bekommen die richtige Animation { {k: v for k, v in got.items() if v != MAP[k]} }')
        check(r['uni'] == [True, True], 'Einseitige neue Übungen werden links/rechts getrennt geführt')
        # Daten von vor v2.52: eigene gleichnamige Übung bleibt unangetastet, fehlende kommen dazu
        await pg.evaluate("""async()=>{const m=await import('/js/store.js'),d=JSON.parse(JSON.stringify(m.S));d.mig=d.mig.filter(x=>x!=='ex-2026-12-more');
          d.exercises=d.exercises.filter(e=>!['Nordic Curls','Hollow Hold','Thruster'].includes(e.name));d.exercises.push({id:'eigene1',name:'Thruster',group:'Schultern',cfg:{warm:1,sets:5,repMin:4,repMax:6,kg:42.5,step:1,rest:200},note:'meins'});
          d.workouts.push({id:'w1',start:1765000000000,end:1765003600000,entries:[{exId:'eigene1',sets:[{kg:42.5,reps:5,done:true}]}]});await m.replaceAll(d)}""")
        t = await pg.evaluate("""async()=>{const {S}=await import('/js/store.js');const f=n=>S.exercises.filter(e=>e.name===n);return {t:f('Thruster'),n:f('Nordic Curls').length,h:f('Hollow Hold').length,w:S.workouts.length,mig:S.mig.includes('ex-2026-12-more')}}""")
        x = t['t'][0]; check(len(t['t']) == 1 and x['id'] == 'eigene1' and x['cfg']['kg'] == 42.5 and x['cfg']['repMin'] == 4 and x['group'] == 'Schultern' and x['note'] == 'meins', 'Eigene Übung mit gleichem Namen bleibt unverändert')
        check(t['n'] == 1 and t['h'] == 1 and t['w'] == 1 and t['mig'], 'Fehlende Übungen kommen bei bestehenden Daten dazu, Verlauf bleibt')
        # v2.63: Unterarme – neue Übungen, eigene Gruppe, selbst Umsortiertes bleibt
        fa = {'Handgelenkcurls': 'wristcurl', 'Reverse Handgelenkcurls': 'revwrist', 'Handgelenkcurls (Kabel)': 'cablewrist', 'Handgelenkcurls hinter dem Rücken (Langhantel)': 'behindwrist', 'Fingercurls (Langhantel)': 'fingercurl', 'Reverse Curls (Kabel)': 'cablerevcurl', 'Zottman-Curls (Kurzhantel)': 'zottman', 'Unterarmrotation (Kurzhantel)': 'wristrot', 'Handgelenk seitlich heben (Kurzhantel)': 'radial', 'Wrist Roller': 'wristroller', 'Handtrainer (Hand Gripper)': 'gripper', 'Scheiben halten (Plate Pinch)': 'pinch', 'Unterarmstütz': 'plank'}
        got = await pg.evaluate("async n=>{const a=await import('/js/anim.js');return Object.fromEntries(n.map(x=>[x,a.animFor({name:x})]))}", list(fa)); check(got == fa, f'Unterarme: richtige Animation { {k: v for k, v in got.items() if v != fa[k]} }')
        g = await pg.evaluate("""async()=>{const m=await import('/js/store.js'),mu=await import('/js/muscles.js'),d=JSON.parse(JSON.stringify(m.S));d.mig=d.mig.filter(x=>!x.endsWith('-forearm'));
          d.exercises=d.exercises.filter(e=>!['Wrist Roller','Zottman-Curls (Kurzhantel)'].includes(e.name));const f=n=>d.exercises.find(e=>e.name===n);f('Handgelenkcurls').group='Sonstige';f('Reverse Curls').group='Bizeps';f('Farmers Walk').group='Beine';f('Handgelenkcurls').cfg.kg=17.5;
          await m.replaceAll(d);const l=m.S.exercises.filter(e=>e.group==='Unterarme');return {n:l.map(e=>e.name),far:m.S.exercises.find(e=>e.name==='Farmers Walk').group,kg:m.S.exercises.find(e=>e.name==='Handgelenkcurls').cfg.kg,dup:l.length-new Set(l.map(e=>e.name)).size,mus:l.filter(e=>mu.musclesFor(e).forearm!==1).map(e=>e.name),uni:m.S.exercises.filter(e=>e.uni&&/rotation \\(Kurz|seitlich heben|Handtrainer/.test(e.name)).length}}""")
        check(len(g['n']) == 14 and g['dup'] == 0 and g['mus'] == [] and 'Reverse Curls' in g['n'] and 'Wrist Roller' in g['n'], f'Gruppe Unterarme vollständig, Hauptmuskel stimmt {g}')
        check(g['far'] == 'Beine' and g['kg'] == 17.5 and g['uni'] == 3, 'Eigene Gruppe und Gewichte bleiben, einseitige getrennt')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
