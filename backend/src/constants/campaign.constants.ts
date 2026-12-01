export const DEFAULT_CAMPAIGN_ID = 1;

export const PAGINATION = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 5000,
} as const;

export const DEFAULT_SCHEDULE = {
  START_DATE: '2026-10-23',
  END_DATE: '2026-10-29',
  ALLOWED_DAYS: [1, 2, 3, 4, 5, 6] as number[],
  SEND_WINDOW_START: '09:00:00',
  SEND_WINDOW_END: '20:00:00',
  SLOT_INTERVAL_MINUTES: 2,
} as const;

export const SEED_CONFIG = {
  CHUNK_SIZE: 1000,
  CAMPAIGN: {
    id: 1,
    name: 'Win-back October',
    startDate: DEFAULT_SCHEDULE.START_DATE,
    endDate: DEFAULT_SCHEDULE.END_DATE,
    allowedDays: DEFAULT_SCHEDULE.ALLOWED_DAYS,
    sendWindowStart: DEFAULT_SCHEDULE.SEND_WINDOW_START,
    sendWindowEnd: DEFAULT_SCHEDULE.SEND_WINDOW_END,
    slotIntervalMinutes: DEFAULT_SCHEDULE.SLOT_INTERVAL_MINUTES,
  },
  UPCOMING_CAMPAIGN: {
    id: 2,
    name: 'Upcoming Retention',
    startOffsetDays: 2,
    durationDays: 6, // 7 calendar days inclusive (start + 6 days)
    allowedDays: DEFAULT_SCHEDULE.ALLOWED_DAYS,
    sendWindowStart: DEFAULT_SCHEDULE.SEND_WINDOW_START,
    sendWindowEnd: DEFAULT_SCHEDULE.SEND_WINDOW_END,
    slotIntervalMinutes: DEFAULT_SCHEDULE.SLOT_INTERVAL_MINUTES,
  },
  BRANCHES: [
    { id: 1, name: 'London Central', timezone: 'Europe/London', total: 2200, optOut: 100, prefix: 'LON', countryCode: '44' },
    { id: 2, name: 'Kathmandu Durbar', timezone: 'Asia/Kathmandu', total: 1400, optOut: 70, prefix: 'KTM', countryCode: '977' },
    { id: 3, name: 'Sydney Harbour', timezone: 'Australia/Sydney', total: 1400, optOut: 70, prefix: 'SYD', countryCode: '61' },
  ],
} as const;

export const WEBHOOK_EVENT_STATUSES = ['sent', 'delivered', 'undelivered', 'failed'] as const;

export const SSE_CONFIG = {
  FLUSH_INTERVAL_MS: 100,
  HEADERS: {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  },
} as const;

export const SIMULATOR_CONFIG = {
  CONCURRENCY: 50,
  PROGRESS_LOG_STEP: 500,
  FINAL_EVENT_DELAY_MS: 60_000,
  MIN_DUPLICATES: 1,
  MAX_DUPLICATES: 3,
  THRESHOLDS: {
    DELIVERED: 0.85,
    UNDELIVERED: 0.95,
  },
} as const;
