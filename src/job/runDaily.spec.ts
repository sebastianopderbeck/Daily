import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BranchSlice, DailySchedule, DayFile, DayKey, RepoRef, TimeRange, WeekSnapshots } from '../domain/types'
import type { DailyConfig } from '../collectors/config'
import type { SessionFile } from '../collectors/sessions'
import type { ScriptInput } from '../domain/scriptInput'
import { dayKeyOf, dayRange } from '../domain/days'
import { DEFAULT_SCHEDULE } from '../domain/schedule'
import { decodeDayFile } from '../domain/dayFileCodec'
import { at, mondayItem, pr, sampleWindowFile, session } from '../domain/__fixtures__/builders'
import { OTHER_PROJECTS_LANE } from '../domain/timeline'
import { runDaily, type DailyDeps } from './runDaily'
import { writeWindowFile } from './site'

const config: DailyConfig = {
  workOwners: ['acme'],
  workLabel: 'Acme',
  monday: { boards: [], inProgressLabel: 'En Desarrollo' },
  binaries: { bun: 'bun', gh: 'gh', git: 'git', claude: 'claude' },
  schedule: DEFAULT_SCHEDULE,
  weekClose: '18:00',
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
  schedule?: DailySchedule
  overrides?: Partial<DailyDeps>
}

const storedWindow = (day: DayKey, overrides: Partial<DayFile> = {}): DayFile =>
  sampleWindowFile({ day, range: { start: at('11:00', day), end: at('11:00', day) }, generatedAt: `${day}T13:55:00.000Z`, ...overrides })

