const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const config = require('./config');
const { ensureStorageDirs, generateSamplePdf, createPreviewPdf } = require('./utils/pdfHelper');

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    ensureStorageDirs();
    dbInstance = new DatabaseSync(config.dbPath);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

function closeDatabase() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}

function getSettingsMap(db = getDb()) {
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

function setSettings(db, entries) {
  const upsert = db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = CURRENT_TIMESTAMP
  `);
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      upsert.run(key, String(value));
    }
  }
}

async function initDatabase() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student', 'admin')),
      branch TEXT DEFAULT 'CSE',
      semester INTEGER DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      category TEXT NOT NULL,
      branch TEXT NOT NULL,
      semester INTEGER NOT NULL,
      subject_code TEXT DEFAULT '',
      subject_name TEXT NOT NULL,
      exam_year TEXT DEFAULT '',
      is_paid INTEGER NOT NULL DEFAULT 0,
      price_inr INTEGER NOT NULL DEFAULT 0,
      original_price_inr INTEGER NOT NULL DEFAULT 0,
      file_path TEXT NOT NULL,
      preview_path TEXT DEFAULT '',
      original_filename TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      total_pages INTEGER NOT NULL DEFAULT 1,
      preview_pages INTEGER NOT NULL DEFAULT 1,
      downloads_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      material_id INTEGER,
      material_title_snapshot TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'direct_upi',
      utr_number TEXT DEFAULT '',
      screenshot_path TEXT DEFAULT '',
      razorpay_order_id TEXT DEFAULT '',
      razorpay_payment_id TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      verified_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_materials_filter ON materials(branch, semester, category, is_paid, is_published);
    CREATE INDEX IF NOT EXISTS idx_orders_user_material ON orders(user_id, material_id, status);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);
  `);

  const defaultSettings = {
    site_name: 'Diploma with Avii',
    tagline: 'UP Polytechnic (BTEUP) PYQs, Handwritten Notes & Solved Papers',
    upi_id: config.payment.defaultUpiId,
    upi_payee_name: config.payment.defaultUpiPayeeName,
    whatsapp_number: config.payment.defaultWhatsapp,
    support_email: 'support@diplomawithavii.in',
    active_payment_provider: config.payment.provider,
    ads_enabled: 'false',
    adsense_client_id: '',
    ad_slot_banner: '',
    notice_banner: 'Diploma with Avii — BTEUP Odd & Even Semester PYQs aur Solved Notes ab ek jagah! Free PYQs download karein ya Solved Packs unlock karein.',
  };

  const insertSettingIfMissing = db.prepare(`
    INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSettingIfMissing.run(k, v);
  }

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const adminHash = bcrypt.hashSync(config.defaultAdmin.password, 10);
    const studentHash = bcrypt.hashSync('Student@123', 10);

    const insertUser = db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, branch, semester)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertUser.run(
      config.defaultAdmin.name,
      config.defaultAdmin.email.toLowerCase(),
      '9999999999',
      adminHash,
      'admin',
      'CSE',
      6
    );
    insertUser.run(
      'Demo Polytechnic Student',
      'student@bteuphub.in',
      '9876543210',
      studentHash,
      'student',
      'CSE',
      4
    );
  }

  const matCount = db.prepare('SELECT COUNT(*) AS count FROM materials').get().count;
  if (matCount === 0) {
    const seedMaterials = [
      {
        title: 'Applied Mathematics-I PYQ Paper 2024 (BTEUP)',
        slug: 'applied-mathematics-1-pyq-2024-bteup',
        description: 'Official BTEUP 1st Semester Applied Mathematics-I previous year question paper (2024) for all polytechnic branches.',
        category: 'pyq',
        branch: 'COMMON',
        semester: 1,
        subject_code: '204101',
        subject_name: 'Applied Mathematics-I',
        exam_year: '2024',
        is_paid: 0,
        price_inr: 0,
        original_price_inr: 0,
      },
      {
        title: 'Data Structures Using C - PYQ Paper 2024 (CSE/IT)',
        slug: 'data-structures-using-c-pyq-2024-cse',
        description: 'BTEUP 3rd Semester CSE/IT Data Structures Using C question paper. Free download for exam pattern practice.',
        category: 'pyq',
        branch: 'CSE',
        semester: 3,
        subject_code: '208302',
        subject_name: 'Data Structures Using C',
        exam_year: '2024',
        is_paid: 0,
        price_inr: 0,
        original_price_inr: 0,
      },
      {
        title: 'Applied Mechanics Solved PYQ Bank (2019-2024)',
        slug: 'applied-mechanics-solved-pyq-bank-2019-2024',
        description: 'Complete 5-year solved previous question papers with neat free-body diagrams and step-by-step numericals for BTEUP 2nd Sem.',
        category: 'solved_pyq',
        branch: 'ME',
        semester: 2,
        subject_code: '204203',
        subject_name: 'Applied Mechanics',
        exam_year: '2019-2024',
        is_paid: 1,
        price_inr: 29,
        original_price_inr: 69,
      },
      {
        title: 'DBMS & SQL Crisp Handwritten Notes (BTEUP 4th Sem CSE)',
        slug: 'dbms-sql-handwritten-notes-4th-sem-cse',
        description: 'Easy Hindi+English mixed exam-oriented handwritten notes covering ER diagrams, Normalization, SQL queries, and Transaction Control.',
        category: 'notes',
        branch: 'CSE',
        semester: 4,
        subject_code: '208402',
        subject_name: 'Database Management System',
        exam_year: '2025 Edition',
        is_paid: 1,
        price_inr: 39,
        original_price_inr: 99,
      },
      {
        title: 'Strength of Materials (SOM) IMP Questions & Formula Sheet',
        slug: 'som-imp-questions-formula-sheet-civil-mech',
        description: 'Most expected BTEUP exam questions, SFD/BMD solved examples, and last-night revision formula handbook.',
        category: 'imp_questions',
        branch: 'CE',
        semester: 3,
        subject_code: '207304',
        subject_name: 'Strength of Materials',
        exam_year: '2025',
        is_paid: 1,
        price_inr: 25,
        original_price_inr: 49,
      },
      {
        title: 'BTEUP Electrical Engineering 4th Sem Complete Combo Pack',
        slug: 'bteup-ee-4th-sem-complete-combo-pack',
        description: 'All subjects Solved PYQs + Short Notes + Important Questions bundle for Electrical Engineering 4th Semester.',
        category: 'combo',
        branch: 'EE',
        semester: 4,
        subject_code: 'EE-SEM4',
        subject_name: 'All 4th Sem EE Subjects',
        exam_year: '2025 Pack',
        is_paid: 1,
        price_inr: 79,
        original_price_inr: 199,
      },
    ];

    const insertMaterial = db.prepare(`
      INSERT INTO materials (
        title, slug, description, category, branch, semester,
        subject_code, subject_name, exam_year, is_paid, price_inr, original_price_inr,
        file_path, preview_path, original_filename, file_size, total_pages, preview_pages,
        downloads_count, views_count, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    for (const item of seedMaterials) {
      const fileName = `${item.slug}.pdf`;
      const absPath = path.join(config.materialsDir, fileName);
      const pdfBytes = await generateSamplePdf({
        title: item.title,
        categoryLabel: item.category.toUpperCase(),
        branch: item.branch,
        semester: item.semester,
        subjectCode: item.subject_code,
        subjectName: item.subject_name,
        examYear: item.exam_year,
        isPaid: Boolean(item.is_paid),
        priceInr: item.price_inr,
        pages: item.is_paid ? 4 : 2,
      });
      fs.writeFileSync(absPath, pdfBytes);

      let previewRelPath = '';
      let totalPages = item.is_paid ? 4 : 2;
      let previewPages = totalPages;

      if (item.is_paid) {
        const previewName = `preview-${fileName}`;
        const absPreviewPath = path.join(config.previewsDir, previewName);
        const meta = await createPreviewPdf(absPath, absPreviewPath, item.title);
        previewRelPath = path.relative(config.rootDir, absPreviewPath);
        totalPages = meta.totalPages;
        previewPages = meta.previewPages;
      }

      insertMaterial.run(
        item.title,
        item.slug,
        item.description,
        item.category,
        item.branch,
        item.semester,
        item.subject_code,
        item.subject_name,
        item.exam_year,
        item.is_paid,
        item.price_inr,
        item.original_price_inr,
        path.relative(config.rootDir, absPath),
        previewRelPath,
        fileName,
        pdfBytes.length,
        totalPages,
        previewPages,
        item.is_paid ? 14 : 86,
        item.is_paid ? 120 : 340
      );
    }
  }

  return db;
}

module.exports = {
  getDb,
  closeDatabase,
  initDatabase,
  getSettingsMap,
  setSettings,
};
