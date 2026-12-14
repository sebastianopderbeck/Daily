import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Commit, DailyScript, DayFile, DayKey, MondayItem, PullRequest, RepoRef, TimeRange, Topic } from '../domain/types'
import type { DailyConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'
import type { readSessionDays } from '../collectors/sessions'
import type { fetchPullRequests } from '../collectors/github'
import type { writeScript } from '../collectors/claudeScript'
import { advanceCoverage, dayKeyOf, dayRange, daysToGenerate } from '../domain/days'
import { landingDay } from '../domain/navigation'
import { buildTopics, computeStats, isDefaultBranch, type ResolvedSession } from '../domain/topics'
import { attachPullRequests, isWaitingReview, prCommitsWithin } from '../domain/crossref'
import { buildTimeline } from '../domain/timeline'
import { ruleNecesito, ruleScript } from '../domain/ruleScript'
import { buildScriptInput, scriptTopicsFor } from '../domain/scriptInput'
import { LATE_OPEN_HOUR } from '../domain/thresholds'
import { localHour } from '../domain/timezone'
import { readRecentDayFiles, writeDayFile, writeSite } from './site'

export interface DailyDeps {
  home: string
  projectsDir: string
  distDir: string
  now: () => Date
  run: Runner
  config: DailyConfig
  readSessionDays: typeof readSessionDays
  resolveRepo: (cwd: string | null, projectDir: string) => Promise<RepoRef>
  commitsOn: (repo: RepoRef, branch: string, range: TimeRange) => Promise<Commit[]>
  fetchPullRequests: typeof fetchPullRequests
  fetchMonday: () => Promise<{ items: MondayItem[]; boardUrl: string | null }>
  writeScript: typeof writeScript
  open: (url: string) => Promise<void>
  log: (line: string) => void
}

interface DailyState {
  lastCovered: DayKey | null
}

interface GithubResult {
  open: PullRequest[]
  mergedToday: PullRequest[]
  error: string | null
}

interface MondayResult {
  items: MondayItem[]
  boardUrl: string | null
  error: string | null
}

interface CollectedDay {
  day: DayKey
  sessions: ResolvedSession[]
  topics: Topic[]
  github: GithubResult
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const statePath = (home: string): string => join(home, 'state.json')

const readState = async (home: string): Promise<DailyState> => {
  const text = await readFile(statePath(home), 'utf8').catch(() => null)
  if (!text) return { lastCovered: null }
  const parsed = JSON.parse(text) as Partial<DailyState>
  return { lastCovered: typeof parsed.lastCovered === 'string' ? parsed.lastCovered : null }
}

const writeState = async (home: string, state: DailyState): Promise<void> => {
  await mkdir(home, { recursive: true })
  await writeFile(statePath(home), `${JSON.stringify(state, null, 2)}\n`)
}

const collectDay = async (deps: DailyDeps, day: DayKey): Promise<CollectedDay> => {
  const range = dayRange(day)
  const files = await deps.readSessionDays(deps.projectsDir, range)
  const sessions = await Promise.all(files.map(async ({ session, projectDir }) => ({ session, repo: await deps.resolveRepo(session.cwd, projectDir) })))
  const built = buildTopics(sessions, deps.config.workOwners)
  const github = await fetchGithub(deps, day)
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
  return { day, sessions, topics, github }
}

const fetchGithub = async (deps: DailyDeps, day: DayKey): Promise<GithubResult> =>
  deps.fetchPullRequests({ run: deps.run, ghBin: deps.config.binaries.gh, owners: deps.config.workOwners, range: dayRange(day) }).then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ open: [], mergedToday: [], error: messageOf(error) }),
  )

const fetchMonday = async (deps: DailyDeps): Promise<MondayResult> =>
  deps.fetchMonday().then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ items: [], boardUrl: null, error: messageOf(error) }),
  )

