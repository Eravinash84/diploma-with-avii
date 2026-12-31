import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, FolderCheck, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomNav() {
  const { user, setAuthModalOpen } = useAuth();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="flex items-center justify-around py-1.5">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              isActive ? 'text-blue-900' : 'text-slate-500'
            }`
          }
        >
          <BookOpen className="h-5 w-5" />
          <span>Explore</span>
        </NavLink>

        <NavLink
          to="/library"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              isActive ? 'text-blue-900' : 'text-slate-500'
            }`
          }
        >
          <FolderCheck className="h-5 w-5" />
          <span>My Library</span>
        </NavLink>

        {user?.role === 'admin' ? (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
                isActive ? 'text-amber-700' : 'text-slate-500'
              }`
            }
          >
            <ShieldCheck className="h-5 w-5" />
            <span>Admin</span>
          </NavLink>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold text-slate-500"
          >
            <User className="h-5 w-5" />
            <span>{user ? user.name.split(' ')[0] : 'Account'}</span>
          </button>
        )}
      </div>
    </nav>
  );
}
