import type { DayFile, PullRequest } from './types'
import { attachPullRequests } from './crossref'
import { knownItems, topicStory, type TopicStory } from './topicStories'
import { formatSpan } from './durations'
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

export const mondayCell = (story: TopicStory): TopicMonday => {
  if (story.kind === 'story') return { kind: 'item', label: story.item.status, variant: mondayVariant(story.item.status), url: story.item.url }
  return story.kind === 'missing' ? { kind: 'missing' } : { kind: 'none' }
}

export const prChips = (prs: PullRequest[]): TopicPrChip[] =>
  prs.map((pr) => ({ key: `${pr.repo}#${pr.number}`, url: pr.url, label: `#${pr.number} ${prStateLabel(pr)}`, variant: prVariant(pr) }))

export const topicRows = ({ topics, pullRequests, monday }: DayFile, showOthers: boolean): TopicRow[] => {
  const visible = topics.filter((topic) => showOthers || topic.isWork)
  const prsByTopic = attachPullRequests(visible, [...pullRequests.open, ...pullRequests.mergedToday])
  const items = knownItems(monday)
  return visible.map((topic) => {
    const prs = prsByTopic.get(topic.id) ?? []
    return {
      id: topic.id,
      name: topic.name,
      repoName: topic.repo.split('/').at(-1) ?? topic.repo,
      branch: topic.branch,
      timeRange: formatSpan(topic.start, topic.end),
      prompts: topic.prompts,
      isWork: topic.isWork,
      prs: prChips(prs),
      monday: mondayCell(topicStory(prs, items)),
    }
  })
}
