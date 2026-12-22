import type {
  BranchSlice,
  Commit,
  DayFile,
  DayKey,
  LinkTarget,
  MondayItem,
  PendingFile,
  PendingRequest,
  PullRequest,
  RepoRef,
  SessionDay,
  SlackRequest,
  Timeline,
  Topic,
} from '../types'
import type { ResolvedSession } from '../topics'
import { dayRange } from '../days'
import { dayStrip } from '../timeline'

export const at = (hhmm: string, day: DayKey = '2026-12-10'): Date => new Date(`${day}T${hhmm}:00-03:00`)

export const hoursAgo = (hours: number, now: Date = at('10:55', '2026-12-14')): Date => new Date(now.getTime() - hours * 3_600_000)

export const repoRef = (fullName: string, overrides: Partial<RepoRef> = {}): RepoRef => {
  const [owner = '', name = ''] = fullName.split('/')
  return { owner, name, root: `/w/${name}`, isWorktree: false, ...overrides }
}

export const slice = (branch: string | null, from: string, to: string, overrides: Partial<BranchSlice> = {}): BranchSlice => ({
  branch,
  start: at(from),
  end: at(to),
  prompts: 1,
  toolUses: 2,
  intervals: [{ start: at(from), end: at(to) }],
  ...overrides,
})

export const session = (sessionId: string, slices: BranchSlice[], overrides: Partial<SessionDay> = {}): SessionDay => ({
  sessionId,
  title: `Sesión ${sessionId}`,
  cwd: '/w/web-app',
  start: slices[0]?.start ?? at('09:00'),
  end: slices.at(-1)?.end ?? at('09:00'),
  prompts: slices.flatMap((item) =>
    Array.from({ length: item.prompts }, (_, index) => ({ at: item.start, text: `prompt ${index} en ${item.branch}`, branch: item.branch })),
  ),
  toolUses: slices.reduce((total, item) => total + item.toolUses, 0),
  slices,
  ...overrides,
})

export const resolved = (repo: string, sessionDay: SessionDay, overrides: Partial<RepoRef> = {}): ResolvedSession => ({
  session: sessionDay,
  repo: repoRef(repo, overrides),
})

export const topic = ({ start, end, ...overrides }: Partial<Omit<Topic, 'start' | 'end'>> & { start: string; end: string }): Topic => ({
  id: overrides.id ?? 'acme-web-app--feat-x',
  repo: 'acme/web-app',
  branch: 'feat/x',
  name: 'Tema',
  isWork: true,
  start: at(start),
  end: at(end),
  activeMs: at(end).getTime() - at(start).getTime(),
  prompts: 3,
  toolUses: 10,
  sessionIds: ['s1'],
  promptSamples: [],
  commits: [],
  intervals: [{ start: at(start), end: at(end) }],
  ...overrides,
})

export const pr = (overrides: Partial<PullRequest> = {}): PullRequest => ({
  repo: 'acme/web-app',
  number: 2214,
  title: 'Modales que faltaban con la design-kit',
  url: 'https://github.com/acme/web-app/pull/2214',
  branch: 'feat/x',
  isDraft: false,
  state: 'OPEN',
  reviewDecision: 'REVIEW_REQUIRED',
  createdAt: at('17:22'),
  mergedAt: null,
  changedFiles: 12,
  additions: 100,
  deletions: 20,
  mondayItemId: null,
  commits: [],
  ...overrides,
})

export const mondayItem = (overrides: Partial<MondayItem> = {}): MondayItem => ({
  id: '1',
  name: 'Configuración de Tiendas con la design-kit',
  status: 'En Desarrollo',
  group: 'Sprint actual',
  url: 'https://x.monday.com/boards/1/pulses/1',
  ...overrides,
})

export const commitsAt = (times: string[]): Commit[] => times.map((time, index) => ({ sha: `sha${index}`, at: at(time), headline: `commit ${time}` }))

const emptyTimeline: Timeline = { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [] }

