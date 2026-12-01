import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { InsertRawWebhookEventInput } from '../types/index.js';

export type { InsertRawWebhookEventInput };

export class SendNotFoundError extends Error {
  constructor(sendId: number) {
    super(`Send ${sendId} not found`);
    this.name = 'SendNotFoundError';
  }
}

function isForeignKeyViolation(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (err.code === 'P2003') return true;
  if (err.code === 'P2010') {
    const meta = err.meta as
      | {
          code?: string;
          driverAdapterError?: { cause?: { kind?: string } };
        }
      | undefined;
    if (meta?.code === '23503') return true;
    if (meta?.driverAdapterError?.cause?.kind === 'ForeignKeyConstraintViolation') return true;
  }
  return false;
}

export const webhookEventRepository = {
  /**
   * Persist a raw webhook event idempotently using PostgreSQL ON CONFLICT DO NOTHING.
   * Returns true if the event was newly inserted, false if it was a duplicate eventId.
   */
  async insertRawIdempotent({
    eventId,
    sendId,
    status,
    occurredAt,
  }: InsertRawWebhookEventInput): Promise<boolean> {
    try {
      const insertedRows = await prisma.$executeRaw`
        INSERT INTO webhook_events (event_id, send_id, status, occurred_at, received_at)
        VALUES (${eventId}, ${sendId}, ${status}, ${occurredAt}, NOW())
        ON CONFLICT (event_id) DO NOTHING;
      `;

      return insertedRows > 0;
    } catch (err: unknown) {
      if (isForeignKeyViolation(err)) {
        throw new SendNotFoundError(sendId);
      }
      throw err;
    }
  },
};
