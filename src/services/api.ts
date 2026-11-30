import axios from 'axios';
import type {
  AccountReportItem,
  AdminStats,
  AuditLogItem,
  AuthUser,
  BloodGroup,
  ContactMessageItem,
  DashboardChartsData,
  DonationHistoryItem,
  DonationRequestItem,
  DonorEligibility,
  DonorPrivacyConsent,
  DonorRequestMetrics,
  DonorStats,
  FullDonor,
  Gender,
  NotificationItem,
  PublicDonor,
  RequestUrgency,
  SentRequestSummary,
  TrackedContactRequest,
} from '../types';

let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export function extractApiError(error: unknown, fallback = 'Request failed. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const serverMsg = error.response?.data?.message;
    if (typeof serverMsg === 'string' && serverMsg.trim()) {
      return serverMsg;
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export interface RegisterUserPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export interface RegisterDonorPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  age: number;
  gender: Gender;
  bloodGroup: BloodGroup;
  state: string;
  district: string;
  city: string;
  address: string;
  lastDonationDate: string;
  isAvailable: boolean;
  privacyConsent?: Partial<DonorPrivacyConsent>;
}

export interface BecomeDonorPayload {
  fullName?: string;
  phone: string;
  age: number;
  gender: Gender;
  bloodGroup: BloodGroup;
  state: string;
  district: string;
  city: string;
  address: string;
  lastDonationDate: string;
  isAvailable: boolean;
  privacyConsent?: Partial<DonorPrivacyConsent>;
}

export const authApi = {
  async registerUser(payload: RegisterUserPayload): Promise<{
    token: string;
    user: AuthUser;
    donor: FullDonor | null;
  }> {
    const { data } = await apiClient.post('/auth/register-user', payload);
    return data;
  },

  async registerDonor(payload: RegisterDonorPayload): Promise<{
    token: string;
    user: AuthUser;
    donor: FullDonor;
  }> {
    const { data } = await apiClient.post('/auth/register', payload);
    return data;
  },

  async becomeDonor(payload: BecomeDonorPayload): Promise<{
    token: string;
    user: AuthUser;
    donor: FullDonor;
  }> {
    const { data } = await apiClient.post('/donors/become-donor', payload);
    return data;
  },

  async login(payload: {
    email: string;
    password: string;
    portal?: 'standard' | 'donor' | 'admin';
  }): Promise<{ token: string; user: AuthUser; donor: FullDonor | null }> {
    const { data } = await apiClient.post('/auth/login', payload);
    return data;
  },

  async getMe(): Promise<{
    user: AuthUser;
    donor: FullDonor | null;
    unreadNotifications: number;
  }> {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },

  async updateAccountProfile(payload: {
    fullName?: string;
    phone?: string;
  }): Promise<{ user: AuthUser; message: string }> {
    const { data } = await apiClient.put('/auth/profile', payload);
    return data;
  },

  async getAdminStatus(): Promise<{ adminConfigured: boolean; usesEnvAccessCode: boolean }> {
    const { data } = await apiClient.get('/auth/admin/status');
    return data;
  },

  async setupFirstAdmin(payload: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: AuthUser }> {
    const { data } = await apiClient.post('/auth/admin/setup', payload);
    return data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const { data } = await apiClient.put('/auth/change-password', payload);
    return data;
  },
};

export const donorApi = {
  async getPublicStats(): Promise<DonorStats> {
    const { data } = await apiClient.get('/donors/stats');
    return data.stats;
  },

  async searchDonors(params: {
    bloodGroup?: string;
    region?: string;
    location?: string;
    state?: string;
    district?: string;
    city?: string;
    name?: string;
    availableOnly?: boolean;
    eligibleOnly?: boolean;
    sortBy?: 'location' | 'recent';
  }): Promise<{ count: number; donors: PublicDonor[] }> {
    const { data } = await apiClient.get('/donors/search', { params });
    return data;
  },

  async getDonorDetails(id: string): Promise<PublicDonor> {
    const { data } = await apiClient.get(`/donors/${id}`);
    return data.donor;
  },

  async requestContact(
    donorId: string,
    payload: {
      requesterName: string;
      requesterPhone: string;
      requesterEmail: string;
      hospitalOrLocation: string;
      hospitalName?: string;
      hospitalLocation?: string;
      requiredBloodGroup?: BloodGroup;
      requiredDonationDate?: string;
      urgency: RequestUrgency;
      notes: string;
    }
  ): Promise<{ requestId: string; message: string; request: TrackedContactRequest }> {
    const { data } = await apiClient.post(`/donors/${donorId}/contact-request`, payload);
    return data;
  },

  async trackSentRequests(params: {
    ids?: string[];
    email?: string;
  }): Promise<{ summary: SentRequestSummary; requests: TrackedContactRequest[] }> {
    const query: Record<string, string> = {};
    if (params.ids && params.ids.length > 0) {
      query.ids = params.ids.join(',');
    }
    if (params.email && params.email.trim()) {
      query.email = params.email.trim();
    }
    const { data } = await apiClient.get('/donors/requests/track', { params: query });
    return data;
  },

  async cancelSentRequest(
    requestId: string
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/donors/requests/${requestId}/cancel`);
    return data;
  },

  async respondToRequest(
    requestId: string,
    payload: { status: 'accepted' | 'rejected' | 'declined'; responseNote?: string }
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/donors/me/requests/${requestId}`, payload);
    return data;
  },

  async getMyProfile(): Promise<{
    donor: FullDonor;
    eligibility: DonorEligibility;
    metrics: DonorRequestMetrics;
    contactRequests: DonationRequestItem[];
  }> {
    const { data } = await apiClient.get('/donors/me');
    return data;
  },

  async updateMyProfile(
    updates: Partial<{
      fullName: string;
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
    }>
  ): Promise<{ donor: FullDonor; eligibility: DonorEligibility; message: string }> {
    const { data } = await apiClient.put('/donors/me', updates);
    return data;
  },
};

