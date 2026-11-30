import {
  AlertTriangle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  HeartHandshake,
  Mail,
  Phone,
  PlusCircle,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { DashboardShell } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { useNotifications } from '../hooks/useNotifications';
import { extractApiError, requestApi } from '../services/api';
import type { DonationRequestItem, RequestStatus, SentRequestSummary } from '../types';

type SentModalIntent =
  | { type: 'cancel'; request: DonationRequestItem }
  | { type: 'complete'; request: DonationRequestItem }
  | { type: 'fail'; request: DonationRequestItem };

export function MySentRequestsPage() {
  const { lastRequestUpdate } = useNotifications();

  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [summary, setSummary] = useState<SentRequestSummary | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | RequestStatus>('all');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalIntent, setModalIntent] = useState<SentModalIntent | null>(null);
  const [detailItem, setDetailItem] = useState<DonationRequestItem | null>(null);

  const loadSentRequests = useCallback(async () => {
    setError('');
    try {
      const res = await requestApi.getMySentRequests();
      setRequests(res.requests);
      setSummary(res.summary);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your sent donation requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSentRequests();
  }, [loadSentRequests]);

  useEffect(() => {
    if (lastRequestUpdate) {
      void loadSentRequests();
    }
  }, [lastRequestUpdate, loadSentRequests]);

  async function handleConfirmModal(payload: { inputValue: string; dateValue?: string }) {
    if (!modalIntent) return;
    setActionLoading(true);
    setError('');
    setFeedback('');

    try {
      const id = modalIntent.request.id;
      if (modalIntent.type === 'cancel') {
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
      await loadSentRequests();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update request status.'));
    } finally {
      setActionLoading(false);
    }
  }

  const visibleRequests =
    filterStatus === 'all' ? requests : requests.filter((r) => r.status === filterStatus);

  return (
    <DashboardShell
      title="My Sent Requests"
      subtitle="Monitor donor responses in real time, coordinate accepted requests, and record donation outcomes."
      actions={
        <>
          <button
            type="button"
            onClick={() => void loadSentRequests()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
          <Link
            to="/send-request"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            New Request
          </Link>
        </>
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

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="bg-white border border-stone-200 rounded-xl p-3.5">
            <p className="text-[11px] text-stone-500">Sent</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#252B36] tabular-nums">
              {summary.totalSent}
            </p>
          </div>
          <div className="bg-white border border-amber-200 rounded-xl p-3.5">
            <p className="text-[11px] text-amber-800">Pending</p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
              {summary.pending}
            </p>
          </div>
          <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
            <p className="text-[11px] text-emerald-800">Accepted</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {summary.accepted}
            </p>
          </div>
          <div className="bg-white border border-[#F5C2C7] rounded-xl p-3.5">
            <p className="text-[11px] text-[#C91F37]">Rejected</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#C91F37] tabular-nums">
              {summary.rejected}
            </p>
          </div>
          <div className="bg-[#C91F37] text-white rounded-xl p-3.5">
            <p className="text-[11px] text-red-100">Completed</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">{summary.completed}</p>
          </div>
          <div className="bg-[#252B36] text-white rounded-xl p-3.5">
            <p className="text-[11px] text-stone-300">Failed</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">{summary.failed}</p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-3.5 col-span-2 sm:col-span-1">
            <p className="text-[11px] text-stone-500">Cancelled</p>
            <p className="mt-1 font-mono text-xl font-bold text-stone-700 tabular-nums">
              {summary.cancelled}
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
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
          <Send className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-display font-bold text-[#252B36]">No sent requests found</p>
          <p className="text-xs text-stone-500">
            Search compatible blood donors and submit a request to track live updates here.
          </p>
          <Link
            to="/find-donors"
            className="inline-flex px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
          >
            Find Blood Donors
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => (
            <article
              key={req.id}
              className={`bg-white border rounded-xl p-5 sm:p-6 space-y-4 ${
                req.status === 'accepted' ? 'border-emerald-300' : 'border-stone-200'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-stone-500">{req.requestCode}</span>
                    <span className="px-2 py-0.5 rounded bg-[#C91F37] text-white font-mono text-xs font-bold">
                      {req.requiredBloodGroup}
                    </span>
                    <Link
                      to={`/donors/${req.donorId}`}
                      className="font-display text-lg font-bold text-[#252B36] hover:text-[#C91F37]"
                    >
                      {req.donorName}
                    </Link>
                    <StatusBadge status={req.status} />
                    <span className="text-xs text-stone-500">{req.urgency}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-stone-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#C91F37]" />
                      {req.hospitalName} ({req.hospitalLocation})
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-4 h-4 text-stone-400" />
                      Required: {new Date(req.requiredDonationDate).toLocaleDateString()}
                    </span>
                  </div>

                  {req.status === 'accepted' && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
                      <p className="font-semibold text-emerald-800">
                        Donor Accepted — Coordinate Your Hospital Donation
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-[#252B36]">
                        {req.donorPhone && (
                          <a
                            href={`tel:${req.donorPhone}`}
                            className="inline-flex items-center gap-1.5 font-mono font-semibold hover:text-[#C91F37]"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-700" />
                            {req.donorPhone}
                          </a>
                        )}
                        {req.donorEmail && (
                          <a
                            href={`mailto:${req.donorEmail}`}
                            className="inline-flex items-center gap-1.5 hover:underline"
                          >
                            <Mail className="w-3.5 h-3.5 text-stone-500" />
                            {req.donorEmail}
                          </a>
                        )}
                      </div>
                      {req.donorResponseNote && (
                        <p className="text-stone-700 italic">
                          Note: &ldquo;{req.donorResponseNote}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                  {req.status === 'rejected' && req.donorResponseNote && (
                    <p className="text-xs text-[#C91F37]">
                      Donor Response: &ldquo;{req.donorResponseNote}&rdquo;
                    </p>
                  )}

                  {req.status === 'failed' && req.failureReason && (
                    <p className="text-xs text-[#C91F37] font-medium">
                      Failure Reason: {req.failureReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailItem(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Timeline
                  </button>

                  {req.status === 'accepted' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'complete', request: req })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
                      >
                        <HeartHandshake className="w-3.5 h-3.5" />
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalIntent({ type: 'fail', request: req })}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[#C91F37]" />
                        Mark Failed
                      </button>
                    </>
                  )}

                  {(req.status === 'pending' || req.status === 'accepted') && (
                    <button
                      type="button"
                      onClick={() => setModalIntent({ type: 'cancel', request: req })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Cancel
                    </button>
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
            modalIntent.type === 'cancel'
              ? 'Cancel Donation Request'
              : modalIntent.type === 'complete'
              ? 'Confirm Completed Donation'
              : 'Record Failed Donation'
          }
          description={
            modalIntent.type === 'cancel'
              ? `Cancelling ${modalIntent.request.requestCode} removes it from active pending/accepted counts without marking it as failed.`
              : modalIntent.type === 'complete'
              ? `Confirm that ${modalIntent.request.donorName} completed the blood donation at ${modalIntent.request.hospitalName}.`
              : `Specify why this accepted donation did not complete.`
          }
          confirmLabel={
            modalIntent.type === 'cancel'
              ? 'Confirm Cancellation'
              : modalIntent.type === 'complete'
              ? 'Confirm Completed'
              : 'Record Failed'
          }
          confirmTone={modalIntent.type === 'complete' ? 'success' : 'danger'}
          extraDateLabel={modalIntent.type === 'complete' ? 'Donation Date' : undefined}
          extraDateDefault={
            modalIntent.type === 'complete' ? new Date().toISOString().split('T')[0] : ''
          }
          inputLabel={
            modalIntent.type === 'fail'
              ? 'Failure Reason'
              : modalIntent.type === 'cancel'
              ? 'Cancellation Note (Optional)'
              : 'Confirmation Note (Optional)'
          }
          inputPlaceholder={
            modalIntent.type === 'fail'
              ? 'e.g. Donor deferred at screening or hospital postponed...'
              : 'Optional note...'
          }
          inputRequired={modalIntent.type === 'fail'}
        />
      )}

      {/* Status History Timeline Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-[#FCEBED]/50 border-b border-stone-200 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-stone-500">{detailItem.requestCode}</p>
                <h2 className="font-display text-base font-bold text-[#252B36]">
                  Request Status History
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-stone-500 hover:bg-stone-200/70"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[#252B36]">
                  {detailItem.donorName} ({detailItem.requiredBloodGroup})
                </span>
                <StatusBadge status={detailItem.status} />
              </div>

              <div className="space-y-3 border-l-2 border-[#FCEBED] pl-4">
                {detailItem.statusHistory.map((entry, idx) => (
                  <div key={`${entry.changedAt}-${idx}`} className="space-y-0.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-[#252B36]">
                        {entry.status}
                      </span>
                      <span className="font-mono text-stone-500">
                        {new Date(entry.changedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-stone-600">{entry.note}</p>
                    <p className="text-[11px] text-stone-400">
                      Updated by {entry.changedByName} ({entry.changedByRole})
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
