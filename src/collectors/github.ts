import type { DayKey, PullRequest, PullRequestState, ReviewDecision } from '../domain/types'
import { mondayItemIdFromBody } from '../domain/crossref'
import type { Runner } from './run'

interface PullRequestNode {
  number: number
  title: string
  url: string
  isDraft: boolean
  state: PullRequestState
  reviewDecision: ReviewDecision | null
  headRefName: string
  createdAt: string
  mergedAt: string | null
  changedFiles: number
  additions: number
  deletions: number
  body: string | null
  repository: { nameWithOwner: string }
  commits?: { nodes: { commit: { oid: string; committedDate: string; messageHeadline: string } }[] }
}

interface SearchResponse {
  data?: { open?: { nodes: (PullRequestNode | null)[] }; merged?: { nodes: (PullRequestNode | null)[] } }
}

const PR_FIELDS =
  'number title url isDraft state reviewDecision headRefName createdAt mergedAt changedFiles additions deletions body repository { nameWithOwner } commits(last: 60) { nodes { commit { oid committedDate messageHeadline } } }'

const QUERY = `query($open: String!, $merged: String!) {
  open: search(query: $open, type: ISSUE, first: 100) { nodes { ... on PullRequest { ${PR_FIELDS} } } }
  merged: search(query: $merged, type: ISSUE, first: 100) { nodes { ... on PullRequest { ${PR_FIELDS} } } }
}`

export const buildSearchQuery = (day: DayKey, owners: string[]): { open: string; merged: string } => {
  const orgs = owners.map((owner) => `org:${owner}`).join(' ')
  return {
    open: `is:pr author:@me is:open ${orgs}`,
    merged: `is:pr author:@me merged:${day}T00:00:00-03:00..${day}T23:59:59-03:00 ${orgs}`,
  }
}

const toPullRequest = (node: PullRequestNode): PullRequest => ({
  repo: node.repository.nameWithOwner,
  number: node.number,
  title: node.title,
  url: node.url,
  branch: node.headRefName,
  isDraft: node.isDraft,
  state: node.state,
  reviewDecision: node.reviewDecision,
  createdAt: new Date(node.createdAt),
  mergedAt: node.mergedAt ? new Date(node.mergedAt) : null,
  changedFiles: node.changedFiles,
  additions: node.additions,
  deletions: node.deletions,
  mondayItemId: mondayItemIdFromBody(node.body ?? ''),
  commits: (node.commits?.nodes ?? []).map(({ commit }) => ({ sha: commit.oid, at: new Date(commit.committedDate), headline: commit.messageHeadline })),
})

const isNode = (node: PullRequestNode | null): node is PullRequestNode => node !== null && typeof node.number === 'number'

export const fetchPullRequests = async ({
  run,
  ghBin,
  owners,
  day,
}: {
  run: Runner
  ghBin: string
  owners: string[]
  day: DayKey
}): Promise<{ open: PullRequest[]; mergedToday: PullRequest[] }> => {
  const search = buildSearchQuery(day, owners)
  const result = await run(ghBin, ['api', 'graphql', '-f', `query=${QUERY}`, '-f', `open=${search.open}`, '-f', `merged=${search.merged}`])
  if (result.code !== 0) throw new Error(result.stderr.trim() || `gh terminó con código ${result.code}`)
  const response = JSON.parse(result.stdout) as SearchResponse
  return {
    open: (response.data?.open?.nodes ?? []).filter(isNode).map(toPullRequest),
    mergedToday: (response.data?.merged?.nodes ?? []).filter(isNode).map(toPullRequest),
  }
}
