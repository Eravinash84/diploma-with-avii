import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Eye,
  Lock,
  CheckCircle2,
  Clock,
  FileText,
  BookOpen,
  Loader2,
} from 'lucide-react';
import { api, buildMaterialPdfUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdSlot from '../components/AdSlot';
import PdfViewerModal from '../components/PdfViewerModal';
import UpiCheckoutModal from '../components/UpiCheckoutModal';

export default function MaterialDetailPage() {
  const { slug } = useParams();
  const { user, setAuthModalOpen } = useAuth();
  const [material, setMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewerState, setViewerState] = useState({ open: false, isPreview: false });
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getMaterialDetail(slug);
      setMaterial(data.material);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, user?.id]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-900" />
      </div>
    );
  }

  if (error || !material) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-2xl border border-red-200 bg-white p-6 text-center">
          <p className="text-sm font-bold text-red-700">{error || 'Material not found'}</p>
          <Link to="/" className="mt-3 inline-block text-xs font-bold text-blue-900 underline">
            Back to All Study Materials
          </Link>
        </div>
      </main>
    );
  }

  const isPending = material.is_paid && !material.has_access && material.order_status === 'pending';

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Materials
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-900">
            {material.branch}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
            Semester {material.semester}
          </span>
          {material.subject_code && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-600">
              Code: {material.subject_code}
            </span>
          )}
          {material.exam_year && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {material.exam_year}
            </span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          {material.title}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {material.description || `${material.subject_name} study material for BTEUP students.`}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-4">
          <div>
            <div className="text-slate-400">Subject</div>
            <div className="mt-0.5 font-bold text-slate-800">{material.subject_name}</div>
          </div>
          <div>
            <div className="text-slate-400">Pages</div>
            <div className="mt-0.5 font-bold text-slate-800">{material.total_pages} pages</div>
          </div>
          <div>
            <div className="text-slate-400">Downloads</div>
            <div className="mt-0.5 font-bold text-slate-800">{material.downloads_count}</div>
          </div>
          <div>
            <div className="text-slate-400">Access</div>
            <div className="mt-0.5 font-bold text-emerald-700">
              {material.is_paid ? `₹${material.price_inr} (One-time)` : '100% Free'}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {material.has_access ? (
            <>
              <button
                type="button"
                onClick={() => setViewerState({ open: true, isPreview: false })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-100"
              >
                <BookOpen className="h-4 w-4" />
                Read Online
              </button>
              <a
                href={buildMaterialPdfUrl(material.id, { download: true })}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </a>
              {material.is_paid && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Purchased & Unlocked
                </span>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setViewerState({ open: true, isPreview: true })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                <Eye className="h-4 w-4" />
                Free Sample Preview
              </button>

              {isPending ? (
                <Link
                  to="/library"
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-100 px-5 py-3 text-sm font-bold text-amber-900"
                >
                  <Clock className="h-4 w-4" />
                  UPI Verification Pending
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setAuthModalOpen(true);
                    } else {
                      setCheckoutOpen(true);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-sm hover:bg-amber-400"
                >
                  <Lock className="h-4 w-4" />
                  Unlock Full PDF — ₹{material.price_inr}
                </button>
              )}
            </>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
          <FileText className="h-4 w-4 text-slate-400" />
          <span>File: {material.original_filename}</span>
        </div>
      </div>

      <AdSlot className="mt-6" />

      {viewerState.open && (
        <PdfViewerModal
          material={material}
          isPreviewOnly={viewerState.isPreview}
          onClose={() => setViewerState({ open: false, isPreview: false })}
          onUnlockClick={() => {
            if (!user) setAuthModalOpen(true);
            else setCheckoutOpen(true);
          }}
        />
      )}

      {checkoutOpen && (
        <UpiCheckoutModal
          material={material}
          onClose={() => setCheckoutOpen(false)}
          onSuccess={loadDetail}
        />
      )}
    </main>
  );
}
