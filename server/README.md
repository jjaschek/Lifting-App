# Lift Push (Cloudflare Worker)

Deployment: Der Worker ist mit diesem Repo verbunden (Cloudflare Workers Builds, Root directory `server`) – jeder Push auf `main` spielt ihn automatisch ein.

Kleiner Server für die tägliche Supplement-Erinnerung und (ab v2.30) den Push bei Pausenende.

- `worker.js` – der komplette Worker (keine Abhängigkeiten), exportiert zusätzlich die Klasse `RestTimer` (Durable Object)
- `wrangler.toml` – Konfiguration für die Einrichtung per Wrangler (KV-ID eintragen)
- Binding: KV-Namespace **`LIFT`** (Pflicht), Durable Object **`REST`** → Klasse `RestTimer` (optional, für sekundengenaue Pausen-Pushes)
- Cron-Trigger: **`* * * * *`** (jede Minute). Die Supplement-Erinnerung läuft weiterhin nur zur vollen Stunde;
  der alte Trigger `0 * * * *` funktioniert für Supplemente weiter, dann aber ohne Pausen-Rückfall.
  **Nur einen der beiden Trigger eintragen**, sonst kommt die Supplement-Erinnerung doppelt.
- VAPID-Schlüssel werden beim ersten Aufruf im Worker erzeugt und in KV gespeichert

## Push bei Pausenende einrichten

Die App fragt `GET /features` ab und schaltet „Mehr → Supplement-Erinnerung → Push bei Pausenende“ erst frei,
wenn der Server die Funktion meldet.

### Variante A – präzise (empfohlen): Durable Object per Wrangler
Eine neue Durable-Object-Klasse braucht eine „Migration“; die lässt sich nach unserem Kenntnisstand nicht im
Dashboard-Editor anlegen, sondern nur beim Hochladen per Wrangler. Einmalig auf einem Rechner mit Node.js:
1. Die Namespace-ID des KV „lift-push“ ist in `wrangler.toml` bereits eingetragen (prüfen unter Dashboard → *Storage & Databases → KV*).
2. In `server/wrangler.toml` bei `id = "…"` eintragen. `name` muss der bestehende Worker-Name bleiben (`lift-push`).
3. Im Ordner `server/`: `npx wrangler login`, dann `npx wrangler deploy`.
   Wrangler übernimmt Code, KV-Binding, Cron `* * * * *`, das Binding `REST` und die Migration
   `new_sqlite_classes = ["RestTimer"]` (SQLite-backed, im Free-Plan erlaubt). Achtung: Einstellungen, die
   vorher nur im Dashboard gesetzt waren (Bindings, Cron), werden durch die Werte aus `wrangler.toml` ersetzt.
4. Prüfen: `https://lift-push.r7dyn4m2cy.workers.dev/features` zeigt `{"rest":true,"precise":true}`.

### Variante B – nur Dashboard (Rückfall, bis ca. 1 Minute Verspätung)
1. *Workers & Pages → lift-push → Code bearbeiten*: Inhalt von `worker.js` einfügen → *Deploy*.
2. *Settings → Trigger Events (Cron Triggers)*: `0 * * * *` durch **`* * * * *`** ersetzen.
3. Nach dem nächsten Cron-Lauf (≤ 1 Minute) zeigt `/features` `{"rest":true,"precise":false}`.
   Fällige Pausen werden dann jede Minute aus dem KV-Schlüssel `rest:index` versendet.

   Eine Stornierung legt zusätzlich den Marker `restx:<id>` (Zeitstempel, läuft nach 2 h ab) an; er hat Vorrang vor
   dem Index, damit ein gleichzeitig laufender Cron eine abgebrochene Pause nicht mehr sendet.

Free-Plan-Grenzen: Variante B schreibt pro Pause 2–5 Mal in KV (Melden, Art des Pushs, Senden, ggf. Stornieren +
Marker; frei sind 1.000 Schreibvorgänge pro Tag) und liest einmal pro Minute. Variante A schreibt pro Pause einmal
in KV (Art des Pushs `last:<id>`, läuft nach 1 h ab).

