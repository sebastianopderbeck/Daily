import { crossTimeoutMs, NO_TIME_TO_CROSS } from './pendingBudget'
import { CLAUDE_TIMEOUT_MS, PENDING_BUDGET_MS } from './thresholds'

const startedAt = new Date('2026-12-21T13:55:00.000Z')
const after = (ms: number): Date => new Date(startedAt.getTime() + ms)

describe('crossTimeoutMs', () => {
  it('gives the cross-check its usual timeout when there is time left', () => {
    expect(crossTimeoutMs({ startedAt, now: startedAt })).toBe(CLAUDE_TIMEOUT_MS)
  })

  it('gives the cross-check only what is left of the budget', () => {
    expect(PENDING_BUDGET_MS).toBe(4 * 60_000)
    expect(crossTimeoutMs({ startedAt, now: after(3 * 60_000) })).toBe(60_000)
    expect(crossTimeoutMs({ startedAt, now: after(PENDING_BUDGET_MS - 20_000) })).toBe(20_000)
  })

  it('skips the cross-check when less than 20 seconds are left', () => {
    expect(crossTimeoutMs({ startedAt, now: after(PENDING_BUDGET_MS - 19_999) })).toBeNull()
    expect(crossTimeoutMs({ startedAt, now: after(PENDING_BUDGET_MS + 60_000) })).toBeNull()
  })
})

describe('NO_TIME_TO_CROSS', () => {
  it('explains why the cross-check did not run', () => {
    expect(NO_TIME_TO_CROSS).toBe('no quedó tiempo para cruzar')
  })
})
