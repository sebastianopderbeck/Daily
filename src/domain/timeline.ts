import type { DayKey, Timeline, TimelineBar, TimelineLane, Topic } from './types'
import { AXIS_END_HOUR, AXIS_START_HOUR, DAILY_HOUR, MIN_TIMELINE_BAR_MS } from './thresholds'
import { dayRange } from './days'
import { formatLocalTime } from './timezone'
import { routeToHash } from './navigation'

const MINUTE_MS = 60_000
const MIN_LABEL_WIDTH_PCT = 8
const WORK_TONES = ['blue', 'violet', 'lilac'] as const

export const OTHER_PROJECTS_LANE = 'otros'

export type LaneTone = (typeof WORK_TONES)[number] | 'other'

export interface AxisTick {
  hour: number
  label: string
  leftPct: number
  isDaily: boolean
}

interface PlacedInterval {
  topic: Topic
  startMs: number
  endMs: number
}

const placedIntervals = (topics: Topic[]): PlacedInterval[] =>
  topics.flatMap((topic) =>
    topic.intervals.map((interval) => ({
      topic,
      startMs: interval.start.getTime(),
      endMs: Math.max(interval.end.getTime(), interval.start.getTime() + MIN_TIMELINE_BAR_MS),
    })),
  )

const assignTracks = (intervals: PlacedInterval[]): { interval: PlacedInterval; track: number }[] => {
  const trackEnds: number[] = []
  return [...intervals]
    .sort((a, b) => a.startMs - b.startMs)
    .map((interval) => {
      const free = trackEnds.findIndex((end) => end <= interval.startMs)
      const track = free === -1 ? trackEnds.length : free
      trackEnds[track] = interval.endMs
      return { interval, track }
    })
}

export const buildTimeline = (topics: Topic[], day: DayKey): Timeline => {
  const dayStartMs = dayRange(day).start.getTime()
  const intervals = placedIntervals(topics)
  const minutesOf = (ms: number): number => (ms - dayStartMs) / MINUTE_MS
  const earliest = Math.min(AXIS_START_HOUR * 60, ...intervals.map((interval) => minutesOf(interval.startMs)))
  const latest = Math.max(AXIS_END_HOUR * 60, ...intervals.map((interval) => minutesOf(interval.endMs)))
  const startHour = Math.max(0, Math.floor(earliest / 60))
  const endHour = Math.min(24, Math.ceil(latest / 60))
  const spanMinutes = (endHour - startHour) * 60
  const pct = (minutes: number): number => (minutes / spanMinutes) * 100

  const laneOf = (topic: Topic): string => (topic.isWork ? topic.repo : OTHER_PROJECTS_LANE)
  const repos = [...new Set(topics.map(laneOf))]
  const lanes: TimelineLane[] = repos
    .map((repo) => {
      const placed = assignTracks(intervals.filter((interval) => laneOf(interval.topic) === repo))
      const bars: TimelineBar[] = placed.map(({ interval, track }) => ({
        topicId: interval.topic.id,
        label: interval.topic.name,
        title: `${interval.topic.name} · ${formatLocalTime(new Date(interval.startMs))}–${formatLocalTime(new Date(interval.endMs))}`,
        leftPct: pct(minutesOf(interval.startMs) - startHour * 60),
        widthPct: pct((interval.endMs - interval.startMs) / MINUTE_MS),
        track,
      }))
      return {
        repo,
        isWork: repo !== OTHER_PROJECTS_LANE,
        tracks: Math.max(1, ...placed.map(({ track }) => track + 1)),
        bars,
        firstMs: Math.min(...placed.map(({ interval }) => interval.startMs)),
      }
    })
    .sort((a, b) => Number(b.isWork) - Number(a.isWork) || a.firstMs - b.firstMs)
    .map(({ firstMs: _firstMs, ...lane }) => lane)

  return { startHour, endHour, dailyPct: pct((DAILY_HOUR - startHour) * 60), lanes }
}

export const axisTicks = ({ startHour, endHour }: Timeline): AxisTick[] =>
  Array.from({ length: endHour - startHour + 1 }, (_, offset) => {
    const hour = startHour + offset
    const isDaily = hour === DAILY_HOUR
    return { hour, label: isDaily ? `${hour} daily` : String(hour), leftPct: (offset / (endHour - startHour)) * 100, isDaily }
  })

export const laneTone = (index: number, isWork: boolean): LaneTone => (isWork ? (WORK_TONES[index % WORK_TONES.length] ?? 'blue') : 'other')

export const showsBarLabel = (bar: TimelineBar): boolean => bar.widthPct >= MIN_LABEL_WIDTH_PCT

const TRACK_HEIGHT_PX = 26
const LANE_PADDING_PX = 4
const OTHER_PROJECTS_LABEL = 'Otros proyectos'

export interface BarRow {
  key: string
  href: string | null
  title: string
  label: string
  leftPct: number
  widthPct: number
  topPx: number
}

export interface LaneRow {
  key: string
  label: string
  isWork: boolean
  tone: LaneTone
  heightPx: number
  bars: BarRow[]
}

const laneLabel = (lane: TimelineLane): string => (lane.isWork ? (lane.repo.split('/').at(-1) ?? lane.repo) : OTHER_PROJECTS_LABEL)

const barRow = (bar: TimelineBar, lane: TimelineLane, day: DayKey): BarRow => ({
  key: `${bar.topicId}:${bar.leftPct}`,
  href: lane.isWork ? routeToHash({ day, view: 'tema', topicId: bar.topicId }) : null,
  title: bar.title,
  label: showsBarLabel(bar) ? bar.label : '',
  leftPct: bar.leftPct,
  widthPct: bar.widthPct,
  topPx: LANE_PADDING_PX + bar.track * TRACK_HEIGHT_PX,
})

export const laneRows = (timeline: Timeline, day: DayKey): LaneRow[] =>
  timeline.lanes.map((lane, index) => ({
    key: lane.repo,
    label: laneLabel(lane),
    isWork: lane.isWork,
    tone: laneTone(index, lane.isWork),
    heightPx: lane.tracks * TRACK_HEIGHT_PX + LANE_PADDING_PX,
    bars: lane.bars.map((bar) => barRow(bar, lane, day)),
  }))

export const dailyLinePct = ({ dailyPct }: Timeline): number | null => (dailyPct >= 0 && dailyPct <= 100 ? dailyPct : null)
