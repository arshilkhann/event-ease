import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { WorkshopModel } from '../models/tenant.models.js';
import {
  adminUnpublishWorkshop,
  createInstitution,
  createSupportTicket,
  decideFacultyApproval,
  getAdminOverview,
  getFacultyWorkshops,
  queryAuditLogs,
  resetUserSessionsByAdmin,
  updatePlanConfigByAdmin,
  updateUserStatusByAdmin,
} from '../services/admin.service.js';
import { Errors } from '../utils/errors.js';
import {
  facultyDecisionSchema,
  institutionCreateSchema,
  planConfigUpdateSchema,
  reasonSchema,
  supportTicketSchema,
} from '../validators/schemas.js';

export const adminFacultyRouter = Router();

// Faculty routes
adminFacultyRouter.get(
  '/faculty/workshops',
  authenticate,
  requireRole('faculty', 'admin'),
  async (req, res, next) => {
    try {
      const data = await getFacultyWorkshops(req.user!);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.post(
  '/faculty/workshops/:id/decision',
  authenticate,
  requireRole('faculty', 'admin'),
  validate({ body: facultyDecisionSchema }),
  async (req, res, next) => {
    try {
      const result = await decideFacultyApproval(
        req.user!,
        String(req.params.id),
        req.body.decision,
        req.body.note
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Support & Abuse flagging
adminFacultyRouter.post(
  '/workshops/:id/flag',
  authenticate,
  validate({ body: reasonSchema }),
  async (req, res, next) => {
    try {
      const ws = await WorkshopModel.findByIdAndUpdate(
        req.params.id,
        { $set: { flaggedReason: req.body.reason } },
        { new: true }
      );
      if (!ws) throw Errors.notFound('Workshop not found');
      res.json({ success: true, message: 'Workshop flagged for admin review' });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.post(
  '/support/tickets',
  authenticate,
  validate({ body: supportTicketSchema }),
  async (req, res, next) => {
    try {
      const ticket = await createSupportTicket(req.user!, req.body);
      res.status(201).json({ success: true, data: { ticket } });
    } catch (err) {
      next(err);
    }
  }
);

// Platform Admin routes
adminFacultyRouter.get(
  '/admin/overview',
  authenticate,
  requireRole('admin'),
  async (_req, res, next) => {
    try {
      const data = await getAdminOverview();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.post(
  '/admin/institutions',
  authenticate,
  requireRole('admin'),
  validate({ body: institutionCreateSchema }),
  async (req, res, next) => {
    try {
      const institution = await createInstitution(req.user!, req.body);
      res.status(201).json({ success: true, data: { institution } });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.patch(
  '/admin/institutions/:id',
  authenticate,
  requireRole('admin'),
  validate({
    body: z.object({
      status: z.enum(['Active', 'Suspended']).optional(),
      facultyApprovalRequired: z.boolean().optional(),
      facultyApproverName: z.string().trim().max(100).optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const { InstitutionModel } = await import('../models/platform.models.js');
      const inst = await InstitutionModel.findByIdAndUpdate(
        String(req.params.id),
        { $set: req.body },
        { new: true }
      ).lean();
      if (!inst) throw Errors.notFound('Institution not found');
      res.json({ success: true, data: { institution: { ...inst, id: inst._id.toString() } } });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.patch(
  '/admin/users/:id/status',
  authenticate,
  requireRole('admin'),
  validate({
    body: z.object({
      status: z.enum(['Active', 'Suspended']),
      reason: z.string().trim().min(3).max(500),
    }),
  }),
  async (req, res, next) => {
    try {
      const result = await updateUserStatusByAdmin(
        req.user!,
        String(req.params.id),
        req.body.status,
        req.body.reason
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.post(
  '/admin/users/:id/reset-sessions',
  authenticate,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      await resetUserSessionsByAdmin(req.user!, String(req.params.id));
      res.json({ success: true, message: 'User sessions invalidated' });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.post(
  '/admin/workshops/:id/unpublish',
  authenticate,
  requireRole('admin'),
  validate({ body: reasonSchema }),
  async (req, res, next) => {
    try {
      const result = await adminUnpublishWorkshop(req.user!, String(req.params.id), req.body.reason);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.patch(
  '/admin/plan-config',
  authenticate,
  requireRole('admin'),
  validate({ body: planConfigUpdateSchema }),
  async (req, res, next) => {
    try {
      const planConfig = await updatePlanConfigByAdmin(req.user!, req.body);
      res.json({ success: true, data: { planConfig } });
    } catch (err) {
      next(err);
    }
  }
);

adminFacultyRouter.get(
  '/admin/audit-logs',
  authenticate,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const auditLogs = await queryAuditLogs({
        actorId: req.query.actorId as string | undefined,
        action: req.query.action as string | undefined,
        entityType: req.query.entityType as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : 50,
      });
      res.json({ success: true, data: { auditLogs } });
    } catch (err) {
      next(err);
    }
  }
);
