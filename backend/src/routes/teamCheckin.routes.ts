import { Router } from 'express';
import { authenticate, resolveTenantContext } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  markAttendanceManually,
  scanCheckIn,
  unmarkAttendance,
} from '../services/checkin.service.js';
import {
  acceptTeamInvite,
  inviteTeamMember,
  listTeamMembers,
  revokeTeamMember,
} from '../services/team.service.js';
import {
  checkInScanSchema,
  teamInviteSchema,
  tokenBodySchema,
} from '../validators/schemas.js';

export const teamCheckinRouter = Router();

// Team delegation
teamCheckinRouter.get(
  '/organizer/team',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const members = await listTeamMembers(req.tenant!);
      res.json({ success: true, data: { members } });
    } catch (err) {
      next(err);
    }
  }
);

teamCheckinRouter.post(
  '/organizer/team/invite',
  authenticate,
  resolveTenantContext,
  validate({ body: teamInviteSchema }),
  async (req, res, next) => {
    try {
      const member = await inviteTeamMember(req.user!, req.tenant!, req.body);
      res.status(201).json({ success: true, data: { member } });
    } catch (err) {
      next(err);
    }
  }
);

teamCheckinRouter.post(
  '/team/accept-invite',
  authenticate,
  validate({ body: tokenBodySchema }),
  async (req, res, next) => {
    try {
      const result = await acceptTeamInvite(req.user!, req.body.token);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

teamCheckinRouter.delete(
  '/organizer/team/:memberId',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const result = await revokeTeamMember(req.user!, req.tenant!, String(req.params.memberId));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Venue Check-in
teamCheckinRouter.post(
  '/checkin/workshops/:workshopId/scan',
  authenticate,
  resolveTenantContext,
  validate({ body: checkInScanSchema }),
  async (req, res, next) => {
    try {
      const result = await scanCheckIn(
        req.user!,
        req.tenant!,
        String(req.params.workshopId),
        req.body
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

teamCheckinRouter.post(
  '/checkin/registrations/:id/mark',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const registration = await markAttendanceManually(req.user!, req.tenant!, String(req.params.id));
      res.json({ success: true, data: { registration } });
    } catch (err) {
      next(err);
    }
  }
);

teamCheckinRouter.post(
  '/checkin/registrations/:id/unmark',
  authenticate,
  resolveTenantContext,
  async (req, res, next) => {
    try {
      const registration = await unmarkAttendance(req.user!, req.tenant!, String(req.params.id));
      res.json({ success: true, data: { registration } });
    } catch (err) {
      next(err);
    }
  }
);
