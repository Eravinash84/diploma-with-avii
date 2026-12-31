const fs = require('fs');
const os = require('os');
const path = require('path');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument } = require('pdf-lib');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bteup-hub-test-'));
process.env.BTEUP_DATA_DIR = path.join(tmpRoot, 'data');
process.env.BTEUP_UPLOADS_DIR = path.join(tmpRoot, 'uploads');
process.env.PORT = '0';

const { initDatabase, closeDatabase } = require('../src/db');
const { createApp } = require('../src/index');

let server;
let baseUrl;
let adminToken;
let studentToken;

async function jsonReq(urlPath, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('Diploma with Avii API end-to-end tests', () => {
  before(async () => {
    await initDatabase();
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    closeDatabase();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('returns health check and BTEUP metadata', async () => {
    const health = await jsonReq('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const meta = await jsonReq('/api/v1/public/meta');
    assert.equal(meta.status, 200);
    assert.ok(meta.data.branches.some((b) => b.code === 'CSE'));
    assert.equal(meta.data.settings.active_payment_provider, 'direct_upi');
  });

  it('authenticates admin and newly registered student', async () => {
    const adminLogin = await jsonReq('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@bteuphub.in', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');
    adminToken = adminLogin.data.token;

    const reg = await jsonReq('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Ankit Kumar',
        email: 'ankit.bteup@example.com',
        phone: '9876543211',
        password: 'Password@123',
        branch: 'CSE',
        semester: 4,
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'student');
    studentToken = reg.data.token;

    const forbidden = await jsonReq('/api/v1/admin/stats', { token: studentToken });
    assert.equal(forbidden.status, 403);
  });

  it('protects paid PDFs until Direct UPI order is approved by Admin', async () => {
    const listRes = await jsonReq('/api/v1/materials?pricing=paid', { token: studentToken });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.materials.length > 0);
    const paidItem = listRes.data.materials[0];
    assert.equal(paidItem.has_access, false);

    // Unpurchased student cannot download full paid PDF
    const blocked = await fetch(`${baseUrl}/api/v1/materials/${paidItem.id}/file`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(blocked.status, 403);

    // Free sample preview IS accessible
    const previewRes = await fetch(`${baseUrl}/api/v1/materials/${paidItem.id}/preview`);
    assert.equal(previewRes.status, 200);
    const previewBuf = Buffer.from(await previewRes.arrayBuffer());
    assert.ok(previewBuf.subarray(0, 4).toString() === '%PDF');

    // Update Admin UPI ID first and verify checkout uses it
    const saveSettings = await jsonReq('/api/v1/admin/settings', {
      method: 'PUT',
      token: adminToken,
      body: { upi_id: 'bteuptest@okicici', upi_payee_name: 'Avinash BTEUP' },
    });
    assert.equal(saveSettings.status, 200);

    // Student initiates checkout
    const checkout = await jsonReq('/api/v1/orders/checkout', {
      method: 'POST',
      token: studentToken,
      body: { materialId: paidItem.id },
    });
    assert.equal(checkout.status, 200);
    assert.equal(checkout.data.checkout.provider, 'direct_upi');
    assert.equal(checkout.data.checkout.upi.upiId, 'bteuptest@okicici');
    assert.ok(checkout.data.checkout.upi.qrDataUrl.startsWith('data:image/png;base64,'));
    const orderId = checkout.data.order.id;

    // Student submits UTR number
    const upiForm = new FormData();
    upiForm.append('utr_number', '436599887766');
    const submitUpi = await jsonReq(`/api/v1/orders/${orderId}/submit-upi`, {
      method: 'POST',
      token: studentToken,
      body: upiForm,
    });
    assert.equal(submitUpi.status, 200);
    assert.equal(submitUpi.data.order.utr_number, '436599887766');
    assert.equal(submitUpi.data.order.status, 'pending');

    // Admin approves order
    const approve = await jsonReq(`/api/v1/admin/orders/${orderId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.data.order.status, 'approved');

    // Now student can download the watermarked full PDF!
    const unlockedRes = await fetch(
      `${baseUrl}/api/v1/materials/${paidItem.id}/file?mode=download`,
      { headers: { Authorization: `Bearer ${studentToken}` } }
    );
    assert.equal(unlockedRes.status, 200);
    const fullBuf = Buffer.from(await unlockedRes.arrayBuffer());
    assert.ok(fullBuf.subarray(0, 4).toString() === '%PDF');
  });

  it('supports Admin PDF upload, edit, and delete lifecycle', async () => {
    const pdfDoc = await PDFDocument.create();
    const page1 = pdfDoc.addPage([400, 400]);
    page1.drawText('BTEUP Test PDF Page 1');
    const page2 = pdfDoc.addPage([400, 400]);
    page2.drawText('BTEUP Test PDF Page 2');
    const pdfBytes = await pdfDoc.save();

    const createForm = new FormData();
    createForm.append('title', 'Python Programming BTEUP PYQ 2025');
    createForm.append('category', 'pyq');
    createForm.append('branch', 'CSE');
    createForm.append('semester', '4');
    createForm.append('subject_name', 'Python Programming');
    createForm.append('subject_code', '208405');
    createForm.append('exam_year', '2025');
    createForm.append('is_paid', 'false');
    createForm.append(
      'file',
      new Blob([pdfBytes], { type: 'application/pdf' }),
      'python-pyq-2025.pdf'
    );

    const created = await jsonReq('/api/v1/admin/materials', {
      method: 'POST',
      token: adminToken,
      body: createForm,
    });
    assert.equal(created.status, 201);
    const matId = created.data.material.id;
    assert.equal(created.data.material.total_pages, 2);

    const editForm = new FormData();
    editForm.append('title', 'Python Programming Solved PYQ 2025');
    editForm.append('is_paid', 'true');
    editForm.append('price_inr', '19');

    const updated = await jsonReq(`/api/v1/admin/materials/${matId}`, {
      method: 'PUT',
      token: adminToken,
      body: editForm,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.material.is_paid, true);
    assert.equal(updated.data.material.price_inr, 19);

    const deleted = await jsonReq(`/api/v1/admin/materials/${matId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleted.status, 200);

    const afterDelete = await jsonReq(`/api/v1/materials/${matId}`);
    assert.equal(afterDelete.status, 404);
  });
});
