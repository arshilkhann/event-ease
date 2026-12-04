import { AnalyticsEventModel, AuditLogModel } from '../models/platform.models.js';
import { logger } from '../config/logger.js';

export interface AuditEntryInput {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  reason?: string;
  requestId?: string;
  ip?: string;
}

export async function recordAudit(entry: AuditEntryInput): Promise<void> {
  try {
    await AuditLogModel.create({
      ...entry,
      timestampUtc: new Date(),
    });
  } catch (err) {
    logger.error('Failed to write audit log', { action: entry.action, err: String(err) });
  }
}

export async function trackAnalyticsEvent(
  eventName: string,
  payload: {
    userId?: string;
    role?: string;
    sessionId?: string;
    properties?: Record<string, unknown>;
  } = {}
): Promise<void> {
  try {
    await AnalyticsEventModel.create({
      eventName,
      userId: payload.userId,
      role: payload.role,
      sessionId: payload.sessionId,
      properties: payload.properties,
      timestampUtc: new Date(),
    });
  } catch (err) {
    logger.warn('Failed to record analytics event', { eventName, err: String(err) });
  }
}
