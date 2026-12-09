import express from 'express';
import { resolve } from 'node:path';

const validPatientId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);

export function createApp(db, { serveFrontend = false } = {}) {
  const app = express();
  app.use('/api', express.json({ limit: '16kb' }));

  const insert = db.prepare(`
    INSERT INTO symptom_logs (patientId, description, severity, timestamp)
    VALUES (?, ?, ?, ?) RETURNING *
  `);
  const history = db.prepare(`
    SELECT * FROM symptom_logs WHERE patientId = ? ORDER BY timestamp ASC, id ASC
  `);

  app.post('/api/symptoms', (req, res) => {
    const { patientId, description, severity } = req.body ?? {};
    if (!validPatientId(patientId)) {
      return res.status(400).json({ message: 'Enter a valid patient ID.' });
    }
    if (typeof description !== 'string' || !description.trim() || description.trim().length > 500) {
      return res.status(400).json({ message: 'Enter a symptom description between 1 and 500 characters.' });
    }
    if (!Number.isInteger(severity) || severity < 1 || severity > 10) {
      return res.status(400).json({ message: 'Severity must be a whole number from 1 to 10.' });
    }
    const log = insert.get(patientId, description.trim(), severity, new Date().toISOString());
    res.status(201).json({ message: 'Symptom logged successfully.', log });
  });

  app.get('/api/patients/:patientId/symptoms', (req, res) => {
    const { patientId } = req.params;
    if (!validPatientId(patientId)) return res.status(400).json({ message: 'Enter a valid patient ID.' });
    res.set('Cache-Control', 'no-store').json({ logs: history.all(patientId) });
  });

  app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
  if (serveFrontend) app.use(express.static(resolve('dist')));
  app.use((error, _req, res, _next) => {
    if (error.status === 400) return res.status(400).json({ message: 'Send a valid JSON request.' });
    if (error.status === 413) return res.status(413).json({ message: 'The request is too large.' });
    console.error(error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  });
  return app;
}
