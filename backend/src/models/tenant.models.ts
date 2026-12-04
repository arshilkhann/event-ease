import mongoose, { Schema, Types } from 'mongoose';
import {
  REGISTRATION_STATUSES,
  RegistrationStatus,
  WORKSHOP_CATEGORIES,
  WORKSHOP_ELIGIBILITIES,
  WORKSHOP_MODES,
  WORKSHOP_STATUSES,
  WorkshopCategory,
  WorkshopEligibility,
  WorkshopMode,
  WorkshopStatus,
} from '../constants/domain.js';

export interface IWorkshop {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  orgName: string;
  orgInitials: string;
  hostName: string;
  institutionId?: Types.ObjectId;
  institutionName: string;
  title: string;
  description: string;
  category: WorkshopCategory;
  eligibility: WorkshopEligibility;
  mode: WorkshopMode;
  meetingLink?: string;
  startIso: Date;
  endIso: Date;
  regCloseIso: Date;
  venue: string;
  venueDetail: string;
  capacity: number;
  seatsUsed: number;
  waitlistEnabled: boolean;
  waitlistOfferHours: number;
  waitlistLimit: number;
  status: WorkshopStatus;
  cancelReason?: string;
  approvalNote?: string;
  version: number;
  whatWeProvide?: string;
  whatToBring?: string;
  agenda: Array<{ time: string; title: string; subtitle: string }>;
  customQuestions: Array<{ id: string; label: string; required: boolean }>;
  flaggedReason?: string;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const workshopSchema = new Schema<IWorkshop>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    orgName: { type: String, required: true },
    orgInitials: { type: String, required: true },
    hostName: { type: String, required: true },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    institutionName: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, enum: WORKSHOP_CATEGORIES, required: true, index: true },
    eligibility: { type: String, enum: WORKSHOP_ELIGIBILITIES, default: 'Open to All' },
    mode: { type: String, enum: WORKSHOP_MODES, default: 'In-person' },
    meetingLink: { type: String },
    startIso: { type: Date, required: true, index: true },
    endIso: { type: Date, required: true },
    regCloseIso: { type: Date, required: true },
    venue: { type: String, required: true, trim: true },
    venueDetail: { type: String, default: '' },
    capacity: { type: Number, required: true, min: 1 },
    seatsUsed: { type: Number, default: 0, min: 0 },
    waitlistEnabled: { type: Boolean, default: true },
    waitlistOfferHours: { type: Number, default: 24, min: 1 },
    waitlistLimit: { type: Number, default: 50, min: 1 },
    status: { type: String, enum: WORKSHOP_STATUSES, default: 'Draft', index: true },
    cancelReason: { type: String },
    approvalNote: { type: String },
    version: { type: Number, default: 1 },
    whatWeProvide: { type: String },
    whatToBring: { type: String },
    agenda: [
      {
        time: { type: String, required: true },
        title: { type: String, required: true },
        subtitle: { type: String, default: '' },
      },
    ],
    customQuestions: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        required: { type: Boolean, default: false },
      },
    ],
    flaggedReason: { type: String },
    publishedAt: { type: Date },
  },
  { timestamps: true }
);

workshopSchema.index({ status: 1, startIso: 1 });
workshopSchema.index({ title: 'text', description: 'text', orgName: 'text' });

export const WorkshopModel = mongoose.model<IWorkshop>('Workshop', workshopSchema);

export interface IRegistration {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  workshopId: Types.ObjectId;
  userId: Types.ObjectId;
  userName: string;
  userEmail: string;
  affiliation: string;
  status: RegistrationStatus;
  checkInCode: string;
  registeredAt: Date;
  checkedInAt?: Date;
  checkedInBy?: string;
  waitlistPosition?: number;
  offerExpiresAt?: Date;
  customAnswers?: Record<string, string>;
  source: 'self' | 'added by organizer';
  removalReason?: string;
  idempotencyKey?: string;
  reminder24hSentAt?: Date;
  reminder2hSentAt?: Date;
}

