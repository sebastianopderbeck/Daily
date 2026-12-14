import type { DayFile, PullRequest } from './types'
import { isWaitingReview } from './crossref'
import { timeAgo } from './durations'
import { BIG_PR_FILES, STALE_REVIEW_MS } from './thresholds'
import { formatLocalTime } from './timezone'

const MAX_LISTED = 8

export const MY_OPEN_PRS_URL = 'https://github.com/pulls?q=is%3Apr+is%3Aopen+author%3A%40me'

export interface PrListItem {
  key: string
  number: number
  title: string
  url: string
  meta: string
  stale: boolean
}

export interface PrPanel {
  waiting: PrListItem[]
  waitingTotal: number
  drafts: PrListItem[]
  merged: PrListItem[]
  moreUrl: string
}

const repoName = (pr: PullRequest): string => pr.repo.split('/').at(-1) ?? pr.repo

const toItem = (pr: PullRequest, meta: string, stale = false): PrListItem => ({
  key: `${pr.repo}#${pr.number}`,
  number: pr.number,
  title: pr.title,
  url: pr.url,
  meta,
  stale,
})

export const prPanel = ({ topics, pullRequests, generatedAt }: DayFile): PrPanel => {
  const now = new Date(generatedAt)
  const branchesOfDay = new Set(topics.map((topic) => `${topic.repo}:${topic.branch}`))
  const isOfDay = (pr: PullRequest): boolean => branchesOfDay.has(`${pr.repo}:${pr.branch}`)
  const waiting = pullRequests.open
    .filter(isWaitingReview)
    .sort((a, b) => Number(isOfDay(b)) - Number(isOfDay(a)) || b.createdAt.getTime() - a.createdAt.getTime())
  const ageMeta = (pr: PullRequest): string =>
    [repoName(pr), pr.changedFiles > BIG_PR_FILES ? `${pr.changedFiles} archivos` : null, timeAgo(pr.createdAt, now)].filter(Boolean).join(' · ')
  return {
    waiting: waiting.slice(0, MAX_LISTED).map((pr) => toItem(pr, ageMeta(pr), now.getTime() - pr.createdAt.getTime() > STALE_REVIEW_MS)),
    waitingTotal: waiting.length,
    drafts: pullRequests.open
      .filter((pr) => pr.isDraft)
      .slice(0, MAX_LISTED)
      .map((pr) => toItem(pr, ageMeta(pr))),
    merged: pullRequests.mergedToday.map((pr) => toItem(pr, pr.mergedAt ? `${repoName(pr)} · ${formatLocalTime(pr.mergedAt)}` : repoName(pr))),
    moreUrl: MY_OPEN_PRS_URL,
  }
}
