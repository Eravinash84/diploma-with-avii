const path = require('path');
const express = require('express');
const multer = require('multer');
const config = require('../config');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const {
  generateOrderCode,
  createCheckoutSession,
  verifyRazorpaySignature,
} = require('../services/paymentService');

const router = express.Router();

const screenshotStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.screenshotsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase();
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
    cb(null, `upi-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const uploadScreenshot = multer({
  storage: screenshotStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    return cb(new Error('Only image screenshots (JPG, PNG, WEBP) are allowed.'));
  },
});

router.get('/my', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const orders = db
      .prepare(
        `SELECT o.*, m.slug AS material_slug, m.branch, m.semester, m.category, m.subject_name
         FROM orders o
         LEFT JOIN materials m ON o.material_id = m.id
         WHERE o.user_id = ?
         ORDER BY o.created_at DESC, o.id DESC`
      )
      .all(req.user.id);

    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ error: 'Could not load your orders.', details: err.message });
  }
});

router.post('/checkout', requireAuth, async (req, res) => {
  try {
    const { materialId } = req.body || {};
    if (!materialId) {
      return res.status(400).json({ error: 'materialId is required.' });
    }

    const db = getDb();
    const material = db
      .prepare('SELECT * FROM materials WHERE id = ? AND is_published = 1')
      .get(Number(materialId));

    if (!material) {
      return res.status(404).json({ error: 'Material not found.' });
    }
    if (!material.is_paid || material.price_inr <= 0) {
      return res.status(400).json({ error: 'This material is already free!' });
    }

    const alreadyApproved = db
      .prepare(
        `SELECT * FROM orders
         WHERE user_id = ? AND material_id = ? AND status = 'approved'
         LIMIT 1`
      )
      .get(req.user.id, material.id);

    if (alreadyApproved) {
      return res.json({
        alreadyUnlocked: true,
        order: alreadyApproved,
        message: 'You already own this material!',
      });
    }

    let order = db
      .prepare(
        `SELECT * FROM orders
         WHERE user_id = ? AND material_id = ? AND status = 'pending'
         ORDER BY id DESC LIMIT 1`
      )
      .get(req.user.id, material.id);

    if (!order) {
      const orderCode = generateOrderCode();
      const result = db
        .prepare(
          `INSERT INTO orders (
             order_code, user_id, material_id, material_title_snapshot, amount_inr, payment_method, status
           ) VALUES (?, ?, ?, ?, ?, 'direct_upi', 'pending')`
        )
        .run(orderCode, req.user.id, material.id, material.title, material.price_inr);
      order = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
    }

    const checkout = await createCheckoutSession({ db, order, material });
    return res.json({
      alreadyUnlocked: false,
      order,
      checkout,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not initiate checkout.' });
  }
});

router.post('/:id/submit-upi', requireAuth, uploadScreenshot.single('screenshot'), (req, res) => {
  try {
    const db = getDb();
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(Number(req.params.id), req.user.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (order.status === 'approved') {
      return res.status(400).json({ error: 'Order is already approved and unlocked.' });
    }

    const utr = String((req.body && req.body.utr_number) || '').trim().toUpperCase();
    if (utr.length < 8 || !/^[A-Z0-9-]+$/.test(utr)) {
      return res.status(400).json({
        error: 'Please enter a valid 12-digit UPI Reference / UTR number (minimum 8 characters).',
      });
    }

    const duplicateUtr = db
      .prepare('SELECT id FROM orders WHERE utr_number = ? AND id != ? AND status != ?')
      .get(utr, order.id, 'rejected');
    if (duplicateUtr) {
      return res.status(409).json({
        error: 'This UTR number is already submitted on another order. Contact admin if this is an error.',
      });
    }

    const screenshotRel = req.file
      ? path.relative(config.rootDir, req.file.path)
      : order.screenshot_path;

    db.prepare(
      `UPDATE orders
       SET utr_number = ?, screenshot_path = ?, payment_method = 'direct_upi', status = 'pending', admin_note = ''
       WHERE id = ?`
    ).run(utr, screenshotRel, order.id);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    return res.json({
      order: updated,
      message: 'Payment details submitted! Admin will verify your UTR and unlock the PDF shortly.',
    });
  } catch (err) {
    return res.status(500).json({ error: 'Could not submit UPI reference.', details: err.message });
  }
});

router.post('/:id/verify-razorpay', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(Number(req.params.id), req.user.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay verification parameters.' });
    }

    const valid = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!valid) {
      return res.status(400).json({ error: 'Invalid payment signature.' });
    }

    db.prepare(
      `UPDATE orders
       SET razorpay_order_id = ?, razorpay_payment_id = ?, payment_method = 'razorpay',
           status = 'approved', verified_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(razorpay_order_id, razorpay_payment_id, order.id);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    return res.json({ order: updated, message: 'Payment verified and material unlocked!' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Razorpay verification failed.' });
  }
});

module.exports = router;
