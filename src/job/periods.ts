import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  Commit,
  DailyScript,
  DayFile,
  DayKey,
  Landing,
  MondayItem,
  PendingFile,
  PeriodKind,
  PullRequest,
  RepoRef,
  TimeRange,
  Topic,
} from '../domain/types'
import type { DailyConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'
import type { readSessionDays } from '../collectors/sessions'
import type { fetchPullRequests } from '../collectors/github'
import type { writeScript } from '../collectors/claudeScript'
import type { readSlackRequests } from '../collectors/slackRequests'
import type { crossRequests } from '../collectors/requestCross'
import type { publishToDrive, readDuetText } from '../collectors/duetDrive'
import { dailyAtOn, dailyMinutesOn, targetDaily } from '../domain/schedule'
import { buildTopics, computeStats, isDefaultBranch, type ResolvedSession } from '../domain/topics'
import { attachPullRequests, isWaitingReview, itemsNamedBy, missingStoryIds, prCommitsWithin } from '../domain/crossref'
import { buildStrips, dayStrip } from '../domain/timeline'
import { ruleScript } from '../domain/ruleScript'
import { scriptTopicsFor } from '../domain/scriptInput'
import { readRecentDayFiles, readRecentWeekSnapshots, readPendingFile, readRecentWindowFiles, recordMondaySnapshot, writeSite } from './site'

export interface DailyDeps {
  home: string
  projectsDir: string
  distDir: string
  repoDir: string
  now: () => Date
  run: Runner
  config: DailyConfig
  readSessionDays: typeof readSessionDays
  resolveRepo: (cwd: string | null, projectDir: string) => Promise<RepoRef>
  commitsOn: (repo: RepoRef, branch: string, range: TimeRange) => Promise<Commit[]>
  fetchPullRequests: typeof fetchPullRequests
  fetchMonday: () => Promise<{ items: MondayItem[]; boardUrl: string | null }>
  fetchLinkedStories: (ids: string[]) => Promise<MondayItem[]>
  writeScript: typeof writeScript
  readSlackRequests: typeof readSlackRequests
  crossRequests: typeof crossRequests
  publishToDrive: typeof publishToDrive
  readDuetText: typeof readDuetText
  open: (url: string) => Promise<void>
  log: (line: string) => void
}

export interface DailyState {
  lastCovered: DayKey | null
}

interface GithubResult {
  open: PullRequest[]
  mergedToday: PullRequest[]
  error: string | null
}

export interface MondayResult {
  items: MondayItem[]
  boardUrl: string | null
  error: string | null
}

export interface LinkedStories {
  items: MondayItem[]
  error: string | null
}

export interface Period {
  kind: PeriodKind
  key: DayKey
  range: TimeRange
}

export interface CollectedPeriod extends Period {
  sessions: ResolvedSession[]
  topics: Topic[]
  github: GithubResult
}

export interface WrittenScript {
  script: DailyScript
  topicSummaries: Record<string, string>
}

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export const statePath = (home: string): string => join(home, 'state.json')

export const readState = async (home: string): Promise<DailyState> => {
  const text = await readFile(statePath(home), 'utf8').catch(() => null)
  if (!text) return { lastCovered: null }
  const parsed = JSON.parse(text) as Partial<DailyState>
  return { lastCovered: typeof parsed.lastCovered === 'string' ? parsed.lastCovered : null }
}

const fetchGithub = async (deps: DailyDeps, range: TimeRange): Promise<GithubResult> =>
  deps.fetchPullRequests({ run: deps.run, ghBin: deps.config.binaries.gh, owners: deps.config.workOwners, range }).then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ open: [], mergedToday: [], error: messageOf(error) }),
  )

export const collectPeriod = async (deps: DailyDeps, period: Period): Promise<CollectedPeriod> => {
  const { range } = period
  const files = await deps.readSessionDays(deps.projectsDir, range)
  const sessions = await Promise.all(files.map(async ({ session, projectDir }) => ({ session, repo: await deps.resolveRepo(session.cwd, projectDir) })))
  const built = buildTopics(sessions, deps.config.workOwners)
  const github = await fetchGithub(deps, range)
  const prsByTopic = attachPullRequests(built, [...github.open, ...github.mergedToday])
  const topics = await Promise.all(
    built.map(async (topic) => {
      const fromPrs = prCommitsWithin(prsByTopic.get(topic.id) ?? [], range)
      if (fromPrs.length > 0) return { ...topic, commits: fromPrs }
      const repo = sessions.find(({ session }) => topic.sessionIds.includes(session.sessionId))?.repo
      if (prsByTopic.has(topic.id) || !repo || !topic.branch || isDefaultBranch(topic.branch)) return topic
      return { ...topic, commits: await deps.commitsOn(repo, topic.branch, range) }
    }),
  )
  return { ...period, sessions, topics, github }
}

