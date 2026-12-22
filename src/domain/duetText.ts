import type { DayKey, DuetSlack, DuetText, TimeRange } from './types'
import { parseSlackRead } from './slackReadOutput'
import { DUET_CLOCK_SKEW_MS, DUET_MAX_AGE_MS } from './thresholds'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const linesOf = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((line) => typeof line === 'string') ? value.map((line) => line.trim()).filter((line) => line !== '') : null

const dateOf = (value: unknown): Date | null => {
  const date = typeof value === 'string' ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date : null
}

const summariesOf = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    (Array.isArray(value) ? value : []).flatMap((item: unknown) =>
      isRecord(item) && typeof item.id === 'string' && typeof item.resumen === 'string' && item.resumen.trim() !== '' ? [[item.id, item.resumen]] : [],
    ),
  )

const slackOf = (value: unknown): DuetSlack | null => {
  if (!isRecord(value)) return null
  const start = dateOf(value.desde)
  const end = dateOf(value.hasta)
  const read = parseSlackRead({ conector: 'ok', pedidos: value.pedidos })
  return start && end && start <= end && read?.kind === 'ok' ? { range: { start, end }, requests: read.requests } : null
}

export const parseDuetText = (value: unknown, day: DayKey): DuetText | null => {
  if (!isRecord(value) || value.dia !== day) return null
  const generatedAt = dateOf(value.generado)
  const [ayer, hoy, necesito] = [linesOf(value.ayer), linesOf(value.hoy), linesOf(value.necesito)]
  if (!generatedAt || !ayer || !hoy || !necesito || ayer.length + hoy.length + necesito.length === 0) return null
  return { generatedAt, script: { ayer, hoy, necesito, source: 'duet' }, topicSummaries: summariesOf(value.resumenPorTema), slack: slackOf(value.slack) }
}

export const isFreshText = ({ generatedAt }: DuetText, now: Date): boolean => {
  const age = now.getTime() - generatedAt.getTime()
  return age <= DUET_MAX_AGE_MS && age >= -DUET_CLOCK_SKEW_MS
}

export const coveringSlack = (text: DuetText | null, wanted: TimeRange): DuetSlack | null => {
  const slack = text?.slack ?? null
  return slack && slack.range.start <= wanted.start && slack.range.end > wanted.start && slack.range.end <= wanted.end ? slack : null
}