const scriptFor = async (
  deps: DailyDeps,
  collected: CollectedDay,
  topicsByDay: Map<DayKey, Topic[]>,
  monday: MondayResult,
  now: Date,
): Promise<{ script: DailyScript; topicSummaries: Record<string, string> }> => {
  const { day, github } = collected
  const topics = scriptTopicsFor(day, topicsByDay)
  const prsByTopic = attachPullRequests(topics, [...github.open, ...github.mergedToday])
  const rules = ruleScript({ topics, prsByTopic, openPrs: github.open, items: monday.items, inProgressLabel: deps.config.monday.inProgressLabel, now })
  if (topics.length === 0) return { script: rules, topicSummaries: {} }
  const input = buildScriptInput({
    day,
    topics,
    prsByTopic,
    openPrs: github.open,
    items: monday.items,
    ruleNecesito: ruleNecesito({ prsByTopic, openPrs: github.open, now }),
  })
  try {
    const { script, topicSummaries } = await deps.writeScript({ run: deps.run, claudeBin: deps.config.binaries.claude, input })
    const ownIds = new Set(collected.topics.map((topic) => topic.id))
    return { script, topicSummaries: Object.fromEntries(Object.entries(topicSummaries).filter(([id]) => ownIds.has(id))) }
  } catch (error) {
    deps.log(`[daily] ${day}: claude falló (${messageOf(error)}), uso el texto por reglas`)
    return { script: rules, topicSummaries: {} }
  }
}

const buildDayFile = (
  deps: DailyDeps,
  collected: CollectedDay,
  monday: MondayResult,
  written: { script: DailyScript; topicSummaries: Record<string, string> },
  now: Date,
): DayFile => {
  const { day, sessions, topics, github } = collected
  const fetchedAt = now.toISOString()
  return {
    day,
    generatedAt: fetchedAt,
    workLabel: deps.config.workLabel,
    stats: computeStats(sessions, topics, { waitingReview: github.open.filter(isWaitingReview).length, mergedToday: github.mergedToday.length }),
    topics,
    timeline: buildTimeline(
      topics.filter((topic) => topic.isWork),
      day,
    ),
    timelineAll: buildTimeline(topics, day),
    pullRequests: { open: github.open, mergedToday: github.mergedToday, fetchedAt, error: github.error },
    monday: { items: monday.items, boardUrl: monday.boardUrl, inProgressLabel: deps.config.monday.inProgressLabel, fetchedAt, error: monday.error },
    script: written.script,
    topicSummaries: written.topicSummaries,
  }
}

export const runDaily = async (
  deps: DailyDeps,
  { day, noOpen = false, scheduled = false }: { day?: DayKey; noOpen?: boolean; scheduled?: boolean },
): Promise<{ generated: DayKey[]; opened: string | null }> => {
  const now = deps.now()
  const today = dayKeyOf(now)
  const state = await readState(deps.home)
  const days = day ? [day] : daysToGenerate({ today, lastCovered: state.lastCovered })
  deps.log(`[daily] ${now.toISOString()}: genero ${days.join(', ')}`)

  const monday = await fetchMonday(deps)
  const collected = await Promise.all(days.map((key) => collectDay(deps, key)))
  const topicsByDay = new Map(collected.map((item) => [item.day, item.topics]))

  const results: { day: DayKey; ok: boolean }[] = []
  for (const item of collected) {
    const written = await scriptFor(deps, item, topicsByDay, monday, now)
    await writeDayFile(deps.home, buildDayFile(deps, item, monday, written, now))
    const errors = [item.github.error, monday.error].filter((error): error is string => error !== null)
    errors.forEach((error) => deps.log(`[daily] ${item.day}: ${error}`))
    deps.log(`[daily] ${item.day}: ${item.topics.length} temas, texto ${written.script.source}`)
    results.push({ day: item.day, ok: errors.length === 0 })
  }

  const lastCovered = day && state.lastCovered === null ? null : advanceCoverage(state.lastCovered, results)
  if (lastCovered !== state.lastCovered) await writeState(deps.home, { lastCovered })

  const files = await readRecentDayFiles(deps.home)
  const indexPath = await writeSite({ home: deps.home, distDir: deps.distDir, days: files, generatedAt: now.toISOString() })
  if (noOpen || (scheduled && localHour(now) >= LATE_OPEN_HOUR)) return { generated: days, opened: null }
  const url = `${pathToFileURL(indexPath).href}#/${landingDay(today, Object.fromEntries(files.map((file) => [file.day, file])))}`
  await deps.open(url)
  return { generated: days, opened: url }
}
