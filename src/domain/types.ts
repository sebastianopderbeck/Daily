export type DayKey = string

export type ScheduleDay = 'lun' | 'mar' | 'mie' | 'jue' | 'vie'

export type DailyTime = string

export type DailySchedule = Record<ScheduleDay, DailyTime | null>

export interface TimeRange {
  start: Date
  end: Date
}

export interface SessionPrompt {
  at: Date
  text: string
  branch: string | null
}

export interface BranchSlice {
  branch: string | null
  start: Date
  end: Date
  prompts: number
  toolUses: number
  intervals: TimeRange[]
}

export interface SessionDay {
  sessionId: string
  title: string | null
  cwd: string | null
  start: Date
  end: Date
  prompts: SessionPrompt[]
  toolUses: number
  slices: BranchSlice[]
}

export interface RepoRef {
  owner: string
  name: string
  root: string | null
  isWorktree: boolean
}

export interface Commit {
  sha: string
  at: Date
  headline: string
}

export interface Topic {
  id: string
  repo: string
  branch: string | null
  name: string
  isWork: boolean
  start: Date
  end: Date
  activeMs: number
  prompts: number
  toolUses: number
  sessionIds: string[]
  promptSamples: string[]
  commits: Commit[]
  intervals: TimeRange[]
}

export type PullRequestState = 'OPEN' | 'MERGED' | 'CLOSED'

export type ReviewDecision = 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED'

export interface PullRequest {
  repo: string
  number: number
  title: string
  url: string
  branch: string
  isDraft: boolean
  state: PullRequestState
  reviewDecision: ReviewDecision | null
  createdAt: Date
  mergedAt: Date | null
  changedFiles: number
  additions: number
  deletions: number
  mondayItemId: string | null
  commits: Commit[]
}

export interface MondayItem {
  id: string
  name: string
  status: string
  group: string
  url: string
}

export interface DailyScript {
  ayer: string[]
  hoy: string[]
  necesito: string[]
  source: 'claude' | 'rules' | 'duet'
}

export interface DayStats {
  sessions: number
  worktreeSessions: number
  activeMs: number
  prompts: number
  toolUses: number
  first: Date | null
  last: Date | null
  waitingReview: number
  mergedToday: number
  hiddenSessions: number
  hiddenRepos: string[]
}

export interface SourceStatus {
  fetchedAt: string
  error: string | null
}

export interface TimelineBar {
  topicId: string
  label: string
  title: string
  time: string
  leftPct: number
  widthPct: number
  track: number
}

export interface TimelineLane {
  repo: string
  isWork: boolean
  tracks: number
  bars: TimelineBar[]
}

export interface Timeline {
  startHour: number
  endHour: number
  dailyMinutes: number | null
  lanes: TimelineLane[]
}

export type PeriodKind = 'dia' | 'ventana'

export type RoutePeriod = PeriodKind | 'semana' | 'pendientes'

export interface DayStrip {
  day: DayKey
  timeline: Timeline
  timelineAll: Timeline
}

export interface DayFile {
  day: DayKey
  kind: PeriodKind
  range: TimeRange
  dailyAt: Date | null
  generatedAt: string
  workLabel: string
  stats: DayStats
  topics: Topic[]
  strips: DayStrip[]
  pullRequests: { open: PullRequest[]; mergedToday: PullRequest[] } & SourceStatus
  monday: { items: MondayItem[]; linkedItems: MondayItem[]; linkedError: string | null; boardUrl: string | null; inProgressLabel: string } & SourceStatus
  script: DailyScript
  topicSummaries: Record<string, string>
}

export interface MondaySnapshot {
  takenAt: Date
  items: MondayItem[]
  linkedItems: MondayItem[]
}

export type Landing = 'semana'

export interface WeekSnapshots {
  week: DayKey
  inicio: MondaySnapshot
  cierre: MondaySnapshot
}

export type RequestKind = 'bug' | 'cambio'

export type Certainty = 'seguro' | 'dudoso'

export type RequestPlace = { kind: 'canal'; channel: string } | { kind: 'hilo'; channel: string } | { kind: 'dm'; person: string }

export interface SlackRequest {
  permalink: string
  place: RequestPlace
  author: string
  at: Date
  quote: string | null
  title: string
  kind: RequestKind
  forMe: Certainty
}

export type LinkTarget =
  | { kind: 'tema'; day: DayKey; topicId: string; repo: string; branch: string | null; name: string; start: Date; end: Date }
  | { kind: 'commit'; sha: string; repo: string; branch: string | null; headline: string; at: Date }
  | {
      kind: 'pr'
      repo: string
      number: number
      title: string
      url: string
      state: PullRequestState
      isDraft: boolean
      createdAt: Date
      mergedAt: Date | null
      lastCommitAt: Date | null
    }
  | { kind: 'monday'; itemId: string; name: string; status: string; url: string }

export interface RequestLink {
  id: string
  certainty: Certainty
  question: string | null
  target: LinkTarget
}

export interface PendingRequest extends SlackRequest {
  firstSeen: Date
  doneAt: Date | null
  links: RequestLink[]
}

export interface SlackReadError {
  kind: 'sin-conector' | 'falla'
  message: string
}

export interface DuetSlack {
  range: TimeRange
  requests: SlackRequest[]
}

export interface DuetText {
  generatedAt: Date
  script: DailyScript
  topicSummaries: Record<string, string>
  slack: DuetSlack | null
}

export interface PendingRun {
  at: Date
  slackError: SlackReadError | null
  crossError: string | null
}

export interface PendingFile {
  readFrom: Date | null
  readUntil: Date | null
  lastRun: PendingRun | null
  requests: PendingRequest[]
}
