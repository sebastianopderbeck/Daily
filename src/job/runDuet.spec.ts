import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DuetWeekSummary, DuetWindowSummary } from '../domain/duetSummary'
import { at, sampleDayFile, topicOn } from '../domain/__fixtures__/builders'
import { encodePendingFile } from '../domain/pendingFileCodec'
import { jobSetup, workSession } from './__fixtures__/jobSetup'
import { runDuet } from './runDuet'
import { pendingPath, writeDayFile } from './site'

const duet = { folderId: 'carpeta' }
const BEFORE_DAILY = '2026-12-14T13:35:00Z'
const FRIDAY = '2026-12-11'

describe('runDuet', () => {
  it('publishes the window of the daily with where Slack was left', async () => {
    const { deps, home, published } = jobSetup({ now: BEFORE_DAILY, duet, slack: { channels: ['soporte'] } })
    mkdirSync(join(home, 'data'), { recursive: true })
    writeFileSync(pendingPath(home), encodePendingFile({ readFrom: null, readUntil: at('10:55', FRIDAY), lastRun: null, requests: [] }))
    expect(await runDuet(deps, { scheduled: true })).toBe('daily-sesiones-2026-12-14.json')
    const content = published[0]?.content as DuetWindowSummary
    expect(content.temas.map(({ nombre, tiempo }) => [nombre, tiempo])).toEqual([['Modales', '1 h 23 m']])
    expect(content.slack).toEqual({ desde: '2026-12-11T10:55:00-03:00', canales: ['soporte'] })
  })

  it('publishes the week with the stored days and today until now', async () => {
    const { deps, home, published } = jobSetup({
      now: '2026-12-11T20:35:00Z',
      lastCovered: '2026-12-10',
      sessionsByDay: { [FRIDAY]: [workSession('s1', FRIDAY, 'Modales')] },
      duet,
    })
    await writeDayFile(home, sampleDayFile({ day: '2026-12-09', topics: [topicOn('2026-12-09', '10:00', '11:00')] }))
    await writeDayFile(home, sampleDayFile({ day: '2026-12-04', topics: [topicOn('2026-12-04', '10:00', '11:00')] }))
    expect(await runDuet(deps, { scheduled: true })).toBe('daily-semana-2026-12-07.json')
    const content = published[0]?.content as DuetWeekSummary
    expect(content.porDia).toEqual([
      { dia: '2026-12-09', tiempo: '1 h' },
      { dia: FRIDAY, tiempo: '1 h 23 m' },
    ])
  })

  it('does nothing when the agent wakes up after the routine', async () => {
    const { deps, published } = jobSetup({ now: '2026-12-14T13:52:00Z', duet })
    expect(await runDuet(deps, { scheduled: true })).toBeNull()
    expect(published).toEqual([])
  })

  it('asks for the folder when it is not in the config', async () => {
    await expect(runDuet(jobSetup().deps, {})).rejects.toThrow('duet.folderId')
  })
})
