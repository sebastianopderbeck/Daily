import { fullDayLabel, longDayLabel } from './dayLabels'
import { plural } from './daySummary'
import { addDays } from './days'
import { formatLocalTime } from './timezone'
import type { DayFile, DayKey } from './types'
import type { WeekCoverage } from './weeks'

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export interface WeekHeader {
  eyebrow: string
  title: string
  subtitle: string | null
  navLabel: string
}

interface WeekHeaderInput {
  weekStart: DayKey
  files: DayFile[]
  coverage: WeekCoverage
  workLabel: string
}

const monthOf = (day: DayKey): number => Number(day.slice(5, 7))

const dateOf = (day: DayKey): number => Number(day.slice(8, 10))

const shortMonth = (day: DayKey): string => SHORT_MONTHS[monthOf(day) - 1] ?? ''

const sameMonth = (first: DayKey, second: DayKey): boolean => monthOf(first) === monthOf(second)

const progressSuffix = ({ inProgress, partial, lastDay, until }: WeekCoverage): string => {
  if (!inProgress) return ''
  const upTo = ` · hasta el ${longDayLabel(lastDay)}`
  return partial ? `${upTo} a las ${formatLocalTime(until)}` : upTo
}

const rangeOf = (monday: DayKey, sunday: DayKey): string => {
  const from = sameMonth(monday, sunday) ? longDayLabel(monday) : fullDayLabel(monday)
  return `Semana del ${from} al ${fullDayLabel(sunday)}`
}

const navLabelOf = (monday: DayKey, sunday: DayKey): string => {
  const from = sameMonth(monday, sunday) ? `${dateOf(monday)}` : `${dateOf(monday)} ${shortMonth(monday)}`
  return `${from} – ${dateOf(sunday)} ${shortMonth(sunday)}`
}

const sumOf = (files: DayFile[], pick: (file: DayFile) => number): number => files.reduce((total, file) => total + pick(file), 0)

const subtitleOf = (files: DayFile[], workLabel: string): string => {
  const sessions = sumOf(files, (file) => file.stats.sessions)
  if (sessions === 0) return 'No hubo sesiones de trabajo esta semana'
  const prompts = sumOf(files, (file) => file.stats.prompts)
  const repos = new Set(files.flatMap((file) => file.topics.filter((topic) => topic.isWork).map((topic) => topic.repo))).size
  const daysWithWork = files.filter((file) => file.stats.sessions > 0).length
  return `${plural(sessions, 'sesión', 'sesiones')} de Claude Code y ${plural(prompts, 'prompt', 'prompts')} en ${plural(repos, 'repo', 'repos')} de ${workLabel} · ${plural(daysWithWork, 'día con trabajo', 'días con trabajo')}`
}

const TITLE = 'Cómo fue tu semana'

export const weekHeader = ({ weekStart, files, coverage, workLabel }: WeekHeaderInput): WeekHeader => {
  const sunday = addDays(weekStart, 6)
  return {
    eyebrow: `${rangeOf(weekStart, sunday)}${progressSuffix(coverage)}`,
    title: TITLE,
    subtitle: subtitleOf(files, workLabel),
    navLabel: navLabelOf(weekStart, sunday),
  }
}

export const emptyWeekHeader = (weekStart: DayKey): WeekHeader => {
  const sunday = addDays(weekStart, 6)
  return { eyebrow: rangeOf(weekStart, sunday), title: TITLE, subtitle: null, navLabel: navLabelOf(weekStart, sunday) }
}
