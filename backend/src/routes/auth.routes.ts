import { Router } from 'express';
import { env } from '../config/env.js';
import { authenticate } from '../middlewares/auth.js';
import { authRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { OrganizationModel, UserModel } from '../models/platform.models.js';
import {
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  sanitizeUser,
  verifyEmailToken,
} from '../services/auth.service.js';
import { Errors } from '../utils/errors.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenBodySchema,
} from '../validators/schemas.js';

export const authRouter = Router();

function setAuthCookies(res: import('express').Response, accessToken: string, refreshToken: string) {
  const isProd = env.NODE_ENV === 'production';
  res.cookie('ee_access_token', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 30 * 60 * 1000,
  });
  res.cookie('ee_refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const result = await registerUser(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-email', validate({ body: tokenBodySchema }), async (req, res, next) => {
  try {
    const result = await verifyEmailToken(req.body.token);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/resend-verification', authenticate, authRateLimiter, async (req, res, next) => {
  try {
    const result = await resendVerification(req.user!.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const result = await loginUser(req.body.email, req.body.password, {
      ip: req.ip,
      userAgent: req.header('user-agent'),
      requestId: req.requestId,
    });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json({
      success: true,
      data: {
        user: result.user,
        organization: result.organization,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ee_refresh_token || req.body?.refreshToken;
    if (!rawRefresh) throw Errors.unauthorized('Missing refresh token');
    const result = await refreshSession(rawRefresh);
    res.cookie('ee_access_token', result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 30 * 60 * 1000,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ee_refresh_token;
    await logoutSession(rawRefresh);
    res.clearCookie('ee_access_token');
    res.clearCookie('ee_refresh_token');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authRateLimiter, validate({ body: forgotPasswordSchema }), async (req, res, next) => {
  try {
    const result = await requestPasswordReset(req.body.email);
    res.json({
      success: true,
      message: 'If an account exists for that email, a reset link has been sent.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', validate({ body: resetPasswordSchema }), async (req, res, next) => {
  try {
    await resetPassword(req.body.token, req.body.newPassword);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw Errors.notFound('User not found');
    const org = await OrganizationModel.findOne({ ownerUserId: user._id }).lean();
    res.json({
      success: true,
      data: {
        user: sanitizeUser(user),
        organization: org ? { ...org, id: org._id.toString() } : null,
      },
    });
  } catch (err) {
    next(err);
  }
});
