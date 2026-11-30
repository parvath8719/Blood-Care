import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { CancelledByRole, RequestStatus } from './DonationRequest.ts';

export interface IDonationHistory extends Document {
  requestId: mongoose.Types.ObjectId | string;
  requestCode: string;
  donorId: mongoose.Types.ObjectId | string;
  donorUserId?: mongoose.Types.ObjectId | string | null;
  donorName: string;
  requesterUserId?: mongoose.Types.ObjectId | string | null;
  requesterName: string;
  requesterEmail: string;
  bloodGroup: string;
  hospitalName: string;
  hospitalLocation: string;
  requestDate: Date;
  responseDate: Date | null;
  donationDate: Date | null;
  finalStatus: RequestStatus;
  cancelledBy: CancelledByRole;
  unitsDonated: number;
  failureReason: string;
  notes: string;
  confirmedByUserId?: string | null;
  confirmedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const donationHistorySchema = new Schema<IDonationHistory>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: 'DonationRequest',
      required: true,
      unique: true,
      index: true,
    },
    requestCode: { type: String, required: true, index: true },
    donorId: { type: Schema.Types.ObjectId, ref: 'Donor', required: true, index: true },
    donorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    donorName: { type: String, required: true, trim: true },
    requesterUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, required: true, lowercase: true, trim: true },
    bloodGroup: { type: String, required: true, trim: true },
    hospitalName: { type: String, required: true, trim: true },
    hospitalLocation: { type: String, required: true, trim: true },
    requestDate: { type: Date, required: true },
    responseDate: { type: Date, default: null },
    donationDate: { type: Date, default: null },
    finalStatus: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed', 'failed'],
      required: true,
      index: true,
    },
    cancelledBy: {
      type: String,
      enum: ['donor', 'requester', 'admin', null],
      default: null,
    },
    unitsDonated: { type: Number, default: 0, min: 0 },
    failureReason: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    confirmedByUserId: { type: String, default: null },
    confirmedByName: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export const DonationHistoryModel: Model<IDonationHistory> =
  mongoose.models.DonationHistory ||
  mongoose.model<IDonationHistory>('DonationHistory', donationHistorySchema);
