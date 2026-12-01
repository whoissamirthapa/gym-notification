import { describe, it, expect, beforeAll } from 'vitest';
import { DateTime } from 'luxon';
import { generateLocalSlots } from '../src/services/slot-generator.js';
import { planCampaign } from '../src/services/planner.service.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { prisma } from '../src/db/prisma.js';

describe('Slot Generator & Dynamic Campaign Planner', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  it('correctly calculates 1,980 slots for Campaign 1 across 6 active days', () => {
    const slots = generateLocalSlots({
      startDate: '2026-10-23',
      endDate: '2026-10-29',
      allowedDays: [1, 2, 3, 4, 5, 6], // Sun (7) excluded
      sendWindowStart: '09:00:00',
      sendWindowEnd: '20:00:00',
      slotIntervalMinutes: 2,
      timezone: 'Europe/London',
    });

    // 6 days * 330 slots/day = 1,980 slots
    expect(slots.length).toBe(1980);

    // Verify first slot is Friday 23 Oct at 09:00 local (08:00 UTC due to BST)
    const firstSlot = slots[0];
    expect(firstSlot.toISOString()).toBe('2026-10-23T08:00:00.000Z');

    // Verify Monday slot (26 Oct) is 09:00 local (09:00 UTC due to GMT shift on Oct 25)
    // Fri (330) + Sat (330) = 660 slots. Slot 660 is the first slot on Monday!
    const mondayFirstSlot = slots[660];
    expect(mondayFirstSlot.toISOString()).toBe('2026-10-26T09:00:00.000Z');
  });

  it('plans Campaign 1 with exact status counts and handles capacity overflow', async () => {
    const result = await planCampaign(1);

    expect(result.totalSends).toBe(5000);
    expect(result.totalPlanned).toBe(4640);
    expect(result.totalSkippedOptOut).toBe(240);
    expect(result.totalNotScheduled).toBe(120);

    // Check London
    const london = result.branches.find((b) => b.branchId === 1);
    expect(london).toBeDefined();
    expect(london?.total).toBe(2200);
    expect(london?.skippedOptOut).toBe(100);
    expect(london?.planned).toBe(1980);
    expect(london?.notScheduled).toBe(120);

    // Check Kathmandu
    const ktm = result.branches.find((b) => b.branchId === 2);
    expect(ktm).toBeDefined();
    expect(ktm?.total).toBe(1400);
    expect(ktm?.skippedOptOut).toBe(70);
    expect(ktm?.planned).toBe(1330);
    expect(ktm?.notScheduled).toBe(0);

    // Check Sydney
    const syd = result.branches.find((b) => b.branchId === 3);
    expect(syd).toBeDefined();
    expect(syd?.total).toBe(1400);
    expect(syd?.skippedOptOut).toBe(70);
    expect(syd?.planned).toBe(1330);
    expect(syd?.notScheduled).toBe(0);
  });

  it('is completely idempotent when calling plan twice', async () => {
    const result2 = await planCampaign(1);
    expect(result2.totalSends).toBe(5000);
    expect(result2.totalPlanned).toBe(4640);

    const countInDb = await prisma.send.count({ where: { campaignId: 1 } });
    expect(countInDb).toBe(5000);
  });

  it('seeds Campaign 2 with future startDate = current date + 2 days and plans 4,640 sends', async () => {
    const campaign2 = await prisma.campaign.findUniqueOrThrow({ where: { id: 2 } });
    const expectedStart = DateTime.now().plus({ days: 2 }).toISODate();
    const expectedEnd = DateTime.now().plus({ days: 8 }).toISODate();

    expect(campaign2.startDate).toBe(expectedStart);
    expect(campaign2.endDate).toBe(expectedEnd);

    const result = await planCampaign(2);
    expect(result.totalSends).toBe(5000);
    expect(result.totalPlanned).toBe(4640);
    expect(result.totalSkippedOptOut).toBe(240);
    expect(result.totalNotScheduled).toBe(120);
  });
});
