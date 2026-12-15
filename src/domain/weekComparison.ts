import { addDays, weekdayOf } from './days'
import type { DayFile, DayKey } from './types'
import { averageLeadTimeMs, mergedInWeek } from './weekPullRequests'
import { weekWorkMs } from './weekTime'
import { weekDays } from './weeks'
import type { WeekCoverage } from './weeks'

export interface WeekMetrics {
  workMs: number
  merged: number
  leadTimeMs: number | null
}

const WEEK_DAYS = 7
const DAYS_BEFORE = -7

export const weekMetrics = (files: DayFile[]): WeekMetrics => {
  const merged = mergedInWeek(files)
  return { workMs: weekWorkMs(files), merged: merged.length, leadTimeMs: averageLeadTimeMs(merged) }
}

const comparedDayCount = ({ lastDay, inProgress }: WeekCoverage): number => (inProgress ? ((weekdayOf(lastDay) + 6) % WEEK_DAYS) + 1 : WEEK_DAYS)

export const previousWeekMetrics = (days: Record<DayKey, DayFile>, weekStart: DayKey, coverage: WeekCoverage): WeekMetrics | null => {
  const previousStart = addDays(weekStart, DAYS_BEFORE)
  const wanted = weekDays(previousStart).slice(0, comparedDayCount(coverage))
  const files = wanted.map(({ day }) => days[day])
  const complete = files.every((file): file is DayFile => file !== undefined && file.kind === 'dia')
  return complete ? weekMetrics(files) : null
}
