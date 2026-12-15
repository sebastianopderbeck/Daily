import { mergeIntervals, unionMs } from './activeTime'
import { prsForBranch } from './crossref'
import { formatDuration } from './durations'
import { percentagesOf } from './percentages'
import type { PullRequest } from './types'
import type { WeekTopic } from './weekTopics'

export type OutcomeId = 'mergeado' | 'abierto' | 'sin-pr'

export interface OutcomeRow {
  id: OutcomeId
  label: string
  time: string
  pct: number
  pctLabel: string
}

const OUTCOMES: { id: OutcomeId; label: string }[] = [
  { id: 'mergeado', label: 'Mergeado' },
  { id: 'abierto', label: 'Sigue abierto' },
  { id: 'sin-pr', label: 'Sin PR' },
]

const outcomeOf = (topic: WeekTopic, prs: PullRequest[]): OutcomeId => {
  const own = prsForBranch(prs, topic.repo, topic.branch)
  if (own.some((item) => item.state === 'MERGED')) return 'mergeado'
  if (own.some((item) => item.state === 'OPEN')) return 'abierto'
  return 'sin-pr'
}

export const weekOutcome = (topics: WeekTopic[], prs: PullRequest[]): OutcomeRow[] => {
  const times = OUTCOMES.map(({ id, label }) => {
    const own = topics.filter((topic) => outcomeOf(topic, prs) === id)
    return { id, label, ms: unionMs(mergeIntervals(own.flatMap((topic) => topic.intervals))) }
  })
  if (times.every(({ ms }) => ms === 0)) return []
  const pcts = percentagesOf(times.map(({ ms }) => ms))
  return times.map(({ id, label, ms }, index) => {
    const pct = pcts[index] ?? 0
    return { id, label, time: formatDuration(ms), pct, pctLabel: `${pct} %` }
  })
}
