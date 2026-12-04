# Lift Push (Cloudflare Worker)

Kleiner Server für die tägliche Supplement-Erinnerung.

- `worker.js` – der komplette Worker (keine Abhängigkeiten)
- Binding: KV-Namespace **`LIFT`**
- Cron-Trigger: **`0 * * * *`** (stündlich; der Worker prüft die Ortszeit jedes Geräts)
- VAPID-Schlüssel werden beim ersten Aufruf im Worker erzeugt und in KV gespeichert

## Gespeicherte Daten (pro Gerät)
- Push-Abo (Endpoint des Apple/Google-Push-Dienstes), Zeitzone, Erinnerungs-Stunde
- Datum + Liste der heute noch offenen Supplemente

Keine Trainings-, Ernährungs- oder Körperdaten.

## Endpunkte
`GET /vapid` · `POST /subscribe` · `POST /status` · `GET /status?id=` · `POST /settings` · `POST /test` · `POST /unsubscribe`
