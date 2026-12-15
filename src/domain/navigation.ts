import type { DayFile, DayKey, PeriodKind } from './types'
import { defaultDayToShow, isWeekend } from './days'

export type RouteView = { view: 'resumen' } | { view: 'daily' } | { view: 'tema'; topicId: string }

export type Route = { period: PeriodKind; day: DayKey } & RouteView

const HASH_PATTERN = /^#\/(?:(ventana)\/)?(\d{4}-\d{2}-\d{2})(?:\/(daily)|\/tema\/([^/]+))?$/
const WINDOW_PREFIX = 'ventana/'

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

export const landingRoute = (period: PeriodKind, today: DayKey, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): Route => ({
  period,
  day: period === 'ventana' ? (navigableWindows(windows).at(-1) ?? today) : landingDay(today, days),
  view: 'resumen',
})

const mappedDay = (route: Route, period: PeriodKind, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): DayKey | null => {
  if (route.period === period) return route.day
  return period === 'ventana' ? windowForDay(route.day, navigableWindows(windows)) : dayForWindow(route.day, navigableDays(days))
}

export const switchRoute = (route: Route, period: PeriodKind, days: Record<DayKey, DayFile>, windows: Record<DayKey, DayFile>): Route => ({
  period,
  day: mappedDay(route, period, days, windows) ?? landingRoute(period, route.day, days, windows).day,
  view: 'resumen',
})

export const parsePeriod = (value: string | null): PeriodKind => (value === 'ventana' ? 'ventana' : 'dia')

export const parseHash = (hash: string): Route | null => {
  const match = HASH_PATTERN.exec(hash)
  const day = match?.[2]
  if (!match || !day) return null
  const period: PeriodKind = match[1] ? 'ventana' : 'dia'
  if (match[3]) return { period, day, view: 'daily' }
  if (match[4]) return { period, day, view: 'tema', topicId: decodeURIComponent(match[4]) }
  return { period, day, view: 'resumen' }
}

export const routeToHash = (route: Route): string => {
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
