# Lebensmittel-Datenbank für Lift

- `foods.tsv.gz`, `meta.json`: Auszug aus **Open Food Facts** (https://openfoodfacts.org), © Open-Food-Facts-Mitwirkende, unter der **Open Database License 1.0** (https://opendatacommons.org/licenses/odbl/1-0/). Einzelne Inhalte: Database Contents License. Dieser Auszug darf unter denselben Bedingungen weitergegeben und verändert werden. Änderungen: nur Produkte mit Bezug zu Deutschland, unplausible Einträge entfernt, Werte gerundet.
- `bls.tsv`: Auszug aus Max Rubner-Institut (2025): **Bundeslebensmittelschlüssel (BLS), Version 4.0** – Deutsche Nährstoffdatenbank. Karlsruhe. DOI 10.25826/Data20251217-134202-0, **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/deed.de). Änderungen: Auswahl einzelner Nährstoffe.

Erzeugt mit `tools/foods/build.py`.
