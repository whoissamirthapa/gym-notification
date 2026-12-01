import { Response } from 'express';
import { SSE_CONFIG } from '../constants/index.js';
import { StatusUpdatePayload } from '../types/index.js';

export type { StatusUpdatePayload };

class SSEService {
  private clients: Map<number, Set<Response>> = new Map();
  private updateBuffer: Map<number, StatusUpdatePayload[]> = new Map();
  private flushInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Flush buffered updates every 100ms (10 updates/sec to clients, batching bursts of 50/sec)
    this.flushInterval = setInterval(() => this.flush(), SSE_CONFIG.FLUSH_INTERVAL_MS);
    this.flushInterval.unref();
  }

  public registerClient(campaignId: number, res: Response): () => void {
    if (!this.clients.has(campaignId)) {
      this.clients.set(campaignId, new Set());
    }
    const clientSet = this.clients.get(campaignId)!;
    clientSet.add(res);

    // Initial greeting / ping
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', campaignId })}\n\n`);

    // Return unregister callback
    return () => {
      clientSet.delete(res);
      if (clientSet.size === 0) {
        this.clients.delete(campaignId);
      }
    };
  }

  public enqueueUpdate(update: StatusUpdatePayload): void {
    if (!this.updateBuffer.has(update.campaignId)) {
      this.updateBuffer.set(update.campaignId, []);
    }
    this.updateBuffer.get(update.campaignId)!.push(update);
  }

  private flush(): void {
    for (const [campaignId, updates] of this.updateBuffer.entries()) {
      if (updates.length === 0) continue;

      const clientSet = this.clients.get(campaignId);
      if (clientSet && clientSet.size > 0) {
        const payload = `data: ${JSON.stringify({ type: 'STATUS_BATCH', updates })}\n\n`;
        for (const client of clientSet) {
          try {
            client.write(payload);
          } catch {
            clientSet.delete(client);
          }
        }
      }
      this.updateBuffer.set(campaignId, []);
    }
  }

  public destroy(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
  }
}

export const sseService = new SSEService();
