import { PENDING_DONE_KEEP_MS, PENDING_MAX_AGE_MS } from './thresholds'
import { activityOf, latestCommitAt, linkIdOf } from './requestLinks'
import { pendingStatusOf } from './pendingStatus'
import type { Certainty, LinkTarget, PendingRequest, PullRequest, RequestLink, SlackRequest } from './types'

export interface ProposedLink {
  permalink: string
  certainty: Certainty
  question: string | null
  target: LinkTarget
}

export const addNewRequests = (requests: PendingRequest[], incoming: SlackRequest[], now: Date): PendingRequest[] => {
  const known = new Set(requests.map((request) => request.permalink))
  const fresh: PendingRequest[] = []
  incoming.forEach((request) => {
    if (known.has(request.permalink)) return
    known.add(request.permalink)
    fresh.push({ ...request, firstSeen: now, doneAt: null, links: [] })
  })
  return [...requests, ...fresh]
}

const normalized = (request: PendingRequest, proposal: ProposedLink): ProposedLink => {
  const activity = activityOf(proposal.target)
  const predatesRequest = activity !== null && activity.getTime() < request.at.getTime()
  return predatesRequest ? { ...proposal, certainty: 'dudoso' } : proposal
}

const mergeLink = (links: RequestLink[], proposal: ProposedLink): RequestLink[] => {
  const id = linkIdOf(proposal.target)
  const existing = links.find((link) => link.id === id)
  if (!existing) return [...links, { id, certainty: proposal.certainty, question: proposal.question, target: proposal.target }]
  const certainty: Certainty = existing.certainty === 'seguro' || proposal.certainty === 'seguro' ? 'seguro' : 'dudoso'
  const merged: RequestLink = { id, certainty, question: existing.question ?? proposal.question, target: proposal.target }
  return links.map((link) => (link.id === id ? merged : link))
}

export const mergeProposals = (requests: PendingRequest[], proposals: ProposedLink[]): PendingRequest[] =>
  requests.map((request) => {
    const links = proposals
      .filter((proposal) => proposal.permalink === request.permalink)
      .reduce((current, proposal) => mergeLink(current, normalized(request, proposal)), request.links)
    return { ...request, links }
  })

export const refreshPullRequests = (requests: PendingRequest[], prs: PullRequest[]): PendingRequest[] =>
  requests.map((request) => ({
    ...request,
    links: request.links.map((link) => {
      const { target } = link
      if (target.kind !== 'pr') return link
      const fresh = prs.find((candidate) => candidate.repo === target.repo && candidate.number === target.number)
      if (!fresh) return link
      return {
        ...link,
        target: {
          ...target,
          state: fresh.state,
          isDraft: fresh.isDraft,
          mergedAt: fresh.mergedAt,
          title: fresh.title,
          lastCommitAt: latestCommitAt(fresh) ?? target.lastCommitAt,
        },
      }
    }),
  }))

const isExpired = (request: PendingRequest, now: Date): boolean =>
  request.doneAt === null ? now.getTime() - request.at.getTime() > PENDING_MAX_AGE_MS : now.getTime() - request.doneAt.getTime() > PENDING_DONE_KEEP_MS

export const settleRequests = (requests: PendingRequest[], now: Date): PendingRequest[] =>
  requests
    .map((request) => {
      const isDone = pendingStatusOf(request) === 'hecho'
      return { ...request, doneAt: isDone ? (request.doneAt ?? now) : null }
    })
    .filter((request) => !isExpired(request, now))
