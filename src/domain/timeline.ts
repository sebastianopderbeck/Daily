import type { DayKey, DayStrip, PeriodKind, TimeRange, Timeline, TimelineBar, TimelineLane, Topic } from './types'
import { AXIS_END_HOUR, AXIS_START_HOUR, MIN_TIMELINE_BAR_MS } from './thresholds'
import { addDays, dayKeyOf, dayRange } from './days'
import { shortDayLabel } from './dayLabels'
import { formatLocalTime } from './timezone'
import { formatSessionDuration, formatTimeRange } from './durations'
import { routeToHash } from './navigation'
import { compareLegends, UNKNOWN_MARK, type StoryMark, type StoryTone } from './storyMarks'

const MINUTE_MS = 60_000
const MIN_LABEL_WIDTH_PCT = 8

export const OTHER_PROJECTS_LANE = 'otros'

export type BarTone = StoryTone | 'other'

export interface AxisTick {
  hour: number
  label: string
  leftPct: number
  isDaily: boolean
}

export interface TimelineOptions {
  bounds: TimeRange
  dailyMinutes: number | null
}

export interface VisibleStrip {
  day: DayKey
  timeline: Timeline
}

interface PlacedInterval {
  topic: Topic
  startMs: number
  endMs: number
  realEndMs: number
}

const overlaps = (interval: TimeRange, bounds: TimeRange): boolean =>
  interval.start < bounds.end && (interval.end > bounds.start || interval.start >= bounds.start)

const placedIntervals = (topics: Topic[], bounds: TimeRange): PlacedInterval[] =>
  topics.flatMap((topic) =>
    topic.intervals
      .filter((interval) => overlaps(interval, bounds))
      .map((interval) => {
        const startMs = Math.max(interval.start.getTime(), bounds.start.getTime())
        const endMs = Math.min(interval.end.getTime(), bounds.end.getTime())
        return { topic, startMs, endMs: Math.max(endMs, startMs + MIN_TIMELINE_BAR_MS), realEndMs: endMs }
      }),
  )

const sessionRange = (start: Date, end: Date): string =>
  formatLocalTime(start) === formatLocalTime(end) ? formatLocalTime(start) : formatTimeRange(start, end)

const sessionTime = ({ startMs, realEndMs }: PlacedInterval): string =>
  `${sessionRange(new Date(startMs), new Date(realEndMs))} · ${formatSessionDuration(realEndMs - startMs)}`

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

