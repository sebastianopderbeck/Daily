import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BranchSlice, DayKey, RepoRef, TimeRange } from '../domain/types'
import type { DailyConfig } from '../collectors/config'
import type { SessionFile } from '../collectors/sessions'
import type { ScriptInput } from '../domain/scriptInput'
import { dayKeyOf } from '../domain/days'
import { DEFAULT_SCHEDULE } from '../domain/schedule'
import { decodeDayFile } from '../domain/dayFileCodec'
import { at, mondayItem, pr, session } from '../domain/__fixtures__/builders'
import { OTHER_PROJECTS_LANE } from '../domain/timeline'
import { runDaily, type DailyDeps } from './runDaily'

const config: DailyConfig = {
  workOwners: ['acme'],
  workLabel: 'Acme',
  monday: { boards: [], inProgressLabel: 'En Desarrollo' },
  binaries: { bun: 'bun', gh: 'gh', git: 'git', claude: 'claude' },
  schedule: DEFAULT_SCHEDULE,
}

const sliceOn = (day: DayKey, branch: string, from: string, to: string): BranchSlice => ({
  branch,
  start: at(from, day),
  end: at(to, day),
  prompts: 2,
  toolUses: 4,
  intervals: [{ start: at(from, day), end: at(to, day) }],
})

const workSession = (id: string, day: DayKey, title: string): SessionFile => ({
  session: session(id, [sliceOn(day, 'feat/x', '16:02', '17:25')], { title, cwd: '/w/web-app' }),
  projectDir: '-w-web-app',
})

const personalSession = (id: string, day: DayKey): SessionFile => ({
  session: session(id, [sliceOn(day, 'main', '10:00', '11:00')], { title: 'Gastos', cwd: '/w/side-project' }),
  projectDir: '-w-side-project',
})

const REPOS: Record<string, RepoRef> = {
  '/w/web-app': { owner: 'acme', name: 'web-app', root: '/w/web-app', isWorktree: false },
  '/w/side-project': { owner: 'mio', name: 'side-project', root: '/w/side-project', isWorktree: false },
}

interface Setup {
  sessionsByDay?: Record<DayKey, SessionFile[]>
  now?: string
  lastCovered?: DayKey | null
  overrides?: Partial<DailyDeps>
}

