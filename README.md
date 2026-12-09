# HealthTrack

HealthTrack is a patient symptom journal. Patients can log symptoms, review their history, and show a clinician their 30-day severity trend during an appointment.

## Run locally

Requires Node.js 24 or later.

```sh
git clone https://github.com/Sainithin141015/HealthTrack.git
cd HealthTrack
npm ci
npm run seed
npm run build
npm start
```

Open http://127.0.0.1:3000. The app starts on the `demo` patient. Seeding is optional and adds nine fictional entries the first time it runs for an empty demo journal. Use the patient ID field to open a separate journal. IDs can contain 1–64 letters, numbers, underscores, or hyphens.

The server binds to localhost by default. This project is a local demonstration for fictional data. A patient ID selects a journal, and anyone with access to the running app can open any journal by ID. Provider review is done by showing the screen during a visit. Use fictional data when recording or sharing the demo.

For frontend development, run `npm start` in one terminal and `npm run dev` in another. Open the URL Vite prints. Vite proxies API calls to port 3000. The SQLite file lives at `data/healthtrack.sqlite` by default. Set `DATABASE_PATH` to use a separate file.

## How it works

- **Storage**. SQLite stores each entry with its patient ID, description, integer severity, and UTC timestamp. An index on patient ID, timestamp, and ID supports ordered lookups. The ID breaks ties when two entries arrive in the same millisecond.
- **Validation**. Express trims the description and validates its length and severity before inserting. The form checks required fields and keeps the draft after network or server errors so the patient can retry.
- **Trend**. The chart groups entries into the current UTC day and the previous 29 UTC days. Each point is the arithmetic mean for that day. Days without logs appear as gaps. The average severity card averages individual entries over the same window.
- **Navigation**. The active patient appears above the dashboard. Opening another patient loads that journal separately. The history table puts the oldest entries first.

## API

| Method and path | Response |
| --- | --- |
| `POST /api/symptoms` | Accepts JSON with `patientId`, `description`, and integer `severity` from 1 to 10. Returns `201` with `message` and `log`, or `400` with a validation message. The server assigns the timestamp. |
| `GET /api/patients/:patientId/symptoms` | Returns `200` with `{ "logs": [...] }` ordered by ascending timestamp and ID. An unused patient ID returns an empty list. |

```sh
curl http://127.0.0.1:3000/api/symptoms \
  -H 'Content-Type: application/json' \
  -d '{"patientId":"demo","description":"Headache after breakfast","severity":4}'
curl http://127.0.0.1:3000/api/patients/demo/symptoms
```

## Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to use an installed Chromium executable. The API tests reopen a temporary SQLite database to verify persistence, five distinct timestamps, ordering, patient isolation, and validation. The trend test checks date boundaries, gaps, and averages. Playwright checks the built app with an in-memory database, exercises successful saves and both server and network failures, checks the plotted daily average and history, reloads the app, switches patients, and checks the mobile layout for horizontal overflow.

## Demo

See [DEMO.md](DEMO.md) for a screen-share walkthrough and a short code tour.

## AI usage

OpenAI Codex helped implement the SQLite model, Express API, React dashboard, trend chart, automated tests, and documentation. Codex verified the production build and ran the API, trend, and Chromium tests. The tests use fictional data.
