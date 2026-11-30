import { CheckCircle2, Droplet, ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../hooks/useAuth';
import { extractApiError } from '../services/api';

export function RegisterUserPage() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      setError('Please enter a valid phone number (8 to 15 digits).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerUser({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      setSuccessMsg('Account created! Redirecting to your personal dashboard...');
      setTimeout(() => navigate('/my-dashboard'), 750);
    } catch (err) {
      setError(extractApiError(err, 'Unable to create account right now.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-12 px-4">
      <div className="max-w-lg mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogo variant="light" size="lg" layout="vertical" showTagline />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight">
            Create Your BloodCare Account
          </h1>
          <p className="text-sm text-stone-600 max-w-md mx-auto">
            Register to send verified donation requests, track responses, view donation history, and
            receive live notifications.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-4"
        >
          {error && (
            <div className="p-3.5 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Dr. Kavita Rao"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Email Address *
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
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Password (min 8 chars) *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Confirm Password *
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7] text-xs text-stone-700 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#C91F37] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Looking to volunteer as a blood donor? You can register directly on our{' '}
              <Link to="/donor-register" className="font-semibold text-[#C91F37] hover:underline">
                Donor Registration page
              </Link>{' '}
              or enroll later from your dashboard.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60 transition-colors"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>

          <div className="pt-4 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-600">
            <span>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-[#C91F37] hover:underline">
                Sign in here
              </Link>
            </span>
            <Link
              to="/donor-register"
              className="inline-flex items-center gap-1.5 font-semibold text-[#252B36] hover:text-[#C91F37]"
            >
              <Droplet className="w-3.5 h-3.5 text-[#C91F37]" aria-hidden="true" />
              Register as a Blood Donor
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
