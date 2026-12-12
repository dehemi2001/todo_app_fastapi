import { CheckCircle2, LogOut, Plus, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getInitials, resolveMediaUrl } from '../utils/helpers';

interface NavbarProps {
  onOpenProfile: () => void;
  onNewTodo?: () => void;
}

export default function Navbar({ onOpenProfile, onNewTodo }: NavbarProps) {
  const { user, logout } = useAuth();
  const toast = useToast();

  const avatarSrc = resolveMediaUrl(user?.avatar_url);

  const handleLogout = () => {
    logout();
    toast.info('You have been signed out.');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-base font-bold tracking-tight text-slate-900">
              TaskFlow
            </span>
            <span className="hidden text-xs text-slate-400 sm:block">
              PostgreSQL Workspace
            </span>
          </div>
        </div>

        {/* Actions & User Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          {onNewTodo && (
            <button
              type="button"
              onClick={onNewTodo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Task</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            className="group flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white py-1.5 pr-3 pl-1.5 text-left transition hover:border-indigo-300 hover:bg-slate-50"
            title="Profile & Security Settings"
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user?.full_name || 'User avatar'}
                className="h-8 w-8 rounded-lg object-cover ring-1 ring-slate-200"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700">
                {getInitials(user?.full_name || 'User')}
              </div>
            )}
            <div className="hidden leading-tight sm:block">
              <p className="max-w-[140px] truncate text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                {user?.full_name}
              </p>
              <p className="max-w-[140px] truncate text-xs text-slate-400">
                {user?.email}
              </p>
            </div>
            <Settings className="hidden h-4 w-4 text-slate-400 transition group-hover:text-indigo-600 sm:block" />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
