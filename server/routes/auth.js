import { Router } from 'express';
import { db } from '../db.js';
import { verifyPassword } from '../utils/crypto.js';
import {
  clearSessionCookie,
  createSession,
  extractToken,
  getSessionUser,
  setSessionCookie,
} from '../middleware/auth.js';

const router = Router();

router.get('/me', (req, res) => {
  const token = extractToken(req);
  const user = getSessionUser(token);
  if (!user) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = db
    .prepare('SELECT id, name, email, role, initials, password_hash, password_salt FROM users WHERE lower(email) = ?')
    .get(email);

  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const { token } = createSession(user.id);
  setSessionCookie(res, token);

  return res.json({
    authenticated: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      initials: user.initials,
    },
  });
});

// Convenience demo session endpoint so initial load opens right into the private ledger
router.post('/demo', (_req, res) => {
  const user = db
    .prepare('SELECT id, name, email, role, initials FROM users WHERE id = ?')
    .get('user-admin');
  if (!user) {
    return res.status(404).json({ error: 'Demo user not found.' });
  }
  const { token } = createSession(user.id);
  setSessionCookie(res, token);
  return res.json({ authenticated: true, user });
});

router.post('/logout', (req, res) => {
  const token = extractToken(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

export default router;
