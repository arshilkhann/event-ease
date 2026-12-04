import { FilterQuery, Types } from 'mongoose';
import { AuthUserContext, TenantContext } from '../middlewares/auth.js';
import { InstitutionModel, OrganizationModel } from '../models/platform.models.js';
import { IWorkshop, RegistrationModel, WorkshopModel } from '../models/tenant.models.js';
import { ScopedRepository } from '../repositories/scoped.repository.js';
import { Errors } from '../utils/errors.js';
import { recordAudit, trackAnalyticsEvent } from './audit.service.js';
import { assertCanPublishWorkshop } from './entitlement.service.js';
import { enqueueNotification } from './notification.service.js';

function formatWorkshop(w: IWorkshop) {
  const seatsRemaining = Math.max(0, w.capacity - w.seatsUsed);
  return {
    id: w._id.toString(),
    orgId: w.orgId.toString(),
    orgName: w.orgName,
    orgInitials: w.orgInitials,
    hostName: w.hostName,
    institutionId: w.institutionId?.toString(),
    institutionName: w.institutionName,
    title: w.title,
    description: w.description,
    category: w.category,
    eligibility: w.eligibility,
    mode: w.mode,
    meetingLink: w.meetingLink,
    startIso: w.startIso.toISOString(),
    endIso: w.endIso.toISOString(),
    regCloseIso: w.regCloseIso.toISOString(),
    venue: w.venue,
    venueDetail: w.venueDetail,
    capacity: w.capacity,
    seatsUsed: w.seatsUsed,
    seatsRemaining,
    waitlistEnabled: w.waitlistEnabled,
    waitlistOfferHours: w.waitlistOfferHours,
    waitlistLimit: w.waitlistLimit,
    status: w.status,
    cancelReason: w.cancelReason,
    approvalNote: w.approvalNote,
    version: w.version,
    whatWeProvide: w.whatWeProvide,
    whatToBring: w.whatToBring,
    agenda: w.agenda,
    customQuestions: w.customQuestions,
    flaggedReason: w.flaggedReason,
  };
}

function assertWorkshopAccess(tenant: TenantContext, workshopId: string): void {
  if (tenant.teamRole === 'organizer') return;
  if (
    tenant.assignedWorkshopIds.length > 0 &&
    !tenant.assignedWorkshopIds.includes(workshopId)
  ) {
    throw Errors.forbidden('You are not assigned to this workshop');
  }
}

