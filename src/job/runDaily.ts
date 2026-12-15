import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Commit, DailyScript, DayFile, DayKey, MondayItem, PeriodKind, PullRequest, RepoRef, TimeRange, Topic } from '../domain/types'
import type { DailyConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'
import type { readSessionDays } from '../collectors/sessions'
import type { fetchPullRequests } from '../collectors/github'
import type { writeScript } from '../collectors/claudeScript'
import { advanceCoverage, dayKeyOf, dayRange, daysToGenerate } from '../domain/days'
import { dailyAtOn, dailyMinutesOn, isLateRun, targetDaily } from '../domain/schedule'
import { dailyWindow, windowStatusOf, windowsToGenerate } from '../domain/dailyWindows'
import { buildTopics, computeStats, isDefaultBranch, type ResolvedSession } from '../domain/topics'
import { attachPullRequests, isWaitingReview, itemsNamedBy, missingStoryIds, prCommitsWithin } from '../domain/crossref'
import { buildStrips, dayStrip } from '../domain/timeline'
import { ruleNecesito, ruleScript } from '../domain/ruleScript'
import { buildScriptInput, scriptTopicsFor } from '../domain/scriptInput'
import { MAX_PARALLEL_SCRIPTS } from '../domain/thresholds'
import { mapWithLimit } from './concurrency'
import { readRecentDayFiles, readRecentWeekSnapshots, readRecentWindowFiles, recordMondaySnapshot, writeDayFile, writeSite, writeWindowFile } from './site'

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

interface LinkedStories {
  items: MondayItem[]
  error: string | null
}

interface Period {
  kind: PeriodKind
  key: DayKey
  range: TimeRange
}

interface CollectedPeriod extends Period {
  sessions: ResolvedSession[]
  topics: Topic[]
  github: GithubResult
}

interface WrittenScript {
  script: DailyScript
  topicSummaries: Record<string, string>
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

const fetchGithub = async (deps: DailyDeps, range: TimeRange): Promise<GithubResult> =>
  deps.fetchPullRequests({ run: deps.run, ghBin: deps.config.binaries.gh, owners: deps.config.workOwners, range }).then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ open: [], mergedToday: [], error: messageOf(error) }),
  )

