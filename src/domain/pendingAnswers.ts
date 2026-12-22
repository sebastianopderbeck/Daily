import { linkLabel, movesStatus } from './requestLinks'
import { asLinkAnswer, pendingStatusOf, type LinkAnswer } from './pendingStatus'
import { placeLabel } from './requestPlace'
import type { PendingRequest, RequestLink } from './types'

export const ANSWERS_STORAGE_KEY = 'daily:pendientes:respuestas'

export type PendingAnswers = Record<string, string>

export type Placement = 'sin-empezar' | 'en-curso' | 'hecho' | 'descartado' | 'por-confirmar'

export interface QuestionOption {
  label: string
  value: string
}

export interface PendingQuestion {
  key: string
  permalink: string
  text: string
  detail: string
  options: [QuestionOption, QuestionOption]
}

export interface ResolvedRequest {
  request: PendingRequest
  placement: Placement
  mark: string | null
  undoKey: string | null
  doubtful: boolean
  questions: PendingQuestion[]
}

export const CLOSE_OPTIONS: [QuestionOption, QuestionOption] = [
  { label: 'Ya está', value: 'hecho' },
  { label: 'No va', value: 'no-va' },
]

const YES_NO = ['si', 'no']
const CLOSURES = CLOSE_OPTIONS.map(({ value }) => value)

export const forMeKey = (permalink: string): string => `${permalink}|para-mi`

export const linkKey = (permalink: string, linkId: string): string => `${permalink}|vinculo|${linkId}`

export const closeKey = (permalink: string): string => `${permalink}|cierre`

const isValidAnswer = (key: string, value: unknown): value is string => {
  if (typeof value !== 'string') return false
  if (key.endsWith('|cierre')) return CLOSURES.includes(value)
  if (key.endsWith('|para-mi') || key.includes('|vinculo|')) return YES_NO.includes(value)
  return false
}

export const parseAnswers = (raw: string | null): PendingAnswers => {
  if (raw === null) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => isValidAnswer(key, value)))
  } catch {
    return {}
  }
}

export const serializeAnswers = (answers: PendingAnswers): string | null => (Object.keys(answers).length === 0 ? null : JSON.stringify(answers))

export const withAnswer = (answers: PendingAnswers, key: string, value: string | null): PendingAnswers => {
  const rest = Object.fromEntries(Object.entries(answers).filter(([existing]) => existing !== key))
  return value === null ? rest : { ...rest, [key]: value }
}

const quoteOf = (request: PendingRequest): string => `"${request.quote ?? request.title}"`

const forMeQuestion = (request: PendingRequest): PendingQuestion => ({
  key: forMeKey(request.permalink),
  permalink: request.permalink,
  text: quoteOf(request),
  detail: `${placeLabel(request.place)} · ${request.author} · ¿es un pedido para vos?`,
  options: [
    { label: 'Sí', value: 'si' },
    { label: 'No es para mí', value: 'no' },
  ],
})

const linkQuestion = (request: PendingRequest, link: RequestLink): PendingQuestion => {
  const isSession = link.target.kind === 'tema'
  const fallback = isSession ? `¿Es ${linkLabel(link.target)}?` : `¿Lo resolvió ${linkLabel(link.target)}?`
  return {
    key: linkKey(request.permalink, link.id),
    permalink: request.permalink,
    text: quoteOf(request),
    detail: link.question ?? fallback,
    options: isSession
      ? [
          { label: 'Sí, es eso', value: 'si' },
          { label: 'No es eso', value: 'no' },
        ]
      : [
          { label: 'Sí, ya está', value: 'si' },
          { label: 'No, sigue pendiente', value: 'no' },
        ],
  }
}

const resolved = (request: PendingRequest, placement: Placement, overrides: Partial<ResolvedRequest> = {}): ResolvedRequest => ({
  request,
  placement,
  mark: null,
  undoKey: null,
  doubtful: false,
  questions: [],
  ...overrides,
})

const isMergedPr = (link: RequestLink): boolean => link.target.kind === 'pr' && link.target.state === 'MERGED'

const confirmedMerge = (request: PendingRequest, answers: PendingAnswers): RequestLink | undefined => {
  const hasSureMerge = request.links.some((link) => link.certainty === 'seguro' && isMergedPr(link))
  if (hasSureMerge) return undefined
  return request.links.find((link) => link.certainty === 'dudoso' && isMergedPr(link) && answers[linkKey(request.permalink, link.id)] === 'si')
}

export const resolveRequest = (request: PendingRequest, answers: PendingAnswers): ResolvedRequest => {
  const closure = answers[closeKey(request.permalink)]
  if (closure === 'hecho') return resolved(request, 'hecho', { mark: 'marcada por vos', undoKey: closeKey(request.permalink) })
  if (closure === 'no-va') return resolved(request, 'descartado', { mark: 'descartada por vos', undoKey: closeKey(request.permalink) })

  const forMeAnswer = answers[forMeKey(request.permalink)]
  if (forMeAnswer === 'no') return resolved(request, 'descartado', { mark: 'no era para vos', undoKey: forMeKey(request.permalink) })
  if (request.forMe === 'dudoso' && forMeAnswer !== 'si') return resolved(request, 'por-confirmar', { questions: [forMeQuestion(request)] })

  const answerFor = (link: RequestLink): LinkAnswer => asLinkAnswer(answers[linkKey(request.permalink, link.id)])
  const status = pendingStatusOf(request, answerFor)
  if (status === 'hecho') {
    const confirmed = confirmedMerge(request, answers)
    return resolved(request, 'hecho', confirmed ? { mark: 'confirmado por vos', undoKey: linkKey(request.permalink, confirmed.id) } : {})
  }

  const questions = request.links
    .filter((link) => link.certainty === 'dudoso' && answerFor(link) === null && movesStatus(link.target))
    .map((link) => linkQuestion(request, link))
  return resolved(request, status, { doubtful: questions.length > 0, questions })
}
