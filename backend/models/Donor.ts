import mongoose, { Schema, type Document, type Model } from 'mongoose';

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

export interface DonorPrivacyConsent {
  allowContactRevealOnAccept: boolean;
  showPhonePublicly: boolean;
  showEmailPublicly: boolean;
}

export interface IDonor extends Document {
  userId?: mongoose.Types.ObjectId | string | null;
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
  privacyConsent: DonorPrivacyConsent;
  isReported: boolean;
  reportReason: string;
  isSeeded?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const donorSchema = new Schema<IDonor>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    age: {
      type: Number,
      required: [true, 'Age is required'],
      min: [18, 'Donor must be at least 18 years old'],
      max: [65, 'Donor must be 65 years old or younger'],
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      required: [true, 'Gender is required'],
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: [true, 'Blood group is required'],
      index: true,
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true,
      index: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    lastDonationDate: {
      type: Date,
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    privacyConsent: {
      allowContactRevealOnAccept: { type: Boolean, default: true },
      showPhonePublicly: { type: Boolean, default: false },
      showEmailPublicly: { type: Boolean, default: false },
    },
    isReported: {
      type: Boolean,
      default: false,
    },
    reportReason: {
      type: String,
      default: '',
      trim: true,
    },
    isSeeded: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

donorSchema.index({ bloodGroup: 1, state: 1, district: 1, city: 1, isAvailable: 1 });

export const DonorModel: Model<IDonor> =
  mongoose.models.Donor || mongoose.model<IDonor>('Donor', donorSchema);
