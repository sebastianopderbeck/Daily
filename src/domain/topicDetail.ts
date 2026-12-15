import type { DayFile, MondayItem, PullRequest, Topic } from './types'
import { attachPullRequests, mondayItemFor } from './crossref'
import { knownItems } from './topicStories'
import { groupCommits } from './commitGroups'
import { formatCount } from './durations'
import { prStateLabel, prVariant, type StatusVariant } from './statusVariant'
import { formatLocalTime } from './timezone'

export interface TopicStep {
  key: string
  time: string
  title: string
  detail: string | null
  lines: string[]
  kind: 'start' | 'commits' | 'end'
}

export interface TopicPullRequest {
  key: string
  number: number
  title: string
  url: string
  label: string
  variant: StatusVariant
  meta: string
  additions: string
  deletions: string
}

const plural = (count: number, singular: string, pluralForm: string): string => `${count} ${count === 1 ? singular : pluralForm}`

export const topicSteps = (topic: Topic): TopicStep[] => [
  {
    key: 'start',
    time: formatLocalTime(topic.start),
    title: 'Empieza a trabajar con Claude',
    detail: `${plural(topic.prompts, 'prompt', 'prompts')} · ≈ ${formatCount(topic.toolUses)} acciones`,
    lines: [],
    kind: 'start',
  },
  ...groupCommits(topic.commits).map((group) => ({
    key: group[0]?.sha ?? '',
    time: group[0] ? formatLocalTime(group[0].at) : '',
    title: plural(group.length, 'commit', 'commits'),
    detail: null,
    lines: group.map((commit) => commit.headline),
    kind: 'commits' as const,
  })),
  { key: 'end', time: formatLocalTime(topic.end), title: 'Última actividad', detail: null, lines: [], kind: 'end' },
]

const prsOf = (file: DayFile, topic: Topic): PullRequest[] =>
  attachPullRequests([topic], [...file.pullRequests.open, ...file.pullRequests.mergedToday]).get(topic.id) ?? []

export const topicPullRequests = (file: DayFile, topic: Topic): TopicPullRequest[] =>
  prsOf(file, topic).map((pr) => ({
    key: `${pr.repo}#${pr.number}`,
    number: pr.number,
    title: pr.title,
    url: pr.url,
    label: prStateLabel(pr),
    variant: prVariant(pr),
    meta: [pr.commits.length > 0 ? plural(pr.commits.length, 'commit', 'commits') : null, `${pr.changedFiles} archivos`].filter(Boolean).join(' · '),
    additions: `+${formatCount(pr.additions)}`,
    deletions: `−${formatCount(pr.deletions)}`,
  }))

export const topicMonday = (file: DayFile, topic: Topic): MondayItem | null => mondayItemFor(prsOf(file, topic), knownItems(file.monday))
