import { SendStatus } from '@prisma/client';
import { WEBHOOK_EVENT_STATUSES } from '../constants/index.js';

export interface SlotConfig {
  startDate: string;         // 'YYYY-MM-DD'
  endDate: string;           // 'YYYY-MM-DD'
  allowedDays: number[];     // ISO weekdays: 1 (Mon) to 7 (Sun)
  sendWindowStart: string;   // 'HH:mm' or 'HH:mm:ss'
  sendWindowEnd: string;     // 'HH:mm' or 'HH:mm:ss'
  slotIntervalMinutes: number;
  timezone: string;          // IANA timezone e.g. 'Europe/London'
}

export interface PlanOverrides {
  startDate?: string;
  endDate?: string;
  allowedDays?: number[];
  sendWindowStart?: string;
  sendWindowEnd?: string;
  slotIntervalMinutes?: number;
}

export interface BranchPlanResult {
  branchId: number;
  branchName: string;
  planned: number;
  skippedOptOut: number;
  notScheduled: number;
  total: number;
}

export interface PlanResult {
  campaignId: number;
  totalPlanned: number;
  totalSkippedOptOut: number;
  totalNotScheduled: number;
  totalSends: number;
  branches: BranchPlanResult[];
}

export type StatusCounts = Record<SendStatus | 'total', number>;

export interface CreateSendInput {
  campaignId: number;
  branchId: number;
  memberId: number;
  status: SendStatus;
  scheduledAt: Date | null;
}

export interface FindPaginatedSendsParams {
  campaignId: number;
  branchId?: number;
  status?: SendStatus;
  cursor?: number;
  limit: number;
}

export interface SendWithRelations {
  id: number;
  campaignId: number;
  memberId: number;
  branchId: number;
  status: SendStatus;
  scheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  member: { id: number; name: string; phone: string; smsOptOut: boolean };
  branch: { id: number; name: string; timezone: string };
}

export interface SendDto {
  id: number;
  campaignId: number;
  memberId: number;
  memberName: string;
  phone: string;
  branchId: number;
  branchName: string;
  timezone: string;
  status: SendStatus;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type WebhookEventStatus = (typeof WEBHOOK_EVENT_STATUSES)[number];

export interface WebhookProcessResult {
  success: boolean;
  duplicate: boolean;
  updated: boolean;
}

export interface StatusUpdatePayload {
  sendId: number;
  campaignId: number;
  branchId: number;
  status: string;
  updatedAt: string;
}

export interface InsertRawWebhookEventInput {
  eventId: string;
  sendId: number;
  status: string;
  occurredAt: Date;
}
