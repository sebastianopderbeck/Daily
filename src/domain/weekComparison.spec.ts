import { at, pr, sampleDayFile } from './__fixtures__/builders'
import { previousWeekMetrics, weekMetrics } from './weekComparison'
import { weekDays } from './weeks'
import type { WeekCoverage } from './weeks'
import type { DayFile, DayKey } from './types'

const HOUR = 3_600_000
const DAY = 86_400_000

const dayOf = (day: DayKey, activeMs: number, merged: ReturnType<typeof pr>[] = []): DayFile => {
  const base = sampleDayFile({ day })
  return {
    ...base,
    stats: { ...base.stats, activeMs },
    pullRequests: { ...base.pullRequests, open: [], mergedToday: merged },
  }
}

const byDay = (files: DayFile[]): Record<DayKey, DayFile> => Object.fromEntries(files.map((file) => [file.day, file]))

const fullWeek = (weekStart: DayKey, activeMs: number): DayFile[] => weekDays(weekStart).map(({ day }) => dayOf(day, activeMs))

const coverage = (lastDay: DayKey, inProgress: boolean): WeekCoverage => ({ lastDay, until: at('18:00', lastDay), partial: false, inProgress })

describe('weekMetrics', () => {
  it('sums time, counts merged PRs and averages lead time', () => {
    const merged = pr({ number: 1, state: 'MERGED', createdAt: at('10:00', '2026-12-07'), mergedAt: at('10:00', '2026-12-08') })
    const other = pr({ number: 2, state: 'MERGED', createdAt: at('10:00', '2026-12-07'), mergedAt: at('10:00', '2026-12-10') })
    const metrics = weekMetrics([dayOf('2026-12-07', HOUR, [merged]), dayOf('2026-12-08', 2 * HOUR, [other])])
    expect(metrics).toEqual({ workMs: 3 * HOUR, merged: 2, leadTimeMs: 2 * DAY })
  })

  it('has no lead time without merged PRs', () => {
    expect(weekMetrics([dayOf('2026-12-07', HOUR)])).toEqual({ workMs: HOUR, merged: 0, leadTimeMs: null })
  })
})

describe('previousWeekMetrics', () => {
  it('compares Monday to Friday of the previous week while the current one is in progress', () => {
    const previous = fullWeek('2026-11-30', HOUR)
    const metrics = previousWeekMetrics(byDay(previous), '2026-12-07', coverage('2026-12-11', true))
    expect(metrics?.workMs).toBe(5 * HOUR)
  })

  it('returns null when the previous week lacks a day in the range', () => {
    const previous = fullWeek('2026-11-30', HOUR).filter((file) => file.day !== '2026-12-02')
    expect(previousWeekMetrics(byDay(previous), '2026-12-07', coverage('2026-12-11', true))).toBeNull()
  })

  it('uses all seven days when the current week is complete', () => {
    const previous = fullWeek('2026-11-30', HOUR)
    const metrics = previousWeekMetrics(byDay(previous), '2026-12-07', coverage('2026-12-13', false))
    expect(metrics?.workMs).toBe(7 * HOUR)
  })

  it('returns null when a complete week faces a previous week missing the weekend', () => {
    const previous = fullWeek('2026-11-30', HOUR).slice(0, 5)
    expect(previousWeekMetrics(byDay(previous), '2026-12-07', coverage('2026-12-13', false))).toBeNull()
  })

  it('returns null when the day is not a day file', () => {
    const previous = fullWeek('2026-11-30', HOUR).map((file) => (file.day === '2026-12-01' ? { ...file, kind: 'ventana' as const } : file))
    expect(previousWeekMetrics(byDay(previous), '2026-12-07', coverage('2026-12-11', true))).toBeNull()
  })
})
