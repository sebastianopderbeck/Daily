import type { DailySchedule, DailyTime, DayKey } from './types'
import { dayKeyOf, dayRange } from './days'
import { dailyAtOn, parseDailyTime, targetDaily } from './schedule'
import { DUET_PUBLISH_LEAD_MINUTES, DUET_ROUTINE_LEAD_MINUTES } from './thresholds'
import { isWeekCloseDay } from './weekClose'
import { weekStartOf } from './weeks'

const MINUTE_MS = 60_000

export type DuetPublication = { kind: 'ventana'; day: DayKey } | { kind: 'semana'; week: DayKey }

interface Moment {
  publication: DuetPublication
  at: Date
}

export const sessionsFileName = (day: DayKey): string => `daily-sesiones-${day}.json`

export const weekFileName = (week: DayKey): string => `daily-semana-${week}.json`

export const textFileName = (day: DayKey): string => `daily-texto-${day}.json`

const minutesBefore = (date: Date, minutes: number): number => date.getTime() - minutes * MINUTE_MS

const weekCloseAt = (weekClose: DailyTime | null, today: DayKey): Date | null => {
  const minutes = weekClose && isWeekCloseDay(today) ? parseDailyTime(weekClose) : null
  return minutes === null ? null : new Date(dayRange(today).start.getTime() + minutes * MINUTE_MS)
}

const momentsOf = (schedule: DailySchedule, weekClose: DailyTime | null, today: DayKey): Moment[] => {
  const dailyAt = dailyAtOn(schedule, today)
  const closeAt = weekCloseAt(weekClose, today)
  return [
    ...(dailyAt ? [{ publication: { kind: 'ventana', day: today } as const, at: dailyAt }] : []),
    ...(closeAt ? [{ publication: { kind: 'semana', week: weekStartOf(today) } as const, at: closeAt }] : []),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())
}

export const duetPublicationAt = ({
  schedule,
  weekClose,
  now,
  scheduled,
}: {
  schedule: DailySchedule
  weekClose: DailyTime | null
  now: Date
  scheduled: boolean
}): DuetPublication | null => {
  const due = momentsOf(schedule, weekClose, dayKeyOf(now)).filter(({ at }) => minutesBefore(at, DUET_PUBLISH_LEAD_MINUTES) <= now.getTime())
  const current = due.at(-1)
  if (scheduled) return current && now.getTime() < minutesBefore(current.at, DUET_ROUTINE_LEAD_MINUTES) ? current.publication : null
  return current?.publication.kind === 'semana' ? current.publication : { kind: 'ventana', day: targetDaily(schedule, now) }
}
