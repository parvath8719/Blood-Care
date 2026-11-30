import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../hooks/useAuth';
import { extractApiError } from '../services/api';
import { BLOOD_GROUPS, type BloodGroup, type Gender } from '../types';

export function RegisterDonorPage() {
  const { user, isAuthenticated, isDonor, registerDonor, becomeDonor } = useAuth();
  const navigate = useNavigate();

  const isUpgradingUser = Boolean(isAuthenticated && user && !isDonor);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('25');
  const [gender, setGender] = useState<Gender>('Male');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);

  const [allowContactRevealOnAccept, setAllowContactRevealOnAccept] = useState(true);
  const [showPhonePublicly, setShowPhonePublicly] = useState(false);
  const [showEmailPublicly, setShowEmailPublicly] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  function validateForm(): string | null {
    if (fullName.trim().length < 2) return 'Full name must be at least 2 characters.';
    if (!isUpgradingUser && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      return 'Please enter a valid phone number (8 to 15 digits).';
    }
    if (!isUpgradingUser && password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 65) {
      return 'Donor age must be between 18 and 65 years.';
    }
    if (!state.trim() || !district.trim() || !city.trim()) {
      return 'State, district, and city are all required.';
    }
    if (address.trim().length < 5) {
      return 'Please enter your full residential address (stored privately).';
    }
    if (lastDonationDate) {
      const selected = new Date(lastDonationDate);
      if (selected.getTime() > Date.now()) {
        return 'Last donation date cannot be in the future.';
      }
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const privacyConsent = {
        allowContactRevealOnAccept,
        showPhonePublicly,
        showEmailPublicly,
      };

      if (isUpgradingUser) {
        await becomeDonor({
          fullName: fullName.trim(),
          phone: phone.trim(),
          age: Number(age),
          gender,
          bloodGroup,
          state: state.trim(),
          district: district.trim(),
          city: city.trim(),
          address: address.trim(),
          lastDonationDate,
          isAvailable,
          privacyConsent,
        });
      } else {
        await registerDonor({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          age: Number(age),
          gender,
          bloodGroup,
          state: state.trim(),
          district: district.trim(),
          city: city.trim(),
          address: address.trim(),
          lastDonationDate,
          isAvailable,
          privacyConsent,
        });
      }
      setSuccessMsg('Donor registration successful! Redirecting to your personal dashboard...');
      setTimeout(() => navigate('/my-dashboard'), 800);
    } catch (err) {
      setError(extractApiError(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 space-y-3">
          <div>
            <BrandLogo variant="light" size="md" showTagline />
          </div>
          <h1 className="font-display text-3xl font-bold text-[#252B36] tracking-tight">
            {isUpgradingUser ? 'Activate Your Donor Profile' : 'Become a Registered Blood Donor'}
          </h1>
          <p className="text-stone-600">
            Join the verified BloodCare donor registry. Contact visibility strictly follows your
            privacy consent choices.
          </p>
        </div>

        {isDonor ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#252B36]">
              You are already registered as a BloodCare donor
            </h2>
            <p className="text-sm text-stone-600">
              Manage your availability, privacy consent settings, and incoming requests from your
              workspace.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link
                to="/my-dashboard"
                className="px-5 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D]"
              >
                Go to My Dashboard
              </Link>
              <Link
                to="/profile"
                className="px-5 py-2.5 rounded-lg border border-stone-300 text-sm font-semibold text-[#252B36] hover:bg-stone-50"
              >
                Update Profile
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            {error && (
              <div className="p-4 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Account & Personal Details */}
            <div className="space-y-4">
              <h2 className="font-display text-base font-bold text-[#252B36] border-b border-stone-100 pb-2">
                01. Personal &amp; Account Credentials
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ananya Deshmukh"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={isUpgradingUser}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg disabled:bg-stone-100 focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                {!isUpgradingUser && (
                  <div>
                    <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                      Password (min. 8 characters) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Medical & Eligibility Details */}
            <div className="space-y-4 pt-2">
              <h2 className="font-display text-base font-bold text-[#252B36] border-b border-stone-100 pb-2">
                02. Medical &amp; Donation Eligibility
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Blood Group *
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Age (18–65) *
                  </label>
                  <input
                    type="number"
                    min={18}
                    max={65}
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg tabular-nums focus:outline-none focus:border-[#C91F37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Gender *
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Last Blood Donation Date (Optional)
                  </label>
                  <input
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    value={lastDonationDate}
                    onChange={(e) => setLastDonationDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    Availability Status *
                  </label>
                  <select
                    value={isAvailable ? 'available' : 'unavailable'}
                    onChange={(e) => setIsAvailable(e.target.value === 'available')}
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                  >
                    <option value="available">Available for Emergency Donation</option>
                    <option value="unavailable">Currently Unavailable (Resting)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Location Details */}
            <div className="space-y-4 pt-2">
              <h2 className="font-display text-base font-bold text-[#252B36] border-b border-stone-100 pb-2">
                03. Location &amp; Address
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Maharashtra"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    District *
                  </label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Pune"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Pune"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Complete Residential Address (Private — never displayed publicly) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Apartment/House No., Landmark"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </div>

            {/* Privacy & Consent Settings */}
            <div className="space-y-3 pt-2">
              <h2 className="font-display text-base font-bold text-[#252B36] border-b border-stone-100 pb-2">
                04. Contact Privacy &amp; Consent
              </h2>
              <div className="space-y-2.5 text-sm text-[#252B36] bg-[#FAF9F6] border border-stone-200 rounded-lg p-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowContactRevealOnAccept}
                    onChange={(e) => setAllowContactRevealOnAccept(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-stone-300 text-[#C91F37] focus:ring-[#C91F37]"
                  />
                  <span>
                    <strong className="block text-xs font-semibold">
                      Reveal my contact info automatically when I accept a request (Recommended)
                    </strong>
                    <span className="text-xs text-stone-500">
                      Requesters can call/email you only after you explicitly accept their request.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPhonePublicly}
                    onChange={(e) => setShowPhonePublicly(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-stone-300 text-[#C91F37] focus:ring-[#C91F37]"
                  />
                  <span className="text-xs">
                    Display my phone number directly on my public donor card
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEmailPublicly}
                    onChange={(e) => setShowEmailPublicly(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-stone-300 text-[#C91F37] focus:ring-[#C91F37]"
                  />
                  <span className="text-xs">
                    Display my email address directly on my public donor card
                  </span>
                </label>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7] flex items-start gap-3 text-xs text-stone-700">
              <ShieldCheck className="w-4 h-4 text-[#C91F37] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Passwords are securely hashed with bcrypt. Public searches never display residential
                addresses and strictly honor your contact privacy settings.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              {!isUpgradingUser ? (
                <p className="text-sm text-stone-600">
                  Already registered?{' '}
                  <Link to="/login" className="font-semibold text-[#C91F37] hover:underline">
                    Sign in to your dashboard
                  </Link>
                </p>
              ) : (
                <Link to="/my-dashboard" className="text-sm font-medium text-stone-600 hover:underline">
                  &larr; Back to Dashboard
                </Link>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {submitting
                  ? 'Saving Donor Profile...'
                  : isUpgradingUser
                  ? 'Activate Donor Profile'
                  : 'Complete Donor Registration'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
