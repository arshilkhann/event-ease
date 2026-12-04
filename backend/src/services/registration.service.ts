import { Types } from 'mongoose';
import { ACTIVE_REGISTRATION_STATUSES, SEAT_HOLDING_STATUSES } from '../constants/domain.js';
import { AuthUserContext, TenantContext } from '../middlewares/auth.js';
import { UserModel } from '../models/platform.models.js';
import {
  BroadcastMessageModel,
  IRegistration,
  RegistrationModel,
  WorkshopModel,
} from '../models/tenant.models.js';
import { ScopedRepository } from '../repositories/scoped.repository.js';
import { escapeCsvCell, generateCheckInCode } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { recordAudit, trackAnalyticsEvent } from './audit.service.js';
import { enqueueNotification } from './notification.service.js';

function formatRegistration(r: IRegistration) {
  return {
    id: r._id.toString(),
    orgId: r.orgId.toString(),
    workshopId: r.workshopId.toString(),
    userId: r.userId.toString(),
    userName: r.userName,
    userEmail: r.userEmail,
    affiliation: r.affiliation,
    status: r.status,
    checkInCode: r.checkInCode,
    registeredAt: r.registeredAt.toISOString(),
    checkedInAt: r.checkedInAt?.toISOString(),
    checkedInBy: r.checkedInBy,
    waitlistPosition: r.waitlistPosition,
    offerExpiresAt: r.offerExpiresAt?.toISOString(),
    customAnswers: r.customAnswers,
    source: r.source,
    removalReason: r.removalReason,
  };
}

export async function promoteNextWaitlisted(workshopId: Types.ObjectId): Promise<boolean> {
  const workshop = await WorkshopModel.findById(workshopId).lean();
  if (!workshop || !workshop.waitlistEnabled) return false;
  if (['Cancelled', 'Completed', 'Draft', 'Rejected'].includes(workshop.status)) return false;
  if (workshop.startIso <= new Date()) return false;

  const nextInLine = await RegistrationModel.findOne({
    workshopId,
    status: 'Waitlisted',
  }).sort({ registeredAt: 1 });

  if (!nextInLine) return false;

  // Atomically claim a seat before moving Waitlisted -> Offered
  const claimed = await WorkshopModel.findOneAndUpdate(
    {
      _id: workshopId,
      $expr: { $lt: ['$seatsUsed', '$capacity'] },
    },
    { $inc: { seatsUsed: 1 } },
    { new: true }
  );

  if (!claimed) return false;

  const offerWindowMs = (workshop.waitlistOfferHours || 24) * 3600_000;
  const maxOfferEnd = Math.min(Date.now() + offerWindowMs, workshop.startIso.getTime());
  const offerExpiresAt = new Date(maxOfferEnd);

  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: nextInLine._id, status: 'Waitlisted' },
    {
      $set: {
        status: 'Offered',
        offerExpiresAt,
      },
      $unset: { waitlistPosition: 1 },
    },
    { new: true }
  );

  if (!updated) {
    await WorkshopModel.updateOne({ _id: workshopId }, { $inc: { seatsUsed: -1 } });
    return false;
  }

  await enqueueNotification({
    orgId: workshop.orgId,
    userId: updated.userId,
    userEmail: updated.userEmail,
    workshopId: workshop._id,
    type: 'waitlist_offered',
    title: `Seat offered: ${workshop.title}`,
    body: `A seat opened up! Confirm before ${offerExpiresAt.toISOString()} to secure your spot.`,
    idempotencyKey: `offer:${updated._id}:${offerExpiresAt.getTime()}`,
    sendEmailCopy: true,
  });

  await trackAnalyticsEvent('waitlist_offer_sent', {
    userId: updated.userId.toString(),
    properties: { workshop_id: workshop._id.toString() },
  });

  return true;
}

