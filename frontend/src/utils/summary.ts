import { BranchSummaryData, CampaignSummaryResponse, SendItem, StatusCounts } from '../types/index';

export function createEmptyStatusCounts(): StatusCounts {
  return {
    planned: 0,
    sent: 0,
    delivered: 0,
    undelivered: 0,
    failed: 0,
    skipped_opt_out: 0,
    not_scheduled: 0,
    total: 0,
  };
}

export function recalculateSummaryFromSends(
  prev: CampaignSummaryResponse,
  sends: Iterable<SendItem>
): CampaignSummaryResponse {
  const newOverall = createEmptyStatusCounts();
  const branchMap = new Map<number, BranchSummaryData>();

  for (const b of prev.branches) {
    branchMap.set(b.branchId, {
      ...b,
      counts: createEmptyStatusCounts(),
    });
  }

  for (const send of sends) {
    newOverall[send.status] = (newOverall[send.status] || 0) + 1;
    newOverall.total += 1;

    const bEntry = branchMap.get(send.branchId);
    if (bEntry) {
      bEntry.counts[send.status] = (bEntry.counts[send.status] || 0) + 1;
      bEntry.counts.total += 1;
    }
  }

  return {
    ...prev,
    branches: Array.from(branchMap.values()),
    overall: newOverall,
  };
}
