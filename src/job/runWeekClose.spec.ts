import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { WeekSnapshots } from '../domain/types'
import { dayRange } from '../domain/days'
import { runDaily } from './runDaily'
import { runWeekClose, skipsLateWeekClose } from './runWeekClose'
import { jobSetup, workSession } from './__fixtures__/jobSetup'

const FRIDAY_CLOSE = '2026-12-11T21:00:00Z'

describe('runWeekClose', () => {
  it('builds Friday until now without claude and leaves the state alone', async () => {
    const { deps, scriptInputs, readDay, readState, home } = jobSetup({
      now: FRIDAY_CLOSE,
      lastCovered: '2026-12-10',
      sessionsByDay: { '2026-12-11': [workSession('s1', '2026-12-11', 'Modales')] },
    })
    const result = await runWeekClose(deps, { scheduled: true })
    expect(result.generated).toEqual(['2026-12-11'])
    expect(readDay('2026-12-11').range.end).toEqual(new Date(FRIDAY_CLOSE))
    expect(readDay('2026-12-11').script.source).toBe('rules')
    expect(scriptInputs).toEqual([])
    expect(readState().lastCovered).toBe('2026-12-10')
    expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toContain('"landing":"semana"')
    expect(result.opened).toMatch(/index\.html$/)
  })

  it('also builds the days the morning run did not cover', async () => {
    const { deps, readDay, readState } = jobSetup({ now: FRIDAY_CLOSE, lastCovered: '2026-12-09' })
    const result = await runWeekClose(deps, { scheduled: true })
    expect(result.generated).toEqual(['2026-12-10', '2026-12-11'])
    expect(readDay('2026-12-10').range).toEqual(dayRange('2026-12-10'))
    expect(readDay('2026-12-11').range).toEqual({ start: dayRange('2026-12-11').start, end: new Date(FRIDAY_CLOSE) })
    expect(readState().lastCovered).toBe('2026-12-09')
  })

  it('does nothing when the scheduled run wakes up after Friday', async () => {
    const lines: string[] = []
    const { deps, home, opened } = jobSetup({ now: '2026-12-12T13:00:00Z', overrides: { log: (line) => lines.push(line) } })
    const result = await runWeekClose(deps, { scheduled: true })
    expect(result).toEqual({ generated: [], opened: null })
    expect(existsSync(join(home, 'data', '2026-12-12.json'))).toBe(false)
    expect(existsSync(join(home, 'data'))).toBe(false)
    expect(existsSync(join(home, 'site'))).toBe(false)
    expect(opened).toEqual([])
    expect(lines).toEqual(['[daily] semana: hoy no es viernes, no hago nada'])
  })

  it('runs on any day when started by hand', async () => {
    const { deps } = jobSetup({ now: '2026-12-12T13:00:00Z', lastCovered: '2026-12-10' })
    expect((await runWeekClose(deps, {})).generated).toEqual(['2026-12-11', '2026-12-12'])
  })

  it('does not open the browser with noOpen', async () => {
    const { deps, home, opened } = jobSetup({ now: FRIDAY_CLOSE })
    expect((await runWeekClose(deps, { scheduled: true, noOpen: true })).opened).toBeNull()
    expect(opened).toEqual([])
    expect(existsSync(join(home, 'site', 'index.html'))).toBe(true)
  })

  it('lets the Monday run rebuild Friday with claude', async () => {
    const { deps, readDay } = jobSetup({ now: FRIDAY_CLOSE, lastCovered: '2026-12-10' })
    await runWeekClose(deps, { scheduled: true })
    await runDaily({ ...deps, now: () => new Date('2026-12-14T13:55:00Z') }, {})
    expect(readDay('2026-12-11').script.source).toBe('claude')
    expect(readDay('2026-12-11').range).toEqual(dayRange('2026-12-11'))
  })

  it('records the Friday Monday snapshot as the close of the week', async () => {
    const { deps, home } = jobSetup({ now: FRIDAY_CLOSE })
    await runWeekClose(deps, { scheduled: true })
    const week = JSON.parse(readFileSync(join(home, 'data', 'semanas', '2026-12-07.json'), 'utf8')) as WeekSnapshots
    expect(week.cierre.takenAt).toBe('2026-12-11T21:00:00.000Z')
  })
})

describe('skipsLateWeekClose', () => {
  const late = (lines: string[]) => ({ now: () => new Date('2026-12-12T13:00:00Z'), log: (line: string) => lines.push(line) })

  it('skips a scheduled run that wakes up after Friday and says so', () => {
    const lines: string[] = []
    expect(skipsLateWeekClose(late(lines), true)).toBe(true)
    expect(lines).toEqual(['[daily] semana: hoy no es viernes, no hago nada'])
  })

  it('lets a scheduled run through on Friday', () => {
    const lines: string[] = []
    expect(skipsLateWeekClose({ now: () => new Date(FRIDAY_CLOSE), log: (line) => lines.push(line) }, true)).toBe(false)
    expect(lines).toEqual([])
  })

  it('lets a run started by hand through on any day', () => {
    const lines: string[] = []
    expect(skipsLateWeekClose(late(lines), false)).toBe(false)
    expect(lines).toEqual([])
  })
})
