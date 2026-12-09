import { openDatabase } from './db.js';

const db = openDatabase(process.env.DATABASE_PATH ?? 'data/healthtrack-demo.sqlite');
const rows = [
  [12, 'Mild headache after a long workday', 3],
  [10, 'Fatigue in the afternoon', 5],
  [9, 'Headache and light sensitivity', 6],
  [7, 'Restless sleep', 4],
  [6, 'Headache after waking up', 7],
  [5, 'Neck stiffness in the evening', 5],
  [3, 'Tiredness after a walk', 3],
  [2, 'Mild pressure around the eyes', 4],
  [1, 'Brief tension headache', 2],
];
const insert = db.prepare('INSERT INTO symptom_logs (patientId, description, severity, timestamp) VALUES (?, ?, ?, ?)');
db.exec('BEGIN IMMEDIATE');
try {
  if (db.prepare('SELECT 1 FROM symptom_logs WHERE patientId = ? LIMIT 1').get('demo')) {
    console.log('The demo patient already has entries.');
  } else {
    for (const [daysAgo, description, severity] of rows) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - daysAgo);
      date.setUTCHours(10, 0, 0, 0);
      insert.run('demo', description, severity, date.toISOString());
    }
    console.log('Added nine fictional entries for patient demo.');
  }
  db.exec('COMMIT');
} finally {
  db.close();
}
