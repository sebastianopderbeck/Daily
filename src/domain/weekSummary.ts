import { isWaitingReview } from './crossref'
import type { StatTile } from './daySummary'
import { mondayMoves, weekMondayItems, type MondayMovesPanel } from './mondayMoves'
import type { DayFile, DayKey, WeekSnapshots } from './types'
import { previousWeekMetrics, weekMetrics } from './weekComparison'
import { emptyWeekHeader, weekHeader, type WeekHeader } from './weekHeader'
import { weekOutcome, type OutcomeRow } from './weekOutcome'
import { mergedInWeek, openAtWeekEnd, weekPrPanel, type WeekPrPanel } from './weekPullRequests'
import { weekTiles } from './weekTiles'
import { repoShares, weekTimeChart, type RepoShare, type WeekTimeChart } from './weekTime'
import { aggregateTopics, weekTopicsTable, type WeekTopicsTable } from './weekTopics'
import { filesOfWeek, weekCoverage } from './weeks'

export interface WeekSummary {
  header: WeekHeader
  tiles: StatTile[]
  time: WeekTimeChart
  repos: RepoShare[]
  outcome: OutcomeRow[]
  topics: WeekTopicsTable
  prs: WeekPrPanel
  monday: MondayMovesPanel
  workLabel: string
}

export interface EmptyWeek {
  header: WeekHeader
  workLabel: string
}

interface WeekSummaryInput {
  days: Record<DayKey, DayFile>
  weeks: Record<DayKey, WeekSnapshots>
  weekStart: DayKey
  showOthers: boolean
}

export const weekSummary = ({ days, weeks, weekStart, showOthers }: WeekSummaryInput): WeekSummary | null => {
  const files = filesOfWeek(days, weekStart)
  const coverage = weekCoverage(files)
  const last = files.at(-1)
  if (!coverage || !last) return null

  const { workLabel } = last
  const snapshots = weeks[weekStart]
  const merged = mergedInWeek(files)
  const open = openAtWeekEnd(files)
  const weekTopics = aggregateTopics(files, showOthers)
  const prs = [...merged, ...open]
  const daysWithWork = files.filter((file) => file.stats.sessions > 0).length

  return {
    header: weekHeader({ weekStart, files, coverage, workLabel }),
    tiles: weekTiles({
      current: weekMetrics(files),
      previous: previousWeekMetrics(days, weekStart, coverage),
      merged,
      waiting: open.filter(isWaitingReview),
      daysWithWork,
      until: coverage.until,
    }),
    time: weekTimeChart(files, weekStart, showOthers),
    repos: repoShares(files, showOthers),
    outcome: weekOutcome(weekTopics, prs),
    topics: weekTopicsTable({ topics: weekTopics, weekStart, prs, mondayItems: weekMondayItems(snapshots, files) }),
    prs: weekPrPanel({ files, allTopics: aggregateTopics(Object.values(days), true), until: coverage.until }),
    monday: mondayMoves(snapshots),
    workLabel,
  }
}

const latestWorkLabel = (days: Record<DayKey, DayFile>): string =>
  Object.values(days)
    .sort((a, b) => a.day.localeCompare(b.day))
    .at(-1)?.workLabel ?? ''

export const emptyWeek = (days: Record<DayKey, DayFile>, weekStart: DayKey): EmptyWeek => ({
  header: emptyWeekHeader(weekStart),
  workLabel: latestWorkLabel(days),
})