export async function registerForWorkshop(
  user: AuthUserContext,
  workshopId: string,
  payload: { customAnswers?: Record<string, string>; idempotencyKey?: string }
) {
  if (!user.verified) {
    throw Errors.forbidden('Verify your email address before registering', 'EMAIL_NOT_VERIFIED');
  }
  if (!Types.ObjectId.isValid(workshopId)) {
    throw Errors.notFound('Workshop not found');
  }

  const wsObjectId = new Types.ObjectId(workshopId);
  const userObjectId = new Types.ObjectId(user.id);
  const workshop = await WorkshopModel.findById(wsObjectId).lean();
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (workshop.status !== 'Published') {
    throw Errors.conflict(
      workshop.status === 'Registration Closed'
        ? 'Registration is closed for this workshop'
        : `Workshop is ${workshop.status.toLowerCase()}`,
      'REGISTRATION_CLOSED'
    );
  }

  const now = new Date();
  if (workshop.regCloseIso <= now || workshop.startIso <= now) {
    throw Errors.conflict('Registration deadline has passed', 'REGISTRATION_CLOSED');
  }

  if (
    workshop.eligibility === 'Campus Only' &&
    workshop.institutionId &&
    user.institutionId !== workshop.institutionId.toString()
  ) {
    throw Errors.forbidden(
      'This workshop is restricted to students of the hosting institution',
      'ELIGIBILITY_RESTRICTED'
    );
  }

  // Validate required custom questions
  for (const q of workshop.customQuestions ?? []) {
    if (q.required && !payload.customAnswers?.[q.id]?.trim()) {
      throw Errors.validation(`Answer required for: ${q.label}`, [
        { field: q.id, message: 'This question is required' },
      ]);
    }
  }

  // Idempotency check (FR-REG-02)
  const existing = await RegistrationModel.findOne({
    workshopId: wsObjectId,
    userId: userObjectId,
    status: { $in: ACTIVE_REGISTRATION_STATUSES },
  }).lean();
  if (existing) {
    return { registration: formatRegistration(existing), idempotent: true };
  }

  // Atomic seat claim (FR-REG-03 / NFR-REL-01)
  const claimed = await WorkshopModel.findOneAndUpdate(
    {
      _id: wsObjectId,
      status: 'Published',
      $expr: { $lt: ['$seatsUsed', '$capacity'] },
    },
    { $inc: { seatsUsed: 1 } },
    { new: true }
  );

  if (!claimed) {
    await trackAnalyticsEvent('registration_failed', {
      userId: user.id,
      role: user.role,
      properties: { workshop_id: workshopId, reason: 'full' },
    });
    throw Errors.conflict('Workshop is full. You can join the waitlist.', 'WORKSHOP_FULL');
  }

  try {
    const reg = await RegistrationModel.create({
      orgId: workshop.orgId,
      workshopId: wsObjectId,
      userId: userObjectId,
      userName: user.name,
      userEmail: user.email,
      affiliation: user.institutionName || 'Participant',
      status: 'Confirmed',
      checkInCode: generateCheckInCode(),
      registeredAt: new Date(),
      customAnswers: payload.customAnswers,
      source: 'self',
      idempotencyKey: payload.idempotencyKey,
    });

    await enqueueNotification({
      orgId: workshop.orgId,
      userId: user.id,
      userEmail: user.email,
      workshopId: wsObjectId,
      type: 'registration_confirmed',
      title: `Registration confirmed: ${workshop.title}`,
      body: `You are confirmed for ${workshop.title} at ${workshop.venue}. Check-in code: ${reg.checkInCode}`,
      idempotencyKey: `reg_confirm:${reg._id}`,
      sendEmailCopy: true,
    });

    await trackAnalyticsEvent('registration_created', {
      userId: user.id,
      role: user.role,
      properties: { workshop_id: workshopId, status: 'confirmed' },
    });

    return { registration: formatRegistration(reg), idempotent: false };
  } catch (err: unknown) {
    // Rollback atomic seat claim if duplicate registration race occurred
    await WorkshopModel.updateOne({ _id: wsObjectId }, { $inc: { seatsUsed: -1 } });
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
      const raced = await RegistrationModel.findOne({
        workshopId: wsObjectId,
        userId: userObjectId,
        status: { $in: ACTIVE_REGISTRATION_STATUSES },
      }).lean();
      if (raced) {
        return { registration: formatRegistration(raced), idempotent: true };
      }
    }
    throw err;
  }
}

