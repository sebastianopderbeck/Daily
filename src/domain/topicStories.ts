import type { DayFile, MondayItem, PullRequest } from './types'
import { attachPullRequests, mondayItemFor } from './crossref'

export type TopicStory = { kind: 'story'; item: MondayItem } | { kind: 'unknown' } | { kind: 'missing' } | { kind: 'none' }

export const knownItems = ({ items, linkedItems }: DayFile['monday']): MondayItem[] => [...items, ...linkedItems]

export const topicStory = (prs: PullRequest[], items: MondayItem[]): TopicStory => {
  const item = mondayItemFor(prs, items)
  if (item) return { kind: 'story', item }
  if (prs.some((pr) => pr.mondayItemId === null)) return { kind: 'missing' }
  return prs.length > 0 ? { kind: 'unknown' } : { kind: 'none' }
}

export const topicStories = ({ topics, pullRequests, monday }: DayFile): Map<string, TopicStory> => {
  const prsByTopic = attachPullRequests(topics, [...pullRequests.open, ...pullRequests.mergedToday])
  const items = knownItems(monday)
  return new Map(topics.map((topic) => [topic.id, topicStory(prsByTopic.get(topic.id) ?? [], items)]))
}
