import type { PullRequest } from './types'

export type StatusVariant = 'review' | 'merged' | 'progress' | 'done' | 'neutral' | 'missing'

export const prVariant = (pr: PullRequest): StatusVariant => {
  if (pr.isDraft) return 'neutral'
  if (pr.state === 'MERGED') return 'merged'
  if (pr.reviewDecision === 'APPROVED') return 'done'
  return 'review'
}

const MONDAY_VARIANTS: [string, StatusVariant][] = [
  ['desarrollo', 'progress'],
  ['review', 'review'],
  ['listo', 'done'],
  ['done', 'done'],
]

export const mondayVariant = (status: string): StatusVariant => {
  const normalized = status.toLowerCase()
  return MONDAY_VARIANTS.find(([fragment]) => normalized.includes(fragment))?.[1] ?? 'neutral'
}

export const prStateLabel = (pr: PullRequest): string => {
  if (pr.isDraft) return 'borrador'
  if (pr.state === 'MERGED') return 'mergeado'
  if (pr.state === 'CLOSED') return 'cerrado'
  if (pr.reviewDecision === 'APPROVED') return 'aprobado'
  if (pr.reviewDecision === 'CHANGES_REQUESTED') return 'con cambios'
  return 'review'
}
