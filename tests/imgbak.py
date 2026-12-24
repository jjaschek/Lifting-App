# Eigene Übungsbilder im Backup: Export als Base64 (Schalter „Bilder mitsichern“, Standard an),
# Import stellt sie in IndexedDB wieder her; alte Backups ohne Bilder funktionieren weiter.
import asyncio, subprocess, sys, time, json
from playwright.async_api import async_playwright
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__))); import wege  # Wege durch die Menüs
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8796','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
GIF = 'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='   # 1×1-GIF (selbst erzeugt)
async def export(pg):
    async with pg.expect_download() as dl:
        await pg.click('[data-act=export]')
    d = await dl.value; path = await d.path()
    return json.load(open(path, encoding='utf-8'))
async def imp(pg, data, name='b.json'):
    await pg.set_input_files('#importIn', files=[{'name': name, 'mimeType': 'application/json', 'buffer': json.dumps(data).encode()}])
    await pg.wait_for_selector('#sheet [data-act=askYes]'); txt = await pg.locator('#sheet').inner_text()
    await pg.click('#sheet [data-act=askYes]'); await pg.wait_for_timeout(600)
    return txt
IMG = "id => import('./js/media.js').then(async m => { const u = await m.getUrl(id); if (!u) return null; const b = await (await fetch(u)).arrayBuffer(); return btoa(String.fromCharCode(...new Uint8Array(b))); })"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, accept_downloads=True)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8796/'); await pg.wait_for_timeout(400)
        # alter Datenstand ohne die neue Einstellung → Standard „an“
        await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('lift.v1')); delete s.settings.backupImg; localStorage.setItem('lift.v1', JSON.stringify(s)); }")
        await pg.reload(); await pg.wait_for_timeout(400)
        assert await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).settings.backupImg") is True
        # zwei eigene Bilder ablegen
        ids = await pg.evaluate(f"""() => import('./js/media.js').then(async m => {{ const s = await import('./js/store.js');
          const bin = atob('{GIF}'), u = Uint8Array.from(bin, c => c.charCodeAt(0)), ex = s.S.exercises.slice(0, 2);
          for (const e of ex) {{ await m.putImage(e.id, new File([u], 'a.gif', {{ type: 'image/gif' }})); e.img = true; }}
          s.save(); return ex.map(e => e.id); }})""")
        await pg.click('nav [data-tab=more]'); await pg.wait_for_timeout(300)
        tg = pg.locator('[data-act=backupImgTgl]'); assert await tg.get_attribute('aria-checked') == 'true'
        await pg.locator('.card:has([data-act=backupImgTgl])').screenshot(path='ib_card.png')
        data = await export(pg)
        media = {x['id']: x['data'] for x in data.get('media', [])}
        print('Bilder im Backup:', len(media))
        assert set(media) == set(ids) and all(v == 'data:image/gif;base64,' + GIF for v in media.values()), media
        assert 'media' not in await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))"), 'Bilder nie im localStorage'
        # Schalter aus → ohne Bilder
        await tg.click(); await pg.wait_for_timeout(200)
        assert await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).settings.backupImg") is False
        assert 'media' not in await export(pg)
        await pg.click('[data-act=backupImgTgl]'); await pg.wait_for_timeout(200)
        # Bilder löschen, Backup importieren → wiederhergestellt
        await pg.evaluate(f"import('./js/media.js').then(async m => {{ for (const id of {json.dumps(ids)}) await m.delImage(id); }})")
        assert await pg.evaluate(IMG, ids[0]) is None
        txt = await imp(pg, data); assert '2 Bilder' in txt, txt
        for i in ids: assert await pg.evaluate(IMG, i) == GIF, i
        st = await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1'))")
        assert 'media' not in st and len(st['workouts']) == len(data['workouts'])
        print('Wiederhergestellt:', len(ids))
        # altes Backup ohne Bilder: Import klappt, vorhandene Bilder bleiben
        old = dict(data); old.pop('media'); old['settings'] = {k: v for k, v in old['settings'].items() if k != 'backupImg'}
        txt = await imp(pg, old); assert 'Bilder' not in txt, txt
        assert await pg.evaluate(IMG, ids[1]) == GIF
        assert await pg.evaluate("JSON.parse(localStorage.getItem('lift.v1')).settings.backupImg") is True
        # beschädigte Bild-Einträge werden übersprungen
        await pg.evaluate(f"import('./js/media.js').then(async m => {{ for (const id of {json.dumps(ids)}) await m.delImage(id); }})")
        bad = dict(data); bad['media'] = [{'id': ids[0], 'data': 'data:text/html;base64,PGI+'}, {'id': 5, 'data': media[ids[1]]}, None, 'x', {'id': ids[1], 'data': media[ids[1]]}]
        await imp(pg, bad)
        assert await pg.evaluate(IMG, ids[0]) is None and await pg.evaluate(IMG, ids[1]) == GIF
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()
