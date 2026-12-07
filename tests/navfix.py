# Tab-Leiste bleibt beim Scrollen unten fixiert: Das Dokument selbst scrollt nie (Umgehung des iOS-26-Fehlers),
# gescrollt wird der body; Kopfzeile bleibt oben, Leiste unten, in allen Tabs
import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable,'-m','http.server','8799','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
GEO = """() => { const n = document.querySelector('nav').getBoundingClientRect(), h = document.querySelector('header')?.getBoundingClientRect();
  return { navBottom: n.bottom, vh: innerHeight, doc: document.documentElement.scrollTop + window.scrollY, body: document.body.scrollTop,
    max: document.body.scrollHeight - document.body.clientHeight, headTop: h ? h.top : 0 }; }"""
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8799/'); await pg.wait_for_selector('nav button')
        scrolled = 0
        for tab in ['train', 'plan', 'food', 'stats', 'more']:
            await pg.click(f'nav [data-tab={tab}]'); await pg.wait_for_timeout(300)
            await pg.mouse.move(195, 400); await pg.mouse.wheel(0, 3000); await pg.wait_for_timeout(400)
            g = await pg.evaluate(GEO); print(tab, g)
            assert g['doc'] == 0, f'{tab}: Dokument scrollt ({g})'
            assert abs(g['navBottom'] - g['vh']) <= 1, f'{tab}: Leiste nicht unten ({g})'
            assert abs(g['headTop']) <= 1, f'{tab}: Kopfzeile nicht oben ({g})'
            if g['max'] > 50: assert g['body'] > 0, f'{tab}: Inhalt lässt sich nicht scrollen'; scrolled += 1
        assert scrolled >= 2, 'zu wenige scrollbare Tabs geprüft'
        # Normalfall (Browser, kein App-Modus): kein Ausgleich
        assert not await pg.evaluate("document.documentElement.classList.contains('vfix')"), 'Ausgleich im Browser aktiv'
        # App-Modus mit fester Bildschirmhöhe 844: Leiste von oben positioniert, sitzt am unteren Rand
        await pg.evaluate("() => { document.documentElement.dataset.vfixTest = 844; fitViewport(); }")
        geo = "() => [document.querySelector('nav').getBoundingClientRect().bottom, document.body.getBoundingClientRect().height]"
        g = await pg.evaluate(geo); print('App-Modus', g)
        assert abs(g[0] - 844) <= 1 and abs(g[1] - 844) <= 1, g
        # Stabil: viele Resize-/Viewport-Ereignisse lassen die Leiste nicht springen
        seen = set()
        for i in range(25):
            await pg.evaluate("() => { dispatchEvent(new Event('resize')); window.visualViewport?.dispatchEvent(new Event('resize')); dispatchEvent(new Event('focusout')); }")
            await pg.wait_for_timeout(40); seen.add(round((await pg.evaluate(geo))[0]))
        assert seen == {844}, f'Leiste springt: {seen}'
        # Fenster reicht über die volle Höhe
        m = await pg.evaluate("() => { const m = getComputedStyle(document.querySelector('#modal')); return [m.top, m.height]; }")
        assert m == ['0px', '844px'], m
        await pg.evaluate("() => { delete document.documentElement.dataset.vfixTest; fitViewport(); }")
        assert not await pg.evaluate("document.documentElement.classList.contains('vfix')"), 'Ausgleich bleibt aktiv'
        # Kopfzeile deckend
        bg = await pg.evaluate("getComputedStyle(document.querySelector('header')).backgroundImage + '|' + getComputedStyle(document.querySelector('header')).backgroundColor")
        assert bg.startswith('none|') and not bg.endswith('rgba(0, 0, 0, 0)'), bg
        # Sprung nach oben beim Training-Start/Ende nutzt den body
        await pg.evaluate("document.body.scrollTo(0, 400)"); await pg.click('nav [data-tab=train]')
        await b.close()
    print('ERR', errs)
asyncio.run(main()); srv.terminate()
