import { unionMs } from './activeTime'
import { compactDayLabel } from './dayLabels'
import { formatDuration } from './durations'
import { percentagesOf } from './percentages'
import type { DayFile, DayKey, TimeRange, Topic } from './types'
import { weekDays } from './weeks'
import type { WeekdayId } from './weeks'

export type RepoTone = 'repo1' | 'repo2' | 'repo3' | 'other'

export interface TimeSlice {
  repo: string
  tone: RepoTone
  pct: number
}

export interface DayBar {
  id: WeekdayId
  label: string
  isWeekend: boolean
  hasWork: boolean
  total: string
  fillPct: number
  slices: TimeSlice[]
}

export interface RepoLegendItem {
  repo: string
  repoName: string
  tone: RepoTone
}

export interface WeekTimeChart {
  bars: DayBar[]
  averagePct: number | null
  averageLabel: string | null
  legend: RepoLegendItem[]
}

export interface RepoShare {
  repo: string
  repoName: string
  tone: RepoTone
  time: string
  pct: number
  pctLabel: string
}

type TopicsFile = Pick<DayFile, 'topics'>

interface RepoTime {
  repo: string
  isWork: boolean
  ms: number
}

const WORK_TONES: RepoTone[] = ['repo1', 'repo2', 'repo3']
const NO_TIME = '—'
const FULL_PCT = 100

export const repoTone = (index: number, isWork: boolean): RepoTone => (isWork ? (WORK_TONES[index % WORK_TONES.length] ?? 'other') : 'other')

export const weekWorkMs = (files: DayFile[]): number => files.reduce((total, file) => total + file.stats.activeMs, 0)

const repoName = (repo: string): string => repo.split('/')[1] ?? repo

const visibleTopics = (file: TopicsFile, showOthers: boolean): Topic[] => file.topics.filter((topic) => topic.isWork || showOthers)

const intervalsOf = (topics: Topic[]): TimeRange[] => topics.flatMap((topic) => topic.intervals)

const repoTimes = (topics: Topic[]): RepoTime[] =>
  [...new Set(topics.map((topic) => topic.repo))].map((repo) => {
    const own = topics.filter((topic) => topic.repo === repo)
    return { repo, isWork: own.some((topic) => topic.isWork), ms: unionMs(intervalsOf(own)) }
  })

const rankedRepos = (topics: Topic[]): RepoLegendItem[] => {
  const times = repoTimes(topics).sort((a, b) => b.ms - a.ms)
  const work = times.filter((item) => item.isWork)
  const others = times.filter((item) => !item.isWork)
  return [
    ...work.map((item, index) => ({ repo: item.repo, repoName: repoName(item.repo), tone: repoTone(index, true) })),
    ...others.map((item) => ({ repo: item.repo, repoName: repoName(item.repo), tone: repoTone(0, false) })),
  ]
}

const weekTopics = (files: TopicsFile[], showOthers: boolean): Topic[] => files.flatMap((file) => visibleTopics(file, showOthers))

const dayBarSlices = (topics: Topic[], legend: RepoLegendItem[]): TimeSlice[] => {
  const times = repoTimes(topics)
  const sum = times.reduce((total, item) => total + item.ms, 0)
  if (sum === 0) return []
  return legend.flatMap((item) => {
    const ms = times.find((time) => time.repo === item.repo)?.ms ?? 0
    return ms > 0 ? [{ repo: item.repo, tone: item.tone, pct: (ms / sum) * FULL_PCT }] : []
  })
}

export const weekTimeChart = (files: DayFile[], weekStart: DayKey, showOthers: boolean): WeekTimeChart => {
  const legend = rankedRepos(weekTopics(files, showOthers))
  const days = weekDays(weekStart).map((weekDay) => {
    const topics = files.filter((file) => file.day === weekDay.day).flatMap((file) => visibleTopics(file, showOthers))
    return { weekDay, topics, ms: unionMs(intervalsOf(topics)) }
  })
  const highest = Math.max(0, ...days.map((day) => day.ms))
  const worked = days.filter((day) => day.ms > 0)
  const average = worked.length > 0 ? worked.reduce((total, day) => total + day.ms, 0) / worked.length : null
  const bars = days.map(({ weekDay, topics, ms }) => ({
    id: weekDay.id,
    label: compactDayLabel(weekDay.day),
    isWeekend: weekDay.isWeekend,
    hasWork: ms > 0,
    total: ms > 0 ? formatDuration(ms) : NO_TIME,
    fillPct: ms > 0 ? (ms / highest) * FULL_PCT : 0,
    slices: ms > 0 ? dayBarSlices(topics, legend) : [],
  }))
  return {
    bars,
    averagePct: average === null ? null : (average / highest) * FULL_PCT,
    averageLabel: average === null ? null : `prom. ${formatDuration(average)}`,
    legend,
  }
}

export const repoShares = (files: TopicsFile[], showOthers: boolean): RepoShare[] => {
  const topics = weekTopics(files, showOthers)
  const times = repoTimes(topics)
  const ranked = rankedRepos(topics).map((item) => ({ item, ms: times.find((time) => time.repo === item.repo)?.ms ?? 0 }))
  const pcts = percentagesOf(ranked.map(({ ms }) => ms))
  return ranked.map(({ item, ms }, index) => {
    const pct = pcts[index] ?? 0
    return { ...item, time: formatDuration(ms), pct, pctLabel: `${pct} %` }
  })
}
