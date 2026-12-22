import type { PendingQuestion } from './pendingAnswers'
import type { InboxGroup, InboxGroupId } from './pendingInbox'

export interface RowNeighbours {
  groupId: InboxGroupId | null
  permalinks: string[]
}

const nearestFirst = <T>(items: T[], index: number): T[] => (index < 0 ? [] : [...items.slice(index + 1), ...items.slice(0, index).reverse()])

export const rowNeighbours = (groups: InboxGroup[], permalink: string): RowNeighbours => {
  const group = groups.find(({ rows }) => rows.some((row) => row.permalink === permalink))
  if (!group) return { groupId: null, permalinks: [] }
  const permalinks = group.rows.map((row) => row.permalink)
  return { groupId: group.id, permalinks: nearestFirst(permalinks, permalinks.indexOf(permalink)) }
}

export const questionNeighbours = (questions: PendingQuestion[], key: string): string[] => {
  const keys = questions.map((question) => question.key)
  return nearestFirst(keys, keys.indexOf(key))
}
