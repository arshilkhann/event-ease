import { Router } from 'express';
import {
  authenticate,
  optionalAuth,
  resolveTenantContext,
} from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  cancelWorkshop,
  createWorkshopDraft,
  duplicateWorkshop,
  getOrganizerWorkshopDetail,
  getPublicWorkshopDetail,
  getWorkshopSummary,
  listOrganizerWorkshops,
  listPublicWorkshops,
  publishWorkshop,
  toggleWorkshopRegistration,
  updateWorkshop,
} from '../services/workshop.service.js';
import { adjustWorkshopCapacity } from '../services/registration.service.js';
import {
  capacityAdjustSchema,
  reasonSchema,
  workshopCreateSchema,
  workshopUpdateSchema,
} from '../validators/schemas.js';

export const workshopRouter = Router();

// Public discovery
workshopRouter.get('/workshops', optionalAuth, async (req, res, next) => {
  try {
    const result = await listPublicWorkshops({
      q: req.query.q as string | undefined,
      category: req.query.category as string | undefined,
      mode: req.query.mode as string | undefined,
      availability: req.query.availability as string | undefined,
      dateRange: req.query.dateRange as string | undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

workshopRouter.get('/workshops/:id', optionalAuth, async (req, res, next) => {
  try {
    const result = await getPublicWorkshopDetail(String(req.params.id), req.user?.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Organizer & Team scoped workshops
workshopRouter.get(
  '/organizer/workshops',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const result = await listOrganizerWorkshops(req.tenant!);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.get(
  '/organizer/workshops/:id',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const workshop = await getOrganizerWorkshopDetail(req.tenant!, String(req.params.id));
      res.json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.post(
  '/organizer/workshops',
  authenticate,
  resolveTenantContext,
  validate({ body: workshopCreateSchema }),
  async (req, res, next) => {
    try {
      const workshop = await createWorkshopDraft(req.user!, req.tenant!, req.body);
      res.status(201).json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.patch(
  '/organizer/workshops/:id',
  authenticate,
  resolveTenantContext,
  validate({ body: workshopUpdateSchema }),
  async (req, res, next) => {
    try {
      const workshop = await updateWorkshop(req.user!, req.tenant!, String(req.params.id), req.body);
      res.json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.post(
  '/organizer/workshops/:id/publish',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const workshop = await publishWorkshop(req.user!, req.tenant!, String(req.params.id));
      res.json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.post(
  '/organizer/workshops/:id/cancel',
  authenticate,
  resolveTenantContext,
  validate({ body: reasonSchema }),
  async (req, res, next) => {
    try {
      const workshop = await cancelWorkshop(
        req.user!,
        req.tenant!,
        String(req.params.id),
        req.body.reason
      );
      res.json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.post(
  '/organizer/workshops/:id/toggle-registration',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const workshop = await toggleWorkshopRegistration(req.user!, req.tenant!, String(req.params.id));
      res.json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.post(
  '/organizer/workshops/:id/duplicate',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const workshop = await duplicateWorkshop(req.user!, req.tenant!, String(req.params.id));
      res.status(201).json({ success: true, data: { workshop } });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.patch(
  '/organizer/workshops/:id/capacity',
  authenticate,
  resolveTenantContext,
  validate({ body: capacityAdjustSchema }),
  async (req, res, next) => {
    try {
      const result = await adjustWorkshopCapacity(
        req.user!,
        req.tenant!,
        String(req.params.id),
        req.body.capacity
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

workshopRouter.get(
  '/organizer/workshops/:id/summary',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const summary = await getWorkshopSummary(req.tenant!, String(req.params.id));
      res.json({ success: true, data: { summary } });
    } catch (err) {
      next(err);
    }
  }
);
