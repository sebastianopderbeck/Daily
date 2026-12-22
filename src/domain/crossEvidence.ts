import { dayKeyOf } from './days'
import { latestCommitAt, linkIdOf, prStateLabel } from './requestLinks'
import type { ProposedLink } from './pendingStore'
import { formatLocalTime } from './timezone'
import type { Certainty, DayKey, LinkTarget, MondayItem, PendingRequest, PullRequest, RequestKind, SlackRequest, Topic } from './types'

type PrTarget = Extract<LinkTarget, { kind: 'pr' }>

export interface EvidenceSource {
  topics: Topic[]
  prs: PullRequest[]
  items: MondayItem[]
}

export type CrossEvidence =
  | { id: string; tipo: 'tema'; repo: string; rama: string | null; nombre: string; prompts: string[]; desde: string; hasta: string }
  | { id: string; tipo: 'commit'; repo: string; rama: string | null; mensaje: string; hora: string }
  | { id: string; tipo: 'pr'; repo: string; numero: number; titulo: string; estado: string; rama: string | null }
  | { id: string; tipo: 'monday'; nombre: string; estado: string }

export interface CrossInput {
  pedidos: { permalink: string; titulo: string; frase: string | null; tipo: RequestKind; hora: string; vinculos: { id: string; certeza: Certainty }[] }[]
  evidencia: CrossEvidence[]
}

export interface CrossOutput {
  vinculos: { permalink: string; id: string; certeza: Certainty; pregunta: string | null }[]
}

const stamp = (date: Date): string => `${dayKeyOf(date)} ${formatLocalTime(date)}`

const topicTargets = (topic: Topic): LinkTarget[] => [
  {
    kind: 'tema',
    day: dayKeyOf(topic.start),
    topicId: topic.id,
    repo: topic.repo,
    branch: topic.branch,
    name: topic.name,
    start: topic.start,
    end: topic.end,
  },
  ...topic.commits.map((commit): LinkTarget => ({
    kind: 'commit',
    sha: commit.sha,
    repo: topic.repo,
    branch: topic.branch,
    headline: commit.headline,
    at: commit.at,
  })),
]

const prTargetOf = (pr: PullRequest): PrTarget => ({
  kind: 'pr',
  repo: pr.repo,
  number: pr.number,
  title: pr.title,
  url: pr.url,
  state: pr.state,
  isDraft: pr.isDraft,
  createdAt: pr.createdAt,
  mergedAt: pr.mergedAt,
  lastCommitAt: latestCommitAt(pr),
})

const itemTargetOf = (item: MondayItem): LinkTarget => ({ kind: 'monday', itemId: item.id, name: item.name, status: item.status, url: item.url })

export const buildEvidence = (sources: EvidenceSource[]): Map<string, LinkTarget> => {
  const evidence = new Map<string, LinkTarget>()
  sources.forEach(({ topics, prs, items }) => {
    const targets = [...topics.filter((topic) => topic.isWork).flatMap(topicTargets), ...prs.map(prTargetOf), ...items.map(itemTargetOf)]
    targets.forEach((target) => evidence.set(linkIdOf(target), target))
  })
  return evidence
}

const evidenceOf = (id: string, target: LinkTarget, prompts: Map<string, string[]>): CrossEvidence => {
  switch (target.kind) {
    case 'tema':
      return {
        id,
        tipo: 'tema',
        repo: target.repo,
        rama: target.branch,
        nombre: target.name,
        prompts: prompts.get(id) ?? [],
        desde: stamp(target.start),
        hasta: stamp(target.end),
      }
    case 'commit':
      return { id, tipo: 'commit', repo: target.repo, rama: target.branch, mensaje: target.headline, hora: stamp(target.at) }
    case 'pr':
      return { id, tipo: 'pr', repo: target.repo, numero: target.number, titulo: target.title, estado: prStateLabel(target), rama: null }
    case 'monday':
      return { id, tipo: 'monday', nombre: target.name, estado: target.status }
  }
}

export const promptsByTopic = (sources: EvidenceSource[]): Map<string, string[]> =>
  new Map(
    sources.flatMap(({ topics }) =>
      topics
        .filter((topic) => topic.isWork)
        .flatMap((topic): [string, string[]][] =>
          topicTargets(topic)
            .slice(0, 1)
            .map((target) => [linkIdOf(target), topic.promptSamples]),
        ),
    ),
  )

export const buildCrossInput = (requests: PendingRequest[], evidence: Map<string, LinkTarget>, prompts: Map<string, string[]> = new Map()): CrossInput => ({
  pedidos: requests.map((request) => ({
    permalink: request.permalink,
    titulo: request.title,
    frase: request.quote,
    tipo: request.kind,
    hora: stamp(request.at),
    vinculos: request.links.map((link) => ({ id: link.id, certeza: link.certainty })),
  })),
  evidencia: [...evidence].map(([id, target]) => evidenceOf(id, target, prompts)),
})

const CERTAINTIES: Certainty[] = ['seguro', 'dudoso']

const isCrossLink = (value: unknown): value is CrossOutput['vinculos'][number] => {
  if (typeof value !== 'object' || value === null) return false
  const { permalink, id, certeza, pregunta } = value as Record<string, unknown>
  return (
    typeof permalink === 'string' && typeof id === 'string' && CERTAINTIES.includes(certeza as Certainty) && (typeof pregunta === 'string' || pregunta === null)
  )
}

export const parseCrossOutput = (structured: unknown): CrossOutput | null => {
  if (typeof structured !== 'object' || structured === null) return null
  const { vinculos } = structured as Record<string, unknown>
  if (!Array.isArray(vinculos)) return null
  return { vinculos: vinculos.filter(isCrossLink) }
}

export const proposalsFrom = (output: CrossOutput, evidence: Map<string, LinkTarget>): ProposedLink[] =>
  output.vinculos.flatMap(({ permalink, id, certeza, pregunta }) => {
    const target = evidence.get(id)
    return target ? [{ permalink, certainty: certeza, question: pregunta, target }] : []
  })

export const extraEvidenceDays = ({
  incoming,
  coveredDays,
  storedDays,
}: {
  incoming: SlackRequest[]
  coveredDays: DayKey[]
  storedDays: DayKey[]
}): DayKey[] => {
  if (incoming.length === 0) return []
  const oldest = dayKeyOf(new Date(Math.min(...incoming.map((request) => request.at.getTime()))))
  const covered = new Set(coveredDays)
  return storedDays.filter((day) => day >= oldest && !covered.has(day)).sort()
}
