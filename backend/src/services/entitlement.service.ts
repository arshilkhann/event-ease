import { Types } from 'mongoose';
import { OrganizationModel, PlanConfigModel, TeamMembershipModel } from '../models/platform.models.js';
import { WorkshopModel } from '../models/tenant.models.js';
import { Errors } from '../utils/errors.js';

export async function getPlanConfig() {
  let config = await PlanConfigModel.findOne({ key: 'default' }).lean();
  if (!config) {
    config = await PlanConfigModel.create({ key: 'default' });
  }
  return config;
}

export async function getOrgUsageAndLimits(orgId: string) {
  const org = await OrganizationModel.findById(orgId).lean();
  if (!org) throw Errors.notFound('Organization not found');

  const config = await getPlanConfig();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const publishedThisMonth = await WorkshopModel.countDocuments({
    orgId: new Types.ObjectId(orgId),
    publishedAt: { $gte: monthStart },
    status: { $in: ['Published', 'Registration Closed', 'Completed', 'Pending Approval'] },
  });

  const activeTeamMembers = await TeamMembershipModel.countDocuments({
    orgId: new Types.ObjectId(orgId),
    status: { $in: ['Active', 'Invited'] },
  });

  return {
    plan: org.plan,
    usage: {
      publishedThisMonth,
      activeTeamMembers,
    },
    limits:
      org.plan === 'premium'
        ? {
            monthlyPublishLimit: null,
            maxSeatsPerWorkshop: 1000,
            maxTeamMembers: null,
          }
        : {
            monthlyPublishLimit: config.freeMonthlyPublishLimit,
            maxSeatsPerWorkshop: config.freeMaxSeatsPerWorkshop,
            maxTeamMembers: config.freeMaxTeamMembers,
          },
  };
}

export async function assertCanPublishWorkshop(orgId: string, capacity: number): Promise<void> {
  const { plan, usage, limits } = await getOrgUsageAndLimits(orgId);
  if (plan === 'premium') return;

  if (limits.monthlyPublishLimit !== null && usage.publishedThisMonth >= limits.monthlyPublishLimit) {
    throw Errors.forbidden(
      `Free plan limit reached (${limits.monthlyPublishLimit} published workshops per month). Upgrade to Premium to publish more.`,
      'PLAN_LIMIT_REACHED'
    );
  }

  if (capacity > limits.maxSeatsPerWorkshop) {
    throw Errors.forbidden(
      `Free plan allows up to ${limits.maxSeatsPerWorkshop} seats per workshop. Upgrade to Premium for higher capacity.`,
      'PLAN_LIMIT_REACHED'
    );
  }
}

export async function assertCanInviteTeamMember(orgId: string): Promise<void> {
  const { plan, usage, limits } = await getOrgUsageAndLimits(orgId);
  if (plan === 'premium') return;

  if (limits.maxTeamMembers !== null && usage.activeTeamMembers >= limits.maxTeamMembers) {
    throw Errors.forbidden(
      `Free plan allows up to ${limits.maxTeamMembers} team members. Upgrade to Premium to invite more.`,
      'PLAN_LIMIT_REACHED'
    );
  }
}
