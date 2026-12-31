const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const config = require('../config');
const { getDb, getSettingsMap, setSettings } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { createPreviewPdf, safeUnlink } = require('../utils/pdfHelper');

const router = express.Router();
router.use(requireAdmin);

function slugify(text) {
  const base = String(text || 'material')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
  return `${base || 'bteup-material'}-${Date.now().toString(36)}`;
}

function resolveAbsPath(relPath) {
  if (!relPath) return '';
  return path.isAbsolute(relPath) ? relPath : path.join(config.rootDir, relPath);
}

const materialStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.materialsDir),
  filename: (_req, file, cb) => {
    const safeName = String(file.originalname || 'document.pdf')
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-');
    cb(null, `${Date.now()}-${safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`}`);
  },
});

const uploadPdf = multer({
  storage: materialStorage,
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      String(file.originalname || '').toLowerCase().endsWith('.pdf');
    if (isPdf) return cb(null, true);
    return cb(new Error('Only PDF files are allowed.'));
  },
});

router.get('/stats', (_req, res) => {
  try {
    const db = getDb();
    const materialsStats = db
      .prepare(
        `SELECT
           COUNT(*) AS totalMaterials,
           SUM(CASE WHEN is_paid = 0 THEN 1 ELSE 0 END) AS freeMaterials,
           SUM(CASE WHEN is_paid = 1 THEN 1 ELSE 0 END) AS paidMaterials,
           COALESCE(SUM(downloads_count), 0) AS totalDownloads,
           COALESCE(SUM(views_count), 0) AS totalViews
         FROM materials`
      )
      .get();

    const orderStats = db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingOrders,
           SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approvedOrders,
           COALESCE(SUM(CASE WHEN status = 'approved' THEN amount_inr ELSE 0 END), 0) AS totalRevenueInr
         FROM orders`
      )
      .get();

    const totalStudents = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'")
      .get().count;

    return res.json({
      stats: {
        ...materialsStats,
        ...orderStats,
        totalStudents,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Could not load admin stats.', details: err.message });
  }
});

router.get('/materials', (_req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM materials ORDER BY created_at DESC, id DESC').all();
    return res.json({
      materials: rows.map((r) => ({
        ...r,
        is_paid: Boolean(r.is_paid),
        is_published: Boolean(r.is_published),
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Could not load materials list.', details: err.message });
  }
});

router.post('/materials', uploadPdf.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a PDF file to upload.' });
    }

    const {
      title,
      description,
      category,
      branch,
      semester,
      subject_code,
      subject_name,
      exam_year,
      is_paid,
      price_inr,
      original_price_inr,
      is_published,
    } = req.body || {};

    if (!title || !category || !branch || !semester || !subject_name) {
      safeUnlink(req.file.path);
      return res.status(400).json({
        error: 'Title, category, branch, semester, and subject name are required.',
      });
    }

    const paidFlag = is_paid === 'true' || is_paid === '1' || is_paid === true ? 1 : 0;
    const price = paidFlag ? Math.max(1, Number(price_inr || 0)) : 0;
    const originalPrice = paidFlag ? Math.max(price, Number(original_price_inr || price)) : 0;
    const publishedFlag =
      is_published === 'false' || is_published === '0' || is_published === false ? 0 : 1;

    const slug = slugify(title);
    let previewRelPath = '';
    let totalPages = 1;
    let previewPages = 1;

    const absPreviewPath = path.join(config.previewsDir, `preview-${slug}.pdf`);
    const previewMeta = await createPreviewPdf(req.file.path, absPreviewPath, title);
    totalPages = previewMeta.totalPages;
    previewPages = paidFlag ? previewMeta.previewPages : totalPages;

    if (paidFlag) {
      previewRelPath = path.relative(config.rootDir, absPreviewPath);
    } else {
      safeUnlink(absPreviewPath);
    }

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO materials (
           title, slug, description, category, branch, semester,
           subject_code, subject_name, exam_year, is_paid, price_inr, original_price_inr,
           file_path, preview_path, original_filename, file_size, total_pages, preview_pages, is_published
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(title).trim(),
        slug,
        String(description || '').trim(),
        String(category).trim(),
        String(branch).trim().toUpperCase(),
        Number(semester),
        String(subject_code || '').trim(),
        String(subject_name).trim(),
        String(exam_year || '').trim(),
        paidFlag,
        price,
        originalPrice,
        path.relative(config.rootDir, req.file.path),
        previewRelPath,
        req.file.originalname,
        req.file.size,
        totalPages,
        previewPages,
        publishedFlag
      );

    const created = db.prepare('SELECT * FROM materials WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      material: { ...created, is_paid: Boolean(created.is_paid), is_published: Boolean(created.is_published) },
    });
  } catch (err) {
    if (req.file) safeUnlink(req.file.path);
    return res.status(500).json({ error: 'Failed to upload material.', details: err.message });
  }
});

