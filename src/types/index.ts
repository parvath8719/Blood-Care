export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type Gender = 'Male' | 'Female' | 'Other';
export type UserRole = 'user' | 'donor' | 'admin';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive?: boolean;
  isReported?: boolean;
  reportReason?: string;
  reportedCount?: number;
  createdAt?: string;
}

export interface DonorEligibility {
  isEligible: boolean;
  nextEligibleDate: string | null;
  daysRemaining: number;
  eligibilityReason: string;
}

export interface DonorPrivacyConsent {
  allowContactRevealOnAccept: boolean;
  showPhonePublicly: boolean;
  showEmailPublicly: boolean;
}

export interface DonorRequestMetrics {
  totalRequestsReceived: number;
  acceptedRequests: number;
  rejectedRequests: number;
  pendingRequests: number;
  successfulDonations: number;
  failedDonations: number;
  cancelledDonations: number;
  failedOrCancelledDonations: number;
}

export interface PublicDonor {
  id: string;
  userId?: string | null;
  fullName: string;
  age: number;
  gender?: Gender;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  state: string;
  isAvailable: boolean;
  lastDonationDate: string | null;
  eligibility: DonorEligibility;
  maskedPhone: string;
  maskedEmail?: string;
  phone: string | null;
  email: string | null;
  privacyConsent?: DonorPrivacyConsent;
  metrics: DonorRequestMetrics;
  updatedAt: string;
}

export interface FullDonor {
  id: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string;
  age: number;
  gender: Gender;
  bloodGroup: BloodGroup;
  state: string;
  district: string;
  city: string;
  address: string;
  lastDonationDate: string | null;
  isAvailable: boolean;
  privacyConsent: DonorPrivacyConsent;
  isReported?: boolean;
  reportReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BloodGroupStat {
  bloodGroup: BloodGroup;
  total: number;
  available: number;
}

export interface DonorStats {
  totalDonors: number;
  availableDonors: number;
  unavailableDonors: number;
  byBloodGroup: BloodGroupStat[];
  topStates: Array<{ state: string; count: number }>;
}

export type RequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'completed'
  | 'failed';

export type CancelledByRole = 'donor' | 'requester' | 'admin' | null;

export type RequestUrgency = 'Standard' | 'Urgent' | 'Critical';

export interface StatusHistoryEntry {
  status: RequestStatus;
  changedByUserId: string | null;
  changedByName: string;
  changedByRole: string;
  note: string;
  changedAt: string;
}

export interface DonationRequestItem {
  id: string;
  requestCode: string;
  donorId: string;
  donorUserId: string | null;
  donorName: string;
  donorBloodGroup: BloodGroup;
  requesterUserId: string | null;
  requesterName: string;
  requesterPhone: string;
  requesterEmail: string;
  requiredBloodGroup: BloodGroup;
  hospitalName: string;
  hospitalLocation: string;
  requiredDonationDate: string;
  urgency: RequestUrgency;
  notes: string;
  status: RequestStatus;
  cancelledBy?: CancelledByRole;
  donorResponseNote: string;
  failureReason: string;
  respondedAt: string | null;
  cancelledAt?: string | null;
  completedAt: string | null;
  donationDate: string | null;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt?: string;
  city?: string;
  district?: string;
  state?: string;
  donorPhone?: string | null;
  donorEmail?: string | null;
}

export interface TrackedContactRequest {
  id: string;
  requestCode?: string;
  donorId: string;
  donorName: string;
  bloodGroup: BloodGroup | string;
  requiredBloodGroup?: BloodGroup | string;
  city: string;
  district: string;
  state: string;
  requesterName: string;
  requesterEmail: string;
  hospitalName?: string;
  hospitalLocation?: string;
  hospitalOrLocation: string;
  requiredDonationDate?: string;
  urgency: RequestUrgency;
  notes: string;
  status: RequestStatus | 'declined';
  donorResponseNote: string;
  failureReason?: string;
  respondedAt: string | null;
  donationDate?: string | null;
  createdAt: string;
  donorPhone: string | null;
  donorEmail: string | null;
}

export interface SentRequestSummary {
  totalSent: number;
  pending: number;
  accepted: number;
  rejected: number;
  declined?: number;
  completed: number;
  failed: number;
  cancelled: number;
  cancelledByDonor?: number;
  cancelledByRequester?: number;
}

export interface ChartSeriesItem {
  label: string;
  value: number;
  color: string;
}

export interface StatusDistributionItem {
  status: RequestStatus;
  label: string;
  count: number;
  color: string;
}

export interface MonthlyActivityItem {
  monthKey: string;
  label: string;
  requestsSent: number;
  accepted: number;
  rejected?: number;
  cancelled?: number;
  completed: number;
  failed: number;
}

export interface DashboardChartsData {
  acceptedVsRejected: ChartSeriesItem[];
  acceptedVsRejectedVsCancelled?: ChartSeriesItem[];
  successfulVsFailed: ChartSeriesItem[];
  statusDistribution: StatusDistributionItem[];
  monthlyActivity: MonthlyActivityItem[];
}

export interface DonationHistoryItem extends DonationRequestItem {
  requestDate: string;
  responseDate: string | null;
  finalStatus: RequestStatus;
  unitsDonated: number;
  cancelledBy?: CancelledByRole;
  cancelledAt?: string | null;
}

export type NotificationType =
  | 'request_received'
  | 'request_accepted'
  | 'request_rejected'
  | 'request_cancelled'
  | 'donation_completed'
  | 'donation_failed'
  | 'account_report';

export interface NotificationItem {
  id: string;
  recipientUserId: string | null;
  recipientEmail: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string | null;
  relatedDonorId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorUserId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: 'donor' | 'user' | 'request' | 'report';
  targetId: string;
  targetLabel: string;
  reason: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export interface AccountReportItem {
  id: string;
  targetType: 'donor' | 'user';
  targetId: string;
  targetUserId: string | null;
  targetName: string;
  targetEmail: string;
  reportedByUserId: string;
  reportedByName: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote: string;
  resolvedByUserId: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminStats extends DonorStats {
  totalUsers: number;
  activeUsers: number;
  totalContactRequests: number;
  totalDonationRequests: number;
  completedDonations: number;
  pendingRequests: number;
  acceptedRequests: number;
  rejectedRequests: number;
  failedRequests: number;
  cancelledRequests: number;
  openReports: number;
  auditLogCount: number;
  totalMessages: number;
  unreadMessages: number;
  charts: DashboardChartsData;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
}
