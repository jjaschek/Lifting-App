# Lift – Krafttraining & Ernährung (PWA)

Läuft unter **https://jjaschek.github.io/Lifting-App/** – in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Funktionen
- **Training:** Tagesplan aus dem Wochenkalender starten, Aufwärm- und Arbeitssätze, eigener Zahlenblock, Pausentimer, Steigerungsvorschlag
- **Plan:** Wochenkalender (wöchentlich oder einmalig), Trainingspläne (Push/Pull/Beine vorbelegt), Einstellungen pro Übung
- **Ernährung:** Kalorien, Protein, Kohlenhydrate (Zucker), Fette (ungesättigt/gesättigt), Ballaststoffe; Suche und Barcode-Scanner über Open Food Facts
- **Cardio:** Laufband (km/h, Dauer, Steigung – ACSM) und Kickboxen (Dauer, Intensität – MET aus dem 2024 Compendium)
- **Statistik:** Wochenvolumen, Trainings-Heatmap, Sätze pro Muskelgruppe, Übungsfortschritt (1RM), Körpergewicht mit 7-Tage-Schnitt, Ernährungsverlauf

## Aufbau
- `index.html`, `css/app.css`, `js/` (ES-Module: `app.js` Navigation, `store.js` Daten, `ui.js` Sheets/Zahlenblock, `charts.js` SVG-Diagramme, `off.js` Open Food Facts, `views/*` Tabs)
- `sw.js` Service Worker (offline). **Bei Updates `CACHE` hochzählen.**
- `vendor/zxing-browser.min.js` Barcode-Erkennung (Apache 2.0)

## Daten
Alles liegt lokal im Gerät (localStorage). Unter **Mehr → Backup exportieren** regelmäßig sichern.
Nährwerte: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).
