import { plural, type StatTile } from './daySummary'
import { compactDayLabel, longDayLabel, weekdayLabel } from './dayLabels'
import { dayKeyOf } from './days'
import { formatTimeRange, timeAgo } from './durations'
import { resolveRequest, linkKey, closeKey, type PendingAnswers, type PendingQuestion, type Placement, type ResolvedRequest } from './pendingAnswers'
import { asLinkAnswer, isCounted, type LinkAnswer } from './pendingStatus'
import { placeLabel, sourceLabel } from './requestPlace'
import { linkLabel, movesStatus, prStateLabel, shortSha } from './requestLinks'
import { STALE_REQUEST_MS } from './thresholds'
import { formatLocalTime } from './timezone'
import type { LinkTarget, PendingFile, PendingRequest, RequestKind, RequestLink, RequestPlace } from './types'

export interface InboxEvidence {
  key: string
  source: 'Monday' | 'Claude' | 'GitHub' | null
  text: string
}

export interface InboxRow {
  permalink: string
  transitionName: string
  kind: RequestKind
  kindLabel: 'Bug' | 'Cambio'
  title: string
  quote: string | null
  where: string
  author: string | null
  when: string
  isOld: boolean
  evidence: InboxEvidence[]
  doubtful: boolean
  mark: string | null
  undoKey: string | null
  closeKey: string
  canClose: boolean
}

export type InboxGroupId = 'sin-empezar' | 'en-curso' | 'hecho' | 'descartado'

export interface InboxGroup {
  id: InboxGroupId
  label: string
  rows: InboxRow[]
  collapsible: boolean
}

export interface PendingInbox {
  eyebrow: string
  title: string
  subtitle: string
  tiles: StatTile[]
  groups: InboxGroup[]
  questions: PendingQuestion[]
  sources: { label: string; count: number }[]
  notice: { kind: 'sin-conector' | 'falla'; text: string } | null
  emptyText: string | null
}

type EvidenceSource = NonNullable<InboxEvidence['source']>

const GROUPS: { id: InboxGroupId; label: string; collapsible: boolean }[] = [
  { id: 'sin-empezar', label: 'Sin empezar', collapsible: false },
  { id: 'en-curso', label: 'En curso', collapsible: false },
  { id: 'hecho', label: 'Hechas', collapsible: true },
  { id: 'descartado', label: 'Descartados', collapsible: true },
]

const SOURCE_ORDER: EvidenceSource[] = ['Monday', 'Claude', 'GitHub']
const KIND_LABELS: Record<RequestKind, InboxRow['kindLabel']> = { bug: 'Bug', cambio: 'Cambio' }

const sourceOf = (target: LinkTarget): EvidenceSource => {
  switch (target.kind) {
    case 'monday':
      return 'Monday'
    case 'tema':
      return 'Claude'
    default:
      return 'GitHub'
  }
}

const evidenceText = (target: LinkTarget): string => {
  switch (target.kind) {
    case 'monday':
      return `${target.name} · ${target.status}`
    case 'tema':
      return `${compactDayLabel(target.day)} ${formatTimeRange(target.start, target.end)}`
    case 'commit':
      return `commit ${shortSha(target.sha)}`
    case 'pr':
      return `#${target.number} ${prStateLabel(target)}`
  }
}

const isOpenPlacement = (placement: Placement): boolean => placement === 'sin-empezar' || placement === 'en-curso'

const evidenceFor = (request: PendingRequest, answers: PendingAnswers, canAsk: boolean): InboxEvidence[] => {
  const answerFor = (link: RequestLink): LinkAnswer => asLinkAnswer(answers[linkKey(request.permalink, link.id)])
  const shown = request.links.flatMap((link): InboxEvidence[] => {
    const answer = answerFor(link)
    if (isCounted(link, answer)) return [{ key: link.id, source: sourceOf(link.target), text: evidenceText(link.target) }]
    if (canAsk && answer === null && movesStatus(link.target)) return [{ key: link.id, source: sourceOf(link.target), text: `¿${linkLabel(link.target)}?` }]
    return []
  })
  const sorted = [...shown].sort((a, b) => SOURCE_ORDER.indexOf(a.source ?? 'GitHub') - SOURCE_ORDER.indexOf(b.source ?? 'GitHub'))
  const hasMonday = sorted.some((item) => item.source === 'Monday')
  const hasCode = sorted.some((item) => item.source === 'Claude' || item.source === 'GitHub')
  return [
    ...(hasMonday ? [] : [{ key: 'sin-monday', source: null, text: 'Sin item en Monday' }]),
    ...sorted,
    ...(hasCode ? [] : [{ key: 'sin-codigo', source: null, text: 'Sin sesiones ni commits' }]),
  ]
}

const whenText = (at: Date, now: Date): string => {
  if (dayKeyOf(at) === dayKeyOf(now)) return `hoy ${formatLocalTime(at)}`
  return `${compactDayLabel(dayKeyOf(at))}, ${formatLocalTime(at)} · ${timeAgo(at, now)}`
}

const transitionNameOf = (permalink: string): string => `pedido-${permalink.replace(/[^a-zA-Z0-9]+/g, '-')}`

const authorOf = (place: RequestPlace, author: string): string | null => (place.kind === 'dm' && place.person === author ? null : author)

