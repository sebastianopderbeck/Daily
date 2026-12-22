import type { DayFile, DayStrip, Timeline, TimelineBar, TimelineLane } from './types'
import { dayRange } from './days'

const DATE_KEYS = new Set([
  'start',
  'end',
  'at',
  'createdAt',
  'mergedAt',
  'first',
  'last',
  'dailyAt',
  'takenAt',
  'readFrom',
  'readUntil',
  'firstSeen',
  'doneAt',
  'lastCommitAt',
])
const LEGACY_DAILY_MINUTES = 660

type StoredBar = Omit<TimelineBar, 'time'> & Partial<Pick<TimelineBar, 'time'>>

type StoredLane = Omit<TimelineLane, 'bars'> & { bars: StoredBar[] }

interface StoredTimeline {
  startHour: number
  endHour: number
  dailyPct?: number
  dailyMinutes?: number | null
  lanes: StoredLane[]
}

type StoredStripTimeline = Omit<Timeline, 'lanes'> & { lanes: StoredLane[] }

interface StoredStrip {
  day: DayStrip['day']
  timeline: StoredStripTimeline
  timelineAll: StoredStripTimeline
}

type StoredMonday = Omit<DayFile['monday'], 'linkedItems' | 'linkedError'> & Partial<Pick<DayFile['monday'], 'linkedItems' | 'linkedError'>>

export type StoredDayFile = Omit<DayFile, 'kind' | 'range' | 'dailyAt' | 'strips' | 'monday'> &
  Partial<Pick<DayFile, 'kind' | 'range' | 'dailyAt'>> & {
    strips?: StoredStrip[]
    monday: StoredMonday
    timeline?: StoredTimeline
    timelineAll?: StoredTimeline
  }

const SESSION_TIME_SEPARATOR = ' · '

const timeFromTitle = (title: string): string => {
  const separator = title.lastIndexOf(SESSION_TIME_SEPARATOR)
  return separator === -1 ? '' : title.slice(separator + SESSION_TIME_SEPARATOR.length)
}

const withSessionTimes = (lanes: StoredLane[]): TimelineLane[] =>
  lanes.map((lane) => ({ ...lane, bars: lane.bars.map((bar) => ({ ...bar, time: bar.time ?? timeFromTitle(bar.title) })) }))

const fromStoredTimeline = ({ lanes, ...timeline }: StoredStripTimeline): Timeline => ({ ...timeline, lanes: withSessionTimes(lanes) })

const fromStoredStrip = ({ day, timeline, timelineAll }: StoredStrip): DayStrip => ({
  day,
  timeline: fromStoredTimeline(timeline),
  timelineAll: fromStoredTimeline(timelineAll),
})

const fromLegacy = ({ startHour, endHour, lanes }: StoredTimeline): Timeline => ({
  startHour,
  endHour,
  dailyMinutes: LEGACY_DAILY_MINUTES,
  lanes: withSessionTimes(lanes),
})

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
  strips: strips
    ? strips.map(fromStoredStrip)
    : timeline && timelineAll
      ? [{ day: file.day, timeline: fromLegacy(timeline), timelineAll: fromLegacy(timelineAll) }]
      : [],
})

export const encodeDayFile = (file: DayFile): string => JSON.stringify(toStoredFile(file))

export const reviveDates = (key: string, value: unknown): unknown => (DATE_KEYS.has(key) && typeof value === 'string' ? new Date(value) : value)

export const decodeDayFile = (json: string): DayFile => fromStoredFile(JSON.parse(json, reviveDates) as StoredDayFile)
