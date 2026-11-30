import { Bell, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { BrandLogo } from './BrandLogo';

export function Navbar() {
  const { isAuthenticated, isAdmin, isDonor } = useAuth();
  const { unreadCount } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors duration-150 border-b-2 ${
      isActive
        ? 'border-[#C91F37] text-[#252B36] font-semibold'
        : 'border-transparent text-stone-600 hover:text-[#252B36] hover:border-stone-300'
    }`;

  const primaryDestination = isAuthenticated
    ? isAdmin
      ? '/admin'
      : '/my-dashboard'
    : '/login';
  const primaryLabel = isAuthenticated ? (isAdmin ? 'Admin Console' : 'My Dashboard') : 'Login';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-stone-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Official BloodCare Life Drop Logo */}
        <Link
          to="/"
          className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C91F37] rounded"
        >
          <BrandLogo variant="light" size="md" showTagline />
        </Link>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/find-donors" className={navLinkClass}>
            Find Donors
          </NavLink>
          {!isDonor && !isAdmin && (
            <NavLink to="/donor-register" className={navLinkClass}>
              Become a Donor
            </NavLink>
          )}
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
          <NavLink to="/history" className={navLinkClass}>
            History
          </NavLink>
        </nav>

        {/* Zone 3: Notification Bell + Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated && (
            <Link
              to="/notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-stone-200 bg-white text-[#252B36] hover:bg-[#FCEBED] hover:border-[#F5C2C7] hover:text-[#C91F37] transition-colors"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#C91F37] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          )}

          <Link
            to={primaryDestination}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#C91F37] rounded-lg hover:bg-[#A8182D] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C91F37]"
          >
            {primaryLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#252B36] hover:bg-stone-100 transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-1">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
          >
            Home
          </Link>
          <Link
            to="/find-donors"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
          >
            Find Donors
          </Link>
          {!isDonor && !isAdmin && (
            <Link
              to="/donor-register"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
            >
              Become a Donor
            </Link>
          )}
          {isAuthenticated && (
            <>
              <Link
                to="/my-dashboard"
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
              >
                My Dashboard
              </Link>
              <Link
                to="/notifications"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
              >
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#C91F37] text-white font-mono text-xs font-bold">
                    {unreadCount}
                  </span>
                )}
              </Link>
            </>
          )}
          <Link
            to="/contact"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
          >
            Contact
          </Link>
          <Link
            to="/history"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#252B36] hover:bg-stone-50"
          >
            History
          </Link>
          <div className="pt-2">
            <Link
              to={primaryDestination}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#C91F37] hover:bg-[#A8182D]"
            >
              {primaryLabel}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
