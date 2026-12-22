import type { DayFile, DayKey, PullRequest, TimeRange, Topic } from './types'
import { unionMs } from './activeTime'
import { attachPullRequests, prsForBranch } from './crossref'
import { formatDuration } from './durations'
import { describePr } from './scriptInput'
import { DUET_MAX_COMMITS, DUET_MAX_TOPICS } from './thresholds'
import { formatLocalIso } from './timezone'
import { repoShares } from './weekTime'
import { aggregateTopics } from './weekTopics'

export interface DuetRepoTime {
  repo: string
  tiempo: string
}

export interface DuetTopic {
  id: string
  nombre: string
  repo: string
  rama: string | null
  tiempo: string
  prs: string[]
  commits: string[]
}

export interface DuetWindowSummary {
  tipo: 'ventana'
  dia: DayKey
  generado: string
  desde: string
  hasta: string
  tiempoTotal: string
  porRepo: DuetRepoTime[]
  temas: DuetTopic[]
  slack: { desde: string; canales: string[] } | null
}

export interface DuetWeekTopic extends Omit<DuetTopic, 'commits'> {
  dias: DayKey[]
  resumen: string | null
}

export interface DuetWeekSummary {
  tipo: 'semana'
  semana: DayKey
  generado: string
  hasta: string
  tiempoTotal: string
  porDia: { dia: DayKey; tiempo: string }[]
  porRepo: DuetRepoTime[]
  temas: DuetWeekTopic[]
}

export type WeekSource = Pick<DayFile, 'day' | 'topics' | 'topicSummaries'> & { prs: PullRequest[] }

const workOf = (topics: Topic[]): Topic[] => topics.filter((topic) => topic.isWork)

const timeOf = (topics: Topic[]): string => formatDuration(unionMs(topics.flatMap((topic) => topic.intervals)))

const repoTimesOf = (files: Pick<DayFile, 'topics'>[]): DuetRepoTime[] => repoShares(files, false).map(({ repo, time }) => ({ repo, tiempo: time }))

export const windowSummary = ({
  day,
  range,
  topics,
  prs,
  slack,
  now,
}: {
  day: DayKey
  range: TimeRange
  topics: Topic[]
  prs: PullRequest[]
  slack: { start: Date; channels: string[] } | null
  now: Date
}): DuetWindowSummary => {
  const work = workOf(topics)
  const prsByTopic = attachPullRequests(work, prs)
  return {
    tipo: 'ventana',
    dia: day,
    generado: formatLocalIso(now),
    desde: formatLocalIso(range.start),
    hasta: formatLocalIso(now < range.end ? now : range.end),
    tiempoTotal: timeOf(work),
    porRepo: repoTimesOf([{ topics: work }]),
    temas: work.slice(0, DUET_MAX_TOPICS).map((topic) => ({
      id: topic.id,
      nombre: topic.name,
      repo: topic.repo,
      rama: topic.branch,
      tiempo: formatDuration(topic.activeMs),
      prs: (prsByTopic.get(topic.id) ?? []).map(describePr),
      commits: topic.commits.slice(-DUET_MAX_COMMITS).map((commit) => commit.headline),
    })),
    slack: slack ? { desde: formatLocalIso(slack.start), canales: slack.channels } : null,
  }
}

const latestPrs = (sources: WeekSource[]): PullRequest[] => [
  ...new Map(sources.flatMap(({ prs }) => prs).map((pr) => [`${pr.repo}#${pr.number}`, pr])).values(),
]

const lastSummary = (sources: WeekSource[], topicId: string): string | null =>
  sources
    .map(({ topicSummaries }) => topicSummaries[topicId])
    .filter((summary) => summary !== undefined)
    .at(-1) ?? null

export const weekSummaryForDuet = ({ week, sources, now }: { week: DayKey; sources: WeekSource[]; now: Date }): DuetWeekSummary => {
  const sorted = [...sources].sort((a, b) => a.day.localeCompare(b.day))
  const prs = latestPrs(sorted)
  return {
    tipo: 'semana',
    semana: week,
    generado: formatLocalIso(now),
    hasta: formatLocalIso(now),
    tiempoTotal: timeOf(sorted.flatMap(({ topics }) => workOf(topics))),
    porDia: sorted.map(({ day, topics }) => ({ dia: day, tiempo: timeOf(workOf(topics)) })),
    porRepo: repoTimesOf(sorted),
    temas: aggregateTopics(sorted, false)
      .slice(0, DUET_MAX_TOPICS)
      .map((topic) => ({
        id: topic.id,
        nombre: topic.name,
        repo: topic.repo,
        rama: topic.branch,
        tiempo: formatDuration(topic.activeMs),
        dias: topic.days,
        prs: prsForBranch(prs, topic.repo, topic.branch).map(describePr),
        resumen: lastSummary(sorted, topic.id),
      })),
  }
}
