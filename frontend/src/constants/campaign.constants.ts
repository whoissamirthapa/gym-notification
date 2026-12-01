import { SendStatus } from '../types/index';

export const CAMPAIGN_ID = 1;
export const DEFAULT_FETCH_LIMIT = 5000;
export const ACTION_FEEDBACK_TIMEOUT_MS = 3000;

export const TABLE_VIRTUALIZER_CONFIG = {
  ROW_HEIGHT_PX: 48,
  OVERSCAN: 15,
} as const;

export const STATUS_BADGE_STYLES: Record<SendStatus, { bg: string; text: string; border: string }> = {
  planned: { bg: 'bg-blue-950/60', text: 'text-blue-300', border: 'border-blue-700/60' },
  sent: { bg: 'bg-amber-950/60', text: 'text-amber-300', border: 'border-amber-700/60' },
  delivered: { bg: 'bg-emerald-950/60', text: 'text-emerald-300', border: 'border-emerald-700/60' },
  undelivered: { bg: 'bg-orange-950/60', text: 'text-orange-300', border: 'border-orange-700/60' },
  failed: { bg: 'bg-red-950/60', text: 'text-red-300', border: 'border-red-700/60' },
  skipped_opt_out: { bg: 'bg-slate-800', text: 'text-slate-400', border: 'border-slate-700' },
  not_scheduled: { bg: 'bg-purple-950/60', text: 'text-purple-300', border: 'border-purple-700/60' },
};

export const BRANCH_FILTER_OPTIONS = [
  { value: 'all', label: 'All Branches' },
  { value: '1', label: 'London Central' },
  { value: '2', label: 'Kathmandu Durbar' },
  { value: '3', label: 'Sydney Harbour' },
] as const;

export const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'planned', label: 'Planned' },
  { value: 'sent', label: 'Sent' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'undelivered', label: 'Undelivered' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped_opt_out', label: 'Skipped (Opt-out)' },
  { value: 'not_scheduled', label: 'Not Scheduled' },
] as const;
