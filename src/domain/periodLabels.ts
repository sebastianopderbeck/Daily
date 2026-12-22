import type { DayFile, RoutePeriod, Topic } from './types'
import { dayKeyOf } from './days'
import { compactDayLabel, longDayLabel, shortDayLabel, weekdayLabel } from './dayLabels'
import { daySubtitle } from './daySummary'
import { formatDayStamp, formatSpan } from './durations'
import { formatLocalTime } from './timezone'

export interface PeriodOption {
  kind: RoutePeriod
  label: string
}

const BASE_PERIOD_OPTIONS: PeriodOption[] = [
  { kind: 'dia', label: 'Día' },
  { kind: 'ventana', label: 'Daily a daily' },
  { kind: 'semana', label: 'Semana' },
]

const PENDING_OPTION: PeriodOption = { kind: 'pendientes', label: 'Pendientes' }

export const periodOptions = (withPending: boolean): PeriodOption[] => (withPending ? [...BASE_PERIOD_OPTIONS, PENDING_OPTION] : BASE_PERIOD_OPTIONS)

const NO_WORK_IN_WINDOW = 'No hubo sesiones de trabajo desde la daily anterior'

const isWindow = (file: DayFile): boolean => file.kind === 'ventana'

const previousDailyDay = (file: DayFile): string => dayKeyOf(file.range.start)

export const periodTitle = (file: DayFile): string =>
  isWindow(file) ? `Qué hiciste desde la daily del ${weekdayLabel(previousDailyDay(file))}` : `Qué hiciste el ${longDayLabel(file.day)}`

export const periodSubtitle = (file: DayFile): string => {
  if (!isWindow(file)) return daySubtitle(file)
  const work = file.stats.sessions === 0 ? NO_WORK_IN_WINDOW : daySubtitle(file)
  return `${formatDayStamp(file.range.start)} → ${formatDayStamp(file.range.end)} · ${work}`
}

export const periodNavLabel = (file: DayFile): string => (isWindow(file) ? `Daily ${compactDayLabel(file.day)}` : shortDayLabel(file.day))

export const summaryEyebrow = (file: DayFile): string => {
  const generated = `generado ${formatLocalTime(new Date(file.generatedAt))}`
  return file.dailyAt ? `Daily de las ${formatLocalTime(file.dailyAt)} · ${generated}` : `Daily · ${generated}`
}

export const dailyModeTitle = (file: DayFile): string =>
  isWindow(file) ? `Qué hice desde el ${weekdayLabel(previousDailyDay(file))}` : `Qué hice el ${weekdayLabel(file.day)}`

export const dailyModeEyebrow = (file: DayFile): string =>
  file.dailyAt
    ? `Tu turno · ${longDayLabel(dayKeyOf(file.dailyAt))}, ${formatLocalTime(file.dailyAt)}`
    : `Tu turno · ${longDayLabel(dayKeyOf(new Date(file.generatedAt)))}`

export const topicBackLabel = (file: DayFile): string =>
  isWindow(file) ? `Resumen de la daily del ${longDayLabel(file.day)}` : `Resumen del ${longDayLabel(file.day)}`

export const timelineTitle = (file: DayFile): string => (isWindow(file) ? 'Entre dailies con Claude' : 'Tu día con Claude')

export const timelineEmptyText = (file: DayFile): string => (isWindow(file) ? NO_WORK_IN_WINDOW : 'No hubo sesiones de trabajo este día')

export const scriptStorageKey = (file: DayFile): string => (isWindow(file) ? `daily:script:ventana:${file.day}` : `daily:script:${file.day}`)

export const topicWhen = (topic: Topic): string => `${shortDayLabel(dayKeyOf(topic.start))} · ${formatSpan(topic.start, topic.end)}`
