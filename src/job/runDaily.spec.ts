import { cpSync, mkdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { DayFile, DayKey, DuetText, SlackRequest, WeekSnapshots } from '../domain/types'
import { dayRange } from '../domain/days'
import { DEFAULT_SCHEDULE } from '../domain/schedule'
import { at, mondayItem, pendingRequest, pr, prTarget, sampleDayFile, sampleWindowFile, session, slackRequest, topicOn } from '../domain/__fixtures__/builders'
import { OTHER_PROJECTS_LANE } from '../domain/timeline'
import { runDaily, type DailyDeps } from './runDaily'
import { SlackNotConnectedError, readSlackRequests } from '../collectors/slackRequests'
import { encodePendingFile } from '../domain/pendingFileCodec'
import { linkIdOf } from '../domain/requestLinks'
import { PENDING_BUDGET_MS, SLACK_TIMEOUT_MS } from '../domain/thresholds'
import { pendingPath, writeDayFile, writeWindowFile } from './site'
import { jobSetup as setup, personalSession, sliceOn, workSession } from './__fixtures__/jobSetup'

const storedWindow = (day: DayKey, overrides: Partial<DayFile> = {}): DayFile =>
  sampleWindowFile({ day, range: { start: at('11:00', day), end: at('11:00', day) }, generatedAt: `${day}T13:55:00.000Z`, ...overrides })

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

  describe('pendientes', () => {
    const slack = { channels: ['soporte-web'] }
    const NOW = '2026-12-14T13:55:00Z'

    it('stores the requests read from Slack with the range asked and a clean last run', async () => {
      const ranges: unknown[] = []
      const { deps, readPending } = setup({
        slack,
        overrides: {
          readSlackRequests: async ({ range }) => {
            ranges.push(range)
            return [slackRequest({ at: at('12:00', '2026-12-11') })]
          },
        },
      })
      await runDaily(deps, {})
      const file = readPending()
      expect(file.requests.map((request) => request.permalink)).toEqual([slackRequest().permalink])
      expect([file.readFrom, file.readUntil]).toEqual([(ranges[0] as { start: Date }).start, new Date(NOW)])
      expect(file.lastRun).toEqual({ at: new Date(NOW), slackError: null, crossError: null })
    })

    it('drops the incoming requests from before the read range', async () => {
      const old = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p7', at: at('10:00', '2026-12-12') })
      const fresh = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p8', at: at('10:00', '2026-12-13') })
      const { deps, home, readPending } = setup({ slack, overrides: { readSlackRequests: async () => [old, fresh] } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil: at('09:00', '2026-12-13'), lastRun: null, requests: [] }))
      await runDaily(deps, {})
      expect(readPending().requests.map((request) => request.permalink)).toEqual([fresh.permalink])
    })

    it('still produces the page when updating the pendientes throws', async () => {
      const lines: string[] = []
      const broken = { permalink: 'https://acme.slack.com/archives/C1/p1' } as unknown as SlackRequest
      const { deps, home } = setup({ slack, overrides: { readSlackRequests: async () => [broken], log: (line) => lines.push(line) } })
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(existsSync(join(home, 'data', '2026-12-11.json'))).toBe(true)
      expect(existsSync(join(home, 'site', 'data.js'))).toBe(true)
      expect(lines.some((line) => line.startsWith('[daily] slack: no pude actualizar pendientes ('))).toBe(true)
    })

    it('publishes the pendientes in data.js', async () => {
      const { deps, home } = setup({ slack })
      await runDaily(deps, {})
      expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toContain('"pendientes"')
    })

    it('reads Slack before asking GitHub', async () => {
      const calls: string[] = []
      const { deps } = setup({
        slack,
        overrides: {
          readSlackRequests: async () => {
            calls.push('slack')
            return []
          },
          fetchPullRequests: async () => {
            calls.push('github')
            return { open: [], mergedToday: [] }
          },
        },
      })
      await runDaily(deps, {})
      expect(calls[0]).toBe('slack')
      expect(calls).toContain('github')
    })

    it('opens the page when Slack is not connected, keeping the previous requests and readUntil', async () => {
      const { deps, home, readPending } = setup({
        slack,
        overrides: { readSlackRequests: async () => Promise.reject(new SlackNotConnectedError()) },
      })
      const readUntil = at('09:00', '2026-12-12')
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: at('09:00', '2026-12-11'), readUntil, lastRun: null, requests: [pendingRequest()] }))
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      const file = readPending()
      expect(file.lastRun?.slackError?.kind).toBe('sin-conector')
      expect(file.readUntil).toEqual(readUntil)
      expect(file.requests).toHaveLength(1)
    })

    it('records a failure when the Slack read fails for another reason', async () => {
      const { deps, readPending } = setup({
        slack,
        overrides: { readSlackRequests: async () => Promise.reject(new Error('tiempo agotado')) },
      })
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(readPending().lastRun?.slackError).toEqual({ kind: 'falla', message: 'tiempo agotado' })
      expect(readPending().readUntil).toBeNull()
    })

    it('records a failure and keeps readUntil when Slack failed in part of the read', async () => {
      const stdout = JSON.stringify({ is_error: false, structured_output: { conector: 'error', pedidos: [] } })
      const readUntil = at('09:00', '2026-12-12')
      const { deps, home, readPending } = setup({ slack, overrides: { readSlackRequests, run: async () => ({ code: 0, stdout, stderr: '' }) } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil, lastRun: null, requests: [] }))
      await runDaily(deps, {})
      expect(readPending().lastRun?.slackError).toEqual({ kind: 'falla', message: 'Slack falló en parte de la lectura' })
      expect(readPending().readUntil).toEqual(readUntil)
    })

    it('records a Slack timeout in minutes and without the binary path', async () => {
      const run = async () => ({ code: 124, stdout: '', stderr: `/opt/bin/claude no terminó en ${SLACK_TIMEOUT_MS} ms` })
      const { deps, readPending } = setup({ slack, overrides: { readSlackRequests, run } })
      await runDaily({ ...deps, config: { ...deps.config, binaries: { ...deps.config.binaries, claude: '/opt/bin/claude' } } }, {})
      expect(readPending().lastRun?.slackError).toEqual({ kind: 'falla', message: 'Slack tardó más de 3 minutos' })
    })

    it('crosses only the requests that are not done and keeps the proposals as links', async () => {
      const done = pendingRequest({
        permalink: 'https://acme.slack.com/archives/C1/p9',
        doneAt: at('10:00', '2026-12-13'),
        links: [{ id: 'x', certainty: 'seguro', question: null, target: prTarget({ state: 'MERGED', mergedAt: at('12:00', '2026-12-13') }) }],
      })
      const crossRequests = vi.fn(async (_args: unknown) => ({
        vinculos: [{ permalink: slackRequest().permalink, id: 'pr:acme/web-app#2214', certeza: 'seguro' as const, pregunta: null }],
      }))
      const { deps, home, readPending } = setup({
        slack,
        overrides: { readSlackRequests: async () => [slackRequest({ at: at('10:00', '2026-12-13') })], crossRequests },
      })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil: null, lastRun: null, requests: [done] }))
      await runDaily(deps, {})
      const [{ input }] = crossRequests.mock.calls[0] as unknown as [{ input: { pedidos: { permalink: string }[] } }]
      expect(input.pedidos.map((pedido) => pedido.permalink)).toEqual([slackRequest().permalink])
      const stored = readPending().requests.find((request) => request.permalink === slackRequest().permalink)
      expect(stored?.links.map((link) => link.id)).toEqual(['pr:acme/web-app#2214'])
    })

    it('keeps the previous links and records crossError when the cross-check fails', async () => {
      const link = { id: linkIdOf(prTarget()), certainty: 'dudoso' as const, question: null, target: prTarget() }
      const { deps, home, readPending } = setup({
        slack,
        overrides: { crossRequests: async () => Promise.reject(new Error('claude falló')) },
      })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(
        pendingPath(home),
        encodePendingFile({ readFrom: null, readUntil: null, lastRun: null, requests: [pendingRequest({ at: at('10:00', '2026-12-13'), links: [link] })] }),
      )
      await runDaily(deps, {})
      const file = readPending()
      expect(file.lastRun?.crossError).toBe('claude falló')
      expect(file.requests[0]?.links.map((item) => item.id)).toEqual([link.id])
    })

    it('gives the cross-check only what is left of the pending budget', async () => {
      const crossRequests = vi.fn(async (_args: { timeoutMs: number }) => ({ vinculos: [] }))
      const start = new Date(NOW)
      const now = vi.fn(() => new Date(start.getTime() + 3 * 60_000)).mockReturnValueOnce(start)
      const { deps, home } = setup({ slack, overrides: { now, crossRequests } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(
        pendingPath(home),
        encodePendingFile({ readFrom: null, readUntil: null, lastRun: null, requests: [pendingRequest({ at: at('10:00', '2026-12-13') })] }),
      )
      await runDaily(deps, {})
      expect(crossRequests.mock.calls[0]?.[0].timeoutMs).toBe(60_000)
    })

    it('skips the cross-check when the pending budget is used up and keeps the links', async () => {
      const link = { id: linkIdOf(prTarget()), certainty: 'dudoso' as const, question: null, target: prTarget() }
      const crossRequests = vi.fn(async () => ({ vinculos: [] }))
      const start = new Date(NOW)
      const now = vi.fn(() => new Date(start.getTime() + PENDING_BUDGET_MS - 10_000)).mockReturnValueOnce(start)
      const { deps, home, readPending } = setup({ slack, overrides: { now, crossRequests } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(
        pendingPath(home),
        encodePendingFile({ readFrom: null, readUntil: null, lastRun: null, requests: [pendingRequest({ at: at('10:00', '2026-12-13'), links: [link] })] }),
      )
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(crossRequests).not.toHaveBeenCalled()
      expect(readPending().lastRun?.crossError).toBe('no quedó tiempo para cruzar')
      expect(readPending().requests[0]?.links.map((item) => item.id)).toEqual([link.id])
    })

    it('adds stored days to the evidence when a new request predates the covered days', async () => {
      const { deps, home, crossInputs } = setup({
        slack,
        overrides: { readSlackRequests: async () => [slackRequest({ at: at('10:00', '2026-12-09') })] },
      })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil: at('09:00', '2026-12-09'), lastRun: null, requests: [] }))
      await writeDayFile(home, sampleDayFile({ day: '2026-12-09', topics: [topicOn('2026-12-09', '10:00', '11:00')] }))
      await runDaily(deps, {})
      const ids = crossInputs.flatMap((input) => input.evidencia.map((item) => item.id))
      expect(ids).toContain('tema:2026-12-09:acme-web-app--feat-x')
    })

    it('does not read Slack nor cross with --day, but still publishes an existing file', async () => {
      const readSlackRequests = vi.fn(async () => [])
      const crossRequests = vi.fn(async () => ({ vinculos: [] }))
      const { deps, home } = setup({ slack, overrides: { readSlackRequests, crossRequests } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil: null, lastRun: null, requests: [pendingRequest()] }))
      await runDaily(deps, { day: '2026-12-11' })
      expect(readSlackRequests).not.toHaveBeenCalled()
      expect(crossRequests).not.toHaveBeenCalled()
      expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toContain('"pendientes"')
    })

    it('does nothing about Slack without the slack config', async () => {
      const readSlackRequests = vi.fn(async () => [])
      const { deps, home } = setup({ overrides: { readSlackRequests } })
      await runDaily(deps, {})
      expect(readSlackRequests).not.toHaveBeenCalled()
      expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).not.toContain('"pendientes"')
    })

    it('survives a broken pendientes.json and rewrites it with the new requests', async () => {
      const { deps, home, readPending } = setup({ slack, overrides: { readSlackRequests: async () => [slackRequest({ at: at('12:00', '2026-12-11') })] } })
      mkdirSync(join(home, 'data'), { recursive: true })
      writeFileSync(pendingPath(home), '{"requests": 3}')
      await runDaily(deps, {})
      expect(readPending().requests.map((request) => request.permalink)).toEqual([slackRequest().permalink])
    })

    it('still opens the page, without reading Slack nor overwriting, when pendientes.json cannot be read', async () => {
      const readSlackRequests = vi.fn(async () => [slackRequest()])
      const lines: string[] = []
      const { deps, home } = setup({ slack, overrides: { readSlackRequests, log: (line) => lines.push(line) } })
      mkdirSync(pendingPath(home), { recursive: true })
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(readSlackRequests).not.toHaveBeenCalled()
      expect(statSync(pendingPath(home)).isDirectory()).toBe(true)
      expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).not.toContain('"pendientes"')
      expect(lines.some((line) => line.includes('no pude leer pendientes.json'))).toBe(true)
    })
  })

  describe('duet', () => {
    const slack = { channels: ['soporte-web'] }
    const duet = { folderId: 'carpeta' }
    const duetText = (overrides: Partial<DuetText> = {}): DuetText => ({
      generatedAt: at('10:47', '2026-12-14'),
      script: { ayer: ['dicho por Duet'], hoy: [], necesito: [], source: 'duet' },
      topicSummaries: { 'acme-web-app--feat-x': 'Modales migrados', otro: 'No es de esta ventana' },
      slack: { range: { start: at('11:00', '2026-12-11'), end: at('10:46', '2026-12-14') }, requests: [slackRequest({ at: at('12:00', '2026-12-11') })] },
      ...overrides,
    })
    const windowSession = { sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')] } }

    it("uses the text and the requests of Duet for today's window, without its own Slack read", async () => {
      const readSlackRequests = vi.fn(async () => [])
      const { deps, scriptInputs, readWindow, readDay, readPending } = setup({
        ...windowSession,
        slack,
        duet,
        overrides: { readSlackRequests, readDuetText: async () => duetText() },
      })
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(readWindow('2026-12-14').script).toEqual(duetText().script)
      expect(readWindow('2026-12-14').topicSummaries).toEqual({ 'acme-web-app--feat-x': 'Modales migrados' })
      expect(scriptInputs.some((input) => input.day === '2026-12-14')).toBe(false)
      expect(readDay('2026-12-11').script.source).toBe('claude')
      expect(readSlackRequests).not.toHaveBeenCalled()
      expect(readPending().requests).toHaveLength(1)
      expect(readPending().readUntil).toEqual(at('10:46', '2026-12-14'))
    })

    it.each([
      ['there is no text', async () => null],
      ['the text is old', async () => duetText({ generatedAt: at('08:00', '2026-12-14') })],
      ['Drive fails', async () => Promise.reject(new Error('Google Drive falló'))],
    ])('works as always when %s', async (_name, readDuetText) => {
      const readSlackRequests = vi.fn(async () => [])
      const { deps, readWindow } = setup({ ...windowSession, slack, duet, overrides: { readSlackRequests, readDuetText } })
      expect((await runDaily(deps, {})).opened).toMatch(/index\.html$/)
      expect(readWindow('2026-12-14').script.source).toBe('claude')
      expect(readSlackRequests).toHaveBeenCalledTimes(1)
    })

    it('reads Slack itself when Duet did not cover the whole range', async () => {
      const readSlackRequests = vi.fn(async () => [])
      const late = duetText({ slack: { range: { start: at('09:00', '2026-12-14'), end: at('10:46', '2026-12-14') }, requests: [] } })
      const { deps, readWindow } = setup({ ...windowSession, slack, duet, overrides: { readSlackRequests, readDuetText: async () => late } })
      await runDaily(deps, {})
      expect(readSlackRequests).toHaveBeenCalledTimes(1)
      expect(readWindow('2026-12-14').script.source).toBe('duet')
    })

    it('does not look for a text without the config, with --day or after the daily', async () => {
      const readDuetText = vi.fn(async () => duetText())
      await runDaily(setup({ overrides: { readDuetText } }).deps, {})
      await runDaily(setup({ duet, overrides: { readDuetText } }).deps, { day: '2026-12-11' })
      const later = setup({ duet, now: '2026-12-14T18:00:00Z', overrides: { readDuetText } })
      await writeWindowFile(later.home, storedWindow('2026-12-14', { range: { start: at('11:00', '2026-12-11'), end: at('11:00', '2026-12-14') } }))
      await runDaily(later.deps, {})
      expect(readDuetText).not.toHaveBeenCalled()
    })
  })
})
