import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BranchSlice, DailySchedule, DayFile, DayKey, PendingFile, RepoRef, TimeRange } from '../../domain/types'
import type { DailyConfig, DuetConfig, SlackConfig } from '../../collectors/config'
import type { SessionFile } from '../../collectors/sessions'
import type { ScriptInput } from '../../domain/scriptInput'
import { dayKeyOf } from '../../domain/days'
import { DEFAULT_SCHEDULE } from '../../domain/schedule'
import type { CrossInput } from '../../domain/crossEvidence'
import { decodeDayFile } from '../../domain/dayFileCodec'
import { decodePendingFile } from '../../domain/pendingFileCodec'
import { at, mondayItem, pr, session } from '../../domain/__fixtures__/builders'
import type { DailyDeps } from '../periods'

export interface JobSetupOptions {
  sessionsByDay?: Record<DayKey, SessionFile[]>
  now?: string
  lastCovered?: DayKey | null
  schedule?: DailySchedule
  slack?: SlackConfig | null
  duet?: DuetConfig | null
  overrides?: Partial<DailyDeps>
}

export interface JobSetup {
  deps: DailyDeps
  home: string
  scriptInputs: ScriptInput[]
  crossInputs: CrossInput[]
  published: { title: string; content: unknown }[]
  opened: string[]
  readDay: (day: DayKey) => DayFile
  readWindow: (day: DayKey) => DayFile
  readState: () => { lastCovered: DayKey | null }
  readPending: () => PendingFile
}

const config: DailyConfig = {
  workOwners: ['acme'],
  workLabel: 'Acme',
  monday: { boards: [], inProgressLabel: 'En Desarrollo' },
  binaries: { bun: 'bun', gh: 'gh', git: 'git', claude: 'claude' },
  schedule: DEFAULT_SCHEDULE,
  weekClose: '18:00',
  slack: null,
  duet: null,
}

const REPOS: Record<string, RepoRef> = {
  '/w/web-app': { owner: 'acme', name: 'web-app', root: '/w/web-app', isWorktree: false },
  '/w/side-project': { owner: 'mio', name: 'side-project', root: '/w/side-project', isWorktree: false },
}

export const sliceOn = (day: DayKey, branch: string, from: string, to: string): BranchSlice => ({
  branch,
  start: at(from, day),
  end: at(to, day),
  prompts: 2,
  toolUses: 4,
  intervals: [{ start: at(from, day), end: at(to, day) }],
})

export const workSession = (id: string, day: DayKey, title: string): SessionFile => ({
  session: session(id, [sliceOn(day, 'feat/x', '16:02', '17:25')], { title, cwd: '/w/web-app' }),
  projectDir: '-w-web-app',
})

export const personalSession = (id: string, day: DayKey): SessionFile => ({
  session: session(id, [sliceOn(day, 'main', '10:00', '11:00')], { title: 'Gastos', cwd: '/w/side-project' }),
  projectDir: '-w-side-project',
})

export const jobSetup = ({
  sessionsByDay = { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')] },
  now = '2026-12-14T13:55:00Z',
  lastCovered = '2026-12-10',
  schedule = DEFAULT_SCHEDULE,
  slack = null,
  duet = null,
  overrides = {},
}: JobSetupOptions = {}): JobSetup => {
  const home = mkdtempSync(join(tmpdir(), 'daily-home-'))
  const distDir = mkdtempSync(join(tmpdir(), 'daily-dist-'))
  writeFileSync(join(distDir, 'index.html'), '<!doctype html>')
  if (lastCovered) writeFileSync(join(home, 'state.json'), JSON.stringify({ lastCovered }))
  const scriptInputs: ScriptInput[] = []
  const crossInputs: CrossInput[] = []
  const published: JobSetup['published'] = []
  const opened: string[] = []
  const deps: DailyDeps = {
    home,
    projectsDir: '/no/importa',
    distDir,
    repoDir: '/w/Daily',
    now: () => new Date(now),
    run: async () => ({ code: 0, stdout: '', stderr: '' }),
    config: { ...config, schedule, slack, duet },
    readSessionDays: async (_dir: string, range: TimeRange) => sessionsByDay[dayKeyOf(range.start)] ?? [],
    resolveRepo: async (cwd) => REPOS[cwd ?? ''] ?? { owner: 'local', name: 'x', root: null, isWorktree: false },
    commitsOn: async () => [],
    fetchPullRequests: async () => ({ open: [pr()], mergedToday: [] }),
    fetchMonday: async () => ({ items: [mondayItem()], boardUrl: 'https://x.monday.com/boards/1' }),
    fetchLinkedStories: async () => [],
    writeScript: async ({ input }) => {
      scriptInputs.push(input)
      return { script: { ayer: ['dicho por claude'], hoy: [], necesito: [], source: 'claude' }, topicSummaries: {} }
    },
    readSlackRequests: async () => [],
    crossRequests: async ({ input }) => {
      crossInputs.push(input)
      return { vinculos: [] }
    },
    publishToDrive: async ({ title, content }) => {
      published.push({ title, content: JSON.parse(content) })
    },
    readDuetText: async () => null,
    open: async (url) => {
      opened.push(url)
    },
    log: () => undefined,
    ...overrides,
  }
  const readDay = (day: DayKey) => decodeDayFile(readFileSync(join(home, 'data', `${day}.json`), 'utf8'))
  const readWindow = (day: DayKey) => decodeDayFile(readFileSync(join(home, 'data', 'ventanas', `${day}.json`), 'utf8'))
  const readState = () => JSON.parse(readFileSync(join(home, 'state.json'), 'utf8')) as { lastCovered: DayKey | null }
  const readPending = () => decodePendingFile(readFileSync(join(home, 'data', 'pendientes.json'), 'utf8'))
  return { deps, home, scriptInputs, crossInputs, published, opened, readDay, readWindow, readState, readPending }
}
