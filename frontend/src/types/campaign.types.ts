export type SendStatus =
  | 'planned'
  | 'skipped_opt_out'
  | 'not_scheduled'
  | 'sent'
  | 'delivered'
  | 'undelivered'
  | 'failed';

export interface SendItem {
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

export interface StatusCounts {
  planned: number;
  sent: number;
  delivered: number;
  undelivered: number;
  failed: number;
  skipped_opt_out: number;
  not_scheduled: number;
  total: number;
}

export interface BranchSummaryData {
  branchId: number;
  branchName: string;
  timezone: string;
  counts: StatusCounts;
  firstSendTime: string | null;
  lastSendTime: string | null;
}

export interface CampaignSummaryResponse {
  campaign: {
    id: number;
    name: string;
    startDate: string;
    endDate: string;
  };
  branches: BranchSummaryData[];
  overall: StatusCounts;
}

export type SSEConnectionStatus = 'connected' | 'connecting' | 'disconnected';

export interface LiveSendUpdate {
  sendId: number;
  campaignId: number;
  branchId: number;
  status: SendStatus;
  updatedAt: string;
}

export interface SSEStreamMessage {
  type: 'CONNECTED' | 'STATUS_BATCH';
  campaignId?: number;
  updates?: LiveSendUpdate[];
}
