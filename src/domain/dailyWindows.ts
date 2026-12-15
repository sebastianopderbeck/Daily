import type { DailySchedule, DayFile, DayKey, TimeRange } from './types'
import { addDays } from './days'
import { dailyAtOn, targetDaily } from './schedule'
import { MAX_BACKFILL_DAYS, MAX_WINDOW_LOOKBACK_DAYS, RUN_LEAD_MINUTES } from './thresholds'

const MINUTE_MS = 60_000

export interface WindowStatus {
  day: DayKey
  end: Date
  generatedAt: Date
  hasErrors: boolean
}

export const previousDaily = (schedule: DailySchedule, day: DayKey): DayKey | null =>
  Array.from({ length: MAX_WINDOW_LOOKBACK_DAYS }, (_, offset) => addDays(day, -(offset + 1))).find((candidate) => dailyAtOn(schedule, candidate) !== null) ??
  null

export const dailyWindow = (schedule: DailySchedule, day: DayKey): TimeRange | null => {
  const end = dailyAtOn(schedule, day)
  const previous = previousDaily(schedule, day)
  const start = previous ? dailyAtOn(schedule, previous) : null
  return end && start ? { start, end } : null
}

export const windowStatusOf = (file: DayFile): WindowStatus => ({
  day: file.day,
  end: file.range.end,
  generatedAt: new Date(file.generatedAt),
  hasErrors: file.pullRequests.error !== null || file.monday.error !== null || file.monday.linkedError !== null,
})

const isComplete = (status: WindowStatus | undefined): boolean =>
  status !== undefined && !status.hasErrors && status.generatedAt.getTime() >= status.end.getTime() - RUN_LEAD_MINUTES * MINUTE_MS

const dailiesBefore = (schedule: DailySchedule, day: DayKey, count: number): DayKey[] => {
  if (count === 0) return []
  const previous = previousDaily(schedule, day)
  return previous ? [...dailiesBefore(schedule, previous, count - 1), previous] : []
}

export const windowsToGenerate = ({ schedule, now, existing }: { schedule: DailySchedule; now: Date; existing: WindowStatus[] }): DayKey[] => {
  const target = targetDaily(schedule, now)
  const byDay = new Map(existing.map((status) => [status.day, status]))
  return [...dailiesBefore(schedule, target, MAX_BACKFILL_DAYS).filter((day) => !isComplete(byDay.get(day))), target]
}
