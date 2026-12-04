import { logger } from '../config/logger.js';
import { UserModel } from '../models/platform.models.js';
import { NotificationModel, RegistrationModel, WorkshopModel } from '../models/tenant.models.js';
import { enqueueNotification, sendEmail } from '../services/notification.service.js';
import { promoteNextWaitlisted } from '../services/registration.service.js';

export async function runAutoCloseAndCompleteJob(now = new Date()): Promise<void> {
  // FR-WS-07: Auto-close registration at regCloseIso or startIso
  await WorkshopModel.updateMany(
    {
      status: 'Published',
      $or: [{ regCloseIso: { $lte: now } }, { startIso: { $lte: now } }],
    },
    { $set: { status: 'Registration Closed' } }
  );

  // Mark Completed after endIso
  await WorkshopModel.updateMany(
    {
      status: { $in: ['Published', 'Registration Closed'] },
      endIso: { $lte: now },
    },
    { $set: { status: 'Completed' } }
  );
}

export async function runOfferExpiryCascadeJob(now = new Date()): Promise<number> {
  const expiredOffers = await RegistrationModel.find({
    status: 'Offered',
    offerExpiresAt: { $lte: now },
  }).lean();

  let processed = 0;
  for (const offer of expiredOffers) {
    const updated = await RegistrationModel.findOneAndUpdate(
      { _id: offer._id, status: 'Offered' },
      { $set: { status: 'Expired' }, $unset: { offerExpiresAt: 1 } }
    );
    if (!updated) continue;

    processed += 1;
    await WorkshopModel.updateOne(
      { _id: offer.workshopId, seatsUsed: { $gt: 0 } },
      { $inc: { seatsUsed: -1 } }
    );

    await enqueueNotification({
      orgId: offer.orgId,
      userId: offer.userId,
      userEmail: offer.userEmail,
      workshopId: offer.workshopId,
      type: 'waitlist_offer_expired',
      title: 'Waitlist seat offer expired',
      body: 'Your 24-hour waitlist seat offer has expired. You may rejoin the waitlist if seats remain.',
      idempotencyKey: `offer_expired:${offer._id}`,
      sendEmailCopy: true,
    });

    await promoteNextWaitlisted(offer.workshopId);
  }
  return processed;
}

export async function runNoShowMarkerJob(now = new Date()): Promise<void> {
  const cutoff = new Date(now.getTime() - 30 * 60 * 1000);
  const endedWorkshops = await WorkshopModel.find({
    status: 'Completed',
    endIso: { $lte: cutoff },
  })
    .select('_id')
    .lean();

  if (endedWorkshops.length === 0) return;

  await RegistrationModel.updateMany(
    {
      workshopId: { $in: endedWorkshops.map((w) => w._id) },
      status: 'Confirmed',
    },
    { $set: { status: 'No-show' } }
  );
}

export async function runReminderJob(now = new Date()): Promise<void> {
  const in24h = new Date(now.getTime() + 24 * 3600_000);
  const in2h = new Date(now.getTime() + 2 * 3600_000);

  const upcomingWorkshops = await WorkshopModel.find({
    status: { $in: ['Published', 'Registration Closed'] },
    startIso: { $gt: now, $lte: in24h },
  }).lean();

  for (const ws of upcomingWorkshops) {
    const is2hWindow = ws.startIso <= in2h;
    const regs = await RegistrationModel.find({
      workshopId: ws._id,
      status: { $in: ['Confirmed', 'Offered'] },
      ...(is2hWindow ? { reminder2hSentAt: { $exists: false } } : { reminder24hSentAt: { $exists: false } }),
    }).lean();

    for (const reg of regs) {
      const user = await UserModel.findById(reg.userId).select('remindersEnabled').lean();
      if (user && !user.remindersEnabled) continue;

      const label = is2hWindow ? '2 hours' : '24 hours';
      await enqueueNotification({
        orgId: ws.orgId,
        userId: reg.userId,
        userEmail: reg.userEmail,
        workshopId: ws._id,
        type: is2hWindow ? 'reminder_2h' : 'reminder_24h',
        title: `Reminder (${label}): ${ws.title}`,
        body: `Starts at ${ws.startIso.toISOString()} at ${ws.venue}. Code: ${reg.checkInCode}`,
        idempotencyKey: `reminder:${is2hWindow ? '2h' : '24h'}:${reg._id}`,
        sendEmailCopy: true,
      });

      await RegistrationModel.updateOne(
        { _id: reg._id },
        {
          $set: is2hWindow ? { reminder2hSentAt: now } : { reminder24hSentAt: now },
        }
      );
    }
  }
}

export async function runEmailRetryJob(now = new Date()): Promise<void> {
  const pending = await NotificationModel.find({
    channel: 'email',
    status: 'Queued',
    retryCount: { $lt: 3 },
    nextRetryAt: { $lte: now },
  }).limit(50);

  for (const item of pending) {
    const user = await UserModel.findById(item.userId).select('email').lean();
    if (!user) continue;
    try {
      await sendEmail(user.email, item.title, item.body);
      item.status = 'Sent';
      await item.save();
    } catch {
      item.retryCount += 1;
      if (item.retryCount >= 3) {
        item.status = 'Failed';
      } else {
        item.nextRetryAt = new Date(now.getTime() + 10 * 60 * 1000);
      }
      await item.save();
    }
  }
}

export async function runAllWorkerTicks(): Promise<void> {
  const now = new Date();
  await runAutoCloseAndCompleteJob(now);
  await runOfferExpiryCascadeJob(now);
  await runNoShowMarkerJob(now);
  await runReminderJob(now);
  await runEmailRetryJob(now);
}

export function startWorkerLoop(intervalMs = 60_000): NodeJS.Timeout {
  logger.info('Background worker loop started', { intervalMs });
  return setInterval(() => {
    runAllWorkerTicks().catch((err) => {
      logger.error('Worker tick failed', { error: String(err) });
    });
  }, intervalMs);
}
