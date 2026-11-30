import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import type { AuditTargetType } from '../models/AuditLog.ts';
import type { CancelledByRole, RequestStatus, RequestUrgency } from '../models/DonationRequest.ts';
import { DonorModel, type BloodGroup, type DonorPrivacyConsent, type Gender } from '../models/Donor.ts';
import type { NotificationType } from '../models/Notification.ts';
import type { UserRole } from '../models/User.ts';

export interface StoredUser {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  isReported?: boolean;
  reportReason?: string;
  reportedCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredDonor {
  _id: string;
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
  privacyConsent?: DonorPrivacyConsent;
  isReported?: boolean;
  reportReason?: string;
  isSeeded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredContactMessage {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
  updatedAt: string;
}

export interface StoredStatusHistoryEntry {
  status: RequestStatus;
  changedByUserId: string | null;
  changedByName: string;
  changedByRole: string;
  note: string;
  changedAt: string;
}

export interface StoredDonationRequest {
  _id: string;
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
  cancelledAt?: string | null;
  donorResponseNote: string;
  failureReason: string;
  respondedAt: string | null;
  completedAt: string | null;
  donationDate: string | null;
  statusHistory: StoredStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredDonationHistory {
  _id: string;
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
  cancelledBy?: CancelledByRole;
  unitsDonated: number;
  failureReason: string;
  notes: string;
  confirmedByUserId: string | null;
  confirmedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredNotification {
  _id: string;
  recipientUserId: string | null;
  recipientEmail: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string | null;
  relatedDonorId: string | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAuditLog {
  _id: string;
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

export interface StoredAccountReport {
  _id: string;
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
  updatedAt: string;
}

interface LegacyContactRequest {
  _id: string;
  donorId: string;
  donorName: string;
  bloodGroup: string;
  requesterName: string;
  requesterPhone: string;
  requesterEmail: string;
  hospitalOrLocation: string;
  urgency: 'Standard' | 'Urgent' | 'Critical';
  notes: string;
  status?: 'pending' | 'accepted' | 'declined' | 'cancelled';
  donorResponseNote?: string;
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LocalDatabaseStore {
  users: StoredUser[];
  donors: StoredDonor[];
  contactMessages: StoredContactMessage[];
  donationRequests: StoredDonationRequest[];
  donationHistory: StoredDonationHistory[];
  notifications: StoredNotification[];
  auditLogs: StoredAuditLog[];
  accountReports: StoredAccountReport[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'blood_donor_db.json');

let mongoConnected = false;
let localStoreCache: LocalDatabaseStore | null = null;

const DEFAULT_CONSENT: DonorPrivacyConsent = {
  allowContactRevealOnAccept: true,
  showPhonePublicly: false,
  showEmailPublicly: false,
};

const INITIAL_DONOR_PROFILES: Array<
  Omit<StoredDonor, '_id' | 'userId' | 'createdAt' | 'updatedAt' | 'isSeeded'>
> = [
  {
    fullName: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@example.org',
    phone: '+91 98201 44120',
    age: 29,
    gender: 'Male',
    bloodGroup: 'O+',
    state: 'Maharashtra',
    district: 'Mumbai Suburban',
    city: 'Mumbai',
    address: '204 Sahyadri Residency, Andheri West, Mumbai',
    lastDonationDate: '2026-07-14T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Meera Krishnan',
    email: 'meera.krishnan@example.org',
    phone: '+91 98450 71932',
    age: 31,
    gender: 'Female',
    bloodGroup: 'A+',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    address: '18 Indiranagar 100 Feet Road, Bengaluru',
    lastDonationDate: '2026-06-22T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Rohan Deshmukh',
    email: 'rohan.deshmukh@example.org',
    phone: '+91 97654 22819',
    age: 26,
    gender: 'Male',
    bloodGroup: 'B+',
    state: 'Maharashtra',
    district: 'Pune',
    city: 'Pune',
    address: '42 Prabhat Road, Deccan Gymkhana, Pune',
    lastDonationDate: '2026-05-10T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Ananya Chatterjee',
    email: 'ananya.chatterjee@example.org',
    phone: '+91 98302 65018',
    age: 28,
    gender: 'Female',
    bloodGroup: 'AB-',
    state: 'West Bengal',
    district: 'Kolkata',
    city: 'Kolkata',
    address: '15 Ballygunge Circular Road, Kolkata',
    lastDonationDate: '2026-04-18T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Vikramaditya Nair',
    email: 'vikram.nair@example.org',
    phone: '+91 94471 39025',
    age: 34,
    gender: 'Male',
    bloodGroup: 'O-',
    state: 'Kerala',
    district: 'Ernakulam',
    city: 'Kochi',
    address: '72 Marine Drive Avenue, Ernakulam, Kochi',
    lastDonationDate: '2026-03-29T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Priya Subramanian',
    email: 'priya.subramanian@example.org',
    phone: '+91 98401 88214',
    age: 27,
    gender: 'Female',
    bloodGroup: 'A-',
    state: 'Tamil Nadu',
    district: 'Chennai',
    city: 'Chennai',
    address: '9 Besant Nagar 4th Main Road, Chennai',
    lastDonationDate: '2026-10-12T00:00:00.000Z',
    isAvailable: false,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Siddharth Verma',
    email: 'siddharth.verma@example.org',
    phone: '+91 98112 50347',
    age: 33,
    gender: 'Male',
    bloodGroup: 'AB+',
    state: 'Delhi',
    district: 'New Delhi',
    city: 'New Delhi',
    address: '51 Chanakyapuri Diplomatic Enclave, New Delhi',
    lastDonationDate: '2026-06-05T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Neha Patel',
    email: 'neha.patel@example.org',
    phone: '+91 98250 17493',
    age: 25,
    gender: 'Female',
    bloodGroup: 'B-',
    state: 'Gujarat',
    district: 'Ahmedabad',
    city: 'Ahmedabad',
    address: '301 Navrangpura Cross Road, Ahmedabad',
    lastDonationDate: null,
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Karthik Reddy',
    email: 'karthik.reddy@example.org',
    phone: '+91 98490 61204',
    age: 30,
    gender: 'Male',
    bloodGroup: 'O+',
    state: 'Telangana',
    district: 'Hyderabad',
    city: 'Hyderabad',
    address: '88 Jubilee Hills Road No. 36, Hyderabad',
    lastDonationDate: '2026-07-01T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Divya Sharma',
    email: 'divya.sharma@example.org',
    phone: '+91 98290 43981',
    age: 24,
    gender: 'Female',
    bloodGroup: 'A+',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    address: '12 C-Scheme Ashok Marg, Jaipur',
    lastDonationDate: '2026-09-25T00:00:00.000Z',
    isAvailable: false,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Arjun Malhotra',
    email: 'arjun.malhotra@example.org',
    phone: '+91 98140 77812',
    age: 35,
    gender: 'Male',
    bloodGroup: 'B+',
    state: 'Punjab',
    district: 'Chandigarh',
    city: 'Chandigarh',
    address: '19 Sector 17-C Plaza Road, Chandigarh',
    lastDonationDate: '2026-05-19T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
  {
    fullName: 'Lakshmi Menon',
    email: 'lakshmi.menon@example.org',
    phone: '+91 98861 29540',
    age: 32,
    gender: 'Female',
    bloodGroup: 'O-',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    address: '64 Jayanagar 4th Block, Bengaluru',
    lastDonationDate: '2026-04-02T00:00:00.000Z',
    isAvailable: true,
    privacyConsent: { ...DEFAULT_CONSENT },
  },
];

function migrateLegacyRequests(
  legacy: LegacyContactRequest[],
  donors: StoredDonor[]
): StoredDonationRequest[] {
  return legacy.map((r, idx) => {
    const donor = donors.find((d) => d._id === r.donorId);
    const mappedStatus: RequestStatus = r.status === 'declined' ? 'rejected' : r.status ?? 'pending';
    const bloodGroup = (donor?.bloodGroup || r.bloodGroup || 'O+') as BloodGroup;
    return {
      _id: r._id,
      requestCode: `BC-REQ-${String(1001 + idx)}`,
      donorId: r.donorId,
      donorUserId: donor?.userId ?? null,
      donorName: r.donorName,
      donorBloodGroup: bloodGroup,
      requesterUserId: null,
      requesterName: r.requesterName,
      requesterPhone: r.requesterPhone,
      requesterEmail: r.requesterEmail,
      requiredBloodGroup: bloodGroup,
      hospitalName: r.hospitalOrLocation,
      hospitalLocation: r.hospitalOrLocation,
      requiredDonationDate: r.createdAt,
      urgency: r.urgency,
      notes: r.notes,
      status: mappedStatus,
      cancelledBy: mappedStatus === 'cancelled' ? 'requester' : null,
      cancelledAt: mappedStatus === 'cancelled' ? r.updatedAt : null,
      donorResponseNote: r.donorResponseNote ?? '',
      failureReason: '',
      respondedAt: r.respondedAt ?? null,
      completedAt: null,
      donationDate: null,
      statusHistory: [
        {
          status: 'pending',
          changedByUserId: null,
          changedByName: r.requesterName,
          changedByRole: 'requester',
          note: 'Donation request submitted',
          changedAt: r.createdAt,
        },
        ...(mappedStatus !== 'pending'
          ? [
              {
                status: mappedStatus,
                changedByUserId: donor?.userId ?? null,
                changedByName: mappedStatus === 'cancelled' ? r.requesterName : r.donorName,
                changedByRole: mappedStatus === 'cancelled' ? 'requester' : 'donor',
                note: r.donorResponseNote || `Status updated to ${mappedStatus}`,
                changedAt: r.respondedAt ?? r.updatedAt,
              },
            ]
          : []),
      ],
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  });
}

function ensureLocalStore(): LocalDatabaseStore {
  if (localStoreCache) {
    return localStoreCache;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDatabaseStore> & {
        contactRequests?: LegacyContactRequest[];
      };
      const donors = Array.isArray(parsed.donors)
        ? parsed.donors.map((d) => ({
            ...d,
            privacyConsent: d.privacyConsent ?? { ...DEFAULT_CONSENT },
            isReported: d.isReported ?? false,
            reportReason: d.reportReason ?? '',
          }))
        : [];

      const donationRequests = Array.isArray(parsed.donationRequests)
        ? parsed.donationRequests
        : Array.isArray(parsed.contactRequests)
        ? migrateLegacyRequests(parsed.contactRequests, donors)
        : [];

      localStoreCache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        donors,
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
        donationRequests,
        donationHistory: Array.isArray(parsed.donationHistory) ? parsed.donationHistory : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        accountReports: Array.isArray(parsed.accountReports) ? parsed.accountReports : [],
      };
    } catch {
      localStoreCache = {
        users: [],
        donors: [],
        contactMessages: [],
        donationRequests: [],
        donationHistory: [],
        notifications: [],
        auditLogs: [],
        accountReports: [],
      };
    }
  } else {
    localStoreCache = {
      users: [],
      donors: [],
      contactMessages: [],
      donationRequests: [],
      donationHistory: [],
      notifications: [],
      auditLogs: [],
      accountReports: [],
    };
  }

  if (localStoreCache.donors.length === 0) {
    const now = new Date().toISOString();
    localStoreCache.donors = INITIAL_DONOR_PROFILES.map((profile, idx) => ({
      ...profile,
      _id: `donor_seed_${idx + 1}`,
      userId: null,
      isSeeded: true,
      isReported: false,
      reportReason: '',
      createdAt: now,
      updatedAt: now,
    }));
    saveLocalStore();
  }

  return localStoreCache;
}

export function saveLocalStore(): void {
  if (!localStoreCache) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(localStoreCache, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function getLocalStore(): LocalDatabaseStore {
  return ensureLocalStore();
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      mongoConnected = true;
      console.log('MongoDB connected via Mongoose.');

      const existingCount = await DonorModel.countDocuments();
      if (existingCount === 0) {
        await DonorModel.insertMany(
          INITIAL_DONOR_PROFILES.map((profile) => ({
            ...profile,
            userId: null,
            isSeeded: true,
            isReported: false,
            reportReason: '',
            lastDonationDate: profile.lastDonationDate ? new Date(profile.lastDonationDate) : null,
          }))
        );
        console.log('Seeded initial donor registry in MongoDB.');
      }
      return;
    } catch (error) {
      console.warn(
        'MongoDB connection failed; activating local JSON persistence store:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      mongoConnected = false;
    }
  } else {
    console.log(
      'MONGODB_URI not configured; using local persisted store (.data/blood_donor_db.json). Set MONGODB_URI to connect MongoDB.'
    );
  }

  ensureLocalStore();
}
