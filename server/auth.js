import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';

const deriveKey = promisify(scrypt);
const cookieName = 'healthtrack_session';
const lifetime = 7 * 24 * 60 * 60 * 1000;
const roles = new Set(['patient', 'doctor']);
const digest = (token) => createHash('sha256').update(token).digest('hex');
const tokenFrom = (req) => req.headers.cookie?.match(/(?:^|;\s*)healthtrack_session=([a-f0-9]{64})(?:;|$)/)?.[1];

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Sign in to continue.' });
    if (role && req.user.role !== role) return res.status(403).json({ message: 'This action is unavailable for your role.' });
    next();
  };
}

export function mountAuth(app, db, { allowDemo, secureCookies, authAttemptLimit = 30 }) {
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookies, path: '/' };
  const fields = 'id, role, name, specialty, workplace, bio, medicalHistory';
  const byId = db.prepare(`SELECT ${fields} FROM users WHERE id = ?`);
  const byEmail = db.prepare('SELECT id, role, passwordHash FROM users WHERE email = ?');
  const session = db.prepare('SELECT userId FROM sessions WHERE tokenHash = ? AND expires > ?');
  const revoke = db.prepare('DELETE FROM sessions WHERE tokenHash = ?');
  const expire = db.prepare('DELETE FROM sessions WHERE expires <= ?');
  const addSession = db.prepare('INSERT INTO sessions VALUES (?, ?, ?)');
  const register = db.prepare(`
    INSERT INTO users (id, role, email, passwordHash, name, specialty, workplace, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING
  `);
  const throttle = rateLimit({
    windowMs: 15 * 60_000,
    limit: authAttemptLimit,
    message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const token = tokenFrom(req);
    const current = token && session.get(digest(token), Date.now());
    req.user = current ? byId.get(current.userId) : null;
    next();
  });

  function startSession(req, res, userId) {
    const priorToken = tokenFrom(req);
    if (priorToken) revoke.run(digest(priorToken));
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    expire.run(now);
    addSession.run(digest(token), userId, now + lifetime);
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime });
    return byId.get(userId);
  }

  app.get('/api/auth/session', (req, res) => res.json({ user: req.user, allowDemo }));

  app.post('/api/auth/register', throttle, async (req, res) => {
    const { role, email, password, name, specialty = '', workplace = '', bio = '' } = req.body ?? {};
    if (!roles.has(role) || !validEmail(email) || !validPassword(password) || !validText(name, 2, 100)) {
      return res.status(400).json({ message: 'Choose a role, add your name and a valid email, and use a password of 10–128 characters.' });
    }
    if (role === 'doctor' && (!validText(specialty, 2, 100) || !validText(workplace, 0, 120) || !validText(bio, 0, 1000))) {
      return res.status(400).json({ message: 'Enter a specialty and check the length of your professional details.' });
    }
    const id = randomUUID();
    const salt = randomBytes(16).toString('hex');
    const key = await deriveKey(password, salt, 64);
    const result = register.run(id, role, email.trim().toLowerCase(), `${salt}:${key.toString('hex')}`, name.trim(),
      role === 'doctor' ? specialty.trim() : '', role === 'doctor' ? workplace.trim() : '', role === 'doctor' ? bio.trim() : '');
    if (!result.changes) return res.status(409).json({ message: 'This email already has an account.' });
    res.status(201).json({ user: startSession(req, res, id) });
  });

  app.post('/api/auth/login', throttle, async (req, res) => {
    const { email, password, role } = req.body ?? {};
    if (!roles.has(role) || !validEmail(email) || !validPassword(password)) {
      return res.status(400).json({ message: 'Enter your role, email, and password.' });
    }
    const user = byEmail.get(email.trim().toLowerCase());
    const [salt, hash] = user?.passwordHash.split(':') ?? ['0'.repeat(32), '0'.repeat(128)];
    const key = await deriveKey(password, salt, 64);
    if (!timingSafeEqual(key, Buffer.from(hash, 'hex')) || user?.role !== role) {
      return res.status(401).json({ message: 'The email or password does not match this role.' });
    }
    res.json({ user: startSession(req, res, user.id) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = tokenFrom(req);
    if (token) revoke.run(digest(token));
    res.clearCookie(cookieName, cookieOptions).json({ message: 'Signed out.' });
  });
}

function validEmail(email) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validPassword(password) {
  return typeof password === 'string' && password.length >= 10 && password.length <= 128;
}

export function validText(value, min, max) {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}