const collectPeriod = async (deps: DailyDeps, period: Period): Promise<CollectedPeriod> => {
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

const fetchMonday = async (deps: DailyDeps): Promise<MondayResult> =>
  deps.fetchMonday().then(
    (result) => ({ ...result, error: null }),
    (error: unknown) => ({ items: [], boardUrl: null, error: messageOf(error) }),
  )

const periodPrs = ({ github }: CollectedPeriod): PullRequest[] => [...github.open, ...github.mergedToday]

const fetchLinkedStories = async (deps: DailyDeps, collected: CollectedPeriod[], monday: MondayResult): Promise<LinkedStories> => {
  const ids = missingStoryIds(collected.flatMap(periodPrs), monday.items)
  if (ids.length === 0) return { items: [], error: null }
  return deps.fetchLinkedStories(ids).then(
    (items) => ({ items, error: null }),
    (error: unknown) => ({ items: [], error: messageOf(error) }),
  )
}

const periodLabel = ({ kind, key }: Period): string => (kind === 'ventana' ? `ventana ${key}` : key)

const scriptTopicsOf = (collected: CollectedPeriod, topicsByDay: Map<DayKey, Topic[]>): Topic[] =>
  collected.kind === 'ventana' ? collected.topics.filter((topic) => topic.isWork) : scriptTopicsFor(collected.key, topicsByDay)

const scriptFor = async (
  deps: DailyDeps,
  collected: CollectedPeriod,
  topicsByDay: Map<DayKey, Topic[]>,
  monday: MondayResult,
  now: Date,
): Promise<WrittenScript> => {
  const { github } = collected
  const topics = scriptTopicsOf(collected, topicsByDay)
  const prsByTopic = attachPullRequests(topics, [...github.open, ...github.mergedToday])
  const rules = ruleScript({ topics, prsByTopic, openPrs: github.open, items: monday.items, inProgressLabel: deps.config.monday.inProgressLabel, now })
  if (topics.length === 0) return { script: rules, topicSummaries: {} }
  const input = buildScriptInput({
    day: collected.key,
    topics,
    prsByTopic,
    openPrs: github.open,
    items: monday.items,
    ruleNecesito: ruleNecesito({ prsByTopic, openPrs: github.open, now }),
    ventana: collected.kind === 'ventana' ? collected.range : undefined,
  })
  try {
    const { script, topicSummaries } = await deps.writeScript({ run: deps.run, claudeBin: deps.config.binaries.claude, input })
    const ownIds = new Set(collected.topics.map((topic) => topic.id))
    return { script, topicSummaries: Object.fromEntries(Object.entries(topicSummaries).filter(([id]) => ownIds.has(id))) }
  } catch (error) {
    deps.log(`[daily] ${periodLabel(collected)}: claude falló (${messageOf(error)}), uso el texto por reglas`)
    return { script: rules, topicSummaries: {} }
  }
}

const buildPeriodFile = (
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

const windowsFor = async (deps: DailyDeps, now: Date, day: DayKey | undefined): Promise<DayKey[]> => {
  const { schedule } = deps.config
  if (day) return dailyWindow(schedule, day) ? [day] : []
  const existing = (await readRecentWindowFiles(deps.home)).map(windowStatusOf)
  return windowsToGenerate({ schedule, now, existing })
}

const periodsFor = (deps: DailyDeps, days: DayKey[], windows: DayKey[]): Period[] => [
  ...days.map((key): Period => ({ kind: 'dia', key, range: dayRange(key) })),
  ...windows.flatMap((key): Period[] => {
    const range = dailyWindow(deps.config.schedule, key)
    return range ? [{ kind: 'ventana', key, range }] : []
  }),
]

export const runDaily = async (
  deps: DailyDeps,
  { day, noOpen = false, scheduled = false }: { day?: DayKey; noOpen?: boolean; scheduled?: boolean },
): Promise<{ generated: DayKey[]; windows: DayKey[]; opened: string | null }> => {
  const now = deps.now()
  const today = dayKeyOf(now)
  const { schedule } = deps.config
  const state = await readState(deps.home)
  const days = day ? [day] : daysToGenerate({ today, lastCovered: state.lastCovered })
  const windows = await windowsFor(deps, now, day)
  deps.log(`[daily] ${now.toISOString()}: genero ${days.join(', ')} · ventanas ${windows.join(', ') || 'ninguna'}`)

  const monday = await fetchMonday(deps)
  const collected = await Promise.all(periodsFor(deps, days, windows).map((period) => collectPeriod(deps, period)))
  const linked = await fetchLinkedStories(deps, collected, monday)
  if (monday.error === null) {
    await recordMondaySnapshot(deps.home, { takenAt: now, items: monday.items, linkedItems: linked.items }).catch((error: unknown) =>
      deps.log(`[daily] semana: no pude guardar la foto de Monday: ${messageOf(error)}`),
    )
  }
  const topicsByDay = new Map(collected.filter((item) => item.kind === 'dia').map((item) => [item.key, item.topics]))
  const written = await mapWithLimit(collected, MAX_PARALLEL_SCRIPTS, async (item) => ({
    item,
    written: await scriptFor(deps, item, topicsByDay, monday, now),
  }))

  const results: { day: DayKey; ok: boolean }[] = []
  for (const { item, written: script } of written) {
    const file = buildPeriodFile(deps, item, monday, linked, script, now)
    await (item.kind === 'ventana' ? writeWindowFile(deps.home, file) : writeDayFile(deps.home, file))
    const errors = [item.github.error, monday.error, linked.error].filter((error): error is string => error !== null)
    errors.forEach((error) => deps.log(`[daily] ${periodLabel(item)}: ${error}`))
    deps.log(`[daily] ${periodLabel(item)}: ${item.topics.length} temas, texto ${script.script.source}`)
    if (item.kind === 'dia') results.push({ day: item.key, ok: errors.length === 0 })
  }

  const lastCovered = day && state.lastCovered === null ? null : advanceCoverage(state.lastCovered, results)
  if (lastCovered !== state.lastCovered) await writeState(deps.home, { lastCovered })

  const [dayFiles, windowFiles, weekSnapshots] = await Promise.all([
    readRecentDayFiles(deps.home),
    readRecentWindowFiles(deps.home),
    readRecentWeekSnapshots(deps.home),
  ])
  const indexPath = await writeSite({
    home: deps.home,
    distDir: deps.distDir,
    days: dayFiles,
    windows: windowFiles,
    weeks: weekSnapshots,
    schedule,
    repoDir: deps.repoDir,
    generatedAt: now.toISOString(),
  })
  if (noOpen || (scheduled && isLateRun(schedule, now))) return { generated: days, windows, opened: null }
  const url = pathToFileURL(indexPath).href
  await deps.open(url)
  return { generated: days, windows, opened: url }
}
