import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { AuthUserContext, TenantContext } from '../middlewares/auth.js';
import { TeamMembershipModel, UserModel, VerificationTokenModel } from '../models/platform.models.js';
import { generateOpaqueToken, hashToken } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { recordAudit } from './audit.service.js';
import { assertCanInviteTeamMember } from './entitlement.service.js';
import { sendEmail } from './notification.service.js';

export async function listTeamMembers(tenant: TenantContext) {
  if (tenant.teamRole !== 'organizer') {
    throw Errors.forbidden('Only organization owners can view team management');
  }
  const members = await TeamMembershipModel.find({
    orgId: new Types.ObjectId(tenant.orgId),
    status: { $ne: 'Revoked' },
  }).lean();

  return members.map((m) => ({
    id: m._id.toString(),
    orgId: m.orgId.toString(),
    userId: m.userId?.toString(),
    name: m.name,
    email: m.email,
    role: m.role,
    status: m.status,
    assignedWorkshopIds: m.assignedWorkshopIds.map((id) => id.toString()),
    canRemoveRegistrants: m.canRemoveRegistrants,
  }));
}

export async function inviteTeamMember(
  user: AuthUserContext,
  tenant: TenantContext,
  payload: {
    name: string;
    email: string;
    role: 'committee' | 'volunteer';
    assignedWorkshopIds?: string[];
    canRemoveRegistrants?: boolean;
  }
) {
  if (tenant.teamRole !== 'organizer') {
    throw Errors.forbidden('Only organization owners can invite team members');
  }

  await assertCanInviteTeamMember(tenant.orgId);

  const existing = await TeamMembershipModel.findOne({
    orgId: new Types.ObjectId(tenant.orgId),
    email: payload.email,
    status: { $in: ['Active', 'Invited'] },
  }).lean();

  if (existing) {
    throw Errors.conflict('This email is already an active or invited team member');
  }

  const assignedIds = (payload.assignedWorkshopIds ?? [])
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  const membership = await TeamMembershipModel.create({
    orgId: new Types.ObjectId(tenant.orgId),
    name: payload.name,
    email: payload.email,
    role: payload.role,
    status: 'Invited',
    assignedWorkshopIds: assignedIds,
    canRemoveRegistrants: payload.role === 'committee' ? Boolean(payload.canRemoveRegistrants) : false,
  });

  const rawToken = generateOpaqueToken(24);
  await VerificationTokenModel.create({
    email: payload.email,
    type: 'team_invite',
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
    metadata: {
      membershipId: membership._id.toString(),
      orgId: tenant.orgId,
      role: payload.role,
    },
  });

  await sendEmail(
    payload.email,
    'Event Ease Team Invitation',
    `You have been invited as ${payload.role}. Accept link: ${env.APP_BASE_URL}/#team-invite?token=${rawToken}`
  );

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'TEAM_INVITED',
    entityType: 'TeamMembership',
    entityId: membership._id.toString(),
    detail: `Invited ${payload.email} as ${payload.role}`,
  });

  return {
    id: membership._id.toString(),
    email: membership.email,
    role: membership.role,
    status: membership.status,
    ...(env.NODE_ENV !== 'production' ? { inviteToken: rawToken } : {}),
  };
}

export async function acceptTeamInvite(user: AuthUserContext, rawToken: string) {
  const record = await VerificationTokenModel.findOne({
    tokenHash: hashToken(rawToken),
    type: 'team_invite',
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw Errors.validation('Team invitation link is invalid or expired');
  }

  const membershipId = record.metadata?.membershipId as string | undefined;
  const role = record.metadata?.role as 'committee' | 'volunteer' | undefined;
  if (!membershipId || !role) {
    throw Errors.validation('Malformed invitation');
  }

  const membership = await TeamMembershipModel.findById(membershipId);
  if (!membership || membership.status === 'Revoked') {
    throw Errors.forbidden('Invitation was revoked');
  }

  record.usedAt = new Date();
  await record.save();

  membership.userId = new Types.ObjectId(user.id);
  membership.status = 'Active';
  await membership.save();

  if (['student', 'participant'].includes(user.role)) {
    await UserModel.updateOne({ _id: user.id }, { $set: { role } });
  }

  return {
    orgId: membership.orgId.toString(),
    role: membership.role,
    status: membership.status,
  };
}

export async function revokeTeamMember(
  user: AuthUserContext,
  tenant: TenantContext,
  memberId: string
) {
  if (tenant.teamRole !== 'organizer') {
    throw Errors.forbidden('Only organization owners can remove team members');
  }

  const updated = await TeamMembershipModel.findOneAndUpdate(
    { _id: memberId, orgId: new Types.ObjectId(tenant.orgId) },
    { $set: { status: 'Revoked' } },
    { new: true }
  );

  if (!updated) throw Errors.notFound('Team member not found');

  await recordAudit({
    actorId: user.id,
    actorName: user.name,
    actorRole: tenant.teamRole,
    action: 'TEAM_REVOKED',
    entityType: 'TeamMembership',
    entityId: updated._id.toString(),
    detail: `Revoked team access for ${updated.email}`,
  });

  return { id: updated._id.toString(), status: updated.status };
}
