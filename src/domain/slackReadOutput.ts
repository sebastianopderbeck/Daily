import { isSlackPermalink } from './slackPermalink'
import type { Certainty, RequestKind, RequestPlace, SlackRequest } from './types'

export type SlackReadResult = { kind: 'ok'; requests: SlackRequest[] } | { kind: 'sin-conector' } | { kind: 'falla' }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const textOrNull = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null)

const channelOrNull = (value: unknown): string | null => textOrNull(typeof value === 'string' ? value.replace(/^#/, '') : value)

const placeOf = (item: Record<string, unknown>): RequestPlace | null => {
  const channel = channelOrNull(item.canal)
  const person = textOrNull(item.persona)
  if (item.lugar === 'dm') return person ? { kind: 'dm', person } : null
  if (item.lugar === 'canal' || item.lugar === 'hilo') return channel ? { kind: item.lugar, channel } : null
  return null
}

const kindOf = (value: unknown): RequestKind | null => (value === 'bug' || value === 'cambio' ? value : null)

const certaintyOf = (value: unknown): Certainty | null => (value === 'seguro' || value === 'dudoso' ? value : null)

const permalinkOf = (value: unknown): string | null => {
  const permalink = textOrNull(value)
  return permalink && isSlackPermalink(permalink) ? permalink : null
}

const requestFrom = (item: unknown): SlackRequest | null => {
  if (!isRecord(item)) return null
  const place = placeOf(item)
  const kind = kindOf(item.tipo)
  const forMe = certaintyOf(item.paraMi)
  const permalink = permalinkOf(item.permalink)
  const author = textOrNull(item.autor)
  const title = textOrNull(item.titulo)
  const at = typeof item.hora === 'string' ? new Date(item.hora) : null
  if (!place || !kind || !forMe || !permalink || !author || !title || !at || Number.isNaN(at.getTime())) return null
  return { permalink, place, author, at, quote: textOrNull(item.frase), title, kind, forMe }
}

export const parseSlackRead = (structured: unknown): SlackReadResult | null => {
  if (!isRecord(structured)) return null
  if (structured.conector === 'no-autorizado') return { kind: 'sin-conector' }
  if (structured.conector === 'error') return { kind: 'falla' }
  if (structured.conector !== 'ok' || !Array.isArray(structured.pedidos)) return null
  const requests = structured.pedidos.map(requestFrom).filter((request): request is SlackRequest => request !== null)
  return { kind: 'ok', requests }
}
