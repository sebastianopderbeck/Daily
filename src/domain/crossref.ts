import type { Commit, MondayItem, PullRequest, TimeRange, Topic } from './types'
import { isDefaultBranch } from './topics'

const FINISHES_LINK = /\[Finishes #(\d+)\]/

export const mondayItemIdFromBody = (body: string): string | null => FINISHES_LINK.exec(body)?.[1] ?? null

export const prsForBranch = (prs: PullRequest[], repo: string, branch: string | null): PullRequest[] =>
  isDefaultBranch(branch) ? [] : prs.filter((pr) => pr.repo === repo && pr.branch === branch)

export const attachPullRequests = (topics: Topic[], prs: PullRequest[]): Map<string, PullRequest[]> =>
  topics.reduce((byTopic, topic) => {
    const matches = prsForBranch(prs, topic.repo, topic.branch)
    return matches.length > 0 ? byTopic.set(topic.id, matches) : byTopic
  }, new Map<string, PullRequest[]>())

export const prsWithoutItem = (prs: PullRequest[]): PullRequest[] => prs.filter((pr) => pr.state !== 'CLOSED' && pr.mondayItemId === null)

export const mondayItemFor = (prs: PullRequest[], items: MondayItem[]): MondayItem | null => {
  const ids = new Set(prs.map((pr) => pr.mondayItemId).filter((id): id is string => id !== null))
  return items.find((item) => ids.has(item.id)) ?? null
}

export const isWaitingReview = (pr: PullRequest): boolean =>
  pr.state === 'OPEN' && !pr.isDraft && (pr.reviewDecision === null || pr.reviewDecision === 'REVIEW_REQUIRED')

export const prCommitsWithin = (prs: PullRequest[], range: TimeRange): Commit[] => {
  const inRange = prs.flatMap((pr) => pr.commits).filter((commit) => commit.at.getTime() >= range.start.getTime() && commit.at.getTime() < range.end.getTime())
  return [...new Map(inRange.map((commit) => [commit.sha, commit])).values()].sort((a, b) => a.at.getTime() - b.at.getTime())
}

const namedIds = (prs: PullRequest[]): Set<string> => new Set(prs.map((pr) => pr.mondayItemId).filter((id): id is string => id !== null))

export const missingStoryIds = (prs: PullRequest[], items: MondayItem[]): string[] => {
  const known = new Set(items.map((item) => item.id))
  return [...namedIds(prs)].filter((id) => !known.has(id)).sort()
}

export const itemsNamedBy = (prs: PullRequest[], items: MondayItem[]): MondayItem[] => {
  const ids = namedIds(prs)
  return items.filter((item) => ids.has(item.id))
}
