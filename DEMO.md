# Screen-share demo

Record one narrated walkthrough with your webcam on. Aim for six to seven minutes and keep the file at or below 250 MB, with a maximum duration of 10 minutes. Use fictional names, symptoms, and medical history.

1. **0:00–0:40 · Set up the demo.** Build the app, run `npm run seed` and `npm run demo`, and open it in two browser sessions. Show the seeded demo journal, its 30-day trend, and at least five chronological entries with distinct timestamps. Use the arrow to open a different demo journal, then return to sign-in.
2. **0:40–1:40 · Choose roles and connect.** In one session, register as a doctor and enter a specialty, workplace, and short bio. In the other, register as a patient. Find the doctor, send a request, and show its pending status. Accept the request in the doctor session.
3. **1:40–2:50 · Log symptoms and verify validation.** In the patient journal, try saving with a blank description. Add a symptom and severity, then save it. Show that it appears at the bottom and updates the trend. Simulate a network failure with DevTools → Network → Offline, show that the draft stays in the form, restore the connection, and save. Optionally demonstrate server validation by running the command below in the terminal while demo mode is active.
4. **2:50–4:40 · Share and reply.** Save a fictional medical history. In **Care team**, select **Open conversation**, then **Share health update**. Choose one symptom, include the saved history, and send a note. In the doctor dashboard, open the patient and show the shared trend and the submitted details. Point out that the unselected symptom stays private. Send a reply from the doctor session, then click **Refresh** in the patient’s conversation to read it.
5. **4:40–6:10 · Walk through the code.** In `server/app.js` and `server/db.js`, show journal validation, ordered history, and account ownership. In `server/care.js`, show the accepted-connection and thread membership checks. Show how selected symptom IDs and optional history are saved with an update. In `src/care.jsx` and `src/trends.js`, show the share form and how the app calculates daily severity.

Optional demo-mode API validation:

```sh
curl http://127.0.0.1:3000/api/symptoms \
  -H 'Content-Type: application/json' \
  -d '{"patientId":"demo","description":"Example symptom","severity":11}'
```
