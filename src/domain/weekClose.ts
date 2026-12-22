import type { DailyTime, DayKey } from './types'
import { addDays, weekdayOf } from './days'
import { parseDailyTime, type AgentRunTime } from './schedule'
import { MAX_BACKFILL_DAYS } from './thresholds'

export const DEFAULT_WEEK_CLOSE: DailyTime = '18:00'
export const WEEK_CLOSE_WEEKDAY = 5

const MINUTES_PER_HOUR = 60

const latest = (a: DayKey, b: DayKey): DayKey => (a > b ? a : b)

export const weekCloseRunTime = (time: DailyTime, leadMinutes = 0): AgentRunTime => {
  const minutes = Math.max(0, (parseDailyTime(time) ?? 0) - leadMinutes)
  return { weekday: WEEK_CLOSE_WEEKDAY, hour: Math.floor(minutes / MINUTES_PER_HOUR), minute: minutes % MINUTES_PER_HOUR }
}

export const isWeekCloseDay = (day: DayKey): boolean => weekdayOf(day) === WEEK_CLOSE_WEEKDAY

export const daysToCloseWeek = ({ today, lastCovered }: { today: DayKey; lastCovered: DayKey | null }): DayKey[] => {
  const earliest = addDays(today, -MAX_BACKFILL_DAYS)
  const start = latest(lastCovered ? addDays(lastCovered, 1) : today, earliest)
  const days: DayKey[] = []
  for (let day = start; day <= today; day = addDays(day, 1)) days.push(day)
  return days.length > 0 ? days : [today]
}