export async function joinWaitlist(user: AuthUserContext, workshopId: string) {
  if (!user.verified) {
    throw Errors.forbidden('Verify your email address before joining waitlist', 'EMAIL_NOT_VERIFIED');
  }
  if (!Types.ObjectId.isValid(workshopId)) {
    throw Errors.notFound('Workshop not found');
  }

  const wsObjectId = new Types.ObjectId(workshopId);
  const userObjectId = new Types.ObjectId(user.id);
  const workshop = await WorkshopModel.findById(wsObjectId).lean();
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (workshop.status !== 'Published' || workshop.regCloseIso <= new Date()) {
    throw Errors.conflict('Registration is closed for this workshop', 'REGISTRATION_CLOSED');
  }
  if (!workshop.waitlistEnabled) {
    throw Errors.conflict('Waitlist is disabled for this workshop', 'WAITLIST_DISABLED');
  }
  if (
    workshop.eligibility === 'Campus Only' &&
    workshop.institutionId &&
    user.institutionId !== workshop.institutionId.toString()
  ) {
    throw Errors.forbidden('Not eligible for this campus-only workshop', 'ELIGIBILITY_RESTRICTED');
  }

  const existing = await RegistrationModel.findOne({
    workshopId: wsObjectId,
    userId: userObjectId,
    status: { $in: ACTIVE_REGISTRATION_STATUSES },
  }).lean();
  if (existing) {
    return { registration: formatRegistration(existing), idempotent: true };
  }

  const currentWaitlistCount = await RegistrationModel.countDocuments({
    workshopId: wsObjectId,
    status: 'Waitlisted',
  });
  if (currentWaitlistCount >= workshop.waitlistLimit) {
    throw Errors.conflict('Waitlist is full', 'WAITLIST_FULL');
  }

  const reg = await RegistrationModel.create({
    orgId: workshop.orgId,
    workshopId: wsObjectId,
    userId: userObjectId,
    userName: user.name,
    userEmail: user.email,
    affiliation: user.institutionName || 'Participant',
    status: 'Waitlisted',
    checkInCode: generateCheckInCode(),
    registeredAt: new Date(),
    waitlistPosition: currentWaitlistCount + 1,
    source: 'self',
  });

  await enqueueNotification({
    orgId: workshop.orgId,
    userId: user.id,
    userEmail: user.email,
    workshopId: wsObjectId,
    type: 'waitlist_joined',
    title: `Waitlisted: ${workshop.title}`,
    body: `You are #${reg.waitlistPosition} on the waitlist for ${workshop.title}.`,
    idempotencyKey: `waitlist_join:${reg._id}`,
    sendEmailCopy: true,
  });

  return { registration: formatRegistration(reg), idempotent: false };
}

