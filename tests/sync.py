import asyncio, subprocess, sys, time
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','8793','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL = 'http://localhost:8793/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':390,'height':844})
        errs = []
        p1 = await ctx.new_page(); p1.on('pageerror', lambda e: errs.append(str(e)))
        await p1.goto(URL); await p1.wait_for_timeout(600)
        # 1) Escape schließt ein offenes Sheet, Tab-Fokus bleibt im Sheet
        await p1.click('[data-act=chooseStart]'); await p1.wait_for_timeout(250)
        assert not await p1.evaluate("document.getElementById('modal').hidden"), 'Sheet sollte offen sein'
        for _ in range(12): await p1.keyboard.press('Tab')
        assert await p1.evaluate("!!document.activeElement.closest('#sheet')"), 'Fokus hat das Sheet verlassen'
        await p1.keyboard.press('Escape'); await p1.wait_for_timeout(300)
        assert await p1.evaluate("document.getElementById('modal').hidden"), 'Escape schließt das Sheet nicht'
        # 2) Änderung in einem zweiten Fenster → Hinweis mit „Neu laden“
        p2 = await ctx.new_page(); await p2.goto(URL); await p2.wait_for_timeout(600)
        await p2.evaluate("import('./js/store.js').then(m => { m.S.settings.stepGoal = 12345; m.flush(); })"); await p1.wait_for_timeout(300)
        t = await p1.locator('#toast').inner_text()
        assert 'anderen Fenster' in t and await p1.locator('#toast [data-act=reloadApp]').count() == 1, f'kein Hinweis: {t!r}'
        await p2.close()
        # 3) Ausstehende Eingabe wird beim Verlassen/Verbergen sofort gespeichert (zuletzt gewinnt)
        await p1.evaluate("import('./js/store.js').then(m => { m.S.settings.stepGoal = 7777; m.save(); })")
        await p1.evaluate("document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide'))")
        v = await p1.evaluate("JSON.parse(localStorage.getItem('lift.v1')).settings.stepGoal")
        assert v == 7777, f'Eingabe beim Verlassen nicht gespeichert: {v}'
        print('Escape/Fokus, Fremdänderung, Speichern beim Verlassen: ok')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
