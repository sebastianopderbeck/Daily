import type { DayStats, RepoRef, SessionDay, Topic } from './types'
import { mergeIntervals, unionMs } from './activeTime'

export interface ResolvedSession {
  session: SessionDay
  repo: RepoRef
}

const DEFAULT_BRANCHES = new Set(['', 'HEAD', 'main', 'master', 'develop'])
const MAX_PROMPT_SAMPLES = 8
const PROMPT_SAMPLE_LENGTH = 200

export const isDefaultBranch = (branch: string | null): boolean => branch === null || DEFAULT_BRANCHES.has(branch)

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const topicId = (repo: string, branchOrSession: string): string => `${slug(repo)}--${slug(branchOrSession)}`

const repoName = ({ owner, name }: RepoRef): string => `${owner}/${name}`

interface Contribution {
  key: string
  repo: string
  branch: string | null
  isBranchTopic: boolean
  isWork: boolean
  session: SessionDay
  prompts: number
  toolUses: number
  start: Date
  end: Date
  intervals: Topic['intervals']
  promptTexts: string[]
}

const busiestBranch = (session: SessionDay): string | null =>
  [...session.slices].filter((slice) => !isDefaultBranch(slice.branch)).sort((a, b) => b.prompts - a.prompts)[0]?.branch ?? null

const contributionsOf = ({ session, repo }: ResolvedSession, workOwners: string[]): Contribution[] => {
  const fallbackBranch = busiestBranch(session)
  const effectiveBranch = (branch: string | null): string | null => (isDefaultBranch(branch) && fallbackBranch ? fallbackBranch : branch)
  return session.slices.map((slice) => {
    const branch = effectiveBranch(slice.branch)
    const isBranchTopic = !isDefaultBranch(branch)
    const fullName = repoName(repo)
    const promptTexts = session.prompts
      .filter((prompt) => (isBranchTopic ? effectiveBranch(prompt.branch) === branch : isDefaultBranch(prompt.branch)))
      .map((prompt) => prompt.text)
    return {
      key: topicId(fullName, isBranchTopic ? (branch ?? '') : session.sessionId),
      repo: fullName,
      branch,
      isBranchTopic,
      isWork: workOwners.includes(repo.owner),
      session,
      prompts: slice.prompts,
      toolUses: slice.toolUses,
      start: slice.start,
      end: slice.end,
      intervals: slice.intervals,
      promptTexts,
    }
  })
}

const topicName = (contributions: Contribution[]): string => {
  const [first] = contributions
  if (!first) return ''
  const busiest = [...contributions].sort((a, b) => b.prompts - a.prompts)[0] ?? first
  return busiest.session.title ?? first.branch ?? first.session.sessionId
}

const toTopic = (key: string, contributions: Contribution[]): Topic => {
  const [first] = contributions
  const intervals = mergeIntervals(contributions.flatMap((contribution) => contribution.intervals))
  return {
    id: key,
    repo: first?.repo ?? '',
    branch: first?.branch ?? null,
    name: topicName(contributions),
    isWork: first?.isWork ?? false,
    start: new Date(Math.min(...contributions.map((contribution) => contribution.start.getTime()))),
    end: new Date(Math.max(...contributions.map((contribution) => contribution.end.getTime()))),
    activeMs: unionMs(intervals),
    prompts: contributions.reduce((total, contribution) => total + contribution.prompts, 0),
    toolUses: contributions.reduce((total, contribution) => total + contribution.toolUses, 0),
    sessionIds: [...new Set(contributions.map((contribution) => contribution.session.sessionId))],
    promptSamples: [...new Set(contributions.flatMap((contribution) => contribution.promptTexts))]
      .slice(0, MAX_PROMPT_SAMPLES)
      .map((text) => text.slice(0, PROMPT_SAMPLE_LENGTH)),
    commits: [],
    intervals,
  }
}

export const buildTopics = (sessions: ResolvedSession[], workOwners: string[]): Topic[] => {
  const groups = sessions
    .flatMap((resolvedSession) => contributionsOf(resolvedSession, workOwners))
    .reduce((byKey, contribution) => byKey.set(contribution.key, [...(byKey.get(contribution.key) ?? []), contribution]), new Map<string, Contribution[]>())
  return [...groups].map(([key, contributions]) => toTopic(key, contributions)).sort((a, b) => b.activeMs - a.activeMs)
}

export const computeStats = (sessions: ResolvedSession[], topics: Topic[], prs: { waitingReview: number; mergedToday: number }): DayStats => {
  const isWorkSession = (item: ResolvedSession): boolean => topics.some((topic) => topic.isWork && topic.sessionIds.includes(item.session.sessionId))
  const workSessions = sessions.filter(isWorkSession)
  const hidden = sessions.filter((item) => !isWorkSession(item))
  const workTopics = topics.filter((topic) => topic.isWork)
  const starts = workTopics.map((topic) => topic.start.getTime())
  const ends = workTopics.map((topic) => topic.end.getTime())
  return {
    sessions: workSessions.length,
    worktreeSessions: workSessions.filter((item) => item.repo.isWorktree).length,
    activeMs: unionMs(workTopics.flatMap((topic) => topic.intervals)),
    prompts: workTopics.reduce((total, topic) => total + topic.prompts, 0),
    toolUses: workTopics.reduce((total, topic) => total + topic.toolUses, 0),
    first: starts.length > 0 ? new Date(Math.min(...starts)) : null,
    last: ends.length > 0 ? new Date(Math.max(...ends)) : null,
    waitingReview: prs.waitingReview,
    mergedToday: prs.mergedToday,
    hiddenSessions: hidden.length,
    hiddenRepos: [...new Set(hidden.map((item) => repoName(item.repo)))].sort(),
  }
}