export const requestApi = {
  async createRequest(payload: {
    donorId: string;
    requesterName: string;
    requesterPhone: string;
    requesterEmail: string;
    requiredBloodGroup: BloodGroup;
    hospitalName: string;
    hospitalLocation: string;
    requiredDonationDate: string;
    urgency: RequestUrgency;
    notes: string;
  }): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.post('/requests', payload);
    return data;
  },

  async getMySentRequests(): Promise<{
    summary: SentRequestSummary;
    charts: DashboardChartsData;
    requests: DonationRequestItem[];
  }> {
    const { data } = await apiClient.get('/requests/sent');
    return data;
  },

  async getMyDashboard(): Promise<{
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
  }> {
    const { data } = await apiClient.get('/requests/dashboard');
    return data;
  },

  async getIncomingRequests(): Promise<{
    donor: FullDonor;
    eligibility: DonorEligibility;
    metrics: DonorRequestMetrics;
    requests: DonationRequestItem[];
  }> {
    const { data } = await apiClient.get('/requests/incoming');
    return data;
  },

  async getRequestDetails(id: string): Promise<DonationRequestItem> {
    const { data } = await apiClient.get(`/requests/${id}`);
    return data.request;
  },

  async respondToRequest(
    id: string,
    payload: { status: 'accepted' | 'rejected'; responseNote?: string }
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/requests/${id}/respond`, payload);
    return data;
  },

  async cancelRequest(
    id: string,
    note?: string
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/requests/${id}/cancel`, { note });
    return data;
  },

  async markCompleted(
    id: string,
    payload?: { donationDate?: string; note?: string }
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/requests/${id}/complete`, payload ?? {});
    return data;
  },

  async markFailed(
    id: string,
    payload: { failureReason: string }
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/requests/${id}/fail`, payload);
    return data;
  },
};