router.put('/materials/:id', uploadPdf.single('file'), async (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(req.params.id));
    if (!existing) {
      if (req.file) safeUnlink(req.file.path);
      return res.status(404).json({ error: 'Material not found.' });
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const paidFlag =
      body.is_paid !== undefined
        ? body.is_paid === 'true' || body.is_paid === '1' || body.is_paid === true
          ? 1
          : 0
        : existing.is_paid;
    const price = paidFlag
      ? Math.max(1, Number(body.price_inr !== undefined ? body.price_inr : existing.price_inr || 19))
      : 0;
    const originalPrice = paidFlag
      ? Math.max(price, Number(body.original_price_inr !== undefined ? body.original_price_inr : existing.original_price_inr || price))
      : 0;
    const publishedFlag =
      body.is_published !== undefined
        ? body.is_published === 'false' || body.is_published === '0' || body.is_published === false
          ? 0
          : 1
        : existing.is_published;

    let fileRelPath = existing.file_path;
    let previewRelPath = existing.preview_path;
    let originalFilename = existing.original_filename;
    let fileSize = existing.file_size;
    let totalPages = existing.total_pages;
    let previewPages = existing.preview_pages;

    if (req.file) {
      safeUnlink(resolveAbsPath(existing.file_path));
      safeUnlink(resolveAbsPath(existing.preview_path));
      fileRelPath = path.relative(config.rootDir, req.file.path);
      originalFilename = req.file.originalname;
      fileSize = req.file.size;

      const absPreviewPath = path.join(config.previewsDir, `preview-${existing.slug}.pdf`);
      const meta = await createPreviewPdf(req.file.path, absPreviewPath, title);
      totalPages = meta.totalPages;
      previewPages = paidFlag ? meta.previewPages : totalPages;
      if (paidFlag) {
        previewRelPath = path.relative(config.rootDir, absPreviewPath);
      } else {
        safeUnlink(absPreviewPath);
        previewRelPath = '';
      }
    } else if (paidFlag && !existing.preview_path) {
      const absSource = resolveAbsPath(existing.file_path);
      if (fs.existsSync(absSource)) {
        const absPreviewPath = path.join(config.previewsDir, `preview-${existing.slug}.pdf`);
        const meta = await createPreviewPdf(absSource, absPreviewPath, title);
        totalPages = meta.totalPages;
        previewPages = meta.previewPages;
        previewRelPath = path.relative(config.rootDir, absPreviewPath);
      }
    } else if (!paidFlag && existing.preview_path) {
      safeUnlink(resolveAbsPath(existing.preview_path));
      previewRelPath = '';
      previewPages = totalPages;
    }

    db.prepare(
      `UPDATE materials SET
         title = ?, description = ?, category = ?, branch = ?, semester = ?,
         subject_code = ?, subject_name = ?, exam_year = ?, is_paid = ?, price_inr = ?,
         original_price_inr = ?, file_path = ?, preview_path = ?, original_filename = ?,
         file_size = ?, total_pages = ?, preview_pages = ?, is_published = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(
      title,
      body.description !== undefined ? String(body.description).trim() : existing.description,
      body.category !== undefined ? String(body.category).trim() : existing.category,
      body.branch !== undefined ? String(body.branch).trim().toUpperCase() : existing.branch,
      body.semester !== undefined ? Number(body.semester) : existing.semester,
      body.subject_code !== undefined ? String(body.subject_code).trim() : existing.subject_code,
      body.subject_name !== undefined ? String(body.subject_name).trim() : existing.subject_name,
      body.exam_year !== undefined ? String(body.exam_year).trim() : existing.exam_year,
      paidFlag,
      price,
      originalPrice,
      fileRelPath,
      previewRelPath,
      originalFilename,
      fileSize,
      totalPages,
      previewPages,
      publishedFlag,
      existing.id
    );

    const updated = db.prepare('SELECT * FROM materials WHERE id = ?').get(existing.id);
    return res.json({
      material: { ...updated, is_paid: Boolean(updated.is_paid), is_published: Boolean(updated.is_published) },
    });
  } catch (err) {
    if (req.file) safeUnlink(req.file.path);
    return res.status(500).json({ error: 'Failed to update material.', details: err.message });
  }
});

router.delete('/materials/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(req.params.id));
    if (!existing) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    db.prepare('DELETE FROM materials WHERE id = ?').run(existing.id);
    safeUnlink(resolveAbsPath(existing.file_path));
    safeUnlink(resolveAbsPath(existing.preview_path));

    return res.json({ success: true, message: 'Material deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete material.', details: err.message });
  }
});

router.get('/orders', (req, res) => {
  try {
    const db = getDb();
    const { status } = req.query || {};
    const where = status && status !== 'ALL' ? 'WHERE o.status = ?' : '';
    const params = status && status !== 'ALL' ? [String(status)] : [];

    const orders = db
      .prepare(
        `SELECT o.*, u.name AS student_name, u.email AS student_email, u.phone AS student_phone,
                u.branch AS student_branch, u.semester AS student_semester
         FROM orders o
         JOIN users u ON o.user_id = u.id
         ${where}
         ORDER BY CASE WHEN o.status = 'pending' THEN 0 ELSE 1 END, o.created_at DESC`
      )
      .all(...params);

    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ error: 'Could not load orders.', details: err.message });
  }
});

router.get('/orders/:id/screenshot', (req, res) => {
  try {
    const db = getDb();
    const order = db.prepare('SELECT screenshot_path FROM orders WHERE id = ?').get(Number(req.params.id));
    if (!order || !order.screenshot_path) {
      return res.status(404).json({ error: 'No screenshot uploaded for this order.' });
    }
    const absPath = resolveAbsPath(order.screenshot_path);
    if (!fs.existsSync(absPath)) {
      return res.status(404).json({ error: 'Screenshot file missing.' });
    }
    return res.sendFile(absPath);
  } catch (err) {
    return res.status(500).json({ error: 'Could not open screenshot.', details: err.message });
  }
});

router.patch('/orders/:id', (req, res) => {
  try {
    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const { status, admin_note } = req.body || {};
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Use approved, rejected, or pending.' });
    }

    db.prepare(
      `UPDATE orders
       SET status = ?, admin_note = ?,
           verified_at = CASE WHEN ? IN ('approved', 'rejected') THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE id = ?`
    ).run(status, String(admin_note || '').trim(), status, order.id);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    return res.json({ order: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Could not update order.', details: err.message });
  }
});

router.get('/settings', (_req, res) => {
  try {
    const settings = getSettingsMap(getDb());
    return res.json({
      settings,
      razorpayConfigured: Boolean(config.payment.razorpayKeyId && config.payment.razorpayKeySecret),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Could not fetch settings.', details: err.message });
  }
});

router.put('/settings', (req, res) => {
  try {
    const db = getDb();
    const allowedKeys = [
      'site_name',
      'tagline',
      'upi_id',
      'upi_payee_name',
      'whatsapp_number',
      'support_email',
      'active_payment_provider',
      'ads_enabled',
      'adsense_client_id',
      'ad_slot_banner',
      'notice_banner',
    ];

    const updates = {};
    for (const key of allowedKeys) {
      if (req.body && req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.active_payment_provider === 'razorpay') {
      if (!config.payment.razorpayKeyId || !config.payment.razorpayKeySecret) {
        return res.status(400).json({
          error: 'Cannot switch to Razorpay yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env first.',
        });
      }
    }

    setSettings(db, updates);
    return res.json({ settings: getSettingsMap(db), message: 'Settings saved successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Could not save settings.', details: err.message });
  }
});

module.exports = router;
