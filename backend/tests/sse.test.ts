import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import { app } from '../src/app.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { planCampaign } from '../src/services/planner.service.js';
import { prisma } from '../src/db/prisma.js';
import { sseService } from '../src/services/sse.service.js';

function openSseStream(port: number, path: string) {
  const chunks: string[] = [];

  const req = http.request({
    hostname: 'localhost',
    port,
    path,
    method: 'GET',
    headers: { Accept: 'text/event-stream' },
  });

  req.on('response', (res) => {
    res.on('data', (chunk) => {
      chunks.push(chunk.toString());
    });
  });

  req.end();

  return {
    getText: () => chunks.join(''),
    close: () => req.destroy(),
  };
}

describe('In-Memory SSE Stream', () => {
  let server: http.Server;
  let port: number;

  beforeAll(async () => {
    await seedDatabase();
    await planCampaign(1);
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const address = server.address();
    port = typeof address === 'object' && address ? address.port : 3002;
  });

  afterAll(async () => {
    sseService.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('connects and broadcasts batched STATUS_BATCH SSE updates on webhook ingestion', async () => {
    const plannedSend = await prisma.send.findFirstOrThrow({
      where: { campaignId: 1, status: 'planned' },
      orderBy: { id: 'asc' },
    });

    const stream = openSseStream(port, '/campaigns/1/stream');
    await new Promise((r) => setTimeout(r, 150));

    expect(stream.getText()).toContain('"type":"CONNECTED"');

    const res = await fetch(`http://localhost:${port}/webhooks/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: `evt_inmem_sse_${Date.now()}`,
        sendId: plannedSend.id,
        status: 'delivered',
        occurredAt: '2026-10-23T08:00:00Z',
      }),
    });
    expect(res.status).toBe(200);

    await new Promise((r) => setTimeout(r, 250));

    const text = stream.getText();
    stream.close();

    expect(text).toContain('"type":"STATUS_BATCH"');
    expect(text).toContain(`"sendId":${plannedSend.id}`);
    expect(text).toContain('"status":"delivered"');
  });
});
