import nodemailer from 'nodemailer';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { NotificationModel } from '../models/tenant.models.js';

const transporter =
  env.EMAIL_PROVIDER === 'smtp' && env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      })
    : null;

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!transporter) {
    logger.info('Email dispatched (console adapter)', { to, subject });
    return true;
  }
  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject,
    text,
  });
  return true;
}

export async function enqueueNotification(params: {
  orgId?: string | Types.ObjectId;
  userId: string | Types.ObjectId;
  userEmail?: string;
  workshopId?: string | Types.ObjectId;
  type: string;
  title: string;
  body: string;
  idempotencyKey: string;
  sendEmailCopy?: boolean;
}): Promise<void> {
  const orgObjectId = params.orgId
    ? typeof params.orgId === 'string'
      ? new Types.ObjectId(params.orgId)
      : params.orgId
    : undefined;
  const userObjectId =
    typeof params.userId === 'string' ? new Types.ObjectId(params.userId) : params.userId;
  const workshopObjectId = params.workshopId
    ? typeof params.workshopId === 'string'
      ? new Types.ObjectId(params.workshopId)
      : params.workshopId
    : undefined;

  // Idempotent insert (FR-NOT-04)
  try {
    await NotificationModel.create({
      orgId: orgObjectId,
      userId: userObjectId,
      workshopId: workshopObjectId,
      type: params.type,
      title: params.title,
      body: params.body,
      channel: 'in_app',
      status: 'Sent',
      idempotencyKey: `${params.idempotencyKey}:in_app`,
      read: false,
    });
  } catch {
    // Duplicate idempotencyKey -> already created
  }

  if (params.sendEmailCopy && params.userEmail) {
    const emailKey = `${params.idempotencyKey}:email`;
    let doc;
    try {
      doc = await NotificationModel.create({
        orgId: orgObjectId,
        userId: userObjectId,
        workshopId: workshopObjectId,
        type: params.type,
        title: params.title,
        body: params.body,
        channel: 'email',
        status: 'Queued',
        idempotencyKey: emailKey,
        read: true,
      });
    } catch {
      return; // Already queued/sent
    }

    try {
      await sendEmail(params.userEmail, params.title, params.body);
      await NotificationModel.updateOne({ _id: doc._id }, { $set: { status: 'Sent' } });
    } catch (err) {
      // Retry up to 3 times over 30 minutes (FR-NOT-01)
      await NotificationModel.updateOne(
        { _id: doc._id },
        {
          $set: {
            status: 'Queued',
            retryCount: 1,
            nextRetryAt: new Date(Date.now() + 10 * 60 * 1000),
          },
        }
      );
      logger.warn('Email dispatch failed, scheduled for retry', { err: String(err) });
    }
  }
}
