# Screen-share demo

Record a single narrated walkthrough with your webcam on. Aim for about five minutes. Keep the final video under 10 minutes and at or below 250 MB. Use only fictional data.

1. **0:00–0:45 · Open the dashboard.** Use the README setup commands with `npm run seed`. Show the `demo` patient, the history with at least five distinct timestamps, and the metrics.
2. **0:45–1:40 · Save and validate.** Submit with an empty description to show the inline message. Add a description without a severity to show the required selection. Pick a severity and save. Point out the success message and the entry at the bottom of the table. Reload to show it persists. For API validation, repeat the README curl example with severity 11 and show the error response.
3. **1:40–2:30 · Simulate a failure.** Open DevTools → Network and set the connection to Offline. Enter a symptom and a severity, then click Save. Show the error and point out that the draft is still there. Restore the connection and save. Compare the two severities logged today with the average at today’s chart point.
4. **2:30–3:10 · Show patient isolation.** Open a new patient ID and point out the empty history. Switch to `demo` and show the saved entries again. Explain that a patient can show the history and chart to their clinician.
5. **3:10–4:40 · Walk through the code.** In `server/db.js`, show the severity constraint and patient/timestamp index. In `server/app.js`, show how the POST validates input and how the GET orders rows. In `src/trends.js`, explain how UTC dates group observations and how the average is calculated. In `src/main.jsx`, show where failed submissions display feedback while keeping the draft.