const setup = ({
  sessionsByDay = { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')] },
  now = '2026-12-14T13:55:00Z',
  lastCovered = '2026-12-10',
  overrides = {},
}: Setup = {}) => {
  const home = mkdtempSync(join(tmpdir(), 'daily-home-'))
  const distDir = mkdtempSync(join(tmpdir(), 'daily-dist-'))
  writeFileSync(join(distDir, 'index.html'), '<!doctype html>')
  if (lastCovered) writeFileSync(join(home, 'state.json'), JSON.stringify({ lastCovered }))
  const scriptInputs: ScriptInput[] = []
  const opened: string[] = []
  const deps: DailyDeps = {
    home,
    projectsDir: '/no/importa',
    distDir,
    now: () => new Date(now),
    run: async () => ({ code: 0, stdout: '', stderr: '' }),
    config,
    readSessionDays: async (_dir: string, range: TimeRange) => sessionsByDay[dayKeyOf(range.start)] ?? [],
    resolveRepo: async (cwd) => REPOS[cwd ?? ''] ?? { owner: 'local', name: 'x', root: null, isWorktree: false },
    commitsOn: async () => [],
    fetchPullRequests: async () => ({ open: [pr()], mergedToday: [] }),
    fetchMonday: async () => ({ items: [mondayItem()], boardUrl: 'https://x.monday.com/boards/1' }),
    writeScript: async ({ input }) => {
      scriptInputs.push(input)
      return { script: { ayer: ['dicho por claude'], hoy: [], necesito: [], source: 'claude' }, topicSummaries: {} }
    },
    open: async (url) => {
      opened.push(url)
    },
    log: () => undefined,
    ...overrides,
  }
  const readDay = (day: DayKey) => decodeDayFile(readFileSync(join(home, 'data', `${day}.json`), 'utf8'))
  const readState = () => JSON.parse(readFileSync(join(home, 'state.json'), 'utf8')) as { lastCovered: DayKey | null }
  return { deps, home, scriptInputs, opened, readDay, readState }
}

describe('runDaily', () => {
  it('on Monday generates Friday through Sunday, advances the state and opens Friday', async () => {
    const { deps, home, readState } = setup()
    const result = await runDaily(deps, {})
    expect(result.generated).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
    expect(result.generated.every((day) => existsSync(join(home, 'data', `${day}.json`)))).toBe(true)
    expect(readState().lastCovered).toBe('2026-12-13')
    expect(result.opened).toMatch(/#\/2026-12-11$/)
  })

  it('keeps going when GitHub fails, records the error and keeps the state', async () => {
    const { deps, readDay, readState } = setup({ overrides: { fetchPullRequests: async () => Promise.reject(new Error('gh: not logged in')) } })
    expect((await runDaily(deps, {})).opened).toMatch(/#\/2026-12-11$/)
    expect(readDay('2026-12-11').pullRequests.error).toBe('gh: not logged in')
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('keeps the state when Monday fails', async () => {
    const { deps, readDay, readState } = setup({ overrides: { fetchMonday: async () => Promise.reject(new Error('Monday: Not Authenticated')) } })
    expect((await runDaily(deps, {})).opened).toMatch(/#\/2026-12-11$/)
    expect(readDay('2026-12-11').monday.error).toBe('Monday: Not Authenticated')
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('does not ask claude for a day without work', async () => {
    const { deps, scriptInputs, readDay } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')], '2026-12-12': [personalSession('p1', '2026-12-12')] },
    })
    await runDaily(deps, {})
    expect(scriptInputs.map((input) => input.day)).toEqual(['2026-12-11'])
    expect(readDay('2026-12-12').script.ayer).toEqual([])
    expect(readDay('2026-12-13').script.ayer).toEqual([])
  })

  it('adds the Saturday work to the Friday text', async () => {
    const { deps, scriptInputs } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')], '2026-12-12': [workSession('s2', '2026-12-12', 'Arreglo del sábado')] },
    })
    await runDaily(deps, {})
    const friday = scriptInputs.find((input) => input.day === '2026-12-11')
    expect(friday?.topics.map((item) => item.name)).toEqual(['Modales', 'Arreglo del sábado'])
  })

  it('falls back to the rules when claude fails', async () => {
    const { deps, readDay } = setup({ overrides: { writeScript: async () => Promise.reject(new Error('claude no está')) } })
    await runDaily(deps, {})
    expect(readDay('2026-12-11').script.source).toBe('rules')
    expect(readDay('2026-12-11').script.ayer).toEqual(['Modales (#2214)'])
  })

  it('does not open the browser after noon on a scheduled run', async () => {
    const { deps, opened } = setup({ now: '2026-12-14T15:30:00Z' })
    expect((await runDaily(deps, { scheduled: true })).opened).toBeNull()
    expect(opened).toEqual([])
  })

  it('opens the browser after noon on a manual run', async () => {
    const { deps } = setup({ now: '2026-12-14T15:30:00Z' })
    expect((await runDaily(deps, {})).opened).toMatch(/#\/2026-12-11$/)
  })

  it('opens the last day with work after a holiday', async () => {
    const { deps } = setup({ now: '2026-12-15T13:55:00Z', lastCovered: '2026-12-10' })
    expect((await runDaily(deps, {})).opened).toMatch(/#\/2026-12-11$/)
  })

  it('does not record coverage when regenerating one day on a first run', async () => {
    const { deps, home } = setup({ lastCovered: null, sessionsByDay: { '2026-12-01': [workSession('s1', '2026-12-01', 'Viejo')] } })
    await runDaily(deps, { day: '2026-12-01', noOpen: true })
    expect(existsSync(join(home, 'state.json'))).toBe(false)
  })

  it('does not open the browser with noOpen', async () => {
    const { deps } = setup()
    expect((await runDaily(deps, { noOpen: true })).opened).toBeNull()
  })

  it('writes the site with every generated day', async () => {
    const { deps, home } = setup()
    await runDaily(deps, {})
    const dataJs = readFileSync(join(home, 'site', 'data.js'), 'utf8')
    expect(dataJs.startsWith('window.__DAILY__ = ')).toBe(true)
    expect(['2026-12-11', '2026-12-12', '2026-12-13'].every((day) => dataJs.includes(`"${day}":`))).toBe(true)
    expect(existsSync(join(home, 'site', 'index.html'))).toBe(true)
  })

  it('regenerates only the requested day and never moves the state back', async () => {
    const { deps, readState } = setup({ sessionsByDay: { '2026-12-01': [workSession('s1', '2026-12-01', 'Viejo')] } })
    expect((await runDaily(deps, { day: '2026-12-01', noOpen: true })).generated).toEqual(['2026-12-01'])
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('stores the day stats, topics with their pull requests and the timeline', async () => {
    const { deps, readDay } = setup()
    await runDaily(deps, {})
    const friday = readDay('2026-12-11')
    expect(friday.stats.sessions).toBe(1)
    expect(friday.stats.waitingReview).toBe(1)
    expect(friday.topics[0]?.name).toBe('Modales')
    expect(friday.timeline.lanes[0]?.repo).toBe('acme/web-app')
    expect(friday.workLabel).toBe('Acme')
    expect(friday.monday.inProgressLabel).toBe('En Desarrollo')
  })

  it('keeps personal repos out of the work timeline but not out of the full one', async () => {
    const { deps, readDay } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales'), personalSession('p1', '2026-12-11')] },
    })
    await runDaily(deps, {})
    expect(readDay('2026-12-11').timeline.lanes.map((lane) => lane.repo)).toEqual(['acme/web-app'])
    expect(readDay('2026-12-11').timelineAll.lanes.map((lane) => lane.repo)).toEqual(['acme/web-app', OTHER_PROJECTS_LANE])
  })

  it('takes the commits from the pull request and asks git only for branches without one', async () => {
    const branchesAskedToGit: string[] = []
    const prCommit = { sha: 'p1', at: at('16:51', '2026-12-11'), headline: 'feat: desde el PR' }
    const { deps, readDay } = setup({
      sessionsByDay: {
        '2026-12-11': [
          workSession('s1', '2026-12-11', 'Modales'),
          {
            session: session('s2', [sliceOn('2026-12-11', 'feat/sin-pr', '09:00', '09:40')], { title: 'Sin PR', cwd: '/w/web-app' }),
            projectDir: '-w-web-app',
          },
        ],
      },
      overrides: {
        fetchPullRequests: async () => ({ open: [pr({ commits: [prCommit] })], mergedToday: [] }),
        commitsOn: async (_repo, branch) => {
          branchesAskedToGit.push(branch)
          return [{ sha: 'g1', at: at('09:30', '2026-12-11'), headline: 'feat: desde git' }]
        },
      },
    })
    await runDaily(deps, {})
    const topics = readDay('2026-12-11').topics
    expect(topics.find((item) => item.name === 'Modales')?.commits.map((commit) => commit.headline)).toEqual(['feat: desde el PR'])
    expect(topics.find((item) => item.name === 'Sin PR')?.commits.map((commit) => commit.headline)).toEqual(['feat: desde git'])
    expect(branchesAskedToGit).toEqual(['feat/sin-pr'])
  })

  it('starts from the previous business day on the first run', async () => {
    const { deps } = setup({ lastCovered: null })
    mkdirSync(join(deps.home, 'data'), { recursive: true })
    expect((await runDaily(deps, {})).generated).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
  })
})