Art des Pushs: Vor jedem Push vermerkt der Worker unter `last:<id>`, ob es ein Pausen-, Supplement- oder Test-Push ist.
`GET /status` liefert sie als `push` (nur, wenn höchstens 130 s alt) – der Service Worker zeigt „Pause vorbei“ nur bei
`push: "rest"`. Bitte den Worker nach diesem Update neu einspielen.

## Freunde (ab App-Version 2.43)

Kein zusätzliches Setup nötig – nur den aktuellen `worker.js` einspielen (Dashboard: Code ersetzen → Deploy, oder `npx wrangler deploy`).
Prüfen: `…/features` zeigt `"social":true`.

- Profil: zufällige 12-stellige ID + 64-stelliger geheimer Schlüssel; der Server speichert nur den SHA-256-Hash.
  Die App hält beides nur im `localStorage` des Geräts (nicht im Backup).
- Freundschaft nur nach Anfrage + Bestätigung; den geteilten Stand (`ss:<id>`, max. 120 KB) dürfen nur bestätigte Freunde abrufen.
- KV-Schlüssel: `su:<id>` Name + Hash, `sr:<id>` Beziehungen (f/i/o), `ss:<id>` geteilter Stand.
- Endpunkte (alle POST, JSON): `/social/register`, `/social/name`, `/social/state`, `/social/publish`, `/social/request`,
  `/social/accept`, `/social/decline`, `/social/remove`, `/social/friend`, `/social/delete`, `/social/lookup`, `/social/send`, `/social/messages`.
- Die App veröffentlicht nur bei Änderung und höchstens alle 5 Minuten – das schont das KV-Schreibkontingent (Free-Plan: 1.000/Tag).
- Missbrauchsschutz: höchstens 60 neue Profile pro Tag für alle zusammen (wer es ausschöpft, blockiert neue Profile bis zum nächsten Tag – für eine private App vertretbar) und 5 pro IP und Stunde, höchstens 30 offene ausgehende und 50 eingehende Anfragen.
- Ablauf: geteilter Stand nach 90 Tagen ohne Aktualisierung, Profile und Beziehungen nach 400 Tagen ohne Nutzung (wird beim Teilen monatlich verlängert).
- Einseitige Einträge (KV ist nicht transaktional) werden bei `/social/state` erkannt und repariert; Daten gibt es nur bei beidseitiger Freundschaft.
- Nachrichten (ab 2.45): nur zwischen bestätigten Freunden, je Richtung `sm:<von>:<an>` (letzte 100, max. 500 Zeichen, 50 pro Tag und Absender über alle Freunde, Ablauf 90 Tage). Beim Entfernen der Freundschaft oder Löschen des Profils wird der Verlauf gelöscht.
- `/social/lookup` liefert zu einem Freundescode nur den Namen (für die Rückfrage vor einer Anfrage).

## Gespeicherte Daten (pro Gerät)
- Push-Abo (Endpoint des Apple/Google-Push-Dienstes), Zeitzone, Erinnerungs-Stunde
- Datum + Liste der heute noch offenen Supplemente
- Optional: Schrittzahlen der letzten 90 Tage, geschickt von einem iOS-Kurzbefehl (`steps:<key>`)
- Während einer Satzpause: Ende der Pause + Name der nächsten Übung (wird nach spätestens 10 Minuten gelöscht)

Keine sonstigen Trainings-, Ernährungs- oder Körperdaten – außer man legt ein Freunde-Profil an: dann den geteilten Stand (siehe „Freunde“), nur für bestätigte Freunde abrufbar.

## Endpunkte
`GET /vapid` · `GET /features` · `POST /subscribe` · `POST /status` · `GET /status?id=` (enthält `rest`, wenn gerade eine Pause
abgelaufen ist) · `POST /settings` · `POST /test` · `POST /unsubscribe` · `POST /rest` `{id, at, ex, t}` · `POST /rest/cancel` `{id, t}` ·
`GET /steps/put?key=&n=` (Kurzbefehl) · `GET /steps?key=` (App)

## Test
`node tests/worker_mock.mjs` prüft den Worker lokal mit nachgebautem KV, Durable Object (Alarm) und Cron.
