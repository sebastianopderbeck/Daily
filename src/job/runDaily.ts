import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { DayKey, DuetText, PendingFile, Topic } from '../domain/types'
import { advanceCoverage, dayKeyOf, dayRange, daysToGenerate } from '../domain/days'
import { isLateRun } from '../domain/schedule'
import { dailyWindow, windowStatusOf, windowsToGenerate } from '../domain/dailyWindows'
import { attachPullRequests } from '../domain/crossref'
import { ruleNecesito } from '../domain/ruleScript'
import { buildScriptInput } from '../domain/scriptInput'
import { isFreshText } from '../domain/duetText'
import { formatLocalTime } from '../domain/timezone'
import { MAX_PARALLEL_SCRIPTS } from '../domain/thresholds'
import { mapWithLimit } from './concurrency'
import { readPendingFile, readRecentWindowFiles, writeDayFile, writeWindowFile } from './site'
import { readSlack, readSlackOrDuet, updatePending } from './runPending'
import {
  buildPeriodFile,
  collectPeriod,
  fetchLinkedResult,
  fetchMondayResult,
  messageOf,
  publishSite,
  readState,
  recordSnapshot,
  rulesScriptFor,
  scriptTopicsOf,
  statePath,
  type CollectedPeriod,
  type DailyDeps,
  type DailyState,
  type MondayResult,
  type Period,
  type WrittenScript,
} from './periods'

export type { DailyDeps } from './periods'

const writeState = async (home: string, state: DailyState): Promise<void> => {
  await mkdir(home, { recursive: true })
  await writeFile(statePath(home), `${JSON.stringify(state, null, 2)}\n`)
}

const periodLabel = ({ kind, key }: Period): string => (kind === 'ventana' ? `ventana ${key}` : key)

const ownSummaries = (collected: CollectedPeriod, summaries: Record<string, string>): Record<string, string> => {
  const ownIds = new Set(collected.topics.map((topic) => topic.id))
  return Object.fromEntries(Object.entries(summaries).filter(([id]) => ownIds.has(id)))
}

const scriptFor = async (
  deps: DailyDeps,
  collected: CollectedPeriod,
  topicsByDay: Map<DayKey, Topic[]>,
  monday: MondayResult,
  now: Date,
): Promise<WrittenScript> => {
  const rules = rulesScriptFor(deps, collected, topicsByDay, monday, now)
  const topics = scriptTopicsOf(collected, topicsByDay)
  if (topics.length === 0) return rules
  const { github } = collected
  const prsByTopic = attachPullRequests(topics, [...github.open, ...github.mergedToday])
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
    return { script, topicSummaries: ownSummaries(collected, topicSummaries) }
  } catch (error) {
    deps.log(`[daily] ${periodLabel(collected)}: claude falló (${messageOf(error)}), uso el texto por reglas`)
    return rules
  }
}

const readPrevious = async (deps: DailyDeps): Promise<{ previous: PendingFile | null } | null> =>
  readPendingFile(deps.home).then(
    (previous) => ({ previous }),
    (error: unknown) => {
      deps.log(`[daily] slack: no pude leer pendientes.json (${messageOf(error)})`)
      return null
    },
  )

const readDuet = async (deps: DailyDeps, folderId: string, day: DayKey, now: Date): Promise<DuetText | null> => {
  try {
    const text = await deps.readDuetText({ run: deps.run, claudeBin: deps.config.binaries.claude, folderId, day })
    const usable = text !== null && isFreshText(text, now)
    deps.log(`[daily] duet: ${usable ? `uso el texto de las ${formatLocalTime(text.generatedAt)}` : 'no hay un texto de hoy, sigo como siempre'}`)
    return usable ? text : null
  } catch (error) {
    deps.log(`[daily] duet: no pude leer el texto (${messageOf(error)}), sigo como siempre`)
    return null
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

  const pendingRead = deps.config.slack && !day ? await readPrevious(deps) : null
  const previous = pendingRead?.previous ?? null
  const { duet } = deps.config
  const duetRead = duet && !day && windows.includes(today) ? readDuet(deps, duet.folderId, today, now) : null
  const readRequests = () => (duetRead ? duetRead.then((text) => readSlackOrDuet(deps, previous, text, now)) : readSlack(deps, previous, now))
  const slackRead = pendingRead ? readRequests() : null
  const monday = await fetchMondayResult(deps)
  const collected = await Promise.all(periodsFor(deps, days, windows).map((period) => collectPeriod(deps, period)))
  const linked = await fetchLinkedResult(deps, collected, monday)
  await recordSnapshot(deps, monday, linked, now)
  const topicsByDay = new Map(collected.filter((item) => item.kind === 'dia').map((item) => [item.key, item.topics]))
  const pending = slackRead
    ? slackRead
        .then((read) => updatePending(deps, { previous, read, collected, monday, linked, now }))
        .catch((error: unknown) => deps.log(`[daily] slack: no pude actualizar pendientes (${messageOf(error)})`))
    : Promise.resolve()
  const duetText = await duetRead
  const written = await mapWithLimit(collected, MAX_PARALLEL_SCRIPTS, async (item) => ({
    item,
    written:
      duetText && item.kind === 'ventana' && item.key === today
        ? { script: duetText.script, topicSummaries: ownSummaries(item, duetText.topicSummaries) }
        : await scriptFor(deps, item, topicsByDay, monday, now),
  }))
  await pending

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

  const indexPath = await publishSite(deps, now)
  if (noOpen || (scheduled && isLateRun(schedule, now))) return { generated: days, windows, opened: null }
  const url = pathToFileURL(indexPath).href
  await deps.open(url)
  return { generated: days, windows, opened: url }
}
