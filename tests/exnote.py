# Notiz je Übung im laufenden Training: getrennt pro Übung, bleibt im gespeicherten Training, erscheint beim nächsten Mal
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable,'-m','http.server','8843','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + msg); ok = ok and c
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        act = lambda: pg.evaluate("async()=>JSON.parse(JSON.stringify((await import('/js/store.js')).S))")
        async def note(sel, t):
            m = __import__('re').search(r'noteEn\]\[data-ei="(\d+)"', sel)
            if m: await pg.click(f'[data-act=goEx][data-ei="{m[1]}"]')
            await pg.locator(sel).click(); await pg.fill('#noteIn', t); await pg.click('[data-act=noteOk]'); await pg.wait_for_timeout(150)
        await pg.goto('http://localhost:8843/'); await pg.click('nav [data-tab=train]'); await pg.evaluate("async()=>{const u=await import('/js/ui.js'),s=await import('/js/store.js');u.A.startPick({id:s.S.plans[0].id})}"); await pg.wait_for_selector('[data-act=noteEn]')
        n = await pg.locator('[data-act=goEx][data-ei]').count(); check(n >= 2 and await pg.locator('[data-ex]').count() == 1 and await pg.locator('[data-act=noteEn]').count() == 1, 'Notizfeld gehört zur offenen Übung')
        await note('[data-act=noteEn][data-ei="0"]', 'Schulter zwickt <b>links</b>'); await note('[data-act=noteEn][data-ei="1"]', 'Griff enger')
        es = (await act())['active']['entries']
        check(es[0]['note'] == 'Schulter zwickt <b>links</b>' and es[1]['note'] == 'Griff enger' and not any('note' in e for e in es[2:]), 'Notizen sind getrennt gespeichert')
        await pg.click('.rail [data-ei="0"]'); check('<b>links</b>' in await pg.locator('[data-act=noteEn][data-ei="0"]').inner_text(), 'Notiz wird sicher als Text angezeigt')
        await pg.screenshot(path=os.path.join(OUT, 'exnote.png'), full_page=True)
        await pg.locator('[data-act=noteEn][data-ei="0"]').scroll_into_view_if_needed(); await pg.screenshot(path=os.path.join(OUT, 'exnote_view.png'))
        await note('[data-act=noteEn][data-ei="1"]', ''); check('note' not in (await act())['active']['entries'][1], 'Leere Notiz wird entfernt')
        await pg.evaluate("async()=>{const m=await import('/js/store.js');for(const e of m.S.active.entries)for(const s of e.sets)Object.assign(s,{kg:20,reps:8,done:true});m.save();}")
        await pg.click('[data-act=finish]'); await pg.wait_for_timeout(400)
        if await pg.locator('[data-act=askOk], [data-act=askYes]').count(): await pg.locator('[data-act=askOk], [data-act=askYes]').first.click(); await pg.wait_for_timeout(300)
        w = (await act())['workouts'][-1]; check(w['entries'][0].get('note') == 'Schulter zwickt <b>links</b>', 'Notiz steht im gespeicherten Training')
        await pg.locator('details.card summary').first.click(); check(await pg.locator('.ennote').count() == 1, 'Notiz im Verlauf sichtbar')
        await pg.locator('details.card').first.scroll_into_view_if_needed(); await pg.wait_for_timeout(200); await pg.screenshot(path=os.path.join(OUT, 'exnote_hist.png'))
        await pg.locator('[data-act=editW]').first.click(); await note('[data-act=weNote][data-ei="0"]', 'Besser geworden'); await pg.click('[data-act=weSave]'); await pg.wait_for_timeout(200)
        check((await act())['workouts'][-1]['entries'][0]['note'] == 'Besser geworden', 'Notiz nachträglich änderbar')
        await pg.evaluate("async(pid)=>{const u=await import('/js/ui.js');u.A.startPick({id:pid})}", w['planId']); await pg.wait_for_timeout(400)
        check('Besser geworden' in await pg.locator('[data-ex="0"]').inner_text() and 'note' not in (await act())['active']['entries'][0], 'Letzte Notiz erscheint beim nächsten Training')
        check(not errs, 'Keine Skriptfehler')
        if not ok: errs.append('Prüfung fehlgeschlagen')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
sys.exit(0 if ok else 1)
