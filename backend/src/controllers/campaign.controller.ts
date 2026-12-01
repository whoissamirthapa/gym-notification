import { Request, Response } from 'express';
import { SendStatus } from '@prisma/client';
import * as yup from 'yup';
import { PAGINATION, SSE_CONFIG } from '../constants/index.js';
import { campaignRepository, sendRepository } from '../repositories/index.js';
import { CampaignNotFoundError, planCampaign } from '../services/planner.service.js';
import { sseService } from '../services/sse.service.js';
import {
  createEmptyStatusCounts,
  mapSendToDto,
  parsePositiveId,
  singleQueryParam,
  validateWithSchema,
} from '../utils/index.js';

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

const PlanOverridesSchema = yup
  .object({
    startDate: yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD').optional(),
    endDate: yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD').optional(),
    allowedDays: yup
      .array()
      .of(yup.number().integer().min(1).max(7).required())
      .min(1)
      .optional(),
    sendWindowStart: yup
      .string()
      .matches(/^\d{2}:\d{2}(:\d{2})?$/, 'Must be HH:mm or HH:mm:ss')
      .optional(),
    sendWindowEnd: yup
      .string()
      .matches(/^\d{2}:\d{2}(:\d{2})?$/, 'Must be HH:mm or HH:mm:ss')
      .optional(),
    slotIntervalMinutes: yup.number().integer().min(1).max(1440).optional(),
  })
  .noUnknown(true)
  .strict(true);

const SendsQuerySchema = yup
  .object({
    branchId: yup.string().matches(POSITIVE_INT_REGEX, 'Must be a positive integer').optional(),
    status: yup.mixed<SendStatus>().oneOf(Object.values(SendStatus)).optional(),
    cursor: yup.string().matches(POSITIVE_INT_REGEX, 'Must be a positive integer').optional(),
    limit: yup.string().matches(POSITIVE_INT_REGEX, 'Must be a positive integer').optional(),
  })
  .strict(true);

export async function handlePlanCampaign(req: Request, res: Response): Promise<void> {
  try {
    const campaignId = parsePositiveId(req.params.id);
    if (!campaignId) {
      res.status(400).json({ error: 'Invalid campaign ID' });
      return;
    }

    const validation = validateWithSchema(PlanOverridesSchema, req.body ?? {});
    if (!validation.success) {
      res.status(400).json({ error: 'Invalid plan options', details: validation.errors });
      return;
    }

    const { startDate, endDate } = validation.data;
    if (startDate && endDate && endDate < startDate) {
      res.status(400).json({ error: 'endDate must be on or after startDate' });
      return;
    }

    const result = await planCampaign(campaignId, validation.data);
    res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof CampaignNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    console.error('Plan error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal server error' });
  }
}

export async function handleGetCampaignSummary(req: Request, res: Response): Promise<void> {
  try {
    const campaignId = parsePositiveId(req.params.id);
    if (!campaignId) {
      res.status(400).json({ error: 'Invalid campaign ID' });
      return;
    }

    const campaign = await campaignRepository.findByIdWithBranches(campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    const [groupCounts, timeRanges] = await Promise.all([
      sendRepository.groupCountsByBranchAndStatus(campaignId),
      sendRepository.getScheduledTimeRangeByBranch(campaignId),
    ]);

    const timeRangeMap = new Map<number, { min: Date | null; max: Date | null }>();
    for (const tr of timeRanges) {
      timeRangeMap.set(tr.branchId, { min: tr._min.scheduledAt, max: tr._max.scheduledAt });
    }

    const overallCounts = createEmptyStatusCounts();

    const branchSummaries = campaign.branches.map((cb) => {
      const b = cb.branch;
      const counts = createEmptyStatusCounts();

      for (const item of groupCounts) {
        if (item.branchId === b.id) {
          const c = item._count._all;
          counts[item.status] = c;
          counts.total += c;
          overallCounts[item.status] += c;
          overallCounts.total += c;
        }
      }

      const tr = timeRangeMap.get(b.id);

      return {
        branchId: b.id,
        branchName: b.name,
        timezone: b.timezone,
        counts,
        firstSendTime: tr?.min ? tr.min.toISOString() : null,
        lastSendTime: tr?.max ? tr.max.toISOString() : null,
      };
    });

    res.status(200).json({
      campaign: {
        id: campaign.id,
        name: campaign.name,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
      },
      branches: branchSummaries,
      overall: overallCounts,
    });
  } catch (err: unknown) {
    console.error('Summary error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal server error' });
  }
}

export async function handleGetCampaignSends(req: Request, res: Response): Promise<void> {
  try {
    const campaignId = parsePositiveId(req.params.id);
    if (!campaignId) {
      res.status(400).json({ error: 'Invalid campaign ID' });
      return;
    }

    const queryValidation = validateWithSchema(SendsQuerySchema, {
      branchId: singleQueryParam(req.query.branchId),
      status: singleQueryParam(req.query.status),
      cursor: singleQueryParam(req.query.cursor),
      limit: singleQueryParam(req.query.limit),
    });

    if (!queryValidation.success) {
      res.status(400).json({ error: 'Invalid query parameters', details: queryValidation.errors });
      return;
    }

    const branchId = queryValidation.data.branchId ? Number(queryValidation.data.branchId) : undefined;
    const status = queryValidation.data.status;
    const cursor = queryValidation.data.cursor ? Number(queryValidation.data.cursor) : undefined;
    const limit = queryValidation.data.limit
      ? Math.min(Number(queryValidation.data.limit), PAGINATION.MAX_LIMIT)
      : PAGINATION.DEFAULT_LIMIT;

    const { items: pageSends, nextCursor, total: totalMatching } = await sendRepository.findPaginated({
      campaignId,
      branchId,
      status,
      cursor,
      limit,
    });

    res.status(200).json({
      sends: pageSends.map(mapSendToDto),
      nextCursor,
      total: totalMatching,
    });
  } catch (err: unknown) {
    console.error('Sends query error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal server error' });
  }
}

export async function handleCampaignStream(req: Request, res: Response): Promise<void> {
  try {
    const campaignId = parsePositiveId(req.params.id);
    if (!campaignId) {
      res.status(400).json({ error: 'Invalid campaign ID' });
      return;
    }

    const campaign = await campaignRepository.findByIdWithBranches(campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    res.writeHead(200, SSE_CONFIG.HEADERS);

    const unregister = sseService.registerClient(campaignId, res);

    req.on('close', () => {
      unregister();
    });
  } catch (err: unknown) {
    console.error('Stream error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Internal server error' });
    }
  }
}
