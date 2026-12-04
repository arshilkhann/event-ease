import { Router } from 'express';
import { Types } from 'mongoose';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { OrganizationModel, SessionModel, UserModel } from '../models/platform.models.js';
import { NotificationModel } from '../models/tenant.models.js';
import { recordAudit } from '../services/audit.service.js';
import { getOrgUsageAndLimits } from '../services/entitlement.service.js';
import { sanitizeUser } from '../services/auth.service.js';
import { Errors } from '../utils/errors.js';
import { organizationSchema, updateProfileSchema } from '../validators/schemas.js';

export const userRouter = Router();

userRouter.patch('/users/me', authenticate, validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const user = await UserModel.findByIdAndUpdate(
      req.user!.id,
      { $set: req.body },
      { new: true }
    );
    if (!user) throw Errors.notFound('User not found');
    res.json({ success: true, data: { user: sanitizeUser(user) } });
  } catch (err) {
    next(err);
  }
});

userRouter.post('/users/me/deletion-request', authenticate, async (req, res, next) => {
  try {
    await UserModel.updateOne(
      { _id: req.user!.id },
      { $set: { deletionRequested: true } }
    );
    await SessionModel.updateMany(
      { userId: req.user!.id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'ACCOUNT_DELETION_REQUESTED',
      entityType: 'User',
      entityId: req.user!.id,
      detail: 'User requested account deletion',
    });
    res.json({ success: true, message: 'Deletion request recorded' });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/users/me/notifications', authenticate, async (req, res, next) => {
  try {
    const items = await NotificationModel.find({
      userId: new Types.ObjectId(req.user!.id),
      channel: 'in_app',
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      success: true,
      data: { notifications: items.map((n) => ({ ...n, id: n._id.toString() })) },
    });
  } catch (err) {
    next(err);
  }
});

userRouter.patch('/users/me/notifications/read', authenticate, async (req, res, next) => {
  try {
    await NotificationModel.updateMany(
      { userId: new Types.ObjectId(req.user!.id), channel: 'in_app', read: false },
      { $set: { read: true } }
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

userRouter.post(
  '/organizations',
  authenticate,
  requireRole('organizer', 'admin'),
  validate({ body: organizationSchema }),
  async (req, res, next) => {
    try {
      const existing = await OrganizationModel.findOne({
        ownerUserId: new Types.ObjectId(req.user!.id),
      }).lean();
      if (existing) {
        throw Errors.conflict('Organization profile already exists for this organizer');
      }

      const org = await OrganizationModel.create({
        name: req.body.name,
        nameLower: req.body.name.toLowerCase(),
        city: req.body.city,
        cityLower: req.body.city.toLowerCase(),
        type: req.body.type,
        institutionId: req.body.institutionId ? new Types.ObjectId(req.body.institutionId) : undefined,
        ownerUserId: new Types.ObjectId(req.user!.id),
        description: req.body.description,
        contactEmail: req.body.contactEmail,
        plan: 'free',
        status: 'Active',
      });

      res.status(201).json({ success: true, data: { organization: { ...org.toObject(), id: org._id.toString() } } });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.patch(
  '/organizations/:orgId',
  authenticate,
  requireRole('organizer', 'admin'),
  validate({ body: organizationSchema.partial() }),
  async (req, res, next) => {
    try {
      const org = await OrganizationModel.findById(req.params.orgId);
      if (!org) throw Errors.notFound('Organization not found');
      if (req.user!.role !== 'admin' && org.ownerUserId.toString() !== req.user!.id) {
        throw Errors.forbidden('Only the organization owner can edit this profile');
      }

      const updates: Record<string, unknown> = { ...req.body };
      if (req.body.name) updates.nameLower = req.body.name.toLowerCase();
      if (req.body.city) updates.cityLower = req.body.city.toLowerCase();

      const updated = await OrganizationModel.findByIdAndUpdate(
        org._id,
        { $set: updates },
        { new: true }
      ).lean();

      res.json({ success: true, data: { organization: { ...updated, id: updated!._id.toString() } } });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.get('/organizations/:orgId/plan', authenticate, async (req, res, next) => {
  try {
    const org = await OrganizationModel.findById(req.params.orgId).lean();
    if (!org) throw Errors.notFound('Organization not found');
    if (req.user!.role !== 'admin' && org.ownerUserId.toString() !== req.user!.id) {
      throw Errors.forbidden();
    }
    const data = await getOrgUsageAndLimits(org._id.toString());
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
