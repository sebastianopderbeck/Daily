import { formatLocalTime } from './timezone'
import { dayKeyOf } from './days'
import { compactDayLabel } from './dayLabels'

const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000
const HOURS_BEFORE_DAYS = 48

export const formatDuration = (ms: number): string => {
  const totalMinutes = Math.round(ms / MINUTE_MS)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} m`
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} m`
}

export const formatSessionDuration = (ms: number): string => (Math.round(ms / MINUTE_MS) === 0 ? 'menos de 1 m' : formatDuration(ms))

export const timeAgo = (from: Date, now: Date): string => {
  const elapsed = Math.max(0, now.getTime() - from.getTime())
  if (elapsed < HOUR_MS) return `hace ${Math.floor(elapsed / MINUTE_MS)} min`
  const hours = Math.floor(elapsed / HOUR_MS)
  if (hours < HOURS_BEFORE_DAYS) return `hace ${hours} h`
  return `hace ${Math.floor(hours / 24)} días`
}

export const formatTimeRange = (start: Date, end: Date): string => `${formatLocalTime(start)}–${formatLocalTime(end)}`

export const formatDayStamp = (date: Date): string => `${compactDayLabel(dayKeyOf(date))} ${formatLocalTime(date)}`

export const isSameDay = (start: Date, end: Date): boolean => dayKeyOf(start) === dayKeyOf(end)

export const formatSpan = (start: Date, end: Date): string =>
  isSameDay(start, end) ? formatTimeRange(start, end) : `${formatDayStamp(start)}–${formatDayStamp(end)}`

export const formatCount = (value: number): string => value.toLocaleString('es-AR')

export const formatCountdown = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds))
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`
}
