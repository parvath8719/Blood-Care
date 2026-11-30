import { CheckCircle2, Droplet, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DashboardShell } from '../components/DashboardShell';
import { useAuth } from '../hooks/useAuth';
import { authApi, donorApi, extractApiError } from '../services/api';
import { BLOOD_GROUPS, type BloodGroup, type DonorEligibility, type Gender } from '../types';

export function MyProfilePage() {
  const { user, isDonor, isAdmin, refreshMe, updateUserDisplayName, setDonorProfile } = useAuth();

  // Basic Account State
  const [accountName, setAccountName] = useState(user?.fullName || '');
  const [accountPhone, setAccountPhone] = useState(user?.phone || '');
  const [savingAccount, setSavingAccount] = useState(false);

  // Donor Profile State
  const [donorLoaded, setDonorLoaded] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [age, setAge] = useState('25');
  const [gender, setGender] = useState<Gender>('Male');
  const [stateVal, setStateVal] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [allowContactRevealOnAccept, setAllowContactRevealOnAccept] = useState(true);
  const [showPhonePublicly, setShowPhonePublicly] = useState(false);
  const [showEmailPublicly, setShowEmailPublicly] = useState(false);
  const [eligibility, setEligibility] = useState<DonorEligibility | null>(null);
  const [savingDonor, setSavingDonor] = useState(false);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (user) {
      setAccountName(user.fullName);
      setAccountPhone(user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!isDonor) return;
    donorApi
      .getMyProfile()
      .then((res) => {
        const d = res.donor;
        setDonorProfile(d);
        setEligibility(res.eligibility);
        setAccountName(d.fullName);
        setAccountPhone(d.phone);
        setBloodGroup(d.bloodGroup);
        setAge(String(d.age));
        setGender(d.gender);
        setStateVal(d.state);
        setDistrict(d.district);
        setCity(d.city);
        setAddress(d.address);
        setLastDonationDate(
          d.lastDonationDate ? new Date(d.lastDonationDate).toISOString().split('T')[0] : ''
        );
        setIsAvailable(d.isAvailable);
        setAllowContactRevealOnAccept(d.privacyConsent?.allowContactRevealOnAccept ?? true);
        setShowPhonePublicly(d.privacyConsent?.showPhonePublicly ?? false);
        setShowEmailPublicly(d.privacyConsent?.showEmailPublicly ?? false);
        setDonorLoaded(true);
      })
      .catch((err) => {
        setError(extractApiError(err, 'Unable to load donor details.'));
      });
  }, [isDonor, setDonorProfile]);

  async function handleSaveAccount(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingAccount(true);
    try {
      const res = await authApi.updateAccountProfile({
        fullName: accountName.trim(),
        phone: accountPhone.trim(),
      });
      updateUserDisplayName(res.user.fullName);
      await refreshMe();
      setFeedback(res.message);
    } catch (err) {
      setError(extractApiError(err, 'Unable to update account profile.'));
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveDonor(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingDonor(true);
    try {
      const res = await donorApi.updateMyProfile({
        fullName: accountName.trim(),
        phone: accountPhone.trim(),
        age: Number(age),
        gender,
        bloodGroup,
        state: stateVal.trim(),
        district: district.trim(),
        city: city.trim(),
        address: address.trim(),
        lastDonationDate: lastDonationDate || null,
        isAvailable,
        privacyConsent: {
          allowContactRevealOnAccept,
          showPhonePublicly,
          showEmailPublicly,
        },
      });
      setDonorProfile(res.donor);
      setEligibility(res.eligibility);
      updateUserDisplayName(res.donor.fullName);
      setFeedback(res.message);
    } catch (err) {
      setError(extractApiError(err, 'Unable to update donor profile.'));
    } finally {
      setSavingDonor(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback(res.message);
    } catch (err) {
      setError(extractApiError(err, 'Unable to update password.'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <DashboardShell
      title="My Profile & Privacy Settings"
      subtitle="Update your account information, donor medical eligibility, contact visibility consent, and password."
    >
      {error && (
        <div className="p-4 rounded-xl bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Account Information */}
      {!isDonor && (
        <form
          onSubmit={handleSaveAccount}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-[#252B36] border-b border-stone-100 pb-3">
            Account Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={accountPhone}
                onChange={(e) => setAccountPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-xs text-stone-500">
              Email: <strong className="text-[#252B36]">{user?.email}</strong>
            </p>
            <button
              type="submit"
              disabled={savingAccount}
              className="px-5 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60"
            >
              {savingAccount ? 'Saving...' : 'Save Account Details'}
            </button>
          </div>
        </form>
      )}

      {!isDonor && !isAdmin && (
        <div className="bg-[#FCEBED]/50 border border-[#F5C2C7] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Droplet className="w-6 h-6 text-[#C91F37] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-bold text-[#252B36]">
                Volunteer as a Blood Donor
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Activate your donor profile to appear in searches and receive hospital donation
                requests.
              </p>
            </div>
          </div>
          <Link
            to="/donor-register"
            className="px-4 py-2.5 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D] whitespace-nowrap"
          >
            Activate Donor Profile
          </Link>
        </div>
      )}

      {/* Donor Profile Form */}
      {isDonor && (
        <form
          onSubmit={handleSaveDonor}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#252B36]">
                Donor Profile, Location &amp; Consent Settings
              </h2>
              {eligibility && (
                <p className="text-xs text-stone-500 mt-0.5">{eligibility.eligibilityReason}</p>
              )}
            </div>
            {!donorLoaded && <span className="text-xs text-stone-400">Loading...</span>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">Phone</label>
              <input
                type="tel"
                required
                value={accountPhone}
                onChange={(e) => setAccountPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Blood Group
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">Age (18–65)</label>
              <input
                type="number"
                min={18}
                max={65}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg tabular-nums focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">State</label>
              <input
                type="text"
                required
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">District</label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#252B36] mb-1">
              Residential Address (Private)
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Last Donation Date
              </label>
              <input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Availability Status
              </label>
              <select
                value={isAvailable ? 'available' : 'unavailable'}
                onChange={(e) => setIsAvailable(e.target.value === 'available')}
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
              >
                <option value="available">Available for Donation</option>
                <option value="unavailable">Currently Unavailable (Resting)</option>
              </select>
            </div>
          </div>

          {/* Privacy Consent */}
          <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200 space-y-2.5">
            <p className="text-xs font-bold text-[#252B36] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C91F37]" /> Contact Privacy Consent
            </p>
            <label className="flex items-center gap-2.5 text-xs text-[#252B36] cursor-pointer">
              <input
                type="checkbox"
                checked={allowContactRevealOnAccept}
                onChange={(e) => setAllowContactRevealOnAccept(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 text-[#C91F37]"
              />
              <span>Reveal phone &amp; email to requester automatically when I accept a request</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[#252B36] cursor-pointer">
              <input
                type="checkbox"
                checked={showPhonePublicly}
                onChange={(e) => setShowPhonePublicly(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 text-[#C91F37]"
              />
              <span>Show phone number publicly in donor search cards</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[#252B36] cursor-pointer">
              <input
                type="checkbox"
                checked={showEmailPublicly}
                onChange={(e) => setShowEmailPublicly(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 text-[#C91F37]"
              />
              <span>Show email address publicly in donor search cards</span>
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingDonor}
              className="px-6 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60"
            >
              {savingDonor ? 'Saving Changes...' : 'Save Donor Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Password Update */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#252B36] border-b border-stone-100 pb-3 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#C91F37]" /> Update Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#252B36] mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#252B36] mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="px-5 py-2 rounded-lg bg-[#252B36] text-white text-xs font-semibold hover:bg-[#1B2029] disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </DashboardShell>
  );
}
