import type { DayKey, MondayItem, PullRequest, TimeRange, Topic } from './types'
import { addDays, dayKeyOf, isWeekend } from './days'
import { formatLocalTime } from './timezone'
import { prsWithoutItem } from './crossref'

export interface ScriptTopic {
  id: string
  name: string
  repo: string
  branch: string | null
  start: string
  end: string
  prompts: string[]
  commits: string[]
  prs: string[]
}

export interface ScriptWindow {
  desde: string
  hasta: string
}

export interface ScriptInput {
  day: DayKey
  ventana?: ScriptWindow
  topics: ScriptTopic[]
  openPrs: string[]
  mondayItems: { name: string; status: string }[]
  ruleNecesito: string[]
}

const prStatusText = (pr: PullRequest): string => {
  if (pr.isDraft) return 'borrador'
  if (pr.state === 'MERGED') return 'mergeado'
  if (pr.state === 'CLOSED') return 'cerrado'
  if (pr.reviewDecision === 'APPROVED') return 'aprobado'
  if (pr.reviewDecision === 'CHANGES_REQUESTED') return 'con cambios pedidos'
  return 'esperando review'
}

export const describePr = (pr: PullRequest): string => `#${pr.number} ${pr.title} (${prStatusText(pr)}, ${pr.changedFiles} archivos)`

const stamp = (date: Date): string => `${dayKeyOf(date)} ${formatLocalTime(date)}`

const workOf = (topics: Topic[] | undefined): Topic[] => (topics ?? []).filter((topic) => topic.isWork)

export const scriptTopicsFor = (day: DayKey, topicsByDay: Map<DayKey, Topic[]>): Topic[] => {
  const own = workOf(topicsByDay.get(day))
  if (isWeekend(day)) return own
  const following: Topic[] = []
  for (let next = addDays(day, 1); isWeekend(next) && topicsByDay.has(next); next = addDays(next, 1)) {
    following.push(...workOf(topicsByDay.get(next)).map((topic) => ({ ...topic, id: `${next}:${topic.id}` })))
  }
  return [...own, ...following]
}

export const buildScriptInput = ({
  day,
  topics,
  prsByTopic,
  openPrs,
  items,
  ruleNecesito,
  ventana,
}: {
  day: DayKey
  topics: Topic[]
  prsByTopic: Map<string, PullRequest[]>
  openPrs: PullRequest[]
  items: MondayItem[]
  ruleNecesito: string[]
  ventana?: TimeRange
}): ScriptInput => ({
  day,
  ...(ventana ? { ventana: { desde: stamp(ventana.start), hasta: stamp(ventana.end) } } : {}),
  topics: topics.map((topic) => ({
    id: topic.id,
    name: topic.name,
    repo: topic.repo,
    branch: topic.branch,
    start: stamp(topic.start),
    end: stamp(topic.end),
    prompts: topic.promptSamples,
    commits: topic.commits.map((commit) => commit.headline),
    prs: (prsByTopic.get(topic.id) ?? []).map(describePr),
  })),
  openPrs: openPrs.map(describePr),
  mondayItems: items.map(({ name, status }) => ({ name, status })),
  ruleNecesito: [
    ...ruleNecesito,
    ...prsWithoutItem(openPrs)
      .filter((pr) => !pr.isDraft)
      .map((pr) => `#${pr.number} no tiene item en Monday`),
  ],
})
