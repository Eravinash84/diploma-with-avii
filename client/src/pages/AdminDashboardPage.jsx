import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Upload,
  Settings,
  FileText,
  IndianRupee,
  Clock,
  Download,
  Loader2,
  Eye,
  ShieldAlert,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { api, buildMaterialPdfUrl, buildScreenshotUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = {
  title: '',
  description: '',
  category: 'pyq',
  branch: 'CSE',
  semester: 3,
  subject_code: '',
  subject_name: '',
  exam_year: '2025',
  is_paid: false,
  price_inr: 29,
  original_price_inr: 59,
  is_published: true,
};

export default function AdminDashboardPage() {
  const { user, meta, refreshMeta, setAuthModalOpen } = useAuth();
  const [tab, setTab] = useState('materials');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('pending');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pdfFile, setPdfFile] = useState(null);
  const [savingMaterial, setSavingMaterial] = useState(false);

  const [settings, setSettings] = useState({});
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [screenshotModalOrder, setScreenshotModalOrder] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: '', text: '' }), 4500);
  };

  const loadAll = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const [statsRes, matRes, ordRes, setRes] = await Promise.all([
        api.adminGetStats(),
        api.adminGetMaterials(),
        api.adminGetOrders(orderFilter),
        api.adminGetSettings(),
      ]);
      setStats(statsRes.stats);
      setMaterials(matRes.materials || []);
      setOrders(ordRes.orders || []);
      setSettings(setRes.settings || {});
      setRazorpayReady(Boolean(setRes.razorpayConfigured));
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [user, orderFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">Admin Login Required</h1>
          <p className="mt-1 text-sm text-slate-500">
            PYQs upload, delete, aur UPI payments approve karne ke liye Admin account se login
            karein.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-5 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white"
          >
            Login as Admin
          </button>
        </div>
      </main>
    );
  }

  if (user.role !== 'admin') {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-3xl border border-red-200 bg-white p-8">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-500" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">Access Restricted</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ye page sirf Website Admin ke liye hai. Aap abhi student account se logged in hain.
          </p>
        </div>
      </main>
    );
  }

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPdfFile(null);
    setFormOpen(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description || '',
      category: item.category,
      branch: item.branch,
      semester: item.semester,
      subject_code: item.subject_code || '',
      subject_name: item.subject_name,
      exam_year: item.exam_year || '',
      is_paid: Boolean(item.is_paid),
      price_inr: item.price_inr || 29,
      original_price_inr: item.original_price_inr || 59,
      is_published: Boolean(item.is_published),
    });
    setPdfFile(null);
    setFormOpen(true);
  };

  const handleSaveMaterial = async (e) => {
    e.preventDefault();
    if (!editingId && !pdfFile) {
      showToast('error', 'Please select a PDF file to upload.');
      return;
    }

    setSavingMaterial(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (pdfFile) {
        fd.append('file', pdfFile);
      }

      if (editingId) {
        await api.adminUpdateMaterial(editingId, fd);
        showToast('success', 'Material updated successfully!');
      } else {
        await api.adminCreateMaterial(fd);
        showToast('success', 'New BTEUP PDF uploaded & published!');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSavingMaterial(false);
    }
  };

  const handleDeleteMaterial = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? Ye PDF server se permanently hat jayega.`)) {
      return;
    }
    try {
      await api.adminDeleteMaterial(item.id);
      showToast('success', 'Material deleted.');
      await loadAll();
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const handleOrderAction = async (order, status) => {
    let adminNote = '';
    if (status === 'rejected') {
      const input = window.prompt('Reason for rejection (optional):', 'UTR not matched in bank');
      if (input === null) return;
      adminNote = input;
    }
    try {
      await api.adminUpdateOrder(order.id, { status, admin_note: adminNote });
      showToast(
        'success',
        status === 'approved'
          ? `Order ${order.order_code} approved & PDF unlocked!`
          : `Order ${order.order_code} rejected.`
      );
      await loadAll();
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.adminSaveSettings(settings);
      await refreshMeta();
      showToast('success', 'Website, UPI & Ad settings saved!');
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Control Center</h1>
          <p className="text-xs text-slate-500">
            Upload, Edit, Delete PYQs & Notes • Verify Student UPI Payments • Configure Ads
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          Upload PYQ / Notes
        </button>
      </div>

      {feedback.text && (
        <div
          className={`mb-4 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Total PDFs</span>
              <FileText className="h-4 w-4 text-blue-900" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalMaterials}</div>
            <div className="text-[11px] text-slate-500">
              {stats.freeMaterials} Free • {stats.paidMaterials} Paid
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Downloads</span>
              <Download className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalDownloads}</div>
            <div className="text-[11px] text-slate-500">{stats.totalStudents} registered students</div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
              <span>Pending UPI Checks</span>
              <Clock className="h-4 w-4 text-amber-700" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-amber-950">{stats.pendingOrders}</div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="text-[11px] font-bold text-amber-900 underline"
            >
              Verify now →
            </button>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>Approved Revenue</span>
              <IndianRupee className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-950">
              ₹{stats.totalRevenueInr}
            </div>
            <div className="text-[11px] text-emerald-700">{stats.approvedOrders} paid unlocks</div>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('materials')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'materials' ? 'bg-blue-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Manage PDFs ({materials.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'orders' ? 'bg-blue-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Verify UPI Payments
          {stats?.pendingOrders > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
              {stats.pendingOrders}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'settings' ? 'bg-blue-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          UPI, Razorpay & AdSense Settings
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-8 w-8 animate-spin text-blue-900" />
        </div>
      ) : tab === 'materials' ? (
        <div className="space-y-3">
          {materials.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      item.is_paid ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.is_paid ? `Paid ₹${item.price_inr}` : 'Free'}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {item.branch} • Sem {item.semester}
                  </span>
                  {!item.is_published && (
                    <span className="rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      Hidden Draft
                    </span>
                  )}
                </div>
                <h3 className="mt-1 truncate text-sm font-bold text-slate-900 sm:text-base">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {item.subject_name} {item.subject_code ? `(${item.subject_code})` : ''} •{' '}
                  {item.total_pages} pages • {item.downloads_count} downloads
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={buildMaterialPdfUrl(item.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View
                </a>
                <button
                  type="button"
                  onClick={() => openEditForm(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMaterial(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'orders' ? (
        <div>
          <div className="mb-4 flex flex-wrap gap-2">
            {['pending', 'approved', 'rejected', 'ALL'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${
                  orderFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No {orderFilter === 'ALL' ? '' : orderFilter} orders found.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {ord.order_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          ord.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ord.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {ord.status}
                      </span>
                      <span className="text-sm font-extrabold text-emerald-700">
                        ₹{ord.amount_inr}
                      </span>
                    </div>

                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {ord.material_title_snapshot}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Student: <strong>{ord.student_name}</strong> ({ord.student_email}
                      {ord.student_phone ? ` • ${ord.student_phone}` : ''})
                    </div>
                    <div className="mt-1 text-xs">
                      UTR / Ref:{' '}
                      {ord.utr_number ? (
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-mono font-bold text-blue-900">
                          {ord.utr_number}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not submitted yet</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {ord.screenshot_path && (
                      <button
                        type="button"
                        onClick={() => setScreenshotModalOrder(ord)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        Screenshot
                      </button>
                    )}

                    {ord.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleOrderAction(ord, 'approved')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve & Unlock
                      </button>
                    )}

                    {ord.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleOrderAction(ord, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSaveSettings}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Website Name</label>
              <input
                type="text"
                value={settings.site_name || ''}
                onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                WhatsApp Support Number (with 91)
              </label>
              <input
                type="text"
                value={settings.whatsapp_number || ''}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Top Announcement / Notice Bar
            </label>
            <input
              type="text"
              value={settings.notice_banner || ''}
              onChange={(e) => setSettings({ ...settings, notice_banner: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-blue-950">
              Payment Settings (Direct UPI → Razorpay Upgrade Ready)
            </h3>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Active Payment Mode
                </label>
                <select
                  value={settings.active_payment_provider || 'direct_upi'}
                  onChange={(e) =>
                    setSettings({ ...settings, active_payment_provider: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="direct_upi">Direct UPI (QR + UTR)</option>
                  <option value="razorpay" disabled={!razorpayReady}>
                    Razorpay Auto {!razorpayReady ? '(Add keys in .env)' : ''}
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Your UPI ID (Direct Receive)
                </label>
                <input
                  type="text"
                  placeholder="avinash439@ptaxis"
                  value={settings.upi_id || ''}
                  onChange={(e) => setSettings({ ...settings, upi_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  UPI Payee Name
                </label>
                <input
                  type="text"
                  value={settings.upi_payee_name || ''}
                  onChange={(e) => setSettings({ ...settings, upi_payee_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Google AdSense Monetization (Optional)
              </h3>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.ads_enabled === 'true'}
                  onChange={(e) =>
                    setSettings({ ...settings, ads_enabled: e.target.checked ? 'true' : 'false' })
                  }
                  className="h-4 w-4 accent-blue-900"
                />
                Enable Ads
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  AdSense Publisher ID (ca-pub-...)
                </label>
                <input
                  type="text"
                  placeholder="ca-pub-xxxxxxxxxxxxxxxx"
                  value={settings.adsense_client_id || ''}
                  onChange={(e) => setSettings({ ...settings, adsense_client_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Banner Ad Slot ID
                </label>
                <input
                  type="text"
                  placeholder="1234567890"
                  value={settings.ad_slot_banner || ''}
                  onChange={(e) => setSettings({ ...settings, ad_slot_banner: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {savingSettings && <Loader2 className="h-4 w-4 animate-spin" />}
            Save All Settings
          </button>
        </form>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-lg font-extrabold text-slate-900">
              {editingId ? 'Edit Study Material' : 'Upload New PYQ / Notes PDF'}
            </h2>

            <form onSubmit={handleSaveMaterial} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Operating System PYQ Paper 2024 (BTEUP 4th Sem CSE)"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                  >
                    {(meta.categories || []).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Branch *</label>
                  <select
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                  >
                    {(meta.branches || []).map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Semester *</label>
                  <select
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Subject Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Operating Systems"
                    value={form.subject_name}
                    onChange={(e) => setForm({ ...form, subject_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Subject Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 208401"
                    value={form.subject_code}
                    onChange={(e) => setForm({ ...form, subject_code: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Exam Year / Edition
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2024"
                    value={form.exam_year}
                    onChange={(e) => setForm({ ...form, exam_year: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  placeholder="Short description for students (e.g., solved answers + important formulas)..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={form.is_paid}
                      onChange={(e) => setForm({ ...form, is_paid: e.target.checked })}
                      className="h-4 w-4 accent-blue-900"
                    />
                    Paid Material (Students pay via UPI to unlock)
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.is_published}
                      onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    Published (Visible to Students)
                  </label>
                </div>

                {form.is_paid && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Selling Price (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={form.price_inr}
                        onChange={(e) => setForm({ ...form, price_inr: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        MRP / Strike Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={form.original_price_inr}
                        onChange={(e) =>
                          setForm({ ...form, original_price_inr: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {editingId ? 'Replace PDF File (Optional)' : 'Upload PDF File * (Max 30 MB)'}
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-bold text-slate-700 hover:border-blue-600 hover:bg-blue-50/40">
                  <Upload className="h-4 w-4 text-blue-900" />
                  <span>{pdfFile ? pdfFile.name : 'Choose PDF File from Computer / Phone'}</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMaterial}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {savingMaterial && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? 'Update Material' : 'Upload & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {screenshotModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setScreenshotModalOrder(null)}
              className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-sm font-bold text-slate-900">
              Payment Screenshot ({screenshotModalOrder.order_code})
            </h3>
            <p className="mb-3 text-xs text-slate-500">UTR: {screenshotModalOrder.utr_number}</p>
            <img
              src={buildScreenshotUrl(screenshotModalOrder.id)}
              alt="Student UPI payment proof"
              className="max-h-[70vh] w-full rounded-xl border border-slate-200 object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
}
