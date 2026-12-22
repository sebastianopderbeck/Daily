import type {
  Certainty,
  LinkTarget,
  PendingFile,
  PendingRequest,
  PendingRun,
  PullRequestState,
  RequestKind,
  RequestLink,
  RequestPlace,
  SlackReadError,
} from './types'
import { reviveDates } from './dayFileCodec'
import { isSlackPermalink } from './slackPermalink'

export const EMPTY_PENDING: PendingFile = { readFrom: null, readUntil: null, lastRun: null, requests: [] }

type Json = Record<string, unknown>

const KINDS: readonly RequestKind[] = ['bug', 'cambio']
const CERTAINTIES: readonly Certainty[] = ['seguro', 'dudoso']
const PR_STATES: readonly PullRequestState[] = ['OPEN', 'MERGED', 'CLOSED']
const SLACK_ERROR_KINDS: readonly SlackReadError['kind'][] = ['sin-conector', 'falla']

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown): value is string => typeof value === 'string'

const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value)

const isDate = (value: unknown): value is Date => value instanceof Date && !Number.isNaN(value.getTime())

const isDateOrNull = (value: unknown): value is Date | null => value === null || isDate(value)

const isOneOf = <T extends string>(options: readonly T[], value: unknown): value is T => options.some((option) => option === value)

const placeFrom = (value: unknown): RequestPlace | null => {
  if (!isRecord(value)) return null
  const { kind, channel, person } = value
  if (kind === 'dm') return isText(person) ? { kind, person } : null
  if (kind === 'canal' || kind === 'hilo') return isText(channel) ? { kind, channel } : null
  return null
}

const topicTargetFrom = ({ day, topicId, repo, branch, name, start, end }: Json): LinkTarget | null =>
  isText(day) && isText(topicId) && isText(repo) && isTextOrNull(branch) && isText(name) && isDate(start) && isDate(end)
    ? { kind: 'tema', day, topicId, repo, branch, name, start, end }
    : null

const commitTargetFrom = ({ sha, repo, branch, headline, at }: Json): LinkTarget | null =>
  isText(sha) && isText(repo) && isTextOrNull(branch) && isText(headline) && isDate(at) ? { kind: 'commit', sha, repo, branch, headline, at } : null

const prTargetFrom = ({ repo, number, title, url, state, isDraft, createdAt, mergedAt, lastCommitAt }: Json): LinkTarget | null =>
  isText(repo) &&
  typeof number === 'number' &&
  Number.isInteger(number) &&
  isText(title) &&
  isText(url) &&
  isOneOf(PR_STATES, state) &&
  typeof isDraft === 'boolean' &&
  isDate(createdAt) &&
  isDateOrNull(mergedAt) &&
  isDateOrNull(lastCommitAt)
    ? { kind: 'pr', repo, number, title, url, state, isDraft, createdAt, mergedAt, lastCommitAt }
    : null

const mondayTargetFrom = ({ itemId, name, status, url }: Json): LinkTarget | null =>
  isText(itemId) && isText(name) && isText(status) && isText(url) ? { kind: 'monday', itemId, name, status, url } : null

const targetFrom = (value: unknown): LinkTarget | null => {
  if (!isRecord(value)) return null
  switch (value.kind) {
    case 'tema':
      return topicTargetFrom(value)
    case 'commit':
      return commitTargetFrom(value)
    case 'pr':
      return prTargetFrom(value)
    case 'monday':
      return mondayTargetFrom(value)
    default:
      return null
  }
}

const linkFrom = (value: unknown): RequestLink | null => {
  if (!isRecord(value)) return null
  const { id, certainty, question } = value
  const target = targetFrom(value.target)
  return isText(id) && isOneOf(CERTAINTIES, certainty) && isTextOrNull(question) && target ? { id, certainty, question, target } : null
}

const requestFrom = (value: unknown): PendingRequest | null => {
  if (!isRecord(value) || !Array.isArray(value.links)) return null
  const { permalink, author, at, quote, title, kind, forMe, firstSeen, doneAt } = value
  const place = placeFrom(value.place)
  const isValid =
    isText(permalink) &&
    isSlackPermalink(permalink) &&
    place !== null &&
    isText(author) &&
    isDate(at) &&
    isTextOrNull(quote) &&
    isText(title) &&
    isOneOf(KINDS, kind) &&
    isOneOf(CERTAINTIES, forMe) &&
    isDate(firstSeen) &&
    isDateOrNull(doneAt)
  if (!isValid) return null
  const links = value.links.map(linkFrom).filter((link): link is RequestLink => link !== null)
  return { permalink, place, author, at, quote, title, kind, forMe, firstSeen, doneAt, links }
}

const slackErrorFrom = (value: unknown): SlackReadError | null => {
  if (!isRecord(value)) return null
  const { kind, message } = value
  return isOneOf(SLACK_ERROR_KINDS, kind) && isText(message) ? { kind, message } : null
}

const lastRunFrom = (value: unknown): PendingRun | null => {
  if (!isRecord(value)) return null
  const { at, crossError } = value
  const slackError = slackErrorFrom(value.slackError)
  const hasValidSlackError = value.slackError === null || slackError !== null
  return isDate(at) && hasValidSlackError && isTextOrNull(crossError) ? { at, slackError, crossError } : null
}

const dateOrNull = (value: unknown): Date | null => (isDate(value) ? value : null)

export const encodePendingFile = (file: PendingFile): string => `${JSON.stringify(file, null, 2)}\n`

export const pendingFileFrom = (value: unknown): PendingFile | null => {
  if (!isRecord(value) || !Array.isArray(value.requests)) return null
  const revived: unknown = JSON.parse(JSON.stringify(value), reviveDates)
  if (!isRecord(revived) || !Array.isArray(revived.requests)) return null
  return {
    readFrom: dateOrNull(revived.readFrom),
    readUntil: dateOrNull(revived.readUntil),
    lastRun: lastRunFrom(revived.lastRun),
    requests: revived.requests.map(requestFrom).filter((request): request is PendingRequest => request !== null),
  }
}

export const decodePendingFile = (json: string): PendingFile => {
  try {
    return pendingFileFrom(JSON.parse(json)) ?? EMPTY_PENDING
  } catch {
    return EMPTY_PENDING
  }
}
