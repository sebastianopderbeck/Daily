import type { DailySchedule, DailyTime, DayKey, ScheduleDay } from './types'
import { addDays, dayKeyOf, dayRange, weekdayOf } from './days'
import { DAILY_GRACE_MS, MAX_WINDOW_LOOKBACK_DAYS, MIN_DAILY_MINUTES, RUN_LEAD_MINUTES } from './thresholds'

const MINUTE_MS = 60_000
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/
const ARG_PATTERN = /^([a-z]+)=(.+)$/
const OFF_ARG = 'no'

export const SCHEDULE_DAYS: ScheduleDay[] = ['lun', 'mar', 'mie', 'jue', 'vie']

export const SCHEDULE_DAY_NAMES: Record<ScheduleDay, string> = {
  lun: 'lunes',
  mar: 'martes',
  mie: 'miércoles',
  jue: 'jueves',
  vie: 'viernes',
}

export const DEFAULT_DAILY_TIME: DailyTime = '11:00'

export const DEFAULT_SCHEDULE: DailySchedule = {
  lun: DEFAULT_DAILY_TIME,
  mar: DEFAULT_DAILY_TIME,
  mie: DEFAULT_DAILY_TIME,
  jue: DEFAULT_DAILY_TIME,
  vie: DEFAULT_DAILY_TIME,
}

export type ScheduleParse = { schedule: DailySchedule } | { field: string }

export interface AgentRunTime {
  weekday: number
  hour: number
  minute: number
}

export const buildSchedule = (pick: (day: ScheduleDay) => DailyTime | null): DailySchedule => ({
  lun: pick('lun'),
  mar: pick('mar'),
  mie: pick('mie'),
  jue: pick('jue'),
  vie: pick('vie'),
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isScheduleDay = (value: string): value is ScheduleDay => SCHEDULE_DAYS.some((day) => day === value)

export const parseDailyTime = (text: string): number | null => {
  const match = TIME_PATTERN.exec(text)
  if (!match) return null
  const minutes = Number(match[1]) * 60 + Number(match[2])
  return minutes >= MIN_DAILY_MINUTES ? minutes : null
}

const minutesOf = (time: DailyTime | null): number | null => (time === null ? null : parseDailyTime(time))

export const scheduleDayOf = (day: DayKey): ScheduleDay | null => SCHEDULE_DAYS[weekdayOf(day) - 1] ?? null

export const dailyMinutesOn = (schedule: DailySchedule, day: DayKey): number | null => {
  const key = scheduleDayOf(day)
  return key ? minutesOf(schedule[key]) : null
}

export const dailyAtOn = (schedule: DailySchedule, day: DayKey): Date | null => {
  const minutes = dailyMinutesOn(schedule, day)
  return minutes === null ? null : new Date(dayRange(day).start.getTime() + minutes * MINUTE_MS)
}

const isValidTime = (value: unknown): value is DailyTime | null => value === null || (typeof value === 'string' && parseDailyTime(value) !== null)

export const parseSchedule = (value: unknown): ScheduleParse => {
  if (!isRecord(value)) return { field: 'schedule' }
  const invalid = SCHEDULE_DAYS.find((day) => !isValidTime(value[day]))
  if (invalid) return { field: `schedule.${invalid}` }
  return { schedule: buildSchedule((day) => (typeof value[day] === 'string' ? value[day] : null)) }
}

export const scheduleError = (schedule: DailySchedule): string | null => {
  const invalid = SCHEDULE_DAYS.find((day) => schedule[day] !== null && minutesOf(schedule[day]) === null)
  if (invalid) return `El horario del ${SCHEDULE_DAY_NAMES[invalid]} no es válido (HH:MM, desde 00:05)`
  if (SCHEDULE_DAYS.every((day) => schedule[day] === null)) return 'Elegí al menos un día con daily'
  return null
}

const parseArg = (arg: string): [ScheduleDay, DailyTime | null] => {
  const match = ARG_PATTERN.exec(arg)
  const day = match?.[1] ?? ''
  const value = match?.[2] ?? ''
  if (!isScheduleDay(day)) throw new Error(`No entiendo "${arg}": usá lun=10:30 o vie=no`)
  return [day, value === OFF_ARG ? null : value]
}

export const scheduleOrDefault = (value: unknown): DailySchedule => {
  const parsed = parseSchedule(value)
  return 'schedule' in parsed ? parsed.schedule : DEFAULT_SCHEDULE
}

export const parseScheduleArgs = (args: string[], current: DailySchedule): DailySchedule => {
  const changes = new Map(args.map(parseArg))
  const next = buildSchedule((day) => (changes.has(day) ? (changes.get(day) ?? null) : current[day]))
  const error = scheduleError(next)
  if (error) throw new Error(error)
  return next
}

export const formatSchedule = (schedule: DailySchedule): string => SCHEDULE_DAYS.map((day) => `${day} ${schedule[day] ?? 'sin daily'}`).join(' · ')

export const agentRunTimes = (schedule: DailySchedule, leadMinutes = RUN_LEAD_MINUTES): AgentRunTime[] =>
  SCHEDULE_DAYS.flatMap((day, index) => {
    const minutes = minutesOf(schedule[day])
    if (minutes === null) return []
    const runMinutes = Math.max(0, minutes - leadMinutes)
    return [{ weekday: index + 1, hour: Math.floor(runMinutes / 60), minute: runMinutes % 60 }]
  })

const isOpenAt = (dailyAt: Date | null, now: Date): boolean => dailyAt !== null && dailyAt.getTime() + DAILY_GRACE_MS > now.getTime()

export const targetDaily = (schedule: DailySchedule, now: Date): DayKey => {
  const today = dayKeyOf(now)
  const candidates = Array.from({ length: MAX_WINDOW_LOOKBACK_DAYS + 1 }, (_, offset) => addDays(today, offset))
  return candidates.find((day) => isOpenAt(dailyAtOn(schedule, day), now)) ?? today
}

export const isLateRun = (schedule: DailySchedule, now: Date): boolean => !isOpenAt(dailyAtOn(schedule, dayKeyOf(now)), now)
