import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type NotificationType =
  | 'request_received'
  | 'request_accepted'
  | 'request_rejected'
  | 'request_cancelled'
  | 'donation_completed'
  | 'donation_failed'
  | 'account_report';

export interface INotification extends Document {
  recipientUserId?: mongoose.Types.ObjectId | string | null;
  recipientEmail: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId: string | null;
  relatedDonorId: string | null;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    recipientEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'request_received',
        'request_accepted',
        'request_rejected',
        'request_cancelled',
        'donation_completed',
        'donation_failed',
        'account_report',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    relatedRequestId: { type: String, default: null },
    relatedDonorId: { type: String, default: null },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', notificationSchema);
