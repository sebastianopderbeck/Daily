import { sampleDayFile, topicOn } from './__fixtures__/builders'
import { emptyWeek, weekSummary } from './weekSummary'
import type { DayFile } from './types'

const monday = sampleDayFile({ day: '2026-12-07', topics: [topicOn('2026-12-07', '09:00', '11:00', { id: 'a', name: 'Modales' })] })
const tuesday = sampleDayFile({ day: '2026-12-08', topics: [topicOn('2026-12-08', '09:00', '10:00', { id: 'b', name: 'Filtros' })] })
const days: Record<string, DayFile> = { [monday.day]: monday, [tuesday.day]: tuesday }

describe('weekSummary', () => {
  const summary = weekSummary({ days, weeks: {}, weekStart: '2026-12-07', showOthers: false })

  it('builds the header', () => {
    expect(summary?.header.title).toBe('Cómo fue tu semana')
  })

  it('builds four tiles', () => {
    expect(summary?.tiles).toHaveLength(4)
  })

  it('builds one bar per weekday', () => {
    expect(summary?.time.bars).toHaveLength(7)
  })

  it('lists the longest topic first', () => {
    expect(summary?.topics.rows[0]?.name).toBe('Modales')
  })

  it('takes the work label from the last file', () => {
    expect(summary?.workLabel).toBe('Acme')
  })

  it('reports no Monday data without snapshots', () => {
    expect(summary?.monday).toEqual({ kind: 'sin-datos' })
  })
})

describe('weekSummary without files', () => {
  it('returns null for a week without days', () => {
    expect(weekSummary({ days, weeks: {}, weekStart: '2026-11-30', showOthers: false })).toBeNull()
  })
})

describe('emptyWeek', () => {
  it('names the week and takes the work label from the last day file', () => {
    const otherLabel = sampleDayFile({ day: '2026-12-09', workLabel: 'Globex' })
    const empty = emptyWeek({ ...days, [otherLabel.day]: otherLabel }, '2026-11-30')
    expect(empty.header.navLabel).toBe('30 nov – 6 dic')
    expect(empty.header.subtitle).toBeNull()
    expect(empty.workLabel).toBe('Globex')
  })
})
