# Lift – deine Krafttraining-App (PWA)

## Dateien
- `index.html` – die komplette App (Oberfläche + Logik)
- `manifest.webmanifest` – Name, Icon, Vollbild-Modus
- `sw.js` – Service Worker, damit die App offline läuft
- `icon-*.png` – App-Icons

## Auf dein iPhone bringen (kostenlos mit GitHub Pages)
1. Auf github.com ein Konto anlegen und ein neues **öffentliches** Repository erstellen, z. B. `lift`.
2. „Add file“ → „Upload files“ → alle Dateien aus diesem Ordner hochladen → „Commit changes“.
3. Im Repository: **Settings → Pages** → bei „Branch“ `main` und `/ (root)` wählen → „Save“.
4. Nach ca. 1 Minute ist die App erreichbar unter `https://DEIN-NAME.github.io/lift/`.
5. Diese Adresse am iPhone in **Safari** öffnen → Teilen-Symbol → **„Zum Home-Bildschirm“**.

Ab jetzt startet Lift wie eine normale App im Vollbild, auch ohne Internet.

## Wichtig zu deinen Daten
- Die Trainingsdaten werden nur lokal auf dem iPhone gespeichert (localStorage) und nicht hochgeladen.
- Unter **Mehr → Backup exportieren** regelmäßig eine Sicherung in die Dateien-App/iCloud legen.
- Die Home-Bildschirm-App und Safari haben **getrennte** Speicher. Trainiere immer über das Icon.

## Updates
Wenn du `index.html` änderst: Dateien neu hochladen und in `sw.js` die Version erhöhen (`lift-v1` → `lift-v2`).
Die App lädt die neue Version beim nächsten Start mit Internetverbindung.
