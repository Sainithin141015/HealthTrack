export function initializeCare(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor')),
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL DEFAULT '',
      workplace TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      medicalHistory TEXT NOT NULL DEFAULT ''
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      tokenHash TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
    CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY,
      patientId TEXT NOT NULL REFERENCES users(id),
      doctorId TEXT NOT NULL REFERENCES users(id),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'declined')),
      createdAt TEXT NOT NULL,
      UNIQUE(patientId, doctorId)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS connections_doctor ON connections(doctorId, status);
    CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY,
      connectionId INTEGER NOT NULL REFERENCES connections(id),
      title TEXT NOT NULL,
      note TEXT NOT NULL,
      medicalHistory TEXT NOT NULL,
      createdAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS shares_connection ON shares(connectionId, id);
    CREATE TABLE IF NOT EXISTS shared_symptoms (
      shareId INTEGER NOT NULL REFERENCES shares(id),
      symptomId INTEGER NOT NULL REFERENCES symptom_logs(id),
      PRIMARY KEY (shareId, symptomId)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS replies (
      id INTEGER PRIMARY KEY,
      shareId INTEGER NOT NULL REFERENCES shares(id),
      authorId TEXT NOT NULL REFERENCES users(id),
      body TEXT NOT NULL,
      createdAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS replies_share ON replies(shareId, id);
  `);
}
