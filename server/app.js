import express from 'express';
import { resolve } from 'node:path';
import { mountAuth } from './auth.js';
import { createCareRouter } from './care.js';

const validPatientId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);

function journalKey(req, res, allowDemo, id) {
  if (req.user?.role === 'patient' && (id === undefined || id === req.user.id)) return `account:${req.user.id}`;
  if (req.user) {
    res.status(403).json({ message: 'Open your own patient journal to continue.' });
    return null;
  }
  if (!allowDemo) {
    res.status(401).json({ message: 'Sign in to open a patient journal.' });
    return null;
  }
  if (!validPatientId(id)) {
    res.status(400).json({ message: 'Enter a valid demo journal ID.' });
    return null;
  }
  return id === 'demo' ? 'demo' : `demo:${id}`;
}

export function createApp(db, { serveFrontend = false, allowDemo = false, secureCookies = false } = {}) {
  const app = express();
  app.use('/api', express.json({ limit: '24kb' }));
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
      return res.status(415).json({ message: 'Send a JSON request.' });
    }
    next();
  });
  mountAuth(app, db, { allowDemo, secureCookies });
  app.use('/api/care', createCareRouter(db));

  const insert = db.prepare(`
    INSERT INTO symptom_logs (patientId, description, severity, timestamp)
    VALUES (?, ?, ?, ?) RETURNING *
  `);
  const history = db.prepare(`
    SELECT * FROM symptom_logs WHERE patientId = ? ORDER BY timestamp ASC, id ASC
  `);

  app.post('/api/symptoms', (req, res) => {
    const { patientId, description, severity } = req.body ?? {};
    const key = journalKey(req, res, allowDemo, patientId);
    if (!key) return;
    if (typeof description !== 'string' || !description.trim() || description.trim().length > 500) {
      return res.status(400).json({ message: 'Enter a symptom description between 1 and 500 characters.' });
    }
    if (!Number.isInteger(severity) || severity < 1 || severity > 10) {
      return res.status(400).json({ message: 'Severity must be a whole number from 1 to 10.' });
    }
    const row = insert.get(key, description.trim(), severity, new Date().toISOString());
    res.status(201).json({ message: 'Symptom logged successfully.', log: { ...row, patientId: req.user?.id ?? patientId } });
  });

  app.get('/api/patients/:patientId/symptoms', (req, res) => {
    const { patientId } = req.params;
    const key = journalKey(req, res, allowDemo, patientId);
    if (key) res.json({ logs: history.all(key).map((row) => ({ ...row, patientId })) });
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
