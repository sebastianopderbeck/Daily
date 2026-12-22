import { mergeIntervals, unionMs } from './activeTime'
import { prsForBranch } from './crossref'
import { longDayLabel } from './dayLabels'
import { formatDuration } from './durations'
import { routeToHash } from './navigation'
import { mondayCell, prChips, type TopicMonday, type TopicPrChip } from './topicRows'
import { topicStory } from './topicStories'
import type { DayFile, DayKey, MondayItem, PullRequest, TimeRange, Topic } from './types'
import { weekDays, type WeekdayId } from './weeks'

const WEEK_TOPICS_LIMIT = 5

export interface WeekTopic {
  id: string
  repo: string
  branch: string | null
  name: string
  isWork: boolean
  days: DayKey[]
  lastDay: DayKey
  intervals: TimeRange[]
  activeMs: number
  prompts: number
}

export interface WeekTopicRow {
  id: string
  name: string
  repoName: string
  branch: string | null
  days: { id: WeekdayId; label: string; active: boolean }[]
  time: string
  prompts: number
  prs: TopicPrChip[]
  monday: TopicMonday
  href: string
}

export interface WeekTopicsTable {
  rows: WeekTopicRow[]
  rest: string | null
}

interface TopicOnDay {
  day: DayKey
  topic: Topic
}

const joinTopic = (occurrences: TopicOnDay[]): WeekTopic => {
  const sorted = [...occurrences].sort((a, b) => a.day.localeCompare(b.day))
  const busiest = sorted.reduce((best, current) => (current.topic.prompts > best.topic.prompts ? current : best))
  const intervals = mergeIntervals(sorted.flatMap(({ topic }) => topic.intervals))
  const days = sorted.map(({ day }) => day)
  return {
    id: busiest.topic.id,
    repo: busiest.topic.repo,
    branch: busiest.topic.branch,
    name: busiest.topic.name,
    isWork: busiest.topic.isWork,
    days,
    lastDay: days[days.length - 1] ?? busiest.day,
    intervals,
    activeMs: unionMs(intervals),
    prompts: sorted.reduce((total, { topic }) => total + topic.prompts, 0),
  }
}

export const aggregateTopics = (files: Pick<DayFile, 'day' | 'topics'>[], showOthers: boolean): WeekTopic[] => {
  const occurrences = files.flatMap((file) => file.topics.filter((topic) => showOthers || topic.isWork).map((topic) => ({ day: file.day, topic })))
  const byId = occurrences.reduce((groups, occurrence) => {
    groups.set(occurrence.topic.id, [...(groups.get(occurrence.topic.id) ?? []), occurrence])
    return groups
  }, new Map<string, TopicOnDay[]>())
  return [...byId.values()].map(joinTopic).sort((a, b) => b.activeMs - a.activeMs)
}

interface WeekTopicsInput {
  topics: WeekTopic[]
  weekStart: DayKey
  prs: PullRequest[]
  mondayItems: MondayItem[]
}

const restLabel = (left: WeekTopic[]): string | null => {
  if (left.length === 0) return null
  const duration = formatDuration(unionMs(mergeIntervals(left.flatMap((topic) => topic.intervals))))
  return `+ ${left.length} ${left.length === 1 ? 'tema más' : 'temas más'} · ${duration}`
}

export const weekTopicsTable = ({ topics, weekStart, prs, mondayItems }: WeekTopicsInput): WeekTopicsTable => {
  const calendar = weekDays(weekStart)
  const rows = topics.slice(0, WEEK_TOPICS_LIMIT).map((topic): WeekTopicRow => {
    const branchPrs = prsForBranch(prs, topic.repo, topic.branch)
    return {
      id: topic.id,
      name: topic.name,
      repoName: topic.repo.split('/').at(-1) ?? topic.repo,
      branch: topic.branch,
      days: calendar.map(({ id, day }) => ({ id, label: longDayLabel(day), active: topic.days.includes(day) })),
      time: formatDuration(topic.activeMs),
      prompts: topic.prompts,
      prs: prChips(branchPrs),
      monday: mondayCell(topicStory(branchPrs, mondayItems)),
      href: routeToHash({ period: 'dia', day: topic.lastDay, view: 'tema', topicId: topic.id }),
    }
  })
  return { rows, rest: restLabel(topics.slice(WEEK_TOPICS_LIMIT)) }
}
