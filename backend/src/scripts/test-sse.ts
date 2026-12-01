import { app } from '../app.js';
import { prisma } from '../db/prisma.js';
import http from 'http';

async function testLiveSSE() {
  console.log('\n--- Testing Live Server-Sent Events (SSE) Stream ---');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3001, () => resolve()));
  console.log('Test server listening on port 3001');

  // Ensure campaign 1 is planned
  const { planCampaign } = await import('../services/planner.service.js');
  await planCampaign(1);

  // Find a planned send
  const send = await prisma.send.findFirstOrThrow({
    where: { campaignId: 1, status: 'planned' },
  });

  let sseConnected = false;
  let sseBatchReceived = false;
  let receivedData: any = null;

  // Open SSE stream client
  const sseReq = http.request(
    {
      hostname: 'localhost',
      port: 3001,
      path: '/campaigns/1/stream',
      method: 'GET',
      headers: { Accept: 'text/event-stream' },
    },
    (res) => {
      res.on('data', (chunk) => {
        const text = chunk.toString();

        if (text.includes('"type":"CONNECTED"')) {
          sseConnected = true;
          console.log('✅ SSE Connected handshake received');
        }

        if (text.includes('"type":"STATUS_BATCH"')) {
          sseBatchReceived = true;
          const match = text.match(/data:\s*({.*})/);
          if (match) {
            receivedData = JSON.parse(match[1]);
          }
          console.log('✅ SSE STATUS_BATCH chunk received over wire:', match ? match[1].slice(0, 100) + '...' : text);
        }
      });
    }
  );

  sseReq.end();

  // Wait 200ms for connection
  await new Promise((r) => setTimeout(r, 200));

  // Fire a webhook to trigger SSE broadcast
  const postRes = await fetch('http://localhost:3001/webhooks/provider', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventId: `evt_sse_verify_${Date.now()}`,
      sendId: send.id,
      status: 'delivered',
      occurredAt: '2026-10-23T08:00:00Z',
    }),
  });

  if (!postRes.ok) throw new Error('Webhook post failed');

  // Wait 300ms for 100ms SSE sliding buffer flush
  await new Promise((r) => setTimeout(r, 300));

  sseReq.destroy();
  await new Promise<void>((resolve) => server.close(() => resolve()));

  if (!sseConnected) {
    throw new Error('SSE initial CONNECTED event was not received');
  }
  if (!sseBatchReceived || !receivedData) {
    throw new Error('SSE STATUS_BATCH update was not broadcasted to connected client');
  }

  const update = receivedData.updates.find((u: any) => u.sendId === send.id);
  if (!update || update.status !== 'delivered') {
    throw new Error(`SSE update did not contain correct status: ${JSON.stringify(receivedData)}`);
  }

  const { sseService } = await import('../services/sse.service.js');
  sseService.destroy();

  console.log('✅ PASSED: Real-time SSE stream receives batched status updates over live HTTP socket!\n');
  process.exit(0);
}

testLiveSSE()
  .catch((err) => {
    console.error('❌ SSE Live Test Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
