import { SendStatus } from '@prisma/client';
import { campaignRepository, memberRepository, sendRepository } from '../repositories/index.js';
import { BranchPlanResult, CreateSendInput, PlanOverrides, PlanResult } from '../types/index.js';
import { generateLocalSlots } from './slot-generator.js';

export type { PlanOverrides, PlanResult };

export class CampaignNotFoundError extends Error {
  constructor(campaignId: number) {
    super(`Campaign ${campaignId} not found`);
    this.name = 'CampaignNotFoundError';
  }
}

export async function planCampaign(
  campaignId: number,
  overrides?: PlanOverrides
): Promise<PlanResult> {
  const campaign = await campaignRepository.findByIdWithBranches(campaignId);

  if (!campaign) {
    throw new CampaignNotFoundError(campaignId);
  }

  // Check if plan already exists to ensure idempotency
  const existingSendsCount = await sendRepository.countByCampaign(campaignId);

  if (existingSendsCount > 0) {
    // Return existing plan summary
    return getCampaignPlanSummary(campaignId);
  }

  // Determine effective schedule parameters
  const startDate = overrides?.startDate ?? campaign.startDate;
  const endDate = overrides?.endDate ?? campaign.endDate;
  const allowedDays = overrides?.allowedDays ?? campaign.allowedDays;
  const sendWindowStart = overrides?.sendWindowStart ?? campaign.sendWindowStart;
  const sendWindowEnd = overrides?.sendWindowEnd ?? campaign.sendWindowEnd;
  const slotIntervalMinutes = overrides?.slotIntervalMinutes ?? campaign.slotIntervalMinutes;

  const branchResults: BranchPlanResult[] = [];
  let grandTotalPlanned = 0;
  let grandTotalSkipped = 0;
  let grandTotalNotScheduled = 0;

  // Process each branch
  for (const cb of campaign.branches) {
    const branch = cb.branch;

    // 1. Generate available time slots in the branch's local timezone
    const availableSlots = generateLocalSlots({
      startDate,
      endDate,
      allowedDays,
      sendWindowStart,
      sendWindowEnd,
      slotIntervalMinutes,
      timezone: branch.timezone,
    });

    // 2. Fetch all members of this branch in member id ASC order
    const members = await memberRepository.findByBranchIdOrdered(branch.id);

    const sendsToCreate: CreateSendInput[] = [];

    let slotIdx = 0;
    let branchPlanned = 0;
    let branchSkipped = 0;
    let branchNotScheduled = 0;

    for (const member of members) {
      if (member.smsOptOut) {
        // Opted-out member: status "skipped_opt_out"
        sendsToCreate.push({
          campaignId,
          branchId: branch.id,
          memberId: member.id,
          status: SendStatus.skipped_opt_out,
          scheduledAt: null,
        });
        branchSkipped++;
      } else if (slotIdx < availableSlots.length) {
        // Free slot available: status "planned"
        sendsToCreate.push({
          campaignId,
          branchId: branch.id,
          memberId: member.id,
          status: SendStatus.planned,
          scheduledAt: availableSlots[slotIdx],
        });
        slotIdx++;
        branchPlanned++;
      } else {
        // No free slot before campaign ends: status "not_scheduled"
        sendsToCreate.push({
          campaignId,
          branchId: branch.id,
          memberId: member.id,
          status: SendStatus.not_scheduled,
          scheduledAt: null,
        });
        branchNotScheduled++;
      }
    }

    // Bulk insert with conflict protection
    await sendRepository.createMany(sendsToCreate);

    branchResults.push({
      branchId: branch.id,
      branchName: branch.name,
      planned: branchPlanned,
      skippedOptOut: branchSkipped,
      notScheduled: branchNotScheduled,
      total: members.length,
    });

    grandTotalPlanned += branchPlanned;
    grandTotalSkipped += branchSkipped;
    grandTotalNotScheduled += branchNotScheduled;
  }

  return {
    campaignId,
    totalPlanned: grandTotalPlanned,
    totalSkippedOptOut: grandTotalSkipped,
    totalNotScheduled: grandTotalNotScheduled,
    totalSends: grandTotalPlanned + grandTotalSkipped + grandTotalNotScheduled,
    branches: branchResults,
  };
}

async function getCampaignPlanSummary(campaignId: number): Promise<PlanResult> {
  const campaign = await campaignRepository.findByIdWithBranches(campaignId);
  if (!campaign) {
    throw new Error(`Campaign ${campaignId} not found`);
  }

  const counts = await sendRepository.groupCountsByBranchAndStatus(campaignId);

  const branchMap = new Map<number, { planned: number; skippedOptOut: number; notScheduled: number; total: number }>();

  for (const cb of campaign.branches) {
    branchMap.set(cb.branchId, { planned: 0, skippedOptOut: 0, notScheduled: 0, total: 0 });
  }

  let totalPlanned = 0;
  let totalSkippedOptOut = 0;
  let totalNotScheduled = 0;
  let totalSends = 0;

  for (const item of counts) {
    const entry = branchMap.get(item.branchId);
    const count = item._count._all;
    totalSends += count;
    if (entry) {
      entry.total += count;
      if (item.status === 'planned') {
        entry.planned += count;
        totalPlanned += count;
      } else if (item.status === 'skipped_opt_out') {
        entry.skippedOptOut += count;
        totalSkippedOptOut += count;
      } else if (item.status === 'not_scheduled') {
        entry.notScheduled += count;
        totalNotScheduled += count;
      }
    }
  }

  const branches = campaign.branches.map((cb) => {
    const entry = branchMap.get(cb.branchId)!;
    return {
      branchId: cb.branchId,
      branchName: cb.branch.name,
      ...entry,
    };
  });

  return {
    campaignId,
    totalPlanned,
    totalSkippedOptOut,
    totalNotScheduled,
    totalSends,
    branches,
  };
}
