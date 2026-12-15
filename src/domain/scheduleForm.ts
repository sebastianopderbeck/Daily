import type { DailySchedule, ScheduleDay } from './types'
import { DEFAULT_DAILY_TIME, SCHEDULE_DAYS, SCHEDULE_DAY_NAMES, buildSchedule } from './schedule'

export interface ScheduleRow {
  day: ScheduleDay
  label: string
  time: string
  off: boolean
}

const OFF_ARG = 'no'

const capitalize = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

export const rowsFromSchedule = (schedule: DailySchedule): ScheduleRow[] =>
  SCHEDULE_DAYS.map((day) => ({
    day,
    label: capitalize(SCHEDULE_DAY_NAMES[day]),
    time: schedule[day] ?? DEFAULT_DAILY_TIME,
    off: schedule[day] === null,
  }))

export const scheduleFromRows = (rows: ScheduleRow[]): DailySchedule => {
  const byDay = new Map(rows.map((row) => [row.day, row.off ? null : row.time]))
  return buildSchedule((day) => byDay.get(day) ?? null)
}

export const timeFieldLabel = (day: ScheduleDay): string => `Hora del ${SCHEDULE_DAY_NAMES[day]}`

export const offFieldLabel = (day: ScheduleDay): string => `Sin daily el ${SCHEDULE_DAY_NAMES[day]}`

export const scheduleCommand = (schedule: DailySchedule, repoDir: string | null): string => {
  const args = SCHEDULE_DAYS.map((day) => `${day}=${schedule[day] ?? OFF_ARG}`).join(' ')
  const command = `bun run daily schedule ${args}`
  return repoDir ? `cd "${repoDir}" && ${command}` : command
}
