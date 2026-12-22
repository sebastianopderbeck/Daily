import { movesStatus } from './requestLinks'
import type { PendingRequest, RequestLink } from './types'

export type PendingStatus = 'sin-empezar' | 'en-curso' | 'hecho'

export type LinkAnswer = 'si' | 'no' | null

export const asLinkAnswer = (value: string | undefined): LinkAnswer => (value === 'si' || value === 'no' ? value : null)

export const isCounted = (link: RequestLink, answer: LinkAnswer): boolean => answer === 'si' || (answer !== 'no' && link.certainty === 'seguro')

export const pendingStatusOf = (request: PendingRequest, answerFor: (link: RequestLink) => LinkAnswer = () => null): PendingStatus => {
  const targets = request.links.filter((link) => isCounted(link, answerFor(link)) && movesStatus(link.target)).map((link) => link.target)
  if (targets.some((target) => target.kind === 'pr' && target.state === 'MERGED')) return 'hecho'
  const started = targets.some((target) => target.kind !== 'pr' || target.state === 'OPEN')
  return started ? 'en-curso' : 'sin-empezar'
}