export const historyApi = {
  async getDonationHistory(params?: {
    status?: string;
    scope?: 'all' | 'sent' | 'received' | 'mine' | 'admin';
    search?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{
    count: number;
    summary: SentRequestSummary;
    charts: DashboardChartsData;
    history: DonationHistoryItem[];
  }> {
    const { data } = await apiClient.get('/history', { params });
    return data;
  },
};

export const notificationApi = {
  async listNotifications(): Promise<{
    unreadCount: number;
    notifications: NotificationItem[];
  }> {
    const { data } = await apiClient.get('/notifications');
    return data;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const { data } = await apiClient.patch(`/notifications/${id}/read`);
    return data.notification;
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },
};

export const reportApi = {
  async submitReport(payload: {
    targetType: 'donor' | 'user';
    targetId: string;
    reason: string;
    details?: string;
  }): Promise<{ message: string; report: AccountReportItem }> {
    const { data } = await apiClient.post('/reports', payload);
    return data;
  },
};

export const adminApi = {
  async getStats(): Promise<AdminStats> {
    const { data } = await apiClient.get('/admin/stats');
    return data.stats;
  },

  async getDonors(params?: {
    bloodGroup?: string;
    availability?: 'all' | 'available' | 'unavailable';
    search?: string;
  }): Promise<{ count: number; donors: FullDonor[] }> {
    const { data } = await apiClient.get('/admin/donors', { params });
    return data;
  },

  async updateDonor(
    id: string,
    updates: Partial<{
      fullName: string;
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
      auditReason: string;
    }>
  ): Promise<{ donor: FullDonor; message: string }> {
    const { data } = await apiClient.put(`/admin/donors/${id}`, updates);
    return data;
  },

  async deleteDonor(id: string): Promise<{ message: string }> {
    const { data } = await apiClient.delete(`/admin/donors/${id}`);
    return data;
  },

  async getUsers(): Promise<AuthUser[]> {
    const { data } = await apiClient.get('/admin/users');
    return data.users;
  },

  async toggleUserStatus(
    id: string,
    isActive: boolean,
    reason?: string
  ): Promise<{ user: AuthUser; message: string }> {
    const { data } = await apiClient.patch(`/admin/users/${id}/status`, { isActive, reason });
    return data;
  },

  async getRequests(params?: {
    status?: string;
    search?: string;
  }): Promise<{ count: number; requests: DonationRequestItem[] }> {
    const { data } = await apiClient.get('/admin/requests', { params });
    return data;
  },

  async overrideRequest(
    id: string,
    payload: {
      status: string;
      auditReason: string;
      failureReason?: string;
    }
  ): Promise<{ message: string; request: DonationRequestItem }> {
    const { data } = await apiClient.patch(`/admin/requests/${id}`, payload);
    return data;
  },

  async getAuditLogs(): Promise<AuditLogItem[]> {
    const { data } = await apiClient.get('/admin/audit-logs');
    return data.logs;
  },

  async getReports(): Promise<AccountReportItem[]> {
    const { data } = await apiClient.get('/admin/reports');
    return data.reports;
  },

  async resolveReport(
    id: string,
    payload: {
      status: 'resolved' | 'dismissed';
      resolutionNote: string;
      suspendTarget?: boolean;
    }
  ): Promise<{ message: string; report: AccountReportItem }> {
    const { data } = await apiClient.patch(`/admin/reports/${id}`, payload);
    return data;
  },

  async getMessages(): Promise<ContactMessageItem[]> {
    const { data } = await apiClient.get('/admin/messages');
    return data.messages;
  },

  async markMessageReviewed(id: string): Promise<ContactMessageItem> {
    const { data } = await apiClient.patch(`/admin/messages/${id}`);
    return data.message;
  },
};

export const contactApi = {
  async submitMessage(payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<{ message: string }> {
    const { data } = await apiClient.post('/contact', payload);
    return data;
  },
};
