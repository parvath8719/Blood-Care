import {
  AlertTriangle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  HeartHandshake,
  Inbox,
  Mail,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { DashboardShell } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { useNotifications } from '../hooks/useNotifications';
import { extractApiError, requestApi } from '../services/api';
import type {
  DonationRequestItem,
  DonorEligibility,
  DonorRequestMetrics,
  RequestStatus,
} from '../types';

type ModalIntent =
  | { type: 'accept'; request: DonationRequestItem }
  | { type: 'reject'; request: DonationRequestItem }
  | { type: 'cancel'; request: DonationRequestItem }
  | { type: 'complete'; request: DonationRequestItem }
  | { type: 'fail'; request: DonationRequestItem };

export function IncomingRequestsPage() {
  const { lastRequestUpdate } = useNotifications();
  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [metrics, setMetrics] = useState<DonorRequestMetrics | null>(null);
  const [eligibility, setEligibility] = useState<DonorEligibility | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | RequestStatus>('all');

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [modalIntent, setModalIntent] = useState<ModalIntent | null>(null);

  const loadIncoming = useCallback(async () => {
    setError('');
    try {
      const res = await requestApi.getIncomingRequests();
      setRequests(res.requests);
      setMetrics(res.metrics);
      setEligibility(res.eligibility);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load incoming blood donation requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIncoming();
  }, [loadIncoming]);

  useEffect(() => {
    if (lastRequestUpdate) {
      void loadIncoming();
    }
  }, [lastRequestUpdate, loadIncoming]);

  async function handleConfirmModal(payload: { inputValue: string; dateValue?: string }) {
    if (!modalIntent) return;
    setActionLoading(true);
    setError('');
    setFeedback('');

    try {
      const id = modalIntent.request.id;
      if (modalIntent.type === 'accept') {
        const res = await requestApi.respondToRequest(id, {
          status: 'accepted',
          responseNote: payload.inputValue,
        });
        setFeedback(res.message);
      } else if (modalIntent.type === 'reject') {
        const res = await requestApi.respondToRequest(id, {
          status: 'rejected',
          responseNote: payload.inputValue,
        });
        setFeedback(res.message);
      } else if (modalIntent.type === 'cancel') {
        const res = await requestApi.cancelRequest(id, payload.inputValue);
        setFeedback(res.message);
      } else if (modalIntent.type === 'complete') {
        const res = await requestApi.markCompleted(id, {
          donationDate: payload.dateValue,
          note: payload.inputValue,
        });
        setFeedback(res.message);
      } else if (modalIntent.type === 'fail') {
        const res = await requestApi.markFailed(id, {
          failureReason: payload.inputValue,
        });
        setFeedback(res.message);
      }

      setModalIntent(null);
      await loadIncoming();
    } catch (err) {
      setError(extractApiError(err, 'Action could not be completed.'));
    } finally {
      setActionLoading(false);
    }
  }

  const visibleRequests =
    filterStatus === 'all' ? requests : requests.filter((r) => r.status === filterStatus);

  return (
    <DashboardShell
      title="Incoming Donation Requests"
      subtitle="Review hospital requests sent to you, accept or reject pending requests, and record completed donations."
      actions={
        <button
          type="button"
          onClick={() => void loadIncoming()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Refresh Queue
        </button>
      }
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

      {eligibility && !eligibility.isEligible && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
          <strong>Medical Recovery Window:</strong> {eligibility.eligibilityReason}. You cannot
          accept new donation requests until your recovery window ends.
        </div>
      )}

      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <p className="text-xs text-stone-500">Total Received</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#252B36] tabular-nums">
              {metrics.totalRequestsReceived}
            </p>
          </div>
          <div className="bg-white border border-amber-200 rounded-xl p-4">
            <p className="text-xs text-amber-800">Pending</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
              {metrics.pendingRequests}
            </p>
          </div>
          <div className="bg-white border border-emerald-200 rounded-xl p-4">
            <p className="text-xs text-emerald-800">Accepted</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {metrics.acceptedRequests}
            </p>
          </div>
          <div className="bg-white border border-[#F5C2C7] rounded-xl p-4">
            <p className="text-xs text-[#C91F37]">Rejected</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
              {metrics.rejectedRequests}
            </p>
          </div>
          <div className="bg-[#C91F37] text-white rounded-xl p-4 col-span-2 sm:col-span-1">
            <p className="text-xs text-red-100">Completed</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {metrics.successfulDonations}
            </p>
          </div>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#F3F2EE] p-1 rounded-lg w-fit">
        {(
          ['all', 'pending', 'accepted', 'rejected', 'completed', 'failed', 'cancelled'] as const
        ).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
              filterStatus === st
                ? 'bg-white text-[#252B36] shadow-sm'
                : 'text-stone-600 hover:text-[#252B36]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 rounded-xl bg-white border border-stone-200 animate-pulse" />
          ))}
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-2">
          <Inbox className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-display font-bold text-[#252B36]">No incoming requests found</p>
          <p className="text-xs text-stone-500">
            Requests matching your selected filter will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => (
            <article
              key={req.id}
              className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-stone-500">{req.requestCode}</span>
                    <span className="px-2 py-0.5 rounded bg-[#C91F37] text-white font-mono text-xs font-bold">
                      {req.requiredBloodGroup}
                    </span>
                    <h2 className="font-display text-lg font-bold text-[#252B36]">
                      {req.requesterName}
                    </h2>
                    <StatusBadge status={req.status} />
                    <span className="text-xs font-semibold text-[#C91F37]">{req.urgency}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-stone-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#C91F37]" />
                      {req.hospitalName} ({req.hospitalLocation})
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-4 h-4 text-stone-400" />
                      Required: {new Date(req.requiredDonationDate).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-stone-700">
                    <a
                      href={`tel:${req.requesterPhone}`}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold hover:text-[#C91F37]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C91F37]" />
                      {req.requesterPhone}
                    </a>
                    <a
                      href={`mailto:${req.requesterEmail}`}
                      className="inline-flex items-center gap-1.5 hover:underline"
                    >
                      <Mail className="w-3.5 h-3.5 text-stone-400" />
                      {req.requesterEmail}
                    </a>
                  </div>

                  {req.notes && (
                    <p className="text-xs text-stone-600 bg-[#FAF9F6] border border-stone-100 rounded-lg p-3">
                      Clinical Notes: {req.notes}
                    </p>
                  )}

                  {req.status === 'failed' && req.failureReason && (
                    <p className="text-xs text-[#C91F37] font-medium">
                      Failure Reason: {req.failureReason}
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'accept', request: req })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept Request
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'reject', request: req })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#F5C2C7] bg-[#FCEBED] text-[#C91F37] text-xs font-semibold hover:bg-[#F9D5DA]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  )}

                  {req.status === 'accepted' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'complete', request: req })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
                      >
                        <HeartHandshake className="w-3.5 h-3.5" />
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'fail', request: req })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[#C91F37]" />
                        Mark Failed
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'cancel', request: req })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-orange-300 bg-orange-50 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Cancel Request
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalIntent && (
        <ConfirmActionModal
          open
          loading={actionLoading}
          onCancel={() => setModalIntent(null)}
          onConfirm={handleConfirmModal}
          title={
            modalIntent.type === 'accept'
              ? 'Accept Donation Request'
              : modalIntent.type === 'reject'
              ? 'Reject Donation Request'
              : modalIntent.type === 'cancel'
              ? 'Cancel Accepted Request'
              : modalIntent.type === 'complete'
              ? 'Confirm Donation Completed'
              : 'Mark Donation as Failed'
          }
          description={
            modalIntent.type === 'accept'
              ? `Accepting notifies ${modalIntent.request.requesterName} immediately and shares your consented contact details.`
              : modalIntent.type === 'reject'
              ? `Rejecting declines this request from ${modalIntent.request.requesterName}.`
              : modalIntent.type === 'cancel'
              ? `Cancelling notifies ${modalIntent.request.requesterName} that you can no longer fulfill this request and records a donor cancellation in History.`
              : modalIntent.type === 'complete'
              ? `Confirm that this blood donation at ${modalIntent.request.hospitalName} actually took place. Your last donation date will be updated.`
              : `Please record the reason why the accepted donation for ${modalIntent.request.hospitalName} could not be completed.`
          }
          confirmLabel={
            modalIntent.type === 'accept'
              ? 'Confirm Acceptance'
              : modalIntent.type === 'reject'
              ? 'Confirm Rejection'
              : modalIntent.type === 'cancel'
              ? 'Confirm Cancellation'
              : modalIntent.type === 'complete'
              ? 'Confirm Completed'
              : 'Record Failed Donation'
          }
          confirmTone={
            modalIntent.type === 'accept' || modalIntent.type === 'complete' ? 'success' : 'danger'
          }
          extraDateLabel={
            modalIntent.type === 'complete' ? 'Actual Donation Date' : undefined
          }
          extraDateDefault={
            modalIntent.type === 'complete' ? new Date().toISOString().split('T')[0] : ''
          }
          inputLabel={
            modalIntent.type === 'fail'
              ? 'Failure Reason'
              : modalIntent.type === 'cancel'
              ? 'Cancellation Reason (Optional)'
              : modalIntent.type === 'complete'
              ? 'Completion Note (Optional)'
              : 'Response Note to Requester (Optional)'
          }
          inputPlaceholder={
            modalIntent.type === 'fail'
              ? 'e.g. Low hemoglobin screening or patient no longer required unit...'
              : modalIntent.type === 'cancel'
              ? 'e.g. Unexpected schedule conflict or medical reason...'
              : 'e.g. Available after 4 PM at hospital blood bank...'
          }
          inputRequired={modalIntent.type === 'fail'}
        />
      )}
    </DashboardShell>
  );
}
