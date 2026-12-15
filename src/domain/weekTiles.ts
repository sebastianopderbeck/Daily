import { formatDuration, timeAgo } from './durations'
import { plural } from './daySummary'
import type { StatTile, TileComparison } from './daySummary'
import { STALE_REVIEW_MS } from './thresholds'
import type { PullRequest } from './types'
import type { WeekMetrics } from './weekComparison'
import { formatAverageDays, formatDays, lineTotals } from './weekPullRequests'

const MINUTE_MS = 60_000
const DAY_MS = 86_400_000
const TENTHS = 10
const NO_VALUE = '—'
const SAME_AS_BEFORE: TileComparison = { text: 'Igual que la semana anterior', tone: 'neutral' }

interface WeekTilesInput {
  current: WeekMetrics
  previous: WeekMetrics | null
  merged: PullRequest[]
  waiting: PullRequest[]
  daysWithWork: number
  until: Date
}

interface Change {
  diff: number
  rounded: number
  text: string
}

const compare = ({ diff, rounded, text }: Change, goodWhenUp: boolean): TileComparison => {
  if (rounded === 0) return SAME_AS_BEFORE
  const up = diff > 0
  return { text: `${up ? '▲' : '▼'} ${text} vs semana anterior`, tone: up === goodWhenUp ? 'good' : 'bad' }
}

const timeComparison = (current: WeekMetrics, previous: WeekMetrics): TileComparison => {
  const diff = current.workMs - previous.workMs
  return compare({ diff, rounded: Math.round(Math.abs(diff) / MINUTE_MS), text: formatDuration(Math.abs(diff)) }, true)
}

const mergedComparison = (current: WeekMetrics, previous: WeekMetrics): TileComparison => {
  const diff = current.merged - previous.merged
  return compare({ diff, rounded: diff, text: String(Math.abs(diff)) }, true)
}

const leadComparison = (current: WeekMetrics, previous: WeekMetrics): TileComparison | undefined => {
  if (current.leadTimeMs === null || previous.leadTimeMs === null) return undefined
  const diff = current.leadTimeMs - previous.leadTimeMs
  return compare({ diff, rounded: Math.round((Math.abs(diff) / DAY_MS) * TENTHS), text: formatDays(Math.abs(diff)) }, false)
}

const timeTile = ({ current, previous, daysWithWork }: WeekTilesInput): StatTile => {
  const comparison = previous ? timeComparison(current, previous) : undefined
  return {
    id: 'time',
    label: 'Tiempo con Claude',
    value: formatDuration(current.workMs),
    detail: comparison ? '' : plural(daysWithWork, 'día con trabajo', 'días con trabajo'),
    comparison,
  }
}

const mergedTile = ({ current, previous, merged }: WeekTilesInput): StatTile => {
  const { additions, deletions } = lineTotals(merged)
  return {
    id: 'merged',
    label: 'PRs mergeados',
    value: String(current.merged),
    detail: `${additions} ${deletions} líneas`,
    comparison: previous ? mergedComparison(current, previous) : undefined,
  }
}

const leadTile = ({ current, previous, merged }: WeekTilesInput): StatTile => {
  const label = 'De abierto a mergeado'
  if (current.leadTimeMs === null) return { id: 'lead', label, value: NO_VALUE, detail: 'Sin PRs mergeados' }
  const comparison = previous ? leadComparison(current, previous) : undefined
  return {
    id: 'lead',
    label,
    value: formatAverageDays(current.leadTimeMs),
    detail: comparison ? '' : `Promedio de ${plural(merged.length, 'mergeado', 'mergeados')}`,
    comparison,
  }
}

const waitingTile = ({ waiting, until }: WeekTilesInput): StatTile => {
  const label = 'Esperando review'
  const oldest = [...waiting].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0]
  if (!oldest) return { id: 'waiting', label, value: '0', detail: 'Nada esperando review' }
  return {
    id: 'waiting',
    label,
    value: String(waiting.length),
    detail: `El más viejo: #${oldest.number}, ${timeAgo(oldest.createdAt, until)}`,
    alert: until.getTime() - oldest.createdAt.getTime() > STALE_REVIEW_MS,
  }
}

export const weekTiles = (input: WeekTilesInput): StatTile[] => [timeTile(input), mergedTile(input), leadTile(input), waitingTile(input)]
