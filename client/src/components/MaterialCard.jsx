import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Download,
  Eye,
  Lock,
  CheckCircle2,
  Clock,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { buildMaterialPdfUrl } from '../api/client';

const CATEGORY_COLORS = {
  pyq: 'bg-blue-50 text-blue-800 border-blue-200',
  solved_pyq: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  notes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  imp_questions: 'bg-orange-50 text-orange-800 border-orange-200',
  practical: 'bg-purple-50 text-purple-800 border-purple-200',
  syllabus: 'bg-slate-100 text-slate-800 border-slate-200',
  combo: 'bg-amber-50 text-amber-900 border-amber-300',
};

const CATEGORY_NAMES = {
  pyq: 'PYQ Paper',
  solved_pyq: 'Solved PYQ',
  notes: 'Notes',
  imp_questions: 'IMP Questions',
  practical: 'Practical / Lab',
  syllabus: 'Syllabus',
  combo: 'Combo Pack',
};

function formatBytes(bytes) {
  if (!bytes) return 'PDF';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MaterialCard({ material, onPreview, onUnlock }) {
  const catStyle = CATEGORY_COLORS[material.category] || 'bg-slate-100 text-slate-800';
  const catLabel = CATEGORY_NAMES[material.category] || material.category;
  const isPending = material.is_paid && !material.has_access && material.order_status === 'pending';

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${catStyle}`}>
            {catLabel}
          </span>

          {material.is_paid ? (
            material.has_access ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" /> Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-950">
                ₹{material.price_inr}
                {material.original_price_inr > material.price_inr && (
                  <span className="text-[10px] font-medium text-amber-700 line-through">
                    ₹{material.original_price_inr}
                  </span>
                )}
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
              <Sparkles className="h-3 w-3" /> FREE
            </span>
          )}
        </div>

        <Link
          to={`/material/${material.slug}`}
          className="line-clamp-2 text-base font-bold leading-snug text-slate-900 group-hover:text-blue-900"
        >
          {material.title}
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <span className="rounded bg-slate-100 px-2 py-0.5">{material.branch}</span>
          <span className="rounded bg-slate-100 px-2 py-0.5">Sem {material.semester}</span>
          {material.exam_year && (
            <span className="rounded bg-slate-100 px-2 py-0.5">{material.exam_year}</span>
          )}
          {material.subject_code && (
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono">
              {material.subject_code}
            </span>
          )}
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
          {material.description || `${material.subject_name} BTEUP Polytechnic study material PDF.`}
        </p>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="mb-3 flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            {material.total_pages} pages • {formatBytes(material.file_size)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Download className="h-3.5 w-3.5 text-slate-400" />
            {material.downloads_count} downloads
          </span>
        </div>

        <div className="flex items-center gap-2">
          {material.has_access ? (
            <>
              <button
                type="button"
                onClick={() => onPreview(material, false)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Read PDF
              </button>
              <a
                href={buildMaterialPdfUrl(material.id, { download: true })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onPreview(material, true)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <Eye className="h-3.5 w-3.5" />
                Sample
              </button>
              {isPending ? (
                <Link
                  to="/library"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Verification Pending
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => onUnlock(material)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-amber-400"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Unlock ₹{material.price_inr}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
