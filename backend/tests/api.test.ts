import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { prisma } from '../src/db/prisma.js';

describe('API Endpoints Integration Tests', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  it('POST /campaigns/1/plan plans the campaign and returns summary', async () => {
    const res = await request(app).post('/campaigns/1/plan').send({});
    expect(res.status).toBe(200);
    expect(res.body.campaignId).toBe(1);
    expect(res.body.totalPlanned).toBe(4640);
    expect(res.body.totalSkippedOptOut).toBe(240);
    expect(res.body.totalNotScheduled).toBe(120);
    expect(res.body.totalSends).toBe(5000);
  });

  it('GET /campaigns/1/summary returns counts per branch and first/last send times', async () => {
    const res = await request(app).get('/campaigns/1/summary');
    expect(res.status).toBe(200);
    expect(res.body.campaign.id).toBe(1);
    expect(res.body.branches).toHaveLength(3);

    const london = res.body.branches.find((b: any) => b.branchId === 1);
    expect(london).toBeDefined();
    expect(london.counts.planned).toBe(1980);
    expect(london.counts.skipped_opt_out).toBe(100);
    expect(london.counts.not_scheduled).toBe(120);
    expect(london.firstSendTime).toBeTruthy();
    expect(london.lastSendTime).toBeTruthy();

    expect(res.body.overall.planned).toBe(4640);
    expect(res.body.overall.total).toBe(5000);
  });

  it('GET /campaigns/1/sends supports branch and status filtering and pagination', async () => {
    // 1. Fetch first 10 sends
    const res1 = await request(app).get('/campaigns/1/sends?limit=10');
    expect(res1.status).toBe(200);
    expect(res1.body.sends).toHaveLength(10);
    expect(res1.body.nextCursor).toBeDefined();
    expect(res1.body.total).toBe(5000);

    // 2. Filter by status=skipped_opt_out
    const res2 = await request(app).get('/campaigns/1/sends?status=skipped_opt_out');
    expect(res2.status).toBe(200);
    expect(res2.body.total).toBe(240);
    for (const send of res2.body.sends) {
      expect(send.status).toBe('skipped_opt_out');
      expect(send.scheduledAt).toBeNull();
    }

    // 3. Filter by branchId=2 (Kathmandu)
    const res3 = await request(app).get('/campaigns/1/sends?branchId=2');
    expect(res3.status).toBe(200);
    expect(res3.body.total).toBe(1400);
    for (const send of res3.body.sends) {
      expect(send.branchId).toBe(2);
    }
  });

  it('POST /webhooks/provider processes webhook events and updates database', async () => {
    const send = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
    });

    const res = await request(app).post('/webhooks/provider').send({
      eventId: `evt_api_test_${send.id}`,
      sendId: send.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:00:00Z',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.updated).toBe(true);

    const recheck = await prisma.send.findUniqueOrThrow({ where: { id: send.id } });
    expect(recheck.status).toBe('delivered');
  });

  it('returns 400 on invalid query parameters, invalid IDs, and invalid plan options', async () => {
    const badIdRes = await request(app).get('/campaigns/1abc/summary');
    expect(badIdRes.status).toBe(400);

    const badStatusRes = await request(app).get('/campaigns/1/sends?status=invalid_status');
    expect(badStatusRes.status).toBe(400);

    const badLimitRes = await request(app).get('/campaigns/1/sends?limit=abc');
    expect(badLimitRes.status).toBe(400);

    const badPlanIntervalRes = await request(app).post('/campaigns/1/plan').send({ slotIntervalMinutes: 0 });
    expect(badPlanIntervalRes.status).toBe(400);
  });

  it('returns 404 when campaign or sendId does not exist', async () => {
    const missingCampaignPlan = await request(app).post('/campaigns/9999/plan').send({});
    expect(missingCampaignPlan.status).toBe(404);

    const missingCampaignStream = await request(app).get('/campaigns/9999/stream');
    expect(missingCampaignStream.status).toBe(404);

    const missingSendWebhook = await request(app).post('/webhooks/provider').send({
      eventId: 'evt_missing_send_999999',
      sendId: 999999,
      status: 'delivered',
      occurredAt: '2026-10-23T08:00:00Z',
    });
    expect(missingSendWebhook.status).toBe(404);
  });
});
