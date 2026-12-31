const jwt = require('jsonwebtoken');
const config = require('../config');
const { getDb } = require('../db');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = db.prepare('SELECT id, name, email, phone, role, branch, semester FROM users WHERE id = ?').get(payload.sub);
    req.user = user || null;
  } catch {
    req.user = null;
  }
  return next();
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please login first.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = db.prepare('SELECT id, name, email, phone, role, branch, semester FROM users WHERE id = ?').get(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account not found. Please login again.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token. Please login again.' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    return next();
  });
}

module.exports = {
  optionalAuth,
  requireAuth,
  requireAdmin,
};
