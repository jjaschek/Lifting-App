# Gespeicherte Lebensmittel nach Typ: Erkennung, Gruppen auf-/zuklappen, Typ ändern, Daten bleiben erhalten
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.environ.get('LIFT_SHOTS')
srv = subprocess.Popen([sys.executable,'-m','http.server','8852','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('OK  ' if c else 'FEHLER ') + str(msg)[:400]); ok = ok and bool(c)
SOLL = {
  'fleisch': ['Hähnchenbrustfilet', 'Hähnchen Innenfilet', 'Rinderhackfleisch 5% Fett', 'Hackfleisch gemischt', 'Putenbrust', 'Rumpsteak', 'Schweineschnitzel', 'Chicken Nuggets', 'Rindergulasch', 'Lammkeule', 'Beef Patty', 'Chicken Wings', 'Putenschnitzel natur', 'Entenbrust', 'Hhnchenbrustfilet'],
  'wurst': ['Salami', 'Kochschinken', 'Putenbrust Aufschnitt', 'Wiener Würstchen', 'Leberkäse', 'Lachsschinken', 'Bacon', 'Teewurst', 'Bierschinken', 'Nürnberger Rostbratwürste', 'Geflügel Mortadella', 'Fleischsalat', 'Hähnchenbrust Aufschnitt', 'Serrano Schinken', 'Fleischwurst'],
  'fisch': ['Lachsfilet', 'Thunfisch im eigenen Saft', 'Fischstäbchen', 'Garnelen', 'Räucherlachs', 'Heringsfilets in Tomatensauce', 'Thunfisch in Olivenöl', 'Forellenfilet geräuchert', 'Schlemmerfilet Bordelaise'],
  'veggie': ['Räuchertofu', 'Tofu Natur', 'Vegane Mühlen Hack', 'Veganes Schnitzel', 'Beyond Meat Burger', 'Vegetarischer Schinken Spicker', 'Planted Chicken', 'Vegane Salami'],
  'ei': ['Eier', 'Hühnereier Freiland', 'Eiklar', 'Ei gekocht', 'Bio-Eier', 'Rührei', 'Flüssiges Eiweiß'],
  'kaese': ['Gouda jung', 'Mozzarella light', 'Feta', 'Frischkäse Natur', 'Körniger Frischkäse', 'Hüttenkäse', 'Harzer Käse', 'Käse Scheiben Emmentaler', 'Parmesan gerieben', 'Philadelphia Balance', 'Camembert', 'Grillkäse', 'Reibekäse', 'Cottage Cheese', 'Leerdammer leicht', 'Butterkse'],
  'milch': ['Skyr Natur', 'Magerquark', 'Milch 1,5%', 'Griechischer Joghurt', 'High Protein Pudding Schoko', 'Haferdrink', 'Buttermilch', 'Joghurt Erdbeere', 'Milchreis Zimt', 'Sahne 30%', 'Skyr Vanille', 'Mandelmilch ungesüßt', 'Speisequark 20%', 'Protein Joghurt Himbeere', 'Vollmilch', 'Schmand', 'Fruchtjoghurt Pfirsich', 'Grießpudding', 'Barista Oat', 'Milchreis kochfertig'],
  'protein': ['Whey Protein Vanille', 'Designer Whey', 'Proteinriegel Cookie', 'Protein Bar Caramel', 'Eiweißpulver', 'Micellar Casein', 'Clear Whey Isolate', 'Proteinpulver Schoko'],
  'brot': ['Vollkornbrot', 'Weizenbrötchen', 'Toastbrot', 'Buttertoast', 'Laugenbrezel', 'Eiweißbrot', 'Knäckebrot', 'Wraps Weizen', 'Vollkorn Toast', 'Baguette', 'Kürbiskernbrot', 'Burger Buns', 'Roggenmischbrot'],
  'getreide': ['Haferflocken zart', 'Spaghetti', 'Basmati Reis', 'Vollkornnudeln', 'Schoko Müsli', 'Cornflakes', 'Couscous', 'Weizenmehl Type 405', 'Gnocchi', 'Penne Rigate', 'Quinoa', 'Knuspermüsli Nuss', 'Spätzle', 'Jasminreis', 'Schoko Msli'],
  'gemuese': ['Kartoffeln', 'Tomaten passiert', 'Brokkoli', 'Kidneybohnen', 'Mais', 'Kichererbsen', 'Rote Linsen', 'Pommes Frites', 'Avocado', 'Eisbergsalat', 'Champignons', 'Süßkartoffel', 'Rahmspinat', 'Gewürzgurken', 'Paprika rot', 'Buttergemüse', 'Sauerkraut'],
  'obst': ['Banane', 'Apfel', 'Heidelbeeren TK', 'Erdbeeren', 'Apfelmus', 'Wassermelone', 'Datteln getrocknet', 'Weintrauben', 'Mango', 'Beerenmischung', 'Ananas in Dose', 'Orangen', 'Wild-Preiselbeeren'],
  'nuss': ['Mandeln', 'Erdnüsse geröstet', 'Walnusskerne', 'Chiasamen', 'Cashewkerne', 'Studentenfutter', 'Leinsamen geschrotet', 'Nussmischung'],
  'gericht': ['Pizza Salami', 'Lasagne Bolognese', 'Linseneintopf', 'Döner', 'Tomatensuppe', 'Nudelsalat', 'Chili con Carne', 'Big Mac Burger', 'Sushi Box', 'Kartoffelsalat', 'Chicken Tikka Masala', 'Flammkuchen Elsässer Art', 'Käsespätzle Fertiggericht', 'Cheeseburger'],
  'sosse': ['Olivenöl', 'Ketchup', 'Erdnussbutter', 'Butter', 'Nutella', 'Erdbeermarmelade', 'Honig', 'Tomatensauce Basilikum', 'Pesto Rosso', 'Hummus', 'Mayonnaise', 'Senf mittelscharf', 'Süßrahmbutter', 'Rapsöl', 'Gemüsebrühe', 'Salatdressing Joghurt', 'Käsesauce', 'Kräuterbutter', 'Balsamico Essig', 'Erdnussmus', 'Sojasauce', 'Apfelessig'],
  'suess': ['Vollmilch Schokolade', 'Kartoffelchips', 'Käsekuchen', 'Gummibärchen', 'Butterkekse', 'Vanilleeis', 'Reiswaffeln', 'Snickers', 'Milchschnitte', 'Popcorn süß', 'Apfelstrudel', 'Croissant', 'Erdnussflips', 'Haribo Goldbären', 'Schokoriegel', 'Kinder Bueno', 'Müsliriegel', 'Zucker'],
  'getraenk': ['Apfelsaft', 'Coca-Cola Zero', 'Mineralwasser', 'Kaffee schwarz', 'Orangensaft', 'Pils Bier', 'Rotwein', 'Eistee Pfirsich', 'Red Bull', 'Grüner Tee', 'Apfelschorle', 'Cola light', 'Latte Macchiato', 'Smoothie Mango', 'Fanta'],
  'sonst': ['XYZ 123']}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8852/')
        S = lambda js: pg.evaluate("async()=>{const m=await import('/js/store.js'),S=m.S,k=(await import('/js/util.js')).dk();return (" + js + ")}")
        async def shot(n):
            if OUT: await pg.wait_for_timeout(450); await pg.screenshot(path=f'{OUT}/{n}.png')
        bad = await pg.evaluate("async d=>{const {autoType}=await import('/js/foodtypes.js'),o=[];for(const t in d)for(const n of d[t]){const g=autoType({key:'off:1',name:n});if(g!==t)o.push(n+' = '+g+' statt '+t)}return o}", SOLL)
        check(bad == [], f'{sum(map(len, SOLL.values()))} typische Lebensmittel richtig erkannt {bad}')
        bls = await pg.evaluate("async()=>{const {autoType}=await import('/js/foodtypes.js'),r=(await (await fetch('/data/bls.json')).json()).rows,c={};for(const x of r){const t=autoType({key:'bls:'+x[0],name:x[1]});c[t]=(c[t]||0)+1}return c}")
        check('sonst' not in bls and bls['fleisch'] > 900, f'Alle Grundnahrungsmittel haben einen Typ {bls}')
        names = ['Gouda jung', 'Skyr Natur', 'Rinderhackfleisch', 'Banane', 'Haferflocken', 'Kochschinken', 'Lachsfilet', 'Olivenöl', 'Brokkoli', 'Feta', 'Mandeln', 'Whey Protein', 'Hähnchenbrustfilet', 'Magerquark', 'Vollkornbrot', 'Cola Zero']
        await pg.evaluate("""async n=>{const m=await import('/js/store.js');n.forEach((x,i)=>m.S.food.foods['f'+i]={key:'f'+i,name:x,brand:'',n:{kcal:100,p:9,c:3,f:2},...(i<3?{own:true}:{})});m.S.food.recent=n.map((x,i)=>'f'+i);m.S.food.fav=['f0','f9','f2'];m.save()}""", names)
        await pg.click('nav [data-tab=food]'); await pg.click('[data-act=foodAdd][data-m=l]')
        t = await pg.inner_text('#foodBody'); order = [t.find(x) for x in names[:5]]
        check(order == sorted(order) and await pg.locator('.fgrp').count() == 11 and await pg.locator('#foodBody .card').first.locator('[data-act=foodPick]').count() == 5, f'Zuletzt: fünf neueste oben, Rest nach Typ {await pg.locator(".fgrp").count()}'); await shot('g1')
        # zuklappen, bleibt gemerkt
        await pg.click('[data-act=foodGrp][data-k=kaese]'); check(await pg.locator('#foodBody [data-act=foodPick][data-key=f9]').count() == 0 and 'Feta' in await pg.locator('[data-k=kaese]').inner_text(), 'Zugeklappt mit Vorschau')
        await pg.click('[data-act=foodTab][data-v=fav]'); check(await pg.locator('.fgrp').count() == 2 and await pg.get_attribute('[data-k=kaese]', 'aria-expanded') == 'false' and '2' in await pg.locator('[data-k=kaese] i').inner_text(), 'Favoriten gruppiert, Zustand gemerkt')
        await pg.click('[data-act=foodGrp][data-k=kaese]')
        # Typ ändern
        await pg.locator('#foodBody [data-act=foodPick][data-key=f2]').click(); check('Fleisch & Geflügel' in await pg.inner_text('.typebtn'), 'Typ steht beim Lebensmittel'); await shot('g2')
        await pg.click('.typebtn'); await pg.click('[data-act=foodTypeSet][data-v=sonst]'); check('Sonstiges' in await pg.inner_text('.typebtn') and await S("S.food.foods.f2.type") == 'sonst', 'Typ geändert')
        await pg.click('[data-act=amountSave]'); await pg.locator('[data-act=entryEdit]').first.click(); check('Sonstiges' in await pg.inner_text('.typebtn'), 'Eintrag kennt den geänderten Typ')
        await pg.click('[data-act=amountSave]'); check(await S("S.food.foods.f2.type") == 'sonst', 'Bearbeiten eines Eintrags verliert den Typ nicht')
        await pg.click('[data-act=foodAdd][data-m=l]'); await pg.click('[data-act=foodTab][data-v=own]'); await pg.click('[data-act=ownEdit][data-key=f2]'); check('Sonstiges' in await pg.inner_text('[data-act=ownType]'), 'Typ im eigenen Lebensmittel'); await shot('g3')
        await pg.click('[data-act=ownType]'); await pg.click('[data-act=foodTypeSet][data-v=""]'); await pg.click('[data-act=ownSave]'); check(await S("'type' in S.food.foods.f2") is False and await pg.locator('.fgrp', has_text='Fleisch').locator('[data-key=f2]').count() >= 1, 'Zurück auf automatisch')
        # lange Listen starten zugeklappt
        await S("(S.settings.foodGrp={},S.food.fav=Object.keys(S.food.foods),m.save(),1)"); await pg.click('[data-act=foodTab][data-v=fav]'); check(await pg.locator('#foodBody [data-act=foodPick]').count() == 0 and await pg.locator('.fgrp').count() >= 10, 'Lange Liste beginnt zugeklappt'); await shot('g4')
        await pg.click('[data-act=foodGrp][data-k=milch]'); check(await pg.locator('#foodBody [data-act=foodPick]').count() == 2, 'Gruppe öffnen'); await pg.fill('#foodQ', 'feta'); check(await pg.locator('#foodBody [data-act=foodPick][data-key=f9]').count() == 1, 'Suche findet auch Zugeklapptes')
        await pg.wait_for_timeout(500); await pg.reload(); check(await S("S.settings.foodGrp.milch") == 1 and await S("Object.keys(S.food.foods).length") == 16, 'Übersteht den Neustart')
        r = await pg.evaluate("async()=>{const {S}=await import('/js/store.js'),{sanitizeImport}=await import('/js/views/more.js');const d=JSON.parse(JSON.stringify(S));d.food.foods.f1.type='<b>';d.food.foods.f3.type='obst';const f=sanitizeImport(d).data.food.foods;return [f.f1.type??null,f.f3.type]}"); check(r == [None, 'obst'], 'Import prüft den Typ')
        check(not errs, 'keine Fehler'); print('ERR', errs if ok else errs + ['Prüfung fehlgeschlagen']); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
sys.exit(0 if ok else 1)
