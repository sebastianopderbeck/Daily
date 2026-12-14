import type { DayFile } from './types'
import { attachPullRequests, mondayItemFor } from './crossref'
import { formatTimeRange } from './durations'
import { mondayVariant, prStateLabel, prVariant, type StatusVariant } from './statusVariant'

export interface TopicPrChip {
  key: string
  url: string
  label: string
  variant: StatusVariant
}

export type TopicMonday = { kind: 'item'; label: string; variant: StatusVariant; url: string } | { kind: 'missing' } | { kind: 'none' }

export interface TopicRow {
  id: string
  name: string
  repoName: string
  branch: string | null
  timeRange: string
  prompts: number
  isWork: boolean
  prs: TopicPrChip[]
  monday: TopicMonday
}

export const topicRows = ({ topics, pullRequests, monday }: DayFile, showOthers: boolean): TopicRow[] => {
  const visible = topics.filter((topic) => showOthers || topic.isWork)
  const prsByTopic = attachPullRequests(visible, [...pullRequests.open, ...pullRequests.mergedToday])
  return visible.map((topic) => {
    const prs = prsByTopic.get(topic.id) ?? []
    const item = mondayItemFor(prs, monday.items)
    const mondayCell: TopicMonday = item
      ? { kind: 'item', label: item.status, variant: mondayVariant(item.status), url: item.url }
      : prs.some((pr) => pr.mondayItemId === null)
        ? { kind: 'missing' }
        : { kind: 'none' }
    return {
      id: topic.id,
      name: topic.name,
      repoName: topic.repo.split('/').at(-1) ?? topic.repo,
      branch: topic.branch,
      timeRange: formatTimeRange(topic.start, topic.end),
      prompts: topic.prompts,
      isWork: topic.isWork,
      prs: prs.map((pr) => ({ key: `${pr.repo}#${pr.number}`, url: pr.url, label: `#${pr.number} ${prStateLabel(pr)}`, variant: prVariant(pr) })),
      monday: mondayCell,
    }
  })
}
