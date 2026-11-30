import { ArrowLeft, CheckCircle2, Droplet, Send, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { donorApi, extractApiError, requestApi } from '../services/api';
import {
  BLOOD_GROUPS,
  type BloodGroup,
  type DonationRequestItem,
  type PublicDonor,
  type RequestUrgency,
} from '../types';

export function SendRequestPage() {
  const { donorId } = useParams<{ donorId?: string }>();
  const { user, isAuthenticated } = useAuth();
  const todayIso = new Date().toISOString().split('T')[0];

  const [selectedDonorId, setSelectedDonorId] = useState(donorId || '');
  const [donorList, setDonorList] = useState<PublicDonor[]>([]);
  const [donor, setDonor] = useState<PublicDonor | null>(null);
  const [loadingDonor, setLoadingDonor] = useState(true);

  const [requesterName, setRequesterName] = useState(user?.fullName || '');
  const [requesterPhone, setRequesterPhone] = useState(user?.phone || '');
  const [requesterEmail, setRequesterEmail] = useState(user?.email || '');
  const [requiredBloodGroup, setRequiredBloodGroup] = useState<BloodGroup>('O+');
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalLocation, setHospitalLocation] = useState('');
  const [requiredDonationDate, setRequiredDonationDate] = useState(todayIso);
  const [urgency, setUrgency] = useState<RequestUrgency>('Urgent');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdRequest, setCreatedRequest] = useState<DonationRequestItem | null>(null);

  useEffect(() => {
    if (user) {
      setRequesterName((prev) => prev || user.fullName);
      setRequesterEmail((prev) => prev || user.email);
      setRequesterPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoadingDonor(true);

    if (donorId) {
      donorApi
        .getDonorDetails(donorId)
        .then((d) => {
          if (!active) return;
          setDonor(d);
          setSelectedDonorId(d.id);
          setRequiredBloodGroup(d.bloodGroup);
          setHospitalLocation((prev) => prev || d.city);
        })
        .catch((err) => {
          if (active) setError(extractApiError(err, 'Unable to load donor profile.'));
        })
        .finally(() => {
          if (active) setLoadingDonor(false);
        });
    } else {
      donorApi
        .searchDonors({ availableOnly: true, eligibleOnly: true })
        .then((res) => {
          if (!active) return;
          setDonorList(res.donors);
          if (res.donors.length > 0 && !selectedDonorId) {
            const first = res.donors[0];
            setDonor(first);
            setSelectedDonorId(first.id);
            setRequiredBloodGroup(first.bloodGroup);
          }
        })
        .catch((err) => {
          if (active) setError(extractApiError(err, 'Unable to load eligible donors.'));
        })
        .finally(() => {
          if (active) setLoadingDonor(false);
        });
    }

    return () => {
      active = false;
    };
  }, [donorId, selectedDonorId]);

  function handleSelectDonorFromList(nextId: string) {
    setSelectedDonorId(nextId);
    const match = donorList.find((d) => d.id === nextId) || null;
    setDonor(match);
    if (match) {
      setRequiredBloodGroup(match.bloodGroup);
      if (!hospitalLocation) setHospitalLocation(match.city);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!selectedDonorId) {
      setError('Please select a donor to send the request to.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestApi.createRequest({
        donorId: selectedDonorId,
        requesterName: requesterName.trim(),
        requesterPhone: requesterPhone.trim(),
        requesterEmail: requesterEmail.trim(),
        requiredBloodGroup,
        hospitalName: hospitalName.trim(),
        hospitalLocation: hospitalLocation.trim(),
        requiredDonationDate,
        urgency,
        notes: notes.trim(),
      });
      setCreatedRequest(res.request);
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit blood donation request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link
          to={donorId ? `/donors/${donorId}` : '/find-donors'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#252B36] hover:text-[#C91F37]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </Link>

        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-[#252B36] tracking-tight">
            Send Blood Donation Request
          </h1>
          <p className="text-sm text-stone-600">
            Create a tracked request in BloodCare. Duplicate active requests for the same donor and
            requirement are automatically prevented.
          </p>
        </div>

        {createdRequest ? (
          <div className="bg-white border border-emerald-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-[#252B36]">
                  Donation Request Recorded
                </h2>
                <p className="text-sm text-stone-600">
                  Request ID <span className="font-mono font-bold text-[#252B36]">{createdRequest.requestCode}</span>{' '}
                  has been sent to <strong>{createdRequest.donorName}</strong> ({createdRequest.requiredBloodGroup}).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg bg-[#FAF9F6] border border-stone-200 text-sm">
              <div>
                <span className="text-xs text-stone-500 block">Hospital</span>
                <strong className="text-[#252B36]">{createdRequest.hospitalName}</strong>
              </div>
              <div>
                <span className="text-xs text-stone-500 block">Hospital Location</span>
                <strong className="text-[#252B36]">{createdRequest.hospitalLocation}</strong>
              </div>
              <div>
                <span className="text-xs text-stone-500 block">Required Donation Date</span>
                <strong className="text-[#252B36]">
                  {new Date(createdRequest.requiredDonationDate).toLocaleDateString()}
                </strong>
              </div>
              <div>
                <span className="text-xs text-stone-500 block">Current Status</span>
                <strong className="text-amber-700 capitalize">{createdRequest.status}</strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link
                  to="/my-requests"
                  className="px-5 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D]"
                >
                  Track in My Sent Requests
                </Link>
              ) : (
                <Link
                  to="/find-donors"
                  className="px-5 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D]"
                >
                  Track in Directory
                </Link>
              )}
              <Link
                to="/find-donors"
                className="px-5 py-2.5 rounded-lg border border-stone-300 text-sm font-semibold text-[#252B36] hover:bg-stone-50"
              >
                Browse More Donors
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            {error && (
              <div className="p-4 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
                {error}
              </div>
            )}

            {loadingDonor ? (
              <div className="h-16 bg-stone-100 rounded-lg animate-pulse" />
            ) : donorId && donor ? (
              <div className="p-4 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#C91F37] text-white font-mono text-sm font-bold flex items-center justify-center">
                    {donor.bloodGroup}
                  </div>
                  <div>
                    <p className="font-display font-bold text-[#252B36]">{donor.fullName}</p>
                    <p className="text-xs text-stone-600">
                      {donor.city}, {donor.district}, {donor.state} · {donor.eligibility.eligibilityReason}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Select Eligible Donor *
                </label>
                <select
                  value={selectedDonorId}
                  onChange={(e) => handleSelectDonorFromList(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                >
                  <option value="">Choose an eligible donor...</option>
                  {donorList.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.bloodGroup}) — {d.city}, {d.state}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Requester Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Dr. Kavita Rao"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Callback Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={requesterPhone}
                  onChange={(e) => setRequesterPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Requester Email *
                </label>
                <input
                  type="email"
                  required
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="coordinator@hospital.org"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Hospital Name *
                </label>
                <input
                  type="text"
                  required
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  placeholder="City Medical Center"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Hospital Location *
                </label>
                <input
                  type="text"
                  required
                  value={hospitalLocation}
                  onChange={(e) => setHospitalLocation(e.target.value)}
                  placeholder="Ward 3, Shivajinagar, Pune"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Required Blood Group *
                </label>
                <select
                  value={requiredBloodGroup}
                  onChange={(e) => setRequiredBloodGroup(e.target.value as BloodGroup)}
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
                  Required Donation Date *
                </label>
                <input
                  type="date"
                  required
                  min={todayIso}
                  value={requiredDonationDate}
                  onChange={(e) => setRequiredDonationDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                  Urgency Level *
                </label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                >
                  <option value="Critical">Critical (Immediate)</option>
                  <option value="Urgent">Urgent (Within 24 Hours)</option>
                  <option value="Standard">Standard (Scheduled)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1.5">
                Additional Clinical Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Units needed, transfusion desk contact, or patient room instructions..."
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>

            <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-stone-200 flex items-start gap-2.5 text-xs text-stone-600">
              <ShieldCheck className="w-4 h-4 text-[#C91F37] shrink-0 mt-0.5" />
              <span>
                Your request immediately notifies the donor. Once the donor accepts, you will see
                their consented contact details and can coordinate the hospital donation.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                to="/find-donors"
                className="px-4 py-2.5 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36] hover:bg-stone-50"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting || loadingDonor}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60 transition-colors"
              >
                <Droplet className="w-4 h-4" aria-hidden="true" />
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {submitting ? 'Submitting Request...' : 'Submit Donation Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
