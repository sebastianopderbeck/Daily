import type { BranchSlice, SessionDay, SessionPrompt, TimeRange } from './types'
import { IDLE_GAP_MS } from './thresholds'

export type TimedEvent = {
  kind: 'prompt' | 'assistant' | 'other'
  at: Date
  sessionId: string
  cwd: string | null
  branch: string | null
  text: string | null
  toolUses: number
}

export type TitleEvent = { kind: 'title'; sessionId: string; title: string }

export type TranscriptEvent = TimedEvent | TitleEvent

type JsonRecord = Record<string, unknown>

const PROMPT_SOURCES = new Set(['typed', 'suggestion_accepted', 'queued'])

const SYSTEM_TEXT_PREFIXES = ['<command-', '<local-command-', '<task-notification>', '<bash-', '<system-reminder>']

const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value)

const stringOrNull = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null)

const contentOf = (record: JsonRecord): unknown => (isRecord(record.message) ? record.message.content : undefined)

const isSystemRecord = (record: JsonRecord): boolean =>
  record.isMeta === true || record.isCompactSummary === true || (record.promptSource !== undefined && !PROMPT_SOURCES.has(String(record.promptSource)))

const isSystemText = (text: string): boolean => SYSTEM_TEXT_PREFIXES.some((prefix) => text.trimStart().startsWith(prefix))

const typedText = (content: unknown, record: JsonRecord): string | null => {
  if (typeof content === 'string') return content
  if (!PROMPT_SOURCES.has(String(record.promptSource)) || !Array.isArray(content)) return null
  const text = content.find((part): part is JsonRecord => isRecord(part) && part.type === 'text')
  return text ? String(text.text ?? '') : null
}

const promptText = (record: JsonRecord): string | null => {
  if (isSystemRecord(record)) return null
  const text = typedText(contentOf(record), record)
  return text === null || isSystemText(text) ? null : text
}

const countToolUses = (record: JsonRecord): number => {
  const content = contentOf(record)
  return Array.isArray(content) ? content.filter((part) => isRecord(part) && part.type === 'tool_use').length : 0
}

const parseJson = (line: string): JsonRecord | null => {
  try {
    const value: unknown = JSON.parse(line)
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

export const parseTranscriptLine = (line: string): TranscriptEvent | null => {
  if (line.trim().length === 0) return null
  const record = parseJson(line)
  if (!record) return null
  const sessionId = stringOrNull(record.sessionId)
  if (!sessionId) return null
  if (record.type === 'ai-title') {
    const title = stringOrNull(record.aiTitle)
    return title ? { kind: 'title', sessionId, title } : null
  }
  const timestamp = stringOrNull(record.timestamp)
  if (!timestamp) return null
  const at = new Date(timestamp)
  if (Number.isNaN(at.getTime())) return null
  const base = { at, sessionId, cwd: stringOrNull(record.cwd), branch: stringOrNull(record.gitBranch) }
  if (record.type === 'user') {
    const text = promptText(record)
    return text === null ? { ...base, kind: 'other', text: null, toolUses: 0 } : { ...base, kind: 'prompt', text, toolUses: 0 }
  }
  if (record.type === 'assistant') return { ...base, kind: 'assistant', text: null, toolUses: countToolUses(record) }
  return { ...base, kind: 'other', text: null, toolUses: 0 }
}

const isTimed = (event: TranscriptEvent): event is TimedEvent => event.kind !== 'title'

const isConversation = (event: TimedEvent): boolean => event.kind === 'prompt' || event.kind === 'assistant'

const buildIntervals = (events: TimedEvent[]): TimeRange[] =>
  events.reduce<TimeRange[]>((intervals, event) => {
    const last = intervals.at(-1)
    if (last && event.at.getTime() - last.end.getTime() < IDLE_GAP_MS) {
      last.end = event.at
      return intervals
    }
    return [...intervals, { start: event.at, end: event.at }]
  }, [])

const buildSlice = (branch: string | null, events: TimedEvent[]): BranchSlice => ({
  branch,
  start: events[0]?.at ?? new Date(0),
  end: events.at(-1)?.at ?? new Date(0),
  prompts: events.filter((event) => event.kind === 'prompt').length,
  toolUses: events.reduce((total, event) => total + event.toolUses, 0),
  intervals: buildIntervals(events),
})

const groupByBranch = (events: TimedEvent[]): Map<string | null, TimedEvent[]> =>
  events.reduce((groups, event) => groups.set(event.branch, [...(groups.get(event.branch) ?? []), event]), new Map<string | null, TimedEvent[]>())

export const summarizeSessionDay = (events: TranscriptEvent[], range: TimeRange): SessionDay | null => {
  const inRange = events
    .filter(isTimed)
    .filter((event) => event.at >= range.start && event.at < range.end)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  const first = inRange[0]
  const last = inRange.at(-1)
  if (!first || !last || !inRange.some(isConversation)) return null
  const title = events.filter((event): event is TitleEvent => event.kind === 'title').at(-1)?.title ?? null
  const prompts: SessionPrompt[] = inRange
    .filter((event) => event.kind === 'prompt')
    .map((event) => ({ at: event.at, text: event.text ?? '', branch: event.branch }))
  return {
    sessionId: first.sessionId,
    title,
    cwd: inRange.find((event) => event.cwd !== null)?.cwd ?? null,
    start: first.at,
    end: last.at,
    prompts,
    toolUses: inRange.reduce((total, event) => total + event.toolUses, 0),
    slices: [...groupByBranch(inRange)].map(([branch, branchEvents]) => buildSlice(branch, branchEvents)),
  }
}
