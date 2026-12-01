import { DEFAULT_CAMPAIGN_ID, SIMULATOR_CONFIG } from '../constants/index.js';
import { prisma } from '../db/prisma.js';
import { sendRepository } from '../repositories/index.js';
import { WebhookEventPayload } from '../services/webhook.service.js';
import { getRandomInt, shuffleArray } from '../utils/index.js';

function pickFinalStatus(): 'delivered' | 'undelivered' | 'failed' {
  const roll = Math.random();
  if (roll < SIMULATOR_CONFIG.THRESHOLDS.DELIVERED) return 'delivered';
  if (roll < SIMULATOR_CONFIG.THRESHOLDS.UNDELIVERED) return 'undelivered';
  return 'failed';
}

async function runSimulator() {
  const campaignId = parseInt(process.argv[2] || String(DEFAULT_CAMPAIGN_ID), 10);
  const apiUrl = process.env.API_URL || 'http://localhost:3000';
  const concurrency = SIMULATOR_CONFIG.CONCURRENCY;

  console.log(`\n========================================`);
  console.log(`  SMS Webhook Simulator Starting`);
  console.log(`  Target API: ${apiUrl}`);
  console.log(`  Target Campaign: ${campaignId}`);
  console.log(`  Concurrency: ${concurrency} parallel requests`);
  console.log(`========================================\n`);

  // 1. Fetch all planned sends
  const plannedSends = await sendRepository.findPlannedByCampaign(campaignId);

  if (plannedSends.length === 0) {
    console.error(
      `No 'planned' sends found for campaign ${campaignId}. Did you run 'npm run seed' and plan the campaign?`
    );
    process.exit(1);
  }

  console.log(`Found ${plannedSends.length} planned sends. Generating events...`);

  // 2. Generate events
  const eventPool: WebhookEventPayload[] = [];

  for (const send of plannedSends) {
    const scheduledTime = send.scheduledAt ? send.scheduledAt.getTime() : Date.now();

    const sentEvent: WebhookEventPayload = {
      eventId: `evt_sent_${send.id}`,
      sendId: send.id,
      status: 'sent',
      occurredAt: new Date(scheduledTime).toISOString(),
    };

    const finalEvent: WebhookEventPayload = {
      eventId: `evt_final_${send.id}`,
      sendId: send.id,
      status: pickFinalStatus(),
      occurredAt: new Date(scheduledTime + SIMULATOR_CONFIG.FINAL_EVENT_DELAY_MS).toISOString(),
    };

    const sentDups = getRandomInt(SIMULATOR_CONFIG.MIN_DUPLICATES, SIMULATOR_CONFIG.MAX_DUPLICATES);
    for (let i = 0; i < sentDups; i++) {
      eventPool.push(sentEvent);
    }

    const finalDups = getRandomInt(SIMULATOR_CONFIG.MIN_DUPLICATES, SIMULATOR_CONFIG.MAX_DUPLICATES);
    for (let i = 0; i < finalDups; i++) {
      eventPool.push(finalEvent);
    }
  }

  console.log(`Generated ${eventPool.length} total events (including 1-3x duplicates).`);
  console.log(`Shuffling all events uniformly...`);
  const shuffledEvents = shuffleArray(eventPool);

  console.log(`Dispatching ${shuffledEvents.length} events with ${concurrency} parallel requests...\n`);

  const startTime = Date.now();
  let completedCount = 0;
  let successCount = 0;
  let errorCount = 0;
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < shuffledEvents.length) {
      const idx = currentIndex++;
      const payload = shuffledEvents[idx];

      try {
        const response = await fetch(`${apiUrl}/webhooks/provider`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          successCount++;
        } else {
          errorCount++;
        }
      } catch {
        errorCount++;
      } finally {
        completedCount++;
        if (
          completedCount % SIMULATOR_CONFIG.PROGRESS_LOG_STEP === 0 ||
          completedCount === shuffledEvents.length
        ) {
          const elapsedSec = (Date.now() - startTime) / 1000;
          const rate = (completedCount / elapsedSec).toFixed(1);
          process.stdout.write(
            `\rProgress: ${completedCount}/${shuffledEvents.length} (${((completedCount / shuffledEvents.length) * 100).toFixed(1)}%) | Rate: ${rate} req/s | Success: ${successCount} | Errors: ${errorCount}`
          );
        }
      }
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);

  const totalTimeSec = ((Date.now() - startTime) / 1000).toFixed(2);
  const avgThroughput = (shuffledEvents.length / parseFloat(totalTimeSec)).toFixed(1);

  console.log(`\n\n========================================`);
  console.log(`  Simulation Completed!`);
  console.log(`  Total Events Sent: ${shuffledEvents.length}`);
  console.log(`  Success HTTP 200:  ${successCount}`);
  console.log(`  Errors:            ${errorCount}`);
  console.log(`  Total Duration:    ${totalTimeSec} seconds`);
  console.log(`  Avg Throughput:    ${avgThroughput} requests/second`);
  console.log(`========================================\n`);

  await prisma.$disconnect();
}

runSimulator().catch((err) => {
  console.error('Simulator fatal error:', err);
  process.exit(1);
});
