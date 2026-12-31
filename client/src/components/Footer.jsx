import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { meta } = useAuth();
  const siteName = meta.settings?.site_name || 'Diploma with Avii';

  return (
    <footer className="mt-14 border-t border-slate-200 bg-white pb-20 md:pb-8">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.jpg"
                alt={siteName}
                className="h-8 w-8 rounded-lg object-cover ring-1 ring-slate-200"
              />
              <span className="text-sm font-extrabold text-slate-900">{siteName}</span>
            </div>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              An independent study resource portal for UP Polytechnic (BTEUP) students. Previous
              year papers, solved solutions, and revision notes for quick exam preparation.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
            <Link to="/about" className="hover:text-blue-900">
              About & Disclaimer
            </Link>
            <Link to="/privacy-policy" className="hover:text-blue-900">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-blue-900">
              Terms & Refund Policy
            </Link>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
          © {new Date().getFullYear()} {siteName}. Not affiliated with the official Board of
          Technical Education Uttar Pradesh (bteup.ac.in).
        </div>
      </div>
    </footer>
  );
}