export const sampleDayFile = (overrides: Partial<DayFile> = {}): DayFile => {
  const day = overrides.day ?? '2026-12-10'
  return {
    day,
    kind: 'dia',
    range: dayRange(day),
    dailyAt: at('11:00', '2026-12-11'),
    generatedAt: '2026-12-11T13:55:00.000Z',
    workLabel: 'Acme',
    stats: {
      sessions: 2,
      worktreeSessions: 1,
      activeMs: 3_600_000,
      prompts: 6,
      toolUses: 20,
      first: at('11:00'),
      last: at('17:25'),
      waitingReview: 1,
      mergedToday: 0,
      hiddenSessions: 1,
      hiddenRepos: ['mio/side-project'],
    },
    topics: [topic({ start: '16:02', end: '17:25', commits: commitsAt(['16:51']) })],
    strips: [{ day, timeline: emptyTimeline, timelineAll: emptyTimeline }],
    pullRequests: { open: [pr()], mergedToday: [], fetchedAt: '2026-12-11T13:55:00.000Z', error: null },
    monday: {
      items: [mondayItem()],
      linkedItems: [],
      linkedError: null,
      boardUrl: 'https://x.monday.com/boards/1',
      inProgressLabel: 'En Desarrollo',
      fetchedAt: '2026-12-11T13:55:00.000Z',
      error: null,
    },
    script: { ayer: ['a'], hoy: ['b'], necesito: [], source: 'rules' },
    topicSummaries: {},
    ...overrides,
  }
}

const fridayTopic = (): Topic => ({
  ...topic({ start: '16:02', end: '17:25', name: 'Modales' }),
  start: at('16:02', '2026-12-11'),
  end: at('17:25', '2026-12-11'),
  intervals: [{ start: at('16:02', '2026-12-11'), end: at('17:25', '2026-12-11') }],
})

export const sampleWindowFile = (overrides: Partial<DayFile> = {}): DayFile => {
  const range = { start: at('11:00', '2026-12-11'), end: at('11:00', '2026-12-14') }
  const topics = [fridayTopic()]
  return sampleDayFile({
    day: '2026-12-14',
    kind: 'ventana',
    range,
    dailyAt: range.end,
    generatedAt: '2026-12-14T13:55:00.000Z',
    topics,
    strips: [dayStrip(topics, '2026-12-11', { start: range.start, end: dayRange('2026-12-11').end }, 660)],
    ...overrides,
  })
}

export const topicOn = (day: DayKey, from: string, to: string, overrides: Partial<Topic> = {}): Topic => ({
  ...topic({ start: from, end: to }),
  start: at(from, day),
  end: at(to, day),
  intervals: [{ start: at(from, day), end: at(to, day) }],
  ...overrides,
})

export const slackRequest = (overrides: Partial<SlackRequest> = {}): SlackRequest => ({
  permalink: 'https://acme.slack.com/archives/C1/p1',
  place: { kind: 'canal', channel: 'dev' },
  author: 'Ana',
  at: at('10:00'),
  quote: 'Falta el filtro por fecha',
  title: 'Agregar filtro por fecha',
  kind: 'cambio',
  forMe: 'seguro',
  ...overrides,
})

export const pendingRequest = (overrides: Partial<PendingRequest> = {}): PendingRequest => ({
  ...slackRequest(),
  firstSeen: at('11:00'),
  doneAt: null,
  links: [],
  ...overrides,
})

export const prTarget = (overrides: Partial<Extract<LinkTarget, { kind: 'pr' }>> = {}): Extract<LinkTarget, { kind: 'pr' }> => ({
  kind: 'pr',
  repo: 'acme/web-app',
  number: 421,
  title: 'Filtro por fecha',
  url: 'https://github.com/acme/web-app/pull/421',
  state: 'OPEN',
  isDraft: false,
  createdAt: at('12:00'),
  mergedAt: null,
  lastCommitAt: null,
  ...overrides,
})

export const pendingFile = (overrides: Partial<PendingFile> = {}): PendingFile => ({
  readFrom: at('11:00', '2026-12-18'),
  readUntil: at('10:55', '2026-12-21'),
  lastRun: { at: at('10:55', '2026-12-21'), slackError: null, crossError: null },
  requests: [],
  ...overrides,
})
