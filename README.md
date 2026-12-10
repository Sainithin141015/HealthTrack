# HealthTrack

HealthTrack is a symptom journal with patient–doctor connections. Patients record symptoms, see changes in severity over time, and choose which records to share with a connected doctor. Doctors can review shared updates, see trends from shared entries, and reply in the conversation attached to each update.

## Run locally

Requires Node.js 24 or later.

```sh
git clone https://github.com/Sainithin141015/HealthTrack.git
cd HealthTrack
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000. Create a fictional patient account and a fictional doctor account. Use separate browser profiles or a regular window and an incognito window to keep both sessions open.

To try the sample journal as well, stop the running app and run the following commands:

```sh
npm run seed
npm run demo
```

Select **Open demo journal** to see nine fictional entries. Use the arrow to open a different sample journal by ID. The demo shows which journal is open or confirms that you already have it open. Account registration and dashboards also work in demo mode.

For frontend development, run `npm start` in one terminal and `npm run dev` in a second. Open the URL Vite prints. The Vite server proxies API requests to port 3000.

## Patient and doctor workflow

1. Register with the **Doctor** role and fill in the specialty and optional workplace and bio.
2. Register in another browser session with the **Patient** role. Open **Find a doctor**, review the profile, and request a connection. The **Care team** page shows the request status.
3. In the doctor dashboard, open **Patient connections** and accept or decline the request.
4. In the patient dashboard, log symptoms. Open the accepted connection under **Care team**, select **Share health update**, and choose the symptom entries and add any health notes or medical history you want to share.
5. In the doctor dashboard, select **View patient** and open the shared update. Review the data and use **Send reply**. Both people can keep replying in the same conversation. Use **Refresh** to check for new updates or replies.

## Key decisions

- **Patient journal**. SQLite stores descriptions, integer severity from 1 to 10, and UTC timestamps. The history query sorts oldest first and uses the entry ID to break timestamp ties. The React form preserves the draft when submission fails.
- **Trends**. The chart shows one arithmetic mean per day across the current UTC date and the preceding 29 dates. Days without entries are gaps. The doctor’s chart uses distinct entries shared with that doctor. Sharing the same entry in multiple updates counts it once.
- **Accounts**. Roles are stored on the account and checked on the server. Passwords use salted scrypt hashes. Sessions use opaque tokens in HTTP-only, same-site cookies, and the server stores only token hashes. Sessions expire after seven days, and sign-out revokes the active token.
- **Sharing**. An accepted connection enables a patient to send an update. The connection alone grants no access to the private journal. The doctor sees selected symptom entries, the patient’s note, and any medical history entered in that update. Only the two participants can open or reply to that update.
- **Local data**. Normal mode uses `data/healthtrack.sqlite`; the optional demo uses `data/healthtrack-demo.sqlite`. The server adds new tables to existing database files and preserves prior rows. Older unsigned journal IDs are not automatically linked to registered accounts. `DATABASE_PATH` overrides the database path.
- **Demo scope**. Use fictional data. Doctor registrations are self-reported, and the app binds to localhost by default. `SECURE_COOKIES=1` enables secure cookies when running behind HTTPS.

## API

Account sign-in and registration return a session cookie. Signed-in patients may read and write only their own journal. Care routes also verify the role and connection or thread membership.

| Method and path | Purpose |
| --- | --- |
| `GET /api/auth/session` | Get the current account and demo availability. |
| `POST /api/auth/register`, `/login`, `/logout` | Register or sign in by role, or sign out. |
| `POST /api/symptoms` | Submit `description` and integer `severity`; returns `201` with the saved log. Anonymous demo submissions also provide a demo `patientId`. |
| `GET /api/patients/:patientId/symptoms` | Read the signed-in patient’s journal, sorted oldest first, or a sample journal in demo mode. |
| `GET /api/care/doctors` | List doctor profiles and request statuses for a patient. |
| `GET/POST /api/care/connections` | List connections or request a doctor connection. |
| `PUT /api/care/connections/:id` | Accept or decline an incoming request as its recipient. |
| `GET/POST /api/care/connections/:id/shares` | List health updates or send a new one. |
| `GET /api/care/shares/:id` | Read a shared update and replies. |
| `POST /api/care/shares/:id/replies` | Reply to an update as one of its participants. |

## Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to use an installed Chromium executable. Automated tests cover the journal, trend math, authentication, connection decisions, explicit sharing, and authorization. Browser tests cover the demo arrow, submission failures, patient and doctor dashboards, sending selected records, and reading a reply.

## Demo

[DEMO.md](DEMO.md) contains a narrated screen-share outline and a short code tour.

## AI Usage

OpenAI Codex was used as a development assistance tool during the project. It helped with selected implementation tasks, including refining code, troubleshooting errors, suggesting improvements to the SQLite database, Express APIs, React components, dashboards, and test cases.

The overall application design, requirements, feature selection, integration, and development decisions were handled by me. I reviewed and modified AI-generated suggestions to ensure they aligned with the project requirements. I also tested the application, verified the API functionality, checked the production build, and validated the patient and doctor workflows using fictional data.
