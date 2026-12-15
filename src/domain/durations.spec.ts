import { formatCount, formatCountdown, formatDuration, formatSessionDuration, formatSpan, formatTimeRange, timeAgo } from './durations'
import { at } from './__fixtures__/builders'

describe('formatDuration', () => {
  it('uses hours and minutes', () => {
    expect(formatDuration(6 * 3_600_000 + 40 * 60_000)).toBe('6 h 40 m')
    expect(formatDuration(40 * 60_000)).toBe('40 m')
    expect(formatDuration(2 * 3_600_000)).toBe('2 h')
  })
})

describe('formatSessionDuration', () => {
  it('says less than a minute instead of zero', () => {
    expect(formatSessionDuration(20_000)).toBe('menos de 1 m')
  })

  it('reads like any other duration from half a minute on', () => {
    expect(formatSessionDuration(2 * 60_000)).toBe('2 m')
    expect(formatSessionDuration(90 * 60_000)).toBe('1 h 30 m')
  })
})

describe('timeAgo', () => {
  const now = at('10:55', '2026-12-14')

  it('moves from minutes to hours to days', () => {
    expect(timeAgo(at('10:40', '2026-12-14'), now)).toBe('hace 15 min')
    expect(timeAgo(at('16:55', '2026-12-13'), now)).toBe('hace 18 h')
    expect(timeAgo(at('10:55', '2026-12-11'), now)).toBe('hace 3 días')
  })
})

describe('formatTimeRange', () => {
  it('joins local times with an en dash', () => {
    expect(formatTimeRange(at('16:02'), at('17:25'))).toBe('16:02–17:25')
  })
})

describe('formatCount', () => {
  it('groups thousands the Argentine way', () => {
    expect(formatCount(1779)).toBe('1.779')
  })
})

describe('formatCountdown', () => {
  it('uses m:ss', () => {
    expect(formatCountdown(90)).toBe('1:30')
    expect(formatCountdown(60)).toBe('1:00')
    expect(formatCountdown(5)).toBe('0:05')
    expect(formatCountdown(-3)).toBe('0:00')
  })
})

describe('formatSpan', () => {
  it('shows only the times within a day', () => {
    expect(formatSpan(at('16:02'), at('17:25'))).toBe('16:02–17:25')
  })

  it('names the days of a span across days', () => {
    expect(formatSpan(at('16:02', '2026-12-10'), at('10:40', '2026-12-14'))).toBe('Jue 10 16:02–Lun 14 10:40')
  })
})
