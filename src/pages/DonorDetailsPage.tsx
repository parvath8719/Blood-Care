import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Flag,
  HeartHandshake,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { donorApi, extractApiError, reportApi } from '../services/api';
import type { PublicDonor } from '../types';

function formatDate(value: string | null): string {
  if (!value) return 'No prior donation logged';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'No prior donation logged';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function DonorDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();

  const [donor, setDonor] = useState<PublicDonor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Report Account modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError('');
    donorApi
      .getDonorDetails(id)
      .then((data) => setDonor(data))
      .catch((err) => setError(extractApiError(err, 'Unable to load donor profile.')))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSubmitReport(e: FormEvent) {
    e.preventDefault();
    if (!donor) return;
    setReportError('');
    setReportMessage('');
    if (reportReason.trim().length < 4) {
      setReportError('Please provide a clear reason (at least 4 characters).');
      return;
    }
    setReportSubmitting(true);
    try {
      const res = await reportApi.submitReport({
        targetType: 'donor',
        targetId: donor.id,
        reason: reportReason.trim(),
        details: reportDetails.trim(),
      });
      setReportMessage(res.message);
      setReportReason('');
      setReportDetails('');
      setReportOpen(false);
    } catch (err) {
      setReportError(extractApiError(err, 'Could not submit report.'));
    } finally {
      setReportSubmitting(false);
    }
  }

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/find-donors"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#252B36] hover:text-[#C91F37]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Donor Directory
          </Link>

          {donor && isAuthenticated && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-[#FCEBED] hover:text-[#C91F37] hover:border-[#F5C2C7]"
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              Report Account
            </button>
          )}
        </div>

        {reportMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{reportMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 animate-pulse space-y-4">
            <div className="h-7 bg-stone-200 rounded w-1/3" />
            <div className="h-4 bg-stone-100 rounded w-1/2" />
            <div className="h-32 bg-stone-100 rounded-lg" />
          </div>
        ) : error || !donor ? (
          <div className="bg-white border border-[#F5C2C7] rounded-xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#C91F37]">
              {error || 'Donor record not found.'}
            </p>
            <Link
              to="/find-donors"
              className="inline-flex px-4 py-2 rounded-lg bg-[#252B36] text-white text-sm font-semibold"
            >
              Return to Search
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Profile Card */}
            <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-5">
                <div className="w-16 h-16 rounded-xl bg-[#C91F37] text-white font-mono text-2xl font-bold flex items-center justify-center shrink-0 tabular-nums">
                  {donor.bloodGroup}
                </div>
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#252B36] tracking-tight">
                    {donor.fullName}
                  </h1>
                  <p className="text-sm text-stone-600 tabular-nums">
                    Age {donor.age} years{donor.gender ? ` · ${donor.gender}` : ''}
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-sm text-[#252B36]">
                    <MapPin className="w-4 h-4 text-[#C91F37]" aria-hidden="true" />
                    {donor.city}, {donor.district}, {donor.state}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                {donor.isAvailable && donor.eligibility.isEligible ? (
                  <Link
                    to={`/requests/new/${donor.id}`}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] transition-colors whitespace-nowrap"
                  >
                    <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    Request Donation
                  </Link>
                ) : (
                  <span className="inline-flex items-center justify-center px-5 py-3 rounded-lg bg-stone-100 text-stone-600 text-sm font-semibold">
                    {!donor.isAvailable ? 'Currently Unavailable' : 'In 90-Day Recovery'}
                  </span>
                )}
              </div>
            </div>

            {/* Medical Eligibility & Contact Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#252B36] border-b border-stone-100 pb-3">
                  Availability &amp; Medical Eligibility
                </h2>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">Donation Availability</span>
                    {donor.isAvailable ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> Available to Donate
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-stone-600">
                        <ShieldAlert className="w-4 h-4" /> Currently Unavailable
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">Eligibility Status</span>
                    {donor.eligibility.isEligible ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <UserCheck className="w-4 h-4" /> Eligible Now
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-700 tabular-nums">
                        {donor.eligibility.daysRemaining} days remaining
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">Last Donation Date</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#252B36] tabular-nums">
                      <Calendar className="w-4 h-4 text-stone-400" />
                      {formatDate(donor.lastDonationDate)}
                    </span>
                  </div>

                  {donor.eligibility.nextEligibleDate && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-500">Next Eligible Date</span>
                      <span className="font-mono text-xs font-semibold text-[#252B36] tabular-nums">
                        {formatDate(donor.eligibility.nextEligibleDate)}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-stone-500 pt-1">
                    {donor.eligibility.eligibilityReason}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#252B36] border-b border-stone-100 pb-3">
                  Contact Information &amp; Privacy
                </h2>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500 flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-stone-400" /> Phone
                    </span>
                    {donor.phone ? (
                      <a
                        href={`tel:${donor.phone}`}
                        className="font-mono font-semibold text-[#C91F37] hover:underline tabular-nums"
                      >
                        {donor.phone}
                      </a>
                    ) : (
                      <span className="font-mono text-xs text-stone-600 tabular-nums">
                        {donor.maskedPhone} (Protected)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-stone-400" /> Email
                    </span>
                    {donor.email ? (
                      <a
                        href={`mailto:${donor.email}`}
                        className="font-medium text-[#252B36] hover:underline truncate"
                      >
                        {donor.email}
                      </a>
                    ) : (
                      <span className="font-mono text-xs text-stone-600 truncate">
                        {donor.maskedEmail || 'Hidden until accepted'}
                      </span>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-[#FCEBED]/50 border border-[#F5C2C7] flex items-start gap-2.5 text-xs text-stone-700">
                    <ShieldCheck className="w-4 h-4 text-[#C91F37] shrink-0 mt-0.5" />
                    <span>
                      {donor.phone
                        ? 'Contact details are visible per donor privacy consent or an accepted request.'
                        : 'Submit a donation request to reveal full phone and email once the donor accepts.'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Real Database Request & Donation Record */}
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#252B36] flex items-center gap-2">
                  <HeartHandshake className="w-5 h-5 text-[#C91F37]" aria-hidden="true" />
                  Verified Donation &amp; Request Activity
                </h2>
                <span className="text-xs text-stone-500">Live database counts</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200 text-center">
                  <p className="font-mono text-2xl font-bold text-[#252B36] tabular-nums">
                    {donor.metrics.totalRequestsReceived}
                  </p>
                  <p className="text-xs text-stone-600 mt-1">Requests Received</p>
                </div>
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                  <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {donor.metrics.acceptedRequests}
                  </p>
                  <p className="text-xs text-emerald-800 mt-1">Accepted</p>
                </div>
                <div className="p-4 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-center">
                  <p className="font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
                    {donor.metrics.rejectedRequests}
                  </p>
                  <p className="text-xs text-[#C91F37] mt-1">Rejected</p>
                </div>
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-center">
                  <p className="font-mono text-2xl font-bold text-amber-800 tabular-nums">
                    {donor.metrics.pendingRequests}
                  </p>
                  <p className="text-xs text-amber-800 mt-1">Pending</p>
                </div>
                <div className="p-4 rounded-lg bg-[#C91F37] text-white text-center">
                  <p className="font-mono text-2xl font-bold tabular-nums">
                    {donor.metrics.successfulDonations}
                  </p>
                  <p className="text-xs text-red-100 mt-1">Successful Donations</p>
                </div>
                <div className="p-4 rounded-lg bg-stone-100 border border-stone-200 text-center">
                  <p className="font-mono text-2xl font-bold text-[#252B36] tabular-nums">
                    {donor.metrics.failedOrCancelledDonations}
                  </p>
                  <p className="text-xs text-stone-600 mt-1">Failed / Cancelled</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Report Account Modal */}
      {reportOpen && donor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-6 space-y-4 shadow-xl"
          >
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Report Donor Account
            </h2>
            <p className="text-xs text-stone-600">
              Flag suspicious, inaccurate, or unresponsive behavior for administrator review.
            </p>
            {reportError && (
              <div className="p-3 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-xs text-[#C91F37]">
                {reportError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Reason *
              </label>
              <input
                type="text"
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="e.g. Incorrect blood group or unresponsive"
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Additional Details (Optional)
              </label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D] disabled:opacity-60"
              >
                {reportSubmitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
