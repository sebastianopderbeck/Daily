import { mergeIntervals, unionMs } from './activeTime'
import { prsForBranch, isWaitingReview } from './crossref'
import { compactDayLabel } from './dayLabels'
import { dayKeyOf } from './days'
import { formatCount, formatDuration, timeAgo } from './durations'
import type { PrListItem } from './prPanel'
import { STALE_REVIEW_MS } from './thresholds'
import type { DayFile, PullRequest } from './types'
import type { WeekTopic } from './weekTopics'

const DAY_MS = 86_400_000
const MINUS = '−'

export interface MergedPrItem {
  key: string
  number: number
  title: string
  url: string
  meta: string
  additions: string
  deletions: string
  when: string
  claudeTime: string | null
}

export interface WeekPrPanel {
  merged: MergedPrItem[]
  waiting: PrListItem[]
  drafts: PrListItem[]
}

interface WeekPrPanelInput {
  files: DayFile[]
  allTopics: WeekTopic[]
  until: Date
}

const repoName = (pr: PullRequest): string => pr.repo.split('/').at(-1) ?? pr.repo

const prKey = (pr: PullRequest): string => `${pr.repo}#${pr.number}`

const byDay = (files: DayFile[]): DayFile[] => [...files].sort((a, b) => a.day.localeCompare(b.day))

const mergedTime = (pr: PullRequest): number => pr.mergedAt?.getTime() ?? 0

export const mergedInWeek = (files: DayFile[]): PullRequest[] => {
  const unique = new Map(
    byDay(files)
      .flatMap((file) => file.pullRequests.mergedToday)
      .map((pr) => [prKey(pr), pr]),
  )
  return [...unique.values()].sort((a, b) => mergedTime(b) - mergedTime(a))
}

export const openAtWeekEnd = (files: DayFile[]): PullRequest[] => byDay(files).at(-1)?.pullRequests.open ?? []

const leadTimeMs = (pr: PullRequest): number | null => (pr.mergedAt ? pr.mergedAt.getTime() - pr.createdAt.getTime() : null)

export const averageLeadTimeMs = (prs: PullRequest[]): number | null => {
  const leadTimes = prs.map(leadTimeMs).filter((ms): ms is number => ms !== null)
  return leadTimes.length === 0 ? null : leadTimes.reduce((total, ms) => total + ms, 0) / leadTimes.length
}

const plural = (days: number): string => (days === 1 ? '1 día' : `${formatCount(days)} días`)

const SAME_DAY = 'mismo día'

export const formatLeadTime = (ms: number): string => (ms < DAY_MS ? SAME_DAY : plural(Math.round(ms / DAY_MS)))

export const formatDays = (ms: number): string => {
  const days = Math.round((ms / DAY_MS) * 10) / 10
  return `${days.toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${days === 1 ? 'día' : 'días'}`
}

export const formatAverageDays = (ms: number): string => (ms < DAY_MS ? SAME_DAY : formatDays(ms))

const signedLines = (additions: number, deletions: number): { additions: string; deletions: string } => ({
  additions: `+${formatCount(additions)}`,
  deletions: `${MINUS}${formatCount(deletions)}`,
})

const sum = (prs: PullRequest[], pick: (pr: PullRequest) => number): number => prs.reduce((total, pr) => total + pick(pr), 0)

export const lineTotals = (prs: PullRequest[]): { additions: string; deletions: string } =>
  signedLines(
    sum(prs, (pr) => pr.additions),
    sum(prs, (pr) => pr.deletions),
  )

const claudeTimeOf = (pr: PullRequest, allTopics: WeekTopic[]): string | null => {
  const matching = allTopics.filter((topic) => prsForBranch([pr], topic.repo, topic.branch).length > 0)
  const ms = unionMs(mergeIntervals(matching.flatMap((topic) => topic.intervals)))
  return ms > 0 ? `${formatDuration(ms)} con Claude` : null
}

const whenOf = (pr: PullRequest): string => {
  const lead = leadTimeMs(pr)
  const day = pr.mergedAt ? compactDayLabel(dayKeyOf(pr.mergedAt)) : ''
  return lead === null ? day : `${day} · ${formatLeadTime(lead)}`
}

const toMergedItem = (pr: PullRequest, allTopics: WeekTopic[]): MergedPrItem => ({
  key: prKey(pr),
  number: pr.number,
  title: pr.title,
  url: pr.url,
  meta: `${repoName(pr)} · ${pr.changedFiles} archivos`,
  ...signedLines(pr.additions, pr.deletions),
  when: whenOf(pr),
  claudeTime: claudeTimeOf(pr, allTopics),
})

const isOverdue = (pr: PullRequest, until: Date): boolean => until.getTime() - pr.createdAt.getTime() > STALE_REVIEW_MS

const toOpenItem = (pr: PullRequest, until: Date, stale: boolean): PrListItem => ({
  key: prKey(pr),
  number: pr.number,
  title: pr.title,
  url: pr.url,
  meta: `${repoName(pr)} · ${timeAgo(pr.createdAt, until)}`,
  stale,
})

export const weekPrPanel = ({ files, allTopics, until }: WeekPrPanelInput): WeekPrPanel => {
  const open = openAtWeekEnd(files)
  return {
    merged: mergedInWeek(files).map((pr) => toMergedItem(pr, allTopics)),
    waiting: open
      .filter(isWaitingReview)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((pr) => toOpenItem(pr, until, isOverdue(pr, until))),
    drafts: open.filter((pr) => pr.isDraft).map((pr) => toOpenItem(pr, until, false)),
  }
}