export async function listPublicWorkshops(query: {
  q?: string;
  category?: string;
  mode?: string;
  availability?: string;
  dateRange?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const now = new Date();

  const filter: FilterQuery<IWorkshop> = {
    status: { $in: ['Published', 'Registration Closed'] },
    endIso: { $gt: now },
  };

  if (query.category) {
    filter.category = query.category;
  }
  if (query.mode) {
    filter.mode = query.mode;
  }
  if (query.availability === 'open') {
    filter.$expr = { $lt: ['$seatsUsed', '$capacity'] };
    filter.status = 'Published';
  }
  if (query.dateRange === '7d') {
    filter.startIso = { $gte: now, $lte: new Date(now.getTime() + 7 * 86400_000) };
  } else if (query.dateRange === '30d') {
    filter.startIso = { $gte: now, $lte: new Date(now.getTime() + 30 * 86400_000) };
  }
  if (query.q && query.q.trim().length > 0) {
    const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { description: regex }, { orgName: regex }];
  }

  const [items, total] = await Promise.all([
    WorkshopModel.find(filter)
      .sort({ startIso: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    WorkshopModel.countDocuments(filter),
  ]);

  return {
    workshops: items.map(formatWorkshop),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getPublicWorkshopDetail(workshopId: string, userId?: string) {
  if (!Types.ObjectId.isValid(workshopId)) {
    throw Errors.notFound('Workshop not found');
  }
  const workshop = await WorkshopModel.findById(workshopId).lean();
  if (!workshop) {
    throw Errors.notFound('Workshop not found');
  }

  // FR-DISC-05: Draft or Pending Approval workshops are not visible to non-team public visitors
  const publicVisibleStatuses = ['Published', 'Registration Closed', 'Completed', 'Cancelled'];
  if (!publicVisibleStatuses.includes(workshop.status)) {
    throw Errors.notFound('Workshop not found');
  }

  let myRegistration = null;
  if (userId) {
    const reg = await RegistrationModel.findOne({
      workshopId: workshop._id,
      userId: new Types.ObjectId(userId),
      status: { $ne: 'Cancelled' },
    }).lean();
    if (reg) {
      myRegistration = { ...reg, id: reg._id.toString() };
    }
  }

  return {
    workshop: formatWorkshop(workshop),
    myRegistration,
  };
}

export async function listOrganizerWorkshops(tenant: TenantContext) {
  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const filter: FilterQuery<IWorkshop> =
    tenant.teamRole !== 'organizer' && tenant.assignedWorkshopIds.length > 0
      ? { _id: { $in: tenant.assignedWorkshopIds.map((id) => new Types.ObjectId(id)) } }
      : {};

  const workshops = await repo.find(filter).sort({ startIso: 1 }).lean();
  const formatted = workshops.map(formatWorkshop);

  const counts = {
    Draft: 0,
    'Pending Approval': 0,
    Published: 0,
    Completed: 0,
    Cancelled: 0,
  };
  for (const w of formatted) {
    if (w.status in counts) {
      counts[w.status as keyof typeof counts] += 1;
    }
  }

  return { workshops: formatted, counts };
}

export async function getOrganizerWorkshopDetail(tenant: TenantContext, workshopId: string) {
  assertWorkshopAccess(tenant, workshopId);
  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');
  return formatWorkshop(workshop);
}

export async function createWorkshopDraft(
  user: AuthUserContext,
  tenant: TenantContext,
  payload: Record<string, unknown>
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot create workshops');
  }
  const org = await OrganizationModel.findById(tenant.orgId).lean();
  if (!org) throw Errors.notFound('Organization not found');

  let institutionName = '';
  if (org.institutionId) {
    const inst = await InstitutionModel.findById(org.institutionId).lean();
    institutionName = inst?.name ?? '';
  }

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const startIso = new Date(payload.startIso as string);
  const regCloseIso = payload.regCloseIso ? new Date(payload.regCloseIso as string) : startIso;

  const created = await repo.create({
    orgName: org.name,
    orgInitials: org.name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join(''),
    hostName: user.name,
    institutionId: org.institutionId,
    institutionName,
    title: payload.title as string,
    description: (payload.description as string) ?? '',
    category: payload.category as IWorkshop['category'],
    eligibility: (payload.eligibility as IWorkshop['eligibility']) ?? 'Open to All',
    mode: (payload.mode as IWorkshop['mode']) ?? 'In-person',
    meetingLink: payload.meetingLink as string | undefined,
    startIso,
    endIso: new Date(payload.endIso as string),
    regCloseIso,
    venue: payload.venue as string,
    venueDetail: (payload.venueDetail as string) ?? '',
    capacity: payload.capacity as number,
    seatsUsed: 0,
    waitlistEnabled: (payload.waitlistEnabled as boolean) ?? true,
    waitlistOfferHours: (payload.waitlistOfferHours as number) ?? 24,
    waitlistLimit: (payload.waitlistLimit as number) ?? 50,
    status: 'Draft',
    version: 1,
    whatWeProvide: payload.whatWeProvide as string | undefined,
    whatToBring: payload.whatToBring as string | undefined,
    agenda: (payload.agenda as IWorkshop['agenda']) ?? [],
    customQuestions: (payload.customQuestions as IWorkshop['customQuestions']) ?? [],
  });

  await trackAnalyticsEvent('workshop_create_started', {
    userId: user.id,
    role: user.role,
    properties: { workshop_id: created._id.toString(), source: 'new' },
  });

  return formatWorkshop(created);
}

export async function updateWorkshop(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  payload: Record<string, unknown>
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot edit workshops');
  }
  assertWorkshopAccess(tenant, workshopId);

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const existing = await repo.findById(workshopId);
  if (!existing) throw Errors.notFound('Workshop not found');

  if (existing.status === 'Cancelled' || existing.status === 'Completed') {
    throw Errors.conflict('Cancelled or completed workshops cannot be edited');
  }

  const clientVersion = payload.version as number;
  if (existing.version !== clientVersion) {
    throw Errors.conflict(
      'Workshop was modified by another team member. Refresh and reapply your changes.',
      'STALE_VERSION'
    );
  }

  if (typeof payload.capacity === 'number' && payload.capacity < existing.seatsUsed) {
    throw Errors.validation(
      `Capacity cannot be lowered below current seats used (${existing.seatsUsed})`
    );
  }

  const nextStart = payload.startIso ? new Date(payload.startIso as string) : existing.startIso;
  const nextEnd = payload.endIso ? new Date(payload.endIso as string) : existing.endIso;
  if (nextEnd <= nextStart) {
    throw Errors.validation('End time must be later than start time');
  }

  const scheduleOrVenueChanged =
    (payload.startIso && new Date(payload.startIso as string).getTime() !== existing.startIso.getTime()) ||
    (payload.endIso && new Date(payload.endIso as string).getTime() !== existing.endIso.getTime()) ||
    (payload.venue && payload.venue !== existing.venue);

  const { version: _v, ...fields } = payload;
  const updateSet: Record<string, unknown> = { ...fields };
  if (fields.startIso) updateSet.startIso = new Date(fields.startIso as string);
  if (fields.endIso) updateSet.endIso = new Date(fields.endIso as string);
  if (fields.regCloseIso) updateSet.regCloseIso = new Date(fields.regCloseIso as string);

  const updated = await repo.findOneAndUpdate(
    { _id: existing._id, version: clientVersion },
    { $set: updateSet, $inc: { version: 1 } }
  );

  if (!updated) {
    throw Errors.conflict('Concurrent edit detected. Refresh and retry.', 'STALE_VERSION');
  }

  if (existing.status === 'Published' && scheduleOrVenueChanged) {
    const activeRegs = await RegistrationModel.find({
      orgId: new Types.ObjectId(tenant.orgId),
      workshopId: existing._id,
      status: { $in: ['Confirmed', 'Offered', 'Waitlisted'] },
    }).lean();

    for (const reg of activeRegs) {
      await enqueueNotification({
        orgId: tenant.orgId,
        userId: reg.userId,
        userEmail: reg.userEmail,
        workshopId: existing._id,
        type: 'workshop_updated',
        title: `Workshop updated: ${updated.title}`,
        body: `Schedule or venue changed. New venue: ${updated.venue}, Start: ${updated.startIso.toISOString()}`,
        idempotencyKey: `ws_update:${existing._id}:${updated.version}:${reg._id}`,
        sendEmailCopy: true,
      });
    }
  }

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'WORKSHOP_UPDATED',
    entityType: 'Workshop',
    entityId: existing._id.toString(),
    detail: `Updated workshop "${updated.title}"`,
    newValues: updateSet,
  });

  return formatWorkshop(updated);
}

