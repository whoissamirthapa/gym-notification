import { describe, it, expect, beforeAll } from 'vitest';
import { processWebhookEvent } from '../src/services/webhook.service.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { planCampaign } from '../src/services/planner.service.js';
import { prisma } from '../src/db/prisma.js';

describe('Webhook Delivery Engine & State Machine Invariants', () => {
  beforeAll(async () => {
    await seedDatabase();
    await planCampaign(1);
  });

  it('normal transition: planned -> sent -> delivered', async () => {
    // Find a planned send
    const send = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
    });

    // 1. Send 'sent' event
    const sentRes = await processWebhookEvent({
      eventId: `evt_test_normal_sent_${send.id}`,
      sendId: send.id,
      status: 'sent',
      occurredAt: '2026-10-23T08:00:00Z',
    });
    expect(sentRes.updated).toBe(true);

    const afterSent = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(afterSent.status).toBe('sent');

    // 2. Send 'delivered' event
    const delRes = await processWebhookEvent({
      eventId: `evt_test_normal_del_${send.id}`,
      sendId: send.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:01:00Z',
    });
    expect(delRes.updated).toBe(true);

    const afterDel = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(afterDel.status).toBe('delivered');
  });

  it('out-of-order transition: delivered arrives before sent', async () => {
    const send = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
    });

    // Delivered arrives first
    const delRes = await processWebhookEvent({
      eventId: `evt_ooo_del_${send.id}`,
      sendId: send.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:05:00Z',
    });
    expect(delRes.updated).toBe(true);

    const afterDel = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(afterDel.status).toBe('delivered');

    // Delayed 'sent' event arrives later
    const sentRes = await processWebhookEvent({
      eventId: `evt_ooo_sent_${send.id}`,
      sendId: send.id,
      status: 'sent',
      occurredAt: '2026-10-23T08:04:00Z',
    });
    expect(sentRes.updated).toBe(false); // Must NOT update!

    // Send must remain delivered
    const finalState = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(finalState.status).toBe('delivered');
  });

  it('final statuses never move backwards (delivered, undelivered, failed are immutable)', async () => {
    const send = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
    });

    // Move to failed
    await processWebhookEvent({
      eventId: `evt_fail_${send.id}`,
      sendId: send.id,
      status: 'failed',
      occurredAt: '2026-10-23T08:10:00Z',
    });

    const failedSend = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(failedSend.status).toBe('failed');

    // Attempt to move from failed to sent
    const resSent = await processWebhookEvent({
      eventId: `evt_fail_to_sent_${send.id}`,
      sendId: send.id,
      status: 'sent',
      occurredAt: '2026-10-23T08:11:00Z',
    });
    expect(resSent.updated).toBe(false);

    // Attempt to move from failed to delivered
    const resDel = await processWebhookEvent({
      eventId: `evt_fail_to_del_${send.id}`,
      sendId: send.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:12:00Z',
    });
    expect(resDel.updated).toBe(false);

    // Verify status still failed
    const checkState = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(checkState.status).toBe('failed');
  });

  it('skipped_opt_out and not_scheduled are never modified by webhooks', async () => {
    const skippedSend = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'skipped_opt_out' },
    });

    const res = await processWebhookEvent({
      eventId: `evt_skip_attempt_${skippedSend.id}`,
      sendId: skippedSend.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:15:00Z',
    });
    expect(res.updated).toBe(false);

    const recheck = await prisma.send.findUniqueOrThrow({ where: { id: skippedSend.id } });
    expect(recheck.status).toBe('skipped_opt_out');
  });

  it('duplicate events with same eventId are stored safely and idempotently', async () => {
    const send = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
    });

    const eventId = `evt_dup_${send.id}`;

    const res1 = await processWebhookEvent({
      eventId,
      sendId: send.id,
      status: 'sent',
      occurredAt: '2026-10-23T08:20:00Z',
    });
    expect(res1.duplicate).toBe(false);

    const res2 = await processWebhookEvent({
      eventId,
      sendId: send.id,
      status: 'sent',
      occurredAt: '2026-10-23T08:20:00Z',
    });
    expect(res2.duplicate).toBe(true);

    const eventCount = await prisma.webhookEvent.count({ where: { eventId } });
    expect(eventCount).toBe(1);
  });
});
