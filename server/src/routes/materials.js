const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('../config');
const { getDb } = require('../db');
const { optionalAuth } = require('../middleware/auth');
const { getWatermarkedPdfBuffer } = require('../utils/pdfHelper');

const router = express.Router();

function resolveAbsPath(relPath) {
  if (!relPath) return '';
  return path.isAbsolute(relPath) ? relPath : path.join(config.rootDir, relPath);
}

function getUserAccessMap(db, userId) {
  const map = new Map();
  if (!userId) return map;
  const rows = db
    .prepare(
      `SELECT material_id, status
       FROM orders
       WHERE user_id = ? AND material_id IS NOT NULL
       ORDER BY id ASC`
    )
    .all(userId);
  for (const row of rows) {
    const existing = map.get(row.material_id);
    if (existing === 'approved') continue;
    map.set(row.material_id, row.status);
  }
  return map;
}

function sanitizePublicMaterial(row, reqUser, accessMap) {
  const isAdmin = reqUser && reqUser.role === 'admin';
  const orderStatus = accessMap ? accessMap.get(row.id) || null : null;
  const hasAccess = !row.is_paid || isAdmin || orderStatus === 'approved';

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    category: row.category,
    branch: row.branch,
    semester: row.semester,
    subject_code: row.subject_code,
    subject_name: row.subject_name,
    exam_year: row.exam_year,
    is_paid: Boolean(row.is_paid),
    price_inr: row.price_inr,
    original_price_inr: row.original_price_inr,
    original_filename: row.original_filename,
    file_size: row.file_size,
    total_pages: row.total_pages,
    preview_pages: row.preview_pages,
    downloads_count: row.downloads_count,
    views_count: row.views_count,
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
    has_preview: Boolean(row.preview_path) || !row.is_paid,
    has_access: hasAccess,
    order_status: orderStatus,
  };
}

router.get('/', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    const { branch, semester, category, pricing, q, sort } = req.query || {};

    const conditions = ['is_published = 1'];
    const params = [];

    if (branch && branch !== 'ALL') {
      conditions.push('branch = ?');
      params.push(String(branch).toUpperCase());
    }
    if (semester && semester !== 'ALL') {
      conditions.push('semester = ?');
      params.push(Number(semester));
    }
    if (category && category !== 'ALL') {
      conditions.push('category = ?');
      params.push(String(category));
    }
    if (pricing === 'free') {
      conditions.push('is_paid = 0');
    } else if (pricing === 'paid') {
      conditions.push('is_paid = 1');
    }
    if (q && String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      conditions.push('(title LIKE ? OR subject_name LIKE ? OR subject_code LIKE ? OR description LIKE ?)');
      params.push(like, like, like, like);
    }

    let orderBy = 'created_at DESC, id DESC';
    if (sort === 'popular') {
      orderBy = 'downloads_count DESC, views_count DESC';
    } else if (sort === 'price_asc') {
      orderBy = 'is_paid ASC, price_inr ASC, id DESC';
    }

    const sql = `SELECT * FROM materials WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`;
    const rows = db.prepare(sql).all(...params);
    const accessMap = getUserAccessMap(db, req.user ? req.user.id : null);

    return res.json({
      materials: rows.map((row) => sanitizePublicMaterial(row, req.user, accessMap)),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load materials.', details: err.message });
  }
});

router.get('/:idOrSlug', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    const { idOrSlug } = req.params;
    const isNumeric = /^\d+$/.test(idOrSlug);
    const row = isNumeric
      ? db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(idOrSlug))
      : db.prepare('SELECT * FROM materials WHERE slug = ?').get(idOrSlug);

    if (!row || (!row.is_published && (!req.user || req.user.role !== 'admin'))) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    db.prepare('UPDATE materials SET views_count = views_count + 1 WHERE id = ?').run(row.id);
    row.views_count += 1;

    const accessMap = getUserAccessMap(db, req.user ? req.user.id : null);
    return res.json({
      material: sanitizePublicMaterial(row, req.user, accessMap),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch material details.', details: err.message });
  }
});

router.get('/:id/preview', optionalAuth, (req, res) => {
  try {
    const db = getDb();
    const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(req.params.id));
    if (!row || (!row.is_published && (!req.user || req.user.role !== 'admin'))) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    const targetRel = row.is_paid && row.preview_path ? row.preview_path : row.file_path;
    const absPath = resolveAbsPath(targetRel);

    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({ error: 'Preview PDF file is missing on server.' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="preview-${row.slug}.pdf"`);
    return fs.createReadStream(absPath).pipe(res);
  } catch (err) {
    return res.status(500).json({ error: 'Could not open preview PDF.', details: err.message });
  }
});

router.get('/:id/file', optionalAuth, async (req, res) => {
  try {
    const db = getDb();
    const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(req.params.id));
    if (!row || (!row.is_published && (!req.user || req.user.role !== 'admin'))) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    if (row.is_paid) {
      if (!req.user) {
        return res.status(401).json({ error: 'Please login to access purchased PDF.' });
      }
      if (req.user.role !== 'admin') {
        const approvedOrder = db
          .prepare(
            `SELECT id FROM orders
             WHERE user_id = ? AND material_id = ? AND status = 'approved'
             LIMIT 1`
          )
          .get(req.user.id, row.id);
        if (!approvedOrder) {
          return res.status(403).json({
            error: 'Purchase required. Once your UPI payment is approved, this PDF will unlock automatically.',
          });
        }
      }
    }

    const absPath = resolveAbsPath(row.file_path);
    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({ error: 'PDF file not found on server.' });
    }

    const mode = req.query.mode === 'download' ? 'attachment' : 'inline';
    if (mode === 'attachment') {
      db.prepare('UPDATE materials SET downloads_count = downloads_count + 1 WHERE id = ?').run(row.id);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${mode}; filename="${row.slug}.pdf"`);

    if (row.is_paid && req.user && req.user.role !== 'admin') {
      const watermarkedBuffer = await getWatermarkedPdfBuffer(
        absPath,
        `${req.user.name} (${req.user.email})`
      );
      return res.send(watermarkedBuffer);
    }

    return fs.createReadStream(absPath).pipe(res);
  } catch (err) {
    return res.status(500).json({ error: 'Could not serve PDF file.', details: err.message });
  }
});

module.exports = router;