export async function publishWorkshop(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot publish workshops');
  }
  if (!user.verified) {
    throw Errors.forbidden('Verify your email before publishing workshops', 'EMAIL_NOT_VERIFIED');
  }
  assertWorkshopAccess(tenant, workshopId);

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (!['Draft', 'Rejected', 'Approved'].includes(workshop.status)) {
    throw Errors.conflict(`Cannot publish workshop from status ${workshop.status}`);
  }

  await assertCanPublishWorkshop(tenant.orgId, workshop.capacity);

  let nextStatus: IWorkshop['status'] = 'Published';
  if (workshop.status === 'Draft' && workshop.institutionId) {
    const inst = await InstitutionModel.findById(workshop.institutionId).lean();
    if (inst?.facultyApprovalRequired) {
      nextStatus = 'Pending Approval';
    }
  }

  const updated = await repo.findOneAndUpdate(
    { _id: workshop._id },
    {
      $set: {
        status: nextStatus,
        publishedAt: nextStatus === 'Published' ? new Date() : workshop.publishedAt,
      },
      $inc: { version: 1 },
    }
  );

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'WORKSHOP_PUBLISHED',
    entityType: 'Workshop',
    entityId: workshop._id.toString(),
    detail: `Workshop moved to ${nextStatus}`,
  });

  if (nextStatus === 'Published') {
    await trackAnalyticsEvent('workshop_published', {
      userId: user.id,
      role: user.role,
      properties: {
        workshop_id: workshop._id.toString(),
        capacity: workshop.capacity,
        approval_required: false,
      },
    });
  }

  return formatWorkshop(updated!);
}

