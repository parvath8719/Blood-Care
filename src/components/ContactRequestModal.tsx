import { Clock, ShieldCheck, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { donorApi, extractApiError } from '../services/api';
import { BLOOD_GROUPS, type BloodGroup, type PublicDonor, type TrackedContactRequest } from '../types';

interface ContactRequestModalProps {
  donor: PublicDonor;
  onClose: () => void;
  onRequestSubmitted?: (request: TrackedContactRequest) => Promise<void> | void;
}

export function ContactRequestModal({
  donor,
  onClose,
  onRequestSubmitted,
}: ContactRequestModalProps) {
  const { user } = useAuth();
  const todayIso = new Date().toISOString().split('T')[0];

  const [requesterName, setRequesterName] = useState(user?.fullName || '');
  const [requesterPhone, setRequesterPhone] = useState(user?.phone || '');
  const [requesterEmail, setRequesterEmail] = useState(user?.email || '');
  const [requiredBloodGroup, setRequiredBloodGroup] = useState<BloodGroup>(donor.bloodGroup);
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalLocation, setHospitalLocation] = useState(donor.city || '');
  const [requiredDonationDate, setRequiredDonationDate] = useState(todayIso);
  const [urgency, setUrgency] = useState<'Standard' | 'Urgent' | 'Critical'>('Urgent');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<TrackedContactRequest | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const response = await donorApi.requestContact(donor.id, {
        requesterName,
        requesterPhone,
        requesterEmail,
        requiredBloodGroup,
        hospitalName,
        hospitalLocation,
        hospitalOrLocation: `${hospitalName}${hospitalLocation ? `, ${hospitalLocation}` : ''}`,
        requiredDonationDate,
        urgency,
        notes,
      });
      setSubmittedRequest(response.request);
      if (onRequestSubmitted) {
        await onRequestSubmitted(response.request);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to send blood donation request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-request-title"
    >
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-[#FCEBED]/50 border-b border-stone-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#C91F37] shrink-0" aria-hidden="true" />
            <h2 id="contact-request-title" className="font-display text-base font-bold text-[#252B36]">
              Send Blood Donation Request
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-stone-500 hover:bg-stone-200/70 hover:text-[#252B36] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {submittedRequest ? (
            <div className="space-y-5">
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm text-amber-950">
                  <p className="font-semibold">Request Sent — Waiting for Donor Acceptance</p>
                  <p className="mt-1 text-amber-900">
                    Request ID{' '}
                    <span className="font-mono font-semibold">
                      {submittedRequest.requestCode || submittedRequest.id}
                    </span>{' '}
                    has been recorded for <strong>{submittedRequest.donorName}</strong>. Donor
                    contact details unlock once they accept.
                  </p>
                </div>
              </div>

              <div className="border border-stone-200 rounded-lg p-5 space-y-2.5 bg-[#FAF9F6] text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-base font-bold text-[#252B36]">
                    {submittedRequest.donorName}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-[#C91F37] text-white font-mono text-xs font-bold">
                    {submittedRequest.bloodGroup}
                  </span>
                </div>
                <p className="text-stone-600">
                  Status: <strong className="text-amber-800">Pending Donor Response</strong>
                </p>
                <p className="text-stone-600">
                  Hospital: <strong className="text-[#252B36]">{submittedRequest.hospitalOrLocation}</strong>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to="/my-requests"
                  onClick={onClose}
                  className="flex-1 text-center px-4 py-2.5 rounded-lg border border-stone-300 text-sm font-semibold text-[#252B36] hover:bg-stone-50"
                >
                  Open My Sent Requests
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#252B36] text-white text-sm font-semibold hover:bg-[#1B2029]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7] text-xs text-stone-700 leading-relaxed flex items-center justify-between gap-2">
                <span>
                  Requesting <strong className="text-[#252B36]">{donor.fullName} ({donor.bloodGroup})</strong> in{' '}
                  {donor.city}.
                </span>
                <Link
                  to={`/requests/new/${donor.id}`}
                  onClick={onClose}
                  className="font-semibold text-[#C91F37] hover:underline shrink-0"
                >
                  Full Form &rarr;
                </Link>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Requester Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    placeholder="Dr. Kavita Rao"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Callback Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={requesterPhone}
                    onChange={(e) => setRequesterPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Requester Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={requesterEmail}
                    onChange={(e) => setRequesterEmail(e.target.value)}
                    placeholder="coordinator@hospital.org"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Required Blood Group *
                  </label>
                  <select
                    value={requiredBloodGroup}
                    onChange={(e) => setRequiredBloodGroup(e.target.value as BloodGroup)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Hospital Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hospitalName}
                    onChange={(e) => setHospitalName(e.target.value)}
                    placeholder="City Medical Center"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Hospital Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={hospitalLocation}
                    onChange={(e) => setHospitalLocation(e.target.value)}
                    placeholder="Ward 3, Pune"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Required Donation Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={requiredDonationDate}
                    onChange={(e) => setRequiredDonationDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Urgency *
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) =>
                      setUrgency(e.target.value as 'Standard' | 'Urgent' | 'Critical')
                    }
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#C91F37]"
                  >
                    <option value="Critical">Critical (Immediate)</option>
                    <option value="Urgent">Urgent (Within 24 Hours)</option>
                    <option value="Standard">Standard (Scheduled)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Clinical Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Units needed or ward instructions..."
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60"
                >
                  {submitting ? 'Sending...' : 'Send Donation Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
