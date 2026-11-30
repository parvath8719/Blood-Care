import { Lock, Shield } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../hooks/useAuth';
import { authApi, extractApiError } from '../services/api';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-time Admin Bootstrap (only shown when no admin exists yet)
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const { login, setupFirstAdmin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const returnTo = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (isAuthenticated && user) {
      if (returnTo) {
        navigate(returnTo, { replace: true });
      } else {
        navigate(user.role === 'admin' ? '/admin' : '/my-dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, returnTo]);

  useEffect(() => {
    authApi
      .getAdminStatus()
      .then((res) => setAdminConfigured(res.adminConfigured))
      .catch(() => {});
  }, []);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const signedIn = await login(email.trim(), password, 'standard');
      if (returnTo) {
        navigate(returnTo, { replace: true });
      } else {
        navigate(signedIn.role === 'admin' ? '/admin' : '/my-dashboard', { replace: true });
      }
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetupAdmin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await setupFirstAdmin({
        fullName: setupName.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Could not initialize administrator account.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-14 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8 space-y-3">
          <div className="flex justify-center">
            <BrandLogo variant="light" size="lg" layout="vertical" showTagline />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight pt-1">
            {showAdminSetup ? 'Initialize Administrator Account' : 'Sign In to BloodCare'}
          </h1>
          <p className="text-sm text-stone-600">
            {showAdminSetup
              ? 'First-run administrator setup for registry oversight.'
              : 'Access your donor or requester dashboard, live notifications, and donation history.'}
          </p>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
              {error}
            </div>
          )}

          {showAdminSetup ? (
            <form onSubmit={handleSetupAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Administrator Full Name
                </label>
                <input
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Registry Director"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="admin@bloodcare.org"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#252B36] text-white text-sm font-semibold hover:bg-[#1B2029] disabled:opacity-60 transition-colors"
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Creating Admin...' : 'Create Administrator & Enter Console'}
              </button>
              <button
                type="button"
                onClick={() => setShowAdminSetup(false)}
                className="w-full py-2 text-xs font-semibold text-stone-600 hover:text-[#252B36]"
              >
                Back to Standard Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60 transition-colors"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-stone-100 space-y-2 text-center text-sm text-stone-600">
            <p>
              Need an account?{' '}
              <Link to="/register" className="font-semibold text-[#C91F37] hover:underline">
                Register as User
              </Link>{' '}
              or{' '}
              <Link to="/donor-register" className="font-semibold text-[#252B36] hover:underline">
                Become a Donor
              </Link>
            </p>
            {!adminConfigured && !showAdminSetup && (
              <p className="text-xs">
                <button
                  type="button"
                  onClick={() => setShowAdminSetup(true)}
                  className="text-stone-500 hover:text-[#C91F37] underline"
                >
                  First-time system administrator setup
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
