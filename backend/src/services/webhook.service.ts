import * as yup from 'yup';
import { WEBHOOK_EVENT_STATUSES } from '../constants/index.js';
import { sendRepository, webhookEventRepository } from '../repositories/index.js';
import { WebhookEventStatus, WebhookProcessResult } from '../types/index.js';
import { sseService } from './sse.service.js';

export const WebhookEventSchema = yup
  .object({
    eventId: yup.string().trim().min(1).required(),
    sendId: yup.number().integer().positive().required(),
    status: yup.mixed<WebhookEventStatus>().oneOf([...WEBHOOK_EVENT_STATUSES]).required(),
    occurredAt: yup
      .string()
      .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, 'Must be an ISO-8601 datetime')
      .required(),
  })
  .noUnknown(true)
  .strict(true);

export type WebhookEventPayload = yup.InferType<typeof WebhookEventSchema>;

export async function processWebhookEvent(payload: WebhookEventPayload): Promise<WebhookProcessResult> {
  const { eventId, sendId, status, occurredAt } = payload;
  const occurredAtDate = new Date(occurredAt);

  // 1. Store every raw event received idempotently
  const isNewEvent = await webhookEventRepository.insertRawIdempotent({
    eventId,
    sendId,
    status,
    occurredAt: occurredAtDate,
  });

  // 2. Atomic state machine update on sends table in PostgreSQL
  const updated = await sendRepository.transitionStatusAtomically(sendId, status);

  if (updated) {
    const sendRecord = await sendRepository.findByIdForStream(sendId);

    if (sendRecord) {
      sseService.enqueueUpdate({
        sendId: sendRecord.id,
        campaignId: sendRecord.campaignId,
        branchId: sendRecord.branchId,
        status: sendRecord.status,
        updatedAt: sendRecord.updatedAt.toISOString(),
      });
    }
  }

  return {
    success: true,
    duplicate: !isNewEvent,
    updated,
  };
}