const registrationSchema = new Schema<IRegistration>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    workshopId: { type: Schema.Types.ObjectId, ref: 'Workshop', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true, lowercase: true },
    affiliation: { type: String, default: '' },
    status: { type: String, enum: REGISTRATION_STATUSES, required: true, index: true },
    checkInCode: { type: String, required: true, unique: true },
    registeredAt: { type: Date, default: () => new Date() },
    checkedInAt: { type: Date },
    checkedInBy: { type: String },
    waitlistPosition: { type: Number },
    offerExpiresAt: { type: Date, index: true },
    customAnswers: { type: Schema.Types.Mixed },
    source: { type: String, enum: ['self', 'added by organizer'], default: 'self' },
    removalReason: { type: String },
    idempotencyKey: { type: String, sparse: true },
    reminder24hSentAt: { type: Date },
    reminder2hSentAt: { type: Date },
  },
  { timestamps: true }
);

registrationSchema.index(
  { workshopId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: ['Confirmed', 'Offered', 'Waitlisted', 'Attended', 'Pending Organizer Approval'],
      },
    },
  }
);
registrationSchema.index({ workshopId: 1, status: 1, registeredAt: 1 });

export const RegistrationModel = mongoose.model<IRegistration>('Registration', registrationSchema);

export interface ICheckInRecord {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  workshopId: Types.ObjectId;
  registrationId: Types.ObjectId;
  userId: Types.ObjectId;
  method: 'code' | 'qr' | 'search' | 'manual';
  checkedInBy: string;
  checkedInAt: Date;
  revertedAt?: Date;
}

const checkInRecordSchema = new Schema<ICheckInRecord>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    workshopId: { type: Schema.Types.ObjectId, ref: 'Workshop', required: true, index: true },
    registrationId: { type: Schema.Types.ObjectId, ref: 'Registration', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    method: { type: String, enum: ['code', 'qr', 'search', 'manual'], required: true },
    checkedInBy: { type: String, required: true },
    checkedInAt: { type: Date, default: () => new Date() },
    revertedAt: { type: Date },
  },
  { timestamps: true }
);

export const CheckInRecordModel = mongoose.model<ICheckInRecord>(
  'CheckInRecord',
  checkInRecordSchema
);

export interface INotification {
  _id: Types.ObjectId;
  orgId?: Types.ObjectId;
  userId: Types.ObjectId;
  workshopId?: Types.ObjectId;
  type: string;
  title: string;
  body: string;
  channel: 'in_app' | 'email';
  status: 'Queued' | 'Sent' | 'Failed';
  retryCount: number;
  nextRetryAt?: Date;
  idempotencyKey: string;
  read: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workshopId: { type: Schema.Types.ObjectId, ref: 'Workshop' },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    channel: { type: String, enum: ['in_app', 'email'], required: true },
    status: { type: String, enum: ['Queued', 'Sent', 'Failed'], default: 'Queued', index: true },
    retryCount: { type: Number, default: 0 },
    nextRetryAt: { type: Date },
    idempotencyKey: { type: String, required: true, unique: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);

export interface IBroadcastMessage {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  workshopId: Types.ObjectId;
  audience: string;
  message: string;
  senderId: Types.ObjectId;
  senderName: string;
  sentAt: Date;
}

const broadcastMessageSchema = new Schema<IBroadcastMessage>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    workshopId: { type: Schema.Types.ObjectId, ref: 'Workshop', required: true, index: true },
    audience: { type: String, required: true },
    message: { type: String, required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderName: { type: String, required: true },
    sentAt: { type: Date, default: () => new Date() },
  },
  { timestamps: false }
);

export const BroadcastMessageModel = mongoose.model<IBroadcastMessage>(
  'BroadcastMessage',
  broadcastMessageSchema
);
