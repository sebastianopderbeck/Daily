import type { DayFile, MondayItem, PullRequest } from './types'
import { prsWithoutItem } from './crossref'
import { mondayVariant, type StatusVariant } from './statusVariant'

const VARIANT_ORDER: StatusVariant[] = ['progress', 'review', 'neutral', 'missing', 'merged', 'done']
const MAX_NEXT = 5
const MAX_NAMED_PRS = 2

export interface StatusSegment {
  status: string
  count: number
  pct: number
  variant: StatusVariant
}

export interface MondayPanel {
  group: string | null
  segments: StatusSegment[]
  today: MondayItem[]
  next: MondayItem[]
  missingText: string | null
  boardUrl: string | null
}

const missingTextFor = (prs: PullRequest[]): string | null => {
  const [first] = prs
  if (!first) return null
  if (prs.length === 1) return `#${first.number} (${first.title}) no tiene item en Monday.`
  const named = prs.slice(0, MAX_NAMED_PRS).map((pr) => `#${pr.number}`)
  const rest = prs.length - named.length
  return rest > 0 ? `${named.join(', ')} y ${rest} más no tienen item en Monday.` : `${named.join(' y ')} no tienen item en Monday.`
}

export const mondayPanel = ({ monday, pullRequests }: DayFile): MondayPanel => {
  const counts = monday.items.reduce((byStatus, item) => byStatus.set(item.status, (byStatus.get(item.status) ?? 0) + 1), new Map<string, number>())
  const total = monday.items.length
  const segments = [...counts]
    .map(([status, count]) => ({ status, count, pct: total > 0 ? (count / total) * 100 : 0, variant: mondayVariant(status) }))
    .sort((a, b) => VARIANT_ORDER.indexOf(a.variant) - VARIANT_ORDER.indexOf(b.variant))
  return {
    group: monday.items[0]?.group ?? null,
    segments,
    today: monday.items.filter((item) => item.status === monday.inProgressLabel),
    next: monday.items.filter((item) => item.status !== monday.inProgressLabel && mondayVariant(item.status) === 'neutral').slice(0, MAX_NEXT),
    missingText: missingTextFor(prsWithoutItem([...pullRequests.open.filter((pr) => !pr.isDraft), ...pullRequests.mergedToday])),
    boardUrl: monday.boardUrl,
  }
}
