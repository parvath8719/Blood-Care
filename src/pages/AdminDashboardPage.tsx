import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Flag,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { DashboardShell } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { adminApi, extractApiError } from '../services/api';
import {
  BLOOD_GROUPS,
  type AccountReportItem,
  type AdminStats,
  type AuditLogItem,
  type AuthUser,
  type BloodGroup,
  type ContactMessageItem,
  type DonationRequestItem,
  type FullDonor,
  type Gender,
  type RequestStatus,
} from '../types';

type AdminTab =
  | 'overview'
  | 'donors'
  | 'users'
  | 'requests'
  | 'audit'
  | 'reports'
  | 'messages';

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [donors, setDonors] = useState<FullDonor[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [reports, setReports] = useState<AccountReportItem[]>([]);
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);

  const [donorSearch, setDonorSearch] = useState('');
  const [donorBloodGroup, setDonorBloodGroup] = useState('');
  const [donorAvailability, setDonorAvailability] = useState<'all' | 'available' | 'unavailable'>(
    'all'
  );
  const [requestStatusFilter, setRequestStatusFilter] = useState('');
  const [requestSearch, setRequestSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Edit Donor Modal with mandatory auditReason
  const [editingDonor, setEditingDonor] = useState<(FullDonor & { auditReason: string }) | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Override Request Modal
  const [overrideReq, setOverrideReq] = useState<{
    item: DonationRequestItem;
    status: RequestStatus;
    failureReason: string;
    auditReason: string;
  } | null>(null);

  // Resolve Report Modal
  const [resolvingReport, setResolvingReport] = useState<{
    report: AccountReportItem;
    status: 'resolved' | 'dismissed';
    suspendTarget: boolean;
  } | null>(null);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [
        statsRes,
        donorsRes,
        usersRes,
        requestsRes,
        logsRes,
        reportsRes,
        messagesRes,
      ] = await Promise.all([
        adminApi.getStats(),
        adminApi.getDonors({
          bloodGroup: donorBloodGroup || undefined,
          availability: donorAvailability,
          search: donorSearch || undefined,
        }),
        adminApi.getUsers(),
        adminApi.getRequests({
          status: requestStatusFilter || undefined,
          search: requestSearch || undefined,
        }),
        adminApi.getAuditLogs(),
        adminApi.getReports(),
        adminApi.getMessages(),
      ]);
      setStats(statsRes);
      setDonors(donorsRes.donors);
      setUsers(usersRes);
      setRequests(requestsRes.requests);
      setAuditLogs(logsRes);
      setReports(reportsRes);
      setMessages(messagesRes);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load administrator console data.'));
    } finally {
      setLoading(false);
    }
  }, [donorBloodGroup, donorAvailability, donorSearch, requestStatusFilter, requestSearch]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  async function handleSaveDonorEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingDonor) return;
    setError('');
    setFeedback('');
    try {
      await adminApi.updateDonor(editingDonor.id, {
        fullName: editingDonor.fullName,
        phone: editingDonor.phone,
        age: Number(editingDonor.age),
        gender: editingDonor.gender,
        bloodGroup: editingDonor.bloodGroup,
        state: editingDonor.state,
        district: editingDonor.district,
        city: editingDonor.city,
        address: editingDonor.address,
        isAvailable: editingDonor.isAvailable,
        auditReason: editingDonor.auditReason.trim() || 'Administrator record correction',
      });
      setFeedback(`Updated record for ${editingDonor.fullName} with audit log entry.`);
      setEditingDonor(null);
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update donor record.'));
    }
  }

  async function handleDeleteDonor(id: string) {
    setError('');
    setFeedback('');
    try {
      await adminApi.deleteDonor(id);
      setConfirmDeleteId(null);
      setFeedback('Donor record removed from the registry and logged in audit trail.');
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete donor record.'));
    }
  }

  async function handleToggleUserStatus(targetUser: AuthUser) {
    setError('');
    setFeedback('');
    try {
      const res = await adminApi.toggleUserStatus(
        targetUser.id,
        !targetUser.isActive,
        `Administrator ${!targetUser.isActive ? 'reactivated' : 'suspended'} account`
      );
      setFeedback(res.message);
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Could not update account status.'));
    }
  }

  async function handleOverrideRequest(e: FormEvent) {
    e.preventDefault();
    if (!overrideReq) return;
    setError('');
    setFeedback('');
    try {
      const res = await adminApi.overrideRequest(overrideReq.item.id, {
        status: overrideReq.status,
        auditReason: overrideReq.auditReason.trim(),
        failureReason:
          overrideReq.status === 'failed' ? overrideReq.failureReason.trim() : undefined,
      });
      setFeedback(res.message);
      setOverrideReq(null);
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to override request status.'));
    }
  }

  async function handleResolveReportConfirm(payload: { inputValue: string }) {
    if (!resolvingReport) return;
    setError('');
    setFeedback('');
    try {
      const res = await adminApi.resolveReport(resolvingReport.report.id, {
        status: resolvingReport.status,
        resolutionNote: payload.inputValue || 'Reviewed by administrator',
        suspendTarget: resolvingReport.suspendTarget,
      });
      setFeedback(res.message);
      setResolvingReport(null);
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to resolve report.'));
    }
  }

  async function handleMarkMessageReviewed(id: string) {
    setError('');
    try {
      await adminApi.markMessageReviewed(id);
      await loadAllAdminData();
    } catch (err) {
      setError(extractApiError(err, 'Could not mark message as reviewed.'));
    }
  }

  const tabs: Array<{ id: AdminTab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview & Reports' },
    { id: 'donors', label: 'Donors', badge: stats?.totalDonors },
    { id: 'users', label: 'Users', badge: stats?.totalUsers },
    { id: 'requests', label: 'Requests', badge: stats?.totalDonationRequests },
    { id: 'audit', label: 'Audit Trail', badge: auditLogs.length },
    { id: 'reports', label: 'Reported Accounts', badge: stats?.openReports },
    { id: 'messages', label: 'Inbox', badge: stats?.unreadMessages },
  ];

  return (
    <DashboardShell
      title="Administrator Operations Console"
      subtitle="Full registry oversight across donors, users, donation requests, reported accounts, and audit logs."
      actions={
        <button
          type="button"
          onClick={() => void loadAllAdminData()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-[#252B36] hover:bg-stone-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Console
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

      {/* Horizontal Admin Console Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-stone-200 p-1.5 rounded-xl">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#C91F37] text-white'
                : 'text-[#252B36] hover:bg-stone-100'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.badge === 'number' && (
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] tabular-nums ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs font-medium text-stone-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#C91F37]" /> Registered Donors
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-[#252B36] tabular-nums">
                {stats?.totalDonors ?? 0}
              </p>
              <p className="text-[11px] text-emerald-700 mt-1 tabular-nums">
                {stats?.availableDonors ?? 0} available now
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs font-medium text-stone-500 flex items-center gap-1.5">
                <UserCog className="w-3.5 h-3.5 text-[#C91F37]" /> Registered Users
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-[#252B36] tabular-nums">
                {stats?.totalUsers ?? 0}
              </p>
              <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
                {stats?.activeUsers ?? 0} active accounts
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs font-medium text-stone-500 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#C91F37]" /> Total Requests
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-[#252B36] tabular-nums">
                {stats?.totalDonationRequests ?? 0}
              </p>
              <p className="text-[11px] text-amber-700 mt-1 tabular-nums">
                {stats?.pendingRequests ?? 0} pending response
              </p>
            </div>
            <div className="bg-[#C91F37] text-white rounded-xl p-5">
              <p className="text-xs font-medium text-red-100 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> Completed Donations
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {stats?.completedDonations ?? 0}
              </p>
              <p className="text-[11px] text-red-100 mt-1 tabular-nums">
                {stats?.rejectedRequests ?? 0} rejected · {stats?.failedRequests ?? 0} failed
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-amber-200 rounded-xl p-4">
              <p className="text-xs text-amber-800">Pending Requests</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {stats?.pendingRequests ?? 0}
              </p>
            </div>
            <div className="bg-white border border-[#F5C2C7] rounded-xl p-4">
              <p className="text-xs text-[#C91F37]">Rejected Requests</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
                {stats?.rejectedRequests ?? 0}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <p className="text-xs text-stone-600">Failed Requests</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#252B36] tabular-nums">
                {stats?.failedRequests ?? 0}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <p className="text-xs text-stone-600">Open Account Reports</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#C91F37] tabular-nums">
                {stats?.openReports ?? 0}
              </p>
            </div>
          </div>

          {stats?.charts && (
            <AnalyticsCharts
              charts={stats.charts}
              titlePrefix="Platform-Wide Donation Activity & Reports"
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#252B36]">
                Donors by Blood Group
              </h2>
              <div className="space-y-3">
                {stats?.byBloodGroup.map((item) => {
                  const maxVal = Math.max(
                    1,
                    ...(stats?.byBloodGroup.map((b) => b.total) ?? [1])
                  );
                  const pct = Math.round((item.total / maxVal) * 100);
                  return (
                    <div key={item.bloodGroup} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#252B36]">
                          {item.bloodGroup}
                        </span>
                        <span className="font-mono text-stone-600 tabular-nums">
                          {item.available} available / {item.total} total
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full bg-[#C91F37] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#252B36]">
                Top States by Donor Count
              </h2>
              <div className="divide-y divide-stone-100">
                {stats?.topStates.map((row) => (
                  <div
                    key={row.state}
                    className="py-3 flex items-center justify-between text-sm"
                  >
                    <span className="font-medium text-[#252B36]">{row.state}</span>
                    <span className="font-mono font-semibold text-[#252B36] tabular-nums">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DONORS TAB */}
      {activeTab === 'donors' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-stone-200 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={donorSearch}
                onChange={(e) => setDonorSearch(e.target.value)}
                placeholder="Filter by name, email, city, or state..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-[#C91F37]"
              />
            </div>
            <select
              value={donorBloodGroup}
              onChange={(e) => setDonorBloodGroup(e.target.value)}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="">All Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
            <select
              value={donorAvailability}
              onChange={(e) =>
                setDonorAvailability(e.target.value as 'all' | 'available' | 'unavailable')
              }
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available Only</option>
              <option value="unavailable">Unavailable Only</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-xs font-semibold text-stone-600">
                  <th className="py-3 px-4">Donor</th>
                  <th className="py-3 px-4">Group</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {donors.map((d) => (
                  <tr key={d.id} className="hover:bg-[#FCEBED]/20">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#252B36]">{d.fullName}</p>
                      <p className="text-xs text-stone-500">{d.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-[#C91F37]">{d.bloodGroup}</span>
                    </td>
                    <td className="py-3 px-4 text-stone-700">
                      {d.city}, {d.state}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-stone-700 tabular-nums">
                      {d.phone}
                    </td>
                    <td className="py-3 px-4">
                      {d.isAvailable ? (
                        <span className="text-emerald-700 font-medium">Available</span>
                      ) : (
                        <span className="text-stone-500 font-medium">Unavailable</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingDonor({
                              ...d,
                              auditReason: 'Administrator data verification',
                            })
                          }
                          className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100"
                          aria-label={`Edit ${d.fullName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === d.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteDonor(d.id)}
                              className="px-2 py-1 rounded bg-[#C91F37] text-white text-xs font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-stone-300 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(d.id)}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-[#FCEBED] hover:text-[#C91F37]"
                            aria-label={`Delete ${d.fullName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-stone-200">
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Registered User Accounts ({users.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-xs font-semibold text-stone-600">
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium text-[#252B36]">{u.fullName}</td>
                    <td className="py-3 px-4 text-stone-600">{u.email}</td>
                    <td className="py-3 px-4 capitalize text-stone-700">{u.role}</td>
                    <td className="py-3 px-4 text-xs">
                      {u.isReported ? (
                        <span className="inline-flex items-center gap-1 text-[#C91F37] font-semibold">
                          <Flag className="w-3.5 h-3.5" /> Reported ({u.reportedCount ?? 1})
                        </span>
                      ) : (
                        <span className="text-stone-400">Clear</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {u.isActive ? (
                        <span className="text-emerald-700 font-medium">Active</span>
                      ) : (
                        <span className="text-[#C91F37] font-medium">Suspended</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.role !== 'admin' ? (
                        <button
                          type="button"
                          onClick={() => void handleToggleUserStatus(u)}
                          className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      ) : (
                        <span className="text-xs text-stone-400">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-stone-200 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={requestSearch}
                onChange={(e) => setRequestSearch(e.target.value)}
                placeholder="Search Request ID, donor, requester, or hospital..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>
            <select
              value={requestStatusFilter}
              onChange={(e) => setRequestStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-xs font-semibold text-stone-600">
                  <th className="py-3 px-4">Request ID</th>
                  <th className="py-3 px-4">Donor</th>
                  <th className="py-3 px-4">Requester</th>
                  <th className="py-3 px-4">Hospital</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#252B36]">
                      {r.requestCode}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-[#252B36]">{r.donorName}</span>{' '}
                      <span className="font-mono text-xs text-[#C91F37]">
                        ({r.requiredBloodGroup})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-700">
                      <p className="font-medium text-[#252B36]">{r.requesterName}</p>
                      <p>{r.requesterEmail}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-700">{r.hospitalName}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setOverrideReq({
                            item: r,
                            status: r.status,
                            failureReason: r.failureReason || '',
                            auditReason: '',
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                      >
                        Correct Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT TRAIL TAB */}
      {activeTab === 'audit' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-stone-200 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#C91F37]" />
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Administrator Audit Trail
            </h2>
          </div>
          {auditLogs.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">No audit entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 sm:p-5 space-y-1 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#FCEBED] text-[#C91F37] font-mono text-xs font-bold">
                        {log.action}
                      </span>
                      <span className="font-semibold text-[#252B36]">{log.targetLabel}</span>
                    </div>
                    <span className="font-mono text-xs text-stone-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-stone-700">
                    <strong>Audit Reason:</strong> {log.reason}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Actor: {log.actorName} ({log.actorEmail})
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORTED ACCOUNTS TAB */}
      {activeTab === 'reports' && (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-stone-200 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#C91F37]" />
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Reported Accounts Queue
            </h2>
          </div>
          {reports.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              No reported accounts pending review.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#252B36] text-white text-xs font-semibold uppercase">
                        {rep.targetType}
                      </span>
                      <span className="font-display font-bold text-[#252B36]">
                        {rep.targetName}
                      </span>
                      <span className="text-xs text-stone-500">({rep.targetEmail})</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold capitalize ${
                          rep.status === 'open'
                            ? 'bg-[#FCEBED] text-[#C91F37]'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#252B36]">Reason: {rep.reason}</p>
                    {rep.details && <p className="text-xs text-stone-600">{rep.details}</p>}
                    <p className="text-[11px] text-stone-400">
                      Reported by {rep.reportedByName} on{' '}
                      {new Date(rep.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {rep.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setResolvingReport({
                            report: rep,
                            status: 'resolved',
                            suspendTarget: true,
                          })
                        }
                        className="px-3.5 py-2 rounded-lg bg-[#C91F37] text-white text-xs font-semibold hover:bg-[#A8182D]"
                      >
                        Resolve &amp; Suspend Account
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setResolvingReport({
                            report: rep,
                            status: 'dismissed',
                            suspendTarget: false,
                          })
                        }
                        className="px-3.5 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-[#252B36] hover:bg-stone-50"
                      >
                        Dismiss Report
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONTACT INBOX TAB */}
      {activeTab === 'messages' && (
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#252B36] border-b border-stone-100 pb-3 flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#C91F37]" /> Contact Form Submissions
          </h2>
          {messages.length === 0 ? (
            <p className="text-sm text-stone-500 py-4">No contact submissions received.</p>
          ) : (
            <div className="divide-y divide-stone-200">
              {messages.map((msg) => (
                <div key={msg.id} className="py-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-[#252B36]">{msg.subject}</h3>
                      <p className="text-xs text-stone-500">
                        From {msg.name} ({msg.email}) &middot;{' '}
                        {new Date(msg.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {msg.status === 'new' ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkMessageReviewed(msg.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#252B36] text-white text-xs font-semibold self-start"
                      >
                        Mark Reviewed
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700">Reviewed</span>
                    )}
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">{msg.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Donor Modal */}
      {editingDonor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDonorEdit}
            className="w-full max-w-lg bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 bg-[#FCEBED]/50 border-b border-stone-200 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#252B36]">
                Edit Donor Record (Audited)
              </h2>
              <button
                type="button"
                onClick={() => setEditingDonor(null)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-stone-500 hover:bg-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingDonor.fullName}
                    onChange={(e) =>
                      setEditingDonor({ ...editingDonor, fullName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={editingDonor.phone}
                    onChange={(e) => setEditingDonor({ ...editingDonor, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1">
                    Blood Group
                  </label>
                  <select
                    value={editingDonor.bloodGroup}
                    onChange={(e) =>
                      setEditingDonor({
                        ...editingDonor,
                        bloodGroup: e.target.value as BloodGroup,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1">Age</label>
                  <input
                    type="number"
                    min={18}
                    max={65}
                    required
                    value={editingDonor.age}
                    onChange={(e) =>
                      setEditingDonor({ ...editingDonor, age: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#252B36] mb-1">Gender</label>
                  <select
                    value={editingDonor.gender}
                    onChange={(e) =>
                      setEditingDonor({ ...editingDonor, gender: e.target.value as Gender })
                    }
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={editingDonor.state}
                  onChange={(e) => setEditingDonor({ ...editingDonor, state: e.target.value })}
                  placeholder="State"
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={editingDonor.district}
                  onChange={(e) =>
                    setEditingDonor({ ...editingDonor, district: e.target.value })
                  }
                  placeholder="District"
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={editingDonor.city}
                  onChange={(e) => setEditingDonor({ ...editingDonor, city: e.target.value })}
                  placeholder="City"
                  className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1">
                  Audit Reason *
                </label>
                <input
                  type="text"
                  required
                  value={editingDonor.auditReason}
                  onChange={(e) =>
                    setEditingDonor({ ...editingDonor, auditReason: e.target.value })
                  }
                  placeholder="Reason for modifying this donor record"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#252B36]">
                <input
                  type="checkbox"
                  checked={editingDonor.isAvailable}
                  onChange={(e) =>
                    setEditingDonor({ ...editingDonor, isAvailable: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-stone-300 text-[#C91F37]"
                />
                <span>Available to Donate</span>
              </label>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingDonor(null)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D]"
                >
                  Save &amp; Log Audit
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Override Request Modal */}
      {overrideReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252B36]/65 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleOverrideRequest}
            className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-6 space-y-4 shadow-xl"
          >
            <h2 className="font-display text-lg font-bold text-[#252B36]">
              Override Request {overrideReq.item.requestCode}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Corrected Status *
              </label>
              <select
                value={overrideReq.status}
                onChange={(e) =>
                  setOverrideReq({
                    ...overrideReq,
                    status: e.target.value as RequestStatus,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            {overrideReq.status === 'failed' && (
              <div>
                <label className="block text-xs font-semibold text-[#252B36] mb-1">
                  Failure Reason *
                </label>
                <input
                  type="text"
                  required
                  value={overrideReq.failureReason}
                  onChange={(e) =>
                    setOverrideReq({ ...overrideReq, failureReason: e.target.value })
                  }
                  placeholder="Required for failed requests"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#252B36] mb-1">
                Mandatory Audit Trail Reason *
              </label>
              <textarea
                rows={2}
                required
                value={overrideReq.auditReason}
                onChange={(e) =>
                  setOverrideReq({ ...overrideReq, auditReason: e.target.value })
                }
                placeholder="Explain why this record is being corrected..."
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOverrideReq(null)}
                className="px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium text-[#252B36]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#C91F37] text-white text-sm font-semibold hover:bg-[#A8182D]"
              >
                Apply Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Resolve Report Modal */}
      {resolvingReport && (
        <ConfirmActionModal
          open
          onCancel={() => setResolvingReport(null)}
          onConfirm={handleResolveReportConfirm}
          title={
            resolvingReport.status === 'resolved'
              ? 'Resolve Report & Suspend Account'
              : 'Dismiss Account Report'
          }
          description={
            resolvingReport.status === 'resolved'
              ? `Resolving this report will mark it resolved and suspend ${resolvingReport.report.targetName} with an audit trail entry.`
              : `Dismissing marks the report reviewed without suspending ${resolvingReport.report.targetName}.`
          }
          confirmLabel={
            resolvingReport.status === 'resolved' ? 'Resolve & Suspend' : 'Dismiss Report'
          }
          confirmTone={resolvingReport.status === 'resolved' ? 'danger' : 'primary'}
          inputLabel="Resolution Note"
          inputPlaceholder="Summarize investigation findings..."
          inputRequired
        />
      )}
    </DashboardShell>
  );
}