const rowOf = ({ request, placement, mark, undoKey, doubtful }: ResolvedRequest, answers: PendingAnswers, now: Date): InboxRow => ({
  permalink: request.permalink,
  transitionName: transitionNameOf(request.permalink),
  kind: request.kind,
  kindLabel: KIND_LABELS[request.kind],
  title: request.title,
  quote: request.quote,
  where: placeLabel(request.place),
  author: authorOf(request.place, request.author),
  when: whenText(request.at, now),
  isOld: placement === 'sin-empezar' && now.getTime() - request.at.getTime() > STALE_REQUEST_MS,
  evidence: evidenceFor(request, answers, isOpenPlacement(placement)),
  doubtful,
  mark,
  undoKey,
  closeKey: closeKey(request.permalink),
  canClose: isOpenPlacement(placement),
})

const byOldest = (a: ResolvedRequest, b: ResolvedRequest): number => a.request.at.getTime() - b.request.at.getTime()

const resolveAll = (file: PendingFile, answers: PendingAnswers): ResolvedRequest[] =>
  file.requests.map((request) => resolveRequest(request, answers)).sort(byOldest)

const oldestText = (oldest: ResolvedRequest | undefined, now: Date): string | null => {
  if (!oldest) return null
  const day = dayKeyOf(oldest.request.at)
  return dayKeyOf(now) === day ? 'de hoy' : `del ${weekdayLabel(day)}`
}

const tilesOf = (groups: Record<InboxGroupId, ResolvedRequest[]>, oldest: string | null): StatTile[] => {
  const surfaced = [...groups['sin-empezar'], ...groups['en-curso'], ...groups.hecho]
  const bugs = surfaced.filter(({ request }) => request.kind === 'bug').length
  return [
    {
      id: 'surgieron',
      label: 'Surgieron',
      value: String(surfaced.length),
      detail: `${plural(bugs, 'bug', 'bugs')} · ${plural(surfaced.length - bugs, 'cambio', 'cambios')}`,
    },
    {
      id: 'sin-empezar',
      label: 'Sin empezar',
      value: String(groups['sin-empezar'].length),
      detail: oldest ? `El más viejo, ${oldest}` : 'Nada sin empezar',
      alert: groups['sin-empezar'].length > 0,
    },
    { id: 'en-curso', label: 'En curso', value: String(groups['en-curso'].length), detail: 'Con sesión, commit o PR abierto' },
    { id: 'hechas', label: 'Hechas', value: String(groups.hecho.length), detail: 'PR mergeado o cerradas por vos' },
  ]
}

const sourcesOf = (pending: ResolvedRequest[]): PendingInbox['sources'] => {
  const counts = new Map<string, number>()
  pending.forEach(({ request }) => {
    const label = sourceLabel(request.place)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  })
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
}

const noticeOf = (file: PendingFile): PendingInbox['notice'] => {
  const error = file.lastRun?.slackError
  if (!error) return null
  if (error.kind === 'sin-conector') {
    return {
      kind: 'sin-conector',
      text: 'No pude leer Slack: el conector de Slack no está autorizado. Conectalo en claude.ai → Configuración → Conectores.',
    }
  }
  return { kind: 'falla', text: `No pude leer Slack en esta corrida (${error.message}). Muestro lo de la corrida anterior.` }
}

const eyebrowOf = (file: PendingFile, now: Date): string => {
  const since = file.readFrom ? `Slack desde la daily del ${weekdayLabel(dayKeyOf(file.readFrom))}` : 'Slack'
  return `${since} · analizado ${formatLocalTime(file.lastRun?.at ?? now)}`
}

const emptyTextOf = (file: PendingFile): string =>
  file.readFrom ? `Nada pendiente de Slack desde el ${longDayLabel(dayKeyOf(file.readFrom))}` : 'Nada pendiente de Slack'

export const pendingInbox = (file: PendingFile, answers: PendingAnswers, now: Date): PendingInbox => {
  const resolved = resolveAll(file, answers)
  const byGroup: Record<InboxGroupId, ResolvedRequest[]> = {
    'sin-empezar': resolved.filter(({ placement }) => placement === 'sin-empezar'),
    'en-curso': resolved.filter(({ placement }) => placement === 'en-curso'),
    hecho: resolved.filter(({ placement }) => placement === 'hecho'),
    descartado: resolved.filter(({ placement }) => placement === 'descartado'),
  }
  const groups = GROUPS.filter(({ id }) => byGroup[id].length > 0).map(({ id, label, collapsible }) => ({
    id,
    label,
    collapsible,
    rows: byGroup[id].map((item) => rowOf(item, answers, now)),
  }))
  const questions = resolved.flatMap(({ questions: own }) => own)
  const surfaced = byGroup['sin-empezar'].length + byGroup['en-curso'].length + byGroup.hecho.length
  const oldest = oldestText(byGroup['sin-empezar'][0], now)
  const subtitleParts = [`${plural(surfaced, 'pedido', 'pedidos')} en Slack`, `${byGroup['sin-empezar'].length} sin empezar`]
  return {
    eyebrow: eyebrowOf(file, now),
    title: 'Qué surgió y falta armar',
    subtitle: [...subtitleParts, ...(oldest ? [`el más viejo, ${oldest}`] : [])].join(' · '),
    tiles: tilesOf(byGroup, oldest),
    groups,
    questions,
    sources: sourcesOf(byGroup['sin-empezar']),
    notice: noticeOf(file),
    emptyText: groups.length === 0 && questions.length === 0 ? emptyTextOf(file) : null,
  }
}

export const pendingBadge = (file: PendingFile | null, answers: PendingAnswers): number =>
  file ? file.requests.filter((request) => resolveRequest(request, answers).placement === 'sin-empezar').length : 0
