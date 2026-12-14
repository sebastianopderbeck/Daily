import type { DailyScript, MondayItem, PullRequest, Topic } from './types'
import { BIG_PR_FILES, MAX_NECESITO, STALE_REVIEW_MS } from './thresholds'
import { isWaitingReview } from './crossref'

const MAX_AYER = 6
const HOUR_MS = 3_600_000
const HOURS_BEFORE_DAYS = 48

interface RuleScriptParams {
  topics: Topic[]
  prsByTopic: Map<string, PullRequest[]>
  openPrs: PullRequest[]
  items: MondayItem[]
  inProgressLabel: string
  now: Date
}

const waitingFor = (createdAt: Date, now: Date): string => {
  const hours = Math.floor((now.getTime() - createdAt.getTime()) / HOUR_MS)
  return hours > HOURS_BEFORE_DAYS ? `${Math.floor(hours / 24)} días` : `${hours} h`
}

const ayerLine = (topic: Topic, prs: PullRequest[]): string => (prs.length > 0 ? `${topic.name} (${prs.map((pr) => `#${pr.number}`).join(', ')})` : topic.name)

const isStale = (pr: PullRequest, now: Date): boolean => isWaitingReview(pr) && now.getTime() - pr.createdAt.getTime() > STALE_REVIEW_MS

const prKey = (pr: PullRequest): string => `${pr.repo}#${pr.number}`

const needsFor = (pr: PullRequest, now: Date): string[] => [
  ...(isStale(pr, now) ? [`Review de #${pr.number} (${pr.title}): esperando hace ${waitingFor(pr.createdAt, now)}`] : []),
  ...(pr.changedFiles > BIG_PR_FILES ? [`#${pr.number} toca ${pr.changedFiles} archivos`] : []),
]

export const ruleNecesito = ({ prsByTopic, openPrs, now }: Pick<RuleScriptParams, 'prsByTopic' | 'openPrs' | 'now'>): string[] => {
  const ofTheDay = new Set([...prsByTopic.values()].flat().map(prKey))
  const isOfTheDay = (pr: PullRequest): number => Number(ofTheDay.has(prKey(pr)))
  return [...openPrs].sort((a, b) => isOfTheDay(b) - isOfTheDay(a) || b.createdAt.getTime() - a.createdAt.getTime()).flatMap((pr) => needsFor(pr, now))
}

export const ruleScript = ({ topics, prsByTopic, openPrs, items, inProgressLabel, now }: RuleScriptParams): DailyScript => {
  const workTopics = topics.filter((topic) => topic.isWork)
  if (workTopics.length === 0) return { ayer: [], hoy: [], necesito: [], source: 'rules' }
  return {
    ayer: workTopics.slice(0, MAX_AYER).map((topic) => ayerLine(topic, prsByTopic.get(topic.id) ?? [])),
    hoy: items.filter((item) => item.status === inProgressLabel).map((item) => item.name),
    necesito: ruleNecesito({ prsByTopic, openPrs, now }).slice(0, MAX_NECESITO),
    source: 'rules',
  }
}