export async function cancelRegistration(user: AuthUserContext, registrationId: string) {
  if (!Types.ObjectId.isValid(registrationId)) {
    throw Errors.notFound('Registration not found');
  }
  const reg = await RegistrationModel.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');

  if (reg.userId.toString() !== user.id) {
    throw Errors.forbidden('You can only cancel your own registration');
  }

  const workshop = await WorkshopModel.findById(reg.workshopId).lean();
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (workshop.startIso <= new Date()) {
    throw Errors.conflict('Cancellation cut-off has passed', 'CANCELLATION_CUTOFF_PASSED');
  }

  const prevStatus = reg.status;
  if (!['Confirmed', 'Offered', 'Waitlisted', 'Pending Organizer Approval'].includes(prevStatus)) {
    throw Errors.conflict(`Cannot cancel registration in ${prevStatus} state`);
  }

  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: reg._id, status: prevStatus },
    { $set: { status: 'Cancelled' }, $unset: { waitlistPosition: 1, offerExpiresAt: 1 } },
    { new: true }
  );

  if (!updated) {
    throw Errors.conflict('Registration state changed concurrently');
  }

  if (SEAT_HOLDING_STATUSES.includes(prevStatus)) {
    await WorkshopModel.updateOne(
      { _id: workshop._id, seatsUsed: { $gt: 0 } },
      { $inc: { seatsUsed: -1 } }
    );
    await promoteNextWaitlisted(workshop._id);
  }

  await enqueueNotification({
    orgId: workshop.orgId,
    userId: user.id,
    userEmail: user.email,
    workshopId: workshop._id,
    type: 'registration_cancelled',
    title: `Registration cancelled: ${workshop.title}`,
    body: `Your registration for ${workshop.title} has been cancelled.`,
    idempotencyKey: `reg_cancel:${reg._id}`,
    sendEmailCopy: true,
  });

  await trackAnalyticsEvent('registration_cancelled', {
    userId: user.id,
    role: user.role,
    properties: { workshop_id: workshop._id.toString(), actor: 'participant' },
  });

  return formatRegistration(updated);
}

export async function confirmWaitlistOffer(user: AuthUserContext, registrationId: string) {
  const reg = await RegistrationModel.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');
  if (reg.userId.toString() !== user.id) throw Errors.forbidden();
  if (reg.status !== 'Offered') {
    throw Errors.conflict('No active waitlist offer to confirm');
  }
  if (reg.offerExpiresAt && reg.offerExpiresAt <= new Date()) {
    throw Errors.conflict('Waitlist offer has expired', 'OFFER_EXPIRED');
  }

  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: reg._id, status: 'Offered' },
    { $set: { status: 'Confirmed' }, $unset: { offerExpiresAt: 1 } },
    { new: true }
  );

  await trackAnalyticsEvent('waitlist_offer_accepted', {
    userId: user.id,
    properties: { workshop_id: reg.workshopId.toString() },
  });

  return formatRegistration(updated!);
}

export async function declineWaitlistOffer(user: AuthUserContext, registrationId: string) {
  const reg = await RegistrationModel.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');
  if (reg.userId.toString() !== user.id) throw Errors.forbidden();
  if (reg.status !== 'Offered') {
    throw Errors.conflict('No active waitlist offer to decline');
  }

  const updated = await RegistrationModel.findOneAndUpdate(
    { _id: reg._id, status: 'Offered' },
    { $set: { status: 'Cancelled' }, $unset: { offerExpiresAt: 1 } },
    { new: true }
  );

  await WorkshopModel.updateOne(
    { _id: reg.workshopId, seatsUsed: { $gt: 0 } },
    { $inc: { seatsUsed: -1 } }
  );
  await promoteNextWaitlisted(reg.workshopId);

  return formatRegistration(updated!);
}

export async function getMyRegistrations(userId: string) {
  const regs = await RegistrationModel.find({ userId: new Types.ObjectId(userId) })
    .sort({ registeredAt: -1 })
    .lean();

  const workshopIds = regs.map((r) => r.workshopId);
  const workshops = await WorkshopModel.find({ _id: { $in: workshopIds } }).lean();
  const wsMap = new Map(workshops.map((w) => [w._id.toString(), w]));

  const now = new Date();
  const upcoming: unknown[] = [];
  const past: unknown[] = [];

  for (const r of regs) {
    const ws = wsMap.get(r.workshopId.toString());
    if (!ws) continue;
    const item = {
      ...formatRegistration(r),
      workshopTitle: ws.title,
      workshopStartIso: ws.startIso.toISOString(),
      workshopVenue: ws.venue,
      workshopStatus: ws.status,
    };
    if (ws.endIso > now && !['Cancelled', 'Removed', 'Expired', 'No-show'].includes(r.status)) {
      upcoming.push(item);
    } else {
      past.push(item);
    }
  }

  return { upcoming, past };
}

