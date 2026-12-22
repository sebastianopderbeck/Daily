import { compactDayLabel } from './dayLabels'
import { formatTimeRange } from './durations'
import type { LinkTarget, PullRequest } from './types'

type PrTarget = Extract<LinkTarget, { kind: 'pr' }>

const SHORT_SHA_LENGTH = 7

export const shortSha = (sha: string): string => sha.slice(0, SHORT_SHA_LENGTH)

export const latestCommitAt = (pullRequest: PullRequest): Date | null =>
  pullRequest.commits.reduce<Date | null>((latest, commit) => (latest === null || commit.at > latest ? commit.at : latest), null)

export const prStateLabel = (target: PrTarget): string => {
  if (target.state === 'MERGED') return 'mergeado'
  if (target.state === 'CLOSED') return 'cerrado'
  return target.isDraft ? 'borrador' : 'abierto'
}

export const linkIdOf = (target: LinkTarget): string => {
  switch (target.kind) {
    case 'tema':
      return `tema:${target.day}:${target.topicId}`
    case 'commit':
      return `commit:${target.sha}`
    case 'pr':
      return `pr:${target.repo}#${target.number}`
    case 'monday':
      return `monday:${target.itemId}`
  }
}

export const activityOf = (target: LinkTarget): Date | null => {
  switch (target.kind) {
    case 'tema':
      return target.end
    case 'commit':
      return target.at
    case 'pr':
      return target.mergedAt ?? target.lastCommitAt ?? target.createdAt
    case 'monday':
      return null
  }
}

export const movesStatus = (target: LinkTarget): boolean => {
  if (target.kind === 'monday') return false
  return !(target.kind === 'pr' && target.state === 'CLOSED')
}

export const linkLabel = (target: LinkTarget): string => {
  switch (target.kind) {
    case 'tema':
      return `la sesión del ${compactDayLabel(target.day)} ${formatTimeRange(target.start, target.end)}`
    case 'commit':
      return `el commit ${shortSha(target.sha)}`
    case 'pr':
      return `#${target.number}`
    case 'monday':
      return target.name
  }
}
