import { Types } from 'mongoose';
import { AuthUserContext, TenantContext } from '../middlewares/auth.js';
import {
  CheckInRecordModel,
  RegistrationModel,
  WorkshopModel,
} from '../models/tenant.models.js';
import { ScopedRepository } from '../repositories/scoped.repository.js';
import { Errors } from '../utils/errors.js';
import { recordAudit, trackAnalyticsEvent } from './audit.service.js';

export async function scanCheckIn(
  user: AuthUserContext,
  tenant: TenantContext,
  workshopId: string,
  payload: { code: string; method: 'code' | 'qr' | 'search' }
) {
  if (
    tenant.teamRole !== 'organizer' &&
    tenant.assignedWorkshopIds.length > 0 &&
    !tenant.assignedWorkshopIds.includes(workshopId)
  ) {
    throw Errors.forbidden('You are not assigned to check in for this workshop');
  }

  const wsRepo = new ScopedRepository(WorkshopModel, tenant.orgId);
  const workshop = await wsRepo.findById(workshopId);
  if (!workshop) throw Errors.notFound('Workshop not found');

  // FR-CHK-03: check-in opens 60 minutes before start
  const openTime = new Date(workshop.startIso.getTime() - 60 * 60 * 1000);
  if (new Date() < openTime) {
    return {
      status: 'not_open',
      title: 'Check-in not open yet',
      desc: `Check-in opens 60 minutes before start (${openTime.toISOString()}).`,
    };
  }

  const normalized = payload.code.trim();
  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);

  // First check within this workshop
  let reg = await regRepo.findOne({
    workshopId: workshop._id,
    $or: [
      { checkInCode: normalized.toUpperCase() },
      { userEmail: normalized.toLowerCase() },
    ],
  });

  if (!reg) {
    // Check if code belongs to a different workshop in the same org
    const otherReg = await regRepo.findOne({
      checkInCode: normalized.toUpperCase(),
    });
    if (otherReg) {
      const otherWs = await wsRepo.findById(otherReg.workshopId);
      await trackAnalyticsEvent('checkin_failed', {
        userId: user.id,
        properties: { workshop_id: workshopId, reason: 'wrong_workshop' },
      });
      return {
        status: 'wrong_workshop',
        title: 'Registered for a different workshop',
        desc: otherWs ? `This code belongs to "${otherWs.title}".` : 'Code belongs to another workshop.',
      };
    }

    await trackAnalyticsEvent('checkin_failed', {
      userId: user.id,
      properties: { workshop_id: workshopId, reason: 'not_found' },
    });
    return {
      status: 'invalid',
      title: 'Not registered',
      desc: 'No matching registration found for this workshop.',
    };
  }

  if (reg.status === 'Attended') {
    return {
      status: 'already',
      title: 'Already checked in',
      desc: `${reg.userName} checked in at ${reg.checkedInAt?.toISOString() ?? 'earlier'} by ${reg.checkedInBy ?? 'staff'}.`,
      registration: { id: reg._id.toString(), userName: reg.userName, status: reg.status },
    };
  }

  if (['Waitlisted', 'Offered', 'Cancelled', 'Removed', 'Expired', 'Rejected'].includes(reg.status)) {
    await trackAnalyticsEvent('checkin_failed', {
      userId: user.id,
      properties: { workshop_id: workshopId, reason: reg.status },
    });
    return {
      status: 'invalid',
      title: `Status: ${reg.status}`,
      desc: `${reg.userName} is currently ${reg.status} and cannot be checked in automatically.`,
      registration: { id: reg._id.toString(), userName: reg.userName, status: reg.status },
    };
  }

  const now = new Date();
  const updated = await regRepo.findOneAndUpdate(
    { _id: reg._id, status: 'Confirmed' },
    {
      $set: {
        status: 'Attended',
        checkedInAt: now,
        checkedInBy: user.name,
      },
    }
  );

  if (!updated) {
    return {
      status: 'already',
      title: 'Already checked in',
      desc: `${reg.userName} was just checked in.`,
    };
  }

  const checkInRepo = new ScopedRepository(CheckInRecordModel, tenant.orgId);
  await checkInRepo.create({
    workshopId: workshop._id,
    registrationId: reg._id,
    userId: reg.userId,
    method: payload.method,
    checkedInBy: user.name,
    checkedInAt: now,
  });

  await trackAnalyticsEvent('checkin_completed', {
    userId: user.id,
    role: tenant.teamRole,
    properties: { workshop_id: workshopId, method: payload.method },
  });

  return {
    status: 'success',
    title: 'Checked in',
    desc: `${reg.userName} marked Attended.`,
    registration: {
      id: updated._id.toString(),
      userName: updated.userName,
      status: updated.status,
      checkedInAt: updated.checkedInAt?.toISOString(),
    },
  };
}

export async function markAttendanceManually(
  user: AuthUserContext,
  tenant: TenantContext,
  registrationId: string
) {
  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const reg = await regRepo.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');

  const prevStatus = reg.status;
  if (prevStatus === 'Attended') return reg;

  const now = new Date();
  const updated = await regRepo.findOneAndUpdate(
    { _id: reg._id },
    { $set: { status: 'Attended', checkedInAt: now, checkedInBy: user.name } }
  );

  const checkInRepo = new ScopedRepository(CheckInRecordModel, tenant.orgId);
  await checkInRepo.create({
    workshopId: reg.workshopId,
    registrationId: reg._id,
    userId: reg.userId,
    method: 'manual',
    checkedInBy: user.name,
    checkedInAt: now,
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'ATTENDANCE_MANUAL_MARK',
    entityType: 'Registration',
    entityId: reg._id.toString(),
    detail: `Manually marked Attended (was ${prevStatus})`,
    previousValues: { status: prevStatus },
    newValues: { status: 'Attended' },
  });

  return updated;
}

export async function unmarkAttendance(
  user: AuthUserContext,
  tenant: TenantContext,
  registrationId: string
) {
  if (tenant.teamRole === 'volunteer') {
    throw Errors.forbidden('Volunteers cannot unmark attendance');
  }
  const regRepo = new ScopedRepository(RegistrationModel, tenant.orgId);
  const reg = await regRepo.findById(registrationId);
  if (!reg) throw Errors.notFound('Registration not found');

  if (reg.status !== 'Attended') {
    throw Errors.conflict('Registration is not marked Attended');
  }

  const updated = await regRepo.findOneAndUpdate(
    { _id: reg._id },
    {
      $set: { status: 'Confirmed' },
      $unset: { checkedInAt: 1, checkedInBy: 1 },
    }
  );

  await CheckInRecordModel.updateMany(
    { orgId: new Types.ObjectId(tenant.orgId), registrationId: reg._id, revertedAt: { $exists: false } },
    { $set: { revertedAt: new Date() } }
  );

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'ATTENDANCE_UNMARKED',
    entityType: 'Registration',
    entityId: reg._id.toString(),
    detail: `Reverted Attended -> Confirmed for ${reg.userEmail}`,
    previousValues: { status: 'Attended' },
    newValues: { status: 'Confirmed' },
  });

  return updated;
}
