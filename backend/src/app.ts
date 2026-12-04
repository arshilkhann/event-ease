import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { requestIdMiddleware } from './middlewares/requestId.js';
import { sanitizeInputMiddleware } from './middlewares/validate.js';
import { adminFacultyRouter } from './routes/adminFaculty.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { registrationRouter } from './routes/registration.routes.js';
import { teamCheckinRouter } from './routes/teamCheckin.routes.js';
import { userRouter } from './routes/user.routes.js';
import { workshopRouter } from './routes/workshop.routes.js';

export function createApp() {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeInputMiddleware);

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        uptime: process.uptime(),
      },
    });
  });

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'Event Ease API is running',
      health: '/api/v1/health',
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', userRouter);
  app.use('/api/v1', workshopRouter);
  app.use('/api/v1', registrationRouter);
  app.use('/api/v1', teamCheckinRouter);
  app.use('/api/v1', adminFacultyRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
