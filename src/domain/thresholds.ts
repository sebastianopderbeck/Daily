const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS

export const IDLE_GAP_MS = 15 * MINUTE_MS
export const COMMIT_GROUP_GAP_MS = 5 * MINUTE_MS
export const STALE_REVIEW_MS = 24 * HOUR_MS
export const BIG_PR_FILES = 50
export const AXIS_START_HOUR = 8
export const AXIS_END_HOUR = 20
export const HISTORY_DAYS = 60
export const DAILY_TIMER_SECONDS = 90
export const MIN_TIMELINE_BAR_MS = 5 * MINUTE_MS
export const MAX_BACKFILL_DAYS = 4
export const RUN_LEAD_MINUTES = 5
export const DAILY_GRACE_MS = HOUR_MS
export const MAX_WINDOW_LOOKBACK_DAYS = 7
export const MIN_DAILY_MINUTES = 5
export const MAX_NECESITO = 4
export const DEFAULT_RUN_TIMEOUT_MS = 30_000
export const CLAUDE_TIMEOUT_MS = 2 * MINUTE_MS
export const BUILD_TIMEOUT_MS = 3 * MINUTE_MS
export const MONDAY_TIMEOUT_MS = 30_000
export const MONDAY_ITEMS_PER_QUERY = 100
export const RUN_LOCK_TIMEOUT_MS = 15 * MINUTE_MS
export const RUN_LOCK_POLL_MS = 1_000
export const SLACK_TIMEOUT_MS = 3 * MINUTE_MS

export const MAX_PARALLEL_SCRIPTS = 3
