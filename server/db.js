import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { initializeCare } from './care-schema.js';

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS symptom_logs (
      id INTEGER PRIMARY KEY,
      patientId TEXT NOT NULL CHECK(length(trim(patientId)) > 0),
      description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 500),
      severity INTEGER NOT NULL CHECK(severity BETWEEN 1 AND 10),
      timestamp TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS symptom_patient_time
      ON symptom_logs(patientId, timestamp, id);
  `);
  initializeCare(db);
  return db;
}
