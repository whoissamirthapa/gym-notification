import { SendStatus } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { CreateSendInput, FindPaginatedSendsParams, WebhookEventStatus } from '../types/index.js';

export type { CreateSendInput, FindPaginatedSendsParams };

export const sendRepository = {
  /**
   * Count total send records belonging to a campaign.
   */
  async countByCampaign(campaignId: number): Promise<number> {
    return prisma.send.count({
      where: { campaignId },
    });
  },

  /**
   * Bulk-insert planned/skipped/unscheduled sends, ignoring duplicate campaign+member pairs.
   */
  async createMany(data: CreateSendInput[]): Promise<void> {
    await prisma.send.createMany({
      data,
      skipDuplicates: true,
    });
  },

  /**
   * Aggregate send counts grouped by branchId and status for a campaign.
   */
  async groupCountsByBranchAndStatus(campaignId: number) {
    return prisma.send.groupBy({
      by: ['branchId', 'status'],
      where: { campaignId },
      _count: { _all: true },
    });
  },

  /**
   * Compute earliest and latest scheduledAt timestamps per branch for a campaign.
   */
  async getScheduledTimeRangeByBranch(campaignId: number) {
    return prisma.send.groupBy({
      by: ['branchId'],
      where: {
        campaignId,
        scheduledAt: { not: null },
      },
      _min: { scheduledAt: true },
      _max: { scheduledAt: true },
    });
  },

  /**
   * Keyset-paginated query for sends with optional branch and status filters.
   */
  async findPaginated({ campaignId, branchId, status, cursor, limit }: FindPaginatedSendsParams) {
    const whereClause: {
      campaignId: number;
      branchId?: number;
      status?: SendStatus;
    } = { campaignId };

    if (branchId && !isNaN(branchId)) whereClause.branchId = branchId;
    if (status) whereClause.status = status;

    const [total, rows] = await Promise.all([
      prisma.send.count({ where: whereClause }),
      prisma.send.findMany({
        where: whereClause,
        take: limit + 1,
        skip: cursor ? 1 : 0,
        cursor: cursor ? { id: cursor } : undefined,
        orderBy: { id: 'asc' },
        include: {
          member: { select: { id: true, name: true, phone: true, smsOptOut: true } },
          branch: { select: { id: true, name: true, timezone: true } },
        },
      }),
    ]);

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? items[items.length - 1].id : null;

    return { items, nextCursor, total };
  },

  /**
   * Atomically advance a send's status in PostgreSQL while preventing backward or terminal transitions.
   */
  async transitionStatusAtomically(
    sendId: number,
    status: WebhookEventStatus
  ): Promise<boolean> {
    const updatedRows = await prisma.$executeRaw`
      UPDATE sends
      SET status = ${status}::"SendStatus", updated_at = NOW()
      WHERE id = ${sendId}
        AND status NOT IN ('delivered', 'undelivered', 'failed', 'skipped_opt_out', 'not_scheduled')
        AND (
          (${status} IN ('delivered', 'undelivered', 'failed')) OR
          (${status} = 'sent' AND status = 'planned')
        );
    `;

    return updatedRows > 0;
  },

  /**
   * Fetch minimal send fields needed to emit an SSE live update.
   */
  async findByIdForStream(sendId: number) {
    return prisma.send.findUnique({
      where: { id: sendId },
      select: { id: true, campaignId: true, branchId: true, status: true, updatedAt: true },
    });
  },

  /**
   * Fetch all planned sends for a campaign (used by the webhook simulator).
   */
  async findPlannedByCampaign(campaignId: number) {
    return prisma.send.findMany({
      where: { campaignId, status: 'planned' },
      select: { id: true, scheduledAt: true },
    });
  },
};