export async function adjustWorkshopCapacity(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  newCapacity: number
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot adjust workshop capacity');
  }
  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (newCapacity < workshop.seatsUsed) {
    throw Errors.validation(
      `Capacity cannot be lowered below current seats used (${workshop.seatsUsed})`
    );
  }

  const diff = newCapacity - workshop.capacity;
  await repo.findOneAndUpdate(
    { _id: workshop._id },
    { $set: { capacity: newCapacity }, $inc: { version: 1 } }
  );

  let promotedCount = 0;
  if (diff > 0) {
    for (let i = 0; i < diff; i += 1) {
      const ok = await promoteNextWaitlisted(workshop._id);
      if (!ok) break;
      promotedCount += 1;
    }
  }

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'CAPACITY_CHANGED',
    entityType: 'Workshop',
    entityId: workshop._id.toString(),
    detail: `Capacity updated from ${workshop.capacity} to ${newCapacity}`,
    previousValues: { capacity: workshop.capacity },
    newValues: { capacity: newCapacity },
  });

  const updated = await repo.findById(workshop._id);
  return { workshop: updated, promotedCount };
}

export async function listWorkshopRegistrations(
  tenant: TenantContext,
  workshopId: string,
  query: { q?: string; status?: string; page?: number; limit?: number }
) {
  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const wsObjectId = new Types.ObjectId(workshopId);

  const filter: Record<string, unknown> = { workshopId: wsObjectId };
  if (query.status) filter.status = query.status;
  if (query.q && query.q.trim()) {
    const regex = new RegExp(query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ userName: regex }, { userEmail: regex }, { checkInCode: regex }];
  }

  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 50));

  const [items, total] = await Promise.all([
    regRepo.find(filter).sort({ registeredAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    regRepo.countDocuments(filter),
  ]);

  // PRD Section 15: Volunteers see limited fields (no customAnswers or removalReason)
  const registrations = items.map((r) =>
    tenant.teamRole === 'volunteer'
      ? {
          id: r._id.toString(),
          workshopId: r.workshopId.toString(),
          userName: r.userName,
          status: r.status,
          checkInCode: r.checkInCode,
          checkedInAt: r.checkedInAt?.toISOString(),
        }
      : formatRegistration(r)
  );

  return {
    registrations,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function removeRegistrant(
  user: AuthUserContext,
  tenant: TenantContext,
  registrationId: string,
  reason: string
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot remove registrants');
  }
  if (tenant.teamRole === 'committee' && !tenant.canRemoveRegistrants) {
    throw Errors.forbidden('Committee member does not have permission to remove registrants');
  }

  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const reg = await regRepo.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');

  const prevStatus = reg.status;
  const updated = await regRepo.findOneAndUpdate(
    { _id: reg._id },
    { $set: { status: 'Removed', removalReason: reason } }
  );

  if (SEAT_HOLDING_STATUSES.includes(prevStatus)) {
    await WorkshopModel.updateOne(
      { _id: reg.workshopId, seatsUsed: { $gt: 0 } },
      { $inc: { seatsUsed: -1 } }
    );
    await promoteNextWaitlisted(reg.workshopId);
  }

  await enqueueNotification({
    orgId: tenant.orgId,
    userId: reg.userId,
    userEmail: reg.userEmail,
    workshopId: reg.workshopId,
    type: 'registration_removed',
    title: 'Registration removed by organizer',
    body: `Reason: ${reason}`,
    idempotencyKey: `reg_remove:${reg._id}`,
    sendEmailCopy: true,
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'REGISTRANT_REMOVED',
    entityType: 'Registration',
    entityId: reg._id.toString(),
    detail: `Removed ${reg.userEmail} from ${prevStatus}`,
    reason,
  });

  return formatRegistration(updated!);
}

export async function addRegistrantManually(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  payload: { name: string; email: string }
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot add registrants');
  }
  const wsRepo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await wsRepo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  const claimed = await wsRepo.findOneAndUpdate(
    { _id: workshop._id, $expr: { $lt: ['$seatsUsed', '$capacity'] } },
    { $inc: { seatsUsed: 1 } }
  );
  if (!claimed) {
    throw Errors.conflict('Workshop is at full capacity', 'WORKSHOP_FULL');
  }

  let targetUser = await UserModel.findOne({ email: payload.email }).lean();
  if (!targetUser) {
    targetUser = await UserModel.create({
      name: payload.name,
      initials: payload.name.slice(0, 2).toUpperCase(),
      email: payload.email,
      passwordHash: 'INVITED_PENDING_RESET',
      verified: false,
      role: 'participant',
    });
  }

  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const reg = await regRepo.create({
    workshopId: workshop._id,
    userId: targetUser._id,
    userName: payload.name,
    userEmail: payload.email,
    affiliation: targetUser.institutionName || 'Added by organizer',
    status: 'Confirmed',
    checkInCode: generateCheckInCode(),
    registeredAt: new Date(),
    source: 'added by organizer',
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'REGISTRANT_ADDED_MANUALLY',
    entityType: 'Registration',
    entityId: reg._id.toString(),
    detail: `Manually added ${payload.email}`,
  });

  return formatRegistration(reg);
}

export async function exportWorkshopRegistrationsCsv(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string
): Promise<string> {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot export registration data');
  }
  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const regs = await regRepo.find({ workshopId: new Types.ObjectId(workshopId) })
    .sort({ registeredAt: 1 })
    .lean();

  const header = ['Name', 'Email', 'Affiliation', 'Status', 'CheckInCode', 'RegisteredAt', 'CheckedInAt'];
  const rows = regs.map((r) => [
    escapeCsvCell(r.userName),
    escapeCsvCell(r.userEmail),
    escapeCsvCell(r.affiliation),
    escapeCsvCell(r.status),
    escapeCsvCell(r.checkInCode),
    escapeCsvCell(r.registeredAt.toISOString()),
    escapeCsvCell(r.checkedInAt?.toISOString() ?? ''),
  ]);

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'REGISTRATIONS_EXPORTED',
    entityType: 'Workshop',
    entityId: workshopId,
    detail: `Exported ${regs.length} rows`,
  });

  await trackAnalyticsEvent('registrations_exported', {
    userId: user.id,
    role: tenant.teamRole,
    properties: { workshop_id: workshopId, row_count: regs.length },
  });

  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export async function sendWorkshopBroadcast(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  payload: { audience: string; message: string }
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot send broadcasts');
  }
  const dayAgo = new Date(Date.now() - 24 * 3600_000);
  const recentBroadcasts = await BroadcastMessageModel.countDocuments({
    orgId: new Types.ObjectId(tenant.orgId),
    workshopId: new Types.ObjectId(workshopId),
    sentAt: { $gte: dayAgo },
  });
  if (recentBroadcasts >= 5) {
    throw Errors.tooManyRequests('Broadcast limit reached (5 per workshop per day)');
  }

  const broadcastRepo = new ScopedRepository(BroadcastMessageModel, tenant.orgId);
  const doc = await broadcastRepo.create({
    workshopId: new Types.ObjectId(workshopId),
    audience: payload.audience,
    message: payload.message,
    senderId: new Types.ObjectId(user.id),
    senderName: user.name,
    sentAt: new Date(),
  });

  const targetStatuses =
    payload.audience === 'all' ? ['Confirmed', 'Offered', 'Waitlisted'] : [payload.audience];
  const regs = await RegistrationModel.find({
    orgId: new Types.ObjectId(tenant.orgId),
    workshopId: new Types.ObjectId(workshopId),
    status: { $in: targetStatuses },
  }).lean();

  for (const reg of regs) {
    await enqueueNotification({
      orgId: tenant.orgId,
      userId: reg.userId,
      userEmail: reg.userEmail,
      workshopId,
      type: 'organizer_broadcast',
      title: 'Message from workshop organizer',
      body: payload.message,
      idempotencyKey: `broadcast:${doc._id}:${reg._id}`,
      sendEmailCopy: true,
    });
  }

  return { id: doc._id.toString(), recipientsCount: regs.length };
}
