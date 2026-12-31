import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderCheck,
  Download,
  Clock,
  XCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  BookOpen,
} from 'lucide-react';
import { api, buildMaterialPdfUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UpiCheckoutModal from '../components/UpiCheckoutModal';

export default function MyLibraryPage() {
  const { user, setAuthModalOpen } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [retryMaterial, setRetryMaterial] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await api.getMyOrders();
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <FolderCheck className="mx-auto h-12 w-12 text-blue-900" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">Your Unlocked Library</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Login karein taaki aapke kharide hue Notes, Solved PYQs aur Pending UPI orders dikh
            sakein.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
          >
            <LogIn className="h-4 w-4" />
            Login / Sign Up
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Library & Orders</h1>
          <p className="text-xs text-slate-500">
            Logged in as <strong>{user.name}</strong> ({user.email})
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <BookOpen className="h-4 w-4" />
          Browse More Notes
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-blue-900" />
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-bold text-slate-700">Abhi aapne koi Paid material order nahi kiya hai.</p>
          <p className="mt-1 text-xs text-slate-500">
            Free PYQs aap bina order ke directly home page se download kar sakte hain!
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white"
          >
            Explore BTEUP Materials
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    {order.order_code}
                  </span>
                  {order.status === 'approved' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Unlocked
                    </span>
                  )}
                  {order.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Clock className="h-3 w-3" /> Pending Admin Verification
                    </span>
                  )}
                  {order.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                      <XCircle className="h-3 w-3" /> Rejected
                    </span>
                  )}
                </div>

                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {order.material_title_snapshot}
                </h3>
                <div className="mt-1 text-xs text-slate-500">
                  Amount: <strong>₹{order.amount_inr}</strong>
                  {order.utr_number ? ` • UTR: ${order.utr_number}` : ' • UTR not submitted yet'}
                </div>
                {order.admin_note && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    Admin Note: {order.admin_note}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {order.status === 'approved' && order.material_id && (
                  <a
                    href={buildMaterialPdfUrl(order.material_id, { download: true })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    Download PDF
                  </a>
                )}

                {order.status !== 'approved' && order.material_id && !order.utr_number && (
                  <button
                    type="button"
                    onClick={() =>
                      setRetryMaterial({
                        id: order.material_id,
                        title: order.material_title_snapshot,
                        price_inr: order.amount_inr,
                        branch: order.branch || 'BTEUP',
                        semester: order.semester || 1,
                      })
                    }
                    className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    Complete UPI Payment
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {retryMaterial && (
        <UpiCheckoutModal
          material={retryMaterial}
          onClose={() => setRetryMaterial(null)}
          onSuccess={loadOrders}
        />
      )}
    </main>
  );
}
