import mongoose, { Schema, Types } from 'mongoose';
import { ROLES, UserRole } from '../constants/domain.js';

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  initials: string;
  email: string;
  passwordHash: string;
  verified: boolean;
  role: UserRole;
  institutionId?: Types.ObjectId;
  institutionName: string;
  courseYear: string;
  phone: string;
  remindersEnabled: boolean;
  status: 'Active' | 'Suspended' | 'Deleted';
  deletionRequested: boolean;
  failedLoginAttempts: number;
  lockUntil?: Date;
  termsAcceptedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    verified: { type: Boolean, default: false },
    role: { type: String, enum: ROLES, default: 'student' },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
    institutionName: { type: String, default: '' },
    courseYear: { type: String, default: '' },
    phone: { type: String, default: '' },
    remindersEnabled: { type: Boolean, default: true },
    status: { type: String, enum: ['Active', 'Suspended', 'Deleted'], default: 'Active' },
    deletionRequested: { type: Boolean, default: false },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    termsAcceptedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text' });

export const UserModel = mongoose.model<IUser>('User', userSchema);

export interface ISession {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt?: Date;
  userAgent?: string;
  ip?: string;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revokedAt: { type: Date },
    userAgent: { type: String },
    ip: { type: String },
  },
  { timestamps: true }
);

export const SessionModel = mongoose.model<ISession>('Session', sessionSchema);

export interface IVerificationToken {
  _id: Types.ObjectId;
  userId?: Types.ObjectId;
  email: string;
  type: 'email_verify' | 'password_reset' | 'team_invite';
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const verificationTokenSchema = new Schema<IVerificationToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    type: { type: String, enum: ['email_verify', 'password_reset', 'team_invite'], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    usedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

verificationTokenSchema.index({ userId: 1, type: 1, createdAt: -1 });

export const VerificationTokenModel = mongoose.model<IVerificationToken>(
  'VerificationToken',
  verificationTokenSchema
);

export interface IInstitution {
  _id: Types.ObjectId;
  name: string;
  city: string;
  facultyApprovalRequired: boolean;
  facultyApproverName: string;
  status: 'Active' | 'Suspended';
}

const institutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    facultyApprovalRequired: { type: Boolean, default: false },
    facultyApproverName: { type: String, default: '' },
    status: { type: String, enum: ['Active', 'Suspended'], default: 'Active' },
  },
  { timestamps: true }
);

export const InstitutionModel = mongoose.model<IInstitution>('Institution', institutionSchema);

export interface IOrganization {
  _id: Types.ObjectId;
  name: string;
  nameLower: string;
  city: string;
  cityLower: string;
  type: 'club' | 'institution' | 'other';
  institutionId?: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  description: string;
  contactEmail: string;
  plan: 'free' | 'premium';
  status: 'Active' | 'Suspended';
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true },
    nameLower: { type: String, required: true, lowercase: true, trim: true },
    city: { type: String, required: true, trim: true, default: 'Pilot City' },
    cityLower: { type: String, required: true, lowercase: true, trim: true, default: 'pilot city' },
    type: { type: String, enum: ['club', 'institution', 'other'], required: true },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: { type: String, default: '' },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    plan: { type: String, enum: ['free', 'premium'], default: 'free' },
    status: { type: String, enum: ['Active', 'Suspended'], default: 'Active' },
  },
  { timestamps: true }
);

organizationSchema.index({ nameLower: 1, cityLower: 1 }, { unique: true });

export const OrganizationModel = mongoose.model<IOrganization>('Organization', organizationSchema);

export interface ITeamMembership {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  userId?: Types.ObjectId;
  name: string;
  email: string;
  role: 'organizer' | 'committee' | 'volunteer';
  status: 'Active' | 'Invited' | 'Revoked' | 'Expired';
  assignedWorkshopIds: Types.ObjectId[];
  canRemoveRegistrants: boolean;
}

const teamMembershipSchema = new Schema<ITeamMembership>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ['organizer', 'committee', 'volunteer'], required: true },
    status: { type: String, enum: ['Active', 'Invited', 'Revoked', 'Expired'], default: 'Invited' },
    assignedWorkshopIds: [{ type: Schema.Types.ObjectId, ref: 'Workshop' }],
    canRemoveRegistrants: { type: Boolean, default: false },
  },
  { timestamps: true }
);

teamMembershipSchema.index({ orgId: 1, email: 1 });

export const TeamMembershipModel = mongoose.model<ITeamMembership>(
  'TeamMembership',
  teamMembershipSchema
);

export interface IPlanConfig {
  _id: Types.ObjectId;
  key: string;
  freeMonthlyPublishLimit: number;
  freeMaxSeatsPerWorkshop: number;
  freeMaxTeamMembers: number;
  defaultWaitlistLimit: number;
  defaultOfferWindowHours: number;
}

const planConfigSchema = new Schema<IPlanConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    freeMonthlyPublishLimit: { type: Number, default: 3 },
    freeMaxSeatsPerWorkshop: { type: Number, default: 100 },
    freeMaxTeamMembers: { type: Number, default: 2 },
    defaultWaitlistLimit: { type: Number, default: 50 },
    defaultOfferWindowHours: { type: Number, default: 24 },
  },
  { timestamps: true }
);

export const PlanConfigModel = mongoose.model<IPlanConfig>('PlanConfig', planConfigSchema);

export interface IAuditLog {
  _id: Types.ObjectId;
  timestampUtc: Date;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  detail: string;
  reason?: string;
  requestId?: string;
  ip?: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    timestampUtc: { type: Date, default: () => new Date(), index: true },
    actorId: { type: String, required: true, index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    previousValues: { type: Schema.Types.Mixed },
    newValues: { type: Schema.Types.Mixed },
    detail: { type: String, required: true },
    reason: { type: String },
    requestId: { type: String },
    ip: { type: String },
  },
  { timestamps: false }
);

export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

export interface ISupportTicket {
  _id: Types.ObjectId;
  ref: string;
  userId: Types.ObjectId;
  workshopId?: Types.ObjectId;
  workshopTitle?: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  createdAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ref: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workshopId: { type: Schema.Types.ObjectId, ref: 'Workshop' },
    workshopTitle: { type: String },
    description: { type: String, required: true },
    status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open' },
  },
  { timestamps: true }
);

export const SupportTicketModel = mongoose.model<ISupportTicket>(
  'SupportTicket',
  supportTicketSchema
);

export interface IAnalyticsEvent {
  _id: Types.ObjectId;
  eventName: string;
  userId?: string;
  role?: string;
  sessionId?: string;
  properties?: Record<string, unknown>;
  timestampUtc: Date;
}

const analyticsEventSchema = new Schema<IAnalyticsEvent>({
  eventName: { type: String, required: true, index: true },
  userId: { type: String },
  role: { type: String },
  sessionId: { type: String },
  properties: { type: Schema.Types.Mixed },
  timestampUtc: { type: Date, default: () => new Date(), index: true },
});

export const AnalyticsEventModel = mongoose.model<IAnalyticsEvent>(
  'AnalyticsEvent',
  analyticsEventSchema
);
