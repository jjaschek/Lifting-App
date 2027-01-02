# Lift – Krafttraining- & Ernährungs-Tracker (PWA)

Jonas' eigene App, live unter https://jjaschek.github.io/Lifting-App/ (GitHub Pages, Branch `main`).
Sprache der Oberfläche und der Commits: **Deutsch**.

## Technik
- Vanilla JavaScript mit ES-Modulen, **kein Build-Schritt**, keine Abhängigkeiten zur Laufzeit (Ausnahme: `vendor/zxing-browser.min.js` für Barcodes).
- Zustand `S` liegt in `localStorage` unter `lift.v1`; `normalize()` in `js/store.js` migriert alte Daten. Eigene Bilder in IndexedDB `lift-media`.
- Service Worker `sw.js`: network-first, `cache: 'no-cache'`. Die App lädt `version.json` und aktualisiert sich selbst.
- Push-Server: Cloudflare Worker in `server/worker.js` (wird vom Nutzer selbst im Cloudflare-Dashboard eingespielt, nicht automatisch).

## Struktur
- `js/app.js` Start, Tabs, Event-Delegation (`data-act`, `data-tab`, `data-in`)
- `js/ui.js` Aktionen-Registry `A`, Sheets, `numpad()`, `ask()`, `toast()`, Charts-Mount
- `js/store.js` Datenmodell, Übungsliste `EX`, Migrationen `ADDED`, Satz-Helfer (`setE1`, `setVol`, `setTxt`, einseitige Sätze mit `kgR`/`repsR`)
- `js/views/*.js` Tabs: train, plan, food, stats, more, cardio, gameui, insightsui, review
- `js/foods.js` Produktdatenbank (Open Food Facts, Zweig `food-data`, IndexedDB `lift-foods`) und BLS-Grundnahrungsmittel (`data/bls.json`), Suche mit Tippfehlern · `js/label.js` liest Nährwerttabellen aus Text · beide Datenquellen getrennt halten (ODbL/CC BY), erzeugt von `tools/foods/build.py` über `.github/workflows/foods.yml`
- Gerichte in `js/views/food.js`: `S.dishes` (Zutaten + Portionen); im Tagebuch ein Eintrag mit `dish` und `portions`, Nährwerte fest im Eintrag
- `js/foodtypes.js` ordnet Lebensmittel nach Typ (Regeln auf den Namen, BLS-Schlüssel; von Hand: `food.type`), geprüft von `tests/ftype.py`; offene Gruppen in `S.settings.foodGrp`
- `js/watch.js` Daten für die Apple Watch und Übernahme ihrer Einträge (nur iOS-App ruft es auf; jede Kennung zählt einmal, `S.watchSeen`)
  Sätze und Übungen von der Uhr ändern: Eingaben mit `edit` (addSet, delSet, addEx, delEx) laufen in derselben Reihenfolge wie Sätze durch `putEdit()`; `liveExs()`/`liveCatalog()` liefern Übungsliste und Auswahl
  Essen von der Uhr: `watchFoods()` liefert nur selbst angelegte Lebensmittel, `watchDishes()` die Gerichte, `watchTpls()` die Vorlagen; `kind: food/dish/tpl/foodDel` landen mit ihrer Kennung im Tagebuch
- `js/supps.js` Supplement-Katalog (IDs nie ändern); Auswahl mit Verlauf in `S.food.suppHist`, eigene in `S.food.suppOwn`, Zugriff über `suppList(tag)`
- Laufendes Training (`js/views/train.js`): immer genau eine Übung offen (`S.active.cur`), Reihenfolge nur über `nextOpen()`; `liveQueue()`/`applyLive()` versorgen die Live-Anzeige der iOS-App (Eingaben mit fortlaufender Nummer `S.active.liveSeq`)
- Übungsgruppe „Unterarme“ seit v2.63 (`GROUPS`); neue Übungen brauchen Eintrag in `EX`, `ADDED`, `EX_MAP`/`EX_FIGS` und `RULES`
- `js/plates.js` Scheibenrechner · `js/views/ready.js` Tagesform · `js/views/plangen.js` Plan-Generator (feste Regeln) · `js/views/photos.js` Fortschrittsfotos (nur lokal, nie an Freunde)
- Satzarten im Satz: `w` Aufwärmen, `f` Failure, `d` Dropsatz, `rir`; `entry.ss` = Supersatz mit der nächsten Übung
- `js/anim.js` Übungsanimationen (parametrische Figur im Stil der Muskelkarte), `js/cardiofigs.js` Bewegungen aller Cardio-Sportarten (Schlüssel = Sportart in `ACT`), `js/exfigs.js` Kraftübungen ab v2.52; Knie nur anatomisch (`joint()`), geprüft von `tests/figs.py`, `js/muscles.js` Muskelzuordnung + Körperkarte
- `js/game.js` XP, Level bis 100, Abzeichen · `js/insights.js` Hinweise, Schritte, Diät-Check-in, Deload · `js/energy.js` kcal-Schätzungen
- `tests/` Playwright-Regressionstests, `tests/visual/` Vorschau aller Animationen

## Regeln für Änderungen
1. **Kein natives Zahlenfeld**: Zahlen immer über `numpad()` (iOS-Tastatur-Probleme). Bestätigungen über `ask()`, nie `confirm()`/`alert()`.
2. **Neue Datenfelder** nur mit Standardwert/Migration in `normalize()`; bestehende Nutzerdaten dürfen nie verloren gehen. Neue Übungen über einen neuen Eintrag in `ADDED` (eigene `id`).
3. **Neue JS-Datei** → in `FILES` in `sw.js` eintragen.
4. **Version erhöhen** bei jeder Veröffentlichung, an drei Stellen gleich: `version.json`, `VERSION` in `js/views/more.js`, `CACHE` in `sw.js`.
5. **Datenschutz**: API-Schlüssel und Tokens bleiben nur auf dem Gerät (nicht im Repo, nicht im Backup). Keine urheberrechtlich geschützten Bilder/GIFs ins Repo.
6. **Mobil zuerst**: Ansicht auf 390 × 844 px prüfen, Hell- und Dunkelmodus beachten.
7. Vor jedem Commit: `python3 -I tests/run_all.py` muss grün sein. Neue Funktionen bekommen einen Test in `tests/` und einen Eintrag in `TESTS` in `tests/run_all.py`.
8. Commit-Nachrichten auf Deutsch, eine Zeile Zusammenfassung mit Versionsnummer, z. B. „Einseitige Übungen … (v2.28)“.

## Agenten
- `lift-dev` – programmiert neue Funktionen und Fehlerbehebungen nach diesen Regeln.
- `lift-qa` – prüft Änderungen unabhängig (Tests, Code-Review, Screenshots) und meldet Befunde, ändert selbst keinen App-Code.
- `lift-design` – Grafik, Animationen, Diagramme, Icons und visuelle Effekte (nur eigenes SVG/CSS).
Ablauf: `lift-dev` bzw. `lift-design` setzt um → `lift-qa` prüft → Befunde zurück → erst dann veröffentlichen.
Testläufe über `tests/run_all.py` laufen nie gleichzeitig (Sperrdatei); eigene Prüfskripte nutzen Ports ab 9100.
