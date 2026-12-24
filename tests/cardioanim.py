# Cardio-Animationen: Laufband und Kickboxen im Eintragen-Fenster und in der Liste, zyklische Bewegung,
# nicht in der Bildauswahl für Kraftübungen
import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8797','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + msg); ok = ok and c
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8797/'); await pg.click('nav [data-tab=train]'); await pg.click('[data-act=cardioNew]')
        tm = pg.locator('#sheet .cdanim svg[data-anim=treadmill]')
        check(await tm.count() == 1, 'Laufband-Animation im Eintragen-Fenster')
        a = await tm.inner_html(); await pg.wait_for_timeout(250); b2 = await tm.inner_html()
        check(a != b2, 'Laufband-Animation bewegt sich')
        await pg.screenshot(path=os.path.join(OUT, 'cardio_treadmill.png'))
        await pg.click('[data-act=cdType][data-v=kickbox]')
        kb = pg.locator('#sheet .cdanim svg[data-anim=kickbox]')
        check(await kb.count() == 1, 'Kickbox-Animation nach Wechsel auf Kickboxen')
        check(await kb.locator('rect').count() >= 3, 'Sandsack wird gezeichnet')
        await pg.wait_for_timeout(400); await pg.screenshot(path=os.path.join(OUT, 'cardio_kickbox.png'))
        await pg.click('[data-act=cdSave]')
        check(await pg.locator('[data-act=cardioEdit] .cdthumb svg[data-anim=kickbox]').count() == 1, 'Kleine Kickbox-Vorschau in der Cardio-Liste')
        await pg.click('[data-act=cardioNew]'); await pg.click('[data-act=cdType][data-v=treadmill]'); await pg.click('[data-act=cdSave]')
        check(await pg.locator('[data-act=cardioEdit] .cdthumb svg[data-anim=treadmill]').count() == 1, 'Kleine Laufband-Vorschau in der Cardio-Liste')
        await pg.locator('.cdthumb').first.scroll_into_view_if_needed(); await pg.screenshot(path=os.path.join(OUT, 'cardio_list.png'))
        keys = await pg.evaluate("async()=>{const m=await import('/js/anim.js');const {ANIM_LABEL}=await import('/js/exsheets.js');return {cardio:Object.keys(m.ANIM).filter(k=>m.ANIM[k].cardio),missing:Object.keys(m.ANIM).filter(k=>!m.ANIM[k].cardio&&!ANIM_LABEL[k])}}")
        types = await pg.evaluate("async()=>Object.keys((await import('/js/views/cardio.js')).CARDIO_TYPES)")
        check(set(types) == set(keys['cardio']) and len(types) >= 24, 'Jede Cardio-Sportart hat eine eigene Animation')
        bad = await pg.evaluate("async()=>{const m=await import('/js/anim.js');return Object.keys(m.ANIM).filter(k=>m.ANIM[k].cardio).filter(k=>{const f=[0,.13,.29,.47,.62,.81].map(p=>m.frame(k,p,true));return f.some(x=>/NaN|undefined|Infinity/.test(x))||new Set(f).size<5})}")
        check(bad == [], f'Alle Cardio-Animationen zeichnen gültig und bewegen sich {bad}')
        for t in types:
            await pg.click('[data-act=cardioNew]'); await pg.click('[data-act=cdAll]'); await pg.locator(f'[data-act=cdType][data-v={t}]').click()
            check(await pg.locator(f'#sheet .cdanim svg[data-anim={t}]').count() == 1, f'Animation im Eintragen-Fenster: {t}')
            if t in ('swim', 'climb', 'hike', 'soccer'): await pg.wait_for_timeout(300); await pg.screenshot(path=os.path.join(OUT, f'cardio_{t}.png'))
            await pg.click('[data-act=cdSave]')
        await pg.click('[data-act=toggleAllC]')
        check(await pg.locator('.cdthumb svg[data-anim]').count() == len(types) + 2, 'Jede Einheit in der Liste hat eine Vorschau')
        await pg.locator('.cdthumb').nth(4).scroll_into_view_if_needed(); await pg.wait_for_timeout(200); await pg.screenshot(path=os.path.join(OUT, 'cardio_all.png'))
        check(keys['missing'] == [], 'Bildauswahl der Übungen zeigt nur Kraftübungen (alle mit Bezeichnung)')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
