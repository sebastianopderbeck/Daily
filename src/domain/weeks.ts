import { addDays, dayRange, weekdayOf } from './days'
import type { DayFile, DayKey } from './types'

export const WEEKDAY_IDS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const

export type WeekdayId = (typeof WEEKDAY_IDS)[number]

export interface WeekDay {
  id: WeekdayId
  day: DayKey
  isWeekend: boolean
}

export interface WeekCoverage {
  lastDay: DayKey
  until: Date
  partial: boolean
  inProgress: boolean
}

const SUNDAY = 0

export const weekStartOf = (day: DayKey): DayKey => addDays(day, -((weekdayOf(day) + 6) % 7))

export const weekDays = (weekStart: DayKey): WeekDay[] => WEEKDAY_IDS.map((id, index) => ({ id, day: addDays(weekStart, index), isWeekend: index >= 5 }))

const dayFilesOf = (days: Record<DayKey, DayFile>): DayFile[] => Object.values(days).filter((file) => file.kind === 'dia')

export const filesOfWeek = (days: Record<DayKey, DayFile>, weekStart: DayKey): DayFile[] => {
  const weekEnd = addDays(weekStart, 6)
  return dayFilesOf(days)
    .filter((file) => file.day >= weekStart && file.day <= weekEnd)
    .sort((a, b) => a.day.localeCompare(b.day))
}

export const navigableWeeks = (days: Record<DayKey, DayFile>): DayKey[] => [...new Set(Object.values(days).map((file) => weekStartOf(file.day)))].sort()

export const weekCoverage = (files: DayFile[]): WeekCoverage | null => {
  const last = [...files].sort((a, b) => a.day.localeCompare(b.day)).at(-1)
  if (!last) return null
  const until = last.range.end
  const partial = until < dayRange(last.day).end
  return { lastDay: last.day, until, partial, inProgress: partial || weekdayOf(last.day) !== SUNDAY }
}
