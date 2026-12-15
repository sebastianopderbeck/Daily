import type { DayKey } from './types'

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const partsOf = (day: DayKey): { weekday: string; date: number; month: string } => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return {
    weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? '',
    date,
    month: MONTHS[month - 1] ?? '',
  }
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export const longDayLabel = (day: DayKey): string => {
  const { weekday, date } = partsOf(day)
  return `${weekday} ${date}`
}

export const shortDayLabel = (day: DayKey): string => {
  const { weekday, date, month } = partsOf(day)
  return `${capitalize(weekday.slice(0, 3))} ${date} ${month.slice(0, 3)}`
}

export const fullDayLabel = (day: DayKey): string => {
  const { weekday, date, month } = partsOf(day)
  return `${weekday} ${date} de ${month}`
}

export const weekdayLabel = (day: DayKey): string => partsOf(day).weekday

export const compactDayLabel = (day: DayKey): string => {
  const { weekday, date } = partsOf(day)
  return `${capitalize(weekday.slice(0, 3))} ${date}`
}