export const buildTimeline = (topics: Topic[], day: DayKey, { bounds, dailyMinutes }: TimelineOptions): Timeline => {
  const dayStartMs = dayRange(day).start.getTime()
  const intervals = placedIntervals(topics, bounds)
  const minutesOf = (ms: number): number => (ms - dayStartMs) / MINUTE_MS
  const defaultStart = Math.max(AXIS_START_HOUR * 60, minutesOf(bounds.start.getTime()))
  const defaultEnd = Math.max(defaultStart, Math.min(AXIS_END_HOUR * 60, minutesOf(bounds.end.getTime())))
  const isDailyInBounds = dailyMinutes !== null && dailyMinutes >= minutesOf(bounds.start.getTime()) && dailyMinutes <= minutesOf(bounds.end.getTime())
  const dailyMarks = isDailyInBounds ? [dailyMinutes] : []
  const earliest = Math.min(defaultStart, ...dailyMarks, ...intervals.map((interval) => minutesOf(interval.startMs)))
  const latest = Math.max(defaultEnd, ...dailyMarks, ...intervals.map((interval) => minutesOf(interval.endMs)))
  const startHour = Math.max(0, Math.floor(earliest / 60))
  const endHour = Math.max(startHour + 1, Math.min(24, Math.ceil(latest / 60)))
  const spanMinutes = (endHour - startHour) * 60
  const pct = (minutes: number): number => (minutes / spanMinutes) * 100

  const laneOf = (topic: Topic): string => (topic.isWork ? topic.repo : OTHER_PROJECTS_LANE)
  const repos = [...new Set(intervals.map((interval) => laneOf(interval.topic)))]
  const lanes: TimelineLane[] = repos
    .map((repo) => {
      const placed = assignTracks(intervals.filter((interval) => laneOf(interval.topic) === repo))
      const bars: TimelineBar[] = placed.map(({ interval, track }) => ({
        topicId: interval.topic.id,
        label: interval.topic.name,
        title: `${interval.topic.name} · ${formatLocalTime(new Date(interval.startMs))}–${formatLocalTime(new Date(interval.endMs))}`,
        time: sessionTime(interval),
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

  return { startHour, endHour, dailyMinutes, lanes }
}

export const dayStrip = (topics: Topic[], day: DayKey, bounds: TimeRange, dailyMinutes: number | null): DayStrip => ({
  day,
  timeline: buildTimeline(
    topics.filter((topic) => topic.isWork),
    day,
    { bounds, dailyMinutes },
  ),
  timelineAll: buildTimeline(topics, day, { bounds, dailyMinutes }),
})

const daysWithin = (range: TimeRange): DayKey[] => {
  const last = dayKeyOf(new Date(range.end.getTime() - 1))
  const days: DayKey[] = []
  for (let day = dayKeyOf(range.start); day <= last; day = addDays(day, 1)) days.push(day)
  return days
}

const intersect = (a: TimeRange, b: TimeRange): TimeRange => ({
  start: a.start > b.start ? a.start : b.start,
  end: a.end < b.end ? a.end : b.end,
})

export const buildStrips = (topics: Topic[], range: TimeRange, dailyMinutesOf: (day: DayKey) => number | null): DayStrip[] =>
  daysWithin(range).flatMap((day) => {
    const bounds = intersect(dayRange(day), range)
    return placedIntervals(topics, bounds).length > 0 ? [dayStrip(topics, day, bounds, dailyMinutesOf(day))] : []
  })

export const visibleStrips = (strips: DayStrip[], showOthers: boolean): VisibleStrip[] =>
  strips.map((strip) => ({ day: strip.day, timeline: showOthers ? strip.timelineAll : strip.timeline })).filter((strip) => strip.timeline.lanes.length > 0)

export const axisTicks = ({ startHour, endHour, dailyMinutes }: Timeline): AxisTick[] =>
  Array.from({ length: endHour - startHour + 1 }, (_, offset) => {
    const hour = startHour + offset
    const isDaily = hour * 60 === dailyMinutes
    return { hour, label: isDaily ? `${hour} daily` : String(hour), leftPct: (offset / (endHour - startHour)) * 100, isDaily }
  })

export const showsBarLabel = (bar: TimelineBar): boolean => bar.widthPct >= MIN_LABEL_WIDTH_PCT

const TRACK_HEIGHT_PX = 26
const LANE_PADDING_PX = 4
const OTHER_PROJECTS_LABEL = 'Otros proyectos'

export interface BarHint {
  name: string
  time: string
  detail: string | null
}

export interface BarRow {
  key: string
  href: string | null
  title: string
  hint: BarHint
  label: string
  leftPct: number
  widthPct: number
  topPx: number
  tone: BarTone
  legend: string | null
}

export interface LaneRow {
  key: string
  label: string
  isWork: boolean
  heightPx: number
  bars: BarRow[]
}

const laneLabel = (lane: TimelineLane): string => (lane.isWork ? (lane.repo.split('/').at(-1) ?? lane.repo) : OTHER_PROJECTS_LABEL)

export const hintTitle = ({ name, time, detail }: BarHint): string => [[name, time].filter(Boolean).join(' · '), detail].filter(Boolean).join('\n')

const barHint = (bar: TimelineBar, detail: string | null): Pick<BarRow, 'title' | 'hint'> => {
  const hint = { name: bar.label, time: bar.time, detail }
  return { hint, title: hintTitle(hint) }
}

const otherBar = (bar: TimelineBar): Pick<BarRow, 'href' | 'title' | 'hint' | 'label' | 'tone' | 'legend'> => ({
  href: null,
  ...barHint(bar, null),
  label: showsBarLabel(bar) ? bar.label : '',
  tone: 'other',
  legend: null,
})

const workBar = (
  bar: TimelineBar,
  period: PeriodKind,
  day: DayKey,
  mark: StoryMark,
): Pick<BarRow, 'href' | 'title' | 'hint' | 'label' | 'tone' | 'legend'> => ({
  href: routeToHash({ period, day, view: 'tema', topicId: bar.topicId }),
  ...barHint(bar, mark.detail),
  label: showsBarLabel(bar) ? (mark.storyName ?? bar.label) : '',
  tone: mark.tone,
  legend: mark.legend,
})

const barRow = (bar: TimelineBar, lane: TimelineLane, period: PeriodKind, day: DayKey, marks: Map<string, StoryMark>): BarRow => ({
  key: `${bar.topicId}:${bar.leftPct}`,
  leftPct: bar.leftPct,
  widthPct: bar.widthPct,
  topPx: LANE_PADDING_PX + bar.track * TRACK_HEIGHT_PX,
  ...(lane.isWork ? workBar(bar, period, day, marks.get(bar.topicId) ?? UNKNOWN_MARK) : otherBar(bar)),
})

export const laneRows = (timeline: Timeline, period: PeriodKind, day: DayKey, marks: Map<string, StoryMark>): LaneRow[] =>
  timeline.lanes.map((lane) => ({
    key: lane.repo,
    label: laneLabel(lane),
    isWork: lane.isWork,
    heightPx: lane.tracks * TRACK_HEIGHT_PX + LANE_PADDING_PX,
    bars: lane.bars.map((bar) => barRow(bar, lane, period, day, marks)),
  }))

export const dailyLinePct = ({ startHour, endHour, dailyMinutes }: Timeline): number | null => {
  if (dailyMinutes === null) return null
  const pct = ((dailyMinutes - startHour * 60) / ((endHour - startHour) * 60)) * 100
  return pct >= 0 && pct <= 100 ? pct : null
}

export interface StripChart {
  key: DayKey
  label: string | null
  ticks: AxisTick[]
  lanes: LaneRow[]
  dailyPct: number | null
}

export interface LegendEntry {
  key: string
  label: string
  tone: StoryTone
}

export const stripCharts = (strips: DayStrip[], showOthers: boolean, period: PeriodKind, day: DayKey, marks: Map<string, StoryMark>): StripChart[] => {
  const shown = visibleStrips(strips, showOthers)
  return shown.map((strip) => ({
    key: strip.day,
    label: shown.length > 1 ? shortDayLabel(strip.day) : null,
    ticks: axisTicks(strip.timeline),
    lanes: laneRows(strip.timeline, period, day, marks),
    dailyPct: dailyLinePct(strip.timeline),
  }))
}

const legendEntry = ({ tone, legend }: BarRow): LegendEntry[] =>
  tone === 'other' || legend === null ? [] : [{ key: `${tone}:${legend}`, label: legend, tone }]

export const stripLegend = (charts: StripChart[]): LegendEntry[] => {
  const entries = charts.flatMap((chart) => chart.lanes).flatMap((lane) => lane.bars.flatMap(legendEntry))
  return [...new Map(entries.map((entry) => [entry.key, entry])).values()].sort(compareLegends)
}