const setup = ({
  sessionsByDay = { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')] },
  now = '2026-12-14T13:55:00Z',
  lastCovered = '2026-12-10',
  schedule = DEFAULT_SCHEDULE,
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
    repoDir: '/w/Daily',
    now: () => new Date(now),
    run: async () => ({ code: 0, stdout: '', stderr: '' }),
    config: { ...config, schedule },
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
    open: async (url) => {
      opened.push(url)
    },
    log: () => undefined,
    ...overrides,
  }
  const readDay = (day: DayKey) => decodeDayFile(readFileSync(join(home, 'data', `${day}.json`), 'utf8'))
  const readWindow = (day: DayKey) => decodeDayFile(readFileSync(join(home, 'data', 'ventanas', `${day}.json`), 'utf8'))
  const readState = () => JSON.parse(readFileSync(join(home, 'state.json'), 'utf8')) as { lastCovered: DayKey | null }
  return { deps, home, scriptInputs, opened, readDay, readWindow, readState }
}

describe('runDaily', () => {
  it('on Monday generates Friday through Sunday, advances the state and opens Friday', async () => {
    const { deps, home, readState } = setup()
    const result = await runDaily(deps, {})
    expect(result.generated).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
    expect(result.generated.every((day) => existsSync(join(home, 'data', `${day}.json`)))).toBe(true)
    expect(readState().lastCovered).toBe('2026-12-13')
    expect(result.opened).toMatch(/index\.html$/)
  })

  it('keeps going when GitHub fails, records the error and keeps the state', async () => {
    const { deps, readDay, readState } = setup({ overrides: { fetchPullRequests: async () => Promise.reject(new Error('gh: not logged in')) } })
    expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
    expect(readDay('2026-12-11').pullRequests.error).toBe('gh: not logged in')
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('keeps the state when Monday fails', async () => {
    const { deps, readDay, readState } = setup({ overrides: { fetchMonday: async () => Promise.reject(new Error('Monday: Not Authenticated')) } })
    expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
    expect(readDay('2026-12-11').monday.error).toBe('Monday: Not Authenticated')
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('saves the stories its pull requests name', async () => {
    const asked: string[][] = []
    const { deps, readDay } = setup({
      overrides: {
        fetchPullRequests: async () => ({ open: [pr({ mondayItemId: '77' })], mergedToday: [] }),
        fetchLinkedStories: async (ids) => {
          asked.push(ids)
          return [mondayItem({ id: '77' }), mondayItem({ id: '78' })]
        },
      },
    })
    await runDaily(deps, {})
    expect(asked).toEqual([['77']])
    expect(readDay('2026-12-11').monday.linkedItems.map((item) => item.id)).toEqual(['77'])
  })

  it('does not ask Monday for stories it already has', async () => {
    const fetchLinkedStories = vi.fn(async () => [])
    const { deps } = setup({
      overrides: { fetchPullRequests: async () => ({ open: [pr({ mondayItemId: '1' })], mergedToday: [] }), fetchLinkedStories },
    })
    await runDaily(deps, {})
    expect(fetchLinkedStories).not.toHaveBeenCalled()
  })

  it('keeps the state when the linked stories fail', async () => {
    const { deps, readDay, readState } = setup({
      overrides: {
        fetchPullRequests: async () => ({ open: [pr({ mondayItemId: '77' })], mergedToday: [] }),
        fetchLinkedStories: async () => Promise.reject(new Error('Monday: timeout')),
      },
    })
    await runDaily(deps, {})
    expect(readDay('2026-12-11').monday.linkedError).toBe('Monday: timeout')
    expect(readDay('2026-12-11').monday.error).toBeNull()
    expect(readState().lastCovered).toBe('2026-12-10')
  })

  it('does not ask claude for a day without work', async () => {
    const { deps, scriptInputs, readDay } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')], '2026-12-12': [personalSession('p1', '2026-12-12')] },
    })
    await runDaily(deps, {})
    expect(scriptInputs.filter((input) => !input.ventana).map((input) => input.day)).toEqual(['2026-12-11'])
    expect(readDay('2026-12-12').script.ayer).toEqual([])
    expect(readDay('2026-12-13').script.ayer).toEqual([])
  })

  it('adds the Saturday work to the Friday text', async () => {
    const { deps, scriptInputs } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')], '2026-12-12': [workSession('s2', '2026-12-12', 'Arreglo del sábado')] },
    })
    await runDaily(deps, {})
    const friday = scriptInputs.find((input) => input.day === '2026-12-11' && !input.ventana)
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
    expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
  })

  it('opens the page without a route after a holiday', async () => {
    const { deps } = setup({ now: '2026-12-15T13:55:00Z', lastCovered: '2026-12-10' })
    expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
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
    expect(friday.strips[0]?.timeline.lanes[0]?.repo).toBe('acme/web-app')
    expect(friday.workLabel).toBe('Acme')
    expect(friday.monday.inProgressLabel).toBe('En Desarrollo')
  })

  it('stores the period of the day and the daily it was made for', async () => {
    const { deps, readDay } = setup()
    await runDaily(deps, {})
    const friday = readDay('2026-12-11')
    expect(friday.kind).toBe('dia')
    expect(friday.range).toEqual(dayRange('2026-12-11'))
    expect(friday.dailyAt).toEqual(new Date('2026-12-14T14:00:00Z'))
    expect(friday.strips[0]?.timeline.dailyMinutes).toBe(660)
  })

  it('keeps personal repos out of the work timeline but not out of the full one', async () => {
    const { deps, readDay } = setup({
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales'), personalSession('p1', '2026-12-11')] },
    })
    await runDaily(deps, {})
    expect(readDay('2026-12-11').strips[0]?.timeline.lanes.map((lane) => lane.repo)).toEqual(['acme/web-app'])
    expect(readDay('2026-12-11').strips[0]?.timelineAll.lanes.map((lane) => lane.repo)).toEqual(['acme/web-app', OTHER_PROJECTS_LANE])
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
    expect([...new Set(branchesAskedToGit)]).toEqual(['feat/sin-pr'])
  })

  it('starts from the previous business day on the first run', async () => {
    const { deps } = setup({ lastCovered: null })
    mkdirSync(join(deps.home, 'data'), { recursive: true })
    expect((await runDaily(deps, {})).generated).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it("generates the window of today's daily with its own text", async () => {
    const { deps, scriptInputs, readWindow } = setup()
    await runDaily(deps, {})
    const monday = readWindow('2026-12-14')
    expect(monday.kind).toBe('ventana')
    expect(monday.range).toEqual({ start: new Date('2026-12-11T14:00:00Z'), end: new Date('2026-12-14T14:00:00Z') })
    expect(monday.dailyAt).toEqual(monday.range.end)
    expect(monday.topics.map((item) => item.name)).toEqual(['Modales'])
    expect(monday.strips.map((strip) => strip.day)).toEqual(['2026-12-11'])
    expect(scriptInputs.find((input) => input.day === '2026-12-14')?.ventana).toEqual({ desde: '2026-12-11 11:00', hasta: '2026-12-14 11:00' })
  })

  it('backfills the missing windows', async () => {
    const { deps } = setup()
    expect((await runDaily(deps, {})).windows).toEqual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'])
  })

  it('skips complete windows and redoes the ones with errors', async () => {
    const { deps, home } = setup()
    await Promise.all(['2026-12-08', '2026-12-09', '2026-12-10'].map((day) => writeWindowFile(home, storedWindow(day))))
    await writeWindowFile(home, storedWindow('2026-12-11', { monday: { ...sampleWindowFile().monday, error: 'x' } }))
    expect((await runDaily(deps, {})).windows).toEqual(['2026-12-11', '2026-12-14'])
  })

  it('follows a 9:30 daily', async () => {
    const { deps, readDay, readWindow } = setup({ schedule: { ...DEFAULT_SCHEDULE, lun: '09:30' }, now: '2026-12-14T12:25:00Z' })
    await runDaily(deps, {})
    expect(readWindow('2026-12-14').range.end).toEqual(new Date('2026-12-14T12:30:00Z'))
    expect(readDay('2026-12-11').dailyAt).toEqual(new Date('2026-12-14T12:30:00Z'))
  })

  it('does not open the browser one hour after the daily on a scheduled run', async () => {
    const { deps, opened } = setup({ schedule: { ...DEFAULT_SCHEDULE, lun: '09:30' }, now: '2026-12-14T13:31:00Z' })
    expect((await runDaily(deps, { scheduled: true })).opened).toBeNull()
    expect(opened).toEqual([])
  })

  it("targets the next daily on an afternoon run and keeps today's window", async () => {
    const { deps, home } = setup({ now: '2026-12-14T18:00:00Z' })
    await writeWindowFile(home, storedWindow('2026-12-14'))
    const { windows } = await runDaily(deps, {})
    expect(windows.at(-1)).toBe('2026-12-15')
    expect(windows).not.toContain('2026-12-14')
  })

  it('regenerates the window of a requested day', async () => {
    const { deps } = setup()
    expect((await runDaily(deps, { day: '2026-12-11', noOpen: true })).windows).toEqual(['2026-12-11'])
    expect((await runDaily(deps, { day: '2026-12-12', noOpen: true })).windows).toEqual([])
  })

  it('writes days, windows, schedule and repoDir to the site', async () => {
    const { deps, home } = setup()
    await runDaily(deps, {})
    const dataJs = readFileSync(join(home, 'site', 'data.js'), 'utf8')
    expect(dataJs).toContain('"windows":{"2026-12-')
    expect(dataJs).toContain('"repoDir":"/w/Daily"')
    expect(dataJs).toContain('"schedule":{"lun":"11:00"')
    expect(dataJs).toContain('"timeline":')
  })

  it('asks claude for at most three texts at a time', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
    const sessionsByDay = Object.fromEntries(days.map((day, index) => [day, [workSession(`s${index}`, day, `Tema ${day}`)]]))
    let inFlight = 0
    let peak = 0
    let calls = 0
    const writeScript: DailyDeps['writeScript'] = async () => {
      calls += 1
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 5))
      inFlight -= 1
      return { script: { ayer: ['dicho por claude'], hoy: [], necesito: [], source: 'claude' }, topicSummaries: {} }
    }
    const { deps } = setup({ sessionsByDay, overrides: { writeScript } })
    await runDaily(deps, {})
    expect(calls).toBeGreaterThan(3)
    expect(peak).toBeLessThanOrEqual(3)
  })

  describe('Monday snapshots', () => {
    it('writes the week file with the first and latest snapshot equal on Monday', async () => {
      const { deps, home } = setup()
      await runDaily(deps, {})
      const week = JSON.parse(readFileSync(join(home, 'data', 'semanas', '2026-12-14.json'), 'utf8')) as WeekSnapshots
      expect(week.week).toBe('2026-12-14')
      expect(week.inicio.takenAt).toBe('2026-12-14T13:55:00.000Z')
      expect(week.cierre.takenAt).toBe(week.inicio.takenAt)
      expect(week.inicio.items).toHaveLength(1)
    })

    it('a later run in the same week changes only the latest snapshot', async () => {
      const first = setup()
      await runDaily(first.deps, {})
      const second = setup({ now: '2026-12-16T13:55:00Z' })
      cpSync(join(first.home, 'data', 'semanas'), join(second.home, 'data', 'semanas'), { recursive: true })
      await runDaily(second.deps, {})
      const week = JSON.parse(readFileSync(join(second.home, 'data', 'semanas', '2026-12-14.json'), 'utf8')) as WeekSnapshots
      expect(week.inicio.takenAt).toBe('2026-12-14T13:55:00.000Z')
      expect(week.cierre.takenAt).toBe('2026-12-16T13:55:00.000Z')
    })

    it('writes no snapshot when Monday fails', async () => {
      const { deps, home } = setup({ overrides: { fetchMonday: async () => Promise.reject(new Error('Monday: Not Authenticated')) } })
      await runDaily(deps, {})
      expect(existsSync(join(home, 'data', 'semanas'))).toBe(false)
    })

    it('rewrites a corrupt week file of the current week and still writes the day files', async () => {
      const { deps, home, readDay } = setup()
      mkdirSync(join(home, 'data', 'semanas'), { recursive: true })
      writeFileSync(join(home, 'data', 'semanas', '2026-12-14.json'), '{rota')
      await runDaily(deps, {})
      const week = JSON.parse(readFileSync(join(home, 'data', 'semanas', '2026-12-14.json'), 'utf8')) as WeekSnapshots
      expect(week.inicio.takenAt).toBe(week.cierre.takenAt)
      expect(readDay('2026-12-11').day).toBe('2026-12-11')
      expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toContain('"weeks":{"2026-12-14":')
    })

    it('leaves a corrupt older week file out of data.js', async () => {
      const { deps, home } = setup()
      mkdirSync(join(home, 'data', 'semanas'), { recursive: true })
      writeFileSync(join(home, 'data', 'semanas', '2026-12-07.json'), 'no es json')
      await runDaily(deps, {})
      const dataJs = readFileSync(join(home, 'site', 'data.js'), 'utf8')
      expect(dataJs).not.toContain('"2026-12-07":{"week"')
      expect(dataJs).toContain('"weeks":{"2026-12-14":')
    })

    it('publishes the weeks in data.js without a landing', async () => {
      const { deps, home } = setup()
      await runDaily(deps, {})
      const dataJs = readFileSync(join(home, 'site', 'data.js'), 'utf8')
      expect(dataJs).toContain('"weeks":{"2026-12-14":')
      expect(dataJs).not.toContain('"landing"')
    })
  })
})
