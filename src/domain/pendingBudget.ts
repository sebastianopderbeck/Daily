import { CLAUDE_TIMEOUT_MS, MIN_CROSS_MS, PENDING_BUDGET_MS } from './thresholds'

export const NO_TIME_TO_CROSS = 'no quedó tiempo para cruzar'

export const crossTimeoutMs = ({ startedAt, now }: { startedAt: Date; now: Date }): number | null => {
  const left = startedAt.getTime() + PENDING_BUDGET_MS - now.getTime()
  return left < MIN_CROSS_MS ? null : Math.min(CLAUDE_TIMEOUT_MS, left)
}
