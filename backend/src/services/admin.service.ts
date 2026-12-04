import { Types } from 'mongoose';
import { AuthUserContext } from '../middlewares/auth.js';
import {
  AuditLogModel,
  InstitutionModel,
  OrganizationModel,
  PlanConfigModel,
  SessionModel,
  SupportTicketModel,
  UserModel,
} from '../models/platform.models.js';
import { RegistrationModel, WorkshopModel } from '../models/tenant.models.js';
import { Errors } from '../utils/errors.js';
import { recordAudit, trackAnalyticsEvent } from './audit.service.js';
import { getPlanConfig } from './entitlement.service.js';
import { enqueueNotification } from './notification.service.js';

export async function getFacultyWorkshops(user: AuthUserContext) {
  if (!user.institutionId) {
    return { queue: [], institutionWorkshops: [] };
  }
  const instId = new Types.ObjectId(user.institutionId);
  const workshops = await WorkshopModel.find({ institutionId: instId })
    .sort({ startIso: 1 })
    .lean();

  const queue = workshops.filter((w) => w.status === 'Pending Approval');
  return {
    queue: queue.map((w) => ({ ...w, id: w._id.toString() })),
    institutionWorkshops: workshops.map((w) => ({ ...w, id: w._id.toString() })),
  };
}

export async function decideFacultyApproval(
  user: AuthUserContext,
  workshopId: string,
  decision: 'approve' | 'reject',
  note: string
) {
  const workshop = await WorkshopModel.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  if (
    user.institutionId &&
    workshop.institutionId &&
    workshop.institutionId.toString() !== user.institutionId
  ) {
    throw Errors.forbidden('You can only review workshops in your own institution');
  }

  if (workshop.status !== 'Pending Approval') {
    throw Errors.conflict('Workshop is not pending approval');
  }

  const nextStatus = decision === 'approve' ? 'Published' : 'Draft';
  workshop.status = nextStatus;
  workshop.approvalNote = note;
  if (decision === 'approve') {
    workshop.publishedAt = new Date();
  }
  workshop.version += 1;
  await workshop.save();

  const org = await OrganizationModel.findById(workshop.orgId).lean();
  if (org) {
    await enqueueNotification({
      orgId: workshop.orgId,
      userId: org.ownerUserId,
      userEmail: org.contactEmail,
      workshopId: workshop._id,
      type: `faculty_${decision}`,
      title: `Workshop ${decision === 'approve' ? 'approved' : 'returned to draft'}: ${workshop.title}`,
      body: note || (decision === 'approve' ? 'Your workshop is now live.' : 'Please review and resubmit.'),
      idempotencyKey: `approval:${workshop._id}:${workshop.version}`,
      sendEmailCopy: true,
    });
  }

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: 'faculty',
    action: decision === 'approve' ? 'FACULTY_APPROVED' : 'FACULTY_REJECTED',
    entityType: 'Workshop',
    entityId: workshop._id.toString(),
    detail: `Faculty ${decision}ed "${workshop.title}"`,
    reason: decision === 'reject' ? note : undefined,
  });

  await trackAnalyticsEvent('approval_decided', {
    userId: user.id,
    role: 'faculty',
    properties: { workshop_id: workshop._id.toString(), decision },
  });

  return { id: workshop._id.toString(), status: workshop.status, approvalNote: workshop.approvalNote };
}

export async function getAdminOverview() {
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [
    totalUsers,
    totalWorkshops,
    publishedWorkshops,
    weeklyCheckins,
    institutions,
    flaggedWorkshops,
    planConfig,
  ] = await Promise.all([
    UserModel.countDocuments({ status: { $ne: 'Deleted' } }),
    WorkshopModel.countDocuments({}),
    WorkshopModel.countDocuments({ status: 'Published' }),
    RegistrationModel.countDocuments({ status: 'Attended', checkedInAt: { $gte: weekAgo } }),
    InstitutionModel.find({}).sort({ createdAt: -1 }).lean(),
    WorkshopModel.find({ flaggedReason: { $exists: true, $ne: '' } }).lean(),
    getPlanConfig(),
  ]);

  return {
    kpis: {
      weeklyConfirmedAttendances: weeklyCheckins,
      totalUsers,
      totalWorkshops,
      publishedWorkshops,
    },
    institutions: institutions.map((i) => ({ ...i, id: i._id.toString() })),
    flaggedWorkshops: flaggedWorkshops.map((w) => ({ ...w, id: w._id.toString() })),
    planConfig,
  };
}

