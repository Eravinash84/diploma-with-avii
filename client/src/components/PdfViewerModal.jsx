import React from 'react';
import { X, Download, ExternalLink, Lock } from 'lucide-react';
import { buildMaterialPdfUrl } from '../api/client';

export default function PdfViewerModal({ material, isPreviewOnly, onClose, onUnlockClick }) {
  if (!material) return null;

  const pdfUrl = buildMaterialPdfUrl(material.id, { preview: isPreviewOnly });
  const downloadUrl = buildMaterialPdfUrl(material.id, { preview: false, download: true });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-sm sm:p-4">
      <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {material.title}
            </h3>
            <p className="text-xs text-slate-500">
              {material.branch} • Sem {material.semester} •{' '}
              {isPreviewOnly
                ? `Sample Preview (${material.preview_pages} of ${material.total_pages} pages)`
                : `Full PDF (${material.total_pages} pages)`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open PDF</span>
            </a>

            {!isPreviewOnly && material.has_access ? (
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUnlockClick?.(material);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Lock className="h-3.5 w-3.5" />
                Unlock ₹{material.price_inr}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {isPreviewOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 px-4 py-2 text-xs text-amber-950 border-b border-amber-200">
            <span className="font-medium">
              Ye sirf <strong>Free Sample Preview</strong> hai. Complete {material.total_pages}-page PDF unlock karne ke liye pay karein.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onUnlockClick?.(material);
              }}
              className="rounded-lg bg-blue-900 px-3 py-1 font-bold text-white hover:bg-blue-800"
            >
              Unlock Full PDF (₹{material.price_inr})
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600 sm:hidden">
          <span>Mobile me PDF blank dikhe to phone ke viewer me kholein:</span>
          <a
            href={pdfUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-md bg-blue-900 px-2.5 py-1 font-bold text-white"
          >
            Open PDF
          </a>
        </div>

        <div className="relative flex-1 bg-slate-100">
          <iframe
            title={material.title}
            src={`${pdfUrl}#toolbar=${isPreviewOnly ? 0 : 1}`}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
