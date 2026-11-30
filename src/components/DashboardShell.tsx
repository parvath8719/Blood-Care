import {
  Bell,
  Droplet,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Search,
  Send,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';

interface DashboardShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({ title, subtitle, actions, children }: DashboardShellProps) {
  const { user, isDonor, isAdmin, logout } = useAuth();
  const { unreadCount, connected } = useNotifications();
  const navigate = useNavigate();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#FCEBED] text-[#C91F37] font-semibold'
        : 'text-[#252B36] hover:bg-stone-100'
    }`;

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-medium text-stone-500 flex items-center gap-2">
              <span className="capitalize">{user?.role ?? 'member'} workspace</span>
              <span>&middot;</span>
              <span>{user?.email}</span>
              {connected && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  Live
                </span>
              )}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight mt-0.5">
              {title}
            </h1>
            {subtitle && <p className="text-sm text-stone-600 mt-1">{subtitle}</p>}
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Workspace Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-stone-200 rounded-xl p-3 space-y-1">
            <NavLink to="/my-dashboard" className={linkClass}>
              <span className="flex items-center gap-2.5">
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                My Dashboard
              </span>
            </NavLink>

            {isDonor && (
              <NavLink to="/incoming-requests" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <Inbox className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Incoming Requests
                </span>
              </NavLink>
            )}

            <NavLink to="/my-requests" className={linkClass}>
              <span className="flex items-center gap-2.5">
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                My Sent Requests
              </span>
            </NavLink>

            <NavLink to="/history" className={linkClass}>
              <span className="flex items-center gap-2.5">
                <History className="w-4 h-4 shrink-0" aria-hidden="true" />
                History
              </span>
            </NavLink>

            <NavLink to="/notifications" className={linkClass}>
              <span className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#C91F37] text-white font-mono text-[11px] font-bold tabular-nums">
                  {unreadCount}
                </span>
              )}
            </NavLink>

            <NavLink to="/profile" className={linkClass}>
              <span className="flex items-center gap-2.5">
                <UserCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                My Profile
              </span>
            </NavLink>

            <div className="my-2 border-t border-stone-100" />

            <Link
              to="/find-donors"
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-100 transition-colors"
            >
              <Search className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
              Find Donors
            </Link>

            {!isDonor && !isAdmin && (
              <Link
                to="/donor-register"
                className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-sm font-semibold text-[#C91F37] bg-[#FCEBED]/60 hover:bg-[#FCEBED] transition-colors"
              >
                <Droplet className="w-4 h-4 shrink-0" aria-hidden="true" />
                Become a Donor
              </Link>
            )}

            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Admin Dashboard
                </span>
              </NavLink>
            )}

            <div className="pt-2 mt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-sm font-medium text-[#C91F37] hover:bg-[#FCEBED] transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Workspace Content */}
          <div className="lg:col-span-9 space-y-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
