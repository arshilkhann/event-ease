import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { UserRole } from '../constants/domain.js';
import { OrganizationModel, TeamMembershipModel, UserModel } from '../models/platform.models.js';
import { Errors } from '../utils/errors.js';

export interface AuthUserContext {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  institutionId?: string;
  institutionName: string;
  status: 'Active' | 'Suspended' | 'Deleted';
}

export interface TenantContext {
  orgId: string;
  teamRole: 'organizer' | 'committee' | 'volunteer';
  assignedWorkshopIds: string[];
  canRemoveRegistrants: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
      tenant?: TenantContext;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.ee_access_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.header('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function loadAuthUser(token: string): Promise<AuthUserContext | null> {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    const user = await UserModel.findById(decoded.sub).lean();
    if (!user || user.status !== 'Active') {
      return null;
    }
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      verified: user.verified,
      institutionId: user.institutionId?.toString(),
      institutionName: user.institutionName,
      status: user.status,
    };
  } catch {
    return null;
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw Errors.unauthorized();
    }
    const user = await loadAuthUser(token);
    if (!user) {
      throw Errors.unauthorized('Invalid or expired session');
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (token) {
    const user = await loadAuthUser(token);
    if (user) {
      req.user = user;
    }
  }
  next();
}

export function requireVerified(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(Errors.unauthorized());
  }
  if (!req.user.verified) {
    return next(
      Errors.forbidden('Please verify your email address before performing this action', 'EMAIL_NOT_VERIFIED')
    );
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(Errors.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(Errors.forbidden());
    }
    next();
  };
}

/**
 * Resolves the active organization & team permissions for organizer/committee/volunteer routes.
 * Never trusts client-supplied orgId or role without verifying ownership or active membership.
 */
export async function resolveTenantContext(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw Errors.unauthorized();
    }
    const userId = new Types.ObjectId(req.user.id);

    // 1. Check if user owns an organization
    const ownedOrg = await OrganizationModel.findOne({ ownerUserId: userId, status: 'Active' }).lean();
    if (ownedOrg) {
      req.tenant = {
        orgId: ownedOrg._id.toString(),
        teamRole: 'organizer',
        assignedWorkshopIds: [],
        canRemoveRegistrants: true,
      };
      return next();
    }

    // 2. Check active team membership (committee / volunteer)
    const membership = await TeamMembershipModel.findOne({
      userId,
      status: 'Active',
    }).lean();

    if (membership) {
      const org = await OrganizationModel.findOne({
        _id: membership.orgId,
        status: 'Active',
      }).lean();
      if (!org) {
        throw Errors.forbidden('Organization is suspended or inactive');
      }
      req.tenant = {
        orgId: membership.orgId.toString(),
        teamRole: membership.role,
        assignedWorkshopIds: membership.assignedWorkshopIds.map((id) => id.toString()),
        canRemoveRegistrants: membership.canRemoveRegistrants,
      };
      return next();
    }

    throw Errors.forbidden('No active organization or team membership found', 'ORG_ONBOARDING_REQUIRED');
  } catch (err) {
    next(err);
  }
}
