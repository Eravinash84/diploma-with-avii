import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  FolderCheck,
  ShieldCheck,
  LogIn,
  LogOut,
  DownloadCloud,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, meta, logout, setAuthModalOpen } = useAuth();
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const siteName = meta.settings?.site_name || 'Diploma with Avii';
  const notice = meta.settings?.notice_banner;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      {notice && (
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 px-3 py-1.5 text-center text-xs font-medium text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{notice}</span>
          </span>
        </div>
      )}

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt={siteName}
            className="h-11 w-11 rounded-xl object-cover shadow-sm ring-1 ring-slate-200"
          />
          <div>
            <div className="text-base font-extrabold leading-tight tracking-tight text-slate-900 sm:text-lg">
              {siteName}
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              Your Polytechnic Study Partner
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                isActive ? 'bg-blue-50 text-blue-900' : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            <BookOpen className="h-4 w-4" />
            Study Materials
          </NavLink>

          <NavLink
            to="/library"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                isActive ? 'bg-blue-50 text-blue-900' : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            <FolderCheck className="h-4 w-4" />
            My Library
          </NavLink>

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-amber-100 text-amber-950'
                    : 'text-amber-700 hover:bg-amber-50'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Panel
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-100"
            >
              <DownloadCloud className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right sm:block">
                <div className="text-xs font-bold text-slate-900">{user.name}</div>
                <div className="text-[11px] text-slate-500">
                  {user.role === 'admin' ? 'Admin' : `${user.branch} • Sem ${user.semester}`}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Logout"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800 sm:text-sm"
            >
              <LogIn className="h-4 w-4" />
              Login / Sign Up
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
