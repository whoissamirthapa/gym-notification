import { DateTime } from 'luxon';
import { prisma } from '../db/prisma.js';
import { SEED_CONFIG } from '../constants/index.js';

export async function seedDatabase() {
  console.log('--- Starting Seed Script ---');

  // Clean existing data
  await prisma.webhookEvent.deleteMany();
  await prisma.send.deleteMany();
  await prisma.campaignBranch.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.member.deleteMany();
  await prisma.branch.deleteMany();

  // Reset sequences in Postgres
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE branches_id_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE members_id_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE campaigns_id_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE sends_id_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE webhook_events_id_seq RESTART WITH 1`);

  // 1. Create Branches
  const branches = await Promise.all(
    SEED_CONFIG.BRANCHES.map((b) =>
      prisma.branch.create({
        data: {
          id: b.id,
          name: b.name,
          timezone: b.timezone,
        },
      })
    )
  );
  console.log(`Created ${branches.length} branches.`);

  // 2. Create Members
  let totalMembersCreated = 0;
  for (const cfg of SEED_CONFIG.BRANCHES) {
    const membersData = [];
    for (let i = 1; i <= cfg.total; i++) {
      membersData.push({
        branchId: cfg.id,
        name: `Member ${cfg.prefix}-${i.toString().padStart(4, '0')}`,
        phone: `+${cfg.countryCode}7000${i.toString().padStart(5, '0')}`,
        smsOptOut: i <= cfg.optOut,
      });
    }

    for (let c = 0; c < membersData.length; c += SEED_CONFIG.CHUNK_SIZE) {
      await prisma.member.createMany({
        data: membersData.slice(c, c + SEED_CONFIG.CHUNK_SIZE),
      });
    }

    totalMembersCreated += cfg.total;
    console.log(`Branch ${cfg.id}: Inserted ${cfg.total} members (${cfg.optOut} opted out).`);
  }
  console.log(`Total members created: ${totalMembersCreated}.`);

  // 3. Create Campaign 1 (Requirement dates: 2026-10-23 to 2026-10-29)
  const campaign1 = await prisma.campaign.create({
    data: {
      ...SEED_CONFIG.CAMPAIGN,
      allowedDays: [...SEED_CONFIG.CAMPAIGN.allowedDays],
    },
  });

  // 4. Create Campaign 2 (Dynamic future schedule: current date + 2 days, 7-day span)
  const now = DateTime.now();
  const futureStartDate = now.plus({ days: SEED_CONFIG.UPCOMING_CAMPAIGN.startOffsetDays }).toISODate()!;
  const futureEndDate = now
    .plus({ days: SEED_CONFIG.UPCOMING_CAMPAIGN.startOffsetDays + SEED_CONFIG.UPCOMING_CAMPAIGN.durationDays })
    .toISODate()!;

  const campaign2 = await prisma.campaign.create({
    data: {
      id: SEED_CONFIG.UPCOMING_CAMPAIGN.id,
      name: SEED_CONFIG.UPCOMING_CAMPAIGN.name,
      startDate: futureStartDate,
      endDate: futureEndDate,
      allowedDays: [...SEED_CONFIG.UPCOMING_CAMPAIGN.allowedDays],
      sendWindowStart: SEED_CONFIG.UPCOMING_CAMPAIGN.sendWindowStart,
      sendWindowEnd: SEED_CONFIG.UPCOMING_CAMPAIGN.sendWindowEnd,
      slotIntervalMinutes: SEED_CONFIG.UPCOMING_CAMPAIGN.slotIntervalMinutes,
    },
  });

  // Attach all branches to Campaign 1 & Campaign 2
  const campaignBranches = [campaign1.id, campaign2.id].flatMap((campaignId) =>
    SEED_CONFIG.BRANCHES.map((b) => ({
      campaignId,
      branchId: b.id,
    }))
  );

  await prisma.campaignBranch.createMany({
    data: campaignBranches,
  });

  // Sync sequences past explicit IDs so subsequent auto-increment inserts don't collide
  await prisma.$executeRawUnsafe(`SELECT setval('branches_id_seq', (SELECT COALESCE(MAX(id), 1) FROM branches))`);
  await prisma.$executeRawUnsafe(`SELECT setval('campaigns_id_seq', (SELECT COALESCE(MAX(id), 1) FROM campaigns))`);

  console.log(`Created Campaign 1 "${campaign1.name}" (${campaign1.startDate} to ${campaign1.endDate}).`);
  console.log(`Created Campaign 2 "${campaign2.name}" (${campaign2.startDate} to ${campaign2.endDate}).`);
  console.log('--- Seed Completed Successfully ---');
}

// Execute if run directly
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
