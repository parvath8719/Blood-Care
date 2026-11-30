import {
  Calendar,
  CheckCircle2,
  Droplet,
  HeartHandshake,
  Inbox,
  PlusCircle,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { DashboardShell } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { donorApi, extractApiError, requestApi } from '../services/api';
import type {
  DashboardChartsData,
  DonationRequestItem,
  DonorEligibility,
  DonorRequestMetrics,
  FullDonor,
  SentRequestSummary,
} from '../types';

interface DashboardState {
  sentSummary: SentRequestSummary;
  charts: DashboardChartsData;
  recentSentRequests: DonationRequestItem[];
  donorOverview: {
    donor: FullDonor;
    eligibility: DonorEligibility;
    metrics: DonorRequestMetrics;
    incomingRequests: DonationRequestItem[];
  } | null;
  unreadNotifications: number;
}

export function MyDashboardPage() {
  const { setDonorProfile } = useAuth();
  const { lastRequestUpdate } = useNotifications();

  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await requestApi.getMyDashboard();
      setData(res);
      if (res.donorOverview?.donor) {
        setDonorProfile(res.donorOverview.donor);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, [setDonorProfile]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (lastRequestUpdate) {
      void loadDashboard();
    }
  }, [lastRequestUpdate, loadDashboard]);

  async function handleToggleAvailability() {
    if (!data?.donorOverview) return;
    setTogglingAvailability(true);
    setError('');
    setFeedback('');
    try {
      const next = !data.donorOverview.donor.isAvailable;
      const res = await donorApi.updateMyProfile({ isAvailable: next });
      setDonorProfile(res.donor);
      setFeedback(
        next
          ? 'Your donor profile is now marked Available for blood requests.'
          : 'Your donor profile is now marked Unavailable (Resting).'
      );
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update availability status.'));
    } finally {
      setTogglingAvailability(false);
    }
  }

  return (
    <DashboardShell
      title="Personal Dashboard & Analytics"
      subtitle="Live request statistics, donor readiness, and real-time donation trends from your account."
      actions={
        <>
          <button
            type="button"
            onClick={() => void loadDashboard()}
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
            Send Donation Request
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
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {loading || !data ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-xl bg-white border border-stone-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Donor Personal Summary Section (shown for donors) */}
          {data.donorOverview && (
            <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#C91F37] text-white font-mono text-lg font-bold flex items-center justify-center shrink-0">
                    {data.donorOverview.donor.bloodGroup}
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#252B36]">
                      Donor Personal Summary
                    </h2>
                    <p className="text-xs text-stone-500">
                      {data.donorOverview.donor.city}, {data.donorOverview.donor.state} &middot;{' '}
                      {data.donorOverview.eligibility.eligibilityReason}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={togglingAvailability}
                  onClick={() => void handleToggleAvailability()}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    data.donorOverview.donor.isAvailable
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-stone-100 text-stone-700 border border-stone-300 hover:bg-stone-200'
                  }`}
                >
                  {data.donorOverview.donor.isAvailable ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      Available (Click to Pause)
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-stone-500" />
                      Unavailable (Click to Activate)
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-stone-200">
                  <p className="text-[11px] font-medium text-stone-500">Received</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#252B36] tabular-nums">
                    {data.donorOverview.metrics.totalRequestsReceived}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-[11px] font-medium text-amber-800">Pending</p>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
                    {data.donorOverview.metrics.pendingRequests}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-medium text-emerald-800">Accepted</p>
                  <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
                    {data.donorOverview.metrics.acceptedRequests}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FCEBED] border border-[#F5C2C7]">
                  <p className="text-[11px] font-medium text-[#C91F37]">Rejected</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#C91F37] tabular-nums">
                    {data.donorOverview.metrics.rejectedRequests}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#C91F37] text-white">
                  <p className="text-[11px] font-medium text-red-100">Donations Done</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                    {data.donorOverview.metrics.successfulDonations}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-stone-200">
                  <p className="text-[11px] font-medium text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Last Donation
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-[#252B36] tabular-nums">
                    {data.donorOverview.donor.lastDonationDate
                      ? new Date(data.donorOverview.donor.lastDonationDate).toLocaleDateString()
                      : 'None yet'}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-stone-200">
                  <p className="text-[11px] font-medium text-stone-500">Next Eligible</p>
                  <p className="mt-1 font-mono text-xs font-bold text-emerald-700 tabular-nums">
                    {data.donorOverview.eligibility.isEligible
                      ? 'Eligible Now'
                      : data.donorOverview.eligibility.nextEligibleDate
                      ? new Date(data.donorOverview.eligibility.nextEligibleDate).toLocaleDateString()
                      : 'Pending'}
                  </p>
                </div>
              </div>

              {data.donorOverview.incomingRequests.length > 0 && (
                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-stone-600">
                    You have{' '}
                    <strong className="text-[#C91F37]">
                      {data.donorOverview.metrics.pendingRequests} pending
                    </strong>{' '}
                    incoming requests awaiting response.
                  </span>
                  <Link
                    to="/incoming-requests"
                    className="inline-flex items-center gap-1 font-semibold text-[#C91F37] hover:underline"
                  >
                    <Inbox className="w-3.5 h-3.5" /> Manage Incoming Requests &rarr;
                  </Link>
                </div>
              )}
            </section>
          )}

          {/* Sent Request Tracking KPI Cards */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#252B36] flex items-center gap-2">
                <Send className="w-4 h-4 text-[#C91F37]" aria-hidden="true" />
                My Sent Requests Summary
              </h2>
              <Link
                to="/my-requests"
                className="text-xs font-semibold text-[#C91F37] hover:underline"
              >
                View All Sent Requests &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs font-medium text-stone-500">Total Sent</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#252B36] tabular-nums">
                  {data.sentSummary.totalSent}
                </p>
              </div>
              <div className="bg-white border border-amber-200 rounded-xl p-4">
                <p className="text-xs font-medium text-amber-800">Pending</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {data.sentSummary.pending}
                </p>
              </div>
              <div className="bg-white border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-medium text-emerald-800">Accepted</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {data.sentSummary.accepted}
                </p>
              </div>
              <div className="bg-white border border-[#F5C2C7] rounded-xl p-4">
                <p className="text-xs font-medium text-[#C91F37]">Rejected</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
                  {data.sentSummary.rejected}
                </p>
              </div>
              <div className="bg-[#C91F37] text-white rounded-xl p-4">
                <p className="text-xs font-medium text-red-100">Completed</p>
                <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                  {data.sentSummary.completed}
                </p>
              </div>
              <div className="bg-[#252B36] text-white rounded-xl p-4">
                <p className="text-xs font-medium text-stone-300">Failed</p>
                <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                  {data.sentSummary.failed}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4 col-span-2 sm:col-span-1">
                <p className="text-xs font-medium text-stone-500">Cancelled</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-stone-700 tabular-nums">
                  {data.sentSummary.cancelled}
                </p>
              </div>
            </div>
          </section>

          {/* 4 Live Database Charts */}
          <AnalyticsCharts
            charts={data.charts}
            titlePrefix="Donation & Request Analytics"
          />

          {/* Recent Activity Feed */}
          <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#252B36] flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-[#C91F37]" aria-hidden="true" />
                Recent Sent Requests
              </h2>
              <Link
                to="/donation-history"
                className="text-xs font-semibold text-[#C91F37] hover:underline"
              >
                Full Donation History &rarr;
              </Link>
            </div>

            {data.recentSentRequests.length === 0 ? (
              <div className="py-8 text-center space-y-2 bg-[#FAF9F6] rounded-lg border border-stone-100">
                <Droplet className="w-6 h-6 text-[#C91F37] mx-auto" />
                <p className="text-sm font-semibold text-[#252B36]">
                  No sent donation requests yet
                </p>
                <p className="text-xs text-stone-500">
                  Search compatible donors to send your first verified donation request.
                </p>
                <div className="pt-1">
                  <Link
                    to="/find-donors"
                    className="inline-flex px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
                  >
                    Search Blood Donors
                  </Link>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {data.recentSentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-stone-500">{req.requestCode}</span>
                        <span className="px-2 py-0.5 rounded bg-[#C91F37] text-white font-mono text-xs font-bold">
                          {req.requiredBloodGroup}
                        </span>
                        <span className="font-semibold text-sm text-[#252B36]">
                          {req.donorName}
                        </span>
                        <StatusBadge status={req.status} />
                      </div>
                      <p className="text-xs text-stone-500">
                        {req.hospitalName} ({req.hospitalLocation}) &middot; Required{' '}
                        {new Date(req.requiredDonationDate).toLocaleDateString()}
                      </p>
                    </div>
                    <Link
                      to="/my-requests"
                      className="text-xs font-semibold text-[#C91F37] hover:underline shrink-0"
                    >
                      Manage &rarr;
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
