export const UTC_OFFSET_HOURS = -3

const OFFSET_MS = UTC_OFFSET_HOURS * 60 * 60_000

const OFFSET_SUFFIX = `${UTC_OFFSET_HOURS < 0 ? '-' : '+'}${String(Math.abs(UTC_OFFSET_HOURS)).padStart(2, '0')}:00`

export const toLocal = (date: Date): Date => new Date(date.getTime() + OFFSET_MS)

export const fromLocalParts = (year: number, month: number, day: number, hour = 0, minute = 0): Date =>
  new Date(Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS)

export const localHour = (date: Date): number => toLocal(date).getUTCHours()

export const localMinutesOfDay = (date: Date): number => {
  const local = toLocal(date)
  return local.getUTCHours() * 60 + local.getUTCMinutes()
}

export const formatLocalTime = (date: Date): string => {
  const local = toLocal(date)
  return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`
}

export const formatLocalIso = (date: Date): string => `${toLocal(date).toISOString().slice(0, 19)}${OFFSET_SUFFIX}`
