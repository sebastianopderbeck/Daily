import type { DayFile, DayKey } from './types'
import { defaultDayToShow, isWeekend } from './days'

export type Route = { day: DayKey; view: 'resumen' } | { day: DayKey; view: 'daily' } | { day: DayKey; view: 'tema'; topicId: string }

const HASH_PATTERN = /^#\/(\d{4}-\d{2}-\d{2})(?:\/(daily)|\/tema\/([^/]+))?$/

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

export const parseHash = (hash: string): Route | null => {
  const match = HASH_PATTERN.exec(hash)
  const day = match?.[1]
  if (!day) return null
  if (match[2]) return { day, view: 'daily' }
  if (match[3]) return { day, view: 'tema', topicId: decodeURIComponent(match[3]) }
  return { day, view: 'resumen' }
}

export const routeToHash = (route: Route): string => {
  if (route.view === 'daily') return `#/${route.day}/daily`
  if (route.view === 'tema') return `#/${route.day}/tema/${encodeURIComponent(route.topicId)}`
  return `#/${route.day}`
}
