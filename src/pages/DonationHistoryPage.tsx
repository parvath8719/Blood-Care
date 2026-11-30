import {
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  HeartHandshake,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { extractApiError, historyApi } from '../services/api';
import type {
  DashboardChartsData,
  DonationHistoryItem,
  RequestStatus,
  SentRequestSummary,
} from '../types';

const EMPTY_SUMMARY: SentRequestSummary = {
  totalSent: 0,
  pending: 0,
  accepted: 0,
  rejected: 0,
  completed: 0,
  failed: 0,
  cancelled: 0,
  cancelledByDonor: 0,
  cancelledByRequester: 0,
};

const EMPTY_CHARTS: DashboardChartsData = {
  acceptedVsRejected: [],
  acceptedVsRejectedVsCancelled: [],
  successfulVsFailed: [],
  statusDistribution: [],
  monthlyActivity: [],
};

const FILTER_TABS: Array<{ key: 'all' | RequestStatus; label: string }> = [
  { key: 'all', label: 'All responses' },
  { key: 'accepted', label: 'Accepted requests' },
  { key: 'rejected', label: 'Rejected requests' },
  { key: 'cancelled', label: 'Cancelled requests' },
  { key: 'pending', label: 'Pending requests' },
  { key: 'completed', label: 'Completed donations' },
  { key: 'failed', label: 'Failed donations' },
];

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function getDonorResponseSummary(item: DonationHistoryItem): {
  label: string;
  classes: string;
} {
  const statusVal = item.finalStatus || item.status;
  if (statusVal === 'pending') {
    return {
      label: 'Pending Response',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (statusVal === 'accepted') {
    return {
      label: 'Accepted by Donor',
      classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (statusVal === 'rejected') {
    return {
      label: 'Rejected by Donor',
      classes: 'bg-[#FCEBED] text-[#C91F37] border-[#F5C2C7]',
    };
  }
  if (statusVal === 'cancelled') {
    if (item.cancelledBy === 'donor') {
      return {
        label: 'Cancelled by Donor',
        classes: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    }
    if (item.cancelledBy === 'admin') {
      return {
        label: 'Cancelled by Admin',
        classes: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    }
    return {
      label: 'Cancelled by Requester',
      classes: 'bg-orange-50 text-orange-800 border-orange-200',
    };
  }
  if (statusVal === 'completed') {
    return {
      label: 'Accepted & Completed',
      classes: 'bg-blue-50 text-blue-800 border-blue-200',
    };
  }
  return {
    label: 'Accepted, Then Failed',
    classes: 'bg-rose-100 text-rose-900 border-rose-300',
  };
}

export function DonationHistoryPage() {
  const { isAuthenticated, isDonor, isAdmin } = useAuth();
  const { lastRequestUpdate } = useNotifications();

  const [history, setHistory] = useState<DonationHistoryItem[]>([]);
  const [summary, setSummary] = useState<SentRequestSummary>(EMPTY_SUMMARY);
  const [charts, setCharts] = useState<DashboardChartsData>(EMPTY_CHARTS);

  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [scope, setScope] = useState<'all' | 'sent' | 'received' | 'admin'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<DonationHistoryItem | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await historyApi.getDonationHistory({
        status: statusFilter === 'all' ? undefined : statusFilter,
        scope: isAuthenticated ? scope : 'all',
        search: searchTerm.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setHistory(res.history ?? []);
      setSummary(res.summary ?? EMPTY_SUMMARY);
      setCharts(res.charts ?? EMPTY_CHARTS);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load donor response history and statistics.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, scope, isAuthenticated, searchTerm, startDate, endDate]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (lastRequestUpdate) {
      void loadHistory();
    }
  }, [lastRequestUpdate, loadHistory]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void loadHistory();
  }

  function handleResetFilters() {
    setStatusFilter('all');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    setScope('all');
  }

  const hasActiveFilters =
    statusFilter !== 'all' ||
    searchTerm.trim() !== '' ||
    startDate !== '' ||
    endDate !== '' ||
    scope !== 'all';

  return (
    <div className="bg-white min-h-[calc(100vh-140px)]">
      {/* Header Banner */}
      <section className="bg-[#FCEBED]/55 border-b border-[#F5C2C7]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C91F37]">
                <History className="w-4 h-4" aria-hidden="true" />
                <span>Donor Response History &amp; Statistics</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#252B36]">
                Donor Response History &amp; Request Tracking
              </h1>
              <p className="text-sm text-stone-600 max-w-2xl">
                Live donor response analytics, status changes, cancellation tracking, and verified
                donation outcomes aggregated directly from database records.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isAuthenticated && (
                <select
                  aria-label="Filter record scope"
                  value={scope}
                  onChange={(e) =>
                    setScope(e.target.value as 'all' | 'sent' | 'received' | 'admin')
                  }
                  className="px-3 py-2 text-xs font-semibold border border-stone-300 rounded-lg bg-white text-[#252B36] focus:outline-none focus:border-[#C91F37]"
                >
                  <option value="all">All Donor Responses</option>
                  {isAdmin && <option value="admin">All System Records (Admin)</option>}
                  <option value="sent">Requests I Sent</option>
                  {isDonor && <option value="received">Requests Sent to Me</option>}
                </select>
              )}

              <button
                type="button"
                onClick={() => void loadHistory()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D] transition-colors shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Refresh Data
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {error && (
          <div className="p-4 rounded-xl bg-[#FCEBED] border border-[#F5C2C7] text-sm text-[#C91F37]">
            {error}
          </div>
        )}

        {/* 1. 8 Donor Response Statistic Cards */}
        <section aria-label="Donor Response Statistics" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Donor Response Statistics
            </h2>
            <span className="text-xs text-stone-500">
              Accepted requests are tracked separately from completed donations
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* 1. Total Sent */}
            <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>Total Requests Sent</span>
                <Send className="w-4 h-4 text-[#252B36]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#252B36] tabular-nums">
                {summary.totalSent}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">All matching donation requests</p>
            </div>

            {/* 2. Accepted by Donors */}
            <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                <span>Accepted by Donors</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
                {summary.accepted}
              </p>
              <p className="mt-1 text-[11px] text-emerald-700/80">Awaiting donation completion</p>
            </div>

            {/* 3. Rejected by Donors */}
            <div className="bg-white border border-[#F5C2C7] rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-[#C91F37]">
                <span>Rejected by Donors</span>
                <XCircle className="w-4 h-4 text-[#C91F37]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#C91F37] tabular-nums">
                {summary.rejected}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Declined upon donor review</p>
            </div>

            {/* 4. Cancelled by Donors */}
            <div className="bg-white border border-orange-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-orange-800">
                <span>Cancelled by Donors</span>
                <UserX className="w-4 h-4 text-orange-600" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-orange-700 tabular-nums">
                {summary.cancelledByDonor ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Withdrawn by assigned donor</p>
            </div>

            {/* 5. Cancelled by Requesters */}
            <div className="bg-white border border-orange-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-orange-900">
                <span>Cancelled by Requesters</span>
                <Ban className="w-4 h-4 text-orange-600" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-orange-800 tabular-nums">
                {summary.cancelledByRequester ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Withdrawn by requester</p>
            </div>

            {/* 6. Still Pending */}
            <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                <span>Requests Still Pending</span>
                <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums">
                {summary.pending}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">Waiting for donor response</p>
            </div>

            {/* 7. Successfully Completed */}
            <div className="bg-white border border-blue-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                <span>Donations Completed</span>
                <HeartHandshake className="w-4 h-4 text-blue-600" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-blue-700 tabular-nums">
                {summary.completed}
              </p>
              <p className="mt-1 text-[11px] text-blue-700/80">Verified completed donations</p>
            </div>

            {/* 8. Donations Failed */}
            <div className="bg-rose-950 text-white border border-rose-950 rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-rose-100">
                <span>Donations Failed</span>
                <AlertTriangle className="w-4 h-4 text-rose-300" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                {summary.failed}
              </p>
              <p className="mt-1 text-[11px] text-rose-200">Unsuccessful after acceptance</p>
            </div>
          </div>
        </section>

        {/* 2. Filters and Search */}
        <section
          aria-label="Filter and search donor responses"
          className="bg-white border border-stone-200 rounded-xl p-5 space-y-4 shadow-sm"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <form onSubmit={handleSearchSubmit} className="lg:col-span-5">
              <label
                htmlFor="history-search"
                className="block text-xs font-semibold text-[#252B36] mb-1.5"
              >
                Search by Donor Name or Request ID
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="history-search"
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search donor name, Request ID, blood group, hospital..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </form>

            <div className="lg:col-span-3">
              <label
                htmlFor="history-start-date"
                className="block text-xs font-semibold text-[#252B36] mb-1.5"
              >
                From Request Date
              </label>
              <div className="relative">
                <Calendar
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="history-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="history-end-date"
                className="block text-xs font-semibold text-[#252B36] mb-1.5"
              >
                To Request Date
              </label>
              <div className="relative">
                <Calendar
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="history-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
                />
              </div>
            </div>

            <div className="lg:col-span-1 flex justify-end">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                  title="Reset all filters"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Status Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#FCEBED]/50 p-1.5 rounded-lg border border-[#F5C2C7]/50">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-[#C91F37] text-white shadow-sm'
                    : 'text-[#252B36] hover:bg-white/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Donor Response History Table */}
        <section className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-[#FAF9F6] border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[#252B36] text-base">
                Donor Response History
              </h2>
              <p className="text-xs text-stone-500">
                Click any row or Request ID to inspect the complete status change audit timeline
              </p>
            </div>
            <span className="text-xs font-semibold text-[#252B36] bg-[#FCEBED] px-2.5 py-1 rounded-md border border-[#F5C2C7] tabular-nums">
              Showing {history.length} {history.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-xs font-bold uppercase tracking-wider text-[#252B36]">
                  <th className="py-3.5 px-4">Request ID</th>
                  <th className="py-3.5 px-4">Donor Name</th>
                  <th className="py-3.5 px-4">Blood Group</th>
                  <th className="py-3.5 px-4">Request Date</th>
                  <th className="py-3.5 px-4">Donor Response</th>
                  <th className="py-3.5 px-4">Response Date</th>
                  <th className="py-3.5 px-4">Final Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-stone-500">
                      Loading donor response history from database...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center">
                      <History className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[#252B36]">
                        No donor response records found matching these filters
                      </p>
                      <p className="text-xs text-stone-500 mt-1">
                        Try clearing your search or date filter, or submit a blood request from Find
                        Donors.
                      </p>
                    </td>
                  </tr>
                ) : (
                  history.map((item) => {
                    const statusVal = item.finalStatus || item.status;
                    const donorResponse = getDonorResponseSummary(item);

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedEntry(item)}
                        className="hover:bg-[#FCEBED]/30 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEntry(item);
                            }}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#C91F37] hover:underline"
                          >
                            {item.requestCode}
                            <Eye className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#252B36] whitespace-nowrap">
                            {item.donorName}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate max-w-[200px]">
                            {item.hospitalName}
                            {item.hospitalLocation ? ` · ${item.hospitalLocation}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded bg-[#C91F37] text-white font-mono text-xs font-bold">
                            {item.requiredBloodGroup}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-700 tabular-nums whitespace-nowrap">
                          {formatDate(item.requestDate || item.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ${donorResponse.classes}`}
                          >
                            {donorResponse.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-700 tabular-nums whitespace-nowrap">
                          {formatDate(item.responseDate || item.respondedAt || item.cancelledAt)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={statusVal} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Response Analytics Charts */}
        <section aria-label="Response Analytics">
          <AnalyticsCharts charts={charts} titlePrefix="Response Analytics" />
        </section>
      </div>

      {/* Complete Audit Trail & Details Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="w-full max-w-xl bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#FCEBED]/60 border-b border-stone-200 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-[#C91F37]">
                  {selectedEntry.requestCode}
                </p>
                <h2 className="font-display text-lg font-bold text-[#252B36]">
                  Complete Donor Response &amp; Audit Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-stone-500 hover:bg-stone-200/70"
                aria-label="Close details modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4 bg-[#FAF9F6] border border-stone-200 rounded-lg p-4">
                <div>
                  <span className="text-xs text-stone-500 block">Donor Name</span>
                  <strong className="text-[#252B36]">{selectedEntry.donorName}</strong>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Blood Group</span>
                  <strong className="font-mono text-[#C91F37]">
                    {selectedEntry.requiredBloodGroup}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Requester Name</span>
                  <strong className="text-[#252B36]">{selectedEntry.requesterName}</strong>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Final Status</span>
                  <div className="mt-1">
                    <StatusBadge status={selectedEntry.finalStatus || selectedEntry.status} />
                  </div>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Hospital</span>
                  <strong className="text-[#252B36]">{selectedEntry.hospitalName}</strong>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Location</span>
                  <strong className="text-[#252B36]">{selectedEntry.hospitalLocation}</strong>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Request Date</span>
                  <span className="tabular-nums">
                    {formatDate(selectedEntry.requestDate || selectedEntry.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Response Date</span>
                  <span className="tabular-nums">
                    {formatDate(
                      selectedEntry.responseDate ||
                        selectedEntry.respondedAt ||
                        selectedEntry.cancelledAt
                    )}
                  </span>
                </div>
              </div>

              {selectedEntry.donorResponseNote && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>Donor Response Note:</strong> &ldquo;{selectedEntry.donorResponseNote}&rdquo;
                </div>
              )}

              {selectedEntry.donorPhone && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>Consented Donor Contact:</strong> Phone: {selectedEntry.donorPhone}
                  {selectedEntry.donorEmail ? ` · Email: ${selectedEntry.donorEmail}` : ''}
                </div>
              )}

              {selectedEntry.failureReason && (
                <div className="p-3 rounded-lg bg-[#FCEBED] border border-[#F5C2C7] text-xs text-[#C91F37]">
                  <strong>Failure Reason:</strong> {selectedEntry.failureReason}
                </div>
              )}

              {selectedEntry.notes && (
                <div className="text-xs text-stone-600">
                  <strong>Clinical Notes:</strong> {selectedEntry.notes}
                </div>
              )}

              <div className="space-y-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-stone-500">
                  Status Change Audit Log
                </h3>
                <div className="space-y-2.5 border-l-2 border-[#C91F37]/30 pl-4">
                  {selectedEntry.statusHistory.map((h, i) => (
                    <div key={`${h.changedAt}-${i}`} className="text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold capitalize text-[#252B36]">{h.status}</span>
                        <span className="font-mono text-stone-400">
                          {new Date(h.changedAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-stone-600">{h.note}</p>
                      <p className="text-[11px] text-stone-400">
                        By {h.changedByName} ({h.changedByRole})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
