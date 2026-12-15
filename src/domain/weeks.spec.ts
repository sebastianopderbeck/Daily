import { at, sampleDayFile, sampleWindowFile } from './__fixtures__/builders'
import { dayRange } from './days'
import type { DayFile, DayKey } from './types'
import { filesOfWeek, navigableWeeks, weekCoverage, weekDays, weekStartOf } from './weeks'

const recordOf = (files: DayFile[]): Record<DayKey, DayFile> => Object.fromEntries(files.map((file) => [file.day, file]))

const dayFiles = (days: DayKey[]): DayFile[] => days.map((day) => sampleDayFile({ day }))

describe('weekStartOf', () => {
  it('finds the Monday of the week', () => {
    expect(weekStartOf('2026-12-11')).toBe('2026-12-07')
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07')
    expect(weekStartOf('2026-12-07')).toBe('2026-12-07')
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28')
  })
})

describe('weekDays', () => {
  it('lists the seven days with ids', () => {
    expect(weekDays('2026-12-28').map(({ id, day }) => `${id} ${day}`)).toEqual([
      'lun 2026-12-28',
      'mar 2026-12-29',
      'mie 2026-12-30',
      'jue 2026-12-31',
      'vie 2027-01-01',
      'sab 2027-01-02',
      'dom 2027-01-03',
    ])
    expect(
      weekDays('2026-12-07')
        .filter((day) => day.isWeekend)
        .map((day) => day.id),
    ).toEqual(['sab', 'dom'])
  })
})

describe('filesOfWeek', () => {
  it('picks the day files of the week and ignores windows', () => {
    const files = recordOf([...dayFiles(['2026-12-14', '2026-12-10', '2026-12-07', '2026-12-06']), sampleWindowFile({ day: '2026-12-09' })])
    expect(filesOfWeek(files, '2026-12-07').map((file) => file.day)).toEqual(['2026-12-07', '2026-12-10'])
  })
})

describe('navigableWeeks', () => {
  it('lists the weeks with data', () => {
    const files = recordOf(dayFiles(['2026-12-14', '2026-12-10', '2026-12-07', '2026-12-06']))
    expect(navigableWeeks(files)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14'])
  })
})

describe('weekCoverage', () => {
  it('tells how far a week in progress goes', () => {
    const friday = sampleDayFile({ day: '2026-12-11', range: { start: dayRange('2026-12-11').start, end: at('18:00', '2026-12-11') } })
    expect(weekCoverage([sampleDayFile({ day: '2026-12-10' }), friday])).toEqual({
      lastDay: '2026-12-11',
      until: at('18:00', '2026-12-11'),
      partial: true,
      inProgress: true,
    })
    expect(weekCoverage([sampleDayFile({ day: '2026-12-10' })])).toMatchObject({ partial: false, inProgress: true })
    expect(weekCoverage([sampleDayFile({ day: '2026-12-13' })])).toMatchObject({ partial: false, inProgress: false })
    expect(weekCoverage([])).toBeNull()
  })
})
