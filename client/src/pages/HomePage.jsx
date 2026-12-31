import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Filter,
  Sparkles,
  BookOpenCheck,
  ShieldCheck,
  IndianRupee,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import MaterialCard from '../components/MaterialCard';
import AdSlot from '../components/AdSlot';
import PdfViewerModal from '../components/PdfViewerModal';
import UpiCheckoutModal from '../components/UpiCheckoutModal';

export default function HomePage() {
  const { user, meta, setAuthModalOpen } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    branch: 'ALL',
    semester: 'ALL',
    category: 'ALL',
    pricing: 'all',
    q: '',
    sort: 'latest',
  });

  const [viewerState, setViewerState] = useState({ material: null, isPreview: false });
  const [checkoutMaterial, setCheckoutMaterial] = useState(null);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getMaterials(filters);
      setMaterials(data.materials || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMaterials();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadMaterials, user?.id]);

  const handleUnlockClick = (material) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setCheckoutMaterial(material);
  };

  const handlePreviewClick = (material, isPreview) => {
    setViewerState({ material, isPreview });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-amber-300 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              UP Polytechnic (BTEUP) Exam Portal
            </div>
            <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              BTEUP PYQs, Solved Papers & Crisp Notes — All Branches
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-blue-100 sm:text-base">
              Download free Previous Year Question Papers or unlock handwritten notes & solved exam
              packs directly via UPI in seconds.
            </p>

            <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold text-blue-100">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5">
                <BookOpenCheck className="h-4 w-4 text-emerald-300" />
                Free Unsolved PYQs
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5">
                <IndianRupee className="h-4 w-4 text-amber-300" />
                Direct UPI Checkout
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5">
                <ShieldCheck className="h-4 w-4 text-sky-300" />
                Free 1-Page Sample Preview
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 flex-col items-center md:flex">
            <img
              src="/logo.jpg"
              alt="Diploma with Avii"
              className="h-40 w-40 rounded-3xl object-cover shadow-2xl ring-2 ring-amber-400/50"
            />
          </div>
        </div>
      </section>

      <AdSlot className="mt-5" />

      <section className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search subject, code, PYQ year (e.g. Math, DBMS, 208302, SOM)..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="ALL">All Categories</option>
              {(meta.categories || []).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={filters.pricing}
              onChange={(e) => setFilters((f) => ({ ...f, pricing: e.target.value }))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="all">Free & Paid</option>
              <option value="free">Free Only</option>
              <option value="paid">Paid Notes/Packs</option>
            </select>

            <select
              value={filters.sort}
              onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="latest">Latest First</option>
              <option value="popular">Most Downloaded</option>
              <option value="price_asc">Free / Low Price First</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Filter className="h-3 w-3" /> Branch:
          </span>
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, branch: 'ALL' }))}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              filters.branch === 'ALL'
                ? 'bg-blue-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Branches
          </button>
          {(meta.branches || []).map((b) => (
            <button
              key={b.code}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, branch: b.code }))}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                filters.branch === b.code
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {b.code === 'COMMON' ? '1st Year' : b.code}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Semester:
          </span>
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, semester: 'ALL' }))}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              filters.semester === 'ALL'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Sem
          </button>
          {(meta.semesters || [1, 2, 3, 4, 5, 6]).map((sem) => (
            <button
              key={sem}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, semester: String(sem) }))}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                String(filters.semester) === String(sem)
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Sem {sem}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
            Available BTEUP Study Material ({materials.length})
          </h2>
          {(filters.branch !== 'ALL' ||
            filters.semester !== 'ALL' ||
            filters.category !== 'ALL' ||
            filters.pricing !== 'all' ||
            filters.q) && (
            <button
              type="button"
              onClick={() =>
                setFilters({
                  branch: 'ALL',
                  semester: 'ALL',
                  category: 'ALL',
                  pricing: 'all',
                  q: '',
                  sort: 'latest',
                })
              }
              className="text-xs font-bold text-blue-700 hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
            <Loader2 className="h-8 w-8 animate-spin text-blue-900" />
            <p className="mt-2 text-xs font-semibold text-slate-500">Loading study materials...</p>
          </div>
        ) : materials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-700">
              Is filter ke liye abhi koi material nahi mila.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Branch ya Semester filter badlein, ya Admin Panel se naye PYQs/Notes upload karein.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {materials.map((item) => (
              <MaterialCard
                key={item.id}
                material={item}
                onPreview={handlePreviewClick}
                onUnlock={handleUnlockClick}
              />
            ))}
          </div>
        )}
      </section>

      <PdfViewerModal
        material={viewerState.material}
        isPreviewOnly={viewerState.isPreview}
        onClose={() => setViewerState({ material: null, isPreview: false })}
        onUnlockClick={handleUnlockClick}
      />

      <UpiCheckoutModal
        material={checkoutMaterial}
        onClose={() => setCheckoutMaterial(null)}
        onSuccess={loadMaterials}
      />
    </main>
  );
}
