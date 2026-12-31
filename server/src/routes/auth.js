const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function issueToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    branch: user.branch || 'CSE',
    semester: user.semester || 1,
    created_at: user.created_at,
  };
}

router.post('/register', (req, res) => {
  try {
    const { name, email, phone, password, branch, semester } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const db = getDb();
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = bcrypt.hashSync(String(password), 10);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, branch, semester)
         VALUES (?, ?, ?, ?, 'student', ?, ?)`
      )
      .run(
        String(name).trim(),
        normalizedEmail,
        String(phone || '').trim(),
        hash,
        String(branch || 'CSE').trim(),
        Number(semester || 1)
      );

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = issueToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed.', details: err.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = getDb();
    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(String(email).trim().toLowerCase());

    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = issueToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed.', details: err.message });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req, res) => {
  try {
    const { name, phone, branch, semester, currentPassword, newPassword } = req.body || {};
    const db = getDb();
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    let nextHash = current.password_hash;
    if (newPassword) {
      if (!currentPassword || !bcrypt.compareSync(String(currentPassword), current.password_hash)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      nextHash = bcrypt.hashSync(String(newPassword), 10);
    }

    db.prepare(
      `UPDATE users
       SET name = ?, phone = ?, branch = ?, semester = ?, password_hash = ?
       WHERE id = ?`
    ).run(
      String(name || current.name).trim(),
      phone !== undefined ? String(phone).trim() : current.phone,
      branch ? String(branch).trim() : current.branch,
      semester ? Number(semester) : current.semester,
      nextHash,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Profile update failed.', details: err.message });
  }
});

module.exports = router;