export const fetchMondayResult = async (deps: DailyDeps): Promise<MondayResult> =>
  deps.fetchMonday().then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ items: [], boardUrl: null, error: messageOf(error) }),
  )

const periodPrs = ({ github }: CollectedPeriod): PullRequest[] => [...github.open, ...github.mergedToday]

export const fetchLinkedResult = async (deps: DailyDeps, collected: CollectedPeriod[], monday: MondayResult): Promise<LinkedStories> => {
  const ids = missingStoryIds(collected.flatMap(periodPrs), monday.items)
  if (ids.length === 0) return { items: [], error: null }
  return deps.fetchLinkedStories(ids).then(
    (items) => ({ items, error: null }),
    (error: unknown) => ({ items: [], error: messageOf(error) }),
  )
}

export const recordSnapshot = async (deps: DailyDeps, monday: MondayResult, linked: LinkedStories, now: Date): Promise<void> => {
  if (monday.error !== null) return
  await recordMondaySnapshot(deps.home, { takenAt: now, items: monday.items, linkedItems: linked.items }).catch((error: unknown) =>
    deps.log(`[daily] semana: no pude guardar la foto de Monday: ${messageOf(error)}`),
  )
}

export const scriptTopicsOf = (collected: CollectedPeriod, topicsByDay: Map<DayKey, Topic[]>): Topic[] =>
  collected.kind === 'ventana' ? collected.topics.filter((topic) => topic.isWork) : scriptTopicsFor(collected.key, topicsByDay)

export const rulesScriptFor = (
  deps: DailyDeps,
  collected: CollectedPeriod,
  topicsByDay: Map<DayKey, Topic[]>,
  monday: MondayResult,
  now: Date,
): WrittenScript => {
  const { github } = collected
  const topics = scriptTopicsOf(collected, topicsByDay)
  const prsByTopic = attachPullRequests(topics, [...github.open, ...github.mergedToday])
  const script = ruleScript({ topics, prsByTopic, openPrs: github.open, items: monday.items, inProgressLabel: deps.config.monday.inProgressLabel, now })
  return { script, topicSummaries: {} }
}

export const buildPeriodFile = (
  deps: DailyDeps,
  collected: CollectedPeriod,
  monday: MondayResult,
  linked: LinkedStories,
  written: WrittenScript,
  now: Date,
): DayFile => {
  const { kind, key, range, sessions, topics, github } = collected
  const { schedule } = deps.config
  const fetchedAt = now.toISOString()
  const isWindow = kind === 'ventana'
  return {
    day: key,
    kind,
    range,
    dailyAt: isWindow ? range.end : dailyAtOn(schedule, targetDaily(schedule, now)),
    generatedAt: fetchedAt,
    workLabel: deps.config.workLabel,
    stats: computeStats(sessions, topics, { waitingReview: github.open.filter(isWaitingReview).length, mergedToday: github.mergedToday.length }),
    topics,
    strips: isWindow ? buildStrips(topics, range, (day) => dailyMinutesOn(schedule, day)) : [dayStrip(topics, key, range, dailyMinutesOn(schedule, key))],
    pullRequests: { open: github.open, mergedToday: github.mergedToday, fetchedAt, error: github.error },
    monday: {
      items: monday.items,
      linkedItems: itemsNamedBy(periodPrs(collected), linked.items),
      linkedError: linked.error,
      boardUrl: monday.boardUrl,
      inProgressLabel: deps.config.monday.inProgressLabel,
      fetchedAt,
      error: monday.error,
    },
    script: written.script,
    topicSummaries: written.topicSummaries,
  }
}

const readPendingForSite = async (deps: DailyDeps): Promise<PendingFile | null> => {
  if (!deps.config.slack) return null
  return readPendingFile(deps.home).catch((error: unknown) => {
    deps.log(`[daily] slack: no pude leer pendientes.json (${messageOf(error)})`)
    return null
  })
}

export const publishSite = async (deps: DailyDeps, now: Date, landing?: Landing): Promise<string> => {
  const [days, windows, weeks] = await Promise.all([readRecentDayFiles(deps.home), readRecentWindowFiles(deps.home), readRecentWeekSnapshots(deps.home)])
  return writeSite({
    home: deps.home,
    distDir: deps.distDir,
    days,
    windows,
    weeks,
    pending: await readPendingForSite(deps),
    landing,
    schedule: deps.config.schedule,
    repoDir: deps.repoDir,
    generatedAt: now.toISOString(),
  })
}
