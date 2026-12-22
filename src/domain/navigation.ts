import type { DayFile, DayKey, PeriodKind, RoutePeriod } from './types'
import { defaultDayToShow, isWeekend } from './days'
import { navigableWeeks, weekDays, weekStartOf } from './weeks'

export type RouteView = { view: 'resumen' } | { view: 'daily' } | { view: 'tema'; topicId: string }

export type WeekRoute = { period: 'semana'; day: DayKey; view: 'resumen' }

export type PendingRoute = { period: 'pendientes'; day: DayKey; view: 'resumen' }

export type Route = ({ period: PeriodKind; day: DayKey } & RouteView) | WeekRoute | PendingRoute

const HASH_PATTERN = /^#\/(?:(ventana|semana|pendientes)\/)?(\d{4}-\d{2}-\d{2})(?:\/(daily)|\/tema\/([^/]+))?$/
const WINDOW_PREFIX = 'ventana/'
const WEEK_PREFIX = 'semana/'
const PENDING_PREFIX = 'pendientes/'

export const navigableDays = (days: Record<DayKey, DayFile>): DayKey[] =>
  Object.values(days)
    .filter((file) => !isWeekend(file.day) || file.stats.sessions > 0)
    .map((file) => file.day)
    .sort()

const hasWork = (file: DayFile): boolean => file.stats.sessions > 0 || file.script.ayer.length > 0

export const landingDay = (today: DayKey, days: Record<DayKey, DayFile>): DayKey =>
  defaultDayToShow(
    today,
    navigableDays(days),
    Object.values(days)
      .filter(hasWork)
      .map((file) => file.day),
  )

export const adjacentDays = (days: DayKey[], day: DayKey): { previous: DayKey | null; next: DayKey | null } => ({
  previous: [...days].reverse().find((candidate) => candidate < day) ?? null,
  next: days.find((candidate) => candidate > day) ?? null,
})

export const navigableWindows = (windows: Record<DayKey, DayFile>): DayKey[] => Object.keys(windows).sort()

export const windowForDay = (day: DayKey, windowDays: DayKey[]): DayKey | null => windowDays.find((candidate) => candidate > day) ?? windowDays.at(-1) ?? null

export const dayForWindow = (windowDay: DayKey, days: DayKey[]): DayKey | null =>
  [...days].reverse().find((candidate) => candidate < windowDay) ?? days.at(-1) ?? null

export const dayForWeek = (weekStart: DayKey, days: Record<DayKey, DayFile>): DayKey | null => {
  const inWeek = new Set(weekDays(weekStart).map(({ day }) => day))
  const navigable = navigableDays(days).filter((day) => inWeek.has(day))
  const worked = navigable.filter((day) => days[day] && hasWork(days[day]))
  return worked.at(-1) ?? navigable.at(-1) ?? null
}

export const weekForDay = (day: DayKey, days: Record<DayKey, DayFile>): DayKey => {
  const weekStart = weekStartOf(day)
  const weeks = navigableWeeks(days)
  if (weeks.includes(weekStart)) return weekStart
  return [...weeks].reverse().find((candidate) => candidate < weekStart) ?? weeks.at(-1) ?? weekStart
}

export const landingRoute = (period: RoutePeriod, today: DayKey, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): Route => {
  if (period === 'semana') return { period, day: navigableWeeks(days).at(-1) ?? weekStartOf(today), view: 'resumen' }
  if (period === 'pendientes') return { period, day: landingDay(today, days), view: 'resumen' }
  return { period, day: period === 'ventana' ? (navigableWindows(windows).at(-1) ?? today) : landingDay(today, days), view: 'resumen' }
}

const dayFromWeek = (weekStart: DayKey, period: PeriodKind, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): DayKey | null => {
  const day = dayForWeek(weekStart, days)
  if (period === 'dia') return day
  return windowForDay(day ?? weekStart, navigableWindows(windows))
}

const mappedDay = (route: Route, period: PeriodKind, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): DayKey | null => {
  if (route.period === 'semana') return dayFromWeek(route.day, period, days, windows)
  const from = route.period === 'pendientes' ? 'dia' : route.period
  if (from === period) return route.day
  return period === 'ventana' ? windowForDay(route.day, navigableWindows(windows)) : dayForWindow(route.day, navigableDays(days))
}

export const switchRoute = (route: Route, period: RoutePeriod, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): Route => {
  if (period === 'semana') return { period, day: weekForDay(route.day, days), view: 'resumen' }
  const day = mappedDay(route, period === 'pendientes' ? 'dia' : period, days, windows) ?? landingRoute(period, route.day, days, windows).day
  return { period, day, view: 'resumen' }
}

export const parsePeriod = (value: string | null): PeriodKind => (value === 'ventana' ? 'ventana' : 'dia')

export const parseHash = (hash: string): Route | null => {
  const match = HASH_PATTERN.exec(hash)
  const day = match?.[2]
  if (!match || !day) return null
  if (match[1] === 'semana') return match[3] || match[4] ? null : { period: 'semana', day: weekStartOf(day), view: 'resumen' }
  if (match[1] === 'pendientes') return match[3] || match[4] ? null : { period: 'pendientes', day, view: 'resumen' }
  const period: PeriodKind = match[1] ? 'ventana' : 'dia'
  if (match[3]) return { period, day, view: 'daily' }
  if (match[4]) return { period, day, view: 'tema', topicId: decodeURIComponent(match[4]) }
  return { period, day, view: 'resumen' }
}

export const routeToHash = (route: Route): string => {
  if (route.period === 'semana') return `#/${WEEK_PREFIX}${route.day}`
  if (route.period === 'pendientes') return `#/${PENDING_PREFIX}${route.day}`
  const base = `#/${route.period === 'ventana' ? WINDOW_PREFIX : ''}${route.day}`
  if (route.view === 'daily') return `${base}/daily`
  if (route.view === 'tema') return `${base}/tema/${encodeURIComponent(route.topicId)}`
  return base
}

export type NavigationDirection = 'adelante' | 'atras' | 'cambio'

const VIEW_DEPTH = new Map<RouteView['view'], number>([
  ['resumen', 0],
  ['daily', 1],
  ['tema', 1],
])

const viewDepth = (route: Route): number => VIEW_DEPTH.get(route.view) ?? 0

export const navigationDirection = (from: Route, to: Route): NavigationDirection => {
  if (from.period !== to.period) return 'cambio'
  if (from.day !== to.day) return to.day > from.day ? 'adelante' : 'atras'
  if (viewDepth(to) === viewDepth(from)) return 'cambio'
  return viewDepth(to) > viewDepth(from) ? 'adelante' : 'atras'
}

export const returnsToSummary = (from: Route, to: Route): boolean =>
  from.period === to.period && from.day === to.day && from.view !== 'resumen' && to.view === 'resumen'
