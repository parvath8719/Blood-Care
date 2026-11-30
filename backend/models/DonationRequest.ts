import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { BLOOD_GROUPS, type BloodGroup } from './Donor.ts';

export type RequestUrgency = 'Standard' | 'Urgent' | 'Critical';
export type RequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'completed'
  | 'failed';
export type CancelledByRole = 'donor' | 'requester' | 'admin' | null;

export interface StatusHistoryEntry {
  status: RequestStatus;
  changedByUserId: string | null;
  changedByName: string;
  changedByRole: string;
  note: string;
  changedAt: Date;
}

export interface IDonationRequest extends Document {
  requestCode: string;
  donorId: mongoose.Types.ObjectId | string;
  donorUserId?: mongoose.Types.ObjectId | string | null;
  donorName: string;
  donorBloodGroup: BloodGroup;
  requesterUserId?: mongoose.Types.ObjectId | string | null;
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
  cancelledBy: CancelledByRole;
  cancelledAt: Date | null;
  donorResponseNote: string;
  failureReason: string;
  respondedAt: Date | null;
  completedAt: Date | null;
  donationDate: Date | null;
  statusHistory: StatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const statusHistorySchema = new Schema<StatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed', 'failed'],
      required: true,
    },
    changedByUserId: { type: String, default: null },
    changedByName: { type: String, required: true, trim: true },
    changedByRole: { type: String, required: true, trim: true },
    note: { type: String, default: '', trim: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const donationRequestSchema = new Schema<IDonationRequest>(
  {
    requestCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    donorId: {
      type: Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
      index: true,
    },
    donorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    donorName: {
      type: String,
      required: true,
      trim: true,
    },
    donorBloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    requesterUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, 'Requester name cannot exceed 100 characters'],
    },
    requesterPhone: {
      type: String,
      required: true,
      trim: true,
    },
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    requiredBloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: [160, 'Hospital name cannot exceed 160 characters'],
    },
    hospitalLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: [200, 'Hospital location cannot exceed 200 characters'],
    },
    requiredDonationDate: {
      type: Date,
      required: true,
    },
    urgency: {
      type: String,
      enum: ['Standard', 'Urgent', 'Critical'],
      default: 'Urgent',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    cancelledBy: {
      type: String,
      enum: ['donor', 'requester', 'admin', null],
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    donorResponseNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Response note cannot exceed 300 characters'],
    },
    failureReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Failure reason cannot exceed 300 characters'],
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    donationDate: {
      type: Date,
      default: null,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

donationRequestSchema.index({ donorId: 1, requesterEmail: 1, status: 1 });

export const DonationRequestModel: Model<IDonationRequest> =
  mongoose.models.DonationRequest ||
  mongoose.model<IDonationRequest>('DonationRequest', donationRequestSchema);
