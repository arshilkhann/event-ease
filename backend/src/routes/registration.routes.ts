import { Router } from 'express';
import {
  authenticate,
  requireVerified,
  resolveTenantContext,
} from '../middlewares/auth.js';
import { registrationRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  addRegistrantManually,
  cancelRegistration,
  confirmWaitlistOffer,
  declineWaitlistOffer,
  exportWorkshopRegistrationsCsv,
  getMyRegistrations,
  joinWaitlist,
  listWorkshopRegistrations,
  registerForWorkshop,
  removeRegistrant,
  sendWorkshopBroadcast,
} from '../services/registration.service.js';
import {
  broadcastSchema,
  manualRegistrantSchema,
  reasonSchema,
  registerWorkshopSchema,
} from '../validators/schemas.js';

export const registrationRouter = Router();

// Participant endpoints
registrationRouter.post(
  '/workshops/:workshopId/registrations',
  authenticate,
  requireVerified,
  registrationRateLimiter,
  validate({ body: registerWorkshopSchema }),
  async (req, res, next) => {
    try {
      const result = await registerForWorkshop(req.user!, String(req.params.workshopId), req.body);
      res.status(result.idempotent ? 200 : 201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.post(
  '/workshops/:workshopId/waitlist',
  authenticate,
  requireVerified,
  registrationRateLimiter,
  async (req, res, next) => {
    try {
      const result = await joinWaitlist(req.user!, String(req.params.workshopId));
      res.status(result.idempotent ? 200 : 201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.get('/registrations/me', authenticate, async (req, res, next) => {
  try {
    const result = await getMyRegistrations(req.user!.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

registrationRouter.post('/registrations/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const registration = await cancelRegistration(req.user!, String(req.params.id));
    res.json({ success: true, data: { registration } });
  } catch (err) {
    next(err);
  }
});

registrationRouter.post('/registrations/:id/confirm-offer', authenticate, async (req, res, next) => {
  try {
    const registration = await confirmWaitlistOffer(req.user!, String(req.params.id));
    res.json({ success: true, data: { registration } });
  } catch (err) {
    next(err);
  }
});

registrationRouter.post('/registrations/:id/decline-offer', authenticate, async (req, res, next) => {
  try {
    const registration = await declineWaitlistOffer(req.user!, String(req.params.id));
    res.json({ success: true, data: { registration } });
  } catch (err) {
    next(err);
  }
});

// Organizer / Team registration management
registrationRouter.get(
  '/organizer/workshops/:id/registrations',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const result = await listWorkshopRegistrations(req.tenant!, String(req.params.id), {
        q: req.query.q as string | undefined,
        status: req.query.status as string | undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 50,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.post(
  '/organizer/registrations/:id/remove',
  authenticate,
  resolveTenantContext,
  validate({ body: reasonSchema }),
  async (req, res, next) => {
    try {
      const registration = await removeRegistrant(
        req.user!,
        req.tenant!,
        String(req.params.id),
        req.body.reason
      );
      res.json({ success: true, data: { registration } });
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.post(
  '/organizer/workshops/:id/registrations/manual',
  authenticate,
  resolveTenantContext,
  validate({ body: manualRegistrantSchema }),
  async (req, res, next) => {
    try {
      const registration = await addRegistrantManually(
        req.user!,
        req.tenant!,
        String(req.params.id),
        req.body
      );
      res.status(201).json({ success: true, data: { registration } });
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.get(
  '/organizer/workshops/:id/registrations/export',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const csv = await exportWorkshopRegistrationsCsv(req.user!, req.tenant!, String(req.params.id));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="workshop-${req.params.id}-registrations.csv"`
      );
      res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  }
);

registrationRouter.post(
  '/organizer/workshops/:id/broadcast',
  authenticate,
  resolveTenantContext,
  validate({ body: broadcastSchema }),
  async (req, res, next) => {
    try {
      const result = await sendWorkshopBroadcast(
        req.user!,
        req.tenant!,
        String(req.params.id),
        req.body
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);