export async function createInstitution(
  user: AuthUserContext,
  payload: {
    name: string;
    city: string;
    facultyApprovalRequired: boolean;
    facultyApproverName: string;
  }
) {
  const inst = await InstitutionModel.create({
    name: payload.name,
    city: payload.city,
    facultyApprovalRequired: payload.facultyApprovalRequired,
    facultyApproverName: payload.facultyApproverName,
    status: 'Active',
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: 'admin',
    action: 'INSTITUTION_CREATED',
    entityType: 'Institution',
    entityId: inst._id.toString(),
    detail: `Onboarded institution ${inst.name} (${inst.city})`,
  });

  return { ...inst.toObject(), id: inst._id.toString() };
}

export async function updateUserStatusByAdmin(
  admin: AuthUserContext,
  targetUserId: string,
  status: 'Active' | 'Suspended',
  reason: string
) {
  const target = await UserModel.findByIdAndUpdate(
    targetUserId,
    { $set: { status } },
    { new: true }
  ).lean();
  if (!target) throw Errors.notFound('User not found');

  if (status === 'Suspended') {
    await SessionModel.updateMany(
      { userId: target._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    await OrganizationModel.updateMany(
      { ownerUserId: target._id },
      { $set: { status: 'Suspended' } }
    );
  } else {
    await OrganizationModel.updateMany(
      { ownerUserId: target._id },
      { $set: { status: 'Active' } }
    );
  }

  await recordAudit({
    actorId: admin.id,
    actorName: admin.name,
    actorRole: 'admin',
    action: status === 'Suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    entityType: 'User',
    entityId: target._id.toString(),
    detail: `Changed user status to ${status}`,
    reason,
  });

  return { id: target._id.toString(), status: target.status };
}

export async function resetUserSessionsByAdmin(admin: AuthUserContext, targetUserId: string) {
  await SessionModel.updateMany(
    { userId: new Types.ObjectId(targetUserId), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  await recordAudit({
    actorId: admin.id,
    actorName: admin.name,
    actorRole: 'admin',
    action: 'USER_SESSIONS_RESET',
    entityType: 'User',
    entityId: targetUserId,
    detail: 'Admin invalidated all active sessions',
  });
}

export async function adminUnpublishWorkshop(
  admin: AuthUserContext,
  workshopId: string,
  reason: string
) {
  const workshop = await WorkshopModel.findByIdAndUpdate(
    workshopId,
    { $set: { status: 'Cancelled', cancelReason: reason } },
    { new: true }
  );
  if (!workshop) throw Errors.notFound('Workshop not found');

  await recordAudit({
    actorId: admin.id,
    actorName: admin.name,
    actorRole: 'admin',
    action: 'ADMIN_UNPUBLISH_WORKSHOP',
    entityType: 'Workshop',
    entityId: workshop._id.toString(),
    detail: `Admin removed workshop "${workshop.title}"`,
    reason,
  });

  return { id: workshop._id.toString(), status: workshop.status };
}

export async function updatePlanConfigByAdmin(
  admin: AuthUserContext,
  updates: Record<string, number>
) {
  const prev = await getPlanConfig();
  const next = await PlanConfigModel.findOneAndUpdate(
    { key: 'default' },
    { $set: updates },
    { new: true, upsert: true }
  ).lean();

  await recordAudit({
    actorId: admin.id,
    actorName: admin.name,
    actorRole: 'admin',
    action: 'PLAN_CONFIG_UPDATED',
    entityType: 'PlanConfig',
    entityId: 'default',
    detail: 'Updated global plan limits',
    previousValues: { ...prev },
    newValues: updates,
  });

  return next;
}

export async function createSupportTicket(
  user: AuthUserContext,
  payload: { workshopId?: string; description: string }
) {
  let workshopTitle: string | undefined;
  if (payload.workshopId && Types.ObjectId.isValid(payload.workshopId)) {
    const ws = await WorkshopModel.findById(payload.workshopId).lean();
    workshopTitle = ws?.title;
  }

  const ref = `SUP-${Date.now().toString(36).toUpperCase()}`;
  const ticket = await SupportTicketModel.create({
    ref,
    userId: new Types.ObjectId(user.id),
    workshopId: payload.workshopId ? new Types.ObjectId(payload.workshopId) : undefined,
    workshopTitle,
    description: payload.description,
    status: 'Open',
  });

  return { ...ticket.toObject(), id: ticket._id.toString() };
}

export async function queryAuditLogs(query: {
  actorId?: string;
  action?: string;
  entityType?: string;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.actorId) filter.actorId = query.actorId;
  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;

  const logs = await AuditLogModel.find(filter)
    .sort({ timestampUtc: -1 })
    .limit(Math.min(200, query.limit ?? 50))
    .lean();

  return logs.map((l) => ({ ...l, id: l._id.toString() }));
}
