import type { DayKey, TimeRange } from './types'
import { fromLocalParts, toLocal } from './timezone'
import { MAX_BACKFILL_DAYS } from './thresholds'

const pad = (value: number): string => String(value).padStart(2, '0')

const parseDay = (day: DayKey): [number, number, number] => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return [year, month, date]
}

export const dayKeyOf = (date: Date): DayKey => {
  const local = toLocal(date)
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`
}

export const dayRange = (day: DayKey): TimeRange => {
  const [year, month, date] = parseDay(day)
  return { start: fromLocalParts(year, month, date), end: fromLocalParts(year, month, date + 1) }
}

export const addDays = (day: DayKey, n: number): DayKey => {
  const [year, month, date] = parseDay(day)
  const shifted = new Date(Date.UTC(year, month - 1, date + n))
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`
}

export const weekdayOf = (day: DayKey): number => {
  const [year, month, date] = parseDay(day)
  return new Date(Date.UTC(year, month - 1, date)).getUTCDay()
}

export const isWeekend = (day: DayKey): boolean => {
  const weekday = weekdayOf(day)
  return weekday === 0 || weekday === 6
}

export const previousBusinessDay = (day: DayKey): DayKey => {
  let candidate = addDays(day, -1)
  while (isWeekend(candidate)) candidate = addDays(candidate, -1)
  return candidate
}

const latest = (a: DayKey, b: DayKey): DayKey => (a > b ? a : b)

export const daysToGenerate = ({ today, lastCovered }: { today: DayKey; lastCovered: DayKey | null }): DayKey[] => {
  const yesterday = addDays(today, -1)
  const firstCandidate = lastCovered ? addDays(lastCovered, 1) : previousBusinessDay(today)
  const days: DayKey[] = []
  for (let day = latest(firstCandidate, addDays(today, -MAX_BACKFILL_DAYS)); day <= yesterday; day = addDays(day, 1)) {
    days.push(day)
  }
  return days.length > 0 ? days : [yesterday]
}

export const defaultDayToShow = (today: DayKey, available: DayKey[], worked: DayKey[]): DayKey => {
  const target = previousBusinessDay(today)
  const lastWorked = worked
    .filter((day) => day <= target && available.includes(day))
    .sort()
    .at(-1)
  if (available.includes(target) && (worked.includes(target) || !lastWorked)) return target
  return lastWorked ?? [...available].sort().at(-1) ?? target
}

export const advanceCoverage = (lastCovered: DayKey | null, results: { day: DayKey; ok: boolean }[]): DayKey | null => {
  let covered = lastCovered
  for (const { day, ok } of [...results].sort((a, b) => a.day.localeCompare(b.day))) {
    if (covered !== null && day <= covered) continue
    if (!ok || (covered !== null && day !== addDays(covered, 1))) break
    covered = day
  }
  return covered
}
