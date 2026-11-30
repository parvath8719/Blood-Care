import crypto from 'crypto';
import {
  getLocalStore,
  isMongoConnected,
  saveLocalStore,
  type StoredAccountReport,
  type StoredAuditLog,
  type StoredContactMessage,
  type StoredDonationHistory,
  type StoredDonationRequest,
  type StoredDonor,
  type StoredNotification,
  type StoredUser,
} from '../config/db.ts';
import { AccountReportModel, AuditLogModel, type AuditTargetType } from '../models/AuditLog.ts';
import { ContactMessageModel } from '../models/ContactMessage.ts';
import { DonationHistoryModel } from '../models/DonationHistory.ts';
import {
  DonationRequestModel,
  type CancelledByRole,
  type RequestStatus,
  type RequestUrgency,
} from '../models/DonationRequest.ts';
import {
  BLOOD_GROUPS,
  DonorModel,
  type BloodGroup,
  type DonorPrivacyConsent,
  type Gender,
} from '../models/Donor.ts';
import { NotificationModel, type NotificationType } from '../models/Notification.ts';
import { UserModel, type UserRole } from '../models/User.ts';
import { escapeRegex } from './validation.ts';

function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function generateRequestCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BC-${datePart}-${randPart}`;
}

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  isReported: boolean;
  reportReason: string;
  reportedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DonorRecord {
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
  isReported: boolean;
  reportReason: string;
  isSeeded: boolean;
  createdAt: string;
  updatedAt: string;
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

export interface StatusHistoryRecord {
  status: RequestStatus;
  changedByUserId: string | null;
  changedByName: string;
  changedByRole: string;
  note: string;
  changedAt: string;
}

export interface DonationRequestRecord {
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
  cancelledBy: CancelledByRole;
  cancelledAt: string | null;
  donorResponseNote: string;
  failureReason: string;
  respondedAt: string | null;
  completedAt: string | null;
  donationDate: string | null;
  statusHistory: StatusHistoryRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface DonationHistoryRecord {
  id: string;
  requestId: string;
  requestCode: string;
  donorId: string;
  donorUserId: string | null;
  donorName: string;
  requesterUserId: string | null;
  requesterName: string;
  requesterEmail: string;
  bloodGroup: string;
  hospitalName: string;
  hospitalLocation: string;
  requestDate: string;
  responseDate: string | null;
  donationDate: string | null;
  finalStatus: RequestStatus;
  cancelledBy: CancelledByRole;
  unitsDonated: number;
  failureReason: string;
  notes: string;
  confirmedByUserId: string | null;
  confirmedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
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

export interface AuditLogRecord {
  id: string;
  actorUserId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export interface AccountReportRecord {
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

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
}

const DEFAULT_CONSENT: DonorPrivacyConsent = {
  allowContactRevealOnAccept: true,
  showPhonePublicly: false,
  showEmailPublicly: false,
};

function mapMongoUser(doc: {
  _id: unknown;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  role: UserRole;
  isActive: boolean;
  isReported?: boolean;
  reportReason?: string;
  reportedCount?: number;
  createdAt: Date;
  updatedAt: Date;
}): UserRecord {
  return {
    id: String(doc._id),
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone ?? '',
    passwordHash: doc.passwordHash ?? '',
    role: doc.role,
    isActive: doc.isActive,
    isReported: Boolean(doc.isReported),
    reportReason: doc.reportReason ?? '',
    reportedCount: doc.reportedCount ?? 0,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapLocalUser(doc: StoredUser): UserRecord {
  return {
    id: doc._id,
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone ?? '',
    passwordHash: doc.passwordHash,
    role: doc.role,
    isActive: doc.isActive,
    isReported: Boolean(doc.isReported),
    reportReason: doc.reportReason ?? '',
    reportedCount: doc.reportedCount ?? 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoDonor(doc: {
  _id: unknown;
  userId?: unknown;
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
  lastDonationDate?: Date | null;
  isAvailable: boolean;
  privacyConsent?: Partial<DonorPrivacyConsent>;
  isReported?: boolean;
  reportReason?: string;
  isSeeded?: boolean;
  createdAt: Date;
  updatedAt: Date;
}): DonorRecord {
  return {
    id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : null,
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    age: doc.age,
    gender: doc.gender,
    bloodGroup: doc.bloodGroup,
    state: doc.state,
    district: doc.district,
    city: doc.city,
    address: doc.address,
    lastDonationDate: doc.lastDonationDate ? new Date(doc.lastDonationDate).toISOString() : null,
    isAvailable: doc.isAvailable,
    privacyConsent: {
      allowContactRevealOnAccept: doc.privacyConsent?.allowContactRevealOnAccept ?? true,
      showPhonePublicly: doc.privacyConsent?.showPhonePublicly ?? false,
      showEmailPublicly: doc.privacyConsent?.showEmailPublicly ?? false,
    },
    isReported: Boolean(doc.isReported),
    reportReason: doc.reportReason ?? '',
    isSeeded: Boolean(doc.isSeeded),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapLocalDonor(doc: StoredDonor): DonorRecord {
  return {
    id: doc._id,
    userId: doc.userId,
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    age: doc.age,
    gender: doc.gender,
    bloodGroup: doc.bloodGroup,
    state: doc.state,
    district: doc.district,
    city: doc.city,
    address: doc.address,
    lastDonationDate: doc.lastDonationDate,
    isAvailable: doc.isAvailable,
    privacyConsent: {
      allowContactRevealOnAccept: doc.privacyConsent?.allowContactRevealOnAccept ?? true,
      showPhonePublicly: doc.privacyConsent?.showPhonePublicly ?? false,
      showEmailPublicly: doc.privacyConsent?.showEmailPublicly ?? false,
    },
    isReported: Boolean(doc.isReported),
    reportReason: doc.reportReason ?? '',
    isSeeded: doc.isSeeded,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function deriveCancelledBy(
  status: RequestStatus,
  explicit: CancelledByRole | undefined,
  history: Array<{ status: RequestStatus; changedByRole: string }> | undefined
): CancelledByRole {
  if (status !== 'cancelled') return explicit ?? null;
  if (explicit === 'donor' || explicit === 'requester' || explicit === 'admin') {
    return explicit;
  }
  const cancelledEntry = [...(history ?? [])]
    .reverse()
    .find((h) => h.status === 'cancelled');
  if (!cancelledEntry) return 'requester';
  if (cancelledEntry.changedByRole === 'donor') return 'donor';
  if (cancelledEntry.changedByRole === 'admin') return 'admin';
  return 'requester';
}

function mapMongoRequest(doc: {
  _id: unknown;
  requestCode: string;
  donorId: unknown;
  donorUserId?: unknown;
  donorName: string;
  donorBloodGroup: BloodGroup;
  requesterUserId?: unknown;
  requesterName: string;
  requesterPhone: string;
  requesterEmail: string;
  requiredBloodGroup: BloodGroup;
  hospitalName: string;
  hospitalLocation: string;
  requiredDonationDate: Date;
  urgency: RequestUrgency;
  notes: string;
  status: RequestStatus;
  cancelledBy?: CancelledByRole;
  cancelledAt?: Date | null;
  donorResponseNote: string;
  failureReason: string;
  respondedAt?: Date | null;
  completedAt?: Date | null;
  donationDate?: Date | null;
  statusHistory?: Array<{
    status: RequestStatus;
    changedByUserId?: string | null;
    changedByName: string;
    changedByRole: string;
    note: string;
    changedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}): DonationRequestRecord {
  const mappedHistory = (doc.statusHistory ?? []).map((h) => ({
    status: h.status,
    changedByUserId: h.changedByUserId ?? null,
    changedByName: h.changedByName,
    changedByRole: h.changedByRole,
    note: h.note ?? '',
    changedAt: new Date(h.changedAt).toISOString(),
  }));

  return {
    id: String(doc._id),
    requestCode: doc.requestCode,
    donorId: String(doc.donorId),
    donorUserId: doc.donorUserId ? String(doc.donorUserId) : null,
    donorName: doc.donorName,
    donorBloodGroup: doc.donorBloodGroup,
    requesterUserId: doc.requesterUserId ? String(doc.requesterUserId) : null,
    requesterName: doc.requesterName,
    requesterPhone: doc.requesterPhone,
    requesterEmail: doc.requesterEmail,
    requiredBloodGroup: doc.requiredBloodGroup,
    hospitalName: doc.hospitalName,
    hospitalLocation: doc.hospitalLocation,
    requiredDonationDate: new Date(doc.requiredDonationDate).toISOString(),
    urgency: doc.urgency,
    notes: doc.notes ?? '',
    status: doc.status,
    cancelledBy: deriveCancelledBy(doc.status, doc.cancelledBy, mappedHistory),
    cancelledAt: doc.cancelledAt ? new Date(doc.cancelledAt).toISOString() : null,
    donorResponseNote: doc.donorResponseNote ?? '',
    failureReason: doc.failureReason ?? '',
    respondedAt: doc.respondedAt ? new Date(doc.respondedAt).toISOString() : null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    donationDate: doc.donationDate ? new Date(doc.donationDate).toISOString() : null,
    statusHistory: mappedHistory,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapLocalRequest(doc: StoredDonationRequest): DonationRequestRecord {
  const mappedHistory = doc.statusHistory ?? [];
  return {
    id: doc._id,
    requestCode: doc.requestCode,
    donorId: doc.donorId,
    donorUserId: doc.donorUserId,
    donorName: doc.donorName,
    donorBloodGroup: doc.donorBloodGroup,
    requesterUserId: doc.requesterUserId,
    requesterName: doc.requesterName,
    requesterPhone: doc.requesterPhone,
    requesterEmail: doc.requesterEmail,
    requiredBloodGroup: doc.requiredBloodGroup,
    hospitalName: doc.hospitalName,
    hospitalLocation: doc.hospitalLocation,
    requiredDonationDate: doc.requiredDonationDate,
    urgency: doc.urgency,
    notes: doc.notes,
    status: doc.status,
    cancelledBy: deriveCancelledBy(doc.status, doc.cancelledBy, mappedHistory),
    cancelledAt: doc.cancelledAt ?? null,
    donorResponseNote: doc.donorResponseNote,
    failureReason: doc.failureReason,
    respondedAt: doc.respondedAt,
    completedAt: doc.completedAt,
    donationDate: doc.donationDate,
    statusHistory: mappedHistory,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoHistory(doc: {
  _id: unknown;
  requestId: unknown;
  requestCode: string;
  donorId: unknown;
  donorUserId?: unknown;
  donorName: string;
  requesterUserId?: unknown;
  requesterName: string;
  requesterEmail: string;
  bloodGroup: string;
  hospitalName: string;
  hospitalLocation: string;
  requestDate: Date;
  responseDate?: Date | null;
  donationDate?: Date | null;
  finalStatus: RequestStatus;
  cancelledBy?: CancelledByRole;
  unitsDonated: number;
  failureReason: string;
  notes: string;
  confirmedByUserId?: string | null;
  confirmedByName: string;
  createdAt: Date;
  updatedAt: Date;
}): DonationHistoryRecord {
  return {
    id: String(doc._id),
    requestId: String(doc.requestId),
    requestCode: doc.requestCode,
    donorId: String(doc.donorId),
    donorUserId: doc.donorUserId ? String(doc.donorUserId) : null,
    donorName: doc.donorName,
    requesterUserId: doc.requesterUserId ? String(doc.requesterUserId) : null,
    requesterName: doc.requesterName,
    requesterEmail: doc.requesterEmail,
    bloodGroup: doc.bloodGroup,
    hospitalName: doc.hospitalName,
    hospitalLocation: doc.hospitalLocation,
    requestDate: new Date(doc.requestDate).toISOString(),
    responseDate: doc.responseDate ? new Date(doc.responseDate).toISOString() : null,
    donationDate: doc.donationDate ? new Date(doc.donationDate).toISOString() : null,
    finalStatus: doc.finalStatus,
    cancelledBy: doc.cancelledBy ?? null,
    unitsDonated: doc.unitsDonated,
    failureReason: doc.failureReason ?? '',
    notes: doc.notes ?? '',
    confirmedByUserId: doc.confirmedByUserId ?? null,
    confirmedByName: doc.confirmedByName ?? '',
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function mapLocalHistory(doc: StoredDonationHistory): DonationHistoryRecord {
  return {
    id: doc._id,
    requestId: doc.requestId,
    requestCode: doc.requestCode,
    donorId: doc.donorId,
    donorUserId: doc.donorUserId,
    donorName: doc.donorName,
    requesterUserId: doc.requesterUserId,
    requesterName: doc.requesterName,
    requesterEmail: doc.requesterEmail,
    bloodGroup: doc.bloodGroup,
    hospitalName: doc.hospitalName,
    hospitalLocation: doc.hospitalLocation,
    requestDate: doc.requestDate,
    responseDate: doc.responseDate,
    donationDate: doc.donationDate,
    finalStatus: doc.finalStatus,
    cancelledBy: doc.cancelledBy ?? null,
    unitsDonated: doc.unitsDonated,
    failureReason: doc.failureReason,
    notes: doc.notes,
    confirmedByUserId: doc.confirmedByUserId,
    confirmedByName: doc.confirmedByName,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapMongoNotification(doc: {
  _id: unknown;
  recipientUserId?: unknown;
  recipientEmail: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId?: string | null;
  relatedDonorId?: string | null;
  isRead: boolean;
  createdAt: Date;
}): NotificationRecord {
  return {
    id: String(doc._id),
    recipientUserId: doc.recipientUserId ? String(doc.recipientUserId) : null,
    recipientEmail: doc.recipientEmail,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    relatedRequestId: doc.relatedRequestId ?? null,
    relatedDonorId: doc.relatedDonorId ?? null,
    isRead: doc.isRead,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function mapLocalNotification(doc: StoredNotification): NotificationRecord {
  return {
    id: doc._id,
    recipientUserId: doc.recipientUserId,
    recipientEmail: doc.recipientEmail,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    relatedRequestId: doc.relatedRequestId,
    relatedDonorId: doc.relatedDonorId,
    isRead: doc.isRead,
    createdAt: doc.createdAt,
  };
}

export function computeMetricsFromRequests(requests: DonationRequestRecord[]): DonorRequestMetrics {
  const totalRequestsReceived = requests.length;
  const acceptedRequests = requests.filter(
    (r) => r.status === 'accepted' || r.status === 'completed' || r.status === 'failed'
  ).length;
  const rejectedRequests = requests.filter((r) => r.status === 'rejected').length;
  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const successfulDonations = requests.filter((r) => r.status === 'completed').length;
  const failedDonations = requests.filter((r) => r.status === 'failed').length;
  const cancelledDonations = requests.filter((r) => r.status === 'cancelled').length;

  return {
    totalRequestsReceived,
    acceptedRequests,
    rejectedRequests,
    pendingRequests,
    successfulDonations,
    failedDonations,
    cancelledDonations,
    failedOrCancelledDonations: failedDonations + cancelledDonations,
  };
}

export const dbRepo = {
  // ---------------- USERS ----------------
  async findUserByEmail(email: string, includePassword = false): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const query = UserModel.findOne({ email: normalized });
      if (includePassword) query.select('+passwordHash');
      const doc = await query.lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const store = getLocalStore();
    const found = store.users.find((u) => u.email.toLowerCase() === normalized);
    return found ? mapLocalUser(found) : null;
  },

  async findUserById(id: string, includePassword = false): Promise<UserRecord | null> {
    if (isMongoConnected()) {
      const query = UserModel.findById(id);
      if (includePassword) query.select('+passwordHash');
      const doc = await query.lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const store = getLocalStore();
    const found = store.users.find((u) => u._id === id);
    return found ? mapLocalUser(found) : null;
  },

  async countAdmins(): Promise<number> {
    if (isMongoConnected()) {
      return UserModel.countDocuments({ role: 'admin' });
    }
    const store = getLocalStore();
    return store.users.filter((u) => u.role === 'admin').length;
  },

  async createUser(input: {
    fullName: string;
    email: string;
    phone?: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<UserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const created = await UserModel.create({
        fullName: input.fullName,
        email: normalizedEmail,
        phone: input.phone ?? '',
        passwordHash: input.passwordHash,
        role: input.role,
        isActive: true,
      });
      return mapMongoUser(created.toObject());
    }
    const store = getLocalStore();
    const now = new Date().toISOString();
    const user: StoredUser = {
      _id: generateId(),
      fullName: input.fullName,
      email: normalizedEmail,
      phone: input.phone ?? '',
      passwordHash: input.passwordHash,
      role: input.role,
      isActive: true,
      isReported: false,
      reportReason: '',
      reportedCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(user);
    saveLocalStore();
    return mapLocalUser(user);
  },

  async updateUser(
    userId: string,
    updates: Partial<{
      fullName: string;
      phone: string;
      role: UserRole;
      passwordHash: string;
      isActive: boolean;
      isReported: boolean;
      reportReason: string;
      reportedCount: number;
    }>
  ): Promise<UserRecord | null> {
    if (isMongoConnected()) {
      const updated = await UserModel.findByIdAndUpdate(userId, updates, { new: true }).lean();
      return updated ? mapMongoUser(updated) : null;
    }
    const store = getLocalStore();
    const user = store.users.find((u) => u._id === userId);
    if (!user) return null;
    Object.assign(user, updates, { updatedAt: new Date().toISOString() });
    saveLocalStore();
    return mapLocalUser(user);
  },

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await this.updateUser(userId, { passwordHash });
  },

  async updateUserFullName(userId: string, fullName: string): Promise<void> {
    await this.updateUser(userId, { fullName });
  },

  async listUsers(): Promise<Array<Omit<UserRecord, 'passwordHash'>>> {
    if (isMongoConnected()) {
      const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d) => {
        const mapped = mapMongoUser(d);
        const { passwordHash: _, ...safe } = mapped;
        return safe;
      });
    }
    const store = getLocalStore();
    return [...store.users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => {
        const { passwordHash: _, ...safe } = mapLocalUser(u);
        return safe;
      });
  },

  async toggleUserActive(
    userId: string,
    isActive: boolean
  ): Promise<Omit<UserRecord, 'passwordHash'> | null> {
    const updated = await this.updateUser(userId, { isActive });
    if (!updated) return null;
    const { passwordHash: _, ...safe } = updated;
    return safe;
  },

  // ---------------- DONORS ----------------
  async findDonorByEmail(email: string): Promise<DonorRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await DonorModel.findOne({ email: normalized }).lean();
      return doc ? mapMongoDonor(doc) : null;
    }
    const store = getLocalStore();
    const found = store.donors.find((d) => d.email.toLowerCase() === normalized);
    return found ? mapLocalDonor(found) : null;
  },

  async findDonorByUserId(userId: string): Promise<DonorRecord | null> {
    if (isMongoConnected()) {
      const doc = await DonorModel.findOne({ userId }).lean();
      return doc ? mapMongoDonor(doc) : null;
    }
    const store = getLocalStore();
    const found = store.donors.find((d) => d.userId === userId);
    return found ? mapLocalDonor(found) : null;
  },

  async findDonorById(id: string): Promise<DonorRecord | null> {
    if (isMongoConnected()) {
      const doc = await DonorModel.findById(id).lean();
      return doc ? mapMongoDonor(doc) : null;
    }
    const store = getLocalStore();
    const found = store.donors.find((d) => d._id === id);
    return found ? mapLocalDonor(found) : null;
  },

  async createDonor(input: {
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
    lastDonationDate: Date | null;
    isAvailable: boolean;
    privacyConsent?: Partial<DonorPrivacyConsent>;
  }): Promise<DonorRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const privacyConsent: DonorPrivacyConsent = {
      allowContactRevealOnAccept: input.privacyConsent?.allowContactRevealOnAccept ?? true,
      showPhonePublicly: input.privacyConsent?.showPhonePublicly ?? false,
      showEmailPublicly: input.privacyConsent?.showEmailPublicly ?? false,
    };

    if (isMongoConnected()) {
      const created = await DonorModel.create({
        ...input,
        email: normalizedEmail,
        privacyConsent,
        isSeeded: false,
      });
      return mapMongoDonor(created.toObject());
    }
    const store = getLocalStore();
    const now = new Date().toISOString();
    const donor: StoredDonor = {
      _id: generateId(),
      userId: input.userId,
      fullName: input.fullName,
      email: normalizedEmail,
      phone: input.phone,
      age: input.age,
      gender: input.gender,
      bloodGroup: input.bloodGroup,
      state: input.state,
      district: input.district,
      city: input.city,
      address: input.address,
      lastDonationDate: input.lastDonationDate ? input.lastDonationDate.toISOString() : null,
      isAvailable: input.isAvailable,
      privacyConsent,
      isReported: false,
      reportReason: '',
      isSeeded: false,
      createdAt: now,
      updatedAt: now,
    };
    store.donors.push(donor);
    saveLocalStore();
    return mapLocalDonor(donor);
  },

  async updateDonorById(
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
      lastDonationDate: Date | null;
      isAvailable: boolean;
      privacyConsent: DonorPrivacyConsent;
      isReported: boolean;
      reportReason: string;
    }>
  ): Promise<DonorRecord | null> {
    if (isMongoConnected()) {
      const updated = await DonorModel.findByIdAndUpdate(id, updates, {
        new: true,
        runValidators: true,
      }).lean();
      return updated ? mapMongoDonor(updated) : null;
    }
    const store = getLocalStore();
    const donor = store.donors.find((d) => d._id === id);
    if (!donor) return null;
    if (updates.fullName !== undefined) donor.fullName = updates.fullName;
    if (updates.phone !== undefined) donor.phone = updates.phone;
    if (updates.age !== undefined) donor.age = updates.age;
    if (updates.gender !== undefined) donor.gender = updates.gender;
    if (updates.bloodGroup !== undefined) donor.bloodGroup = updates.bloodGroup;
    if (updates.state !== undefined) donor.state = updates.state;
    if (updates.district !== undefined) donor.district = updates.district;
    if (updates.city !== undefined) donor.city = updates.city;
    if (updates.address !== undefined) donor.address = updates.address;
    if (updates.lastDonationDate !== undefined) {
      donor.lastDonationDate = updates.lastDonationDate
        ? updates.lastDonationDate.toISOString()
        : null;
    }
    if (updates.isAvailable !== undefined) donor.isAvailable = updates.isAvailable;
    if (updates.privacyConsent !== undefined) donor.privacyConsent = updates.privacyConsent;
    if (updates.isReported !== undefined) donor.isReported = updates.isReported;
    if (updates.reportReason !== undefined) donor.reportReason = updates.reportReason;
    donor.updatedAt = new Date().toISOString();
    saveLocalStore();
    return mapLocalDonor(donor);
  },

  async deleteDonorById(id: string): Promise<DonorRecord | null> {
    if (isMongoConnected()) {
      const deleted = await DonorModel.findByIdAndDelete(id).lean();
      if (!deleted) return null;
      if (deleted.userId) {
        await UserModel.findByIdAndDelete(deleted.userId);
      }
      return mapMongoDonor(deleted);
    }
    const store = getLocalStore();
    const index = store.donors.findIndex((d) => d._id === id);
    if (index === -1) return null;
    const [removed] = store.donors.splice(index, 1);
    if (removed.userId) {
      store.users = store.users.filter((u) => u._id !== removed.userId);
    }
    saveLocalStore();
    return mapLocalDonor(removed);
  },

  async searchDonors(filters: {
    bloodGroup?: string;
    region?: string;
    location?: string;
    state?: string;
    district?: string;
    city?: string;
    name?: string;
    availableOnly?: boolean;
    sortBy?: 'location' | 'recent';
  }): Promise<DonorRecord[]> {
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {};
      if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
      const orConditions: Array<Record<string, unknown>> = [];
      if (filters.region) {
        const regionRegex = new RegExp(escapeRegex(filters.region), 'i');
        orConditions.push({ state: regionRegex }, { district: regionRegex });
      }
      if (filters.location) {
        const locRegex = new RegExp(escapeRegex(filters.location), 'i');
        orConditions.push({ city: locRegex }, { district: locRegex }, { state: locRegex });
      }
      if (orConditions.length > 0) {
        query.$or = orConditions;
      }
      if (filters.state) query.state = new RegExp(escapeRegex(filters.state), 'i');
      if (filters.district) query.district = new RegExp(escapeRegex(filters.district), 'i');
      if (filters.city) query.city = new RegExp(escapeRegex(filters.city), 'i');
      if (filters.name) query.fullName = new RegExp(escapeRegex(filters.name), 'i');
      if (filters.availableOnly) query.isAvailable = true;

      const sortSpec: Record<string, 1 | -1> =
        filters.sortBy === 'location'
          ? { state: 1, district: 1, city: 1, fullName: 1 }
          : { updatedAt: -1 };

      const docs = await DonorModel.find(query).sort(sortSpec).lean();
      return docs.map(mapMongoDonor);
    }

    const store = getLocalStore();
    const regionLower = filters.region?.toLowerCase();
    const locationLower = filters.location?.toLowerCase();
    const stateLower = filters.state?.toLowerCase();
    const districtLower = filters.district?.toLowerCase();
    const cityLower = filters.city?.toLowerCase();
    const nameLower = filters.name?.toLowerCase();

    const filtered = store.donors.filter((d) => {
      if (filters.bloodGroup && d.bloodGroup !== filters.bloodGroup) return false;
      if (filters.availableOnly && !d.isAvailable) return false;
      if (
        regionLower &&
        !d.state.toLowerCase().includes(regionLower) &&
        !d.district.toLowerCase().includes(regionLower)
      ) {
        return false;
      }
      if (
        locationLower &&
        !d.city.toLowerCase().includes(locationLower) &&
        !d.district.toLowerCase().includes(locationLower) &&
        !d.state.toLowerCase().includes(locationLower)
      ) {
        return false;
      }
      if (stateLower && !d.state.toLowerCase().includes(stateLower)) return false;
      if (districtLower && !d.district.toLowerCase().includes(districtLower)) return false;
      if (cityLower && !d.city.toLowerCase().includes(cityLower)) return false;
      if (nameLower && !d.fullName.toLowerCase().includes(nameLower)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (filters.sortBy === 'location') {
        const cmpState = a.state.localeCompare(b.state);
        if (cmpState !== 0) return cmpState;
        const cmpDistrict = a.district.localeCompare(b.district);
        if (cmpDistrict !== 0) return cmpDistrict;
        const cmpCity = a.city.localeCompare(b.city);
        if (cmpCity !== 0) return cmpCity;
        return a.fullName.localeCompare(b.fullName);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return filtered.map(mapLocalDonor);
  },

  async getDonorStats(): Promise<{
    totalDonors: number;
    availableDonors: number;
    unavailableDonors: number;
    byBloodGroup: Array<{ bloodGroup: BloodGroup; total: number; available: number }>;
    topStates: Array<{ state: string; count: number }>;
  }> {
    const all = await this.searchDonors({ sortBy: 'recent' });
    const groupMap = new Map<BloodGroup, { total: number; available: number }>();
    for (const bg of BLOOD_GROUPS) {
      groupMap.set(bg, { total: 0, available: 0 });
    }
    const stateMap = new Map<string, number>();

    let availableDonors = 0;
    for (const donor of all) {
      if (donor.isAvailable) availableDonors += 1;
      const entry = groupMap.get(donor.bloodGroup);
      if (entry) {
        entry.total += 1;
        if (donor.isAvailable) entry.available += 1;
      }
      stateMap.set(donor.state, (stateMap.get(donor.state) ?? 0) + 1);
    }

    const byBloodGroup = BLOOD_GROUPS.map((bg) => ({
      bloodGroup: bg,
      total: groupMap.get(bg)?.total ?? 0,
      available: groupMap.get(bg)?.available ?? 0,
    }));

    const topStates = Array.from(stateMap.entries())
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      totalDonors: all.length,
      availableDonors,
      unavailableDonors: all.length - availableDonors,
      byBloodGroup,
      topStates,
    };
  },

  // ---------------- DONATION REQUESTS ----------------
  async listAllDonationRequests(): Promise<DonationRequestRecord[]> {
    if (isMongoConnected()) {
      const docs = await DonationRequestModel.find().sort({ createdAt: -1 }).lean();
      return docs.map(mapMongoRequest);
    }
    const store = getLocalStore();
    return [...store.donationRequests]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mapLocalRequest);
  },

  async getDonorMetricsMap(donorIds: string[]): Promise<Map<string, DonorRequestMetrics>> {
    const all = await this.listAllDonationRequests();
    const byDonor = new Map<string, DonationRequestRecord[]>();
    for (const id of donorIds) {
      byDonor.set(id, []);
    }
    for (const req of all) {
      const bucket = byDonor.get(req.donorId);
      if (bucket) {
        bucket.push(req);
      }
    }
    const metricsMap = new Map<string, DonorRequestMetrics>();
    for (const [id, list] of byDonor.entries()) {
      metricsMap.set(id, computeMetricsFromRequests(list));
    }
    return metricsMap;
  },

  async findDuplicateActiveRequest(params: {
    donorId: string;
    requesterUserId?: string | null;
    requesterEmail: string;
    requiredDonationDate: Date;
  }): Promise<DonationRequestRecord | null> {
    const dateKey = params.requiredDonationDate.toISOString().slice(0, 10);
    const normalizedEmail = params.requesterEmail.trim().toLowerCase();

    const allForDonor = await this.listRequestsForDonor(params.donorId);
    const match = allForDonor.find((r) => {
      if (r.status !== 'pending' && r.status !== 'accepted') return false;
      const sameRequester =
        (params.requesterUserId && r.requesterUserId === params.requesterUserId) ||
        r.requesterEmail.toLowerCase() === normalizedEmail;
      if (!sameRequester) return false;
      return r.requiredDonationDate.slice(0, 10) === dateKey;
    });
    return match ?? null;
  },

  async createDonationRequest(input: {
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
    requiredDonationDate: Date;
    urgency: RequestUrgency;
    notes: string;
  }): Promise<DonationRequestRecord> {
    const requestCode = generateRequestCode();
    const now = new Date();
    const initialHistory = [
      {
        status: 'pending' as RequestStatus,
        changedByUserId: input.requesterUserId,
        changedByName: input.requesterName,
        changedByRole: 'requester',
        note: `Donation request sent for ${input.hospitalName} (${input.requiredBloodGroup})`,
        changedAt: now,
      },
    ];

    if (isMongoConnected()) {
      const created = await DonationRequestModel.create({
        requestCode,
        ...input,
        requesterEmail: input.requesterEmail.trim().toLowerCase(),
        status: 'pending',
        cancelledBy: null,
        cancelledAt: null,
        donorResponseNote: '',
        failureReason: '',
        respondedAt: null,
        completedAt: null,
        donationDate: null,
        statusHistory: initialHistory,
      });
      const mapped = mapMongoRequest(created.toObject());
      await this.upsertDonationHistoryFromRequest(mapped, null, '');
      return mapped;
    }

    const store = getLocalStore();
    const nowIso = now.toISOString();
    const item: StoredDonationRequest = {
      _id: generateId(),
      requestCode,
      donorId: input.donorId,
      donorUserId: input.donorUserId,
      donorName: input.donorName,
      donorBloodGroup: input.donorBloodGroup,
      requesterUserId: input.requesterUserId,
      requesterName: input.requesterName,
      requesterPhone: input.requesterPhone,
      requesterEmail: input.requesterEmail.trim().toLowerCase(),
      requiredBloodGroup: input.requiredBloodGroup,
      hospitalName: input.hospitalName,
      hospitalLocation: input.hospitalLocation,
      requiredDonationDate: input.requiredDonationDate.toISOString(),
      urgency: input.urgency,
      notes: input.notes,
      status: 'pending',
      cancelledBy: null,
      cancelledAt: null,
      donorResponseNote: '',
      failureReason: '',
      respondedAt: null,
      completedAt: null,
      donationDate: null,
      statusHistory: initialHistory.map((h) => ({
        ...h,
        changedAt: nowIso,
      })),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.donationRequests.push(item);
    saveLocalStore();
    const mapped = mapLocalRequest(item);
    await this.upsertDonationHistoryFromRequest(mapped, null, '');
    return mapped;
  },

  async findDonationRequestById(id: string): Promise<DonationRequestRecord | null> {
    if (isMongoConnected()) {
      const d = await DonationRequestModel.findById(id).lean();
      return d ? mapMongoRequest(d) : null;
    }
    const store = getLocalStore();
    const r = store.donationRequests.find((item) => item._id === id);
    return r ? mapLocalRequest(r) : null;
  },

  async listRequestsForDonor(donorId: string): Promise<DonationRequestRecord[]> {
    if (isMongoConnected()) {
      const docs = await DonationRequestModel.find({ donorId }).sort({ createdAt: -1 }).lean();
      return docs.map(mapMongoRequest);
    }
    const store = getLocalStore();
    return store.donationRequests
      .filter((r) => r.donorId === donorId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mapLocalRequest);
  },

  async listRequestsForUser(params: {
    userId: string;
    email: string;
  }): Promise<DonationRequestRecord[]> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const docs = await DonationRequestModel.find({
        $or: [{ requesterUserId: params.userId }, { requesterEmail: cleanEmail }],
      })
        .sort({ createdAt: -1 })
        .lean();
      return docs.map(mapMongoRequest);
    }
    const store = getLocalStore();
    return store.donationRequests
      .filter(
        (r) =>
          r.requesterUserId === params.userId || r.requesterEmail.toLowerCase() === cleanEmail
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mapLocalRequest);
  },

  async listRequestsByIdsOrEmail(params: {
    ids?: string[];
    email?: string;
  }): Promise<DonationRequestRecord[]> {
    const cleanIds = (params.ids ?? []).map((id) => id.trim()).filter(Boolean);
    const cleanEmail = params.email?.trim().toLowerCase() || '';

    if (cleanIds.length === 0 && !cleanEmail) {
      return [];
    }

    if (isMongoConnected()) {
      const orClauses: Array<Record<string, unknown>> = [];
      if (cleanIds.length > 0) orClauses.push({ _id: { $in: cleanIds } });
      if (cleanEmail) orClauses.push({ requesterEmail: cleanEmail });
      const docs = await DonationRequestModel.find({ $or: orClauses })
        .sort({ createdAt: -1 })
        .lean();
      return docs.map(mapMongoRequest);
    }

    const store = getLocalStore();
    const idSet = new Set(cleanIds);
    return store.donationRequests
      .filter(
        (r) =>
          (cleanIds.length > 0 && idSet.has(r._id)) ||
          (cleanEmail !== '' && r.requesterEmail.toLowerCase() === cleanEmail)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(mapLocalRequest);
  },

  async updateDonationRequestStatus(params: {
    id: string;
    status: RequestStatus;
    changedByUserId: string | null;
    changedByName: string;
    changedByRole: string;
    note?: string;
    donorResponseNote?: string;
    failureReason?: string;
    donationDate?: Date | null;
  }): Promise<DonationRequestRecord | null> {
    const now = new Date();
    const historyEntry = {
      status: params.status,
      changedByUserId: params.changedByUserId,
      changedByName: params.changedByName,
      changedByRole: params.changedByRole,
      note: params.note ?? `Status updated to ${params.status}`,
      changedAt: now,
    };

    const cancelledByActor: CancelledByRole =
      params.status === 'cancelled'
        ? params.changedByRole === 'donor'
          ? 'donor'
          : params.changedByRole === 'admin'
          ? 'admin'
          : 'requester'
        : null;

    if (isMongoConnected()) {
      const updateFields: Record<string, unknown> = {
        status: params.status,
      };
      if (params.status === 'accepted' || params.status === 'rejected') {
        updateFields.respondedAt = now;
      }
      if (params.status === 'cancelled') {
        updateFields.cancelledAt = now;
        updateFields.cancelledBy = cancelledByActor;
        if (cancelledByActor === 'donor') {
          updateFields.respondedAt = now;
        }
      }
      if (params.status === 'completed') {
        updateFields.completedAt = now;
        updateFields.donationDate = params.donationDate ?? now;
      }
      if (params.donorResponseNote !== undefined) {
        updateFields.donorResponseNote = params.donorResponseNote;
      }
      if (params.failureReason !== undefined) {
        updateFields.failureReason = params.failureReason;
      }

      const updated = await DonationRequestModel.findByIdAndUpdate(
        params.id,
        {
          $set: updateFields,
          $push: { statusHistory: historyEntry },
        },
        { new: true }
      ).lean();

      if (!updated) return null;
      const mapped = mapMongoRequest(updated);
      await this.upsertDonationHistoryFromRequest(
        mapped,
        params.changedByUserId,
        params.changedByName
      );
      return mapped;
    }

    const store = getLocalStore();
    const item = store.donationRequests.find((r) => r._id === params.id);
    if (!item) return null;
    const nowIso = now.toISOString();
    item.status = params.status;
    if (params.status === 'accepted' || params.status === 'rejected') {
      item.respondedAt = nowIso;
    }
    if (params.status === 'cancelled') {
      item.cancelledAt = nowIso;
      item.cancelledBy = cancelledByActor;
      if (cancelledByActor === 'donor') {
        item.respondedAt = nowIso;
      }
    }
    if (params.status === 'completed') {
      item.completedAt = nowIso;
      item.donationDate = (params.donationDate ?? now).toISOString();
    }
    if (params.donorResponseNote !== undefined) {
      item.donorResponseNote = params.donorResponseNote;
    }
    if (params.failureReason !== undefined) {
      item.failureReason = params.failureReason;
    }
    item.statusHistory = [
      ...(item.statusHistory ?? []),
      {
        status: params.status,
        changedByUserId: params.changedByUserId,
        changedByName: params.changedByName,
        changedByRole: params.changedByRole,
        note: historyEntry.note,
        changedAt: nowIso,
      },
    ];
    item.updatedAt = nowIso;
    saveLocalStore();
    const mapped = mapLocalRequest(item);
    await this.upsertDonationHistoryFromRequest(
      mapped,
      params.changedByUserId,
      params.changedByName
    );
    return mapped;
  },

  // ---------------- DONATION HISTORY ----------------
  async upsertDonationHistoryFromRequest(
    reqRecord: DonationRequestRecord,
    confirmedByUserId: string | null,
    confirmedByName: string
  ): Promise<void> {
    const unitsDonated = reqRecord.status === 'completed' ? 1 : 0;

    if (isMongoConnected()) {
      await DonationHistoryModel.findOneAndUpdate(
        { requestId: reqRecord.id },
        {
          $set: {
            requestId: reqRecord.id,
            requestCode: reqRecord.requestCode,
            donorId: reqRecord.donorId,
            donorUserId: reqRecord.donorUserId,
            donorName: reqRecord.donorName,
            requesterUserId: reqRecord.requesterUserId,
            requesterName: reqRecord.requesterName,
            requesterEmail: reqRecord.requesterEmail,
            bloodGroup: reqRecord.requiredBloodGroup,
            hospitalName: reqRecord.hospitalName,
            hospitalLocation: reqRecord.hospitalLocation,
            requestDate: new Date(reqRecord.createdAt),
            responseDate: reqRecord.respondedAt ? new Date(reqRecord.respondedAt) : null,
            donationDate: reqRecord.donationDate ? new Date(reqRecord.donationDate) : null,
            finalStatus: reqRecord.status,
            cancelledBy: reqRecord.cancelledBy ?? null,
            unitsDonated,
            failureReason: reqRecord.failureReason,
            notes: reqRecord.notes,
            confirmedByUserId,
            confirmedByName,
          },
        },
        { upsert: true, new: true }
      );
      return;
    }

    const store = getLocalStore();
    const nowIso = new Date().toISOString();
    const existing = store.donationHistory.find((h) => h.requestId === reqRecord.id);
    if (existing) {
      existing.responseDate = reqRecord.respondedAt;
      existing.donationDate = reqRecord.donationDate;
      existing.finalStatus = reqRecord.status;
      existing.cancelledBy = reqRecord.cancelledBy ?? null;
      existing.unitsDonated = unitsDonated;
      existing.failureReason = reqRecord.failureReason;
      existing.confirmedByUserId = confirmedByUserId;
      existing.confirmedByName = confirmedByName;
      existing.updatedAt = nowIso;
    } else {
      store.donationHistory.push({
        _id: generateId(),
        requestId: reqRecord.id,
        requestCode: reqRecord.requestCode,
        donorId: reqRecord.donorId,
        donorUserId: reqRecord.donorUserId,
        donorName: reqRecord.donorName,
        requesterUserId: reqRecord.requesterUserId,
        requesterName: reqRecord.requesterName,
        requesterEmail: reqRecord.requesterEmail,
        bloodGroup: reqRecord.requiredBloodGroup,
        hospitalName: reqRecord.hospitalName,
        hospitalLocation: reqRecord.hospitalLocation,
        requestDate: reqRecord.createdAt,
        responseDate: reqRecord.respondedAt,
        donationDate: reqRecord.donationDate,
        finalStatus: reqRecord.status,
        cancelledBy: reqRecord.cancelledBy ?? null,
        unitsDonated,
        failureReason: reqRecord.failureReason,
        notes: reqRecord.notes,
        confirmedByUserId,
        confirmedByName,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    saveLocalStore();
  },

  async listDonationHistoryForUser(params: {
    userId: string;
    email: string;
    donorId?: string | null;
  }): Promise<DonationHistoryRecord[]> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const orClauses: Array<Record<string, unknown>> = [
        { requesterUserId: params.userId },
        { requesterEmail: cleanEmail },
        { donorUserId: params.userId },
      ];
      if (params.donorId) {
        orClauses.push({ donorId: params.donorId });
      }
      const docs = await DonationHistoryModel.find({ $or: orClauses })
        .sort({ requestDate: -1 })
        .lean();
      return docs.map(mapMongoHistory);
    }

    const store = getLocalStore();
    return store.donationHistory
      .filter(
        (h) =>
          h.requesterUserId === params.userId ||
          h.requesterEmail.toLowerCase() === cleanEmail ||
          h.donorUserId === params.userId ||
          (params.donorId ? h.donorId === params.donorId : false)
      )
      .sort((a, b) => b.requestDate.localeCompare(a.requestDate))
      .map(mapLocalHistory);
  },

  // ---------------- NOTIFICATIONS ----------------
  async createNotification(input: {
    recipientUserId: string | null;
    recipientEmail: string;
    type: NotificationType;
    title: string;
    message: string;
    relatedRequestId?: string | null;
    relatedDonorId?: string | null;
  }): Promise<NotificationRecord> {
    const normalizedEmail = input.recipientEmail.trim().toLowerCase();
    if (isMongoConnected()) {
      const created = await NotificationModel.create({
        recipientUserId: input.recipientUserId,
        recipientEmail: normalizedEmail,
        type: input.type,
        title: input.title,
        message: input.message,
        relatedRequestId: input.relatedRequestId ?? null,
        relatedDonorId: input.relatedDonorId ?? null,
        isRead: false,
      });
      return mapMongoNotification(created.toObject());
    }
    const store = getLocalStore();
    const now = new Date().toISOString();
    const item: StoredNotification = {
      _id: generateId(),
      recipientUserId: input.recipientUserId,
      recipientEmail: normalizedEmail,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedRequestId: input.relatedRequestId ?? null,
      relatedDonorId: input.relatedDonorId ?? null,
      isRead: false,
      createdAt: now,
      updatedAt: now,
    };
    store.notifications.push(item);
    saveLocalStore();
    return mapLocalNotification(item);
  },

  async listNotificationsForUser(params: {
    userId: string;
    email: string;
  }): Promise<NotificationRecord[]> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const docs = await NotificationModel.find({
        $or: [{ recipientUserId: params.userId }, { recipientEmail: cleanEmail }],
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      return docs.map(mapMongoNotification);
    }
    const store = getLocalStore();
    return store.notifications
      .filter(
        (n) =>
          n.recipientUserId === params.userId ||
          (cleanEmail !== '' && n.recipientEmail.toLowerCase() === cleanEmail)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      .map(mapLocalNotification);
  },

  async markNotificationRead(params: {
    id: string;
    userId: string;
    email: string;
  }): Promise<NotificationRecord | null> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (isMongoConnected()) {
      const updated = await NotificationModel.findOneAndUpdate(
        {
          _id: params.id,
          $or: [{ recipientUserId: params.userId }, { recipientEmail: cleanEmail }],
        },
        { $set: { isRead: true } },
        { new: true }
      ).lean();
      return updated ? mapMongoNotification(updated) : null;
    }
    const store = getLocalStore();
    const found = store.notifications.find(
      (n) =>
        n._id === params.id &&
        (n.recipientUserId === params.userId || n.recipientEmail.toLowerCase() === cleanEmail)
    );
    if (!found) return null;
    found.isRead = true;
    found.updatedAt = new Date().toISOString();
    saveLocalStore();
    return mapLocalNotification(found);
  },

  async markAllNotificationsRead(params: { userId: string; email: string }): Promise<void> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (isMongoConnected()) {
      await NotificationModel.updateMany(
        {
          $or: [{ recipientUserId: params.userId }, { recipientEmail: cleanEmail }],
          isRead: false,
        },
        { $set: { isRead: true } }
      );
      return;
    }
    const store = getLocalStore();
    const now = new Date().toISOString();
    let changed = false;
    for (const n of store.notifications) {
      if (
        !n.isRead &&
        (n.recipientUserId === params.userId || n.recipientEmail.toLowerCase() === cleanEmail)
      ) {
        n.isRead = true;
        n.updatedAt = now;
        changed = true;
      }
    }
    if (changed) saveLocalStore();
  },

  // ---------------- AUDIT LOGS & ACCOUNT REPORTS ----------------
  async createAuditLog(input: {
    actorUserId: string;
    actorName: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    targetType: AuditTargetType;
    targetId: string;
    targetLabel: string;
    reason: string;
    changes: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    if (isMongoConnected()) {
      const created = await AuditLogModel.create(input);
      const obj = created.toObject();
      return {
        id: String(obj._id),
        actorUserId: obj.actorUserId,
        actorName: obj.actorName,
        actorEmail: obj.actorEmail,
        actorRole: obj.actorRole,
        action: obj.action,
        targetType: obj.targetType,
        targetId: obj.targetId,
        targetLabel: obj.targetLabel,
        reason: obj.reason,
        changes: (obj.changes as Record<string, unknown>) ?? {},
        createdAt: new Date(obj.createdAt).toISOString(),
      };
    }
    const store = getLocalStore();
    const item: StoredAuditLog = {
      _id: generateId(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    store.auditLogs.push(item);
    saveLocalStore();
    return {
      id: item._id,
      actorUserId: item.actorUserId,
      actorName: item.actorName,
      actorEmail: item.actorEmail,
      actorRole: item.actorRole,
      action: item.action,
      targetType: item.targetType,
      targetId: item.targetId,
      targetLabel: item.targetLabel,
      reason: item.reason,
      changes: item.changes,
      createdAt: item.createdAt,
    };
  },

  async listAuditLogs(): Promise<AuditLogRecord[]> {
    if (isMongoConnected()) {
      const docs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(200).lean();
      return docs.map((obj) => ({
        id: String(obj._id),
        actorUserId: obj.actorUserId,
        actorName: obj.actorName,
        actorEmail: obj.actorEmail,
        actorRole: obj.actorRole,
        action: obj.action,
        targetType: obj.targetType,
        targetId: obj.targetId,
        targetLabel: obj.targetLabel,
        reason: obj.reason,
        changes: (obj.changes as Record<string, unknown>) ?? {},
        createdAt: new Date(obj.createdAt).toISOString(),
      }));
    }
    const store = getLocalStore();
    return [...store.auditLogs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 200)
      .map((item) => ({
        id: item._id,
        actorUserId: item.actorUserId,
        actorName: item.actorName,
        actorEmail: item.actorEmail,
        actorRole: item.actorRole,
        action: item.action,
        targetType: item.targetType,
        targetId: item.targetId,
        targetLabel: item.targetLabel,
        reason: item.reason,
        changes: item.changes,
        createdAt: item.createdAt,
      }));
  },

  async createAccountReport(input: {
    targetType: 'donor' | 'user';
    targetId: string;
    targetUserId: string | null;
    targetName: string;
    targetEmail: string;
    reportedByUserId: string;
    reportedByName: string;
    reason: string;
    details: string;
  }): Promise<AccountReportRecord> {
    if (isMongoConnected()) {
      const created = await AccountReportModel.create({
        ...input,
        status: 'open',
      });
      const obj = created.toObject();
      return {
        id: String(obj._id),
        targetType: obj.targetType,
        targetId: obj.targetId,
        targetUserId: obj.targetUserId ?? null,
        targetName: obj.targetName,
        targetEmail: obj.targetEmail,
        reportedByUserId: obj.reportedByUserId,
        reportedByName: obj.reportedByName,
        reason: obj.reason,
        details: obj.details,
        status: obj.status,
        resolutionNote: obj.resolutionNote,
        resolvedByUserId: obj.resolvedByUserId ?? null,
        resolvedAt: obj.resolvedAt ? new Date(obj.resolvedAt).toISOString() : null,
        createdAt: new Date(obj.createdAt).toISOString(),
      };
    }

    const store = getLocalStore();
    const now = new Date().toISOString();
    const report: StoredAccountReport = {
      _id: generateId(),
      ...input,
      status: 'open',
      resolutionNote: '',
      resolvedByUserId: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    store.accountReports.push(report);
    saveLocalStore();
    return {
      id: report._id,
      targetType: report.targetType,
      targetId: report.targetId,
      targetUserId: report.targetUserId,
      targetName: report.targetName,
      targetEmail: report.targetEmail,
      reportedByUserId: report.reportedByUserId,
      reportedByName: report.reportedByName,
      reason: report.reason,
      details: report.details,
      status: report.status,
      resolutionNote: report.resolutionNote,
      resolvedByUserId: report.resolvedByUserId,
      resolvedAt: report.resolvedAt,
      createdAt: report.createdAt,
    };
  },

  async listAccountReports(): Promise<AccountReportRecord[]> {
    if (isMongoConnected()) {
      const docs = await AccountReportModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((obj) => ({
        id: String(obj._id),
        targetType: obj.targetType,
        targetId: obj.targetId,
        targetUserId: obj.targetUserId ?? null,
        targetName: obj.targetName,
        targetEmail: obj.targetEmail,
        reportedByUserId: obj.reportedByUserId,
        reportedByName: obj.reportedByName,
        reason: obj.reason,
        details: obj.details,
        status: obj.status,
        resolutionNote: obj.resolutionNote,
        resolvedByUserId: obj.resolvedByUserId ?? null,
        resolvedAt: obj.resolvedAt ? new Date(obj.resolvedAt).toISOString() : null,
        createdAt: new Date(obj.createdAt).toISOString(),
      }));
    }
    const store = getLocalStore();
    return [...store.accountReports]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({
        id: r._id,
        targetType: r.targetType,
        targetId: r.targetId,
        targetUserId: r.targetUserId,
        targetName: r.targetName,
        targetEmail: r.targetEmail,
        reportedByUserId: r.reportedByUserId,
        reportedByName: r.reportedByName,
        reason: r.reason,
        details: r.details,
        status: r.status,
        resolutionNote: r.resolutionNote,
        resolvedByUserId: r.resolvedByUserId,
        resolvedAt: r.resolvedAt,
        createdAt: r.createdAt,
      }));
  },

  async updateAccountReport(
    id: string,
    updates: {
      status: 'resolved' | 'dismissed';
      resolutionNote: string;
      resolvedByUserId: string;
    }
  ): Promise<AccountReportRecord | null> {
    const now = new Date();
    if (isMongoConnected()) {
      const updated = await AccountReportModel.findByIdAndUpdate(
        id,
        {
          $set: {
            status: updates.status,
            resolutionNote: updates.resolutionNote,
            resolvedByUserId: updates.resolvedByUserId,
            resolvedAt: now,
          },
        },
        { new: true }
      ).lean();
      if (!updated) return null;
      return {
        id: String(updated._id),
        targetType: updated.targetType,
        targetId: updated.targetId,
        targetUserId: updated.targetUserId ?? null,
        targetName: updated.targetName,
        targetEmail: updated.targetEmail,
        reportedByUserId: updated.reportedByUserId,
        reportedByName: updated.reportedByName,
        reason: updated.reason,
        details: updated.details,
        status: updated.status,
        resolutionNote: updated.resolutionNote,
        resolvedByUserId: updated.resolvedByUserId ?? null,
        resolvedAt: updated.resolvedAt ? new Date(updated.resolvedAt).toISOString() : null,
        createdAt: new Date(updated.createdAt).toISOString(),
      };
    }

    const store = getLocalStore();
    const report = store.accountReports.find((r) => r._id === id);
    if (!report) return null;
    report.status = updates.status;
    report.resolutionNote = updates.resolutionNote;
    report.resolvedByUserId = updates.resolvedByUserId;
    report.resolvedAt = now.toISOString();
    report.updatedAt = now.toISOString();
    saveLocalStore();
    return {
      id: report._id,
      targetType: report.targetType,
      targetId: report.targetId,
      targetUserId: report.targetUserId,
      targetName: report.targetName,
      targetEmail: report.targetEmail,
      reportedByUserId: report.reportedByUserId,
      reportedByName: report.reportedByName,
      reason: report.reason,
      details: report.details,
      status: report.status,
      resolutionNote: report.resolutionNote,
      resolvedByUserId: report.resolvedByUserId,
      resolvedAt: report.resolvedAt,
      createdAt: report.createdAt,
    };
  },

  // ---------------- CONTACT MESSAGES ----------------
  async createContactMessage(input: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<ContactMessageRecord> {
    if (isMongoConnected()) {
      const created = await ContactMessageModel.create(input);
      const obj = created.toObject();
      return {
        id: String(obj._id),
        name: obj.name,
        email: obj.email,
        subject: obj.subject,
        message: obj.message,
        status: obj.status,
        createdAt: new Date(obj.createdAt).toISOString(),
      };
    }
    const store = getLocalStore();
    const now = new Date().toISOString();
    const item: StoredContactMessage = {
      _id: generateId(),
      name: input.name,
      email: input.email.trim().toLowerCase(),
      subject: input.subject,
      message: input.message,
      status: 'new',
      createdAt: now,
      updatedAt: now,
    };
    store.contactMessages.push(item);
    saveLocalStore();
    return {
      id: item._id,
      name: item.name,
      email: item.email,
      subject: item.subject,
      message: item.message,
      status: item.status,
      createdAt: item.createdAt,
    };
  },

  async listContactMessages(): Promise<ContactMessageRecord[]> {
    if (isMongoConnected()) {
      const docs = await ContactMessageModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d) => ({
        id: String(d._id),
        name: d.name,
        email: d.email,
        subject: d.subject,
        message: d.message,
        status: d.status,
        createdAt: new Date(d.createdAt).toISOString(),
      }));
    }
    const store = getLocalStore();
    return [...store.contactMessages]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((m) => ({
        id: m._id,
        name: m.name,
        email: m.email,
        subject: m.subject,
        message: m.message,
        status: m.status,
        createdAt: m.createdAt,
      }));
  },

  async markContactMessageReviewed(id: string): Promise<ContactMessageRecord | null> {
    if (isMongoConnected()) {
      const updated = await ContactMessageModel.findByIdAndUpdate(
        id,
        { status: 'reviewed' },
        { new: true }
      ).lean();
      if (!updated) return null;
      return {
        id: String(updated._id),
        name: updated.name,
        email: updated.email,
        subject: updated.subject,
        message: updated.message,
        status: updated.status,
        createdAt: new Date(updated.createdAt).toISOString(),
      };
    }
    const store = getLocalStore();
    const found = store.contactMessages.find((m) => m._id === id);
    if (!found) return null;
    found.status = 'reviewed';
    found.updatedAt = new Date().toISOString();
    saveLocalStore();
    return {
      id: found._id,
      name: found.name,
      email: found.email,
      subject: found.subject,
      message: found.message,
      status: found.status,
      createdAt: found.createdAt,
    };
  },
};
