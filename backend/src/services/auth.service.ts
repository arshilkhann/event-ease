import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { UserRole } from '../constants/domain.js';
import {
  IUser,
  OrganizationModel,
  SessionModel,
  UserModel,
  VerificationTokenModel,
} from '../models/platform.models.js';
import { generateOpaqueToken, getInitials, hashToken } from '../utils/crypto.js';
import { AppError, Errors } from '../utils/errors.js';
import { recordAudit, trackAnalyticsEvent } from './audit.service.js';
import { sendEmail } from './notification.service.js';

const ACCESS_TOKEN_TTL_SEC = 30 * 60;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SEC,
  });
}

export function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    initials: user.initials,
    email: user.email,
    verified: user.verified,
    role: user.role,
    institutionId: user.institutionId?.toString(),
    institutionName: user.institutionName,
    courseYear: user.courseYear,
    phone: user.phone,
    remindersEnabled: user.remindersEnabled,
    status: user.status,
    deletionRequested: user.deletionRequested,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  roleIntent: 'student' | 'participant' | 'organizer';
  institutionId?: string;
  institutionName?: string;
}) {
  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing) {
    // FR-AUTH-01: generic error that does not reveal account details beyond sign-in/reset
    throw Errors.conflict('Unable to create account. Use sign-in or reset password.', 'ACCOUNT_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await UserModel.create({
    name: input.name,
    initials: getInitials(input.name),
    email: input.email,
    passwordHash,
    verified: false,
    role: input.roleIntent,
    institutionId: input.institutionId ? new Types.ObjectId(input.institutionId) : undefined,
    institutionName: input.institutionName ?? '',
    termsAcceptedAt: new Date(),
  });

  const rawVerifyToken = generateOpaqueToken(24);
  await VerificationTokenModel.create({
    userId: user._id,
    email: user.email,
    type: 'email_verify',
    tokenHash: hashToken(rawVerifyToken),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await sendEmail(
    user.email,
    'Verify your Event Ease account',
    `Verify your email using link: ${env.APP_BASE_URL}/#auth?verify=${rawVerifyToken}`
  );

  await trackAnalyticsEvent('user_signed_up', {
    userId: user._id.toString(),
    role: user.role,
    properties: { role_intent: input.roleIntent },
  });

  return {
    user: sanitizeUser(user),
    // Returned only in non-production for local dev / automated test verification
    ...(env.NODE_ENV !== 'production' ? { verificationToken: rawVerifyToken } : {}),
  };
}

export async function verifyEmailToken(rawToken: string): Promise<{ verified: boolean }> {
  const tokenHash = hashToken(rawToken);
  const record = await VerificationTokenModel.findOne({
    tokenHash,
    type: 'email_verify',
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw Errors.validation('Verification link is invalid or expired');
  }

  record.usedAt = new Date();
  await record.save();

  if (record.userId) {
    await UserModel.updateOne({ _id: record.userId }, { $set: { verified: true } });
    await trackAnalyticsEvent('email_verified', { userId: record.userId.toString() });
  }

  return { verified: true };
}

export async function resendVerification(userId: string): Promise<{ verificationToken?: string }> {
  const user = await UserModel.findById(userId);
  if (!user) throw Errors.notFound('User not found');
  if (user.verified) return {};

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await VerificationTokenModel.countDocuments({
    userId: user._id,
    type: 'email_verify',
    createdAt: { $gte: oneHourAgo },
  });

  if (recentCount >= 3) {
    throw Errors.tooManyRequests('Verification resend limit reached (3 per hour)');
  }

  const rawToken = generateOpaqueToken(24);
  await VerificationTokenModel.create({
    userId: user._id,
    email: user.email,
    type: 'email_verify',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await sendEmail(
    user.email,
    'Verify your Event Ease account',
    `Verify your email using link: ${env.APP_BASE_URL}/#auth?verify=${rawToken}`
  );

  return env.NODE_ENV !== 'production' ? { verificationToken: rawToken } : {};
}

export async function loginUser(
  email: string,
  password: string,
  meta: { ip?: string; userAgent?: string; requestId?: string }
) {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  if (!user || user.status === 'Deleted') {
    throw Errors.unauthorized('Invalid email or password');
  }

  if (user.status === 'Suspended') {
    throw Errors.forbidden('Your account has been suspended. Contact support.', 'ACCOUNT_SUSPENDED');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new AppError(
      423,
      'ACCOUNT_LOCKED',
      'Account temporarily locked due to repeated failed attempts. Try again in 15 minutes.'
    );
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    const nextAttempts = user.failedLoginAttempts + 1;
    const updates: Partial<IUser> = { failedLoginAttempts: nextAttempts };
    if (nextAttempts >= LOCKOUT_MAX_ATTEMPTS) {
      updates.lockUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
    }
    await UserModel.updateOne({ _id: user._id }, { $set: updates });
    await recordAudit({
      actorId: user._id.toString(),
      actorName: user.name,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user._id.toString(),
      detail: nextAttempts >= LOCKOUT_MAX_ATTEMPTS ? 'Account locked after 5 failed attempts' : 'Invalid password',
      ip: meta.ip,
      requestId: meta.requestId,
    });
    throw Errors.unauthorized('Invalid email or password');
  }

  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } }
    );
  }

  const accessToken = signAccessToken(user._id.toString(), user.role);
  const rawRefreshToken = generateOpaqueToken(32);

  await SessionModel.create({
    userId: user._id,
    refreshTokenHash: hashToken(rawRefreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    userAgent: meta.userAgent,
    ip: meta.ip,
  });

  await recordAudit({
    actorId: user._id.toString(),
    actorName: user.name,
    actorRole: user.role,
    action: 'LOGIN_SUCCESS',
    entityType: 'User',
    entityId: user._id.toString(),
    detail: 'User logged in',
    ip: meta.ip,
    requestId: meta.requestId,
  });

  await trackAnalyticsEvent('user_logged_in', {
    userId: user._id.toString(),
    role: user.role,
  });

  const organization = await OrganizationModel.findOne({ ownerUserId: user._id }).lean();

  return {
    user: sanitizeUser(user),
    organization: organization
      ? { ...organization, id: organization._id.toString() }
      : null,
    accessToken,
    refreshToken: rawRefreshToken,
  };
}

export async function refreshSession(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);
  const session = await SessionModel.findOne({
    refreshTokenHash: tokenHash,
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    throw Errors.unauthorized('Refresh session expired or invalid');
  }

  const user = await UserModel.findById(session.userId);
  if (!user || user.status !== 'Active') {
    throw Errors.unauthorized('User inactive');
  }

  const accessToken = signAccessToken(user._id.toString(), user.role);
  return { accessToken, user: sanitizeUser(user) };
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  await SessionModel.updateOne(
    { refreshTokenHash: hashToken(rawRefreshToken) },
    { $set: { revokedAt: new Date() } }
  );
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await UserModel.findOne({ email });
  if (!user || user.status !== 'Active') {
    return {};
  }

  const rawToken = generateOpaqueToken(24);
  await VerificationTokenModel.create({
    userId: user._id,
    email: user.email,
    type: 'password_reset',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  await sendEmail(
    user.email,
    'Reset your Event Ease password',
    `Reset link (valid 30m): ${env.APP_BASE_URL}/#auth?reset=${rawToken}`
  );

  return env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {};
}

export async function resetPassword(rawToken: string, newPassword: string): Promise<void> {
  const record = await VerificationTokenModel.findOne({
    tokenHash: hashToken(rawToken),
    type: 'password_reset',
  });

  if (!record || record.usedAt || record.expiresAt < new Date() || !record.userId) {
    throw Errors.validation('Password reset link is invalid or expired');
  }

  record.usedAt = new Date();
  await record.save();

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await UserModel.updateOne(
    { _id: record.userId },
    { $set: { passwordHash, failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } }
  );

  // FR-AUTH-05: invalidate all existing sessions
  await SessionModel.updateMany(
    { userId: record.userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  const user = await UserModel.findById(record.userId).lean();
  if (user) {
    await sendEmail(
      user.email,
      'Your Event Ease password was changed',
      'Your password was reset and all active sessions were signed out.'
    );
    await recordAudit({
      actorId: user._id.toString(),
      actorName: user.name,
      actorRole: user.role,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user._id.toString(),
      detail: 'Password reset via email token',
    });
  }
}