export async function cancelWorkshop(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  reason: string
) {
  // PRD Section 15: Committee Member cannot cancel workshop
  if (tenant.teamRole !== 'organizer') {
    throw Errors.forbidden('Only the organization owner can cancel a workshop');
  }

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');
  if (workshop.status === 'Cancelled') {
    throw Errors.conflict('Workshop is already cancelled');
  }

  const updated = await repo.findOneAndUpdate(
    { _id: workshop._id },
    {
      $set: { status: 'Cancelled', cancelReason: reason, seatsUsed: 0 },
      $inc: { version: 1 },
    }
  );

  const affected = await RegistrationModel.find({
    orgId: new Types.ObjectId(tenant.orgId),
    workshopId: workshop._id,
    status: { $in: ['Confirmed', 'Offered', 'Waitlisted', 'Pending Organizer Approval'] },
  }).lean();

  await RegistrationModel.updateMany(
    {
      orgId: new Types.ObjectId(tenant.orgId),
      workshopId: workshop._id,
      status: { $in: ['Confirmed', 'Offered', 'Waitlisted', 'Pending Organizer Approval'] },
    },
    { $set: { status: 'Cancelled' } }
  );

  for (const reg of affected) {
    await enqueueNotification({
      orgId: tenant.orgId,
      userId: reg.userId,
      userEmail: reg.userEmail,
      workshopId: workshop._id,
      type: 'workshop_cancelled',
      title: `Workshop cancelled: ${workshop.title}`,
      body: `Reason: ${reason}`,
      idempotencyKey: `ws_cancel:${workshop._id}:${reg._id}`,
      sendEmailCopy: true,
    });
  }

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'WORKSHOP_CANCELLED',
    entityType: 'Workshop',
    entityId: workshop._id.toString(),
    detail: `Cancelled workshop (${affected.length} registrations affected)`,
    reason,
  });

  await trackAnalyticsEvent('workshop_cancelled', {
    userId: user.id,
    role: user.role,
    properties: {
      workshop_id: workshop._id.toString(),
      registrations_affected: affected.length,
    },
  });

  return formatWorkshop(updated!);
}

export async function toggleWorkshopRegistration(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot change registration state');
  }
  assertWorkshopAccess(tenant, workshopId);

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (workshop.status === 'Published') {
    const updated = await repo.findOneAndUpdate(
      { _id: workshop._id },
      { $set: { status: 'Registration Closed' }, $inc: { version: 1 } }
    );
    return formatWorkshop(updated!);
  }

  if (workshop.status === 'Registration Closed') {
    if (workshop.startIso <= new Date()) {
      throw Errors.conflict('Cannot reopen registration after workshop start time');
    }
    const updated = await repo.findOneAndUpdate(
      { _id: workshop._id },
      { $set: { status: 'Published' }, $inc: { version: 1 } }
    );
    return formatWorkshop(updated!);
  }

  throw Errors.conflict(`Cannot toggle registration from status ${workshop.status}`);
}

export async function duplicateWorkshop(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot duplicate workshops');
  }
  assertWorkshopAccess(tenant, workshopId);

  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const source = await repo.findById(workshopId);
  if (!source) throw Errors.notFound('Workshop not found');

  const now = Date.now();
  const defaultStart = new Date(now + 7 * 86400_000);
  const defaultEnd = new Date(defaultStart.getTime() + 2 * 3600_000);

  const copy = await repo.create({
    orgName: source.orgName,
    orgInitials: source.orgInitials,
    hostName: user.name,
    institutionId: source.institutionId,
    institutionName: source.institutionName,
    title: `${source.title} (Copy)`.slice(0, 120),
    description: source.description,
    category: source.category,
    eligibility: source.eligibility,
    mode: source.mode,
    meetingLink: source.meetingLink,
    startIso: defaultStart,
    endIso: defaultEnd,
    regCloseIso: defaultStart,
    venue: source.venue,
    venueDetail: source.venueDetail,
    capacity: source.capacity,
    seatsUsed: 0,
    waitlistEnabled: source.waitlistEnabled,
    waitlistOfferHours: source.waitlistOfferHours,
    waitlistLimit: source.waitlistLimit,
    status: 'Draft',
    version: 1,
    whatWeProvide: source.whatWeProvide,
    whatToBring: source.whatToBring,
    agenda: source.agenda,
    customQuestions: source.customQuestions,
  });

  return formatWorkshop(copy);
}

export async function getWorkshopSummary(tenant: TenantContext, workshopId: string) {
  assertWorkshopAccess(tenant, workshopId);
  const repo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await repo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  const regs = await RegistrationModel.find({
    orgId: new Types.ObjectId(tenant.orgId),
    workshopId: workshop._id,
  }).lean();

  const counts = {
    Confirmed: 0,
    Offered: 0,
    Waitlisted: 0,
    Attended: 0,
    'No-show': 0,
    Cancelled: 0,
    Removed: 0,
    Expired: 0,
  };
  for (const r of regs) {
    if (r.status in counts) {
      counts[r.status as keyof typeof counts] += 1;
    }
  }
  const confirmedTotal = counts.Confirmed + counts.Attended + counts['No-show'];
  const attendanceRate = confirmedTotal > 0 ? Math.round((counts.Attended / confirmedTotal) * 100) : 0;

  return {
    workshopId: workshop._id.toString(),
    title: workshop.title,
    capacity: workshop.capacity,
    seatsUsed: workshop.seatsUsed,
    counts,
    attendanceRate,
  };
}
