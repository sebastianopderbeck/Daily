import type { DayFile, DuetText, PendingFile, PendingRequest, SlackReadError, SlackRequest, TimeRange } from '../domain/types'
import { SlackNotConnectedError } from '../collectors/slackRequests'
import { buildCrossInput, buildEvidence, extraEvidenceDays, promptsByTopic, proposalsFrom, type EvidenceSource } from '../domain/crossEvidence'
import { crossTimeoutMs, NO_TIME_TO_CROSS } from '../domain/pendingBudget'
import { EMPTY_PENDING } from '../domain/pendingFileCodec'
import { pendingStatusOf } from '../domain/pendingStatus'
import { addNewRequests, mergeProposals, refreshPullRequests, settleRequests } from '../domain/pendingStore'
import { requestsInRange, slackReadRange } from '../domain/slackRange'
import { coveringSlack } from '../domain/duetText'
import { messageOf, type CollectedPeriod, type DailyDeps, type LinkedStories, type MondayResult } from './periods'
import { readRecentDayFiles, writePendingFile } from './site'

export type SlackReadOutcome = { kind: 'ok'; range: TimeRange; requests: SlackRequest[] } | { kind: 'error'; error: SlackReadError }

interface UpdateInput {
  previous: PendingFile | null
  read: SlackReadOutcome
  collected: CollectedPeriod[]
  monday: MondayResult
  linked: LinkedStories
  now: Date
}

export const readSlack = async (deps: DailyDeps, previous: PendingFile | null, now: Date): Promise<SlackReadOutcome> => {
  const { slack, binaries, schedule } = deps.config
  const range = slackReadRange({ readUntil: previous?.readUntil ?? null, schedule, now })
  try {
    const requests = await deps.readSlackRequests({
      run: deps.run,
      claudeBin: binaries.claude,
      range,
      channels: slack?.channels ?? [],
      known: (previous?.requests ?? []).map((request) => request.permalink),
    })
    return { kind: 'ok', range, requests }
  } catch (error) {
    const kind = error instanceof SlackNotConnectedError ? 'sin-conector' : 'falla'
    return { kind: 'error', error: { kind, message: messageOf(error) } }
  }
}

export const readSlackOrDuet = async (deps: DailyDeps, previous: PendingFile | null, text: DuetText | null, now: Date): Promise<SlackReadOutcome> => {
  const wanted = slackReadRange({ readUntil: previous?.readUntil ?? null, schedule: deps.config.schedule, now })
  const covering = coveringSlack(text, wanted)
  if (!covering) {
    if (text) deps.log('[daily] slack: Duet no trajo todos los pedidos, los leo acá')
    return readSlack(deps, previous, now)
  }
  deps.log('[daily] slack: uso los pedidos que leyó Duet')
  return { kind: 'ok', range: { start: wanted.start, end: covering.range.end }, requests: covering.requests }
}

const isOpen = (request: PendingRequest): boolean => pendingStatusOf(request) !== 'hecho'

const incomingOf = (read: SlackReadOutcome): SlackRequest[] => (read.kind === 'ok' ? requestsInRange(read.requests, read.range) : [])

const collectedSource = ({ topics, github }: CollectedPeriod): EvidenceSource => ({ topics, prs: [...github.open, ...github.mergedToday], items: [] })

const storedSource = ({ topics, pullRequests, monday }: DayFile): EvidenceSource => ({
  topics,
  prs: [...pullRequests.open, ...pullRequests.mergedToday],
  items: [...monday.items, ...monday.linkedItems],
})

const evidenceSources = async (deps: DailyDeps, { read, collected, monday, linked }: UpdateInput): Promise<EvidenceSource[]> => {
  const incoming = incomingOf(read)
  const stored = await readRecentDayFiles(deps.home).catch((): DayFile[] => [])
  const extra = new Set(
    extraEvidenceDays({
      incoming,
      coveredDays: collected.filter(({ kind }) => kind === 'dia').map(({ key }) => key),
      storedDays: stored.map(({ day }) => day),
    }),
  )
  const periods = collected.map(collectedSource)
  const last = periods.length - 1
  const mondayItems = [...monday.items, ...linked.items]
  const withItems = periods.map((source, index) => (index === last ? { ...source, items: mondayItems } : source))
  const storedSources = stored.filter(({ day }) => extra.has(day)).map(storedSource)
  return [...storedSources, ...withItems]
}

const crossed = async (deps: DailyDeps, requests: PendingRequest[], input: UpdateInput): Promise<{ requests: PendingRequest[]; crossError: string | null }> => {
  const open = requests.filter(isOpen)
  if (open.length === 0) return { requests, crossError: null }
  const timeoutMs = crossTimeoutMs({ startedAt: input.now, now: deps.now() })
  if (timeoutMs === null) return { requests, crossError: NO_TIME_TO_CROSS }
  try {
    const sources = await evidenceSources(deps, input)
    const evidence = buildEvidence(sources)
    const output = await deps.crossRequests({
      run: deps.run,
      claudeBin: deps.config.binaries.claude,
      input: buildCrossInput(open, evidence, promptsByTopic(sources)),
      timeoutMs,
    })
    return { requests: mergeProposals(requests, proposalsFrom(output, evidence)), crossError: null }
  } catch (error) {
    return { requests, crossError: messageOf(error) }
  }
}

export const updatePending = async (deps: DailyDeps, input: UpdateInput): Promise<void> => {
  const { previous, read, collected, now } = input
  const base = previous ?? EMPTY_PENDING
  const incoming = incomingOf(read)
  const prs = collected.flatMap(({ github }) => [...github.open, ...github.mergedToday])
  const refreshed = refreshPullRequests(addNewRequests(base.requests, incoming, now), prs)
  const { requests, crossError } = await crossed(deps, refreshed, input)
  const slackError = read.kind === 'error' ? read.error : null
  if (read.kind === 'ok') deps.log(`[daily] slack: ${incoming.length} pedidos nuevos`)
  else deps.log(`[daily] slack: no pude leer Slack (${read.error.message})`)
  if (crossError !== null) deps.log(`[daily] slack: el cruce falló (${crossError})`)
  const file: PendingFile = {
    readFrom: read.kind === 'ok' ? read.range.start : base.readFrom,
    readUntil: read.kind === 'ok' ? read.range.end : base.readUntil,
    lastRun: { at: now, slackError, crossError },
    requests: settleRequests(requests, now),
  }
  await writePendingFile(deps.home, file).catch((error: unknown) => deps.log(`[daily] slack: no pude guardar los pendientes (${messageOf(error)})`))
}
