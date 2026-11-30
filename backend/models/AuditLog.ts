import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type AuditTargetType = 'donor' | 'user' | 'request' | 'report';

export interface IAuditLog extends Document {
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
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: { type: String, required: true, index: true },
    actorName: { type: String, required: true, trim: true },
    actorEmail: { type: String, required: true, trim: true },
    actorRole: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    targetType: {
      type: String,
      enum: ['donor', 'user', 'request', 'report'],
      required: true,
    },
    targetId: { type: String, required: true, index: true },
    targetLabel: { type: String, required: true, trim: true },
    reason: { type: String, default: '', trim: true },
    changes: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

export interface IAccountReport extends Document {
  targetType: 'donor' | 'user';
  targetId: string;
  targetUserId?: string | null;
  targetName: string;
  targetEmail: string;
  reportedByUserId: string;
  reportedByName: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote: string;
  resolvedByUserId?: string | null;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const accountReportSchema = new Schema<IAccountReport>(
  {
    targetType: { type: String, enum: ['donor', 'user'], required: true },
    targetId: { type: String, required: true, index: true },
    targetUserId: { type: String, default: null },
    targetName: { type: String, required: true, trim: true },
    targetEmail: { type: String, required: true, trim: true },
    reportedByUserId: { type: String, required: true },
    reportedByName: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true, maxlength: 160 },
    details: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
    resolutionNote: { type: String, default: '', trim: true },
    resolvedByUserId: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const AccountReportModel: Model<IAccountReport> =
  mongoose.models.AccountReport ||
  mongoose.model<IAccountReport>('AccountReport', accountReportSchema);
