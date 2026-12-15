import { daysToCloseWeek, isWeekCloseDay, weekCloseRunTime } from './weekClose'

describe('weekCloseRunTime', () => {
  it('runs on Friday at the given time with no lead', () => {
    expect(weekCloseRunTime('18:00')).toEqual({ weekday: 5, hour: 18, minute: 0 })
  })

  it('keeps the minutes', () => {
    expect(weekCloseRunTime('17:45')).toEqual({ weekday: 5, hour: 17, minute: 45 })
  })
})

describe('isWeekCloseDay', () => {
  it('is true on Friday', () => {
    expect(isWeekCloseDay('2026-12-11')).toBe(true)
  })

  it('is false on Saturday', () => {
    expect(isWeekCloseDay('2026-12-12')).toBe(false)
  })
})

describe('daysToCloseWeek', () => {
  it('covers from the day after the last covered one through today', () => {
    expect(daysToCloseWeek({ today: '2026-12-11', lastCovered: '2026-12-09' })).toEqual(['2026-12-10', '2026-12-11'])
  })

  it('is only today when yesterday was covered', () => {
    expect(daysToCloseWeek({ today: '2026-12-11', lastCovered: '2026-12-10' })).toEqual(['2026-12-11'])
  })

  it('is only today when nothing was covered yet', () => {
    expect(daysToCloseWeek({ today: '2026-12-11', lastCovered: null })).toEqual(['2026-12-11'])
  })

  it('is only today when today is already covered', () => {
    expect(daysToCloseWeek({ today: '2026-12-11', lastCovered: '2026-12-11' })).toEqual(['2026-12-11'])
  })

  it('does not go back further than the backfill limit', () => {
    expect(daysToCloseWeek({ today: '2026-12-11', lastCovered: '2026-11-01' })).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'])
  })
})
