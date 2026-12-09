import { Router } from 'express';
import { requireRole, validText } from './auth.js';

const now = () => new Date().toISOString();
const missing = (res) => res.status(404).json({ message: 'That record is unavailable.' });

export function createCareRouter(db) {
  const router = Router();
  const patient = requireRole('patient');
  const doctor = requireRole('doctor');
  router.use(requireRole());

  const directory = db.prepare(`
    SELECT d.id, d.name, d.specialty, d.workplace, d.bio, c.status
    FROM users d LEFT JOIN connections c ON c.doctorId = d.id AND c.patientId = ?
    WHERE d.role = 'doctor' ORDER BY d.name COLLATE NOCASE, d.id
  `);
  const isDoctor = db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'doctor'");
  const connect = db.prepare(`
    INSERT INTO connections (patientId, doctorId, createdAt) VALUES (?, ?, ?)
    ON CONFLICT(patientId, doctorId) DO NOTHING RETURNING id, status
  `);
  const connections = db.prepare(`
    SELECT c.id, c.status, c.createdAt, p.name AS patientName,
           d.name AS doctorName, d.specialty, d.workplace
    FROM connections c
    JOIN users p ON p.id = c.patientId JOIN users d ON d.id = c.doctorId
    WHERE c.patientId = ? OR c.doctorId = ?
    ORDER BY c.id DESC
  `);
  const decide = db.prepare(`
    UPDATE connections SET status = ?
    WHERE id = ? AND doctorId = ? AND status = 'pending' RETURNING status
  `);
  const saveHistory = db.prepare('UPDATE users SET medicalHistory = ? WHERE id = ?');
  const ownedConnection = db.prepare("SELECT id FROM connections WHERE id = ? AND patientId = ? AND status = 'accepted'");
  const ownedSymptom = db.prepare('SELECT id FROM symptom_logs WHERE id = ? AND patientId = ?');
  const addShare = db.prepare(`
    INSERT INTO shares (connectionId, title, note, medicalHistory, createdAt)
    VALUES (?, ?, ?, ?, ?) RETURNING id
  `);
  const addSymptom = db.prepare('INSERT INTO shared_symptoms VALUES (?, ?)');
  const listShares = db.prepare(`
    SELECT s.id, s.title, s.createdAt, p.name AS patientName, d.name AS doctorName,
           (SELECT COUNT(*) FROM replies r WHERE r.shareId = s.id) AS replyCount
    FROM shares s JOIN connections c ON c.id = s.connectionId
    JOIN users p ON p.id = c.patientId JOIN users d ON d.id = c.doctorId
    WHERE c.id = ? AND c.status = 'accepted' AND (c.patientId = ? OR c.doctorId = ?)
    ORDER BY s.id DESC
  `);
  const connectionSymptoms = db.prepare(`
    SELECT DISTINCT l.id, l.severity, l.timestamp FROM symptom_logs l
    JOIN shared_symptoms ss ON ss.symptomId = l.id JOIN shares s ON s.id = ss.shareId
    WHERE s.connectionId = ? AND l.timestamp >= ?
    ORDER BY l.timestamp, l.id
  `);
  const readableConnection = db.prepare(`
    SELECT 1 FROM connections WHERE id = ? AND status = 'accepted' AND (patientId = ? OR doctorId = ?)
  `);
  const readableShare = db.prepare(`
    SELECT s.*, p.name AS patientName, d.name AS doctorName
    FROM shares s JOIN connections c ON c.id = s.connectionId
    JOIN users p ON p.id = c.patientId JOIN users d ON d.id = c.doctorId
    WHERE s.id = ? AND c.status = 'accepted' AND (c.patientId = ? OR c.doctorId = ?)
  `);
  const shareSymptoms = db.prepare(`
    SELECT l.id, l.description, l.severity, l.timestamp
    FROM shared_symptoms ss JOIN symptom_logs l ON l.id = ss.symptomId
    WHERE ss.shareId = ? ORDER BY l.timestamp, l.id
  `);
  const shareReplies = db.prepare(`
    SELECT r.id, r.body, r.createdAt, u.name, u.role
    FROM replies r JOIN users u ON u.id = r.authorId WHERE r.shareId = ? ORDER BY r.id
  `);
  const reply = db.prepare('INSERT INTO replies (shareId, authorId, body, createdAt) VALUES (?, ?, ?, ?)');

  router.get('/doctors', patient, (req, res) => res.json({ doctors: directory.all(req.user.id) }));
  router.get('/connections', (req, res) => res.json({ connections: connections.all(req.user.id, req.user.id) }));

  router.post('/connections', patient, (req, res) => {
    const { doctorId } = req.body ?? {};
    if (typeof doctorId !== 'string' || !isDoctor.get(doctorId)) return missing(res);
    const connection = connect.get(req.user.id, doctorId, now());
    if (!connection) return res.status(409).json({ message: 'You’ve already requested a connection with this doctor.' });
    res.status(201).json({ connection });
  });

  router.put('/connections/:id', doctor, (req, res) => {
    const { status } = req.body ?? {};
    if (!['accepted', 'declined'].includes(status)) return res.status(400).json({ message: 'Accept or decline the request.' });
    const connection = decide.get(status, req.params.id, req.user.id);
    if (!connection) return missing(res);
    res.json({ connection });
  });

  router.put('/medical-history', patient, (req, res) => {
    const { medicalHistory } = req.body ?? {};
    if (!validText(medicalHistory, 0, 2000)) return res.status(400).json({ message: 'Medical history can contain up to 2,000 characters.' });
    saveHistory.run(medicalHistory.trim(), req.user.id);
    res.json({ medicalHistory: medicalHistory.trim(), message: 'Medical history saved.' });
  });

  router.get('/connections/:id/shares', (req, res) => {
    if (!readableConnection.get(req.params.id, req.user.id, req.user.id)) return missing(res);
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - 29);
    res.json({
      shares: listShares.all(req.params.id, req.user.id, req.user.id),
      trend: connectionSymptoms.all(req.params.id, start.toISOString()),
    });
  });

  router.post('/connections/:id/shares', patient, (req, res) => {
    const connection = ownedConnection.get(req.params.id, req.user.id);
    if (!connection) return missing(res);
    const { title, note = '', includeHistory = false, symptomIds = [] } = req.body ?? {};
    if (!validText(title, 1, 120) || !validText(note, 0, 2000) || typeof includeHistory !== 'boolean'
      || !Array.isArray(symptomIds) || symptomIds.length > 50 || symptomIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
      return res.status(400).json({ message: 'Add a title, keep notes under 2,000 characters, and select up to 50 symptoms.' });
    }
    const medicalHistory = includeHistory ? req.user.medicalHistory : '';
    if (!note.trim() && !medicalHistory && !symptomIds.length) {
      return res.status(400).json({ message: 'Include symptoms, medical history, or a health note to share.' });
    }
    const selected = [...new Set(symptomIds)];
    if (selected.some((id) => !ownedSymptom.get(id, `account:${req.user.id}`))) return missing(res);
    db.exec('BEGIN IMMEDIATE');
    try {
      const { id } = addShare.get(connection.id, title.trim(), note.trim(), medicalHistory, now());
      for (const symptomId of selected) addSymptom.run(id, symptomId);
      db.exec('COMMIT');
      res.status(201).json({ id, message: 'Health update sent.' });
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });

  router.get('/shares/:id', (req, res) => {
    const share = readableShare.get(req.params.id, req.user.id, req.user.id);
    if (!share) return missing(res);
    res.json({ share, symptoms: shareSymptoms.all(share.id), replies: shareReplies.all(share.id) });
  });

  router.post('/shares/:id/replies', (req, res) => {
    const share = readableShare.get(req.params.id, req.user.id, req.user.id);
    if (!share) return missing(res);
    const { body } = req.body ?? {};
    if (!validText(body, 1, 2000)) return res.status(400).json({ message: 'Enter a reply of up to 2,000 characters.' });
    reply.run(share.id, req.user.id, body.trim(), now());
    res.status(201).json({ replies: shareReplies.all(share.id) });
  });

  return router;
}
