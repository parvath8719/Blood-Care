import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicDonor, TrackedContactRequest } from '../types';

interface DonorCardProps {
  donor: PublicDonor;
  onRequestContact?: (donor: PublicDonor) => void;
  latestRequest?: TrackedContactRequest;
  onCancelRequest?: (requestId: string) => Promise<void>;
}

function formatDate(dateString: string | null): string {
  if (!dateString) return 'No prior donation';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return 'No prior donation';
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function DonorCard({
  donor,
  onRequestContact,
  latestRequest,
  onCancelRequest,
}: DonorCardProps) {
  const [cancelling, setCancelling] = useState(false);

  const isAccepted = latestRequest?.status === 'accepted';
  const isPending = latestRequest?.status === 'pending';
  const isRejected = latestRequest?.status === 'rejected' || latestRequest?.status === 'declined';
  const isCancelled = latestRequest?.status === 'cancelled';

  const metrics = donor.metrics ?? {
    totalRequestsReceived: 0,
    acceptedRequests: 0,
    rejectedRequests: 0,
    pendingRequests: 0,
    successfulDonations: 0,
    failedDonations: 0,
    cancelledDonations: 0,
    failedOrCancelledDonations: 0,
  };

  const eligibility = donor.eligibility ?? {
    isEligible: true,
    nextEligibleDate: null,
    daysRemaining: 0,
    eligibilityReason: 'Eligible to donate now',
  };

  const canReceiveRequest = donor.isAvailable && eligibility.isEligible;
  const revealedPhone =
    (isAccepted && latestRequest?.donorPhone) || donor.phone || null;

  async function handleCancel() {
    if (!latestRequest || !onCancelRequest) return;
    setCancelling(true);
    try {
      await onCancelRequest(latestRequest.id);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <article
      className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-4 transition-colors duration-150 ${
        isAccepted
          ? 'border-emerald-300 ring-1 ring-emerald-200'
          : 'border-stone-200 hover:border-stone-300'
      }`}
    >
      <div className="space-y-4">
        {/* Top Row: Name + Age + Blood Group */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/donors/${donor.id}`}
              className="font-display text-lg font-bold text-[#252B36] hover:text-[#C91F37] transition-colors truncate block"
            >
              {donor.fullName}
            </Link>
            <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
              Age {donor.age} yrs{donor.gender ? ` · ${donor.gender}` : ''}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-sm text-stone-600">
              <MapPin className="w-4 h-4 text-[#C91F37] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {donor.city}, {donor.district}, {donor.state}
              </span>
            </div>
          </div>

          <div
            className="shrink-0 w-12 h-12 rounded-lg bg-[#C91F37] text-white font-mono text-base font-bold flex items-center justify-center tabular-nums"
            aria-label={`Blood group ${donor.bloodGroup}`}
          >
            {donor.bloodGroup}
          </div>
        </div>

        {/* Availability, Eligibility, Last Donation & Privacy-Aware Contact */}
        <div className="pt-3 border-t border-stone-100 space-y-2 text-xs sm:text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Availability</span>
            {donor.isAvailable ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Available
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-500">
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                Unavailable
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Medical Eligibility</span>
            {eligibility.isEligible ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Eligible Now
              </span>
            ) : (
              <span className="font-medium text-amber-700 tabular-nums">
                {eligibility.daysRemaining}d recovery left
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Last Donation</span>
            <span className="inline-flex items-center gap-1.5 text-[#252B36] tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
              {formatDate(donor.lastDonationDate)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Contact</span>
            <span className="font-mono text-xs text-stone-700 tabular-nums">
              {revealedPhone ? revealedPhone : `${donor.maskedPhone} (Consent on accept)`}
            </span>
          </div>
        </div>

        {/* Complete Donor History Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-[#FCEBED]/45 border border-[#F5C2C7]/70 text-center">
          <div>
            <p className="font-mono text-sm font-bold text-[#252B36] tabular-nums">
              {metrics.totalRequestsReceived}
            </p>
            <p className="text-[10px] text-stone-600">Received</p>
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
              {metrics.acceptedRequests}
            </p>
            <p className="text-[10px] text-stone-600">Accepted</p>
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-[#C91F37] tabular-nums">
              {metrics.rejectedRequests}
            </p>
            <p className="text-[10px] text-stone-600">Rejected</p>
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-amber-700 tabular-nums">
              {metrics.pendingRequests}
            </p>
            <p className="text-[10px] text-stone-600">Pending</p>
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-[#C91F37] tabular-nums">
              {metrics.successfulDonations}
            </p>
            <p className="text-[10px] text-stone-600">Completed</p>
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-stone-700 tabular-nums">
              {metrics.failedOrCancelledDonations}
            </p>
            <p className="text-[10px] text-stone-600">Failed/Canc.</p>
          </div>
        </div>

        {/* Live Request Status Banner */}
        {isAccepted && latestRequest && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
            <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Donor Accepted Your Request
            </p>
            {latestRequest.donorPhone && (
              <p className="flex items-center gap-1.5 font-mono font-semibold text-[#252B36] tabular-nums">
                <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <a href={`tel:${latestRequest.donorPhone}`} className="hover:underline">
                  {latestRequest.donorPhone}
                </a>
              </p>
            )}
            {latestRequest.donorEmail && (
              <p className="flex items-center gap-1.5 text-stone-700 truncate">
                <Mail className="w-3.5 h-3.5 text-stone-500 shrink-0" aria-hidden="true" />
                <a href={`mailto:${latestRequest.donorEmail}`} className="hover:underline truncate">
                  {latestRequest.donorEmail}
                </a>
              </p>
            )}
          </div>
        )}

        {isPending && (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span className="font-medium">Request Sent · Waiting for Donor Acceptance</span>
          </div>
        )}

        {isRejected && latestRequest && (
          <div className="p-2.5 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-xs text-[#C91F37] space-y-0.5">
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Donor Rejected Previous Request
            </p>
          </div>
        )}

        {isCancelled && (
          <div className="p-2.5 rounded-lg bg-stone-100 border border-stone-200 text-xs text-stone-700 flex items-center gap-2">
            <XCircle className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
            <span>Previous Request Cancelled</span>
          </div>
        )}
      </div>

      {/* Card Bottom Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
        <Link
          to={`/donors/${donor.id}`}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50 transition-colors whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          Details
        </Link>

        {isAccepted && latestRequest?.donorPhone ? (
          <a
            href={`tel:${latestRequest.donorPhone}`}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            Call Accepted Donor
          </a>
        ) : isPending && onCancelRequest ? (
          <button
            type="button"
            disabled={cancelling}
            onClick={() => void handleCancel()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold border border-stone-300 bg-white text-[#252B36] hover:bg-stone-50 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <XCircle className="w-4 h-4 shrink-0 text-stone-500" aria-hidden="true" />
            {cancelling ? 'Cancelling...' : 'Cancel Pending'}
          </button>
        ) : canReceiveRequest ? (
          onRequestContact ? (
            <button
              type="button"
              onClick={() => onRequestContact(donor)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#C91F37] text-white hover:bg-[#A8182D] transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
              Request Donation
            </button>
          ) : (
            <Link
              to={`/requests/new/${donor.id}`}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#C91F37] text-white hover:bg-[#A8182D] transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
              Request Donation
            </Link>
          )
        ) : (
          <span className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-lg text-xs font-semibold bg-stone-100 text-stone-500 text-center">
            {!donor.isAvailable ? 'Donor Unavailable' : 'In Recovery Window'}
          </span>
        )}
      </div>
    </article>
  );
}
