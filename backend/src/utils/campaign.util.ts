import { SendDto, SendWithRelations, StatusCounts } from '../types/index.js';

/**
 * Parses a route parameter into a strict positive integer, returning null if invalid.
 */
export function parsePositiveId(param: string | string[] | undefined): number | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Extracts a single non-empty string value from an Express query parameter.
 */
export function singleQueryParam(val: unknown): string | undefined {
  if (typeof val === 'string' && val !== '') return val;
  if (Array.isArray(val) && typeof val[0] === 'string' && val[0] !== '') return val[0];
  return undefined;
}

/**
 * Creates a zeroed StatusCounts accumulator across all SendStatus values.
 */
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

/**
 * Maps a Send record with member and branch relations to an ISO-8601 UTC API DTO.
 */
export function mapSendToDto(send: SendWithRelations): SendDto {
  return {
    id: send.id,
    campaignId: send.campaignId,
    memberId: send.memberId,
    memberName: send.member.name,
    phone: send.member.phone,
    branchId: send.branchId,
    branchName: send.branch.name,
    timezone: send.branch.timezone,
    status: send.status,
    scheduledAt: send.scheduledAt ? send.scheduledAt.toISOString() : null,
    createdAt: send.createdAt.toISOString(),
    updatedAt: send.updatedAt.toISOString(),
  };
}
