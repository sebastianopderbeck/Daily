import type { DailySchedule, DayKey } from './types'
import { DEFAULT_SCHEDULE } from './schedule'
import { dailyWindow, previousDaily, windowStatusOf, windowsToGenerate, type WindowStatus } from './dailyWindows'
import { at, sampleWindowFile } from './__fixtures__/builders'

const noFriday: DailySchedule = { ...DEFAULT_SCHEDULE, jue: '09:30', vie: null }

const done = (day: DayKey, end: string, overrides: Partial<WindowStatus> = {}): WindowStatus => ({
  day,
  end: new Date(end),
  generatedAt: new Date(new Date(end).getTime() - 5 * 60_000),
  hasErrors: false,
  ...overrides,
})

describe('previousDaily', () => {
  it('finds the previous daily', () => {
    expect(previousDaily(DEFAULT_SCHEDULE, '2026-12-14')).toBe('2026-12-11')
    expect(previousDaily(DEFAULT_SCHEDULE, '2026-12-16')).toBe('2026-12-15')
    expect(previousDaily(noFriday, '2026-12-14')).toBe('2026-12-10')
  })
})

describe('dailyWindow', () => {
  it('spans from the previous daily to this one', () => {
    expect(dailyWindow(DEFAULT_SCHEDULE, '2026-12-14')).toEqual({ start: new Date('2026-12-11T14:00:00Z'), end: new Date('2026-12-14T14:00:00Z') })
    expect(dailyWindow(noFriday, '2026-12-14')?.start).toEqual(new Date('2026-12-10T12:30:00Z'))
  })

  it('has no window on a day without daily', () => {
    expect(dailyWindow(DEFAULT_SCHEDULE, '2026-12-13')).toBeNull()
    expect(dailyWindow(noFriday, '2026-12-11')).toBeNull()
  })
})

describe('windowsToGenerate', () => {
  it('backfills up to four dailies back on a first run', () => {
    expect(windowsToGenerate({ schedule: DEFAULT_SCHEDULE, now: new Date('2026-12-14T13:55:00Z'), existing: [] })).toEqual([
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-14',
    ])
  })

  it('regenerates only the incomplete ones and always the target', () => {
    const existing = [
      done('2026-12-08', '2026-12-08T14:00:00Z'),
      done('2026-12-09', '2026-12-09T14:00:00Z', { generatedAt: new Date('2026-12-09T13:54:00Z') }),
      done('2026-12-10', '2026-12-10T14:00:00Z', { hasErrors: true }),
      done('2026-12-11', '2026-12-11T14:00:00Z'),
      done('2026-12-14', '2026-12-14T14:00:00Z'),
    ]
    expect(windowsToGenerate({ schedule: DEFAULT_SCHEDULE, now: new Date('2026-12-14T13:55:00Z'), existing })).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-14',
    ])
  })

  it('targets the next daily after a manual run in the afternoon', () => {
    const existing = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'].map((day) => done(day, `${day}T14:00:00Z`))
    expect(windowsToGenerate({ schedule: DEFAULT_SCHEDULE, now: new Date('2026-12-14T18:00:00Z'), existing })).toEqual(['2026-12-15'])
  })

  it('judges a stored window by the end it was saved with', () => {
    const existing = [done('2026-12-11', '2026-12-11T14:00:00Z')]
    const later = { ...DEFAULT_SCHEDULE, vie: '12:00' }
    expect(windowsToGenerate({ schedule: later, now: new Date('2026-12-14T13:55:00Z'), existing })).not.toContain('2026-12-11')
  })
})

describe('windowStatusOf', () => {
  it('reads the status of a stored window', () => {
    expect(windowStatusOf(sampleWindowFile())).toEqual({
      day: '2026-12-14',
      end: at('11:00', '2026-12-14'),
      generatedAt: new Date('2026-12-14T13:55:00.000Z'),
      hasErrors: false,
    })
  })

  it('marks a window to redo when the linked stories failed', () => {
    const file = sampleWindowFile({ monday: { ...sampleWindowFile().monday, linkedError: 'Monday: timeout' } })
    expect(windowStatusOf(file).hasErrors).toBe(true)
  })

  it('flags a window whose GitHub or Monday failed', () => {
    const failed = sampleWindowFile({ monday: { ...sampleWindowFile().monday, error: 'Falta el token' } })
    expect(windowStatusOf(failed).hasErrors).toBe(true)
  })
})
