import type { DayFile, Timeline, TimelineLane } from './types'
import { dayRange } from './days'

const DATE_KEYS = new Set(['start', 'end', 'at', 'createdAt', 'mergedAt', 'first', 'last', 'dailyAt', 'takenAt'])
const LEGACY_DAILY_MINUTES = 660

interface StoredTimeline {
  startHour: number
  endHour: number
  dailyPct?: number
  dailyMinutes?: number | null
  lanes: TimelineLane[]
}

type StoredMonday = Omit<DayFile['monday'], 'linkedItems' | 'linkedError'> & Partial<Pick<DayFile['monday'], 'linkedItems' | 'linkedError'>>

export type StoredDayFile = Omit<DayFile, 'kind' | 'range' | 'dailyAt' | 'strips' | 'monday'> &
  Partial<Pick<DayFile, 'kind' | 'range' | 'dailyAt' | 'strips'>> & {
    monday: StoredMonday
    timeline?: StoredTimeline
    timelineAll?: StoredTimeline
  }

const fromLegacy = ({ startHour, endHour, lanes }: StoredTimeline): Timeline => ({ startHour, endHour, dailyMinutes: LEGACY_DAILY_MINUTES, lanes })

export const toStoredFile = (file: DayFile): StoredDayFile => {
  const [strip] = file.strips
  return file.kind === 'dia' && strip ? { ...file, timeline: strip.timeline, timelineAll: strip.timelineAll } : file
}

export const fromStoredFile = ({ timeline, timelineAll, kind = 'dia', range, dailyAt = null, strips, monday, ...file }: StoredDayFile): DayFile => ({
  ...file,
  monday: { ...monday, linkedItems: monday.linkedItems ?? [], linkedError: monday.linkedError ?? null },
  kind,
  range: range ?? dayRange(file.day),
  dailyAt,
  strips: strips ?? (timeline && timelineAll ? [{ day: file.day, timeline: fromLegacy(timeline), timelineAll: fromLegacy(timelineAll) }] : []),
})

export const encodeDayFile = (file: DayFile): string => JSON.stringify(toStoredFile(file))

export const reviveDates = (key: string, value: unknown): unknown => (DATE_KEYS.has(key) && typeof value === 'string' ? new Date(value) : value)

export const decodeDayFile = (json: string): DayFile => fromStoredFile(JSON.parse(json, reviveDates) as StoredDayFile)
